-- Only new vendor inserts are affected. Existing titles and paid work remain intact.
begin;
alter policy "Vendors insert own opportunities" on public.opportunities
with check (
  vendor_id = auth.uid() and public.current_user_role() = 'vendor'
  and status = 'open'
  and case skill_required
    when 'beadwork' then title in ('Beaded Bracelets', 'Pearl Necklaces', 'Beaded Handbags', 'Traditional Outfit Decorations')
    when 'garment sewing' then title in ('Simple Pyjama Sets', 'Trousers')
    when 'embroidery' then title in ('Logo Embroidery', 'Name Embroidery', 'Decorative Clothing Patterns')
    when 'crochet' then title in (
      -- Older clients may still publish the original crochet products.
      'Handmade Crochet Coasters', 'Crochet Keychains', 'Crochet Tote Bags',
      'Crochet Headbands', 'Crochet Phone Pouches', 'Crochet Cup Sleeves',
      'Crochet Table Mats', 'Crochet Scrunchies', 'Crochet Amigurumi Toys',
      'Crochet Bags', 'Crochet Flowers', 'Crochet Dolls', 'Crochet Baby Accessories')
    when 'paper crafts' then title in ('Greeting Cards', 'Scrapbooks', 'Personalized Notebooks', 'Bookmarks', 'Paper Flowers')
    when 'knitting' then title in ('Sweaters', 'Scarves', 'Cardigans', 'Baby Clothes', 'Socks', 'Winter Hats')
    when 'resin art' then title in ('Resin Keychains', 'Bookmarks', 'Coasters', 'Jewelry Trays', 'Photo Frames')
    when 'candle making' then title in ('Scented Candles', 'Flower-Shaped Candles', 'Personalized Gift Candles')
    when 'sequin embroidery' then title in ('Decorated Blouses', 'Sequin Flowers', 'Decorative Fabric Patterns')
    when 'needle felting' then title in ('Felt Animals', 'Miniature Dolls', 'Decorative Ornaments', 'Felt Brooches')
    else false
  end
  and material_provider is not null and delivery_method is not null
  and quantity between 1 and 999 and daily_minutes_needed between 15 and 120
  and pay_amount_mmk >= 1000 and pay_amount_mmk % 500 = 0
  and deadline_date > (now() at time zone 'Asia/Yangon')::date
  and length(description) <= 400
);
commit;
