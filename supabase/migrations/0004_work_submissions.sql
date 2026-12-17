begin;
alter table public.applications add column submitted_at timestamptz;
update public.applications set submitted_at=updated_at where status='submitted';

-- Keep the private bucket. Only an assigned worker may create a new submission object.
alter policy "Authenticated users can upload to HER bucket" on storage.objects
with check (
  bucket_id='her-uploads' and auth.role()='authenticated' and (
    split_part(name,'/',1) in ('practice-samples','circle-posts')
    or (split_part(name,'/',1)='work-submissions'
      and split_part(name,'/',2)=auth.uid()::text
      and public.current_user_role()='worker'
      and exists (select from public.applications a
        where a.worker_id=auth.uid() and a.id::text=split_part(name,'/',3) and a.status='assigned'))
  )
);

-- Keep old objects readable but never grant access to finished work via a portfolio URL.
create or replace function public.her_can_read_upload(path text, uploader text) returns boolean
language sql stable security definer set search_path='' as $$
  select auth.uid() is not null and (
    (path like 'circle-posts/%' and public.current_user_role()='worker')
    or (path like 'practice-samples/%' and exists (
      select from public.profiles p where p.id::text=uploader
      and split_part(p.practice_sample_url,'/object/public/her-uploads/',2)=path
      and (p.id=auth.uid() or exists(
        select from public.applications a join public.opportunities o on o.id=a.opportunity_id
        where a.worker_id=p.id and o.vendor_id=auth.uid()))
    )) or (path like 'work-submissions/%' and exists (
      select from public.applications a join public.opportunities o on o.id=a.opportunity_id
      where a.worker_id::text=uploader and a.status in ('submitted','paid')
        and (a.submission_image_url=path or split_part(a.submission_image_url,'/object/public/her-uploads/',2)=path)
        and (a.worker_id=auth.uid() or o.vendor_id=auth.uid())
    ))
  )
$$;

-- Enforce this even on direct REST updates and the existing atomic payment RPC.
create function public.her_check_submission() returns trigger
language plpgsql security definer set search_path='' as $$
declare object_name text;
begin
  if new.status not in ('submitted','paid') then return new; end if;
  object_name := new.submission_image_url;
  if new.status='submitted' then
    if old.status <> 'assigned' or auth.uid() is distinct from old.worker_id
      or public.current_user_role() is distinct from 'worker'
      or object_name not like 'work-submissions/' || old.worker_id || '/' || old.id || '/%'
    then raise exception 'Invalid submission path or worker'; end if;
    new.submitted_at := now();
    new.updated_at := new.submitted_at;
  elsif object_name like '%/object/public/her-uploads/%' then
    object_name := split_part(object_name,'/object/public/her-uploads/',2);
  end if;
  if coalesce(length(trim(new.submission_notes)),0) not between 1 and 500
     or not exists (select from storage.objects s
       where s.bucket_id='her-uploads' and s.name=object_name and s.owner_id=old.worker_id::text
       and s.name like 'work-submissions/%'
       and s.metadata->>'mimetype' in ('image/jpeg','image/png','image/webp')
       and (s.metadata->>'size')::bigint between 1 and 5242880)
  then raise exception 'A saved photo and completion notes are required'; end if;
  return new;
end $$;
create trigger her_check_submission before update of status on public.applications
for each row execute function public.her_check_submission();
commit;
