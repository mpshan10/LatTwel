-- Require reviewed photo evidence for every active craft module.
update public.learning_modules set requires_practice_sample = true
where archived_at is null and id in (
  '72a00000-0000-4000-8000-000000000001',
  '72a00000-0000-4000-8000-000000000002',
  '72a00000-0000-4000-8000-000000000003',
  '72a00000-0000-4000-8000-000000000004',
  '72a00000-0000-4000-8000-000000000005',
  '72a00000-0000-4000-8000-000000000006',
  '72a00000-0000-4000-8000-000000000007',
  '72a00000-0000-4000-8000-000000000008',
  '72a00000-0000-4000-8000-000000000009',
  '72a00000-0000-4000-8000-000000000010',
  '72a00000-0000-4000-8000-000000000011',
  '72a00000-0000-4000-8000-000000000012',
  '72a00000-0000-4000-8000-000000000013',
  '72a00000-0000-4000-8000-000000000014',
  '72a00000-0000-4000-8000-000000000015',
  '72a00000-0000-4000-8000-000000000016',
  '72a00000-0000-4000-8000-000000000017',
  '72a00000-0000-4000-8000-000000000018'
);
-- Preserve previous progress records while removing unverified completion.
update public.worker_module_progress p set completed = false, completed_at = null
from public.learning_modules m where m.id = p.module_id and m.archived_at is null
and m.requires_practice_sample and p.completed and not exists (
  select 1 from public.learning_assessments a where a.worker_id = p.worker_id and a.module_id = p.module_id and a.status = 'approved'
);
-- Reconcile craft readiness with approved active modules.
update public.profiles p set skills = array(
  select s from unnest(p.skills) s where not exists (
    select 1 from public.learning_modules m where m.skill = s and m.archived_at is null
  ) or not exists (
    select 1 from public.learning_modules m where m.skill = s and m.archived_at is null and (
      not exists (select 1 from public.worker_module_progress w where w.worker_id=p.id and w.module_id=m.id and w.completed)
      or not exists (select 1 from public.learning_assessments a where a.worker_id=p.id and a.module_id=m.id and a.status='approved')
    )
  )
) where p.role='worker';
update public.profiles set is_work_ready = cardinality(skills) > 0 where role='worker';
revoke all on function public.complete_craft_practice(uuid) from public, anon, authenticated;
-- Keep the three revised crochet lessons consistent with the learning catalog.
update public.learning_modules set title='Foundation Chain & Tension Control', summary='Make a foundation chain with evenly sized stitches.', steps='["Tie a slip knot","Count 15 foundation chains","Check the loops for even tension"]'::jsonb where id='72a00000-0000-4000-8000-000000000001';
update public.learning_modules set title='Single Crochet Rows & Edge Counting', summary='Work single crochet rows with consistent stitch counts and straight edges.', steps='["Work three single crochet rows","Count 14 stitches per row","Check both edges for missed stitches"]'::jsonb where id='72a00000-0000-4000-8000-000000000002';
update public.learning_modules set title='Handmade Crochet Bag – Final Project', summary='Join two crochet panels and attach a secure handle to make a handmade bag.', steps='["Measure both panels","Check the side and base seams","Test the handle with a light load"]'::jsonb where id='72a00000-0000-4000-8000-000000000003';

alter table public.learning_modules add column required_photo_count integer not null default 1 check (required_photo_count between 1 and 3);
update public.learning_modules set required_photo_count = 2 where id = '72a00000-0000-4000-8000-000000000003';
update public.learning_modules set required_photo_count = 2 where id = '72a00000-0000-4000-8000-000000000006';
update public.learning_modules set required_photo_count = 2 where id = '72a00000-0000-4000-8000-000000000008';
update public.learning_modules set required_photo_count = 2 where id = '72a00000-0000-4000-8000-000000000009';
update public.learning_modules set required_photo_count = 2 where id = '72a00000-0000-4000-8000-000000000011';
update public.learning_modules set required_photo_count = 2 where id = '72a00000-0000-4000-8000-000000000013';
update public.learning_modules set required_photo_count = 2 where id = '72a00000-0000-4000-8000-000000000014';
update public.learning_modules set required_photo_count = 2 where id = '72a00000-0000-4000-8000-000000000015';
update public.learning_modules set required_photo_count = 2 where id = '72a00000-0000-4000-8000-000000000017';

create or replace function public.submit_learning_assessment(
  attempt_id uuid, target_module uuid, evidence text[], learner_notes text
) returns uuid language plpgsql security definer set search_path = '' as $$
declare
  learner uuid := auth.uid();
  items integer[];
  required integer;
  minimum_photos integer;
  object_path text;
begin
  if learner is null or not exists (select 1 from public.profiles where id = learner and role = 'worker') then
    raise exception 'Worker authentication required';
  end if;
  select jsonb_array_length(steps), required_photo_count into required, minimum_photos from public.learning_modules where id = target_module and archived_at is null and requires_practice_sample;
  if required is null or cardinality(evidence) not between 1 and 3 or evidence is null or cardinality(evidence) < minimum_photos then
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
    if object_path is null or split_part(object_path,'/',1) <> learner::text
      or split_part(object_path,'/',2) <> attempt_id::text
      or not exists (select 1 from storage.objects where bucket_id = 'learning-evidence' and name = object_path
        and metadata->>'mimetype' in ('image/jpeg','image/png','image/webp')
        and (metadata->>'size')::bigint between 1 and 5242880) then
      raise exception 'Evidence must be a private JPEG, PNG or WebP photograph';
    end if;
  end loop;
  insert into public.learning_assessments(id,worker_id,module_id,checked,photographs,notes)
    values (attempt_id,learner,target_module,array(select generate_series(0, required - 1)),evidence,coalesce(trim(learner_notes),''));
  return attempt_id;
end $$;

