alter table public.profiles add column if not exists business_location text, add column if not exists business_address text;
alter table public.profiles add column if not exists offered_jobs text[] not null default '{}';
create or replace function public.provision_lattwel_profile()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  account_role text := coalesce(meta->>'role','worker');
  craft text := coalesce(meta->>'skill_goal','crochet');
  minutes integer := 30;
begin
  if account_role not in ('worker','vendor') then account_role := 'worker'; end if;
  if craft not in ('crochet','tatting','needle felting','pipe cleaner crafts','embroidery','flower boutique') then craft := 'crochet'; end if;
  if coalesce(meta->>'daily_minutes','') ~ '^[0-9]{2,3}$' then
    minutes := greatest(10,least(480,(meta->>'daily_minutes')::integer));
  end if;
  insert into public.profiles(id,name,role,business_name,skill_goal,daily_minutes,experienced,craft_interests,experience_summary,business_location,business_address,offered_jobs)
  values(new.id, left(coalesce(nullif(trim(meta->>'name'),''),'LatTwel member'),100), account_role,
    case when account_role='vendor' then left(nullif(trim(meta->>'business_name'),''),120) else null end,
    craft, minutes, coalesce(meta->>'experienced' = 'true',false),
    case when account_role='worker' then coalesce((select array_agg(value) from jsonb_array_elements_text(case when jsonb_typeof(meta->'craft_interests')='array' then meta->'craft_interests' else '[]'::jsonb end) value where value in ('crochet','tatting','needle felting','pipe cleaner crafts','embroidery','flower boutique')),array[craft]) else '{}'::text[] end,
    case when account_role='worker' then left(coalesce(meta->>'experience_summary',''),1000) else '' end,
    case when account_role='vendor' then left(nullif(trim(meta->>'business_location'),''),120) else null end,
    case when account_role='vendor' then left(nullif(trim(meta->>'business_address'),''),250) else null end,
    case when account_role='vendor' then coalesce((select array_agg(value) from jsonb_array_elements_text(case when jsonb_typeof(meta->'offered_jobs')='array' then meta->'offered_jobs' else '[]'::jsonb end) value where value in ('crochet','tatting','needle felting','pipe cleaner crafts','embroidery','flower boutique')), '{}'::text[]) else '{}'::text[] end)
  on conflict (id) do nothing;
  return new;
end $$;
