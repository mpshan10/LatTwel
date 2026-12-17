begin;
alter table public.opportunities
  add column material_provider text check (material_provider in ('vendor','worker')),
  add column material_notes text check (length(material_notes) <= 400),
  add column delivery_method text check (delivery_method in ('vendor_pickup','worker_delivery')),
  add column delivery_notes text check (length(delivery_notes) <= 400);

-- Keep historical rows and service-role imports compatible. Validate new vendor posts.
alter policy "Vendors insert own opportunities" on public.opportunities
with check (
  vendor_id = auth.uid() and public.current_user_role() = 'vendor'
  and status = 'open' and skill_required = 'crochet'
  and title in (
    'Handmade Crochet Coasters',
    'Crochet Keychains',
    'Crochet Flowers',
    'Crochet Tote Bags',
    'Crochet Headbands',
    'Crochet Phone Pouches',
    'Crochet Cup Sleeves',
    'Crochet Table Mats',
    'Crochet Scrunchies',
    'Crochet Amigurumi Toys'
  )
  and material_provider is not null and delivery_method is not null
  and quantity between 1 and 999 and daily_minutes_needed between 15 and 120
  and pay_amount_mmk >= 1000 and pay_amount_mmk % 500 = 0
  and deadline_date > (now() at time zone 'Asia/Yangon')::date
  and length(description) <= 400
);
commit;
