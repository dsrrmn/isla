-- Isla: finite resources, replanting, rotation, and a movable signboard and chest.
-- Run AFTER 001_init.sql and 002_world_and_cabin.sql. Safe to run again.
-- It extends functions both of them define, so run it again whenever either is run again.

-- Mirrors CLEARED_NODES, FISH_NODES, SEED_DROP, CROPS and the pier spot; `npm test` compares them.
create or replace function public.isla_resource_config() returns jsonb
language sql immutable set search_path = public as $fn$
select $resources$
{
  "clears": {"P": "palm", "K": "pine", "B": "bamboo", "R": "rock", "I": "iron_cave"},
  "fish": {"T": "tide_pool", "F": "coral_reef"},
  "seeds": {"palm": "sapling", "pine": "sapling", "bamboo": "bambooShoot"},
  "crops": {"palm": {"item": "sapling", "seconds": 600}, "bamboo": {"item": "bambooShoot", "seconds": 300}},
  "pier": {"poi": "pier_lagoon", "x": 46, "y": 51}
}
$resources$::jsonb
$fn$;

-- ---------------------------------------------------------------------------
-- Schema. Both new columns sit on the island row, so its lock and Realtime feed cover them.
-- ---------------------------------------------------------------------------
-- tile keys "x,y" whose tree or boulder is gone, or whose fish spot is empty
alter table public.islands add column if not exists depleted jsonb not null default '[]';
-- "x,y" -> {"kind": ..., "at": server ms}
alter table public.islands add column if not exists planted jsonb not null default '{}';
alter table public.island_decor add column if not exists rot int not null default 0 check (rot between 0 and 3);
alter table public.island_cabin_decor add column if not exists rot int not null default 0 check (rot between 0 and 3);

drop index if exists public.island_decor_one_station;
create unique index island_decor_one_station
  on public.island_decor (island_id, item_key)
  where item_key in ('sawmill', 'kiln', 'workbench', 'signboard', 'harvest_chest');

-- 5 tells the game that this file has run
alter table public.islands alter column map_version set default 5;
update public.islands set map_version = 5 where map_version = 4;

-- ---------------------------------------------------------------------------
-- Internal helpers
-- ---------------------------------------------------------------------------
-- What grows or lies on a tile, or null when it is bare. A fished-out pool is still there.
create or replace function public.isla_node_kind(p_island uuid, p_x int, p_y int) returns text
language sql stable security definer set search_path = public as $$
  select case
    when i.planted ? k.key then i.planted->k.key->>'kind'
    when isla_resource_config()->'clears' ? k.letter and i.depleted ? k.key then null
    else nullif(k.letter, '.') end
  from islands i,
    lateral (select p_x || ',' || p_y as key,
                    substr(isla_config()->'objects'->>p_y, p_x + 1, 1) as letter) k
  where i.id = p_island
$$;

-- 002's rule, with felled tiles free and planted ones taken
create or replace function public.isla_can_place(p_island uuid, p_x int, p_y int, p_moving uuid default null)
returns boolean language plpgsql stable security definer set search_path = public as $$
declare
  c jsonb := isla_config();
  v_plots jsonb;
  v_site jsonb := c->'lighthouseSite';
begin
  if p_x is null or p_y is null or p_x < 0 or p_y < 0 or p_x > 63 or p_y > 63 then
    return false;
  end if;
  select unlocked_plots into v_plots from islands where id = p_island;
  return v_plots ? ((p_x / 4)::text || ',' || (p_y / 4)::text)
    and substr(c->'terrain'->>p_y, p_x + 1, 1) in ('s', 'g', 'h', 'v')
    and isla_node_kind(p_island, p_x, p_y) is null
    and not isla_on_poi(p_x, p_y)
    and not isla_on_cabin(p_island, p_x, p_y)
    and not (
      p_x >= (v_site->>'x')::int and p_x < (v_site->>'x')::int + (v_site->>'size')::int
      and p_y >= (v_site->>'y')::int and p_y < (v_site->>'y')::int + (v_site->>'size')::int)
    and not exists (
      select 1 from island_decor
      where island_id = p_island and grid_x = p_x and grid_y = p_y
        and id is distinct from p_moving);
end $$;

-- A quarter turn swaps width and height; rugs and wall items never turn
drop function if exists public.isla_can_furnish(uuid, text, int, int, uuid);
create or replace function public.isla_can_furnish(
  p_island uuid, p_item text, p_x int, p_y int, p_moving uuid default null, p_rot int default 0)
returns boolean language plpgsql stable security definer set search_path = public as $$
declare
  c jsonb := isla_cabin_config();
  v_item jsonb := c->'items'->p_item;
  v_turned boolean := coalesce(p_rot, 0) % 2 = 1;
  v_w int := (v_item->>case when v_turned then 'h' else 'w' end)::int;
  v_h int := (v_item->>case when v_turned then 'w' else 'h' end)::int;
  v_layer text := v_item->>'layer';
  v_key text;
begin
  -- a negative index would count from the end of the room, so it is refused here
  if v_item is null or p_x is null or p_y is null or p_x < 0 or p_y < 0
     or coalesce(p_rot, -1) not between 0 and 3 or (p_rot <> 0 and v_layer <> 'floor') then
    return false;
  end if;
  for dy in 0 .. v_h - 1 loop
    for dx in 0 .. v_w - 1 loop
      v_key := coalesce(substr(c->'room'->>(p_y + dy), p_x + dx + 1, 1), '');
      if v_key = '' or position(v_key in case when v_layer = 'wall' then 'wo' else 'fbk' end) = 0 then
        return false;
      end if;
    end loop;
  end loop;
  return not exists (
    select 1 from island_cabin_decor d
    where d.island_id = p_island and d.id is distinct from p_moving
      and c->'items'->d.item_key->>'layer' = v_layer
      and d.grid_x < p_x + v_w
      and p_x < d.grid_x + (c->'items'->d.item_key->>case when d.rot % 2 = 1 then 'h' else 'w' end)::int
      and d.grid_y < p_y + v_h
      and p_y < d.grid_y + (c->'items'->d.item_key->>case when d.rot % 2 = 1 then 'w' else 'h' end)::int);
end $$;

-- 002's state, plus depleted, planted and every rot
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
      'coop_event', i.coop_event,
      'next_event_at', isla_ms(greatest(i.together_since, i.last_event_at) + interval '4 minutes'),
      'allow_dev_events', i.allow_dev_events),
    'helpers', coalesce((
      select jsonb_agg(jsonb_build_object(
        'helper_type', h.helper_type, 'tier', h.tier, 'banked', h.banked,
        'last_collected_at', isla_ms(h.last_collected_at)))
      from island_helpers h where h.island_id = i.id), '[]'),
    'queue', coalesce((
      select jsonb_agg(jsonb_build_object(
        'recipe_key', q.recipe_key, 'slot', q.slot, 'completes_at', isla_ms(q.completes_at)))
      from island_crafting_queue q where q.island_id = i.id), '[]'),
    'decor', coalesce((
      select jsonb_agg(jsonb_build_object(
        'item_key', d.item_key, 'category', d.category, 'grid_x', d.grid_x, 'grid_y', d.grid_y, 'rot', d.rot)
        order by d.placed_at, d.id)
      from island_decor d where d.island_id = i.id), '[]'),
    'cabin_decor', coalesce((
      select jsonb_agg(jsonb_build_object(
        'item_key', d.item_key, 'category', d.category, 'grid_x', d.grid_x, 'grid_y', d.grid_y, 'rot', d.rot)
        order by d.placed_at, d.id)
      from island_cabin_decor d where d.island_id = i.id), '[]'),
    'profiles', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', p.id, 'display_name', p.display_name, 'avatar_config', p.avatar_config, 'stats', p.stats))
      from player_profiles p where p.id in (i.player1_id, i.player2_id)), '[]')
  )
  from islands i where i.id = p_island
$$;

-- ---------------------------------------------------------------------------
-- RPCs
-- ---------------------------------------------------------------------------
-- A tree felled, a boulder mined or a pool emptied. The server cannot see the swings, so like
-- gathering it trusts the player; each tile still pays its seeds or fry only once.
create or replace function public.break_node(p_x int, p_y int) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_island islands := isla_lock_island();
  c jsonb := isla_resource_config();
  v_key text := p_x || ',' || p_y;
  v_plant jsonb;
  v_letter text;
  v_kind text;
  v_seed text;
  v_gain jsonb := '{}';
begin
  if p_x is null or p_y is null or p_x < 0 or p_y < 0 or p_x > 63 or p_y > 63
     or not v_island.unlocked_plots ? ((p_x / 4) || ',' || (p_y / 4)) then
    raise exception 'NOT_ALLOWED';
  end if;
  v_plant := v_island.planted->v_key;
  if v_plant is not null then
    v_kind := v_plant->>'kind';
    -- two seconds of grace for the network
    if (v_plant->>'at')::bigint + (c->'crops'->v_kind->>'seconds')::bigint * 1000 > isla_ms(now()) + 2000 then
      raise exception 'NOT_ALLOWED';
    end if;
    update islands set planted = planted - v_key where id = v_island.id;
  else
    v_letter := substr(isla_config()->'objects'->>p_y, p_x + 1, 1);
    v_kind := coalesce(c->'clears'->>v_letter, c->'fish'->>v_letter);
    if p_x = (c->'pier'->>'x')::int and p_y = (c->'pier'->>'y')::int
       and v_island.repaired_pois ? (c->'pier'->>'poi') then
      v_kind := 'tide_pool';
    end if;
    if v_kind is null or v_island.depleted ? v_key then raise exception 'NOT_ALLOWED'; end if;
    update islands set depleted = depleted || to_jsonb(v_key) where id = v_island.id;
  end if;
  v_seed := c->'seeds'->>v_kind;
  if v_seed is not null then
    v_gain := jsonb_build_object(v_seed, 1 + floor(random() * 2)::int);
  elsif v_kind in ('tide_pool', 'coral_reef') then
    v_gain := '{"fishFry": 1}';
  end if;
  update islands set resources = isla_add(resources, v_gain, 1), updated_at = now()
    where id = v_island.id;
  return isla_state(v_island.id);
end $$;

create or replace function public.plant_crop(p_kind text, p_x int, p_y int) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_island islands := isla_lock_island();
  v_crop jsonb := isla_resource_config()->'crops'->p_kind;
begin
  if v_crop is null or not isla_can_place(v_island.id, p_x, p_y)
     or substr(isla_config()->'terrain'->>p_y, p_x + 1, 1) not in ('s', 'g') then
    raise exception 'NOT_ALLOWED';
  end if;
  perform isla_pay(v_island.id, jsonb_build_object(v_crop->>'item', 1));
  update islands set
    planted = planted || jsonb_build_object(p_x || ',' || p_y,
      jsonb_build_object('kind', p_kind, 'at', isla_ms(now()))),
    updated_at = now()
  where id = v_island.id;
  return isla_state(v_island.id);
end $$;

-- Only an emptied spot can be in "depleted" and hold fish: a felled tile has neither
create or replace function public.restock_spot(p_x int, p_y int) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_island islands := isla_lock_island();
  c jsonb := isla_resource_config();
  v_key text := p_x || ',' || p_y;
begin
  if p_x is null or p_y is null or p_x < 0 or p_y < 0 or p_x > 63 or p_y > 63
     or not v_island.depleted ? v_key
     or not (c->'fish' ? substr(isla_config()->'objects'->>p_y, p_x + 1, 1)
       or (p_x = (c->'pier'->>'x')::int and p_y = (c->'pier'->>'y')::int)) then
    raise exception 'NOT_ALLOWED';
  end if;
  perform isla_pay(v_island.id, '{"fishFry": 1}');
  update islands set depleted = depleted - v_key, updated_at = now() where id = v_island.id;
  return isla_state(v_island.id);
end $$;

-- The decor RPCs gain p_rot; the old signatures go, or calls would be ambiguous
drop function if exists public.craft_and_place_decor(text, int, int);
create or replace function public.craft_and_place_decor(p_item text, p_x int, p_y int, p_rot int default 0)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_island islands := isla_lock_island();
  v_item jsonb := isla_config()->'items'->p_item;
begin
  if v_item is null or (v_item->>'unique')::boolean or not isla_can_place(v_island.id, p_x, p_y)
     or (coalesce((v_item->>'blueprint')::boolean, false) and not v_island.unlocked_blueprints ? p_item) then
    raise exception 'NOT_ALLOWED';
  end if;
  perform isla_pay(v_island.id, v_item->'cost');
  insert into island_decor (island_id, item_key, category, grid_x, grid_y, rot)
    values (v_island.id, p_item, v_item->>'category', p_x, p_y, coalesce(p_rot, 0));
  return isla_state(v_island.id);
end $$;

drop function if exists public.move_or_remove_decor(int, int, int, int);
create or replace function public.move_or_remove_decor(
  p_from_x int, p_from_y int, p_to_x int default null, p_to_y int default null, p_rot int default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_island islands := isla_lock_island();
  d island_decor;
  v_item jsonb;
begin
  select * into d from island_decor
    where island_id = v_island.id and grid_x = p_from_x and grid_y = p_from_y;
  if d.id is null then raise exception 'NOT_ALLOWED'; end if;
  v_item := isla_config()->'items'->d.item_key;
  if p_to_x is null and p_to_y is null then
    if (v_item->>'unique')::boolean then raise exception 'NOT_ALLOWED'; end if;
    delete from island_decor where id = d.id;
    update islands set resources = isla_add(resources, v_item->'cost', 1), updated_at = now()
      where id = v_island.id;
  else
    if not isla_can_place(v_island.id, p_to_x, p_to_y, d.id) then raise exception 'NOT_ALLOWED'; end if;
    update island_decor set grid_x = p_to_x, grid_y = p_to_y, rot = coalesce(p_rot, rot) where id = d.id;
    update islands set updated_at = now() where id = v_island.id;
  end if;
  return isla_state(v_island.id);
end $$;

drop function if exists public.craft_and_place_cabin_decor(text, int, int);
create or replace function public.craft_and_place_cabin_decor(p_item text, p_x int, p_y int, p_rot int default 0)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_island islands := isla_lock_island();
  v_item jsonb := isla_cabin_config()->'items'->p_item;
begin
  if not v_island.cabin_built
     or not isla_can_furnish(v_island.id, p_item, p_x, p_y, null, coalesce(p_rot, 0)) then
    raise exception 'NOT_ALLOWED';
  end if;
  perform isla_pay(v_island.id, v_item->'cost');
  insert into island_cabin_decor (island_id, item_key, category, grid_x, grid_y, rot)
    values (v_island.id, p_item, v_item->>'category', p_x, p_y, coalesce(p_rot, 0));
  update islands set updated_at = now() where id = v_island.id;
  return isla_state(v_island.id);
end $$;

drop function if exists public.move_or_remove_cabin_decor(text, int, int, int, int);
create or replace function public.move_or_remove_cabin_decor(
  p_item text, p_from_x int, p_from_y int,
  p_to_x int default null, p_to_y int default null, p_rot int default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_island islands := isla_lock_island();
  d island_cabin_decor;
begin
  select * into d from island_cabin_decor
    where island_id = v_island.id and item_key = p_item and grid_x = p_from_x and grid_y = p_from_y
    limit 1;
  if d.id is null then raise exception 'NOT_ALLOWED'; end if;
  if p_to_x is null and p_to_y is null then
    delete from island_cabin_decor where id = d.id;
    update islands set
      resources = isla_add(resources, isla_cabin_config()->'items'->d.item_key->'cost', 1),
      updated_at = now()
    where id = v_island.id;
  else
    if not isla_can_furnish(v_island.id, d.item_key, p_to_x, p_to_y, d.id, coalesce(p_rot, d.rot)) then
      raise exception 'NOT_ALLOWED';
    end if;
    update island_cabin_decor set grid_x = p_to_x, grid_y = p_to_y, rot = coalesce(p_rot, rot) where id = d.id;
    update islands set updated_at = now() where id = v_island.id;
  end if;
  return isla_state(v_island.id);
end $$;

-- ---------------------------------------------------------------------------
-- Existing islands get the signboard and chest as movable rows, at their old spots if free
-- ---------------------------------------------------------------------------
do $$
declare
  i record;
  v_id text;
  v_x int;
  v_y int;
begin
  for i in select id from islands loop
    foreach v_id in array array['signboard', 'harvest_chest'] loop
      continue when exists (select 1 from island_decor where island_id = i.id and item_key = v_id);
      select x, y into v_x, v_y from generate_series(0, 63) x, generate_series(0, 63) y
        where isla_can_place(i.id, x, y)
        order by abs(x - (isla_config()->'stationSpots'->v_id->>'x')::int)
          + abs(y - (isla_config()->'stationSpots'->v_id->>'y')::int)
        limit 1;
      insert into island_decor (island_id, item_key, category, grid_x, grid_y)
        values (i.id, v_id, 'station', v_x, v_y);
    end loop;
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- Function privileges
-- ---------------------------------------------------------------------------
revoke execute on function
  public.isla_node_kind(uuid, int, int),
  public.isla_can_place(uuid, int, int, uuid),
  public.isla_can_furnish(uuid, text, int, int, uuid, int),
  public.isla_state(uuid)
  from public, anon, authenticated;
revoke execute on function public.isla_resource_config() from public, anon;

revoke execute on function
  public.break_node(int, int),
  public.plant_crop(text, int, int),
  public.restock_spot(int, int),
  public.craft_and_place_decor(text, int, int, int),
  public.move_or_remove_decor(int, int, int, int, int),
  public.craft_and_place_cabin_decor(text, int, int, int),
  public.move_or_remove_cabin_decor(text, int, int, int, int, int)
  from public, anon;
grant execute on function
  public.break_node(int, int),
  public.plant_crop(text, int, int),
  public.restock_spot(int, int),
  public.craft_and_place_decor(text, int, int, int),
  public.move_or_remove_decor(int, int, int, int, int),
  public.craft_and_place_cabin_decor(text, int, int, int),
  public.move_or_remove_cabin_decor(text, int, int, int, int, int)
  to authenticated;
