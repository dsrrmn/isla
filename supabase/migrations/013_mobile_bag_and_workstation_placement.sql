-- Isla Step M patch: fix placement, collision, moving, pick-up, queueing, and claiming
-- for all 6 Prompt K workstations (dairy_press, preserves_barrel, brewing_bar, loom,
-- glassblower, foundry) plus all 17 workstation recipes and 18 expanded recipes.
-- Run AFTER 001_init.sql through 012_fix_tinker_and_clear_node.sql. Safe to run again.

-- 15 tells the game that this file has run
alter table public.islands alter column map_version set default 15;
update public.islands set map_version = 15 where map_version = 14;

-- Allow all 6 Step K workstations in island_crafting_queue
alter table public.island_crafting_queue drop constraint if exists island_crafting_queue_station_type_check;
alter table public.island_crafting_queue
  add constraint island_crafting_queue_station_type_check
  check (station_type in (
    'sawmill', 'kiln', 'quarry', 'composter', 'hatchery', 'seed_mill', 'bakery',
    'dairy_press', 'preserves_barrel', 'brewing_bar', 'loom', 'glassblower', 'foundry', 'smokehouse'
  ));

-- Include Prompt K workstations & extra stations in footprint collision check
create or replace function public.isla_on_production(
  p_island uuid, p_x int, p_y int, p_moving uuid default null) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from island_decor d,
      lateral (
        select coalesce(
          isla_production_config()->'buildings'->d.item_key,
          isla_workstation_config()->'workstations'->d.item_key,
          case when isla_station_config()->'extraStations' ? d.item_key
            then '{"w":1,"h":1}'::jsonb else null end
        ) as b
      ) def
    where d.island_id = p_island
      and d.category = 'production'
      and d.id is distinct from p_moving
      and def.b is not null
      and p_x >= d.grid_x and p_x < d.grid_x + (def.b->>'w')::int
      and p_y >= d.grid_y and p_y < d.grid_y + (def.b->>'h')::int)
$$;

-- Fix place_production_building to allow extraStations, production buildings, AND Prompt K workstations
create or replace function public.place_production_building(
  p_item text, p_x int, p_y int, p_rot int default 0)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_island islands := isla_lock_island();
  v_extra jsonb := isla_station_config()->'extraStations'->p_item;
  v_def jsonb := coalesce(
    isla_production_config()->'buildings'->p_item,
    isla_workstation_config()->'workstations'->p_item
  );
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

-- Fix move_or_remove_production_building to support extraStations & Prompt K workstations
create or replace function public.move_or_remove_production_building(
  p_from_x int, p_from_y int, p_to_x int default null, p_to_y int default null, p_rot int default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_island islands := isla_lock_island();
  d island_decor;
  v_extra jsonb;
  v_def jsonb;
  v_w int;
  v_h int;
  v_cost jsonb;
begin
  select * into d from island_decor
    where island_id = v_island.id and category = 'production' and grid_x = p_from_x and grid_y = p_from_y;
  if d.id is null then raise exception 'NOT_ALLOWED'; end if;
  v_extra := isla_station_config()->'extraStations'->d.item_key;
  v_def := coalesce(
    isla_production_config()->'buildings'->d.item_key,
    isla_workstation_config()->'workstations'->d.item_key
  );
  if v_extra is not null then
    v_w := 1; v_h := 1; v_cost := v_extra->'cost';
  elsif v_def is not null then
    v_w := (v_def->>'w')::int; v_h := (v_def->>'h')::int; v_cost := v_def->'cost';
  else
    raise exception 'NOT_ALLOWED';
  end if;
  if p_to_x is null and p_to_y is null then
    delete from island_decor where id = d.id;
    update islands set resources = isla_add(resources, v_cost, 1), updated_at = now()
      where id = v_island.id;
  else
    if not isla_can_place_footprint(v_island.id, p_to_x, p_to_y, v_w, v_h, d.id) then
      raise exception 'NOT_ALLOWED';
    end if;
    update island_decor set grid_x = p_to_x, grid_y = p_to_y, rot = coalesce(p_rot, rot) where id = d.id;
    update islands set updated_at = now() where id = v_island.id;
  end if;
  return isla_state(v_island.id);
end $$;

-- Update queue_station_job to accept Step K workstation recipes & Step L expanded recipes + minLevel
create or replace function public.queue_station_job(p_uid text, p_recipe text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_island islands := isla_lock_island();
  d island_decor;
  sc jsonb := isla_station_config();
  pc jsonb := isla_production_config();
  wc jsonb := isla_workstation_config();
  ec jsonb := isla_expanded_recipes_config();
  cc jsonb := isla_cooking_config();
  v_station text;
  v_recipe jsonb;
  v_lvl jsonb;
  v_slot int;
  v_base double precision;
  v_seconds double precision;
  v_crab double precision := 1;
  v_tinker double precision := 1;
  v_crab_tier int := 0;
  v_tinker_lvl int := coalesce((v_island.extra_helpers->>'tinker_raccoon')::int, 0);
  v_chest_x int;
  v_chest_y int;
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
  elsif wc->'recipes' ? p_recipe and wc->'recipes'->p_recipe->>'station' = v_station then
    v_recipe := wc->'recipes'->p_recipe;
    v_base := (v_recipe->>'seconds')::float;
  elsif ec->'recipes' ? p_recipe and ec->'recipes'->p_recipe->>'station' = v_station then
    v_recipe := ec->'recipes'->p_recipe;
    v_base := (v_recipe->>'seconds')::float;
  else
    raise exception 'NOT_ALLOWED';
  end if;
  if (v_recipe->>'minLevel') is not null and d.level < (v_recipe->>'minLevel')::int then
    raise exception 'NOT_ALLOWED';
  end if;
  v_lvl := sc->'levels'->(d.level - 1);
  select s into v_slot from generate_series(0, (v_lvl->>'slots')::int - 1) s
    where not exists (
      select 1 from island_crafting_queue
      where island_id = v_island.id and coalesce(station_id, station_type) = p_uid and slot = s)
    order by s limit 1;
  if v_slot is null then raise exception 'NOT_ALLOWED'; end if;
  if v_station in ('quarry', 'kiln') and coalesce((v_island.helper_perks->>'crabBoost')::boolean, true) then
    select coalesce(tier, 0) into v_crab_tier from island_helpers
      where island_id = v_island.id and helper_type = 'crab';
    if coalesce(v_crab_tier, 0) > 0 then
      select grid_x, grid_y into v_chest_x, v_chest_y from island_decor
        where island_id = v_island.id and category = 'station' and item_key = 'harvest_chest' limit 1;
      if v_chest_x is not null and greatest(abs(d.grid_x - v_chest_x), abs(d.grid_y - v_chest_y)) <= (cc->>'crabBoostRange')::int then
        v_crab := (cc->>'crabBoostMult')::float;
      end if;
    end if;
  end if;
  if v_tinker_lvl > 0 and coalesce((v_island.helper_perks->>'tinkerAuto')::boolean, true) then
    v_tinker := 1 + (wc->'tinker'->'speedBonus'->>(least(v_tinker_lvl, 5) - 1))::float;
  end if;
  perform isla_pay(v_island.id, v_recipe->'input');
  v_seconds := v_base / (v_lvl->>'speed')::float / v_crab / v_tinker / case when isla_together(v_island.id) then 2 else 1 end;
  insert into island_crafting_queue (island_id, station_type, station_id, recipe_key, slot, completes_at)
    values (v_island.id, v_station, p_uid, p_recipe, v_slot, now() + make_interval(secs => v_seconds));
  update islands set updated_at = now() where id = v_island.id;
  return isla_state(v_island.id);
end $$;

-- Update claim_station_job to resolve Step K workstation & Step L expanded recipes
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
  v_recipe := coalesce(
    isla_config()->'recipes'->q.recipe_key,
    isla_production_config()->'recipes'->q.recipe_key,
    isla_workstation_config()->'recipes'->q.recipe_key,
    isla_expanded_recipes_config()->'recipes'->q.recipe_key
  );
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

revoke execute on function public.isla_on_production(uuid, int, int, uuid) from public, anon, authenticated;
revoke execute on function
  public.place_production_building(text, int, int, int),
  public.move_or_remove_production_building(int, int, int, int, int),
  public.queue_station_job(text, text),
  public.claim_station_job(text, int)
  from public, anon;

grant execute on function
  public.place_production_building(text, int, int, int),
  public.move_or_remove_production_building(int, int, int, int, int),
  public.queue_station_job(text, text),
  public.claim_station_job(text, int)
  to authenticated;
