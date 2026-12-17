-- LatTwel Circle: Live 1-to-1 Worker Direct Messaging (Talk to Any Worker)

create table if not exists public.circle_direct_messages (
  id uuid primary key default gen_random_uuid(),
  sender_id uuid not null references public.profiles(id) on delete cascade,
  recipient_id uuid not null references public.profiles(id) on delete cascade,
  body text not null check (length(trim(body)) between 1 and 1500),
  read_at timestamptz,
  created_at timestamptz not null default now(),
  check (sender_id <> recipient_id)
);

create index if not exists idx_circle_dm_pair_created
  on public.circle_direct_messages(least(sender_id, recipient_id), greatest(sender_id, recipient_id), created_at asc);

create index if not exists idx_circle_dm_recipient_unread
  on public.circle_direct_messages(recipient_id, created_at desc)
  where read_at is null;

alter table public.circle_direct_messages enable row level security;

revoke all on public.circle_direct_messages from public, anon, authenticated;
grant select on public.circle_direct_messages to authenticated;

create policy "Workers read own direct messages"
  on public.circle_direct_messages for select to authenticated
  using (
    public.current_user_role() = 'worker'
    and (sender_id = (select auth.uid()) or recipient_id = (select auth.uid()))
  );

create or replace function public.send_circle_direct_message(
  p_recipient_id uuid,
  p_body text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_sender uuid := (select auth.uid());
  v_body text := trim(coalesce(p_body, ''));
  v_row public.circle_direct_messages%rowtype;
begin
  if v_sender is null or public.current_user_role() <> 'worker' then
    raise exception 'Direct messages are only available to Workers';
  end if;

  if p_recipient_id is null or p_recipient_id = v_sender then
    raise exception 'Choose another Worker to message';
  end if;

  if not exists (
    select 1 from public.profiles
    where id = p_recipient_id and role = 'worker'
  ) then
    raise exception 'Recipient Worker not found';
  end if;

  if length(v_body) < 1 or length(v_body) > 1500 then
    raise exception 'Message must be between 1 and 1500 characters';
  end if;

  insert into public.circle_direct_messages (sender_id, recipient_id, body)
  values (v_sender, p_recipient_id, v_body)
  returning * into v_row;

  return to_jsonb(v_row);
end;
$$;
revoke all on function public.send_circle_direct_message(uuid, text) from public, anon;
grant execute on function public.send_circle_direct_message(uuid, text) to authenticated;

create or replace function public.mark_circle_conversation_read(p_other_worker_id uuid)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_worker uuid := (select auth.uid());
  v_count integer;
begin
  if v_worker is null or public.current_user_role() <> 'worker' then
    raise exception 'Direct messages are only available to Workers';
  end if;

  update public.circle_direct_messages
    set read_at = now()
  where sender_id = p_other_worker_id
    and recipient_id = v_worker
    and read_at is null;

  get diagnostics v_count = row_count;
  return coalesce(v_count, 0);
end;
$$;
revoke all on function public.mark_circle_conversation_read(uuid) from public, anon;
grant execute on function public.mark_circle_conversation_read(uuid) to authenticated;

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'circle_direct_messages'
  ) then
    alter publication supabase_realtime add table public.circle_direct_messages;
  end if;
end $$;

-- Seed 2 initial Burmese messages between existing Workers မေ and သီရိ
insert into public.circle_direct_messages (id, sender_id, recipient_id, body, read_at, created_at)
select
  '99999999-9999-4999-8999-999999999901'::uuid,
  '22222222-2222-4222-8222-222222222202'::uuid,
  '22222222-2222-4222-8222-222222222201'::uuid,
  'မင်္ဂလာပါ သီရိရေ! ဇာထိုးခွက်အောက်ခံ အနားသပ်နည်းနဲ့ ပတ်သက်ပြီး မေးချင်တာရှိရင် ဒီမှာ အချိန်မရွေး စကားပြောလို့ရပါတယ်နော်။',
  now() - interval '2 hours',
  now() - interval '3 hours'
where exists (select 1 from public.profiles where id = '22222222-2222-4222-8222-222222222201')
  and exists (select 1 from public.profiles where id = '22222222-2222-4222-8222-222222222202')
on conflict (id) do nothing;

insert into public.circle_direct_messages (id, sender_id, recipient_id, body, read_at, created_at)
select
  '99999999-9999-4999-8999-999999999902'::uuid,
  '22222222-2222-4222-8222-222222222201'::uuid,
  '22222222-2222-4222-8222-222222222202'::uuid,
  'ကျေးဇူးတင်ပါတယ် မေရေ! မနက်ဖြန် မနက် ၁၀ နာရီလောက် ချည်အမျိုးအစားလေး မေးပါဦးမယ်ရှင်။',
  null,
  now() - interval '1 hour'
where exists (select 1 from public.profiles where id = '22222222-2222-4222-8222-222222222201')
  and exists (select 1 from public.profiles where id = '22222222-2222-4222-8222-222222222202')
on conflict (id) do nothing;
