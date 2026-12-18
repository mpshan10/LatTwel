-- Products for the remaining learning crafts.
insert into public.craft_products (skill_slug, title, is_active, sort_order) values
  ('tatting', 'Lace Bookmarks', true, 1),
  ('tatting', 'Tatted Earrings', true, 2),
  ('pipe cleaner crafts', 'Pipe Cleaner Flowers', true, 1),
  ('pipe cleaner crafts', 'Pipe Cleaner Bouquets', true, 2),
  ('flower boutique', 'Hand-Tied Bouquets', true, 1),
  ('flower boutique', 'Small Flower Arrangements', true, 2)
on conflict (skill_slug, title) do nothing;
