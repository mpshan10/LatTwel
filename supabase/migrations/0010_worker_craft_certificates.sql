-- Certificates are earned only when every active module in a craft has approved evidence.
create function public.worker_craft_certificates(target_worker uuid)
returns table (skill text, earned_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null or not (
    auth.uid() = target_worker or exists (
      select 1 from public.profiles p
      join public.opportunities o on o.vendor_id = p.id
      join public.applications a on a.opportunity_id = o.id
      where p.id = auth.uid() and p.role = 'vendor' and a.worker_id = target_worker
    )
  ) then raise exception 'Certificate access denied'; end if;
  return query
    select m.skill, max(approved.reviewed_at)
    from public.learning_modules m
    left join lateral (
      select a.reviewed_at from public.learning_assessments a
      where a.worker_id = target_worker and a.module_id = m.id and a.status = 'approved'
      order by a.reviewed_at desc nulls last limit 1
    ) approved on true
    where m.archived_at is null
    group by m.skill
    having count(approved.reviewed_at) = count(*);
end $$;
revoke all on function public.worker_craft_certificates(uuid) from public, anon;
grant execute on function public.worker_craft_certificates(uuid) to authenticated;
