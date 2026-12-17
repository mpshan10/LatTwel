-- Keep application details private while retaining public aggregate reporting.
begin;
alter policy "Applications readable by impact queries, applicant, or owning vendor"
on public.applications using (
  worker_id = auth.uid() or exists (
    select 1 from public.opportunities o where o.id = opportunity_id and o.vendor_id = auth.uid()
  )
);
alter policy "Workers insert own applications" on public.applications
with check (worker_id = auth.uid() and public.current_user_role() = 'worker'
  and status = 'applied' and submission_image_url is null and submission_notes is null);
alter policy "Workers submit work on assigned applications" on public.applications
with check (auth.uid() = worker_id and status = 'submitted' and length(trim(submission_notes)) > 0 and submission_notes is not null);

revoke update on public.applications from public, anon, authenticated;
grant update(status, submission_image_url, submission_notes, updated_at) on public.applications to authenticated;
revoke update on public.opportunities from public, anon, authenticated;
grant update(title, description, skill_required, quantity, pay_amount_mmk, daily_minutes_needed, deadline_date)
  on public.opportunities to authenticated;
alter policy "Vendors update own opportunities" on public.opportunities
using (vendor_id = auth.uid() and status = 'open');
alter policy "Vendors insert own opportunities" on public.opportunities
with check (vendor_id = auth.uid() and public.current_user_role() = 'vendor' and status = 'open');

-- Take the same parent lock for concurrent applications, selection and rejection.
create function public.her_open_application() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.status = 'applied' then
    perform 1 from public.opportunities where id = new.opportunity_id and status = 'open' for update;
    if not found then raise exception 'Opportunity is no longer open'; end if;
  end if;
  return new;
end $$;
create trigger her_require_open before insert on public.applications
for each row execute function public.her_open_application();

create function public.her_vendor_application(p_id uuid, expected text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare target uuid;
begin
  if auth.uid() is null or public.current_user_role() is distinct from 'vendor' then
    raise exception 'Vendor session required';
  end if;
  select o.id into target from public.opportunities o
  join public.applications a on a.opportunity_id = o.id
  where a.id = p_id and o.vendor_id = auth.uid()
    and o.status = case when expected = 'applied' then 'open' else 'assigned' end
  for update of o;
  if target is null or not exists (
    select 1 from public.applications where id = p_id and opportunity_id = target and status = expected
  ) then raise exception 'Application unavailable or already processed'; end if;
  return target;
end $$;
revoke execute on function public.her_vendor_application(uuid,text) from public, anon, authenticated;

create or replace function public.assign_application(p_application_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare target uuid;
begin
  target := public.her_vendor_application(p_application_id,'applied');
  update public.opportunities set status='assigned' where id=target;
  update public.applications set updated_at=now(),
    status=case when id=p_application_id then 'assigned' else 'not_selected' end
    where opportunity_id=target and status='applied';
end $$;

create function public.reject_application(p_application_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform public.her_vendor_application(p_application_id,'applied');
  update public.applications set status='not_selected', updated_at=now() where id=p_application_id;
end $$;

create or replace function public.approve_application_payout(p_application_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare target uuid;
begin
  target := public.her_vendor_application(p_application_id,'submitted');
  update public.applications set status='paid', updated_at=now() where id=p_application_id;
  update public.opportunities set status='completed' where id=target;
end $$;
revoke execute on function public.assign_application(uuid), public.reject_application(uuid),
 public.approve_application_payout(uuid) from public,anon;
grant execute on function public.assign_application(uuid), public.reject_application(uuid),
 public.approve_application_payout(uuid) to authenticated;

-- Keep auth identities stable. Onboarding can still edit worker preferences.
revoke update, delete on public.profiles from public, anon, authenticated;
grant update(name, business_name, skills, is_work_ready, experienced, daily_minutes,
  busy_hours, skill_goal, practice_sample_url, daily_plan_json, updated_at)
  on public.profiles to authenticated;

-- Keep profile data available to the owner. Only share the applicant fields used by the UI.
alter policy "Profiles readable by everyone for impact & matching" on public.profiles using (id=auth.uid());
create function public.her_directory() returns setof jsonb
language sql stable security definer set search_path='' as $$
  select case when p.id=auth.uid() then to_jsonb(p)
    when p.role='vendor' then jsonb_build_object('id',p.id,'name',p.name,'business_name',p.business_name,'role',p.role)
    when exists (select from public.applications a join public.opportunities o on o.id=a.opportunity_id
      where a.worker_id=p.id and o.vendor_id=auth.uid())
    then jsonb_build_object('id',p.id,'name',p.name,'role',p.role,'skills',p.skills,
      'daily_minutes',p.daily_minutes,'is_work_ready',p.is_work_ready,'practice_sample_url',p.practice_sample_url)
    else jsonb_build_object('id',p.id,'name',p.name,'role',p.role) end
  from public.profiles p where p.id=auth.uid() or p.role='vendor'
    or exists (select from public.applications a join public.opportunities o on o.id=a.opportunity_id
      where a.worker_id=p.id and o.vendor_id=auth.uid())
    or (public.current_user_role()='worker' and exists (select from public.circle_posts c where c.author_id=p.id))
  order by p.created_at
$$;

create function public.her_impact() returns jsonb
language sql stable security definer set search_path='' as $$
  with paid as (
    select a.worker_id, a.updated_at, o.vendor_id, o.pay_amount_mmk
    from public.applications a join public.opportunities o on a.opportunity_id=o.id where a.status='paid'
  ), vendors as (
    select vendor_id, coalesce(nullif(p.business_name,''),p.name) vendor_name,
      count(*) completed_opportunities, count(distinct worker_id) workers_supported, sum(pay_amount_mmk) total_paid_mmk
    from paid join public.profiles p on p.id=vendor_id group by vendor_id,p.id
  ), months as (
    select date_trunc('month',updated_at at time zone 'Asia/Yangon') period,
      count(*) completed_opportunities, sum(pay_amount_mmk) compensation_mmk from paid group by 1
  ), ready as (select skills from public.profiles where role='worker' and is_work_ready),
  skills as (select initcap(s) skill,count(*) ready_count from ready,unnest(skills) s group by 1)
  select jsonb_build_object(
    'work_ready_workers',(select count(*) from ready),
    'completed_opportunities',(select count(*) from paid),
    'total_compensation_mmk',coalesce((select sum(pay_amount_mmk) from paid),0),
    'active_vendors',(select count(distinct vendor_id) from public.opportunities),
    'vendor_breakdown',coalesce((select jsonb_agg(v order by total_paid_mmk desc) from vendors v),'[]'),
    'monthly_series',coalesce((select jsonb_agg(jsonb_build_object('month',to_char(period,'Mon YY'),
      'completed_opportunities',completed_opportunities,'compensation_mmk',compensation_mmk) order by period) from months),'[]'),
    'skill_breakdown',coalesce((select jsonb_agg(s) from skills s),'[{"skill":"Crochet","ready_count":0}]')
  )
$$;
grant execute on function public.her_impact(), public.her_directory() to anon,authenticated;

-- Old stable URLs remain in place. Sign authorized images when reading.
update storage.buckets set public=false where id='her-uploads';
create function public.her_can_read_upload(path text, uploader text) returns boolean
language sql stable security definer set search_path='' as $$
  select auth.uid() is not null and (
    (path like 'circle-posts/%' and public.current_user_role()='worker')
    or exists (
      select from public.profiles p where p.id::text=uploader and split_part(p.practice_sample_url,'/object/public/her-uploads/',2)=path
      and (p.id=auth.uid() or exists(
        select from public.applications a join public.opportunities o on o.id=a.opportunity_id
        where a.worker_id=p.id and o.vendor_id=auth.uid()))
    ) or exists (
      select from public.applications a join public.opportunities o on o.id=a.opportunity_id
      where a.worker_id::text=uploader and split_part(a.submission_image_url,'/object/public/her-uploads/',2)=path
      and (a.worker_id=auth.uid() or o.vendor_id=auth.uid())
    )
  )
$$;
alter policy "Public read access for HER uploads" on storage.objects
using (bucket_id='her-uploads' and public.her_can_read_upload(name,owner_id));
commit;