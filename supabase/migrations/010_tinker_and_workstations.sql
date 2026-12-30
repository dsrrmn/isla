-- Isla Step K: Tinker Raccoon station manager helper, 6 new upgradeable workstations
-- (dairy_press, preserves_barrel, brewing_bar, loom, glassblower, foundry),
-- auto_recipe_key on island_decor, 17 crafting recipes, and 4 gourmet dishes.
-- Run AFTER 001_init.sql through 009_chat_and_polish.sql. Safe to run again.
-- Note: Layered as 010 (repo already has 005..009). Strictly zero emojis, zero mangoes.

-- Mirrors src/game/config/workstations.ts; `npm test` compares them.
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
    "foundry": {"w":2,"h":1,"cost":{"cutStone":22,"ironOre":8,"wood":14}}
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
    "forge_steel": {"station":"foundry","input":{"ironIngot":4,"stone":4},"output":{"forgedSteel":1},"seconds":180}
  },
  "gourmetDishes": {
    "cheesy_potatoes": {"cost":{"potato":3,"agedCheese":1,"butter":1},"minutes":25,"coins":125},
    "garlic_butter_bread": {"cost":{"flour":2,"butter":1,"egg":1},"minutes":25,"coins":110},
    "truffle_cheese_tart": {"cost":{"flour":2,"truffle":1,"agedCheese":1,"butter":1},"minutes":25,"coins":160},
    "creamy_fish_chowder": {"cost":{"fishLagoonCarp":2,"potato":2,"milk":1,"butter":1},"minutes":25,"coins":155}
  }
}
$workstations$::jsonb
$fn$;

-- ---------------------------------------------------------------------------
-- Schema updates (idempotent)
-- ---------------------------------------------------------------------------
alter table public.island_decor
  add column if not exists auto_recipe_key text;

-- Support tinker_raccoon inside island_helpers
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

-- Allow all 6 Step K workstations in island_crafting_queue
alter table public.island_crafting_queue drop constraint if exists island_crafting_queue_station_type_check;
alter table public.island_crafting_queue
  add constraint island_crafting_queue_station_type_check
  check (station_type in (
    'sawmill', 'kiln', 'quarry', 'composter', 'hatchery', 'seed_mill', 'bakery',
    'dairy_press', 'preserves_barrel', 'brewing_bar', 'loom', 'glassblower', 'foundry', 'smokehouse'
  ));

-- 12 tells the game that this file has run
alter table public.islands alter column map_version set default 12;
update public.islands set map_version = 12 where map_version = 11;

-- ---------------------------------------------------------------------------
-- Step K RPCs: set_station_auto_recipe & run_tinker_raccoon_cycle
-- ---------------------------------------------------------------------------
create or replace function public.set_station_auto_recipe(p_station_id uuid, p_recipe_key text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_island islands := isla_lock_island();
  d island_decor;
begin
  select * into d from island_decor where island_id = v_island.id and id = p_station_id;
  if d.id is null then raise exception 'NOT_ALLOWED'; end if;
  update island_decor set auto_recipe_key = nullif(btrim(coalesce(p_recipe_key, '')), '') where id = d.id;
  update islands set updated_at = now() where id = v_island.id;
  return isla_state(v_island.id);
end $$;

create or replace function public.run_tinker_raccoon_cycle()
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_island islands := isla_lock_island();
  v_lvl int := coalesce((v_island.extra_helpers->>'tinker_raccoon')::int, 0);
  v_on boolean := coalesce((v_island.helper_perks->>'tinkerAuto')::boolean, true);
  v_wc jsonb := isla_workstation_config();
  v_speed double precision;
  q record;
  d record;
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

  -- 1. Auto-collect completed craft slots across all stations
  for q in
    delete from island_crafting_queue
     where island_id = v_island.id and completes_at <= now()
     returning recipe_key
  loop
    v_recipe := coalesce(
      isla_config()->'recipes'->q.recipe_key,
      isla_production_config()->'recipes'->q.recipe_key,
      v_wc->'recipes'->q.recipe_key
    );
    if v_recipe is not null then
      v_gain := v_recipe->'output';
      update islands set resources = isla_add(resources, v_gain, 1) where id = v_island.id;
    end if;
  end loop;

  -- 2. Auto-queue pinned recipes into open slots when materials exist
  for d in
    select * from island_decor
     where island_id = v_island.id and auto_recipe_key is not null and uid is not null
  loop
    v_recipe := coalesce(
      isla_config()->'recipes'->d.auto_recipe_key,
      isla_production_config()->'recipes'->d.auto_recipe_key,
      v_wc->'recipes'->d.auto_recipe_key
    );
    if v_recipe is null then continue; end if;
    v_slots := (isla_station_config()->'levels'->(d.level - 1)->>'slots')::int;
    for v_free in
      select s from generate_series(0, v_slots - 1) s
       where not exists (
         select 1 from island_crafting_queue
          where island_id = v_island.id and coalesce(station_id, station_type) = d.uid and slot = s)
       order by s
    loop
      begin
        perform isla_pay(v_island.id, v_recipe->'input');
      exception when others then
        exit;
      end;
      v_secs := (v_recipe->>'seconds')::float
        / (isla_station_config()->'levels'->(d.level - 1)->>'speed')::float
        / v_speed
        / case when isla_together(v_island.id) then 2 else 1 end;
      insert into island_crafting_queue (island_id, station_type, station_id, recipe_key, slot, completes_at)
        values (v_island.id, coalesce(v_recipe->>'station', d.item_key), d.uid, d.auto_recipe_key, v_free, now() + make_interval(secs => v_secs));
    end loop;
  end loop;

  update islands set updated_at = now() where id = v_island.id;
  return isla_state(v_island.id);
end $$;

-- ---------------------------------------------------------------------------
-- Function privileges
-- ---------------------------------------------------------------------------
revoke execute on function public.isla_workstation_config() from public, anon;
revoke execute on function
  public.set_station_auto_recipe(uuid, text),
  public.run_tinker_raccoon_cycle()
  from public, anon;
grant execute on function
  public.set_station_auto_recipe(uuid, text),
  public.run_tinker_raccoon_cycle()
  to authenticated;
