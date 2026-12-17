-- LatTwel Intelligence (ADR-0003): Household Routine, location/work_mode preferences,
-- and strict Worker-only RLS with column-level profile grants preserved from 0002.

-- 1. Optional location & work_mode preferences on profiles (coarse city/township only)
alter table public.profiles
  add column if not exists location text check (location is null or length(location) <= 100),
  add column if not exists work_mode text not null default 'remote'
    check (work_mode in ('remote', 'pickup', 'hybrid'));

-- Preserve 0002's revoked broad insert/update on profiles: grant ONLY these new columns.
grant insert (location, work_mode) on public.profiles to authenticated;
grant update (location, work_mode) on public.profiles to authenticated;

-- 2. Optional location & work_mode on opportunities
alter table public.opportunities
  add column if not exists location text check (location is null or length(location) <= 100),
  add column if not exists work_mode text not null default 'remote'
    check (work_mode in ('remote', 'pickup', 'hybrid'));

-- 3. Household Routine items (Worker-only private table)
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

create index if not exists idx_household_items_worker
  on public.household_items(worker_id, created_at desc);

alter table public.household_items enable row level security;

revoke all on public.household_items from anon, authenticated;
grant select, insert, update, delete on public.household_items to authenticated;

drop policy if exists "Worker manages own household routine" on public.household_items;
create policy "Worker manages own household routine"
  on public.household_items
  for all
  to authenticated
  using (
    worker_id = (select auth.uid())
    and public.current_user_role() = 'worker'
  )
  with check (
    worker_id = (select auth.uid())
    and public.current_user_role() = 'worker'
  );
