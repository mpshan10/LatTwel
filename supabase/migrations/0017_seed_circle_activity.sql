-- LatTwel Circle Seed: Initial Memberships, Discussions, 2-Level Comments & Learning Partner Requests
-- Safe, idempotent migration: enriches only seeded demo Workers and preserves all user-registered accounts.

-- 1. Enrich seeded demo Workers with realistic multi-craft interests for Peer Matching
update public.profiles
set craft_interests = array['crochet', 'embroidery']
where id = '22222222-2222-4222-8222-222222222201'
  and craft_interests = array['crochet'];

update public.profiles
set craft_interests = array['crochet', 'tatting']
where id = '22222222-2222-4222-8222-222222222210';

update public.profiles
set craft_interests = array['crochet', 'flower boutique']
where id = '22222222-2222-4222-8222-222222222211';

update public.profiles
set craft_interests = array['crochet', 'embroidery', 'tatting']
where id = '22222222-2222-4222-8222-222222222212';

update public.profiles
set craft_interests = array['crochet', 'needle felting']
where id = '22222222-2222-4222-8222-222222222213';

-- 2. Starter Community Memberships for all existing Workers
insert into public.community_memberships (community_id, worker_id)
select c.id, p.id
from public.profiles p
join public.communities c
  on c.slug = 'general-lounge'
  or c.skill_slug = p.skill_goal
  or c.skill_slug = any(p.craft_interests)
  or (p.is_work_ready and c.slug in ('caregiving-balance', 'first-opportunity'))
where p.role = 'worker'
on conflict (community_id, worker_id) do nothing;

-- 3. Seed 8 authentic Circle Posts across craft and life communities
insert into public.circle_posts (id, author_id, community_id, title, tag, content, likes_count, created_at)
select
  '66666666-6666-4666-8666-666666666603'::uuid,
  '22222222-2222-4222-8222-222222222210'::uuid,
  c.id,
  'တစ်နေ့ ၄၅ မိနစ်အတွင်း ခွက်အောက်ခံ ၅ ခု ပြီးအောင် ထိုးနည်း',
  'Progress',
  'မနက်ပိုင်း ကလေးကျောင်းပို့ပြီးချိန်လေးမှာ ချည်လုံးတွေကို အရောင်အလိုက် ကြိုခွဲထားလိုက်တော့ တစ်နေ့ ၄၅ မိနစ်တည်းနဲ့ ခွက်အောက်ခံ ၅ ခု ပုံမှန်ပြီးလာပါတယ်။ အစပိုင်းမှာတော့ လက်ကောက်ဝတ် မညောင်းအောင် ၁၅ မိနစ်တစ်ခါ နားပေးပါတယ်။',
  9,
  now() - interval '2 days'
from public.communities c
where c.slug = 'crochet'
  and exists (select 1 from public.profiles p where p.id = '22222222-2222-4222-8222-222222222210')
on conflict (id) do nothing;

insert into public.circle_posts (id, author_id, community_id, title, tag, content, likes_count, created_at)
select
  '66666666-6666-4666-8666-666666666604'::uuid,
  '22222222-2222-4222-8222-222222222201'::uuid,
  c.id,
  'ကလေးနေ့လယ်အိပ်ချိန်နဲ့ သင်ခန်းစာအချိန် ဘယ်လိုညှိကြလဲ?',
  'Question',
  'အိမ်မှုကိစ္စတွေကြားထဲက နေ့စဉ် မိနစ် ၃၀ သင်ယူမှုကို မပျက်အောင် ဘယ်အချိန်ပိုင်းမှာ အဓိက လေ့ကျင့်ဖြစ်ကြလဲရှင်? ည ၈:၃၀ နောက်ပိုင်းက ပိုတိတ်ဆိတ်ပေမယ့် မျက်စိအားစိုက်ရတာ နည်းနည်းခက်လို့ အကြံဉာဏ်လေး မျှဝေပေးပါဦး။',
  6,
  now() - interval '30 hours'
from public.communities c
where c.slug = 'caregiving-balance'
  and exists (select 1 from public.profiles p where p.id = '22222222-2222-4222-8222-222222222201')
on conflict (id) do nothing;

insert into public.circle_posts (id, author_id, community_id, title, tag, content, likes_count, created_at)
select
  '66666666-6666-4666-8666-666666666605'::uuid,
  '22222222-2222-4222-8222-222222222211'::uuid,
  c.id,
  'ပထမဆုံး အလုပ်လျှောက်တဲ့အခါ Practice Sample ဓာတ်ပုံ ဘယ်လိုရိုက်မလဲ',
  'Tips',
  'လုပ်ငန်းရှင်တွေက အလင်းရောင်ကောင်းကောင်းနဲ့ အနားသပ်မြင်သာတဲ့ ဓာတ်ပုံကို အရမ်းသဘောကျပါတယ်။ ပြတင်းပေါက်ဘေးမှာ စာရွက်ဖြူခင်းပြီး အပေါ်တည့်တည့်ကနေ တစ်ပုံ၊ အနီးကပ်ချုပ်ရိုးတစ်ပုံ ရိုက်တင်ပေးရင် ရွေးချယ်ခံရနှုန်း ပိုမြင့်ပါတယ်။',
  12,
  now() - interval '22 hours'
from public.communities c
where c.slug = 'first-opportunity'
  and exists (select 1 from public.profiles p where p.id = '22222222-2222-4222-8222-222222222211')
on conflict (id) do nothing;

insert into public.circle_posts (id, author_id, community_id, title, tag, content, likes_count, created_at)
select
  '66666666-6666-4666-8666-666666666606'::uuid,
  '22222222-2222-4222-8222-222222222212'::uuid,
  c.id,
  'ပန်းထိုးချည်စ အရောင်မစွန်းအောင် ရေဆေးစစ်ဆေးနည်း',
  'Tips',
  'အထည်ဖြူပေါ်မှာ အနီရောင် သို့မဟုတ် အပြာရင့် ချည်တွေနဲ့ ပန်းထိုးတော့မယ်ဆိုရင် မထိုးခင် ချည်စလေးကို ရေနွေးနွေးလေးထဲ စိမ်ပြီး တစ်ရှူးဖြူပေါ် ဖိကြည့်ပါ။ အရောင်မထွက်မှ စထိုးရင် ပြီးသွားမှ အရောင်စွန်းမှာ မပူရတော့ပါဘူး။',
  11,
  now() - interval '18 hours'
from public.communities c
where c.slug = 'embroidery'
  and exists (select 1 from public.profiles p where p.id = '22222222-2222-4222-8222-222222222212')
on conflict (id) do nothing;

insert into public.circle_posts (id, author_id, community_id, title, tag, content, likes_count, created_at)
select
  '66666666-6666-4666-8666-666666666607'::uuid,
  '22222222-2222-4222-8222-222222222213'::uuid,
  c.id,
  'သိုးမွှေးအပ်ထိုး အရုပ်ငယ်လေး မျက်လုံးနေရာချနည်း',
  'Question',
  'ကြောင်ရုပ်သေးသေးလေးတွေ ထိုးတဲ့အခါ မျက်လုံးနှစ်ဖက် အမြင့်တူညီအောင် ဘယ်လိုမှတ်သားကြလဲ? ပင်အပ်ခေါင်းလေးနဲ့ အရင်ထိုးမှတ်ကြည့်တာ အဆင်ပြေပေမယ့် တခြားနည်းကောင်းလေးတွေရှိရင် သိချင်ပါတယ်။',
  5,
  now() - interval '12 hours'
from public.communities c
where c.slug = 'needle-felting'
  and exists (select 1 from public.profiles p where p.id = '22222222-2222-4222-8222-222222222213')
on conflict (id) do nothing;

insert into public.circle_posts (id, author_id, community_id, title, tag, content, likes_count, created_at)
select
  '66666666-6666-4666-8666-666666666608'::uuid,
  '22222222-2222-4222-8222-222222222211'::uuid,
  c.id,
  'လက်ဆောင်ပန်းစည်း ထုပ်ပိုးစက္ကူ အရောင်စပ်နည်း',
  'Tips',
  'ပန်းရောင်နုနဲ့ ခရင်မ်ရောင် စက္ကူကို တွဲထုပ်ရင် ဓာတ်ပုံရိုက်တဲ့အခါ အရမ်းသန့်ပြန့်ပြီး ပရီမီယံဆန်ပါတယ်။ ဖဲကြိုးကိုတော့ စက္ကူထက် တစ်ဆင့်ပိုရင့်တဲ့ အရောင်ရွေးပေးပါ။',
  4,
  now() - interval '8 hours'
from public.communities c
where c.slug = 'flower-boutique'
  and exists (select 1 from public.profiles p where p.id = '22222222-2222-4222-8222-222222222211')
on conflict (id) do nothing;

insert into public.circle_posts (id, author_id, community_id, title, tag, content, likes_count, created_at)
select
  '66666666-6666-4666-8666-666666666609'::uuid,
  '22222222-2222-4222-8222-222222222202'::uuid,
  c.id,
  'အသစ်ဝင်လာတဲ့ လုပ်သားညီအစ်မများကို ကြိုဆိုပါတယ်ရှင်',
  'Support',
  'စစချင်း လေ့ကျင့်တဲ့အခါ လက်ရာမညီသေးလို့ စိတ်မပျက်ပါနဲ့နော်။ တစ်နေ့ မိနစ် ၂၀ လောက် ပုံမှန်လေ့ကျင့်သွားရင် နှစ်ပတ်အတွင်း သိသိသာသာ တိုးတက်လာပါလိမ့်မယ်။ မေးချင်တာရှိရင် ဒီမှာ အချိန်မရွေး မေးမြန်းနိုင်ပါတယ်။',
  15,
  now() - interval '5 hours'
from public.communities c
where c.slug = 'general-lounge'
  and exists (select 1 from public.profiles p where p.id = '22222222-2222-4222-8222-222222222202')
on conflict (id) do nothing;

-- 4. Seed 2-level Circle Comments
insert into public.circle_comments (id, post_id, parent_id, author_id, content, upvotes_count, created_at)
select
  '77777777-7777-4777-8777-777777777701'::uuid,
  '66666666-6666-4666-8666-666666666604'::uuid,
  null,
  '22222222-2222-4222-8222-222222222202'::uuid,
  'ကျွန်မကတော့ မနက် ၁၀ နာရီဝန်းကျင် ကလေးမုန့်စားပြီး နားတဲ့အချိန်မှာ မိနစ် ၃၀ ထိုးဖြစ်ပါတယ်ရှင်။ နေ့အလင်းရောင်ရှိတော့ မျက်စိလည်း မညောင်းဘူး။',
  4,
  now() - interval '25 hours'
where exists (select 1 from public.circle_posts where id = '66666666-6666-4666-8666-666666666604')
  and exists (select 1 from public.profiles where id = '22222222-2222-4222-8222-222222222202')
on conflict (id) do nothing;

insert into public.circle_comments (id, post_id, parent_id, author_id, content, upvotes_count, created_at)
select
  '77777777-7777-4777-8777-777777777702'::uuid,
  '66666666-6666-4666-8666-666666666604'::uuid,
  '77777777-7777-4777-8777-777777777701'::uuid,
  '22222222-2222-4222-8222-222222222201'::uuid,
  'ကျေးဇူးတင်ပါတယ် မေရေ! မနက် ၁၀ နာရီအချိန်လေး စမ်းကြည့်ပါဦးမယ်။',
  2,
  now() - interval '23 hours'
where exists (select 1 from public.circle_comments where id = '77777777-7777-4777-8777-777777777701')
  and exists (select 1 from public.profiles where id = '22222222-2222-4222-8222-222222222201')
on conflict (id) do nothing;

insert into public.circle_comments (id, post_id, parent_id, author_id, content, upvotes_count, created_at)
select
  '77777777-7777-4777-8777-777777777703'::uuid,
  '66666666-6666-4666-8666-666666666604'::uuid,
  null,
  '22222222-2222-4222-8222-222222222210'::uuid,
  'ညဘက်ထိုးမယ်ဆိုရင်တော့ စားပွဲတင်မီးအိမ် အဝါနုလေး သုံးကြည့်ပါနော်၊ ချည်ရောင်ဖျော့တွေဆို ပိုမြင်ရလွယ်ပါတယ်။',
  3,
  now() - interval '20 hours'
where exists (select 1 from public.circle_posts where id = '66666666-6666-4666-8666-666666666604')
  and exists (select 1 from public.profiles where id = '22222222-2222-4222-8222-222222222210')
on conflict (id) do nothing;

insert into public.circle_comments (id, post_id, parent_id, author_id, content, upvotes_count, created_at)
select
  '77777777-7777-4777-8777-777777777704'::uuid,
  '66666666-6666-4666-8666-666666666605'::uuid,
  null,
  '22222222-2222-4222-8222-222222222212'::uuid,
  'မှန်လိုက်တာ! စာရွက်ဖြူခင်းရိုက်တာက ချည်အရောင်အစစ်ကို ပိုပေါ်လွင်စေတယ်။',
  5,
  now() - interval '19 hours'
where exists (select 1 from public.circle_posts where id = '66666666-6666-4666-8666-666666666605')
  and exists (select 1 from public.profiles where id = '22222222-2222-4222-8222-222222222212')
on conflict (id) do nothing;

insert into public.circle_comments (id, post_id, parent_id, author_id, content, upvotes_count, created_at)
select
  '77777777-7777-4777-8777-777777777705'::uuid,
  '66666666-6666-4666-8666-666666666603'::uuid,
  null,
  '22222222-2222-4222-8222-222222222201'::uuid,
  'ချည်လုံးကြိုခွဲထားတဲ့နည်း အရမ်းကောင်းတယ်ရှင်၊ မနက်ဖြန်ကစပြီး စမ်းသုံးကြည့်မယ်။',
  3,
  now() - interval '16 hours'
where exists (select 1 from public.circle_posts where id = '66666666-6666-4666-8666-666666666603')
  and exists (select 1 from public.profiles where id = '22222222-2222-4222-8222-222222222201')
on conflict (id) do nothing;

insert into public.circle_comments (id, post_id, parent_id, author_id, content, upvotes_count, created_at)
select
  '77777777-7777-4777-8777-777777777706'::uuid,
  '66666666-6666-4666-8666-666666666609'::uuid,
  null,
  '22222222-2222-4222-8222-222222222213'::uuid,
  'အားပေးစကားအတွက် ကျေးဇူးတင်ပါတယ် မေရေ။ ဒီနေ့ပဲ ပထမဆုံး နမူနာပုံတင်ဖို့ ပြင်ဆင်နေပါပြီ။',
  4,
  now() - interval '3 hours'
where exists (select 1 from public.circle_posts where id = '66666666-6666-4666-8666-666666666609')
  and exists (select 1 from public.profiles where id = '22222222-2222-4222-8222-222222222213')
on conflict (id) do nothing;

insert into public.circle_comments (id, post_id, parent_id, author_id, content, upvotes_count, created_at)
select
  '77777777-7777-4777-8777-777777777707'::uuid,
  '66666666-6666-4666-8666-666666666609'::uuid,
  '77777777-7777-4777-8777-777777777706'::uuid,
  '22222222-2222-4222-8222-222222222202'::uuid,
  'အောင်မြင်ပါစေနော် Ei Phyu! တင်ပြီးရင် Wins ထဲမှာ ပြန်မျှဝေဦး။',
  2,
  now() - interval '2 hours'
where exists (select 1 from public.circle_comments where id = '77777777-7777-4777-8777-777777777706')
  and exists (select 1 from public.profiles where id = '22222222-2222-4222-8222-222222222202')
on conflict (id) do nothing;

insert into public.circle_comments (id, post_id, parent_id, author_id, content, upvotes_count, created_at)
select
  '77777777-7777-4777-8777-777777777708'::uuid,
  '66666666-6666-4666-8666-666666666607'::uuid,
  null,
  '22222222-2222-4222-8222-222222222212'::uuid,
  'ပင်အပ်ခေါင်း နှစ်ခုစိုက်ပြီး မှန်ထဲမှာ တစ်ချက်ကြည့်လိုက်ရင် ဘယ်ညာညီမညီ ချက်ချင်းမြင်ရပါတယ်။',
  3,
  now() - interval '9 hours'
where exists (select 1 from public.circle_posts where id = '66666666-6666-4666-8666-666666666607')
  and exists (select 1 from public.profiles where id = '22222222-2222-4222-8222-222222222212')
on conflict (id) do nothing;

-- Sync comments_count across all posts
update public.circle_posts p
set comments_count = (
  select count(*) from public.circle_comments c where c.post_id = p.id and not c.is_deleted
);

-- 5. Seed initial Learning Partner connection & incoming request
insert into public.learning_partner_requests (id, sender_id, recipient_id, status, intro_note, created_at)
select
  '88888888-8888-4888-8888-888888888801'::uuid,
  '22222222-2222-4222-8222-222222222202'::uuid,
  '22222222-2222-4222-8222-222222222201'::uuid,
  'accepted',
  'မင်္ဂလာပါ သီရိရေ! ဇာထိုးအော်ဒါအတွေ့အကြုံလေးတွေ အတူတူဖလှယ်ရအောင်။',
  now() - interval '3 days'
where exists (select 1 from public.profiles where id = '22222222-2222-4222-8222-222222222201')
  and exists (select 1 from public.profiles where id = '22222222-2222-4222-8222-222222222202')
on conflict (sender_id, recipient_id) do nothing;

insert into public.learning_partner_requests (id, sender_id, recipient_id, status, intro_note, created_at)
select
  '88888888-8888-4888-8888-888888888802'::uuid,
  '22222222-2222-4222-8222-222222222210'::uuid,
  '22222222-2222-4222-8222-222222222201'::uuid,
  'pending',
  'ရန်ကုန်မှာပဲ နေပြီး ဇာထိုးနဲ့ တက်တင်း အတူတူလေ့လာချင်လို့ ချိတ်ဆက်လိုက်ပါတယ်ရှင်။',
  now() - interval '6 hours'
where exists (select 1 from public.profiles where id = '22222222-2222-4222-8222-222222222201')
  and exists (select 1 from public.profiles where id = '22222222-2222-4222-8222-222222222210')
on conflict (sender_id, recipient_id) do nothing;
