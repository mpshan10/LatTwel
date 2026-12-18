-- Add sample opportunities to the existing demo vendor only.
-- If the demo vendor has not been created, run seed:demo and then run
-- scripts/seed-craft-jobs.mjs with the service-role key.
do $$
declare
  demo_vendor uuid;
  craft record;
  existing_count integer;
  product_title text;
begin
  select p.id into demo_vendor
  from public.profiles p
  join auth.users u on u.id = p.id
  where lower(u.email) = 'vendor.demo@lattwel.local' and p.role = 'vendor';

  if demo_vendor is null then
    raise notice 'Demo vendor not found; no sample opportunities added.';
    return;
  end if;

  for craft in select slug from public.craft_skills where is_active loop
    select count(*) into existing_count from public.opportunities
      where skill_required = craft.slug and status = 'open';
    if existing_count >= 2 then continue; end if;

    for product_title in
      select cp.title from public.craft_products cp
      where cp.skill_slug = craft.slug and cp.is_active
        and not exists (
          select 1 from public.opportunities o
          where o.skill_required = craft.slug and o.title = cp.title and o.status = 'open'
        )
      order by cp.sort_order, cp.title
      limit (2 - existing_count)
    loop
      insert into public.opportunities (
        vendor_id, title, description, skill_required, quantity, pay_amount_mmk,
        daily_minutes_needed, material_provider, material_availability,
        delivery_method, work_mode, deadline_date, status
      ) values (
        demo_vendor, product_title,
        'Demo order: make a consistent batch of ' || product_title || ' with neat finishing.',
        craft.slug, 10, 30000, 30, 'vendor', 'provided', 'vendor_pickup',
        'remote', current_date + 14, 'open'
      );
    end loop;
  end loop;
end $$;
