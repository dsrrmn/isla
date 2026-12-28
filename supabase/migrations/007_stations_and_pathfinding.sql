-- Isla Step H: instant sapling/shoot uprooting, multiple crafting station instances
-- with unique uid, per-station upgrades (Lv.1..5), and independent per-station queues.
-- Run AFTER 001_init.sql through 006_fishing_rods.sql. Safe to run again.
-- Strictly zero mangoes and zero emojis anywhere.

-- Mirrors src/game/config/stations.ts; `npm test` compares them.
create or replace function public.isla_station_config() returns jsonb
language sql immutable set search_path = public as $fn$
select $stations$
{
  "levels": [
    {"level":1,"slots":2,"speed":1,"upgradeCost":{"planks":10,"cutStone":8}},
    {"level":2,"slots":3,"speed":1.25,"upgradeCost":{"planks":20,"cutStone":15}},
    {"level":3,"slots":4,"speed":1.5,"upgradeCost":{"planks":35,"cutStone":25,"ironOre":6,"ironNails":8}},
    {"level":4,"slots":5,"speed":1.85,"upgradeCost":{"planks":55,"cutStone":40,"ironOre":12,"clay":8,"wovenCloth":6,"glassPane":4,"ironNails":12}},
    {"level":5,"slots":6,"speed":2.25}
  ],
  "extraStations": {
    "sawmill": {"cost":{"wood":20,"stone":10}},
    "kiln": {"cost":{"stone":20,"wood":10}}
  }
}
$stations$::jsonb
$fn$;

-- ---------------------------------------------------------------------------
-- Schema updates (idempotent)
-- ---------------------------------------------------------------------------
alter table public.island_decor
  add column if not exists uid text,
  add column if not exists level smallint not null default 1 check (level between 1 and 5);

update public.island_decor set uid = 'starter:' || item_key
  where uid is null and category = 'station' and item_key in ('sawmill', 'kiln');
update public.island_decor set uid = 'b:' || item_key || ':' || grid_x || ',' || grid_y
  where uid is null and category = 'production';

alter table public.island_crafting_queue add column if not exists station_id text;
update public.island_crafting_queue set station_id = 'starter:' || station_type
  where station_id is null and station_type in ('sawmill', 'kiln');

alter table public.island_crafting_queue drop constraint if exists island_crafting_queue_island_id_station_type_slot_key;
create unique index if not exists island_crafting_queue_station_slot_idx
  on public.island_crafting_queue (island_id, coalesce(station_id, station_type), slot);

-- 9 tells the game that this file has run
alter table public.islands alter column map_version set default 9;
update public.islands set map_version = 9 where map_version = 8;

-- ---------------------------------------------------------------------------
-- Updated isla_state (includes uid & level on decor, station_id on queue)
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
        'station_type', q.station_type, 'station_id', q.station_id, 'recipe_key', q.recipe_key,
        'slot', q.slot, 'completes_at', isla_ms(q.completes_at)))
      from island_crafting_queue q where q.island_id = i.id), '[]'),
    'decor', coalesce((
      select jsonb_agg(jsonb_build_object(
        'item_key', d.item_key, 'category', d.category, 'grid_x', d.grid_x,
        'grid_y', d.grid_y, 'rot', d.rot, 'protected', d.protected,
        'uid', d.uid, 'level', d.level)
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
-- Updated place_production_building (allows extra sawmills/kilns with uid)
-- ---------------------------------------------------------------------------
create or replace function public.place_production_building(
  p_item text, p_x int, p_y int, p_rot int default 0)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_island islands := isla_lock_island();
  v_extra jsonb := isla_station_config()->'extraStations'->p_item;
  v_def jsonb := isla_production_config()->'buildings'->p_item;
  v_w int;
  v_h int;
  v_cost jsonb;
  v_uid text;
begin
  if v_extra is not null then
    v_w := 1; v_h := 1; v_cost := v_extra->'cost';
  elsif v_def is not null then
    v_w := (v_def->>'w')::int; v_h := (v_def->>'h')::int; v_cost := v_def->'cost';
  else
    raise exception 'NOT_ALLOWED';
  end if;
  if not isla_can_place_footprint(v_island.id, p_x, p_y, v_w, v_h) then
    raise exception 'NOT_ALLOWED';
  end if;
  perform isla_pay(v_island.id, v_cost);
  v_uid := 'b:' || p_item || ':' || p_x || ',' || p_y || ':' || isla_ms(now());
  insert into island_decor (island_id, item_key, category, grid_x, grid_y, rot, protected, uid, level)
    values (v_island.id, p_item, 'production', p_x, p_y, coalesce(p_rot, 0), false, v_uid, 1);
  update islands set updated_at = now() where id = v_island.id;
  return isla_state(v_island.id);
end $$;

-- ---------------------------------------------------------------------------
-- Step H RPCs: instant uproot + per-station upgrades & queues
-- ---------------------------------------------------------------------------
create or replace function public.uproot_planted_node(p_x int, p_y int) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_island islands := isla_lock_island();
  v_key text := p_x || ',' || p_y;
  v_plant jsonb := v_island.planted->v_key;
  v_refund text;
begin
  if v_plant is null or not isla_plot_open(v_island.id, p_x, p_y) then
    raise exception 'NOT_ALLOWED';
  end if;
  v_refund := isla_resource_config()->'crops'->(v_plant->>'kind')->>'item';
  update islands set
    planted = planted - v_key,
    resources = isla_add(resources, jsonb_build_object(v_refund, 1), 1),
    updated_at = now()
  where id = v_island.id;
  return isla_state(v_island.id);
end $$;

create or replace function public.upgrade_station_instance(p_uid text, p_from_level int) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_island islands := isla_lock_island();
  d island_decor;
  v_cost jsonb;
begin
  select * into d from island_decor where island_id = v_island.id and uid = p_uid;
  if d.id is null or d.level is distinct from p_from_level or d.level >= 5 then
    raise exception 'NOT_ALLOWED';
  end if;
  v_cost := isla_station_config()->'levels'->(d.level - 1)->'upgradeCost';
  if v_cost is null then raise exception 'NOT_ALLOWED'; end if;
  perform isla_pay(v_island.id, v_cost);
  update island_decor set level = d.level + 1 where id = d.id;
  update islands set updated_at = now() where id = v_island.id;
  return isla_state(v_island.id);
end $$;

create or replace function public.queue_station_job(p_uid text, p_recipe text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_island islands := isla_lock_island();
  d island_decor;
  sc jsonb := isla_station_config();
  pc jsonb := isla_production_config();
  v_station text;
  v_recipe jsonb;
  v_lvl jsonb;
  v_slot int;
  v_base double precision;
  v_seconds double precision;
begin
  select * into d from island_decor where island_id = v_island.id and uid = p_uid;
  if d.id is null then raise exception 'NOT_ALLOWED'; end if;
  v_station := coalesce(pc->'buildings'->d.item_key->>'stationType', d.item_key);
  if isla_config()->'recipes' ? p_recipe and isla_config()->'recipes'->p_recipe->>'station' = v_station then
    v_recipe := isla_config()->'recipes'->p_recipe;
    v_base := (v_recipe->>'seconds')::float
      / (1 + (isla_config()->>'windmillBonus')::float * (
          select count(*) from jsonb_array_elements_text(v_island.repaired_pois) r
          where isla_config()->'pois'->r->>'kind' = 'windmill'));
  elsif pc->'recipes' ? p_recipe and pc->'recipes'->p_recipe->>'station' = v_station then
    v_recipe := pc->'recipes'->p_recipe;
    v_base := (v_recipe->>'seconds')::float;
  else
    raise exception 'NOT_ALLOWED';
  end if;
  v_lvl := sc->'levels'->(d.level - 1);
  select s into v_slot from generate_series(0, (v_lvl->>'slots')::int - 1) s
    where not exists (
      select 1 from island_crafting_queue
      where island_id = v_island.id and coalesce(station_id, station_type) = p_uid and slot = s)
    order by s limit 1;
  if v_slot is null then raise exception 'NOT_ALLOWED'; end if;
  perform isla_pay(v_island.id, v_recipe->'input');
  v_seconds := v_base / (v_lvl->>'speed')::float / case when isla_together(v_island.id) then 2 else 1 end;
  insert into island_crafting_queue (island_id, station_type, station_id, recipe_key, slot, completes_at)
    values (v_island.id, v_station, p_uid, p_recipe, v_slot, now() + make_interval(secs => v_seconds));
  update islands set updated_at = now() where id = v_island.id;
  return isla_state(v_island.id);
end $$;

create or replace function public.claim_station_job(p_uid text, p_slot int) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_island islands := isla_lock_island();
  q island_crafting_queue;
  v_recipe jsonb;
  v_gain jsonb;
  v_qcount int := coalesce((v_island.production_storage->>'quarryCount')::int, 0);
  v_pool jsonb;
begin
  delete from island_crafting_queue
    where island_id = v_island.id and coalesce(station_id, station_type) = p_uid
      and slot = p_slot and completes_at <= now()
    returning * into q;
  if q.id is null then raise exception 'NOT_ALLOWED'; end if;
  v_recipe := coalesce(isla_config()->'recipes'->q.recipe_key, isla_production_config()->'recipes'->q.recipe_key);
  v_gain := v_recipe->'output';
  v_pool := v_recipe->'bonusPool';
  if v_pool is not null and jsonb_array_length(v_pool) > 0 then
    v_gain := isla_add(v_gain, v_pool->(v_qcount % jsonb_array_length(v_pool)), 1);
    v_qcount := v_qcount + 1;
  end if;
  update islands set
    resources = isla_add(resources, v_gain, 1),
    production_storage = jsonb_set(production_storage, '{quarryCount}', to_jsonb(v_qcount)),
    updated_at = now()
  where id = v_island.id;
  return isla_state(v_island.id);
end $$;

-- ---------------------------------------------------------------------------
-- Function privileges
-- ---------------------------------------------------------------------------
revoke execute on function public.isla_state(uuid) from public, anon, authenticated;
revoke execute on function public.isla_station_config() from public, anon;

revoke execute on function
  public.place_production_building(text, int, int, int),
  public.uproot_planted_node(int, int),
  public.upgrade_station_instance(text, int),
  public.queue_station_job(text, text),
  public.claim_station_job(text, int)
  from public, anon;

grant execute on function
  public.place_production_building(text, int, int, int),
  public.uproot_planted_node(int, int),
  public.upgrade_station_instance(text, int),
  public.queue_station_job(text, text),
  public.claim_station_job(text, int)
  to authenticated;
