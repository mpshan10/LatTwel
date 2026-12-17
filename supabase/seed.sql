-- HER Seed Data (Demo Dataset · Live DB)
-- Run after 0001_initial_schema.sql.
-- Note: Demo Worker & Vendor auth users are created via `npm run seed:demo`
-- or Supabase Dashboard using DEMO_WORKER_EMAIL / DEMO_VENDOR_EMAIL.

insert into public.learning_modules (
  id, skill, title, summary, steps, order_index, duration_minutes, requires_practice_sample
) values
(
  '11111111-1111-4111-8111-111111111101',
  'crochet',
  'Foundation Chain & Tension Control',
  'Create a slip knot and practice 15 evenly sized chain stitches for consistent sizing.',
  '["Tie a relaxed slip knot on a 4.0mm hook","Yarn over and pull through 15 foundation chains","Measure swatch width to verify even loop tension"]'::jsonb,
  1,
  15,
  false
),
(
  '11111111-1111-4111-8111-111111111102',
  'crochet',
  'Single Crochet Rows & Edge Counting',
  'Work three clean rows of single crochet while counting stitches to keep edges straight.',
  '["Insert hook into second chain from hook","Complete 3 rows of 14 single crochet stitches","Count each row to ensure straight vertical borders"]'::jsonb,
  2,
  20,
  false
),
(
  '11111111-1111-4111-8111-111111111103',
  'crochet',
  'Finished Cotton Coaster Practice Sample',
  'Crochet a flat 10cm cotton coaster, weave in loose ends, and upload your Practice Sample photo.',
  '["Work 10 rows of cotton single crochet","Weave in tail ends neatly on the reverse side","Photograph your flat coaster in natural daylight and upload below"]'::jsonb,
  3,
  30,
  true
)
on conflict (skill, order_index) do update set
  title = excluded.title,
  summary = excluded.summary,
  steps = excluded.steps,
  duration_minutes = excluded.duration_minutes,
  requires_practice_sample = excluded.requires_practice_sample;
