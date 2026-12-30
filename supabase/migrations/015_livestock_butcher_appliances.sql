-- Isla Step O: Butcher Bear livestock population control helper, Smokehouse workstation,
-- raw/smoked meat & leather economy, 4 hearty meat dishes, Retro Fridge chilled eating,
-- and Coffee Maker brewing / Together Mode partner bonus cup.
-- Run AFTER 001_init.sql through 014_sprout_frog_and_crop_signs.sql. Safe to run again.
-- Note: Layered as 015 (repo already has 009..014). Strictly zero emojis, zero mangoes.

-- ---------------------------------------------------------------------------
-- Updated isla_workstation_config (includes smokehouse, 4 recipes & 4 meat dishes)
-- ---------------------------------------------------------------------------
create or replace function public.isla_workstation_config() returns jsonb
language sql immutable set search_path = public as $fn$
select $workstations$
{
  "tinker": {
    "speedBonus": [0.1, 0.15, 0.2, 0.25, 0.3],
    "cycleSeconds": [6, 5, 4, 3, 2]
  },
  "workstations": {
    "dairy_press": {"w":1,"h":1,"cost":{"planks":14,"cutStone":8}},
    "preserves_barrel": {"w":1,"h":1,"cost":{"planks":12,"wood":16,"stone":4}},
    "brewing_bar": {"w":2,"h":1,"cost":{"planks":18,"cutStone":10,"wood":10}},
    "loom": {"w":2,"h":1,"cost":{"planks":16,"wood":20}},
    "glassblower": {"w":2,"h":1,"cost":{"cutStone":18,"clay":8,"planks":10}},
    "foundry": {"w":2,"h":1,"cost":{"cutStone":22,"ironOre":8,"wood":14}},
    "smokehouse": {"w":2,"h":1,"cost":{"planks":18,"cutStone":12,"wood":16}}
  },
  "recipes": {
    "press_butter": {"station":"dairy_press","input":{"milk":2},"output":{"butter":1},"seconds":45},
    "press_cheese": {"station":"dairy_press","input":{"milk":3},"output":{"agedCheese":1},"seconds":90},
    "preserve_jam": {"station":"preserves_barrel","input":{"berries":4},"output":{"berryJam":1},"seconds":60},
    "preserve_syrup": {"station":"preserves_barrel","input":{"coconuts":4},"output":{"coconutSyrup":1},"seconds":60},
    "preserve_carrots": {"station":"preserves_barrel","input":{"carrot":4},"output":{"pickledCarrots":1},"seconds":60},
    "preserve_fish": {"station":"preserves_barrel","input":{"fish":3,"stone":1},"output":{"saltedFish":1},"seconds":75},
    "brew_coffee": {"station":"brewing_bar","input":{"coconuts":2,"milk":1},"output":{"coconutCoffee":1},"seconds":45},
    "brew_tea": {"station":"brewing_bar","input":{"berries":3,"coconutSyrup":1},"output":{"berryTea":1},"seconds":45},
    "brew_fizz": {"station":"brewing_bar","input":{"melonSlice":3,"berryJam":1},"output":{"melonFizz":1},"seconds":60},
    "brew_spiced_milk": {"station":"brewing_bar","input":{"milk":2,"coconutSyrup":1},"output":{"spicedMilk":1},"seconds":45},
    "weave_cloth": {"station":"loom","input":{"wheat":6},"output":{"wovenCloth":2},"seconds":45},
    "weave_rope": {"station":"loom","input":{"wood":6},"output":{"sturdyRope":2},"seconds":45},
    "blow_panes": {"station":"glassblower","input":{"stone":8,"wood":4},"output":{"glassPane":2},"seconds":60},
    "blow_starlight": {"station":"glassblower","input":{"clay":6,"glassPane":2},"output":{"starlightGlass":1},"seconds":180},
    "smelt_ingots": {"station":"foundry","input":{"ironOre":6,"wood":4},"output":{"ironIngot":2},"seconds":75},
    "forge_nails": {"station":"foundry","input":{"ironIngot":2},"output":{"ironNails":4},"seconds":45},
    "forge_steel": {"station":"foundry","input":{"ironIngot":4,"stone":4},"output":{"forgedSteel":1},"seconds":180},
    "smoke_jerky": {"station":"smokehouse","input":{"rawBeef":2,"charcoal":1},"output":{"beefJerky":2},"seconds":60},
    "smoke_bacon": {"station":"smokehouse","input":{"rawPork":2,"charcoal":1},"output":{"smokedBacon":2},"seconds":60},
    "smoke_poultry": {"station":"smokehouse","input":{"rawPoultry":2,"wood":1},"output":{"smokedPoultry":2},"seconds":50},
    "cure_leather": {"station":"smokehouse","input":{"leather":2,"sturdyRope":1},"output":{"curedLeather":1},"seconds":75}
  },
  "gourmetDishes": {
    "cheesy_potatoes": {"cost":{"potato":3,"agedCheese":1,"butter":1},"minutes":25,"coins":125},
    "garlic_butter_bread": {"cost":{"flour":2,"butter":1,"egg":1},"minutes":25,"coins":110},
    "truffle_cheese_tart": {"cost":{"flour":2,"truffle":1,"agedCheese":1,"butter":1},"minutes":25,"coins":160},
    "creamy_fish_chowder": {"cost":{"fishLagoonCarp":2,"potato":2,"milk":1,"butter":1},"minutes":25,"coins":155},
    "adobo": {"cost":{"rawPoultry":2,"charcoal":1,"wood":1},"minutes":25,"coins":145},
    "sisig": {"cost":{"rawPork":2,"egg":1,"butter":1},"minutes":25,"coins":155},
    "beef_stew": {"cost":{"rawBeef":2,"potato":2,"carrot":2},"minutes":25,"coins":165},
    "bacon_eggs": {"cost":{"smokedBacon":2,"egg":2,"butter":1},"minutes":25,"coins":160}
  }
}
$workstations$::jsonb
$fn$;

-- ---------------------------------------------------------------------------
-- Schema updates (idempotent)
-- ---------------------------------------------------------------------------
alter table public.islands
  add column if not exists livestock_caps jsonb not null default '{"cow":4,"chicken":6,"pig":4}'::jsonb;

alter table public.islands
  add column if not exists coffee_ready boolean not null default false;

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
  check (helper_type in (
    'timber', 'crab', 'ranch_capybara', 'fisher_cat', 'tinker_raccoon', 'sprout_frog', 'butcher_bear'
  ));

alter table public.island_crafting_queue drop constraint if exists island_crafting_queue_station_type_check;
alter table public.island_crafting_queue
  add constraint island_crafting_queue_station_type_check
  check (station_type in (
    'sawmill', 'kiln', 'quarry', 'composter', 'hatchery', 'seed_mill', 'bakery',
    'dairy_press', 'preserves_barrel', 'brewing_bar', 'loom', 'glassblower', 'foundry', 'smokehouse'
  ));

-- 17 tells the game that this file has run
alter table public.islands alter column map_version set default 17;
update public.islands set map_version = 17 where map_version = 16;

-- ---------------------------------------------------------------------------
-- Updated isla_state (includes livestock_caps & coffee_ready)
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
      'livestock_caps', i.livestock_caps,
      'coffee_ready', i.coffee_ready,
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

-- Update hire_or_upgrade_extra_helper to support butcher_bear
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
  elsif p_id = 'butcher_bear' then
    v_def := '{"hire":{"planks":24,"cutStone":18,"wood":30},"upgradePerLevel":{"planks":10,"cutStone":8}}'::jsonb;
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

-- Update set_helper_perk to allow butcherCull & butcherProtectNamed
create or replace function public.set_helper_perk(p_key text, p_on boolean) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_island islands := isla_lock_island();
begin
  if p_key not in (
    'timberReplant', 'crabBoost', 'capybaraTend', 'fisherCast', 'tinkerAuto',
    'frogPlant', 'frogWater', 'butcherCull', 'butcherProtectNamed'
  ) then
    raise exception 'NOT_ALLOWED';
  end if;
  update islands set
    helper_perks = jsonb_set(helper_perks, array[p_key], to_jsonb(coalesce(p_on, false))),
    updated_at = now()
  where id = v_island.id;
  return isla_state(v_island.id);
end $$;

-- ---------------------------------------------------------------------------
-- Step O RPCs: set_livestock_caps, run_butcher_bear_cycle, eat_dish_chilled, brew_or_claim_coffee
-- ---------------------------------------------------------------------------
create or replace function public.set_livestock_caps(p_caps jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_island islands := isla_lock_island();
  v_caps jsonb;
begin
  v_caps := jsonb_build_object(
    'cow', least(20, greatest(2, coalesce((p_caps->>'cow')::int, 4))),
    'chicken', least(20, greatest(2, coalesce((p_caps->>'chicken')::int, 6))),
    'pig', least(20, greatest(2, coalesce((p_caps->>'pig')::int, 4)))
  );
  update islands set livestock_caps = v_caps, updated_at = now() where id = v_island.id;
  return isla_state(v_island.id);
end $$;

create or replace function public.run_butcher_bear_cycle() returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_island islands := isla_lock_island();
  v_lvl int := coalesce((v_island.extra_helpers->>'butcher_bear')::int, 0);
  v_cull boolean := coalesce((v_island.helper_perks->>'butcherCull')::boolean, true);
  v_protect boolean := coalesce((v_island.helper_perks->>'butcherProtectNamed')::boolean, true);
  v_now bigint := isla_ms(now());
  v_grow bigint := (isla_farming_config()->>'growUpMs')::bigint;
  v_caps jsonb := coalesce(v_island.livestock_caps, '{"cow":4,"chicken":6,"pig":4}'::jsonb);
  v_animals jsonb := coalesce(v_island.animals, '{}'::jsonb);
  v_res jsonb := v_island.resources;
  v_sp text;
  v_cap int;
  v_adult_count int;
  v_pick_id text;
  v_pick_kind text;
  v_drops jsonb;
  v_bonus_key text;
begin
  if v_lvl < 1 or not v_cull then return isla_state(v_island.id); end if;

  foreach v_sp in array array['cow', 'chicken', 'pig'] loop
    v_cap := least(20, greatest(2, coalesce((v_caps->>v_sp)::int, 4)));
    select count(*) into v_adult_count
    from jsonb_each(v_animals) e(k, v)
    where v->>'kind' = v_sp and (v_now - coalesce((v->>'born')::bigint, 0)) >= v_grow;
    if v_adult_count <= v_cap then continue; end if;

    select e.k into v_pick_id
    from jsonb_each(v_animals) e(k, v)
    where e.v->>'kind' = v_sp
      and (v_now - coalesce((e.v->>'born')::bigint, 0)) >= v_grow
      and (not v_protect or coalesce(trim(e.v->>'name'), '') = '')
    order by coalesce((e.v->>'born')::bigint, 0) asc, e.k asc
    limit 1;

    if v_pick_id is not null then
      v_pick_kind := v_sp;
      exit;
    end if;
  end loop;

  if v_pick_id is null then return isla_state(v_island.id); end if;

  v_animals := v_animals - v_pick_id;
  if v_pick_kind = 'cow' then
    v_drops := '{"rawBeef":2,"leather":1}'::jsonb;
    v_bonus_key := 'rawBeef';
  elsif v_pick_kind = 'chicken' then
    v_drops := '{"rawPoultry":2,"feathers":2}'::jsonb;
    v_bonus_key := 'rawPoultry';
  else
    v_drops := '{"rawPork":2,"leather":1}'::jsonb;
    v_bonus_key := 'rawPork';
  end if;

  if (abs((v_now / 1000)::bigint) % 10) < v_lvl then
    v_drops := isla_add(v_drops, jsonb_build_object(v_bonus_key, 1), 1);
  end if;

  v_res := isla_add(v_res, v_drops, 1);
  update islands set animals = v_animals, resources = v_res, updated_at = now() where id = v_island.id;
  return isla_state(v_island.id);
end $$;

create or replace function public.eat_dish_chilled(p_dish text, p_star boolean) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_island islands := isla_lock_island();
  v_slot jsonb := v_island.pantry->p_dish;
  v_field text := case when p_star then 'star' else 'normal' end;
  v_have int := coalesce((v_slot->>v_field)::int, 0);
  v_def jsonb := coalesce(
    isla_cooking_config()->'dishes'->p_dish,
    isla_workstation_config()->'gourmetDishes'->p_dish
  );
  v_now bigint := isla_ms(now());
  v_dur bigint;
  v_pantry jsonb := v_island.pantry;
  v_buffs jsonb;
begin
  if v_def is null or v_have < 1 then raise exception 'NOT_ALLOWED'; end if;
  v_slot := jsonb_set(v_slot, array[v_field], to_jsonb(v_have - 1));
  if coalesce((v_slot->>'normal')::int, 0) + coalesce((v_slot->>'star')::int, 0) <= 0 then
    v_pantry := v_pantry - p_dish;
  else
    v_pantry := jsonb_set(v_pantry, array[p_dish], v_slot);
  end if;
  v_dur := round((v_def->>'minutes')::float * 60000 * (case when p_star then 1.35 else 1.0 end) * 1.15)::bigint;
  select coalesce(jsonb_agg(b), '[]'::jsonb) into v_buffs
  from jsonb_array_elements(coalesce(v_island.food_buffs, '[]'::jsonb)) b
  where (b->>'endsAt')::bigint > v_now and b->>'dishId' <> p_dish;
  v_buffs := v_buffs || jsonb_build_array(jsonb_build_object(
    'dishId', p_dish, 'star', coalesce(p_star, false), 'shared', false, 'endsAt', v_now + v_dur
  ));
  if jsonb_array_length(v_buffs) > 2 then
    v_buffs := jsonb_build_array(v_buffs->(jsonb_array_length(v_buffs)-2), v_buffs->(jsonb_array_length(v_buffs)-1));
  end if;
  update islands set pantry = v_pantry, food_buffs = v_buffs, updated_at = now() where id = v_island.id;
  return isla_state(v_island.id);
end $$;

create or replace function public.brew_or_claim_coffee(p_op text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_island islands := isla_lock_island();
  v_now bigint := isla_ms(now());
  v_dur bigint := 15 * 60000;
  v_buffs jsonb;
  v_ready boolean := v_island.coffee_ready;
begin
  if p_op = 'brew' then
    perform isla_pay(v_island.id, '{"coconuts":2,"milk":1}'::jsonb);
    if isla_together(v_island.id) then
      v_ready := true;
    end if;
  elsif p_op = 'claim' then
    if not v_island.coffee_ready then raise exception 'NOT_ALLOWED'; end if;
    v_ready := false;
  else
    raise exception 'NOT_ALLOWED';
  end if;

  select coalesce(jsonb_agg(b), '[]'::jsonb) into v_buffs
  from jsonb_array_elements(coalesce(v_island.food_buffs, '[]'::jsonb)) b
  where (b->>'endsAt')::bigint > v_now and b->>'dishId' <> 'fresh_coffee';
  v_buffs := v_buffs || jsonb_build_array(jsonb_build_object(
    'dishId', 'fresh_coffee', 'star', false, 'shared', (p_op = 'claim'), 'endsAt', v_now + v_dur
  ));
  if jsonb_array_length(v_buffs) > 2 then
    v_buffs := jsonb_build_array(v_buffs->(jsonb_array_length(v_buffs)-2), v_buffs->(jsonb_array_length(v_buffs)-1));
  end if;

  update islands set food_buffs = v_buffs, coffee_ready = v_ready, updated_at = now() where id = v_island.id;
  return isla_state(v_island.id);
end $$;

revoke execute on function public.isla_state(uuid) from public, anon, authenticated;
revoke execute on function
  public.hire_or_upgrade_extra_helper(text, int),
  public.set_helper_perk(text, boolean),
  public.set_livestock_caps(jsonb),
  public.run_butcher_bear_cycle(),
  public.eat_dish_chilled(text, boolean),
  public.brew_or_claim_coffee(text)
  from public, anon;

grant execute on function
  public.hire_or_upgrade_extra_helper(text, int),
  public.set_helper_perk(text, boolean),
  public.set_livestock_caps(jsonb),
  public.run_butcher_bear_cycle(),
  public.eat_dish_chilled(text, boolean),
  public.brew_or_claim_coffee(text)
  to authenticated;
