-- Optional Web Push subscription store for background 5 AM / timed Worker alarms.
create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  worker_id uuid not null references public.profiles(id) on delete cascade,
  endpoint text not null check (length(endpoint) between 10 and 1000),
  p256dh text not null check (length(p256dh) between 10 and 300),
  auth text not null check (length(auth) between 6 and 200),
  created_at timestamptz not null default now(),
  unique (worker_id, endpoint)
);

alter table public.push_subscriptions enable row level security;

revoke all on public.push_subscriptions from anon, authenticated;
grant select, insert, delete on public.push_subscriptions to authenticated;

drop policy if exists "Worker manages own push subscriptions" on public.push_subscriptions;
create policy "Worker manages own push subscriptions"
  on public.push_subscriptions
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
