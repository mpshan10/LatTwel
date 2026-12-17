alter table public.profiles add column avatar_path text;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('worker-avatars','worker-avatars',false,2097152,array['image/jpeg','image/png','image/webp']);

create policy "Worker uploads own avatar" on storage.objects for insert to authenticated
with check (bucket_id = 'worker-avatars' and (storage.foldername(name))[1] = (select auth.uid())::text
  and exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role = 'worker'));
create policy "Worker reads own avatar" on storage.objects for select to authenticated
using (bucket_id = 'worker-avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);

create function public.set_worker_avatar(image text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or not exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'worker')
    then raise exception 'Worker authentication required'; end if;
  if image is not null and (
    split_part(image,'/',1) <> auth.uid()::text or not exists (
      select 1 from storage.objects where bucket_id = 'worker-avatars' and name = image
      and metadata->>'mimetype' in ('image/jpeg','image/png','image/webp')
      and (metadata->>'size')::bigint between 1 and 2097152
    )
  ) then raise exception 'Invalid avatar'; end if;
  update public.profiles set avatar_path = image where id = auth.uid();
end $$;
revoke all on function public.set_worker_avatar(text) from public, anon;
grant execute on function public.set_worker_avatar(text) to authenticated;
