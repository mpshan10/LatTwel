-- LatTwel Core Schema & Extensible Craft Lookup Tables
create extension if not exists "pgcrypto";

-- Helper trigger function for updated_at columns
create or replace function public.set_updated_at()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- 1. Craft Skills (extensible lookup table replacing hardcoded skill checks)
create table if not exists public.craft_skills (
  slug text primary key,
  label text not null,
  label_my text not null default '',
  is_active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

-- 2. Craft Products (extensible catalog of Vendor-publishable opportunity titles)
create table if not exists public.craft_products (
  id uuid primary key default gen_random_uuid(),
  skill_slug text not null references public.craft_skills(slug) on update cascade,
  title text not null unique,
  is_active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

-- 3. Profiles (extends auth.users)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  name text not null,
  role text not null check (role in ('worker', 'vendor')),
  business_name text,
  bio text not null default '' check (length(bio) <= 500),
  skills text[] not null default '{}',
  is_work_ready boolean not null default false,
  experienced boolean not null default false,
  daily_minutes integer not null default 30 check (daily_minutes between 10 and 480),
  busy_hours text not null default '',
  skill_goal text not null default 'crochet',
  craft_interests text[] not null default '{}',
  location text check (location is null or length(location) <= 100),
  work_mode text not null default 'remote' check (work_mode in ('remote', 'pickup', 'hybrid')),
  practice_sample_url text,
  daily_plan_json jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 4. Learning Modules
create table if not exists public.learning_modules (
  id uuid primary key default gen_random_uuid(),
  skill text not null references public.craft_skills(slug) on update cascade,
  title text not null,
  summary text not null,
  steps jsonb not null default '[]'::jsonb,
  order_index integer not null,
  duration_minutes integer not null check (duration_minutes > 0),
  requires_practice_sample boolean not null default true,
  required_photo_count integer not null default 1 check (required_photo_count between 1 and 3),
  archived_at timestamptz,
  created_at timestamptz not null default now()
);

create unique index if not exists learning_modules_active_path_order
  on public.learning_modules(skill, order_index)
  where archived_at is null;

-- 5. Worker Module Progress
create table if not exists public.worker_module_progress (
  worker_id uuid not null references public.profiles(id) on delete cascade,
  module_id uuid not null references public.learning_modules(id) on delete cascade,
  completed boolean not null default false,
  practice_sample_url text,
  completed_at timestamptz,
  primary key (worker_id, module_id)
);

-- 6. Opportunities (Single-assignee production requests in MMK)
create table if not exists public.opportunities (
  id uuid primary key default gen_random_uuid(),
  vendor_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  description text not null default '' check (length(description) <= 400),
  skill_required text not null default 'crochet' references public.craft_skills(slug) on update cascade,
  quantity integer not null check (quantity > 0),
  pay_amount_mmk integer not null check (pay_amount_mmk > 0),
  daily_minutes_needed integer not null check (daily_minutes_needed > 0),
  material_availability text check (material_availability in ('provided', 'available', 'awaiting')),
  material_provider text check (material_provider in ('vendor', 'worker')),
  material_notes text check (material_notes is null or length(material_notes) <= 400),
  delivery_method text check (delivery_method in ('vendor_pickup', 'worker_delivery')),
  delivery_notes text check (delivery_notes is null or length(delivery_notes) <= 400),
  location text check (location is null or length(location) <= 100),
  work_mode text not null default 'remote' check (work_mode in ('remote', 'pickup', 'hybrid')),
  deadline_date date not null,
  status text not null default 'open' check (status in ('open', 'assigned', 'completed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 7. Applications (1-to-many per Opportunity; single active assignee invariant)
create table if not exists public.applications (
  id uuid primary key default gen_random_uuid(),
  opportunity_id uuid not null references public.opportunities(id) on delete cascade,
  worker_id uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'applied'
    check (status in ('applied', 'assigned', 'submitted', 'paid', 'not_selected')),
  worker_message text not null default '' check (length(worker_message) <= 500),
  deadline_confirmed boolean not null default false,
  submission_image_url text,
  submission_notes text,
  submitted_at timestamptz,
  paid_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (opportunity_id, worker_id)
);

create unique index if not exists applications_one_active_assignee
  on public.applications(opportunity_id)
  where status in ('assigned', 'submitted', 'paid');

-- 8. Payout Transactions (immutable financial ledger)
create table if not exists public.payout_transactions (
  id uuid primary key default gen_random_uuid(),
  application_id uuid not null unique references public.applications(id) on delete restrict,
  opportunity_id uuid not null references public.opportunities(id) on delete restrict,
  vendor_id uuid not null references public.profiles(id) on delete restrict,
  worker_id uuid not null references public.profiles(id) on delete restrict,
  amount_mmk integer not null check (amount_mmk > 0),
  currency text not null default 'MMK',
  status text not null default 'recorded' check (status in ('recorded', 'disbursed', 'failed')),
  payment_method text not null default 'platform_recorded',
  reference_note text not null default '',
  recorded_at timestamptz not null default now()
);

-- 9. Circle Posts & Likes (Worker-only community)
create table if not exists public.circle_posts (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references public.profiles(id) on delete cascade,
  tag text not null check (tag in ('Tips', 'Wins', 'Support')),
  content text not null,
  image_url text,
  likes_count integer not null default 0 check (likes_count >= 0),
  created_at timestamptz not null default now()
);

create table if not exists public.circle_post_likes (
  post_id uuid not null references public.circle_posts(id) on delete cascade,
  worker_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, worker_id)
);

-- 10. Household Routine Items (Worker-only private table)
create table if not exists public.household_items (
  id uuid primary key default gen_random_uuid(),
  worker_id uuid not null references public.profiles(id) on delete cascade,
  title text not null check (length(trim(title)) between 1 and 140),
  category text not null check (category in ('chore', 'meal', 'grocery', 'family')),
  time_window text not null default '' check (length(time_window) <= 80),
  estimated_minutes integer not null default 20 check (estimated_minutes between 5 and 240),
  done boolean not null default false,
  notes text not null default '' check (length(notes) <= 300),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Foreign-key and query indexes
create index if not exists idx_craft_products_skill on public.craft_products(skill_slug);
create index if not exists idx_learning_modules_skill on public.learning_modules(skill);
create index if not exists idx_worker_module_progress_module on public.worker_module_progress(module_id);
create index if not exists idx_opportunities_status on public.opportunities(status);
create index if not exists idx_opportunities_vendor on public.opportunities(vendor_id);
create index if not exists idx_opportunities_skill on public.opportunities(skill_required);
create index if not exists idx_applications_opportunity on public.applications(opportunity_id);
create index if not exists idx_applications_worker on public.applications(worker_id);
create index if not exists idx_payout_transactions_opportunity on public.payout_transactions(opportunity_id);
create index if not exists idx_payout_transactions_vendor on public.payout_transactions(vendor_id);
create index if not exists idx_payout_transactions_worker on public.payout_transactions(worker_id);
create index if not exists idx_circle_posts_created on public.circle_posts(created_at desc);
create index if not exists idx_circle_posts_author on public.circle_posts(author_id);
create index if not exists idx_circle_post_likes_worker on public.circle_post_likes(worker_id);
create index if not exists idx_household_items_worker on public.household_items(worker_id, created_at desc);
