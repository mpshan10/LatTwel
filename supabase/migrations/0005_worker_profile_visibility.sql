-- Keep full profile rows private to their owner and learning assessors.
alter table public.profiles add column craft_interests text[] not null default '{}';
update public.profiles set craft_interests = array[skill_goal] where role = 'worker' and skill_goal <> '';
grant update (craft_interests) on public.profiles to authenticated;
drop policy if exists "Profiles readable by everyone for impact & matching" on public.profiles;
drop policy if exists "Users manage own profile" on public.profiles;
create policy "Profiles visible to owner and assessor"
  on public.profiles for select to authenticated using (
    id = (select auth.uid()) or (select public.is_learning_assessor())
  );
create policy "Profile owner may update allowed fields"
  on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));
create policy "Profile owner may create profile"
  on public.profiles for insert to authenticated with check (id = (select auth.uid()));

drop policy if exists "Applications readable by impact queries, applicant, or owning vendor" on public.applications;
create policy "Applications visible to applicant and opportunity owner"
  on public.applications for select to authenticated using (
    worker_id = (select auth.uid()) or exists (
      select 1 from public.opportunities o where o.id = opportunity_id
        and o.vendor_id = (select auth.uid())
    )
  );

-- Return a fixed list of public review fields for applicants to this Vendor.
create function public.vendor_applicant_profiles()
returns table (
  id uuid, name text, skills text[], is_work_ready boolean,
  experienced boolean, daily_minutes integer, skill_goal text, craft_interests text[]
)
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null or not exists (
    select 1 from public.profiles p where p.id = auth.uid() and p.role = 'vendor'
  ) then raise exception 'Vendor authentication required'; end if;
  return query select p.id,p.name,p.skills,p.is_work_ready,p.experienced,p.daily_minutes,p.skill_goal,p.craft_interests
    from public.profiles p where p.role = 'worker' and exists (
      select 1 from public.applications a join public.opportunities o on o.id = a.opportunity_id
      where a.worker_id = p.id and o.vendor_id = auth.uid()
    );
end $$;
revoke all on function public.vendor_applicant_profiles() from public,anon;
grant execute on function public.vendor_applicant_profiles() to authenticated;

create function public.public_vendor_names()
returns table (id uuid, name text, business_name text)
language sql stable security definer set search_path = '' as $$
  select p.id,p.name,p.business_name from public.profiles p where p.role = 'vendor'
$$;
revoke all on function public.public_vendor_names() from public,anon;
grant execute on function public.public_vendor_names() to authenticated;
