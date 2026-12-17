-- LatTwel Triggers, Atomic Workflow RPCs, Directory & Impact Functions

-- 1. updated_at triggers
drop trigger if exists set_profiles_updated_at on public.profiles;
create trigger set_profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

drop trigger if exists set_opportunities_updated_at on public.opportunities;
create trigger set_opportunities_updated_at
  before update on public.opportunities
  for each row execute function public.set_updated_at();

drop trigger if exists set_applications_updated_at on public.applications;
create trigger set_applications_updated_at
  before update on public.applications
  for each row execute function public.set_updated_at();

drop trigger if exists set_household_items_updated_at on public.household_items;
create trigger set_household_items_updated_at
  before update on public.household_items
  for each row execute function public.set_updated_at();

-- 2. Role helper
create or replace function public.current_user_role()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select role from public.profiles where id = (select auth.uid());
$$;

-- 3. Private storage read authorization
create or replace function public.her_can_read_upload(path text, uploader text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select (select auth.uid()) is not null and (
    (path like 'circle-posts/%' and public.current_user_role() = 'worker')
    or (path like 'practice-samples/%' and exists (
      select 1 from public.profiles p
      where p.id::text = uploader
        and split_part(p.practice_sample_url, '/object/public/her-uploads/', 2) = path
        and (
          p.id = (select auth.uid())
          or exists (
            select 1 from public.applications a
            join public.opportunities o on o.id = a.opportunity_id
            where a.worker_id = p.id and o.vendor_id = (select auth.uid())
          )
        )
    ))
    or (path like 'work-submissions/%' and exists (
      select 1 from public.applications a
      join public.opportunities o on o.id = a.opportunity_id
      where a.worker_id::text = uploader
        and a.status in ('submitted', 'paid')
        and (
          a.submission_image_url = path
          or split_part(a.submission_image_url, '/object/public/her-uploads/', 2) = path
        )
        and (a.worker_id = (select auth.uid()) or o.vendor_id = (select auth.uid()))
    ))
  );
$$;

-- 4. Lock parent opportunity on application insert
create or replace function public.her_open_application()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.status = 'applied' then
    perform 1 from public.opportunities where id = new.opportunity_id and status = 'open' for update;
    if not found then
      raise exception 'Opportunity is no longer open';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists her_require_open on public.applications;
create trigger her_require_open
  before insert on public.applications
  for each row execute function public.her_open_application();

-- 5. Enforce valid submission photo & notes on submitted/paid transitions
create or replace function public.her_check_submission()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  object_name text;
begin
  if new.status not in ('submitted', 'paid') then
    return new;
  end if;

  object_name := new.submission_image_url;
  if new.status = 'submitted' then
    if old.status <> 'assigned'
      or (select auth.uid()) is distinct from old.worker_id
      or public.current_user_role() is distinct from 'worker'
      or object_name is null
      or object_name not like 'work-submissions/' || old.worker_id || '/' || old.id || '/%'
    then
      raise exception 'Invalid submission path or worker';
    end if;
    new.submitted_at := now();
    new.updated_at := new.submitted_at;
  elsif object_name like '%/object/public/her-uploads/%' then
    object_name := split_part(object_name, '/object/public/her-uploads/', 2);
  end if;

  if coalesce(length(trim(new.submission_notes)), 0) not between 1 and 500
    or object_name is null
    or not exists (
      select 1 from storage.objects s
      where s.bucket_id = 'her-uploads'
        and s.name = object_name
        and s.owner_id = old.worker_id::text
        and s.name like 'work-submissions/%'
        and s.metadata->>'mimetype' in ('image/jpeg', 'image/png', 'image/webp')
        and (s.metadata->>'size')::bigint between 1 and 5242880
    )
  then
    raise exception 'A saved photo and completion notes are required';
  end if;

  return new;
end;
$$;

drop trigger if exists her_check_submission on public.applications;
create trigger her_check_submission
  before update of status on public.applications
  for each row execute function public.her_check_submission();

-- 6. Vendor workflow helper & atomic RPCs
create or replace function public.her_vendor_application(p_id uuid, expected text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  target uuid;
begin
  if (select auth.uid()) is null or public.current_user_role() is distinct from 'vendor' then
    raise exception 'Vendor session required';
  end if;

  select o.id into target
  from public.opportunities o
  join public.applications a on a.opportunity_id = o.id
  where a.id = p_id
    and o.vendor_id = (select auth.uid())
    and o.status = case when expected = 'applied' then 'open' else 'assigned' end
  for update of o;

  if target is null or not exists (
    select 1 from public.applications where id = p_id and opportunity_id = target and status = expected
  ) then
    raise exception 'Application unavailable or already processed';
  end if;

  return target;
end;
$$;
revoke all on function public.her_vendor_application(uuid, text) from public, anon, authenticated;

create or replace function public.assign_application(p_application_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  target uuid;
begin
  target := public.her_vendor_application(p_application_id, 'applied');
  update public.opportunities set status = 'assigned', updated_at = now() where id = target;
  update public.applications
    set updated_at = now(),
        status = case when id = p_application_id then 'assigned' else 'not_selected' end
  where opportunity_id = target and status = 'applied';
end;
$$;

create or replace function public.reject_application(p_application_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.her_vendor_application(p_application_id, 'applied');
  update public.applications set status = 'not_selected', updated_at = now() where id = p_application_id;
end;
$$;

create or replace function public.approve_application_payout(p_application_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  target uuid;
  v_worker_id uuid;
  v_vendor_id uuid;
  v_amount integer;
begin
  target := public.her_vendor_application(p_application_id, 'submitted');

  select a.worker_id, o.vendor_id, o.pay_amount_mmk
    into v_worker_id, v_vendor_id, v_amount
  from public.applications a
  join public.opportunities o on o.id = a.opportunity_id
  where a.id = p_application_id;

  update public.applications
    set status = 'paid', paid_at = now(), updated_at = now()
  where id = p_application_id;

  update public.opportunities
    set status = 'completed', updated_at = now()
  where id = target;

  insert into public.payout_transactions (
    application_id, opportunity_id, vendor_id, worker_id, amount_mmk, status, payment_method
  )
  values (
    p_application_id, target, v_vendor_id, v_worker_id, v_amount, 'recorded', 'platform_recorded'
  )
  on conflict (application_id) do nothing;
end;
$$;

revoke all on function public.assign_application(uuid), public.reject_application(uuid), public.approve_application_payout(uuid) from public, anon;
grant execute on function public.assign_application(uuid), public.reject_application(uuid), public.approve_application_payout(uuid) to authenticated;

-- 7. Circle Post Likes (1-like-per-worker enforced via circle_post_likes)
create or replace function public.increment_circle_post_likes(p_post_id uuid)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_worker uuid := (select auth.uid());
  v_likes integer;
begin
  if v_worker is null or public.current_user_role() <> 'worker' then
    raise exception 'LatTwel Circle is only available to Workers';
  end if;

  insert into public.circle_post_likes (post_id, worker_id)
  values (p_post_id, v_worker)
  on conflict (post_id, worker_id) do nothing;

  if found then
    update public.circle_posts
      set likes_count = likes_count + 1
    where id = p_post_id
    returning likes_count into v_likes;
  else
    select likes_count into v_likes from public.circle_posts where id = p_post_id;
  end if;

  return coalesce(v_likes, 0);
end;
$$;
revoke all on function public.increment_circle_post_likes(uuid) from public, anon;
grant execute on function public.increment_circle_post_likes(uuid) to authenticated;

-- 8. Learning Readiness & Assessment RPCs
create or replace function public.refresh_craft_readiness(learner uuid, category text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform 1 from public.profiles where id = learner for update;
  if exists (
    select 1 from public.learning_modules m
    where m.skill = category and m.archived_at is null and m.requires_practice_sample
  ) and not exists (
    select 1 from public.learning_modules m
    where m.skill = category and m.archived_at is null and (
      not exists (
        select 1 from public.worker_module_progress p
        where p.worker_id = learner and p.module_id = m.id and p.completed
      )
      or (m.requires_practice_sample and not exists (
        select 1 from public.learning_assessments a
        where a.worker_id = learner and a.module_id = m.id and a.status = 'approved'
      ))
    )
  ) then
    update public.profiles
      set is_work_ready = true,
          skills = case when category = any(skills) then skills else array_append(skills, category) end,
          updated_at = now()
    where id = learner;
  end if;
end;
$$;
revoke all on function public.refresh_craft_readiness(uuid, text) from public, anon, authenticated;

create or replace function public.submit_learning_assessment(
  attempt_id uuid, target_module uuid, evidence text[], learner_notes text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  learner uuid := (select auth.uid());
  items integer[];
  required integer;
  minimum_photos integer;
  object_path text;
begin
  if learner is null or not exists (select 1 from public.profiles where id = learner and role = 'worker') then
    raise exception 'Worker authentication required';
  end if;

  select jsonb_array_length(steps), required_photo_count
    into required, minimum_photos
  from public.learning_modules
  where id = target_module and archived_at is null and requires_practice_sample;

  if required is null or evidence is null or cardinality(evidence) not between 1 and 3 or cardinality(evidence) < minimum_photos then
    raise exception 'Module or evidence is invalid';
  end if;

  if (select count(distinct path) from unnest(evidence) path) <> cardinality(evidence) then
    raise exception 'Photographs must be distinct';
  end if;

  select checked into items from public.learning_checklists where worker_id = learner and module_id = target_module;
  if items is null or not (items @> array(select generate_series(0, required - 1))) then
    raise exception 'Complete every practice activity before submitting';
  end if;

  foreach object_path in array evidence loop
    if object_path is null
      or split_part(object_path, '/', 1) <> learner::text
      or split_part(object_path, '/', 2) <> attempt_id::text
      or not exists (
        select 1 from storage.objects
        where bucket_id = 'learning-evidence'
          and name = object_path
          and metadata->>'mimetype' in ('image/jpeg', 'image/png', 'image/webp')
          and (metadata->>'size')::bigint between 1 and 5242880
      )
    then
      raise exception 'Evidence must be a private JPEG, PNG or WebP photograph';
    end if;
  end loop;

  insert into public.learning_assessments (id, worker_id, module_id, checked, photographs, notes)
  values (attempt_id, learner, target_module, array(select generate_series(0, required - 1)), evidence, coalesce(trim(learner_notes), ''));

  return attempt_id;
end;
$$;
revoke all on function public.submit_learning_assessment(uuid, uuid, text[], text) from public, anon;
grant execute on function public.submit_learning_assessment(uuid, uuid, text[], text) to authenticated;

create or replace function public.review_learning_assessment(
  attempt_id uuid, decision text, review_feedback text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  attempt public.learning_assessments%rowtype;
  category text;
  message text := coalesce(trim(review_feedback), '');
begin
  if (select auth.uid()) is null or not public.is_learning_assessor() then
    raise exception 'Reviewer permission required';
  end if;

  if decision is null or decision not in ('approved', 'revision') or (decision = 'revision' and message = '') then
    raise exception 'Select a decision and provide revision feedback when required';
  end if;

  select * into attempt from public.learning_assessments where id = attempt_id for update;
  if not found or attempt.status <> 'pending' then
    raise exception 'Assessment is no longer pending';
  end if;

  if attempt.worker_id = (select auth.uid()) then
    raise exception 'Reviewers cannot review their own evidence';
  end if;

  update public.learning_assessments
    set status = decision,
        reviewer_id = (select auth.uid()),
        reviewed_at = now(),
        feedback = message
  where id = attempt_id;

  if decision = 'approved' then
    perform 1 from public.profiles where id = attempt.worker_id for update;
    insert into public.worker_module_progress (worker_id, module_id, completed, completed_at)
    values (attempt.worker_id, attempt.module_id, true, now())
    on conflict (worker_id, module_id) do update
      set completed = true, completed_at = excluded.completed_at;

    select skill into category from public.learning_modules where id = attempt.module_id and archived_at is null;
    if category is not null then
      perform public.refresh_craft_readiness(attempt.worker_id, category);
    end if;
  end if;
end;
$$;
revoke all on function public.review_learning_assessment(uuid, text, text) from public, anon;
grant execute on function public.review_learning_assessment(uuid, text, text) to authenticated;

-- 9. Privacy-Preserving Directory, Applicant & Impact RPCs
create or replace function public.her_directory()
returns setof jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when p.id = (select auth.uid()) then to_jsonb(p)
    when p.role = 'vendor' then jsonb_build_object(
      'id', p.id, 'name', p.name, 'business_name', p.business_name, 'role', p.role
    )
    when exists (
      select 1 from public.applications a
      join public.opportunities o on o.id = a.opportunity_id
      where a.worker_id = p.id and o.vendor_id = (select auth.uid())
    ) then jsonb_build_object(
      'id', p.id, 'name', p.name, 'role', p.role, 'bio', p.bio,
      'skills', p.skills, 'daily_minutes', p.daily_minutes,
      'is_work_ready', p.is_work_ready, 'practice_sample_url', p.practice_sample_url
    )
    else jsonb_build_object('id', p.id, 'name', p.name, 'role', p.role)
  end
  from public.profiles p
  where p.id = (select auth.uid())
    or p.role = 'vendor'
    or exists (
      select 1 from public.applications a
      join public.opportunities o on o.id = a.opportunity_id
      where a.worker_id = p.id and o.vendor_id = (select auth.uid())
    )
    or (
      public.current_user_role() = 'worker'
      and exists (select 1 from public.circle_posts c where c.author_id = p.id)
    )
  order by p.created_at;
$$;

create or replace function public.her_impact()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  with paid as (
    select a.worker_id, coalesce(a.paid_at, a.updated_at) as paid_ts, o.vendor_id, o.pay_amount_mmk
    from public.applications a
    join public.opportunities o on a.opportunity_id = o.id
    where a.status = 'paid'
  ),
  vendors as (
    select vendor_id,
      coalesce(nullif(p.business_name, ''), p.name) as vendor_name,
      count(*) as completed_opportunities,
      count(distinct worker_id) as workers_supported,
      sum(pay_amount_mmk) as total_paid_mmk
    from paid
    join public.profiles p on p.id = vendor_id
    group by vendor_id, p.id
  ),
  months as (
    select date_trunc('month', paid_ts at time zone 'Asia/Yangon') as period,
      count(*) as completed_opportunities,
      sum(pay_amount_mmk) as compensation_mmk
    from paid
    group by 1
  ),
  ready as (
    select skills from public.profiles where role = 'worker' and is_work_ready
  ),
  skills as (
    select initcap(s) as skill, count(*) as ready_count
    from ready, unnest(skills) s
    group by 1
  )
  select jsonb_build_object(
    'work_ready_workers', (select count(*) from ready),
    'completed_opportunities', (select count(*) from paid),
    'total_compensation_mmk', coalesce((select sum(pay_amount_mmk) from paid), 0),
    'active_vendors', (select count(distinct vendor_id) from public.opportunities),
    'vendor_breakdown', coalesce((select jsonb_agg(v order by total_paid_mmk desc) from vendors v), '[]'::jsonb),
    'monthly_series', coalesce((select jsonb_agg(jsonb_build_object(
      'month', to_char(period, 'Mon YY'),
      'completed_opportunities', completed_opportunities,
      'compensation_mmk', compensation_mmk
    ) order by period) from months), '[]'::jsonb),
    'skill_breakdown', coalesce((select jsonb_agg(s) from skills s), '[{"skill":"Crochet","ready_count":0}]'::jsonb)
  );
$$;
grant execute on function public.her_impact(), public.her_directory() to anon, authenticated;

create or replace function public.vendor_applicant_profiles()
returns table (
  id uuid, name text, bio text, skills text[], is_work_ready boolean,
  experienced boolean, daily_minutes integer, skill_goal text, craft_interests text[]
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if (select auth.uid()) is null or not exists (
    select 1 from public.profiles p where p.id = (select auth.uid()) and p.role = 'vendor'
  ) then
    raise exception 'Vendor authentication required';
  end if;

  return query
  select p.id, p.name, p.bio, p.skills, p.is_work_ready, p.experienced, p.daily_minutes, p.skill_goal, p.craft_interests
  from public.profiles p
  where p.role = 'worker' and exists (
    select 1 from public.applications a
    join public.opportunities o on o.id = a.opportunity_id
    where a.worker_id = p.id and o.vendor_id = (select auth.uid())
  );
end;
$$;
revoke all on function public.vendor_applicant_profiles() from public, anon;
grant execute on function public.vendor_applicant_profiles() to authenticated;

create or replace function public.public_vendor_names()
returns table (id uuid, name text, business_name text)
language sql
stable
security definer
set search_path = ''
as $$
  select p.id, p.name, p.business_name from public.profiles p where p.role = 'vendor';
$$;
revoke all on function public.public_vendor_names() from public, anon;
grant execute on function public.public_vendor_names() to authenticated;
