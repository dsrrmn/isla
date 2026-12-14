-- Isla: the Island Cabin and its furniture.
-- Run AFTER 001_init.sql, in the Supabase SQL Editor. Safe to run again.
-- 001 replaces two functions that this file extends (isla_state and isla_can_place), so
-- whenever you run 001 again, run this file again straight after it, and then 003_resources.sql.

-- Mirrors CABIN_COST, CABIN_ITEMS and ROOM in src/game/config; `npm test` fails when they drift.
create or replace function public.isla_cabin_config() returns jsonb
language sql immutable set search_path = public as $fn$
select $cabin$
{
  "cabinCost": {"planks": 40, "cutStone": 30, "wood": 25, "stone": 15},
  "room": [
    "wwwoowwwwoowww",
    "wwwoowwwwoowww",
    "bbbb#ffffkkkkk",
    "bbbb#ffffkkkkk",
    "bbbbfffffkkkkk",
    "bbbbfffffkkkkk",
    "ffffffffffffff",
    "ffffffffffffff",
    "ffffffffffffff",
    "ffffffffffffff",
    "ffffffffffffff",
    "ffffffmmffffff"
  ],
  "items": {
    "double_bed": {"category": "furniture", "w": 2, "h": 2, "layer": "floor", "cost": {"planks": 8, "wood": 10}},
    "cozy_couch": {"category": "furniture", "w": 2, "h": 1, "layer": "floor", "cost": {"planks": 5, "wood": 8}},
    "wooden_table": {"category": "furniture", "w": 2, "h": 1, "layer": "floor", "cost": {"planks": 4}},
    "dining_chair": {"category": "furniture", "w": 1, "h": 1, "layer": "floor", "cost": {"planks": 2}},
    "bookshelf": {"category": "furniture", "w": 1, "h": 1, "layer": "floor", "cost": {"planks": 6}},
    "woven_carpet": {"category": "furniture", "w": 2, "h": 2, "layer": "rug", "cost": {"wood": 12}},
    "nightstand": {"category": "furniture", "w": 1, "h": 1, "layer": "floor", "cost": {"planks": 3}},
    "potted_monstera": {"category": "furniture", "w": 1, "h": 1, "layer": "floor", "cost": {"wood": 4, "stone": 4}},
    "wall_painting": {"category": "furniture", "w": 1, "h": 1, "layer": "wall", "cost": {"planks": 2}},
    "wall_window_curtain": {"category": "furniture", "w": 2, "h": 2, "layer": "wall", "cost": {"wood": 6}},
    "fireplace": {"category": "furniture", "w": 2, "h": 1, "layer": "floor", "cost": {"cutStone": 12, "stone": 10}},
    "kitchen_stove": {"category": "appliance", "w": 1, "h": 1, "layer": "floor", "cost": {"cutStone": 8}},
    "retro_fridge": {"category": "appliance", "w": 1, "h": 1, "layer": "floor", "cost": {"cutStone": 10, "planks": 2}},
    "kitchen_sink_counter": {"category": "appliance", "w": 2, "h": 1, "layer": "floor", "cost": {"cutStone": 6, "planks": 4}},
    "coffee_maker": {"category": "appliance", "w": 1, "h": 1, "layer": "floor", "cost": {"cutStone": 4}},
    "standing_lamp": {"category": "appliance", "w": 1, "h": 1, "layer": "floor", "cost": {"planks": 2, "cutStone": 2}},
    "retro_radio": {"category": "appliance", "w": 1, "h": 1, "layer": "floor", "cost": {"planks": 3, "cutStone": 3}}
  }
}
$cabin$::jsonb
$fn$;

-- ---------------------------------------------------------------------------
-- Schema
-- ---------------------------------------------------------------------------
alter table public.islands add column if not exists cabin_built boolean not null default false;
alter table public.islands add column if not exists cabin_x int;
alter table public.islands add column if not exists cabin_y int;
-- already created by 001; kept here so this file stands on any earlier version of it
alter table public.islands add column if not exists looted_pois jsonb not null default '[]';
alter table public.islands add column if not exists repaired_pois jsonb not null default '[]';
alter table public.islands add column if not exists unlocked_blueprints jsonb not null default '[]';

-- 4 tells the game that the cabin exists on this database
alter table public.islands alter column map_version set default 4;
update public.islands set map_version = 4 where map_version = 3;

-- No unique anchor: a rug and the table on it may share their top-left tile. The RPCs check
-- footprints under the island row lock.
create table if not exists public.island_cabin_decor (
  id uuid primary key default gen_random_uuid(),
  island_id uuid not null references public.islands (id) on delete cascade,
  item_key text not null,
  category text not null check (category in ('furniture', 'appliance')),
  grid_x int not null check (grid_x between 0 and 13),
  grid_y int not null check (grid_y between 0 and 11),
  placed_at timestamptz not null default now()
);
create index if not exists island_cabin_decor_island on public.island_cabin_decor (island_id);

alter table public.island_cabin_decor enable row level security;
revoke all on public.island_cabin_decor from public, anon, authenticated;
grant select on public.island_cabin_decor to authenticated;
drop policy if exists "members read cabin decor" on public.island_cabin_decor;
create policy "members read cabin decor" on public.island_cabin_decor
  for select to authenticated using (public.is_island_member(island_id));

-- ---------------------------------------------------------------------------
-- Internal helpers
-- ---------------------------------------------------------------------------
-- Under the cabin, or on the doorstep that keeps it reachable
create or replace function public.isla_on_cabin(p_island uuid, p_x int, p_y int) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from islands
    where id = p_island and cabin_built
      and ((p_x between cabin_x and cabin_x + 1 and p_y between cabin_y and cabin_y + 1)
        or (p_x = cabin_x and p_y = cabin_y + 2)))
$$;

-- 001's rule, plus the cabin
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
    and substr(c->'objects'->>p_y, p_x + 1, 1) = '.'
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

-- Does the whole footprint suit the item, with nothing else in its layer there?
create or replace function public.isla_can_furnish(
  p_island uuid, p_item text, p_x int, p_y int, p_moving uuid default null)
returns boolean language plpgsql stable security definer set search_path = public as $$
declare
  c jsonb := isla_cabin_config();
  v_item jsonb := c->'items'->p_item;
  v_w int := (v_item->>'w')::int;
  v_h int := (v_item->>'h')::int;
  v_layer text := v_item->>'layer';
  v_key text;
begin
  -- a negative index would count from the end of the room, so it is refused here
  if v_item is null or p_x is null or p_y is null or p_x < 0 or p_y < 0 then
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
      and d.grid_x < p_x + v_w and p_x < d.grid_x + (c->'items'->d.item_key->>'w')::int
      and d.grid_y < p_y + v_h and p_y < d.grid_y + (c->'items'->d.item_key->>'h')::int);
end $$;

-- 001's state, plus the cabin and its contents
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
        'item_key', d.item_key, 'category', d.category, 'grid_x', d.grid_x, 'grid_y', d.grid_y)
        order by d.placed_at, d.id)
      from island_decor d where d.island_id = i.id), '[]'),
    'cabin_decor', coalesce((
      select jsonb_agg(jsonb_build_object(
        'item_key', d.item_key, 'category', d.category, 'grid_x', d.grid_x, 'grid_y', d.grid_y)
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
-- unlock_plot (plot ids "0,0" to "15,15"), loot_poi and repair_poi already live in 001_init.sql,
-- row lock and all. They are not repeated here, so that two copies cannot drift apart.

-- Builds the cabin the first time, at a price; after that it moves for free
create or replace function public.build_or_move_cabin(p_x int, p_y int) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_island islands := isla_lock_island();
begin
  -- the cabin's own spot must not count against its new one; a failure below undoes this
  update islands set cabin_built = false where id = v_island.id;
  if p_x is null or p_y is null
     or not (isla_can_place(v_island.id, p_x, p_y) and isla_can_place(v_island.id, p_x + 1, p_y)
       and isla_can_place(v_island.id, p_x, p_y + 1) and isla_can_place(v_island.id, p_x + 1, p_y + 1)
       and isla_can_place(v_island.id, p_x, p_y + 2)) then
    raise exception 'NOT_ALLOWED';
  end if;
  if not v_island.cabin_built then
    perform isla_pay(v_island.id, isla_cabin_config()->'cabinCost');
  end if;
  update islands set cabin_built = true, cabin_x = p_x, cabin_y = p_y, updated_at = now()
    where id = v_island.id;
  return isla_state(v_island.id);
end $$;

create or replace function public.craft_and_place_cabin_decor(p_item text, p_x int, p_y int) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_island islands := isla_lock_island();
  v_item jsonb := isla_cabin_config()->'items'->p_item;
begin
  if not v_island.cabin_built or not isla_can_furnish(v_island.id, p_item, p_x, p_y) then
    raise exception 'NOT_ALLOWED';
  end if;
  perform isla_pay(v_island.id, v_item->'cost');
  insert into island_cabin_decor (island_id, item_key, category, grid_x, grid_y)
    values (v_island.id, p_item, v_item->>'category', p_x, p_y);
  -- the partner listens on the island row too
  update islands set updated_at = now() where id = v_island.id;
  return isla_state(v_island.id);
end $$;

-- With a target tile the item moves there for free; without one it is picked up and refunded
create or replace function public.move_or_remove_cabin_decor(
  p_item text, p_from_x int, p_from_y int, p_to_x int default null, p_to_y int default null)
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
    if not isla_can_furnish(v_island.id, d.item_key, p_to_x, p_to_y, d.id) then
      raise exception 'NOT_ALLOWED';
    end if;
    update island_cabin_decor set grid_x = p_to_x, grid_y = p_to_y where id = d.id;
    update islands set updated_at = now() where id = v_island.id;
  end if;
  return isla_state(v_island.id);
end $$;

-- ---------------------------------------------------------------------------
-- Function privileges: signed-in players get the RPCs, nobody gets the internals
-- ---------------------------------------------------------------------------
revoke execute on function
  public.isla_on_cabin(uuid, int, int),
  public.isla_can_place(uuid, int, int, uuid),
  public.isla_can_furnish(uuid, text, int, int, uuid),
  public.isla_state(uuid)
  from public, anon, authenticated;
revoke execute on function public.isla_cabin_config() from public, anon;

revoke execute on function
  public.build_or_move_cabin(int, int),
  public.craft_and_place_cabin_decor(text, int, int),
  public.move_or_remove_cabin_decor(text, int, int, int, int)
  from public, anon;
grant execute on function
  public.build_or_move_cabin(int, int),
  public.craft_and_place_cabin_decor(text, int, int),
  public.move_or_remove_cabin_decor(text, int, int, int, int)
  to authenticated;

-- ---------------------------------------------------------------------------
-- Realtime
-- ---------------------------------------------------------------------------
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (
       select 1 from pg_publication_tables
       where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'island_cabin_decor')
  then
    alter publication supabase_realtime add table public.island_cabin_decor;
  end if;
end $$;
