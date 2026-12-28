-- Isla Step I: Ranch Capybara & Fisher Cat helpers, helper perk toggles,
-- 14-dish Recipe Book with mastery & Star-Quality dishes, Pantry, Shared Plate
-- (daily Heart Gem bonus), and serving dishes on Cabin tables.
-- Run AFTER 001_init.sql through 007_stations_and_pathfinding.sql. Safe to run again.
-- Strictly zero mangoes, zero ampalaya, zero string beans, and zero emojis anywhere.

-- Mirrors src/game/config/extraHelpers.ts and src/game/config/cooking.ts; `npm test` compares them.
create or replace function public.isla_cooking_config() returns jsonb
language sql immutable set search_path = public as $fn$
select $cooking$
{
  "maxLevel": 5,
  "crabBoostRange": 4,
  "crabBoostMult": 1.15,
  "extraHelpers": {
    "capybara": {
      "rates": [12, 17, 24, 32, 42],
      "hire": {"wood": 40, "planks": 10},
      "upgradePerLevel": {"planks": 6, "cutStone": 4}
    },
    "fisher_cat": {
      "rates": [20, 28, 38, 52, 68],
      "hire": {"wood": 35, "planks": 12},
      "upgradePerLevel": {"planks": 5, "cutStone": 5}
    }
  },
  "maxActiveFoodBuffs": 2,
  "starDurationMult": 1.35,
  "starCoinMult": 1.5,
  "sharedDurationMult": 1.5,
  "sharedNoteMax": 60,
  "dishes": {
    "tide_skewers": {"category":"Skewers & Mains","cost":{"saltedFish":1,"charcoal":1},"minutes":15,"effects":[{"kind":"swingSpeed","bonus":0.2}],"coins":45},
    "garlic_fish": {"category":"Skewers & Mains","cost":{"fishLagoonCarp":1,"butter":1,"charcoal":1},"minutes":20,"effects":[{"kind":"swingSpeed","bonus":0.3},{"kind":"critWindow","bonus":0.15}],"coins":85},
    "truffle_pasta": {"category":"Skewers & Mains","cost":{"flour":2,"butter":1,"truffle":1,"egg":1},"minutes":15,"effects":[{"kind":"manualYield","bonus":1}],"coins":120},
    "egg_omelette": {"category":"Skewers & Mains","cost":{"egg":2,"agedCheese":1,"pickledCarrots":1},"minutes":15,"effects":[{"kind":"moveSpeed","bonus":0.25}],"coins":65},
    "potato_stew": {"category":"Soups & Stews","cost":{"potato":2,"pickledCarrots":1,"butter":1},"minutes":20,"effects":[{"kind":"doubleDrop","bonus":0.25}],"coins":75},
    "pumpkin_pie": {"category":"Soups & Stews","cost":{"pumpkin":1,"flour":2,"butter":1,"egg":1},"minutes":25,"effects":[{"kind":"helperSpeed","bonus":0.35}],"coins":105},
    "berry_broth": {"category":"Soups & Stews","cost":{"berryJam":1,"pickledCarrots":1},"minutes":15,"effects":[{"kind":"growthSpeed","bonus":0.2}],"coins":50},
    "country_loaf": {"category":"Baked Goods","cost":{"flour":2,"butter":1,"egg":1},"minutes":15,"effects":[{"kind":"craftSpeed","bonus":0.15}],"coins":60},
    "berry_tart": {"category":"Baked Goods","cost":{"berryJam":1,"flour":2,"egg":1},"minutes":20,"effects":[{"kind":"critYield","bonus":0.2}],"coins":80},
    "coconut_pie": {"category":"Baked Goods","cost":{"coconutSyrup":1,"flour":2,"butter":1,"egg":1},"minutes":25,"effects":[{"kind":"cozyBonus","bonus":0.2}],"coins":130},
    "herb_flatbread": {"category":"Baked Goods","cost":{"flour":2,"potato":1,"truffle":1},"minutes":20,"effects":[{"kind":"swingSpeed","bonus":0.2},{"kind":"craftSpeed","bonus":0.15}],"coins":95},
    "melon_cooler": {"category":"Drinks & Sweets","cost":{"melonSlice":2,"berryJam":1},"minutes":20,"effects":[{"kind":"growthSpeed","bonus":0.25}],"coins":65},
    "coconut_coffee": {"category":"Drinks & Sweets","cost":{"coconutSyrup":1,"milk":1,"berryJam":1},"minutes":20,"effects":[{"kind":"helperSpeed","bonus":0.3},{"kind":"craftSpeed","bonus":0.3}],"coins":85},
    "halo_halo": {"category":"Drinks & Sweets","cost":{"berryJam":1,"coconutSyrup":1,"milk":1,"melonSlice":2},"minutes":25,"effects":[{"kind":"manualYield","bonus":0.3},{"kind":"critWindow","bonus":0.25}],"coins":150}
  }
}
$cooking$::jsonb
$fn$;

-- ---------------------------------------------------------------------------
-- Schema updates (idempotent)
-- ---------------------------------------------------------------------------
alter table public.islands
  add column if not exists extra_helpers jsonb not null default '{"capybara":0,"fisher_cat":0}'::jsonb,
  add column if not exists helper_perks jsonb not null default '{"timberReplant":true,"crabBoost":true,"capybaraTend":true,"fisherCast":true}'::jsonb,
  add column if not exists cooking_mastery jsonb not null default '{}'::jsonb,
  add column if not exists pantry jsonb not null default '{}'::jsonb,
  add column if not exists shared_plate jsonb,
  add column if not exists food_buffs jsonb not null default '[]'::jsonb,
  add column if not exists table_dishes jsonb not null default '{}'::jsonb,
  add column if not exists last_shared_meal_day bigint not null default 0;

-- 10 tells the game that this file has run
alter table public.islands alter column map_version set default 10;
update public.islands set map_version = 10 where map_version = 9;

-- ---------------------------------------------------------------------------
-- Helpers for food buffs & pantry (internal)
-- ---------------------------------------------------------------------------
create or replace function public.isla_push_food_buff(
  p_existing jsonb, p_dish_id text, p_star boolean, p_shared boolean)
returns jsonb language sql stable set search_path = public as $$
  with cfg as (
    select isla_cooking_config() as c
  ),
  def as (
    select (c->'dishes'->p_dish_id) as d, c from cfg
  ),
  dur as (
    select (isla_ms(now()) +
      ((d->>'minutes')::float * 60000
        * case when p_star then (c->>'starDurationMult')::float else 1 end
        * case when p_shared then (c->>'sharedDurationMult')::float else 1 end)::bigint) as ends_at,
      (c->>'maxActiveFoodBuffs')::int as max_buffs
    from def
  ),
  kept as (
    select b
    from jsonb_array_elements(coalesce(p_existing, '[]'::jsonb)) with ordinality as t(b, ord)
    where (b->>'endsAt')::bigint > isla_ms(now())
      and b->>'dishId' <> p_dish_id
    order by ord
  ),
  combined as (
    select array_agg(b) as arr from (
      select b from kept
      union all
      select jsonb_build_object('dishId', p_dish_id, 'star', p_star, 'shared', p_shared, 'endsAt', (select ends_at from dur))
    ) s
  )
  select coalesce(
    (select jsonb_agg(x) from (
      select unnest(arr[greatest(1, coalesce(array_length(arr, 1), 0) - (select max_buffs from dur) + 1):]) as x
      from combined
    ) r),
    '[]'::jsonb
  )
$$;

create or replace function public.isla_take_pantry(
  p_pantry jsonb, p_dish_id text, p_star boolean)
returns jsonb language plpgsql immutable set search_path = public as $$
declare
  v_field text := case when p_star then 'star' else 'normal' end;
  v_slot jsonb := coalesce(p_pantry->p_dish_id, '{"normal":0,"star":0}'::jsonb);
  v_have int := coalesce((v_slot->>v_field)::int, 0);
begin
  if v_have < 1 then raise exception 'NOT_ALLOWED'; end if;
  return jsonb_set(
    coalesce(p_pantry, '{}'::jsonb),
    array[p_dish_id],
    jsonb_set(v_slot, array[v_field], to_jsonb(v_have - 1))
  );
end $$;

-- ---------------------------------------------------------------------------
-- Updated isla_state (includes Step I columns & map_version = 10)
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
-- Updated queue_station_job (adds Crab Miner +15% aura on nearby Quarry/Kiln)
-- ---------------------------------------------------------------------------
create or replace function public.queue_station_job(p_uid text, p_recipe text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_island islands := isla_lock_island();
  d island_decor;
  sc jsonb := isla_station_config();
  pc jsonb := isla_production_config();
  cc jsonb := isla_cooking_config();
  v_station text;
  v_recipe jsonb;
  v_lvl jsonb;
  v_slot int;
  v_base double precision;
  v_seconds double precision;
  v_crab double precision := 1;
  v_crab_tier int := 0;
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
  if v_station in ('quarry', 'kiln') and coalesce((v_island.helper_perks->>'crabBoost')::boolean, true) then
    select coalesce(tier, 0) into v_crab_tier from island_helpers
      where island_id = v_island.id and helper_type = 'crab';
    if coalesce(v_crab_tier, 0) > 0 then
      select grid_x, grid_y into v_chest_x, v_chest_y from island_decor
        where island_id = v_island.id and category = 'station' and item_key = 'chest' limit 1;
      if v_chest_x is not null and greatest(abs(d.grid_x - v_chest_x), abs(d.grid_y - v_chest_y)) <= (cc->>'crabBoostRange')::int then
        v_crab := (cc->>'crabBoostMult')::float;
      end if;
    end if;
  end if;
  perform isla_pay(v_island.id, v_recipe->'input');
  v_seconds := v_base / (v_lvl->>'speed')::float / v_crab / case when isla_together(v_island.id) then 2 else 1 end;
  insert into island_crafting_queue (island_id, station_type, station_id, recipe_key, slot, completes_at)
    values (v_island.id, v_station, p_uid, p_recipe, v_slot, now() + make_interval(secs => v_seconds));
  update islands set updated_at = now() where id = v_island.id;
  return isla_state(v_island.id);
end $$;

-- ---------------------------------------------------------------------------
-- Step I RPCs: extra helpers, perks, cooking, sharing, and Cabin table dishes
-- ---------------------------------------------------------------------------
create or replace function public.hire_or_upgrade_extra_helper(p_id text, p_from_level int) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_island islands := isla_lock_island();
  cc jsonb := isla_cooking_config();
  v_def jsonb := cc->'extraHelpers'->p_id;
  v_cur int := coalesce((v_island.extra_helpers->>p_id)::int, 0);
  v_cost jsonb;
begin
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
    updated_at = now()
  where id = v_island.id;
  return isla_state(v_island.id);
end $$;

create or replace function public.set_helper_perk(p_key text, p_on boolean) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_island islands := isla_lock_island();
begin
  if p_key not in ('timberReplant', 'crabBoost', 'capybaraTend', 'fisherCast') then
    raise exception 'NOT_ALLOWED';
  end if;
  update islands set
    helper_perks = jsonb_set(helper_perks, array[p_key], to_jsonb(coalesce(p_on, false))),
    updated_at = now()
  where id = v_island.id;
  return isla_state(v_island.id);
end $$;

create or replace function public.cook_dish(p_dish_id text, p_station_level int default 1) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_island islands := isla_lock_island();
  v_def jsonb := isla_cooking_config()->'dishes'->p_dish_id;
  v_mastery int := coalesce((v_island.cooking_mastery->>p_dish_id)::int, 0);
  v_lvl int := greatest(1, least(5, coalesce(p_station_level, 1)));
  v_chance double precision;
  v_star boolean;
  v_slot jsonb := coalesce(v_island.pantry->p_dish_id, '{"normal":0,"star":0}'::jsonb);
  v_field text;
begin
  if v_def is null then raise exception 'NOT_ALLOWED'; end if;
  perform isla_pay(v_island.id, v_def->'cost');
  v_chance := least(0.85, 0.08 + (v_lvl - 1) * 0.08
    + case when isla_together(v_island.id) then 0.12 else 0 end
    + least(0.15, v_mastery * 0.02));
  v_star := random() < v_chance;
  v_field := case when v_star then 'star' else 'normal' end;
  update islands set
    cooking_mastery = jsonb_set(cooking_mastery, array[p_dish_id], to_jsonb(v_mastery + 1)),
    pantry = jsonb_set(pantry, array[p_dish_id], jsonb_set(v_slot, array[v_field], to_jsonb(coalesce((v_slot->>v_field)::int, 0) + 1))),
    updated_at = now()
  where id = v_island.id;
  return isla_state(v_island.id);
end $$;

create or replace function public.eat_dish(p_dish_id text, p_star boolean) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_island islands := isla_lock_island();
  v_pantry jsonb;
begin
  if not (isla_cooking_config()->'dishes' ? p_dish_id) then raise exception 'NOT_ALLOWED'; end if;
  v_pantry := isla_take_pantry(v_island.pantry, p_dish_id, coalesce(p_star, false));
  update islands set
    pantry = v_pantry,
    food_buffs = isla_push_food_buff(food_buffs, p_dish_id, coalesce(p_star, false), false),
    updated_at = now()
  where id = v_island.id;
  return isla_state(v_island.id);
end $$;

create or replace function public.sell_dish(p_dish_id text, p_star boolean) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_island islands := isla_lock_island();
  cc jsonb := isla_cooking_config();
  v_def jsonb := cc->'dishes'->p_dish_id;
  v_pantry jsonb;
  v_coins int;
begin
  if v_def is null then raise exception 'NOT_ALLOWED'; end if;
  v_pantry := isla_take_pantry(v_island.pantry, p_dish_id, coalesce(p_star, false));
  v_coins := round((v_def->>'coins')::float * case when coalesce(p_star, false) then (cc->>'starCoinMult')::float else 1 end)::int;
  update islands set
    pantry = v_pantry,
    resources = isla_add(resources, jsonb_build_object('shellCoins', v_coins), 1),
    updated_at = now()
  where id = v_island.id;
  return isla_state(v_island.id);
end $$;

create or replace function public.share_dish(p_dish_id text, p_star boolean, p_note text default '') returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_island islands := isla_lock_island();
  cc jsonb := isla_cooking_config();
  v_pantry jsonb;
  v_note text := left(btrim(coalesce(p_note, '')), (cc->>'sharedNoteMax')::int);
begin
  if not (cc->'dishes' ? p_dish_id) then raise exception 'NOT_ALLOWED'; end if;
  v_pantry := isla_take_pantry(v_island.pantry, p_dish_id, coalesce(p_star, false));
  update islands set
    pantry = v_pantry,
    shared_plate = jsonb_build_object(
      'dishId', p_dish_id,
      'star', coalesce(p_star, false),
      'from', auth.uid()::text,
      'note', v_note,
      'at', isla_ms(now())
    ),
    updated_at = now()
  where id = v_island.id;
  return isla_state(v_island.id);
end $$;

create or replace function public.eat_shared_plate() returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_island islands := isla_lock_island();
  v_plate jsonb := v_island.shared_plate;
  v_today bigint := floor(isla_ms(now()) / 86400000.0)::bigint;
  v_gem boolean := v_island.last_shared_meal_day is distinct from v_today;
begin
  if v_plate is null then raise exception 'NOT_ALLOWED'; end if;
  update islands set
    shared_plate = null,
    last_shared_meal_day = v_today,
    food_buffs = isla_push_food_buff(food_buffs, v_plate->>'dishId', coalesce((v_plate->>'star')::boolean, false), true),
    resources = case when v_gem then isla_add(resources, '{"heartGems":1}'::jsonb, 1) else resources end,
    updated_at = now()
  where id = v_island.id;
  return isla_state(v_island.id);
end $$;

create or replace function public.serve_table_dish(
  p_table_key text, p_dish_id text, p_star boolean)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_island islands := isla_lock_island();
  v_pantry jsonb;
begin
  if not (isla_cooking_config()->'dishes' ? p_dish_id) then raise exception 'NOT_ALLOWED'; end if;
  if not exists (
    select 1 from island_cabin_decor
    where island_id = v_island.id and item_key = 'wooden_table' and (grid_x || ',' || grid_y) = p_table_key
  ) then
    raise exception 'NOT_ALLOWED';
  end if;
  v_pantry := isla_take_pantry(v_island.pantry, p_dish_id, coalesce(p_star, false));
  update islands set
    pantry = v_pantry,
    table_dishes = jsonb_set(table_dishes, array[p_table_key], jsonb_build_object(
      'dishId', p_dish_id,
      'star', coalesce(p_star, false),
      'from', auth.uid()::text
    )),
    updated_at = now()
  where id = v_island.id;
  return isla_state(v_island.id);
end $$;

create or replace function public.eat_table_dish(p_table_key text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_island islands := isla_lock_island();
  v_dish jsonb := v_island.table_dishes->p_table_key;
  v_shared boolean;
  v_today bigint := floor(isla_ms(now()) / 86400000.0)::bigint;
  v_gem boolean;
begin
  if v_dish is null then raise exception 'NOT_ALLOWED'; end if;
  v_shared := (v_dish->>'from') is distinct from auth.uid()::text;
  v_gem := v_shared and v_island.last_shared_meal_day is distinct from v_today;
  update islands set
    table_dishes = table_dishes - p_table_key,
    last_shared_meal_day = case when v_gem then v_today else last_shared_meal_day end,
    food_buffs = isla_push_food_buff(food_buffs, v_dish->>'dishId', coalesce((v_dish->>'star')::boolean, false), v_shared),
    resources = case when v_gem then isla_add(resources, '{"heartGems":1}'::jsonb, 1) else resources end,
    updated_at = now()
  where id = v_island.id;
  return isla_state(v_island.id);
end $$;

-- ---------------------------------------------------------------------------
-- Function privileges
-- ---------------------------------------------------------------------------
revoke execute on function public.isla_state(uuid) from public, anon, authenticated;
revoke execute on function public.isla_cooking_config() from public, anon;
revoke execute on function public.isla_push_food_buff(jsonb, text, boolean, boolean) from public, anon, authenticated;
revoke execute on function public.isla_take_pantry(jsonb, text, boolean) from public, anon, authenticated;

revoke execute on function
  public.queue_station_job(text, text),
  public.hire_or_upgrade_extra_helper(text, int),
  public.set_helper_perk(text, boolean),
  public.cook_dish(text, int),
  public.eat_dish(text, boolean),
  public.sell_dish(text, boolean),
  public.share_dish(text, boolean, text),
  public.eat_shared_plate(),
  public.serve_table_dish(text, text, boolean),
  public.eat_table_dish(text)
  from public, anon;

grant execute on function
  public.queue_station_job(text, text),
  public.hire_or_upgrade_extra_helper(text, int),
  public.set_helper_perk(text, boolean),
  public.cook_dish(text, int),
  public.eat_dish(text, boolean),
  public.sell_dish(text, boolean),
  public.share_dish(text, boolean, text),
  public.eat_shared_plate(),
  public.serve_table_dish(text, text, boolean),
  public.eat_table_dish(text)
  to authenticated;
