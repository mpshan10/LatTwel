-- Learning evidence is private. Provision reviewers through trusted Auth app_metadata:
-- {"learning_assessor": true}. Never use user_metadata for permissions.
create function public.is_learning_assessor() returns boolean
language sql stable set search_path = '' as $$
  select coalesce(auth.jwt()->'app_metadata'->'learning_assessor' = 'true'::jsonb, false)
$$;

create table public.learning_checklists (
  worker_id uuid references public.profiles on delete cascade,
  module_id uuid references public.learning_modules on delete cascade,
  checked integer[] not null default '{}',
  primary key (worker_id,module_id)
);
create table public.learning_assessments (
  id uuid primary key,
  worker_id uuid not null references public.profiles on delete cascade,
  module_id uuid not null references public.learning_modules on delete cascade,
  checked integer[] not null,
  photographs text[] not null check (cardinality(photographs) between 1 and 3),
  notes text not null default '' check (length(notes) <= 2000),
  status text not null default 'pending' check (status in ('pending','approved','revision')),
  submitted_at timestamptz not null default now(),
  reviewer_id uuid references auth.users,
  reviewed_at timestamptz,
  feedback text not null default '' check (length(feedback) <= 2000)
);
create unique index learning_one_active_attempt on public.learning_assessments(worker_id,module_id)
  where status in ('pending','approved');
create index learning_attempt_history on public.learning_assessments(worker_id,module_id,submitted_at desc);

alter table public.learning_checklists enable row level security;
alter table public.learning_assessments enable row level security;
create policy "Checklist owner can read and write"
  on public.learning_checklists for all to authenticated
  using (worker_id = (select auth.uid())) with check (worker_id = (select auth.uid()));
create policy "Assessment owner or reviewer can read"
  on public.learning_assessments for select to authenticated
  using (worker_id = (select auth.uid()) or (select public.is_learning_assessor()));
revoke all on public.learning_assessments from anon, authenticated;
grant select on public.learning_assessments to authenticated;
grant select, insert, update on public.learning_checklists to authenticated;

insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types)
values ('learning-evidence','learning-evidence',false,5242880,array['image/jpeg','image/png','image/webp']);
create policy "Private learning evidence read" on storage.objects for select to authenticated
  using (bucket_id = 'learning-evidence' and ((storage.foldername(name))[1] = (select auth.uid())::text
    or ((select public.is_learning_assessor()) and exists
      (select 1 from public.learning_assessments a where name = any(a.photographs)))));
-- The current crochet catalog consists of practical Learning Modules.
update public.learning_modules set requires_practice_sample = true where skill = 'crochet';

-- The prior prototype let Workers grant themselves completion. Preserve old rows for
-- reference, but require authenticated staff approval before they count as verified.
update public.worker_module_progress set completed = false, completed_at = null where completed;
update public.profiles set is_work_ready = false, skills = '{}' where role = 'worker';
drop policy "Workers manage own module progress" on public.worker_module_progress;
create policy "Worker can read own progress" on public.worker_module_progress for select to authenticated
  using (worker_id = (select auth.uid()));
revoke insert, update, delete on public.worker_module_progress from anon, authenticated;
revoke update on public.profiles from anon, authenticated;
revoke insert on public.profiles from anon, authenticated;
grant update (name,business_name,experienced,daily_minutes,busy_hours,skill_goal,practice_sample_url,daily_plan_json,updated_at)
  on public.profiles to authenticated;
grant insert (id,name,role,business_name,experienced,daily_minutes,busy_hours,skill_goal,practice_sample_url,daily_plan_json)
  on public.profiles to authenticated;

create function public.submit_learning_assessment(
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
  select jsonb_array_length(steps) into required from public.learning_modules where id = target_module;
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
revoke all on function public.submit_learning_assessment(uuid,uuid,text[],text) from public;
grant execute on function public.submit_learning_assessment(uuid,uuid,text[],text) to authenticated;

create function public.review_learning_assessment(attempt_id uuid, decision text, review_feedback text)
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
    select skill into category from public.learning_modules where id = attempt.module_id;
    if not exists (
      select 1 from public.learning_modules m where m.skill = category
        and not exists (select 1 from public.worker_module_progress p
          where p.worker_id = attempt.worker_id and p.module_id = m.id and p.completed)
    ) then
      update public.profiles set is_work_ready = true,
        skills = case when category = any(skills) then skills else array_append(skills,category) end,
        updated_at = now() where id = attempt.worker_id;
    end if;
  end if;
end $$;
revoke all on function public.review_learning_assessment(uuid,text,text) from public;
grant execute on function public.review_learning_assessment(uuid,text,text) to authenticated;

drop policy "Workers insert own applications" on public.applications;
create policy "Work-ready Workers can apply for matching open Opportunities" on public.applications for insert to authenticated
  with check (worker_id = (select auth.uid()) and status = 'applied' and exists (
    select 1 from public.opportunities o join public.profiles p on p.id = (select auth.uid())
    where o.id = opportunity_id and o.status = 'open' and p.role = 'worker' and p.is_work_ready
      and o.skill_required = any(p.skills) and p.daily_minutes >= o.daily_minutes_needed
  ));


-- NULL means the Vendor has not confirmed materials.
alter table public.opportunities add column material_availability text
  check (material_availability in ('provided','available','awaiting'));
