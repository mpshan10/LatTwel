-- Extend craft_skills and craft_products with all 10 handmade product categories
-- (Replaces hardcoded CASE RLS policy via the extensible lookup tables from 0001/0004)

alter table public.craft_products
  drop constraint if exists craft_products_title_key;

create unique index if not exists craft_products_skill_title_key
  on public.craft_products(skill_slug, title);

insert into public.craft_skills (slug, label, label_my, is_active, sort_order)
values
  ('beadwork', 'Beadwork', 'ပုတီးစေ့လက်မှုပညာ', true, 7),
  ('garment sewing', 'Garment Sewing', 'အဝတ်အထည်ချုပ်လုပ်ခြင်း', true, 8),
  ('paper crafts', 'Paper Crafts', 'စက္ကူလက်မှုပညာ', true, 9),
  ('knitting', 'Knitting', 'သိုးမွှေးထိုးခြင်း', true, 10),
  ('resin art', 'Resin Art', 'ရေစင်လက်မှုအနုပညာ', true, 11),
  ('candle making', 'Candle Making', 'ဖယောင်းတိုင်ပြုလုပ်ခြင်း', true, 12),
  ('sequin embroidery', 'Sequin Embroidery', 'ဘော်ကြယ်ထိုးခြင်း', true, 13)
on conflict (slug) do update set
  label = excluded.label,
  label_my = excluded.label_my,
  is_active = excluded.is_active;

insert into public.craft_products (skill_slug, title, is_active, sort_order)
values
  ('beadwork', 'Beaded Bracelets', true, 1),
  ('beadwork', 'Pearl Necklaces', true, 2),
  ('beadwork', 'Beaded Handbags', true, 3),
  ('beadwork', 'Traditional Outfit Decorations', true, 4),
  ('garment sewing', 'Simple Pyjama Sets', true, 1),
  ('garment sewing', 'Trousers', true, 2),
  ('embroidery', 'Logo Embroidery', true, 1),
  ('embroidery', 'Name Embroidery', true, 2),
  ('embroidery', 'Decorative Clothing Patterns', true, 3),
  ('crochet', 'Crochet Bags', true, 11),
  ('crochet', 'Crochet Dolls', true, 12),
  ('crochet', 'Crochet Baby Accessories', true, 13),
  ('paper crafts', 'Greeting Cards', true, 1),
  ('paper crafts', 'Scrapbooks', true, 2),
  ('paper crafts', 'Personalized Notebooks', true, 3),
  ('paper crafts', 'Bookmarks', true, 4),
  ('paper crafts', 'Paper Flowers', true, 5),
  ('knitting', 'Sweaters', true, 1),
  ('knitting', 'Scarves', true, 2),
  ('knitting', 'Cardigans', true, 3),
  ('knitting', 'Baby Clothes', true, 4),
  ('knitting', 'Socks', true, 5),
  ('knitting', 'Winter Hats', true, 6),
  ('resin art', 'Resin Keychains', true, 1),
  ('resin art', 'Bookmarks', true, 2),
  ('resin art', 'Coasters', true, 3),
  ('resin art', 'Jewelry Trays', true, 4),
  ('resin art', 'Photo Frames', true, 5),
  ('candle making', 'Scented Candles', true, 1),
  ('candle making', 'Flower-Shaped Candles', true, 2),
  ('candle making', 'Personalized Gift Candles', true, 3),
  ('sequin embroidery', 'Decorated Blouses', true, 1),
  ('sequin embroidery', 'Sequin Flowers', true, 2),
  ('sequin embroidery', 'Decorative Fabric Patterns', true, 3),
  ('needle felting', 'Felt Animals', true, 1),
  ('needle felting', 'Miniature Dolls', true, 2),
  ('needle felting', 'Decorative Ornaments', true, 3),
  ('needle felting', 'Felt Brooches', true, 4)
on conflict (skill_slug, title) do update set
  is_active = excluded.is_active;
