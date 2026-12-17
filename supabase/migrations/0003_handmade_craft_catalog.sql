-- Preserve older lessons and review history while activating the new craft paths.
alter table public.learning_modules add column archived_at timestamptz;
alter table public.learning_modules drop constraint learning_modules_skill_order_index_key;
update public.learning_modules set archived_at = now();
create unique index learning_modules_active_path_order
  on public.learning_modules(skill,order_index) where archived_at is null;

insert into public.learning_modules
  (id,skill,title,summary,steps,order_index,duration_minutes,requires_practice_sample)
values
  ('72a00000-0000-4000-8000-000000000001', 'crochet', 'Crochet Fundamentals & Basic Stitches', 'Make an even foundation chain and turn it into a small single-crochet swatch.', '["Tie a slip knot and chain 15","Work a full row of single crochet","Count the stitches and compare the edges"]', 1, 25, false),
  ('72a00000-0000-4000-8000-000000000002', 'crochet', 'Crochet Flowers & Decorative Patterns', 'Work in the round to make a petal motif and finish it as a decoration.', '["Create a closed center","Repeat the same petal five times","Hide the yarn ends"]', 2, 45, false),
  ('72a00000-0000-4000-8000-000000000003', 'crochet', 'Handmade Crochet Bag – Final Project', 'Join two sturdy crochet panels and attach a handle to make a small bag.', '["Measure both panels","Check the three seams","Test the handle under a light load"]', 3, 110, true),
  ('72a00000-0000-4000-8000-000000000004', 'tatting', 'Tatting Tools & Basic Knots', 'Wind a shuttle and learn to flip the double stitch onto the working thread.', '["Wind a shuttle evenly","Flip both half stitches","Slide a row of six double stitches"]', 1, 25, false),
  ('72a00000-0000-4000-8000-000000000005', 'tatting', 'Rings, Chains & Lace Patterns', 'Connect a tatted ring and chain using picots and consistent stitch counts.', '["Close a ring without forcing it","Make a chain with even tension","Join to a picot"]', 2, 50, false),
  ('72a00000-0000-4000-8000-000000000006', 'tatting', 'Handmade Tatting Lace Accessory – Final Project', 'Make a short lace bookmark or decorative charm with repeatable rings and chains.', '["Make three joined repeats","Hide the loose ends","Lay out the accessory flat"]', 3, 90, true),
  ('72a00000-0000-4000-8000-000000000007', 'needle felting', 'Introduction to Wool & Needle Felting', 'Compact loose wool into a small ball while practicing safe needle handling.', '["Set up a protected work surface","Roll and tack a wool core","Make a firm round shape"]', 1, 25, false),
  ('72a00000-0000-4000-8000-000000000008', 'needle felting', 'Creating Shapes, Details & Textures', 'Make an oval and add a contrasting surface detail using thin wool layers.', '["Make a stable oval","Attach a raised detail","Anchor a contrasting color layer"]', 2, 50, false),
  ('72a00000-0000-4000-8000-000000000009', 'needle felting', 'Handmade Felted Animal – Final Project', 'Build a small felted animal with secure features and a balanced freestanding shape.', '["Join the body and head firmly","Check matching features","Tidy the surface"]', 3, 90, true),
  ('72a00000-0000-4000-8000-000000000010', 'pipe cleaner crafts', 'Tools, Materials & Basic Folding Techniques', 'Learn loop folds and secure twists with chenille stems.', '["Make evenly sized loops","Secure a twist at the base","Tuck sharp ends in"]', 1, 20, false),
  ('72a00000-0000-4000-8000-000000000011', 'pipe cleaner crafts', 'Creating Pipe Cleaner Flowers', 'Use repeated folds to build petals, a flower center, and a stable stem.', '["Shape five petals","Attach a secure center","Finish the stem without exposed tips"]', 2, 40, false),
  ('72a00000-0000-4000-8000-000000000012', 'pipe cleaner crafts', 'Handmade Flower Bouquet – Final Project', 'Make and wrap a bouquet of five pipe cleaner flowers with balanced color and height.', '["Make at least five flowers","Bind the bouquet firmly","Inspect the wrap and wire tips"]', 3, 75, true),
  ('72a00000-0000-4000-8000-000000000013', 'embroidery', 'Embroidery Tools & Basic Stitches', 'Hoop fabric evenly and practice running stitch and backstitch.', '["Hoop fabric without wrinkles","Make a running-stitch line","Make a continuous backstitch line"]', 1, 25, false),
  ('72a00000-0000-4000-8000-000000000014', 'embroidery', 'Floral Embroidery & Stitch Patterns', 'Combine outlines and petal stitches into a small floral motif.', '["Transfer a simple pattern","Stitch a stem and petals","Add and secure the flower center"]', 2, 45, false),
  ('72a00000-0000-4000-8000-000000000015', 'embroidery', 'Handmade Floral Embroidery Hoop – Final Project', 'Stitch and finish a botanical motif in a hoop ready for display.', '["Complete the floral motif","Secure all thread ends","Tidy the hoop backing"]', 3, 95, true),
  ('72a00000-0000-4000-8000-000000000016', 'flower boutique', 'Introduction to Flower Arranging & Materials', 'Identify focal, filler, and foliage stems, then condition them for arranging.', '["Identify the three stem roles","Remove leaves below the waterline","Hydrate prepared stems"]', 1, 25, false),
  ('72a00000-0000-4000-8000-000000000017', 'flower boutique', 'Flower Arrangement, Color Matching & Wrapping', 'Build a hand-tied arrangement using a restrained palette and spiral stem placement.', '["Choose a cohesive palette","Build stems in one spiral direction","Tie and wrap without crushing blooms"]', 2, 55, false),
  ('72a00000-0000-4000-8000-000000000018', 'flower boutique', 'Premium Handmade Bouquet – Final Project', 'Create a fresh bouquet with a clear focal group, secure binding and clean presentation.', '["Prepare and hydrate the stems","Check the focal group and balance","Tie, wrap and photograph the bouquet"]', 3, 90, true);

-- Previously approved skill categories retain their verified status.

-- Called only inside authorized completion and assessment transactions.
create function public.refresh_craft_readiness(learner uuid, category text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform 1 from public.profiles where id = learner for update;
  if exists (select 1 from public.learning_modules m where m.skill = category and m.archived_at is null and m.requires_practice_sample)
    and not exists (
      select 1 from public.learning_modules m
      where m.skill = category and m.archived_at is null and (
        not exists (select 1 from public.worker_module_progress p
          where p.worker_id = learner and p.module_id = m.id and p.completed)
        or (m.requires_practice_sample and not exists (
          select 1 from public.learning_assessments a
          where a.worker_id = learner and a.module_id = m.id and a.status = 'approved'
        ))
      )
    )
  then
    update public.profiles set is_work_ready = true,
      skills = case when category = any(skills) then skills else array_append(skills,category) end,
      updated_at = now()
    where id = learner;
  end if;
end $$;
revoke all on function public.refresh_craft_readiness(uuid,text) from public,anon,authenticated;

create function public.complete_craft_practice(target_module uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  learner uuid := auth.uid();
  lesson public.learning_modules%rowtype;
  items integer[];
begin
  if learner is null or not exists (select 1 from public.profiles where id = learner and role = 'worker') then
    raise exception 'Worker authentication required';
  end if;
  select * into lesson from public.learning_modules where id = target_module and archived_at is null;
  if not found or lesson.requires_practice_sample then raise exception 'This module requires administrator assessment or is unavailable'; end if;
  select checked into items from public.learning_checklists where worker_id = learner and module_id = target_module;
  if items is null or not (items @> array(select generate_series(0,jsonb_array_length(lesson.steps)-1))) then
    raise exception 'Complete every practice activity before marking the module complete';
  end if;
  perform 1 from public.profiles where id = learner for update;
  insert into public.worker_module_progress(worker_id,module_id,completed,completed_at)
  values(learner,target_module,true,now()) on conflict (worker_id,module_id) do nothing;
  perform public.refresh_craft_readiness(learner,lesson.skill);
end $$;
revoke all on function public.complete_craft_practice(uuid) from public,anon;
grant execute on function public.complete_craft_practice(uuid) to authenticated;


create or replace function public.submit_learning_assessment(
  attempt_id uuid, target_module uuid, evidence text[], learner_notes text
) returns uuid language plpgsql security definer set search_path = '' as $$
declare
  learner uuid := auth.uid();
  items integer[];
  required integer;
  object_path text;
begin
  if learner is null or not exists (select 1 from public.profiles where id = learner and role = 'worker') then
    raise exception 'Worker authentication required';
  end if;
  select jsonb_array_length(steps) into required from public.learning_modules where id = target_module and archived_at is null and requires_practice_sample;
  if required is null or cardinality(evidence) not between 1 and 3 or evidence is null then
    raise exception 'Module or evidence is invalid';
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

create or replace function public.review_learning_assessment(attempt_id uuid, decision text, review_feedback text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  attempt public.learning_assessments%rowtype;
  category text;
  message text := coalesce(trim(review_feedback),'');
begin
  if auth.uid() is null or not public.is_learning_assessor() then raise exception 'Reviewer permission required'; end if;
  if decision is null or decision not in ('approved','revision') or (decision = 'revision' and message = '') then
    raise exception 'Select a decision and provide revision feedback when required';
  end if;
  select * into attempt from public.learning_assessments where id = attempt_id for update;
  if not found or attempt.status <> 'pending' then raise exception 'Assessment is no longer pending'; end if;
  if attempt.worker_id = auth.uid() then raise exception 'Reviewers cannot review their own evidence'; end if;
  update public.learning_assessments
    set status = decision, reviewer_id = auth.uid(), reviewed_at = now(), feedback = message
    where id = attempt_id;
  if decision = 'approved' then
    perform 1 from public.profiles where id = attempt.worker_id for update;
    insert into public.worker_module_progress(worker_id,module_id,completed,completed_at)
      values(attempt.worker_id,attempt.module_id,true,now())
      on conflict (worker_id,module_id) do update set completed = true, completed_at = excluded.completed_at;
    select skill into category from public.learning_modules where id = attempt.module_id and archived_at is null;
    if category is not null then perform public.refresh_craft_readiness(attempt.worker_id,category); end if;
  end if;
end $$;
