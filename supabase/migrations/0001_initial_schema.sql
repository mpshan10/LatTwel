-- LatTwel Initial Schema (ADR-0001 & ADR-0002)
-- Canonical domain vocabulary: Worker, Vendor, Opportunity, Application,
-- Learning Path/Module, Practice Sample, Work Submission, Daily Plan, Circle Post.

create extension if not exists "pgcrypto";

-- 1. Profiles (extends auth.users)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  name text not null,
  role text not null check (role in ('worker', 'vendor')),
  business_name text,
  skills text[] not null default '{}',
  is_work_ready boolean not null default false,
  experienced boolean not null default false,
  daily_minutes integer not null default 30 check (daily_minutes between 10 and 480),
  busy_hours text not null default '',
  skill_goal text not null default 'crochet',
  practice_sample_url text,
  daily_plan_json jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. Learning Modules (Crochet Learning Path for MVP)
create table if not exists public.learning_modules (
  id uuid primary key default gen_random_uuid(),
  skill text not null default 'crochet',
  title text not null,
  summary text not null,
  steps jsonb not null default '[]'::jsonb,
  order_index integer not null,
  duration_minutes integer not null check (duration_minutes > 0),
  requires_practice_sample boolean not null default false,
  created_at timestamptz not null default now(),
  unique (skill, order_index)
);

-- 3. Worker Module Progress
create table if not exists public.worker_module_progress (
  worker_id uuid not null references public.profiles(id) on delete cascade,
  module_id uuid not null references public.learning_modules(id) on delete cascade,
  completed boolean not null default false,
  practice_sample_url text,
  completed_at timestamptz,
  primary key (worker_id, module_id)
);

-- 4. Opportunities (Single-assignee production requests in MMK)
create table if not exists public.opportunities (
  id uuid primary key default gen_random_uuid(),
  vendor_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  description text not null default '',
  skill_required text not null default 'crochet',
  quantity integer not null check (quantity > 0),
  pay_amount_mmk integer not null check (pay_amount_mmk > 0),
  daily_minutes_needed integer not null check (daily_minutes_needed > 0),
  deadline_date date not null,
  status text not null default 'open' check (status in ('open', 'assigned', 'completed')),
  created_at timestamptz not null default now()
);

-- 5. Applications (1-to-many per Opportunity; linear fulfillment lifecycle)
create table if not exists public.applications (
  id uuid primary key default gen_random_uuid(),
  opportunity_id uuid not null references public.opportunities(id) on delete cascade,
  worker_id uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'applied'
    check (status in ('applied', 'assigned', 'submitted', 'paid', 'not_selected')),
  submission_image_url text,
  submission_notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (opportunity_id, worker_id)
);

-- 6. Circle Posts (Worker-only community)
create table if not exists public.circle_posts (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references public.profiles(id) on delete cascade,
  tag text not null check (tag in ('Tips', 'Wins', 'Support')),
  content text not null,
  image_url text,
  likes_count integer not null default 0 check (likes_count >= 0),
  created_at timestamptz not null default now()
);

-- Indexes
create index if not exists idx_opportunities_status on public.opportunities(status);
create index if not exists idx_applications_opportunity on public.applications(opportunity_id);
create index if not exists idx_applications_worker on public.applications(worker_id);
create index if not exists idx_circle_posts_created on public.circle_posts(created_at desc);

-- Helper: check current user's role
create or replace function public.current_user_role()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select role from public.profiles where id = auth.uid();
$$;

-- Atomic RPC: Vendor assigns 1 Worker to an Opportunity
create or replace function public.assign_application(p_application_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_opp_id uuid;
  v_vendor_id uuid;
  v_opp_status text;
begin
  select a.opportunity_id, o.vendor_id, o.status
    into v_opp_id, v_vendor_id, v_opp_status
  from public.applications a
  join public.opportunities o on o.id = a.opportunity_id
  where a.id = p_application_id
    and a.status = 'applied';

  if v_opp_id is null then
    raise exception 'Application not found or not in applied state';
  end if;

  if v_vendor_id <> auth.uid() then
    raise exception 'Only the owning Vendor can assign this Opportunity';
  end if;

  if v_opp_status <> 'open' then
    raise exception 'Opportunity is no longer open';
  end if;

  update public.opportunities
    set status = 'assigned'
  where id = v_opp_id;

  update public.applications
    set status = 'assigned', updated_at = now()
  where id = p_application_id;

  update public.applications
    set status = 'not_selected', updated_at = now()
  where opportunity_id = v_opp_id
    and id <> p_application_id
    and status = 'applied';
end;
$$;

-- Atomic RPC: Vendor approves Work Submission and records MMK payout
create or replace function public.approve_application_payout(p_application_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_opp_id uuid;
  v_vendor_id uuid;
begin
  select a.opportunity_id, o.vendor_id
    into v_opp_id, v_vendor_id
  from public.applications a
  join public.opportunities o on o.id = a.opportunity_id
  where a.id = p_application_id
    and a.status = 'submitted';

  if v_opp_id is null then
    raise exception 'Application not found or not in submitted state';
  end if;

  if v_vendor_id <> auth.uid() then
    raise exception 'Only the owning Vendor can approve payout';
  end if;

  update public.applications
    set status = 'paid', updated_at = now()
  where id = p_application_id;

  update public.opportunities
    set status = 'completed'
  where id = v_opp_id;
end;
$$;

-- Atomic RPC: Like a Circle Post (Workers only)
create or replace function public.increment_circle_post_likes(p_post_id uuid)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_likes integer;
begin
  if public.current_user_role() <> 'worker' then
    raise exception 'LatTwel Circle is only available to Workers';
  end if;

  update public.circle_posts
    set likes_count = likes_count + 1
  where id = p_post_id
  returning likes_count into v_likes;

  return coalesce(v_likes, 0);
end;
$$;

-- Enable Row Level Security
alter table public.profiles enable row level security;
alter table public.learning_modules enable row level security;
alter table public.worker_module_progress enable row level security;
alter table public.opportunities enable row level security;
alter table public.applications enable row level security;
alter table public.circle_posts enable row level security;

-- RLS Policies
create policy "Profiles readable by everyone for impact & matching"
  on public.profiles for select using (true);

create policy "Users manage own profile"
  on public.profiles for all
  using (auth.uid() = id)
  with check (auth.uid() = id);

create policy "Learning modules readable by everyone"
  on public.learning_modules for select using (true);

create policy "Workers manage own module progress"
  on public.worker_module_progress for all
  using (auth.uid() = worker_id)
  with check (auth.uid() = worker_id);

create policy "Opportunities readable by everyone"
  on public.opportunities for select using (true);

create policy "Vendors insert own opportunities"
  on public.opportunities for insert
  with check (auth.uid() = vendor_id and public.current_user_role() = 'vendor');

create policy "Vendors update own opportunities"
  on public.opportunities for update
  using (auth.uid() = vendor_id);

create policy "Applications readable by impact queries, applicant, or owning vendor"
  on public.applications for select using (true);

create policy "Workers insert own applications"
  on public.applications for insert
  with check (auth.uid() = worker_id and public.current_user_role() = 'worker');

create policy "Workers submit work on assigned applications"
  on public.applications for update
  using (auth.uid() = worker_id and status = 'assigned')
  with check (auth.uid() = worker_id and status = 'submitted');

create policy "Circle posts readable by Workers only"
  on public.circle_posts for select
  using (public.current_user_role() = 'worker');

create policy "Circle posts insertable by Workers only"
  on public.circle_posts for insert
  with check (auth.uid() = author_id and public.current_user_role() = 'worker');

-- Storage bucket for Practice Samples, Work Submissions, and Circle photos
insert into storage.buckets (id, name, public)
values ('her-uploads', 'her-uploads', true)
on conflict (id) do nothing;

create policy "Public read access for LatTwel uploads"
  on storage.objects for select
  using (bucket_id = 'her-uploads');

create policy "Authenticated users can upload to LatTwel bucket"
  on storage.objects for insert
  with check (bucket_id = 'her-uploads' and auth.role() = 'authenticated');
