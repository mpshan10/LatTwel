-- LatTwel Row Level Security & Column-Level Grants

-- Enable RLS on all public tables
alter table public.craft_skills enable row level security;
alter table public.craft_products enable row level security;
alter table public.profiles enable row level security;
alter table public.learning_modules enable row level security;
alter table public.learning_checklists enable row level security;
alter table public.learning_assessments enable row level security;
alter table public.worker_module_progress enable row level security;
alter table public.opportunities enable row level security;
alter table public.applications enable row level security;
alter table public.payout_transactions enable row level security;
alter table public.circle_posts enable row level security;
alter table public.circle_post_likes enable row level security;
alter table public.household_items enable row level security;

-- Revoke broad privileges and apply least-privilege column grants
revoke all on public.craft_skills, public.craft_products, public.learning_modules from anon, authenticated;
grant select on public.craft_skills, public.craft_products, public.learning_modules to anon, authenticated;

revoke all on public.profiles from anon, authenticated;
grant select on public.profiles to authenticated;
grant insert (
  id, name, role, business_name, bio, experienced, daily_minutes,
  busy_hours, skill_goal, craft_interests, location, work_mode,
  practice_sample_url, daily_plan_json
) on public.profiles to authenticated;
grant update (
  name, business_name, bio, experienced, daily_minutes,
  busy_hours, skill_goal, craft_interests, location, work_mode,
  practice_sample_url, daily_plan_json, updated_at
) on public.profiles to authenticated;

revoke all on public.learning_checklists from anon, authenticated;
grant select, insert, update on public.learning_checklists to authenticated;

revoke all on public.learning_assessments from anon, authenticated;
grant select on public.learning_assessments to authenticated;

revoke all on public.worker_module_progress from anon, authenticated;
grant select on public.worker_module_progress to authenticated;

revoke all on public.opportunities from anon, authenticated;
grant select on public.opportunities to anon, authenticated;
grant insert on public.opportunities to authenticated;
grant update (
  title, description, skill_required, quantity, pay_amount_mmk,
  daily_minutes_needed, material_availability, material_provider,
  material_notes, delivery_method, delivery_notes, location, work_mode, deadline_date
) on public.opportunities to authenticated;

revoke all on public.applications from anon, authenticated;
grant select on public.applications to authenticated;
grant insert (opportunity_id, worker_id, status, worker_message, deadline_confirmed) on public.applications to authenticated;
grant update (status, submission_image_url, submission_notes, updated_at) on public.applications to authenticated;

revoke all on public.payout_transactions from anon, authenticated;
grant select on public.payout_transactions to authenticated;

revoke all on public.circle_posts from anon, authenticated;
grant select, insert on public.circle_posts to authenticated;

revoke all on public.circle_post_likes from anon, authenticated;
grant select on public.circle_post_likes to authenticated;

revoke all on public.household_items from anon, authenticated;
grant select, insert, update, delete on public.household_items to authenticated;

-- Table RLS Policies

-- Craft Skills & Products
create policy "Craft skills readable by everyone"
  on public.craft_skills for select using (true);

create policy "Craft products readable by everyone"
  on public.craft_products for select using (true);

-- Profiles
create policy "Profiles visible to owner and assessor"
  on public.profiles for select to authenticated
  using (id = (select auth.uid()) or (select public.is_learning_assessor()));

create policy "Profile owner may create profile"
  on public.profiles for insert to authenticated
  with check (id = (select auth.uid()));

create policy "Profile owner may update allowed fields"
  on public.profiles for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

-- Learning Modules, Checklists, Assessments & Progress
create policy "Learning modules readable by everyone"
  on public.learning_modules for select using (true);

create policy "Checklist owner can read and write"
  on public.learning_checklists for all to authenticated
  using (worker_id = (select auth.uid()))
  with check (worker_id = (select auth.uid()));

create policy "Assessment owner or reviewer can read"
  on public.learning_assessments for select to authenticated
  using (worker_id = (select auth.uid()) or (select public.is_learning_assessor()));

create policy "Worker can read own progress"
  on public.worker_module_progress for select to authenticated
  using (worker_id = (select auth.uid()));

-- Opportunities
create policy "Opportunities readable by everyone"
  on public.opportunities for select using (true);

create policy "Vendors insert own opportunities"
  on public.opportunities for insert to authenticated
  with check (
    vendor_id = (select auth.uid())
    and public.current_user_role() = 'vendor'
    and status = 'open'
    and exists (
      select 1 from public.craft_products cp
      where cp.skill_slug = skill_required
        and cp.title = title
        and cp.is_active
    )
    and material_provider is not null
    and delivery_method is not null
    and quantity between 1 and 999
    and daily_minutes_needed between 15 and 120
    and pay_amount_mmk >= 1000
    and pay_amount_mmk % 500 = 0
    and deadline_date > (now() at time zone 'Asia/Yangon')::date
    and length(description) <= 400
  );

create policy "Vendors update own open opportunities"
  on public.opportunities for update to authenticated
  using (vendor_id = (select auth.uid()) and status = 'open')
  with check (vendor_id = (select auth.uid()) and status = 'open');

-- Applications
create policy "Applications visible to applicant and opportunity owner"
  on public.applications for select to authenticated
  using (
    worker_id = (select auth.uid())
    or exists (
      select 1 from public.opportunities o
      where o.id = opportunity_id and o.vendor_id = (select auth.uid())
    )
  );

create policy "Work-ready Workers can apply for matching open Opportunities"
  on public.applications for insert to authenticated
  with check (
    worker_id = (select auth.uid())
    and status = 'applied'
    and submission_image_url is null
    and submission_notes is null
    and length(worker_message) <= 500
    and exists (
      select 1 from public.opportunities o
      join public.profiles p on p.id = (select auth.uid())
      where o.id = opportunity_id
        and o.status = 'open'
        and p.role = 'worker'
        and p.is_work_ready
        and o.skill_required = any(p.skills)
        and p.daily_minutes >= o.daily_minutes_needed
    )
  );

create policy "Workers submit work on assigned applications"
  on public.applications for update to authenticated
  using ((select auth.uid()) = worker_id and status = 'assigned')
  with check (
    (select auth.uid()) = worker_id
    and status = 'submitted'
    and submission_notes is not null
    and length(trim(submission_notes)) > 0
  );

-- Payout Transactions
create policy "Payout transactions visible to worker or vendor"
  on public.payout_transactions for select to authenticated
  using (worker_id = (select auth.uid()) or vendor_id = (select auth.uid()));

-- Circle Posts & Likes
create policy "Circle posts readable by Workers only"
  on public.circle_posts for select to authenticated
  using (public.current_user_role() = 'worker');

create policy "Circle posts insertable by Workers only"
  on public.circle_posts for insert to authenticated
  with check (author_id = (select auth.uid()) and public.current_user_role() = 'worker');

create policy "Circle post likes readable by Workers"
  on public.circle_post_likes for select to authenticated
  using (public.current_user_role() = 'worker');

-- Household Items
create policy "Worker manages own household routine"
  on public.household_items for all to authenticated
  using (worker_id = (select auth.uid()) and public.current_user_role() = 'worker')
  with check (worker_id = (select auth.uid()) and public.current_user_role() = 'worker');

-- Storage Policies (standardized names)
drop policy if exists "Public read access for LatTwel uploads" on storage.objects;
drop policy if exists "Authenticated users can upload to LatTwel bucket" on storage.objects;
drop policy if exists "Private learning evidence read" on storage.objects;

create policy "LatTwel uploads read"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'her-uploads'
    and public.her_can_read_upload(name, owner_id)
  );

create policy "LatTwel uploads insert"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'her-uploads'
    and (select auth.role()) = 'authenticated'
    and (
      split_part(name, '/', 1) in ('practice-samples', 'circle-posts')
      or (
        split_part(name, '/', 1) = 'work-submissions'
        and split_part(name, '/', 2) = (select auth.uid())::text
        and public.current_user_role() = 'worker'
        and exists (
          select 1 from public.applications a
          where a.worker_id = (select auth.uid())
            and a.id::text = split_part(name, '/', 3)
            and a.status = 'assigned'
        )
      )
    )
  );

create policy "Private learning evidence read"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'learning-evidence'
    and (
      (storage.foldername(name))[1] = (select auth.uid())::text
      or (
        (select public.is_learning_assessor())
        and exists (
          select 1 from public.learning_assessments a
          where name = any(a.photographs)
        )
      )
    )
  );
