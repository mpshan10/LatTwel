create table public.worker_job_reviews (
  application_id uuid primary key references public.applications(id) on delete cascade,
  worker_id uuid not null references public.profiles(id) on delete cascade,
  vendor_id uuid not null references public.profiles(id) on delete cascade,
  vendor_name text not null,
  job_title text not null,
  rating integer not null check (rating between 1 and 5),
  recommended boolean not null,
  comment text not null default '' check (char_length(comment) <= 1000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.worker_job_reviews enable row level security;
create policy "Review participants can read" on public.worker_job_reviews
  for select to authenticated using (worker_id = (select auth.uid()) or vendor_id = (select auth.uid()));
revoke all on public.worker_job_reviews from anon, authenticated;
grant select on public.worker_job_reviews to authenticated;

create function public.review_completed_job(target_application uuid, stars integer, recommends boolean, review_comment text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  job record;
begin
  if auth.uid() is null or stars is null or stars not between 1 and 5 or recommends is null
    or char_length(coalesce(review_comment,'')) > 1000 then raise exception 'Invalid review'; end if;
  select a.worker_id, o.vendor_id, o.title, coalesce(p.business_name,p.name) as vendor_name into job
  from public.applications a join public.opportunities o on o.id = a.opportunity_id
  join public.profiles p on p.id = o.vendor_id
  where a.id = target_application and a.status = 'paid' and o.vendor_id = auth.uid()
    and a.worker_id <> auth.uid() and p.role = 'vendor';
  if not found then raise exception 'Only the owning Vendor can review a paid job'; end if;
  insert into public.worker_job_reviews(application_id,worker_id,vendor_id,vendor_name,job_title,rating,recommended,comment)
  values(target_application,job.worker_id,job.vendor_id,job.vendor_name,job.title,stars,recommends,trim(coalesce(review_comment,'')))
  on conflict (application_id) do update set rating = excluded.rating, recommended = excluded.recommended,
    comment = excluded.comment, updated_at = now();
end $$;
revoke all on function public.review_completed_job(uuid,integer,boolean,text) from public, anon;
grant execute on function public.review_completed_job(uuid,integer,boolean,text) to authenticated;
