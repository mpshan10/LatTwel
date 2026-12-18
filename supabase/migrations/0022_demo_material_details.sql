alter table public.opportunities add column if not exists worker_material_notes text
  check (worker_material_notes is null or length(worker_material_notes) <= 400);
grant update (worker_material_notes) on public.opportunities to authenticated;

-- Enrich only unclaimed demo orders belonging to the demo vendor.
with materials as (
  select '{"beadwork":"Beads, jewelry wire, clasps and jump rings","garment sewing":"Fabric, matching thread, elastic and buttons","embroidery":"Embroidery floss, fabric, hoop and needles","crochet":"Cotton yarn, crochet hooks and stitch markers","paper crafts":"Cardstock, colored paper, glue and envelopes","knitting":"Yarn, knitting needles and stitch markers","resin art":"Resin, molds, pigments and protective supplies","candle making":"Wax, wicks, fragrance and containers","sequin embroidery":"Sequins, fabric, thread and embroidery needles","needle felting":"Wool fibers, felting needles and a felting mat","tatting":"Tatting thread, shuttle and small scissors","pipe cleaner crafts":"Colored pipe cleaners, floral tape and stems","flower boutique":"Flowers, foliage, wrapping paper and ribbon"}'::jsonb as items
), candidates as (
  select o.id, o.skill_required,
    row_number() over (partition by o.skill_required order by o.id) as skill_rank
  from public.opportunities o
  join public.profiles p on p.id = o.vendor_id and p.role = 'vendor'
  join auth.users u on u.id = p.id
  cross join materials m
  where lower(u.email) = 'vendor.demo@lattwel.local'
    and o.status = 'open' and o.description ilike 'Demo order%'
    and m.items ? o.skill_required
    and not exists (select 1 from public.applications a where a.opportunity_id = o.id)
), vendor_choices as (
  select id from candidates where skill_rank = 1 order by skill_required, id limit 5
)
update public.opportunities o
set material_provider = case when exists (select 1 from vendor_choices v where v.id = c.id) then 'vendor' else 'worker' end,
    material_availability = case when exists (select 1 from vendor_choices v where v.id = c.id) then 'provided' else null end,
    worker_material_notes = case when c.id in (select id from vendor_choices order by id limit 2)
      then 'Measuring tape, personal scissors' else null end,
    material_notes = m.items ->> c.skill_required
from candidates c cross join materials m
where o.id = c.id;

create or replace function public.require_vendor_material_details()
returns trigger language plpgsql set search_path = public as $$
begin
  if new.material_provider = 'vendor' and nullif(btrim(new.material_notes), '') is null then
    raise exception 'List the materials and tools the Vendor will provide.' using errcode = '23514';
  end if;
  return new;
end;
$$;
drop trigger if exists require_vendor_material_details on public.opportunities;
create trigger require_vendor_material_details before insert on public.opportunities
for each row execute function public.require_vendor_material_details();
