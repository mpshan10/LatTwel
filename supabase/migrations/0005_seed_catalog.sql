-- Seed 6 Craft Skills, 10 Craft Products, and 18 Active Learning Modules

insert into public.craft_skills (slug, label, label_my, is_active, sort_order)
values
  ('crochet', 'Crochet', 'ဇာထိုးခြင်း', true, 1),
  ('tatting', 'Tatting', 'တက်တင်းဇာထိုး', true, 2),
  ('needle felting', 'Needle Felting', 'သိုးမွှေးအပ်ထိုး', true, 3),
  ('pipe cleaner crafts', 'Pipe Cleaner Crafts', 'ပိုက်သန့်စင်တံလက်မှု', true, 4),
  ('embroidery', 'Embroidery', 'ပန်းထိုးခြင်း', true, 5),
  ('flower boutique', 'Flower Boutique', 'ပန်းစည်းအလှဆင်', true, 6)
on conflict (slug) do update set
  label = excluded.label,
  label_my = excluded.label_my,
  is_active = excluded.is_active,
  sort_order = excluded.sort_order;

insert into public.craft_products (skill_slug, title, is_active, sort_order)
values
  ('crochet', 'Handmade Crochet Coasters', true, 1),
  ('crochet', 'Crochet Keychains', true, 2),
  ('crochet', 'Crochet Flowers', true, 3),
  ('crochet', 'Crochet Tote Bags', true, 4),
  ('crochet', 'Crochet Headbands', true, 5),
  ('crochet', 'Crochet Phone Pouches', true, 6),
  ('crochet', 'Crochet Cup Sleeves', true, 7),
  ('crochet', 'Crochet Table Mats', true, 8),
  ('crochet', 'Crochet Scrunchies', true, 9),
  ('crochet', 'Crochet Amigurumi Toys', true, 10)
on conflict (title) do update set
  skill_slug = excluded.skill_slug,
  is_active = excluded.is_active,
  sort_order = excluded.sort_order;

insert into public.learning_modules
  (id, skill, title, summary, steps, order_index, duration_minutes, requires_practice_sample, required_photo_count)
values
  ('72a00000-0000-4000-8000-000000000001', 'crochet', 'Foundation Chain & Tension Control', 'Make a foundation chain with evenly sized stitches.', '["Tie a slip knot","Count 15 foundation chains","Check the loops for even tension"]', 1, 25, true, 1),
  ('72a00000-0000-4000-8000-000000000002', 'crochet', 'Single Crochet Rows & Edge Counting', 'Work single crochet rows with consistent stitch counts and straight edges.', '["Work three single crochet rows","Count 14 stitches per row","Check both edges for missed stitches"]', 2, 45, true, 1),
  ('72a00000-0000-4000-8000-000000000003', 'crochet', 'Handmade Crochet Bag – Final Project', 'Join two crochet panels and attach a secure handle to make a handmade bag.', '["Measure both panels","Check the side and base seams","Test the handle with a light load"]', 3, 110, true, 2),
  ('72a00000-0000-4000-8000-000000000004', 'tatting', 'Tatting Tools & Basic Knots', 'Wind a shuttle and learn to flip the double stitch onto the working thread.', '["Wind a shuttle evenly","Flip both half stitches","Slide a row of six double stitches"]', 1, 25, true, 1),
  ('72a00000-0000-4000-8000-000000000005', 'tatting', 'Rings, Chains & Lace Patterns', 'Connect a tatted ring and chain using picots and consistent stitch counts.', '["Close a ring without forcing it","Make a chain with even tension","Join to a picot"]', 2, 50, true, 1),
  ('72a00000-0000-4000-8000-000000000006', 'tatting', 'Handmade Tatting Lace Accessory – Final Project', 'Make a short lace bookmark or decorative charm with repeatable rings and chains.', '["Make three joined repeats","Hide the loose ends","Lay out the accessory flat"]', 3, 90, true, 2),
  ('72a00000-0000-4000-8000-000000000007', 'needle felting', 'Introduction to Wool & Needle Felting', 'Compact loose wool into a small ball while practicing safe needle handling.', '["Set up a protected work surface","Roll and tack a wool core","Make a firm round shape"]', 1, 25, true, 1),
  ('72a00000-0000-4000-8000-000000000008', 'needle felting', 'Creating Shapes, Details & Textures', 'Make an oval and add a contrasting surface detail using thin wool layers.', '["Make a stable oval","Attach a raised detail","Anchor a contrasting color layer"]', 2, 50, true, 2),
  ('72a00000-0000-4000-8000-000000000009', 'needle felting', 'Handmade Felted Animal – Final Project', 'Build a small felted animal with secure features and a balanced freestanding shape.', '["Join the body and head firmly","Check matching features","Tidy the surface"]', 3, 90, true, 2),
  ('72a00000-0000-4000-8000-000000000010', 'pipe cleaner crafts', 'Tools, Materials & Basic Folding Techniques', 'Learn loop folds and secure twists with chenille stems.', '["Make evenly sized loops","Secure a twist at the base","Tuck sharp ends in"]', 1, 20, true, 1),
  ('72a00000-0000-4000-8000-000000000011', 'pipe cleaner crafts', 'Creating Pipe Cleaner Flowers', 'Use repeated folds to build petals, a flower center, and a stable stem.', '["Shape five petals","Attach a secure center","Finish the stem without exposed tips"]', 2, 40, true, 2),
  ('72a00000-0000-4000-8000-000000000012', 'pipe cleaner crafts', 'Handmade Flower Bouquet – Final Project', 'Make and wrap a bouquet of five pipe cleaner flowers with balanced color and height.', '["Make at least five flowers","Bind the bouquet firmly","Inspect the wrap and wire tips"]', 3, 75, true, 1),
  ('72a00000-0000-4000-8000-000000000013', 'embroidery', 'Embroidery Tools & Basic Stitches', 'Hoop fabric evenly and practice running stitch and backstitch.', '["Hoop fabric without wrinkles","Make a running-stitch line","Make a continuous backstitch line"]', 1, 25, true, 2),
  ('72a00000-0000-4000-8000-000000000014', 'embroidery', 'Floral Embroidery & Stitch Patterns', 'Combine outlines and petal stitches into a small floral motif.', '["Transfer a simple pattern","Stitch a stem and petals","Add and secure the flower center"]', 2, 45, true, 2),
  ('72a00000-0000-4000-8000-000000000015', 'embroidery', 'Handmade Floral Embroidery Hoop – Final Project', 'Stitch and finish a botanical motif in a hoop ready for display.', '["Complete the floral motif","Secure all thread ends","Tidy the hoop backing"]', 3, 95, true, 2),
  ('72a00000-0000-4000-8000-000000000016', 'flower boutique', 'Introduction to Flower Arranging & Materials', 'Identify focal, filler, and foliage stems, then condition them for arranging.', '["Identify the three stem roles","Remove leaves below the waterline","Hydrate prepared stems"]', 1, 25, true, 1),
  ('72a00000-0000-4000-8000-000000000017', 'flower boutique', 'Flower Arrangement, Color Matching & Wrapping', 'Build a hand-tied arrangement using a restrained palette and spiral stem placement.', '["Choose a cohesive palette","Build stems in one spiral direction","Tie and wrap without crushing blooms"]', 2, 55, true, 2),
  ('72a00000-0000-4000-8000-000000000018', 'flower boutique', 'Premium Handmade Bouquet – Final Project', 'Create a fresh bouquet with a clear focal group, secure binding and clean presentation.', '["Prepare and hydrate the stems","Check the focal group and balance","Tie, wrap and photograph the bouquet"]', 3, 90, true, 1)
on conflict (id) do update set
  skill = excluded.skill,
  title = excluded.title,
  summary = excluded.summary,
  steps = excluded.steps,
  order_index = excluded.order_index,
  duration_minutes = excluded.duration_minutes,
  requires_practice_sample = excluded.requires_practice_sample,
  required_photo_count = excluded.required_photo_count;
