-- Isla Step M patch: fix hiring/upgrading tinker_raccoon & tinkerAuto perk toggle,
-- support text uid in set_station_auto_recipe, and add clear_node RPC for
-- permanently removing regeneratable resource nodes (berry bushes, clay, obsidian, etc.).
-- Run AFTER 001_init.sql through 011_expanded_recipes.sql. Safe to run again.

-- 14 tells the game that this file has run
alter table public.islands alter column map_version set default 14;
update public.islands set map_version = 14 where map_version = 13;

-- Track accrual for Ranch Capybara & Fisher Cat Harvest Chest drops
alter table public.islands
  add column if not exists extra_helper_since jsonb not null default '{}'::jsonb,
  add column if not exists extra_helper_banked jsonb not null default '{}'::jsonb;

-- Updated isla_state so decor rows include auto_recipe_key for the Auto-Queue UI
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
        'uid', d.uid, 'level', d.level, 'auto_recipe_key', d.auto_recipe_key)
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
revoke execute on function public.isla_state(uuid) from public, anon, authenticated;

-- Fix hire_or_upgrade_extra_helper so tinker_raccoon can be hired & upgraded online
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

-- Collect Harvest Chest including Ranch Capybara (milk/egg/truffle/compost) & Fisher Cat (fish)
create or replace function public.collect_harvest_chest() returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_island islands := isla_lock_island();
  h island_helpers;
  v_total double precision;
  v_whole bigint;
  v_loot jsonb := '{}';
  v_cap_hrs double precision := (isla_config()->'chestHours'->>(coalesce((v_island.landmarks->>'lighthouse')::int, 0)))::float;
  v_extra_id text;
  v_lvl int;
  v_perk boolean;
  v_since bigint;
  v_banked double precision;
  v_rate double precision;
  v_hrs double precision;
  v_each bigint;
  v_rem bigint;
  v_drops text[] := array['milk', 'egg', 'truffle', 'compost'];
  v_idx int;
  v_since_map jsonb := coalesce(v_island.extra_helper_since, '{}'::jsonb);
  v_banked_map jsonb := coalesce(v_island.extra_helper_banked, '{}'::jsonb);
begin
  for h in select * from island_helpers where island_id = v_island.id loop
    v_total := isla_accrued(h);
    v_whole := floor(v_total + 1e-6);
    if v_whole > 0 then
      v_loot := isla_add(v_loot,
        jsonb_build_object(isla_config()->'helpers'->h.helper_type->>'resource', v_whole), 1);
    end if;
    update island_helpers set banked = greatest(0, v_total - v_whole), last_collected_at = now()
      where id = h.id;
  end loop;

  foreach v_extra_id in array array['capybara', 'fisher_cat'] loop
    v_lvl := coalesce((v_island.extra_helpers->>v_extra_id)::int, 0);
    if v_lvl < 1 then continue; end if;
    v_perk := coalesce((v_island.helper_perks->>(case when v_extra_id = 'capybara' then 'capybaraTend' else 'fisherCast' end))::boolean, true);
    v_banked := coalesce((v_banked_map->>v_extra_id)::float, 0);
    v_since := coalesce((v_since_map->>v_extra_id)::bigint, isla_ms(now()));
    if v_perk then
      v_rate := (isla_cooking_config()->'extraHelpers'->v_extra_id->'rates'->>(least(v_lvl, 5) - 1))::float;
      v_hrs := greatest(0, isla_ms(now()) - v_since) / 3600000.0;
      v_total := least(v_rate * v_cap_hrs, v_banked + v_rate * v_hrs);
    else
      v_total := v_banked;
    end if;
    v_whole := floor(v_total + 1e-6);
    if v_whole > 0 then
      if v_extra_id = 'fisher_cat' then
        v_loot := isla_add(v_loot, jsonb_build_object('fish', v_whole), 1);
      else
        v_each := v_whole / 4;
        v_rem := v_whole % 4;
        for v_idx in 1..4 loop
          if (v_each + case when (v_idx - 1) < v_rem then 1 else 0 end) > 0 then
            v_loot := isla_add(v_loot, jsonb_build_object(v_drops[v_idx], v_each + case when (v_idx - 1) < v_rem then 1 else 0 end), 1);
          end if;
        end loop;
      end if;
    end if;
    v_banked_map := jsonb_set(v_banked_map, array[v_extra_id], to_jsonb(greatest(0, v_total - v_whole)));
    v_since_map := jsonb_set(v_since_map, array[v_extra_id], to_jsonb(isla_ms(now())));
  end loop;

  if v_loot = '{}'::jsonb then raise exception 'NOT_ALLOWED'; end if;
  update islands set
    resources = isla_add(resources, v_loot, 1),
    extra_helper_since = v_since_map,
    extra_helper_banked = v_banked_map,
    updated_at = now()
  where id = v_island.id;
  return isla_state(v_island.id);
end $$;
revoke execute on function public.collect_harvest_chest() from public, anon;
grant execute on function public.collect_harvest_chest() to authenticated;

-- Fix set_helper_perk so tinkerAuto can be toggled online
create or replace function public.set_helper_perk(p_key text, p_on boolean) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_island islands := isla_lock_island();
begin
  if p_key not in ('timberReplant', 'crabBoost', 'capybaraTend', 'fisherCast', 'tinkerAuto') then
    raise exception 'NOT_ALLOWED';
  end if;
  update islands set
    helper_perks = jsonb_set(helper_perks, array[p_key], to_jsonb(coalesce(p_on, false))),
    updated_at = now()
  where id = v_island.id;
  return isla_state(v_island.id);
end $$;

-- Overload set_station_auto_recipe to accept text uid (e.g. 'starter:sawmill', 'b:loom:30,30')
create or replace function public.set_station_auto_recipe_by_uid(p_uid text, p_recipe_key text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_island islands := isla_lock_island();
  d island_decor;
begin
  select * into d from island_decor where island_id = v_island.id and uid = p_uid;
  if d.id is null then raise exception 'NOT_ALLOWED'; end if;
  update island_decor set auto_recipe_key = nullif(btrim(coalesce(p_recipe_key, '')), '') where id = d.id;
  update islands set updated_at = now() where id = v_island.id;
  return isla_state(v_island.id);
end $$;

-- Multi-pin aware Tinker Raccoon cycle (Lv.1-2: 1 pin, Lv.3-4: 2 pins, Lv.5: 3 pins)
create or replace function public.run_tinker_raccoon_cycle()
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_island islands := isla_lock_island();
  v_lvl int := coalesce((v_island.extra_helpers->>'tinker_raccoon')::int, 0);
  v_on boolean := coalesce((v_island.helper_perks->>'tinkerAuto')::boolean, true);
  v_wc jsonb := isla_workstation_config();
  v_ec jsonb := isla_expanded_recipes_config();
  v_speed double precision;
  v_limit int;
  q record;
  d record;
  v_pins text[];
  v_pin_key text;
  v_idx int;
  v_tries int;
  v_queued boolean;
  v_recipe jsonb;
  v_gain jsonb;
  v_slots int;
  v_free int;
  v_secs double precision;
begin
  if v_lvl < 1 or not v_on then
    return isla_state(v_island.id);
  end if;
  v_speed := 1 + (v_wc->'tinker'->'speedBonus'->>(least(v_lvl, 5) - 1))::float;
  v_limit := case when v_lvl >= 5 then 3 when v_lvl >= 3 then 2 else 1 end;

  -- 1. Auto-collect completed craft slots across all stations
  for q in
    delete from island_crafting_queue
     where island_id = v_island.id and completes_at <= now()
     returning recipe_key
  loop
    v_recipe := coalesce(
      isla_config()->'recipes'->q.recipe_key,
      isla_production_config()->'recipes'->q.recipe_key,
      v_wc->'recipes'->q.recipe_key,
      v_ec->'recipes'->q.recipe_key
    );
    if v_recipe is not null then
      v_gain := v_recipe->'output';
      update islands set resources = isla_add(resources, v_gain, 1) where id = v_island.id;
    end if;
  end loop;

  -- 2. Auto-queue pinned recipes round-robin into open slots when materials exist
  for d in
    select * from island_decor
     where island_id = v_island.id and auto_recipe_key is not null and uid is not null
  loop
    v_pins := array(
      select btrim(p) from unnest(string_to_array(d.auto_recipe_key, ',')) p
       where btrim(p) <> ''
       limit v_limit
    );
    if coalesce(array_length(v_pins, 1), 0) = 0 then continue; end if;
    v_slots := (isla_station_config()->'levels'->(d.level - 1)->>'slots')::int;
    v_idx := 1;
    for v_free in
      select s from generate_series(0, v_slots - 1) s
       where not exists (
         select 1 from island_crafting_queue
          where island_id = v_island.id and coalesce(station_id, station_type) = d.uid and slot = s)
       order by s
    loop
      v_queued := false;
      for v_tries in 0..(array_length(v_pins, 1) - 1) loop
        v_pin_key := v_pins[((v_idx - 1 + v_tries) % array_length(v_pins, 1)) + 1];
        v_recipe := coalesce(
          isla_config()->'recipes'->v_pin_key,
          isla_production_config()->'recipes'->v_pin_key,
          v_wc->'recipes'->v_pin_key,
          v_ec->'recipes'->v_pin_key
        );
        if v_recipe is null then continue; end if;
        if (v_recipe->>'minLevel') is not null and d.level < (v_recipe->>'minLevel')::int then continue; end if;
        begin
          perform isla_pay(v_island.id, v_recipe->'input');
        exception when others then
          continue;
        end;
        v_secs := (v_recipe->>'seconds')::float
          / (isla_station_config()->'levels'->(d.level - 1)->>'speed')::float
          / v_speed
          / case when isla_together(v_island.id) then 2 else 1 end;
        insert into island_crafting_queue (island_id, station_type, station_id, recipe_key, slot, completes_at)
          values (v_island.id, coalesce(v_recipe->>'station', d.item_key), d.uid, v_pin_key, v_free, now() + make_interval(secs => v_secs));
        v_idx := ((v_idx - 1 + v_tries + 1) % array_length(v_pins, 1)) + 1;
        v_queued := true;
        exit;
      end loop;
      exit when not v_queued;
    end loop;
  end loop;

  update islands set updated_at = now() where id = v_island.id;
  return isla_state(v_island.id);
end $$;

-- Permanently remove any non-water land resource node (including regeneratable nodes)
create or replace function public.isla_node_kind(p_island uuid, p_x int, p_y int) returns text
language sql stable security definer set search_path = public as $$
  select case
    when i.planted ? k.key then i.planted->k.key->>'kind'
    when not (isla_resource_config()->'fish' ? k.letter) and i.depleted ? k.key then null
    else nullif(k.letter, '.') end
  from islands i,
    lateral (select p_x || ',' || p_y as key,
                    substr(isla_config()->'objects'->>p_y, p_x + 1, 1) as letter) k
  where i.id = p_island
$$;
revoke execute on function public.isla_node_kind(uuid, int, int) from public, anon, authenticated;

create or replace function public.clear_node(p_x int, p_y int) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_island islands := isla_lock_island();
  v_key text := p_x || ',' || p_y;
  v_row text := isla_config()->'objects'->>p_y;
  v_ch text := substr(v_row, p_x + 1, 1);
begin
  if v_row is null or v_ch is null or v_ch = '.' or v_ch in ('F', 'T') then
    raise exception 'NOT_ALLOWED';
  end if;
  if not isla_plot_open(v_island.id, p_x, p_y) then
    raise exception 'NOT_ALLOWED';
  end if;
  if v_island.depleted ? v_key then
    return isla_state(v_island.id);
  end if;
  update islands set
    depleted = depleted || jsonb_build_array(v_key),
    planted = planted - v_key,
    updated_at = now()
  where id = v_island.id;
  return isla_state(v_island.id);
end $$;

revoke execute on function
  public.hire_or_upgrade_extra_helper(text, int),
  public.set_helper_perk(text, boolean),
  public.set_station_auto_recipe_by_uid(text, text),
  public.clear_node(int, int)
  from public, anon;

grant execute on function
  public.hire_or_upgrade_extra_helper(text, int),
  public.set_helper_perk(text, boolean),
  public.set_station_auto_recipe_by_uid(text, text),
  public.clear_node(int, int)
  to authenticated;
