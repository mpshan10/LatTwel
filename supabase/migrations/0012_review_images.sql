alter table public.worker_job_reviews add column image_path text;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('worker-review-images','worker-review-images',false,2097152,array['image/jpeg','image/png','image/webp']);

create policy "Vendor uploads own paid job review images" on storage.objects for insert to authenticated
with check (bucket_id = 'worker-review-images' and exists (
  select 1 from public.applications a join public.opportunities o on o.id = a.opportunity_id
  where o.vendor_id = (select auth.uid()) and a.status = 'paid'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and (storage.foldername(name))[2] = a.id::text
));
create policy "Review participants read images" on storage.objects for select to authenticated
using (bucket_id = 'worker-review-images' and (
  (storage.foldername(name))[1] = (select auth.uid())::text or exists (
    select 1 from public.worker_job_reviews r where r.image_path = name and r.worker_id = (select auth.uid())
  )
));

create function public.attach_job_review_image(target_application uuid, image text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or not exists (
    select 1 from public.worker_job_reviews r where r.application_id = target_application and r.vendor_id = auth.uid()
  ) then raise exception 'Review owner required'; end if;
  if image is not null and (
    split_part(image,'/',1) <> auth.uid()::text or split_part(image,'/',2) <> target_application::text
    or not exists (select 1 from storage.objects where bucket_id = 'worker-review-images' and name = image
      and metadata->>'mimetype' in ('image/jpeg','image/png','image/webp')
      and (metadata->>'size')::bigint between 1 and 2097152)
  ) then raise exception 'Invalid review image'; end if;
  update public.worker_job_reviews set image_path = image, updated_at = now() where application_id = target_application;
end $$;
revoke all on function public.attach_job_review_image(uuid,text) from public, anon;
grant execute on function public.attach_job_review_image(uuid,text) to authenticated;
