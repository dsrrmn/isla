-- Isla Step N: Sprout Frog farming helper, craftable Crop Signs with assigned_crop,
-- and server-authoritative set_crop_sign & run_sprout_frog_cycle RPCs.
-- Run AFTER 001_init.sql through 013_mobile_bag_and_workstation_placement.sql. Safe to run again.
-- Note: Layered as 014 (repo already has 008_helpers_and_cooking.sql through 013).
-- Strictly zero emojis, zero mangoes.

-- ---------------------------------------------------------------------------
-- Schema updates (idempotent)
-- ---------------------------------------------------------------------------
alter table public.island_decor
  add column if not exists assigned_crop text;

-- Support sprout_frog inside island_helpers
do $$
declare
  v_con text;
begin
  select conname into v_con
    from pg_constraint
   where conrelid = 'public.island_helpers'::regclass
     and contype = 'c'
     and pg_get_constraintdef(oid) like '%helper_type%';
  if v_con is not null then
    execute format('alter table public.island_helpers drop constraint %I', v_con);
  end if;
end $$;

alter table public.island_helpers
  add constraint island_helpers_helper_type_check
  check (helper_type in ('timber', 'crab', 'ranch_capybara', 'fisher_cat', 'tinker_raccoon', 'sprout_frog'));

-- 16 tells the game that this file has run
alter table public.islands alter column map_version set default 16;
update public.islands set map_version = 16 where map_version = 15;

-- ---------------------------------------------------------------------------
-- Updated isla_state (includes assigned_crop on decor rows)
-- ---------------------------------------------------------------------------
create or replace function public.isla_state(p_island uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'now', isla_ms(now()),
    'me', auth.uid(),
    'together', isla_together(i.id),
    'island', jsonb_build_object(
      'id', i.id,
      'player1_id', i.player1_id,
      'player2_id', i.player2_id,
      'resources', i.resources,
      'map_version', i.map_version,
      'unlocked_plots', i.unlocked_plots,
      'tools', i.tools,
      'landmarks', i.landmarks,
      'signboard_note', i.signboard_note,
      'signboard_author', i.signboard_author,
      'signboard_updated_at', isla_ms(i.signboard_updated_at),
      'looted_pois', i.looted_pois,
      'repaired_pois', i.repaired_pois,
      'unlocked_blueprints', i.unlocked_blueprints,
      'cabin_built', i.cabin_built,
      'cabin_x', i.cabin_x,
      'cabin_y', i.cabin_y,
      'depleted', i.depleted,
      'planted', i.planted,
      'pool_stock', i.pool_stock,
      'farmland', i.farmland,
      'crops', i.crops,
      'animals', i.animals,
      'production_storage', i.production_storage,
      'buffs', i.buffs,
      'extra_helpers', i.extra_helpers,
      'extra_helper_since', i.extra_helper_since,
      'extra_helper_banked', i.extra_helper_banked,
      'helper_perks', i.helper_perks,
      'cooking_mastery', i.cooking_mastery,
      'pantry', i.pantry,
      'shared_plate', i.shared_plate,
      'food_buffs', i.food_buffs,
      'table_dishes', i.table_dishes,
      'last_shared_meal_day', i.last_shared_meal_day,
      'coop_event', i.coop_event,
      'next_event_at', isla_ms(greatest(i.together_since, i.last_event_at) + interval '4 minutes'),
      'allow_dev_events', i.allow_dev_events),
    'helpers', coalesce((
      select jsonb_agg(jsonb_build_object(
        'helper_type', h.helper_type, 'tier', h.tier, 'banked', h.banked,
        'perk_enabled', h.perk_enabled, 'last_collected_at', isla_ms(h.last_collected_at)))
      from island_helpers h where h.island_id = i.id), '[]'),
    'queue', coalesce((
      select jsonb_agg(jsonb_build_object(
        'station_type', q.station_type, 'station_id', q.station_id, 'recipe_key', q.recipe_key,
        'slot', q.slot, 'completes_at', isla_ms(q.completes_at)))
      from island_crafting_queue q where q.island_id = i.id), '[]'),
    'decor', coalesce((
      select jsonb_agg(jsonb_build_object(
        'item_key', d.item_key, 'category', d.category, 'grid_x', d.grid_x,
        'grid_y', d.grid_y, 'rot', d.rot, 'protected', d.protected,
        'uid', d.uid, 'level', d.level, 'auto_recipe_key', d.auto_recipe_key,
        'assigned_crop', d.assigned_crop)
        order by d.placed_at, d.id)
      from island_decor d where d.island_id = i.id), '[]'),
    'cabin_decor', coalesce((
      select jsonb_agg(jsonb_build_object(
        'item_key', d.item_key, 'category', d.category, 'grid_x', d.grid_x, 'grid_y', d.grid_y, 'rot', d.rot)
        order by d.placed_at, d.id)
      from island_cabin_decor d where d.island_id = i.id), '[]'),
    'chat', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', c.id,
        'sender_id', c.sender_id,
        'sender_name', c.sender_name,
        'message', c.message,
        'is_system', c.is_system,
        'created_at', isla_ms(c.created_at))
        order by c.created_at asc)
      from (
        select * from island_chat_messages
        where island_id = i.id
        order by created_at desc
        limit 60
      ) c), '[]'),
    'profiles', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', p.id, 'display_name', p.display_name, 'avatar_config', p.avatar_config, 'stats', p.stats))
      from player_profiles p where p.id in (i.player1_id, i.player2_id)), '[]')
  )
  from islands i where i.id = p_island
$$;

-- Update hire_or_upgrade_extra_helper to support sprout_frog
create or replace function public.hire_or_upgrade_extra_helper(p_id text, p_from_level int) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_island islands := isla_lock_island();
  cc jsonb := isla_cooking_config();
  v_def jsonb := cc->'extraHelpers'->p_id;
  v_cur int := coalesce((v_island.extra_helpers->>p_id)::int, 0);
  v_cost jsonb;
begin
  if p_id = 'tinker_raccoon' then
    v_def := '{"hire":{"planks":25,"cutStone":20,"wood":30},"upgradePerLevel":{"planks":10,"cutStone":8}}'::jsonb;
  elsif p_id = 'sprout_frog' then
    v_def := '{"hire":{"wood":45,"planks":16,"stone":10},"upgradePerLevel":{"planks":8,"cutStone":6}}'::jsonb;
  end if;
  if v_def is null or v_cur is distinct from p_from_level or v_cur >= (cc->>'maxLevel')::int then
    raise exception 'NOT_ALLOWED';
  end if;
  if v_cur = 0 then
    v_cost := v_def->'hire';
  else
    select jsonb_object_agg(k, (v::int * v_cur)) into v_cost
      from jsonb_each_text(v_def->'upgradePerLevel') as e(k, v);
  end if;
  perform isla_pay(v_island.id, v_cost);
  update islands set
    extra_helpers = jsonb_set(extra_helpers, array[p_id], to_jsonb(v_cur + 1)),
    extra_helper_since = case when p_id in ('capybara', 'fisher_cat')
      then jsonb_set(extra_helper_since, array[p_id], to_jsonb(isla_ms(now())))
      else extra_helper_since end,
    updated_at = now()
  where id = v_island.id;
  return isla_state(v_island.id);
end $$;

-- Update set_helper_perk to allow frogPlant & frogWater
create or replace function public.set_helper_perk(p_key text, p_on boolean) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_island islands := isla_lock_island();
begin
  if p_key not in ('timberReplant', 'crabBoost', 'capybaraTend', 'fisherCast', 'tinkerAuto', 'frogPlant', 'frogWater') then
    raise exception 'NOT_ALLOWED';
  end if;
  update islands set
    helper_perks = jsonb_set(helper_perks, array[p_key], to_jsonb(coalesce(p_on, false))),
    updated_at = now()
  where id = v_island.id;
  return isla_state(v_island.id);
end $$;

-- Assign a crop to a placed Crop Sign by tile coordinates
create or replace function public.set_crop_sign(p_x int, p_y int, p_crop_key text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_island islands := isla_lock_island();
  d island_decor;
begin
  if p_crop_key is not null and not (isla_farming_config()->'crops' ? p_crop_key) then
    raise exception 'NOT_ALLOWED';
  end if;
  select * into d from island_decor
    where island_id = v_island.id and item_key = 'crop_sign' and grid_x = p_x and grid_y = p_y;
  if d.id is null then raise exception 'NOT_ALLOWED'; end if;
  update island_decor set assigned_crop = p_crop_key where id = d.id;
  update islands set updated_at = now() where id = v_island.id;
  return isla_state(v_island.id);
end $$;

-- Server-authoritative Sprout Frog cycle: harvest ripe crops & water dry farmland
create or replace function public.run_sprout_frog_cycle() returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_island islands := isla_lock_island();
  v_lvl int := coalesce((v_island.extra_helpers->>'sprout_frog')::int, 0);
  v_water boolean := coalesce((v_island.helper_perks->>'frogWater')::boolean, true);
  v_fc jsonb := isla_farming_config();
  v_now bigint := isla_ms(now());
  v_crops jsonb := coalesce(v_island.crops, '{}'::jsonb);
  v_farm jsonb := coalesce(v_island.farmland, '{}'::jsonb);
  v_res jsonb := v_island.resources;
  v_key text;
  v_crop jsonb;
  v_secs double precision;
  v_grown double precision;
  v_yield jsonb;
  v_ykey text;
  v_yrange jsonb;
begin
  if v_lvl < 1 then return isla_state(v_island.id); end if;

  -- 1. Harvest mature crops into shared inventory
  for v_key, v_crop in select * from jsonb_each(v_island.crops) loop
    v_secs := (v_fc->'crops'->(v_crop->>'kind')->>'seconds')::float;
    v_grown := coalesce((v_crop->>'grown')::float, 0) + greatest(0, v_now - (v_crop->>'since')::bigint) / 1000.0;
    if v_grown >= v_secs then
      v_yield := v_fc->'crops'->(v_crop->>'kind')->'yields';
      for v_ykey, v_yrange in select * from jsonb_each(v_yield) loop
        v_res := isla_add(v_res, jsonb_build_object(v_ykey, (v_yrange->>0)::int), 1);
      end loop;
      v_crops := v_crops - v_key;
    end if;
  end loop;

  -- 2. Water dry farmland tiles
  if v_water then
    for v_key in select jsonb_object_keys(v_island.farmland) loop
      if coalesce((v_farm->>v_key)::bigint, 0) < v_now then
        v_farm := jsonb_set(v_farm, array[v_key], to_jsonb(v_now + (v_fc->>'wateredMs')::bigint));
      end if;
    end loop;
  end if;

  update islands set
    crops = v_crops,
    farmland = v_farm,
    resources = v_res,
    updated_at = now()
  where id = v_island.id;
  return isla_state(v_island.id);
end $$;

revoke execute on function public.isla_state(uuid) from public, anon, authenticated;
revoke execute on function
  public.hire_or_upgrade_extra_helper(text, int),
  public.set_helper_perk(text, boolean),
  public.set_crop_sign(int, int, text),
  public.run_sprout_frog_cycle()
  from public, anon;

grant execute on function
  public.hire_or_upgrade_extra_helper(text, int),
  public.set_helper_perk(text, boolean),
  public.set_crop_sign(int, int, text),
  public.run_sprout_frog_cycle()
  to authenticated;
