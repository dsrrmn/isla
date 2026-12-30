-- Isla Step F: production buildings, workstation queues, animal shelters, bakery meals,
-- buffs, Shell Coins, animal naming, and protected decor flag.
-- Run AFTER 001_init.sql, 002_world_and_cabin.sql, 003_resources.sql and 004_farming.sql.
-- Safe to run again. It extends functions those files define, so re-run whenever they re-run.
-- Strictly zero mangoes and zero emojis anywhere.

-- Mirrors src/game/config/production.ts; `npm test` compares them.
create or replace function public.isla_production_config() returns jsonb
language sql immutable set search_path = public as $fn$
select $production$
{
  "buildings": {
    "deep_quarry": {"group":"landmark","stationType":"quarry","w":2,"h":2,"cost":{"planks":20,"wood":15}},
    "composter": {"group":"station","stationType":"composter","w":1,"h":1,"cost":{"wood":10,"planks":4}},
    "fish_hatchery": {"group":"station","stationType":"hatchery","w":2,"h":1,"cost":{"planks":12,"cutStone":8}},
    "animal_barn": {"group":"landmark","stationType":"barn","w":2,"h":2,"cost":{"planks":25,"cutStone":15,"wood":20},"shelterRange":6},
    "chicken_coop": {"group":"landmark","stationType":"coop","w":2,"h":2,"cost":{"planks":18,"wood":10,"cutStone":8},"shelterRange":6},
    "seed_mill": {"group":"station","stationType":"seed_mill","w":2,"h":2,"cost":{"planks":16,"cutStone":12}},
    "bakery": {"group":"station","stationType":"bakery","w":2,"h":1,"cost":{"cutStone":14,"planks":10,"wood":8}}
  },
  "recipes": {
    "quarry_excavate": {"station":"quarry","input":{"wood":4},"output":{"stone":14},"seconds":25,"bonusPool":[{"clay":3},{"ironOre":3}]},
    "compost_seeds": {"station":"composter","input":{"wheatSeeds":3},"output":{"compost":1},"seconds":15},
    "compost_wheat": {"station":"composter","input":{"wheat":2},"output":{"compost":1},"seconds":15},
    "compost_carrot": {"station":"composter","input":{"carrot":2},"output":{"compost":2},"seconds":20},
    "compost_potato": {"station":"composter","input":{"potato":2},"output":{"compost":2},"seconds":20},
    "fry_wheat": {"station":"hatchery","input":{"wheat":2},"output":{"fishFry":2},"seconds":20},
    "fry_seeds": {"station":"hatchery","input":{"wheatSeeds":3},"output":{"fishFry":1},"seconds":15},
    "mill_wheat": {"station":"seed_mill","input":{"wheat":1},"output":{"wheatSeeds":3},"seconds":15},
    "mill_pumpkin": {"station":"seed_mill","input":{"pumpkin":1},"output":{"pumpkinSeeds":5},"seconds":20},
    "mill_melon": {"station":"seed_mill","input":{"melonSlice":1},"output":{"melonSeeds":2},"seconds":15},
    "bake_bread": {"station":"bakery","input":{"wheat":3},"output":{"countryBread":1},"seconds":20},
    "bake_scone": {"station":"bakery","input":{"wheat":2,"milk":1,"egg":1},"output":{"goldenScone":1},"seconds":25},
    "bake_hash": {"station":"bakery","input":{"potato":2,"egg":1,"truffle":1},"output":{"islandHash":1},"seconds":30},
    "bake_tart": {"station":"bakery","input":{"wheat":2,"berries":2,"coconuts":2},"output":{"berryTart":1},"seconds":30},
    "bake_flatbread": {"station":"bakery","input":{"wheat":2,"milk":1,"truffle":2},"output":{"truffleFlatbread":1},"seconds":35}
  },
  "slots": 2,
  "meals": {
    "countryBread": {"resource":"countryBread","buffs":["growth"],"coins":25},
    "goldenScone": {"resource":"goldenScone","buffs":["swing"],"coins":50},
    "islandHash": {"resource":"islandHash","buffs":["crit"],"coins":75},
    "berryTart": {"resource":"berryTart","buffs":["drops"],"coins":90},
    "truffleFlatbread": {"resource":"truffleFlatbread","buffs":["swing","crit"],"coins":110}
  },
  "buffMs": 900000,
  "buffGrowthMult": 1.35,
  "shelterFeed": {
    "barn": {"kinds":["cow","pig"],"feeds":["wheat","carrot","potato"],"range":6},
    "coop": {"kinds":["chicken"],"feeds":["wheatSeeds","pumpkinSeeds","melonSeeds"],"range":6}
  },
  "animalNameMax": 18,
  "nodeBonusDrop": {
    "palm": {"coconuts":1},
    "berry_bush": {"berries":1},
    "clay_bank": {"clay":1},
    "iron_cave": {"ironOre":1}
  }
}
$production$::jsonb
$fn$;

-- ---------------------------------------------------------------------------
-- Schema updates (idempotent)
-- ---------------------------------------------------------------------------
alter table public.island_decor add column if not exists protected boolean not null default false;
update public.island_decor set protected = true
  where item_key in ('sawmill', 'kiln', 'workbench', 'signboard', 'harvest_chest');

alter table public.island_decor drop constraint if exists island_decor_category_check;
alter table public.island_decor
  add constraint island_decor_category_check check (category in ('station', 'decor', 'production'));

alter table public.island_crafting_queue drop constraint if exists island_crafting_queue_station_type_check;
alter table public.island_crafting_queue
  add constraint island_crafting_queue_station_type_check
  check (station_type in (
    'sawmill', 'kiln', 'quarry', 'composter', 'hatchery', 'seed_mill', 'bakery',
    'dairy_press', 'preserves_barrel', 'brewing_bar', 'loom', 'glassblower', 'foundry', 'smokehouse'
  ));

alter table public.islands
  add column if not exists production_storage jsonb not null default '{"barnTrough": {}, "coopFeeder": {}, "quarryCount": 0}',
  add column if not exists buffs jsonb not null default '{}';

-- 7 tells the game that this file has run
alter table public.islands alter column map_version set default 7;
update public.islands set map_version = 7 where map_version = 6;

-- ---------------------------------------------------------------------------
-- Internal helpers
-- ---------------------------------------------------------------------------
create or replace function public.isla_on_production(
  p_island uuid, p_x int, p_y int, p_moving uuid default null) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from island_decor d,
      lateral (select isla_production_config()->'buildings'->d.item_key as b) def
    where d.island_id = p_island
      and d.category = 'production'
      and d.id is distinct from p_moving
      and def.b is not null
      and p_x >= d.grid_x and p_x < d.grid_x + (def.b->>'w')::int
      and p_y >= d.grid_y and p_y < d.grid_y + (def.b->>'h')::int)
$$;

-- 004's rule; multi-tile production buildings block their whole footprint too
create or replace function public.isla_can_place(p_island uuid, p_x int, p_y int, p_moving uuid default null)
returns boolean language plpgsql stable security definer set search_path = public as $$
declare
  c jsonb := isla_config();
  v_plots jsonb;
  v_farmland jsonb;
  v_site jsonb := c->'lighthouseSite';
begin
  if p_x is null or p_y is null or p_x < 0 or p_y < 0 or p_x > 63 or p_y > 63 then
    return false;
  end if;
  select unlocked_plots, farmland into v_plots, v_farmland from islands where id = p_island;
  return v_plots ? ((p_x / 4)::text || ',' || (p_y / 4)::text)
    and not v_farmland ? (p_x || ',' || p_y)
    and substr(c->'terrain'->>p_y, p_x + 1, 1) in ('s', 'g', 'h', 'v')
    and isla_node_kind(p_island, p_x, p_y) is null
    and not isla_on_poi(p_x, p_y)
    and not isla_on_cabin(p_island, p_x, p_y)
    and not isla_on_production(p_island, p_x, p_y, p_moving)
    and not (
      p_x >= (v_site->>'x')::int and p_x < (v_site->>'x')::int + (v_site->>'size')::int
      and p_y >= (v_site->>'y')::int and p_y < (v_site->>'y')::int + (v_site->>'size')::int)
    and not exists (
      select 1 from island_decor
      where island_id = p_island and grid_x = p_x and grid_y = p_y
        and id is distinct from p_moving);
end $$;

create or replace function public.isla_can_place_footprint(
  p_island uuid, p_x int, p_y int, p_w int, p_h int, p_moving uuid default null)
returns boolean language plpgsql stable security definer set search_path = public as $$
begin
  if p_x is null or p_y is null or p_w < 1 or p_h < 1 then return false; end if;
  for dy in 0 .. p_h - 1 loop
    for dx in 0 .. p_w - 1 loop
      if not isla_can_place(p_island, p_x + dx, p_y + dy, p_moving) then
        return false;
      end if;
    end loop;
  end loop;
  return true;
end $$;

create or replace function public.isla_has_grass(p_island uuid, p_x int, p_y int) returns boolean
language plpgsql stable security definer set search_path = public as $$
declare
  v islands;
  v_key text := p_x || ',' || p_y;
  v_site jsonb := isla_config()->'lighthouseSite';
begin
  select * into v from islands where id = p_island;
  return isla_plot_open(p_island, p_x, p_y)
    and isla_grass_tile(p_x, p_y)
    and not v.depleted ? v_key
    and not v.farmland ? v_key
    and not v.planted ? v_key
    and not isla_on_cabin(p_island, p_x, p_y)
    and not isla_on_production(p_island, p_x, p_y)
    and not (
      p_x >= (v_site->>'x')::int and p_x < (v_site->>'x')::int + (v_site->>'size')::int
      and p_y >= (v_site->>'y')::int and p_y < (v_site->>'y')::int + (v_site->>'size')::int)
    and not exists (select 1 from island_decor where island_id = p_island and grid_x = p_x and grid_y = p_y);
end $$;

-- 004's crop growth, plus the Bakery Country Bread growth buff
create or replace function public.isla_crop_progress(p_island uuid, p_key text, p_now bigint)
returns numeric language plpgsql stable security definer set search_path = public as $$
declare
  c jsonb := isla_farming_config();
  p jsonb := isla_production_config();
  v islands;
  v_crop jsonb;
  v_since bigint;
  v_elapsed numeric;
  v_wet numeric;
  v_mult numeric := 1;
  v_x int := split_part(p_key, ',', 1)::int;
  v_y int := split_part(p_key, ',', 2)::int;
begin
  select * into v from islands where id = p_island;
  v_crop := v.crops->p_key;
  v_since := (v_crop->>'since')::bigint;
  v_elapsed := greatest(0, p_now - v_since);
  v_wet := case when isla_near_water(p_island, v_x, v_y) then v_elapsed
    else least(v_elapsed, greatest(0, coalesce((v.farmland->>p_key)::bigint, 0) - v_since)) end;
  if coalesce((v.buffs->>'growth')::bigint, 0) > p_now then
    v_mult := (p->>'buffGrowthMult')::numeric;
  end if;
  return least(
    (c->'crops'->(v_crop->>'kind')->>'seconds')::numeric,
    (v_crop->>'grown')::numeric + ((v_wet + (v_elapsed - v_wet) * (c->>'drySpeed')::numeric) / 1000) * v_mult);
end $$;

-- 004's state, plus production_storage, buffs, station_type on queue, and protected on decor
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
        'station_type', q.station_type, 'recipe_key', q.recipe_key,
        'slot', q.slot, 'completes_at', isla_ms(q.completes_at)))
      from island_crafting_queue q where q.island_id = i.id), '[]'),
    'decor', coalesce((
      select jsonb_agg(jsonb_build_object(
        'item_key', d.item_key, 'category', d.category, 'grid_x', d.grid_x,
        'grid_y', d.grid_y, 'rot', d.rot, 'protected', d.protected)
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
-- Updated RPCs (protected check, bonus forage drops)
-- ---------------------------------------------------------------------------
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
  if d.id is null or d.category = 'production' then raise exception 'NOT_ALLOWED'; end if;
  v_item := isla_config()->'items'->d.item_key;
  if p_to_x is null and p_to_y is null then
    if d.protected or coalesce((v_item->>'unique')::boolean, false) then raise exception 'NOT_ALLOWED'; end if;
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

create or replace function public.move_or_rotate_decor(
  p_from_x int, p_from_y int, p_to_x int, p_to_y int, p_rot int default null)
returns jsonb language sql security definer set search_path = public as $$
  select move_or_remove_decor(p_from_x, p_from_y, p_to_x, p_to_y, p_rot)
$$;

-- Allows gathering clay, ironOre, berries, coconuts alongside wood, stone, fish
create or replace function public.claim_gather_batch(p_batch jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_island islands := isla_lock_island();
  v_stats jsonb;
  v_best double precision;
  v_rate double precision;
  v_burst double precision;
  v_tokens double precision;
  v_multiplier int;
  v_key text;
  v_amount int;
  v_gain jsonb := '{}';
begin
  select stats into v_stats from player_profiles where id = auth.uid();
  select max((isla_config()->'toolStats'->(value::int - 1)->>'damage')::float
           * (isla_config()->'toolStats'->(value::int - 1)->>'yield')::float)
    into v_best from jsonb_each_text(v_island.tools);

  -- best drop per 0.6s swing, plus bonus for crits and Bakery buffs
  v_rate := v_best / 0.6 * 2.0;
  v_burst := v_rate * 12 + 12;
  v_tokens := least(v_burst, coalesce(
    (v_stats->>'tokens')::float
      + greatest(0, extract(epoch from now())::float - (v_stats->>'tokens_at')::float) * v_rate,
    v_burst));
  v_multiplier := case when isla_together(v_island.id) then 2 else 1 end;

  foreach v_key in array array['wood', 'stone', 'fish', 'clay', 'ironOre', 'berries', 'coconuts'] loop
    v_amount := floor(least(greatest(coalesce((p_batch->>v_key)::numeric, 0), 0), floor(v_tokens)::numeric));
    continue when v_amount <= 0;
    v_tokens := v_tokens - v_amount;
    v_gain := v_gain || jsonb_build_object(v_key, v_amount * v_multiplier);
  end loop;

  update islands set resources = isla_add(resources, v_gain, 1), updated_at = now()
    where id = v_island.id;
  update player_profiles
    set stats = isla_add(stats, v_gain, 1)
      || jsonb_build_object('tokens', v_tokens, 'tokens_at', extract(epoch from now()))
    where id = auth.uid();
  return isla_state(v_island.id);
end $$;

-- 003's break_node plus bonus drops (coconuts on palms, ironOre on iron caves)
create or replace function public.break_node(p_x int, p_y int) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_island islands := isla_lock_island();
  c jsonb := isla_resource_config();
  p jsonb := isla_production_config();
  v_key text := p_x || ',' || p_y;
  v_plant jsonb;
  v_letter text;
  v_kind text;
  v_seed text;
  v_bonus jsonb;
  v_gain jsonb := '{}';
begin
  if p_x is null or p_y is null or p_x < 0 or p_y < 0 or p_x > 63 or p_y > 63
     or not v_island.unlocked_plots ? ((p_x / 4) || ',' || (p_y / 4)) then
    raise exception 'NOT_ALLOWED';
  end if;
  v_plant := v_island.planted->v_key;
  if v_plant is not null then
    v_kind := v_plant->>'kind';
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
  v_bonus := p->'nodeBonusDrop'->v_kind;
  if v_bonus is not null then
    v_gain := v_gain || v_bonus;
  end if;
  update islands set resources = isla_add(resources, v_gain, 1), updated_at = now()
    where id = v_island.id;
  return isla_state(v_island.id);
end $$;

-- ---------------------------------------------------------------------------
-- Production Building RPCs
-- ---------------------------------------------------------------------------
create or replace function public.place_production_building(
  p_item text, p_x int, p_y int, p_rot int default 0)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_island islands := isla_lock_island();
  v_def jsonb := isla_production_config()->'buildings'->p_item;
begin
  if v_def is null or not isla_can_place_footprint(
       v_island.id, p_x, p_y, (v_def->>'w')::int, (v_def->>'h')::int) then
    raise exception 'NOT_ALLOWED';
  end if;
  perform isla_pay(v_island.id, v_def->'cost');
  insert into island_decor (island_id, item_key, category, grid_x, grid_y, rot, protected)
    values (v_island.id, p_item, 'production', p_x, p_y, coalesce(p_rot, 0), false);
  update islands set updated_at = now() where id = v_island.id;
  return isla_state(v_island.id);
end $$;

create or replace function public.move_or_remove_production_building(
  p_from_x int, p_from_y int, p_to_x int default null, p_to_y int default null, p_rot int default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_island islands := isla_lock_island();
  d island_decor;
  v_def jsonb;
begin
  select * into d from island_decor
    where island_id = v_island.id and category = 'production' and grid_x = p_from_x and grid_y = p_from_y;
  if d.id is null then raise exception 'NOT_ALLOWED'; end if;
  v_def := isla_production_config()->'buildings'->d.item_key;
  if p_to_x is null and p_to_y is null then
    delete from island_decor where id = d.id;
    update islands set resources = isla_add(resources, v_def->'cost', 1), updated_at = now()
      where id = v_island.id;
  else
    if not isla_can_place_footprint(
         v_island.id, p_to_x, p_to_y, (v_def->>'w')::int, (v_def->>'h')::int, d.id) then
      raise exception 'NOT_ALLOWED';
    end if;
    update island_decor set grid_x = p_to_x, grid_y = p_to_y, rot = coalesce(p_rot, rot) where id = d.id;
    update islands set updated_at = now() where id = v_island.id;
  end if;
  return isla_state(v_island.id);
end $$;

create or replace function public.queue_production_craft(p_recipe text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_island islands := isla_lock_island();
  p jsonb := isla_production_config();
  v_recipe jsonb := p->'recipes'->p_recipe;
  v_station text := v_recipe->>'station';
  v_slot int;
  v_seconds double precision;
begin
  if v_recipe is null then raise exception 'NOT_ALLOWED'; end if;
  if not exists (
    select 1 from island_decor d
    where d.island_id = v_island.id and d.category = 'production'
      and p->'buildings'->d.item_key->>'stationType' = v_station) then
    raise exception 'NOT_ALLOWED';
  end if;
  select s into v_slot from generate_series(0, (p->>'slots')::int - 1) s
    where not exists (
      select 1 from island_crafting_queue
      where island_id = v_island.id and station_type = v_station and slot = s)
    order by s limit 1;
  if v_slot is null then raise exception 'NOT_ALLOWED'; end if;
  perform isla_pay(v_island.id, v_recipe->'input');
  v_seconds := (v_recipe->>'seconds')::float
    / case when isla_together(v_island.id) then 2 else 1 end;
  insert into island_crafting_queue (island_id, station_type, recipe_key, slot, completes_at)
    values (v_island.id, v_station, p_recipe, v_slot, now() + make_interval(secs => v_seconds));
  update islands set updated_at = now() where id = v_island.id;
  return isla_state(v_island.id);
end $$;

create or replace function public.claim_production_craft(p_recipe text, p_slot int) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_island islands := isla_lock_island();
  v_recipe jsonb := isla_production_config()->'recipes'->p_recipe;
  v_id uuid;
  v_gain jsonb;
  v_qcount int := coalesce((v_island.production_storage->>'quarryCount')::int, 0);
  v_pool jsonb;
  v_bonus jsonb;
begin
  if v_recipe is null then raise exception 'NOT_ALLOWED'; end if;
  delete from island_crafting_queue
    where island_id = v_island.id and recipe_key = p_recipe and slot = p_slot and completes_at <= now()
    returning id into v_id;
  if v_id is null then raise exception 'NOT_ALLOWED'; end if;
  v_gain := v_recipe->'output';
  v_pool := v_recipe->'bonusPool';
  if v_pool is not null and jsonb_array_length(v_pool) > 0 then
    v_bonus := v_pool->(v_qcount % jsonb_array_length(v_pool));
    v_gain := isla_add(v_gain, v_bonus, 1);
    v_qcount := v_qcount + 1;
  end if;
  update islands set
    resources = isla_add(resources, v_gain, 1),
    production_storage = jsonb_set(production_storage, '{quarryCount}', to_jsonb(v_qcount)),
    updated_at = now()
  where id = v_island.id;
  return isla_state(v_island.id);
end $$;

create or replace function public.eat_or_sell_meal(p_meal text, p_op text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_island islands := isla_lock_island();
  p jsonb := isla_production_config();
  v_meal jsonb := p->'meals'->p_meal;
  v_now bigint := isla_ms(now());
  v_buffs jsonb := v_island.buffs;
  v_buff text;
begin
  if v_meal is null or p_op not in ('eat', 'sell') then raise exception 'NOT_ALLOWED'; end if;
  perform isla_pay(v_island.id, jsonb_build_object(v_meal->>'resource', 1));
  if p_op = 'sell' then
    update islands set
      resources = isla_add(resources, jsonb_build_object('shellCoins', (v_meal->>'coins')::int), 1),
      updated_at = now()
    where id = v_island.id;
  else
    for v_buff in select jsonb_array_elements_text(v_meal->'buffs') loop
      v_buffs := jsonb_set(
        v_buffs, array[v_buff],
        to_jsonb(greatest(coalesce((v_buffs->>v_buff)::bigint, 0), v_now) + (p->>'buffMs')::bigint));
    end loop;
    update islands set buffs = v_buffs, updated_at = now() where id = v_island.id;
  end if;
  return isla_state(v_island.id);
end $$;

create or replace function public.deposit_trough_feed(p_building text, p_item text, p_amount int)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_island islands := isla_lock_island();
  v_cfg jsonb := isla_production_config()->'shelterFeed'->p_building;
  v_bucket_key text := case when p_building = 'barn' then 'barnTrough' else 'coopFeeder' end;
  v_bucket jsonb;
begin
  if v_cfg is null or p_amount is null or p_amount < 1 or not v_cfg->'feeds' ? p_item then
    raise exception 'NOT_ALLOWED';
  end if;
  perform isla_pay(v_island.id, jsonb_build_object(p_item, p_amount));
  v_bucket := coalesce(v_island.production_storage->v_bucket_key, '{}'::jsonb);
  v_bucket := jsonb_set(v_bucket, array[p_item], to_jsonb(coalesce((v_bucket->>p_item)::int, 0) + p_amount));
  update islands set
    production_storage = jsonb_set(production_storage, array[v_bucket_key], v_bucket),
    updated_at = now()
  where id = v_island.id;
  return isla_state(v_island.id);
end $$;

create or replace function public.feed_nearby_animals(p_building text, p_x int, p_y int)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_island islands := isla_lock_island();
  c jsonb := isla_farming_config();
  v_cfg jsonb := isla_production_config()->'shelterFeed'->p_building;
  v_bucket_key text := case when p_building = 'barn' then 'barnTrough' else 'coopFeeder' end;
  v_bucket jsonb;
  v_all jsonb := isla_animals(v_island.id);
  v_animals jsonb := v_island.animals;
  v_now bigint := isla_ms(now());
  v_range int;
  v_fed boolean := false;
  v_id text;
  a jsonb;
  v_food text;
begin
  if v_cfg is null or not exists (
    select 1 from island_decor d
    where d.island_id = v_island.id and d.category = 'production'
      and d.grid_x = p_x and d.grid_y = p_y
      and isla_production_config()->'buildings'->d.item_key->>'stationType' = p_building) then
    raise exception 'NOT_ALLOWED';
  end if;
  v_range := (v_cfg->>'range')::int;
  v_bucket := coalesce(v_island.production_storage->v_bucket_key, '{}'::jsonb);
  for v_id in select k from jsonb_object_keys(v_all) k order by k collate "C" loop
    a := v_all->v_id;
    continue when not v_cfg->'kinds' ? (a->>'kind')
      or greatest(abs((a->>'x')::int - p_x), abs((a->>'y')::int - p_y)) > v_range
      or isla_is_baby(a, v_now) or (a->>'love')::bigint > v_now;
    v_food := null;
    select f into v_food from jsonb_array_elements_text(c->'animals'->(a->>'kind')->'foods') f
      where coalesce((v_bucket->>f)::int, 0) > 0 limit 1;
    continue when v_food is null;
    if (v_bucket->>v_food)::int - 1 <= 0 then
      v_bucket := v_bucket - v_food;
    else
      v_bucket := jsonb_set(v_bucket, array[v_food], to_jsonb((v_bucket->>v_food)::int - 1));
    end if;
    v_animals := v_animals || jsonb_build_object(v_id, a || jsonb_build_object(
      'held', isla_produce(a, v_now), 'since', v_now,
      'happy', v_now + (c->>'happyMs')::bigint, 'love', v_now + (c->>'loveMs')::bigint));
    v_fed := true;
  end loop;
  if not v_fed then raise exception 'NOT_ALLOWED'; end if;
  update islands set
    animals = v_animals,
    production_storage = jsonb_set(production_storage, array[v_bucket_key], v_bucket),
    updated_at = now()
  where id = v_island.id;
  perform isla_breed(v_island.id);
  return isla_state(v_island.id);
end $$;

create or replace function public.collect_shelter_drops(p_building text, p_x int, p_y int)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_island islands := isla_lock_island();
  c jsonb := isla_farming_config();
  v_cfg jsonb := isla_production_config()->'shelterFeed'->p_building;
  v_all jsonb := isla_animals(v_island.id);
  v_animals jsonb := v_island.animals;
  v_gain jsonb := '{}';
  v_now bigint := isla_ms(now());
  v_range int;
  v_any boolean := false;
  v_id text;
  a jsonb;
  v_count int;
begin
  if v_cfg is null or not exists (
    select 1 from island_decor d
    where d.island_id = v_island.id and d.category = 'production'
      and d.grid_x = p_x and d.grid_y = p_y
      and isla_production_config()->'buildings'->d.item_key->>'stationType' = p_building) then
    raise exception 'NOT_ALLOWED';
  end if;
  v_range := (v_cfg->>'range')::int;
  for v_id in select k from jsonb_object_keys(v_all) k order by k collate "C" loop
    a := v_all->v_id;
    continue when not v_cfg->'kinds' ? (a->>'kind')
      or greatest(abs((a->>'x')::int - p_x), abs((a->>'y')::int - p_y)) > v_range;
    v_count := isla_produce(a, v_now + 2000);
    continue when v_count < 1;
    v_gain := isla_add(v_gain, c->'animals'->(a->>'kind')->'drop', v_count);
    v_animals := v_animals || jsonb_build_object(v_id, a || jsonb_build_object('held', 0, 'since', v_now));
    v_any := true;
  end loop;
  if not v_any then raise exception 'NOT_ALLOWED'; end if;
  update islands set
    resources = isla_add(resources, v_gain, 1),
    animals = v_animals,
    updated_at = now()
  where id = v_island.id;
  return isla_state(v_island.id);
end $$;

create or replace function public.rename_animal(p_id text, p_name text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_island islands := isla_lock_island();
  a jsonb := isla_animals(v_island.id)->p_id;
  v_clean text := left(btrim(regexp_replace(isla_clean_text(p_name), '\s+', ' ', 'g')),
                       (isla_production_config()->>'animalNameMax')::int);
begin
  if a is null then raise exception 'NOT_ALLOWED'; end if;
  if v_clean = '' then
    a := a - 'name';
  else
    a := a || jsonb_build_object('name', v_clean);
  end if;
  update islands set animals = animals || jsonb_build_object(p_id, a), updated_at = now()
    where id = v_island.id;
  return isla_state(v_island.id);
end $$;

-- ---------------------------------------------------------------------------
-- Function privileges
-- ---------------------------------------------------------------------------
revoke execute on function
  public.isla_on_production(uuid, int, int, uuid),
  public.isla_can_place_footprint(uuid, int, int, int, int, uuid),
  public.isla_can_place(uuid, int, int, uuid),
  public.isla_has_grass(uuid, int, int),
  public.isla_crop_progress(uuid, text, bigint),
  public.isla_state(uuid)
  from public, anon, authenticated;
revoke execute on function public.isla_production_config() from public, anon;

revoke execute on function
  public.move_or_remove_decor(int, int, int, int, int),
  public.move_or_rotate_decor(int, int, int, int, int),
  public.claim_gather_batch(jsonb),
  public.break_node(int, int),
  public.place_production_building(text, int, int, int),
  public.move_or_remove_production_building(int, int, int, int, int),
  public.queue_production_craft(text),
  public.claim_production_craft(text, int),
  public.eat_or_sell_meal(text, text),
  public.deposit_trough_feed(text, text, int),
  public.feed_nearby_animals(text, int, int),
  public.collect_shelter_drops(text, int, int),
  public.rename_animal(text, text)
  from public, anon;

grant execute on function
  public.move_or_remove_decor(int, int, int, int, int),
  public.move_or_rotate_decor(int, int, int, int, int),
  public.claim_gather_batch(jsonb),
  public.break_node(int, int),
  public.place_production_building(text, int, int, int),
  public.move_or_remove_production_building(int, int, int, int, int),
  public.queue_production_craft(text),
  public.claim_production_craft(text, int),
  public.eat_or_sell_meal(text, text),
  public.deposit_trough_feed(text, text, int),
  public.feed_nearby_animals(text, int, int),
  public.collect_shelter_drops(text, int, int),
  public.rename_animal(text, text)
  to authenticated;
