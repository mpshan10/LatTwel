-- LatTwel Circle: Interest-Based Communities, Threaded Comments & Worker-Only Peer Matching

-- 1. Profile discoverability flag (default true, 1-click pause toggle)
alter table public.profiles
  add column if not exists peer_matching_enabled boolean not null default true;

grant update (peer_matching_enabled) on public.profiles to authenticated;

-- 2. Curated Communities
create table if not exists public.communities (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name_en text not null,
  name_my text not null,
  description_my text not null,
  skill_slug text references public.craft_skills(slug) on update cascade,
  category text not null check (category in ('craft', 'life')),
  accent_color text not null default '#5b34b4',
  icon_name text not null default 'sparkles',
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

insert into public.communities (slug, name_en, name_my, description_my, skill_slug, category, accent_color, icon_name, sort_order)
values
  ('crochet', 'Crochet', 'ဇာထိုးပညာ', 'ချည်သားဇာထိုးနည်းစနစ်များ၊ လက်ရာနမူနာများနှင့် အိမ်တွင်းအော်ဒါအတွေ့အကြုံများ မျှဝေရာနေရာ။', 'crochet', 'craft', '#5b34b4', 'scissors', 1),
  ('tatting', 'Tatting', 'တက်တင်း ဇာထိုး', 'တက်တင်းဇာထိုး လက်ရာနုနယ်မှုများ၊ ချည်ချိတ်နည်းနှင့် ပုံစံသစ်များ ဆွေးနွေးရာနေရာ။', 'tatting', 'craft', '#7c3aed', 'sparkles', 2),
  ('needle-felting', 'Needle Felting', 'သိုးမွှေးအပ်ထိုး', 'သိုးမွှေးအပ်ထိုး အရုပ်ငယ်များနှင့် ပုံဖော်နည်းအကြံဉာဏ်များ ဖလှယ်ရာနေရာ။', 'needle felting', 'craft', '#b45309', 'heart', 3),
  ('pipe-cleaner-crafts', 'Pipe Cleaner Crafts', 'ပိုက်သန့်စင်တံ လက်မှု', 'ပိုက်သန့်စင်တံ ပန်းပွင့်နှင့် အလှဆင်လက်မှုပညာများ အတူတကွ လေ့ကျင့်ရာနေရာ။', 'pipe cleaner crafts', 'craft', '#0f766e', 'flower', 4),
  ('embroidery', 'Embroidery', 'ပန်းထိုးပညာ', 'ပန်းထိုးချုပ်ရိုးနည်းများ၊ အရောင်စပ်နည်းနှင့် အထည်ပေါ်ပုံဖော်နည်းများ မျှဝေရာနေရာ။', 'embroidery', 'craft', '#be185d', 'palette', 5),
  ('flower-boutique', 'Flower Boutique', 'ပန်းစည်းပြုလုပ်ခြင်း', 'ပန်းစည်းထုပ်ပိုးနည်း၊ အရောင်ရွေးချယ်မှုနှင့် လက်ဆောင်ပန်းစည်းဖန်တီးမှုများ မျှဝေရာနေရာ။', 'flower boutique', 'craft', '#db2777', 'flower2', 6),
  ('caregiving-balance', 'Caregiving & Time Balance', 'မိသားစုနှင့် အချိန်စီမံခန့်ခွဲမှု', 'မိသားစုတာဝန်များနှင့် လေ့လာချိန်၊ အလုပ်ချိန်ကို ဟန်ချက်ညီအောင် ညှိယူနည်းများ မျှဝေရာနေရာ။', null, 'life', '#0369a1', 'clock', 7),
  ('first-opportunity', 'First Opportunity & Pricing', 'ပထမဆုံး အလုပ်နှင့် ဈေးနှုန်း', 'ပထမဆုံး အလုပ်လျှောက်ထားနည်း၊ လက်ရာအရည်အသွေးထိန်းသိမ်းမှုနှင့် MMK ဝင်ငွေအတွေ့အကြုံများ။', null, 'life', '#047857', 'briefcase', 8),
  ('general-lounge', 'General Lounge', 'အထွေထွေ စကားဝိုင်း', 'လုပ်သားအချင်းချင်း နှုတ်ဆက်စကားပြောရန်၊ အားပေးကူညီရန်နှင့် နေ့စဉ်အတွေ့အကြုံများ မျှဝေရန်။', null, 'life', '#4f46e5', 'message-circle', 9)
on conflict (slug) do update set
  name_en = excluded.name_en,
  name_my = excluded.name_my,
  description_my = excluded.description_my,
  skill_slug = excluded.skill_slug,
  category = excluded.category,
  accent_color = excluded.accent_color,
  icon_name = excluded.icon_name,
  sort_order = excluded.sort_order;

-- 3. Community Memberships
create table if not exists public.community_memberships (
  community_id uuid not null references public.communities(id) on delete cascade,
  worker_id uuid not null references public.profiles(id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (community_id, worker_id)
);

create index if not exists idx_community_memberships_worker
  on public.community_memberships(worker_id);

-- 4. Upgrade circle_posts (Community, Title, Flairs, Comments Count)
alter table public.circle_posts
  add column if not exists community_id uuid references public.communities(id) on delete cascade,
  add column if not exists title text not null default '',
  add column if not exists comments_count integer not null default 0 check (comments_count >= 0);

alter table public.circle_posts
  drop constraint if exists circle_posts_tag_check;

alter table public.circle_posts
  add constraint circle_posts_tag_check
  check (tag in ('Tips', 'Wins', 'Support', 'Question', 'Progress'));

-- Non-destructive backfill for existing circle_posts
update public.circle_posts cp
set community_id = case
  when cp.content ~* '(ဇာထိုး|စားပွဲခင်း|ခွက်အောက်ခံ|crochet)'
    then (select id from public.communities where slug = 'crochet' limit 1)
  else (select id from public.communities where slug = 'general-lounge' limit 1)
end
where cp.community_id is null;

update public.circle_posts
set title = left(trim(content), 80)
where length(trim(title)) = 0;

alter table public.circle_posts
  alter column community_id set not null;

alter table public.circle_posts
  add constraint circle_posts_title_length_check check (length(trim(title)) between 1 and 160);

alter table public.circle_posts
  add constraint circle_posts_content_length_check check (length(trim(content)) between 1 and 2000);

create index if not exists idx_circle_posts_community
  on public.circle_posts(community_id, created_at desc);

-- 5. Circle Comments (2-level threading) & Upvotes
create table if not exists public.circle_comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.circle_posts(id) on delete cascade,
  parent_id uuid references public.circle_comments(id) on delete cascade,
  author_id uuid not null references public.profiles(id) on delete cascade,
  content text not null check (length(trim(content)) between 1 and 1200),
  is_deleted boolean not null default false,
  upvotes_count integer not null default 0 check (upvotes_count >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_circle_comments_post
  on public.circle_comments(post_id, created_at asc);

create index if not exists idx_circle_comments_parent
  on public.circle_comments(parent_id);

create trigger set_circle_comments_updated_at
  before update on public.circle_comments
  for each row execute function public.set_updated_at();

create or replace function public.circle_comments_enforce_depth()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_parent_post uuid;
  v_parent_parent uuid;
begin
  if new.parent_id is not null then
    select post_id, parent_id
      into v_parent_post, v_parent_parent
    from public.circle_comments
    where id = new.parent_id;

    if not found then
      raise exception 'Parent comment not found';
    end if;

    if v_parent_post <> new.post_id then
      raise exception 'Reply must belong to the same Circle Post';
    end if;

    if v_parent_parent is not null then
      raise exception 'Comments support at most two levels of nesting';
    end if;
  end if;
  return new;
end;
$$;
revoke all on function public.circle_comments_enforce_depth() from public, anon, authenticated;

create trigger trg_circle_comments_enforce_depth
  before insert on public.circle_comments
  for each row execute function public.circle_comments_enforce_depth();

create table if not exists public.circle_comment_upvotes (
  comment_id uuid not null references public.circle_comments(id) on delete cascade,
  worker_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (comment_id, worker_id)
);

create index if not exists idx_circle_comment_upvotes_worker
  on public.circle_comment_upvotes(worker_id);

-- 6. Learning Partner Requests (directed pair for asymmetric decline safety)
create table if not exists public.learning_partner_requests (
  id uuid primary key default gen_random_uuid(),
  sender_id uuid not null references public.profiles(id) on delete cascade,
  recipient_id uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'accepted', 'declined')),
  intro_note text not null default '' check (length(intro_note) <= 200),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (sender_id <> recipient_id),
  unique (sender_id, recipient_id)
);

create index if not exists idx_learning_partner_requests_sender
  on public.learning_partner_requests(sender_id);

create index if not exists idx_learning_partner_requests_recipient
  on public.learning_partner_requests(recipient_id);

create trigger set_learning_partner_requests_updated_at
  before update on public.learning_partner_requests
  for each row execute function public.set_updated_at();

-- 7. Strict Worker-Only RLS & Least-Privilege Grants
alter table public.communities enable row level security;
alter table public.community_memberships enable row level security;
alter table public.circle_comments enable row level security;
alter table public.circle_comment_upvotes enable row level security;
alter table public.learning_partner_requests enable row level security;

revoke all on public.communities from public, anon, authenticated;
grant select on public.communities to authenticated;

revoke all on public.community_memberships from public, anon, authenticated;
grant select, insert, delete on public.community_memberships to authenticated;

revoke all on public.circle_comments from public, anon, authenticated;
grant select, delete on public.circle_comments to authenticated;

revoke all on public.circle_comment_upvotes from public, anon, authenticated;
grant select, insert, delete on public.circle_comment_upvotes to authenticated;

revoke all on public.learning_partner_requests from public, anon, authenticated;
grant select, delete on public.learning_partner_requests to authenticated;

grant delete on public.circle_posts to authenticated;
grant insert, delete on public.circle_post_likes to authenticated;

create policy "Communities readable by Workers only"
  on public.communities for select to authenticated
  using (public.current_user_role() = 'worker');

create policy "Memberships readable by Workers only"
  on public.community_memberships for select to authenticated
  using (public.current_user_role() = 'worker');

create policy "Workers can join communities"
  on public.community_memberships for insert to authenticated
  with check (worker_id = (select auth.uid()) and public.current_user_role() = 'worker');

create policy "Workers can leave communities"
  on public.community_memberships for delete to authenticated
  using (worker_id = (select auth.uid()) and public.current_user_role() = 'worker');

create policy "Workers can delete own circle posts"
  on public.circle_posts for delete to authenticated
  using (author_id = (select auth.uid()) and public.current_user_role() = 'worker');

create policy "Workers can upvote circle posts"
  on public.circle_post_likes for insert to authenticated
  with check (worker_id = (select auth.uid()) and public.current_user_role() = 'worker');

create policy "Workers can remove own circle post upvote"
  on public.circle_post_likes for delete to authenticated
  using (worker_id = (select auth.uid()) and public.current_user_role() = 'worker');

create policy "Circle comments readable by Workers only"
  on public.circle_comments for select to authenticated
  using (public.current_user_role() = 'worker');

create policy "Workers can delete own leaf circle comments"
  on public.circle_comments for delete to authenticated
  using (
    author_id = (select auth.uid())
    and public.current_user_role() = 'worker'
    and not exists (
      select 1 from public.circle_comments child where child.parent_id = id
    )
  );

create policy "Circle comment upvotes readable by Workers only"
  on public.circle_comment_upvotes for select to authenticated
  using (public.current_user_role() = 'worker');

create policy "Workers can upvote circle comments"
  on public.circle_comment_upvotes for insert to authenticated
  with check (worker_id = (select auth.uid()) and public.current_user_role() = 'worker');

create policy "Workers can remove own circle comment upvote"
  on public.circle_comment_upvotes for delete to authenticated
  using (worker_id = (select auth.uid()) and public.current_user_role() = 'worker');

create policy "Workers read own learning partner requests"
  on public.learning_partner_requests for select to authenticated
  using (
    public.current_user_role() = 'worker'
    and (sender_id = (select auth.uid()) or recipient_id = (select auth.uid()))
  );

create policy "Workers can cancel pending or remove accepted learning partners"
  on public.learning_partner_requests for delete to authenticated
  using (
    public.current_user_role() = 'worker'
    and (
      (status = 'pending' and sender_id = (select auth.uid()))
      or (status = 'accepted' and (sender_id = (select auth.uid()) or recipient_id = (select auth.uid())))
    )
  );

-- 8. Counter Sync Triggers (likes, comment upvotes, comment counts)
create or replace function public.sync_circle_post_likes_count()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    update public.circle_posts
      set likes_count = (select count(*) from public.circle_post_likes where post_id = new.post_id)
    where id = new.post_id;
    return new;
  elsif tg_op = 'DELETE' then
    update public.circle_posts
      set likes_count = (select count(*) from public.circle_post_likes where post_id = old.post_id)
    where id = old.post_id;
    return old;
  end if;
  return null;
end;
$$;
revoke all on function public.sync_circle_post_likes_count() from public, anon, authenticated;

create trigger trg_sync_circle_post_likes_count
  after insert or delete on public.circle_post_likes
  for each row execute function public.sync_circle_post_likes_count();

create or replace function public.sync_circle_comment_upvotes_count()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    update public.circle_comments
      set upvotes_count = (select count(*) from public.circle_comment_upvotes where comment_id = new.comment_id)
    where id = new.comment_id;
    return new;
  elsif tg_op = 'DELETE' then
    update public.circle_comments
      set upvotes_count = (select count(*) from public.circle_comment_upvotes where comment_id = old.comment_id)
    where id = old.comment_id;
    return old;
  end if;
  return null;
end;
$$;
revoke all on function public.sync_circle_comment_upvotes_count() from public, anon, authenticated;

create trigger trg_sync_circle_comment_upvotes_count
  after insert or delete on public.circle_comment_upvotes
  for each row execute function public.sync_circle_comment_upvotes_count();

create or replace function public.sync_circle_post_comments_count()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    update public.circle_posts
      set comments_count = (select count(*) from public.circle_comments where post_id = new.post_id and not is_deleted)
    where id = new.post_id;
    return new;
  elsif tg_op = 'DELETE' then
    update public.circle_posts
      set comments_count = (select count(*) from public.circle_comments where post_id = old.post_id and not is_deleted)
    where id = old.post_id;
    return old;
  elsif tg_op = 'UPDATE' and new.is_deleted is distinct from old.is_deleted then
    update public.circle_posts
      set comments_count = (select count(*) from public.circle_comments where post_id = new.post_id and not is_deleted)
    where id = new.post_id;
    return new;
  end if;
  return null;
end;
$$;
revoke all on function public.sync_circle_post_comments_count() from public, anon, authenticated;

create trigger trg_sync_circle_post_comments_count
  after insert or update or delete on public.circle_comments
  for each row execute function public.sync_circle_post_comments_count();

-- 9. Atomic Worker-Only RPCs

create or replace function public.ensure_worker_starter_communities()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_worker uuid := (select auth.uid());
  v_goal text;
begin
  if v_worker is null or public.current_user_role() <> 'worker' then
    return;
  end if;

  if exists (select 1 from public.community_memberships where worker_id = v_worker) then
    return;
  end if;

  select skill_goal into v_goal from public.profiles where id = v_worker;

  insert into public.community_memberships (community_id, worker_id)
  select c.id, v_worker
  from public.communities c
  where c.slug = 'general-lounge'
     or (v_goal is not null and c.skill_slug = v_goal)
  on conflict (community_id, worker_id) do nothing;
end;
$$;
revoke all on function public.ensure_worker_starter_communities() from public, anon;
grant execute on function public.ensure_worker_starter_communities() to authenticated;

create or replace function public.create_circle_post(
  p_community_id uuid,
  p_title text,
  p_tag text,
  p_content text,
  p_image_url text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_worker uuid := (select auth.uid());
  v_title text := trim(coalesce(p_title, ''));
  v_content text := trim(coalesce(p_content, ''));
  v_post_id uuid;
begin
  if v_worker is null or public.current_user_role() <> 'worker' then
    raise exception 'LatTwel Circle is only available to Workers';
  end if;

  if not exists (select 1 from public.communities where id = p_community_id) then
    raise exception 'Community not found';
  end if;

  if p_tag not in ('Tips', 'Wins', 'Support', 'Question', 'Progress') then
    raise exception 'Invalid Circle Post flair';
  end if;

  if length(v_title) < 1 or length(v_title) > 160 then
    raise exception 'Title must be between 1 and 160 characters';
  end if;

  if length(v_content) < 1 or length(v_content) > 2000 then
    raise exception 'Content must be between 1 and 2000 characters';
  end if;

  insert into public.community_memberships (community_id, worker_id)
  values (p_community_id, v_worker)
  on conflict (community_id, worker_id) do nothing;

  insert into public.circle_posts (author_id, community_id, title, tag, content, image_url)
  values (v_worker, p_community_id, v_title, p_tag, v_content, p_image_url)
  returning id into v_post_id;

  return v_post_id;
end;
$$;
revoke all on function public.create_circle_post(uuid, text, text, text, text) from public, anon;
grant execute on function public.create_circle_post(uuid, text, text, text, text) to authenticated;

create or replace function public.create_circle_comment(
  p_post_id uuid,
  p_content text,
  p_parent_id uuid default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_worker uuid := (select auth.uid());
  v_content text := trim(coalesce(p_content, ''));
  v_community_id uuid;
  v_comment_id uuid;
begin
  if v_worker is null or public.current_user_role() <> 'worker' then
    raise exception 'LatTwel Circle is only available to Workers';
  end if;

  if length(v_content) < 1 or length(v_content) > 1200 then
    raise exception 'Comment must be between 1 and 1200 characters';
  end if;

  select community_id into v_community_id
  from public.circle_posts
  where id = p_post_id
  for update;

  if not found then
    raise exception 'Circle Post not found';
  end if;

  insert into public.community_memberships (community_id, worker_id)
  values (v_community_id, v_worker)
  on conflict (community_id, worker_id) do nothing;

  insert into public.circle_comments (post_id, parent_id, author_id, content)
  values (p_post_id, p_parent_id, v_worker, v_content)
  returning id into v_comment_id;

  update public.circle_posts
    set comments_count = comments_count + 1
  where id = p_post_id;

  return v_comment_id;
end;
$$;
revoke all on function public.create_circle_comment(uuid, text, uuid) from public, anon;
grant execute on function public.create_circle_comment(uuid, text, uuid) to authenticated;

create or replace function public.soft_delete_circle_comment(p_comment_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_worker uuid := (select auth.uid());
begin
  if v_worker is null or public.current_user_role() <> 'worker' then
    raise exception 'LatTwel Circle is only available to Workers';
  end if;

  update public.circle_comments
    set is_deleted = true,
        content = '[ဖျက်လိုက်သော မှတ်ချက်]',
        updated_at = now()
  where id = p_comment_id
    and author_id = v_worker
    and exists (select 1 from public.circle_comments child where child.parent_id = p_comment_id);

  return found;
end;
$$;
revoke all on function public.soft_delete_circle_comment(uuid) from public, anon;
grant execute on function public.soft_delete_circle_comment(uuid) to authenticated;

create or replace function public.circle_worker_names()
returns table (
  id uuid,
  name text,
  is_work_ready boolean
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if (select auth.uid()) is null or public.current_user_role() <> 'worker' then
    raise exception 'LatTwel Circle is only available to Workers';
  end if;

  return query
  select p.id, p.name, p.is_work_ready
  from public.profiles p
  where p.role = 'worker';
end;
$$;
revoke all on function public.circle_worker_names() from public, anon;
grant execute on function public.circle_worker_names() to authenticated;

create or replace function public.worker_peer_directory()
returns table (
  id uuid,
  name text,
  bio text,
  skill_goal text,
  craft_interests text[],
  skills text[],
  is_work_ready boolean,
  work_mode text,
  daily_minutes integer,
  location text,
  peer_matching_enabled boolean,
  joined_community_slugs text[],
  posts_count bigint
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_worker uuid := (select auth.uid());
begin
  if v_worker is null or public.current_user_role() <> 'worker' then
    raise exception 'Peer Matching is only available to Workers';
  end if;

  return query
  select
    p.id,
    p.name,
    p.bio,
    p.skill_goal,
    p.craft_interests,
    p.skills,
    p.is_work_ready,
    p.work_mode,
    p.daily_minutes,
    p.location,
    p.peer_matching_enabled,
    coalesce(
      (
        select array_agg(c.slug order by c.sort_order)
        from public.community_memberships m
        join public.communities c on c.id = m.community_id
        where m.worker_id = p.id
      ),
      '{}'::text[]
    ) as joined_community_slugs,
    (
      select count(*)
      from public.circle_posts cp
      where cp.author_id = p.id
    ) as posts_count
  from public.profiles p
  where p.role = 'worker'
    and (
      p.id = v_worker
      or p.peer_matching_enabled = true
      or exists (
        select 1 from public.learning_partner_requests r
        where (r.sender_id = v_worker and r.recipient_id = p.id)
           or (r.recipient_id = v_worker and r.sender_id = p.id)
      )
    )
  order by p.created_at;
end;
$$;
revoke all on function public.worker_peer_directory() from public, anon;
grant execute on function public.worker_peer_directory() to authenticated;

create or replace function public.request_learning_partner(
  p_recipient_id uuid,
  p_intro_note text default ''
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_sender uuid := (select auth.uid());
  v_note text := left(trim(coalesce(p_intro_note, '')), 200);
  v_existing record;
  v_reverse record;
  v_id uuid;
begin
  if v_sender is null or public.current_user_role() <> 'worker' then
    raise exception 'Learning Partner requests are only available to Workers';
  end if;

  if p_recipient_id is null or p_recipient_id = v_sender then
    raise exception 'Choose another Worker to connect with';
  end if;

  if not exists (
    select 1 from public.profiles
    where id = p_recipient_id and role = 'worker' and peer_matching_enabled = true
  ) then
    raise exception 'This Worker is not currently accepting Peer Matching requests';
  end if;

  select * into v_existing
  from public.learning_partner_requests
  where sender_id = v_sender and recipient_id = p_recipient_id
  for update;

  if found then
    if v_existing.status = 'declined' then
      raise exception 'You cannot re-send a declined Learning Partner request';
    end if;
    return jsonb_build_object('id', v_existing.id, 'status', v_existing.status);
  end if;

  select * into v_reverse
  from public.learning_partner_requests
  where sender_id = p_recipient_id and recipient_id = v_sender
  for update;

  if found then
    if v_reverse.status = 'pending' then
      update public.learning_partner_requests
        set status = 'accepted',
            updated_at = now()
      where id = v_reverse.id;
      return jsonb_build_object('id', v_reverse.id, 'status', 'accepted');
    elsif v_reverse.status = 'accepted' then
      return jsonb_build_object('id', v_reverse.id, 'status', 'accepted');
    elsif v_reverse.status = 'declined' then
      update public.learning_partner_requests
        set sender_id = v_sender,
            recipient_id = p_recipient_id,
            status = 'pending',
            intro_note = v_note,
            updated_at = now()
      where id = v_reverse.id;
      return jsonb_build_object('id', v_reverse.id, 'status', 'pending');
    end if;
  end if;

  insert into public.learning_partner_requests (sender_id, recipient_id, status, intro_note)
  values (v_sender, p_recipient_id, 'pending', v_note)
  returning id into v_id;

  return jsonb_build_object('id', v_id, 'status', 'pending');
end;
$$;
revoke all on function public.request_learning_partner(uuid, text) from public, anon;
grant execute on function public.request_learning_partner(uuid, text) to authenticated;

create or replace function public.respond_learning_partner_request(
  p_request_id uuid,
  p_action text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_worker uuid := (select auth.uid());
begin
  if v_worker is null or public.current_user_role() <> 'worker' then
    raise exception 'Learning Partner requests are only available to Workers';
  end if;

  if p_action not in ('accepted', 'declined') then
    raise exception 'Invalid response action';
  end if;

  update public.learning_partner_requests
    set status = p_action,
        updated_at = now()
  where id = p_request_id
    and recipient_id = v_worker
    and status = 'pending';

  if not found then
    raise exception 'Pending Learning Partner request not found';
  end if;

  return jsonb_build_object('id', p_request_id, 'status', p_action);
end;
$$;
revoke all on function public.respond_learning_partner_request(uuid, text) from public, anon;
grant execute on function public.respond_learning_partner_request(uuid, text) to authenticated;

create or replace function public.set_peer_matching_enabled(p_enabled boolean)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_worker uuid := (select auth.uid());
begin
  if v_worker is null or public.current_user_role() <> 'worker' then
    raise exception 'Only Workers can update Peer Matching visibility';
  end if;

  update public.profiles
    set peer_matching_enabled = coalesce(p_enabled, true),
        updated_at = now()
  where id = v_worker;

  return coalesce(p_enabled, true);
end;
$$;
revoke all on function public.set_peer_matching_enabled(boolean) from public, anon;
grant execute on function public.set_peer_matching_enabled(boolean) to authenticated;
