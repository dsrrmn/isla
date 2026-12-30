-- Isla: 5 new chicken-focused recipes + unified gourmet dish lookup across all dish RPCs.
-- Run AFTER 001_init.sql through 015_livestock_butcher_appliances.sql. Safe to run again.
-- Note: Layered as 016 (repo already has 010..015). Strictly zero emojis, zero mangoes.

-- Extend isla_workstation_config()->gourmetDishes with the 5 chicken dishes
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
    "bacon_eggs": {"cost":{"smokedBacon":2,"egg":2,"butter":1},"minutes":25,"coins":160},
    "chicken_pastil": {"cost":{"rawPoultry":2,"wheat":2,"charcoal":1},"minutes":25,"coins":135},
    "fried_chicken": {"cost":{"rawPoultry":2,"flour":2,"egg":1},"minutes":25,"coins":150},
    "coconut_chicken": {"cost":{"rawPoultry":2,"coconuts":2,"potato":1},"minutes":25,"coins":145},
    "cheesy_chicken": {"cost":{"smokedPoultry":2,"agedCheese":1,"butter":1,"wheat":1},"minutes":25,"coins":165},
    "truffle_roast": {"cost":{"rawPoultry":2,"truffle":1,"butter":1,"charcoal":1},"minutes":25,"coins":195}
  }
}
$workstations$::jsonb
$fn$;

-- Ensure isla_push_food_buff & all dish RPCs resolve both dishes and gourmetDishes
create or replace function public.isla_dish_def(p_dish_id text) returns jsonb
language sql immutable set search_path = public as $$
  select coalesce(
    isla_cooking_config()->'dishes'->p_dish_id,
    isla_workstation_config()->'gourmetDishes'->p_dish_id
  )
$$;

create or replace function public.isla_push_food_buff(
  p_existing jsonb, p_dish_id text, p_star boolean, p_shared boolean)
returns jsonb language sql stable set search_path = public as $$
  with cfg as (
    select isla_cooking_config() as c
  ),
  def as (
    select isla_dish_def(p_dish_id) as d, c from cfg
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
      select jsonb_build_object(
        'dishId', p_dish_id, 'star', coalesce(p_star, false), 'shared', coalesce(p_shared, false), 'endsAt', ends_at
      ) from dur
    ) s
  )
  select coalesce(
    (select jsonb_agg(x) from (
      select unnest(arr[greatest(1, array_length(arr, 1) - (select max_buffs from dur) + 1):array_length(arr, 1)]) as x
      from combined
    ) q),
    '[]'::jsonb
  )
$$;

create or replace function public.cook_dish(p_dish_id text, p_station_level int default 1) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_island islands := isla_lock_island();
  v_def jsonb := isla_dish_def(p_dish_id);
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
  if isla_dish_def(p_dish_id) is null then raise exception 'NOT_ALLOWED'; end if;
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
  v_def jsonb := isla_dish_def(p_dish_id);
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
  if isla_dish_def(p_dish_id) is null then raise exception 'NOT_ALLOWED'; end if;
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

create or replace function public.serve_table_dish(
  p_table_key text, p_dish_id text, p_star boolean)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_island islands := isla_lock_island();
  v_pantry jsonb;
begin
  if isla_dish_def(p_dish_id) is null then raise exception 'NOT_ALLOWED'; end if;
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

revoke execute on function public.isla_dish_def(text) from public, anon, authenticated;
revoke execute on function public.isla_push_food_buff(jsonb, text, boolean, boolean) from public, anon, authenticated;
revoke execute on function
  public.cook_dish(text, int),
  public.eat_dish(text, boolean),
  public.sell_dish(text, boolean),
  public.share_dish(text, boolean, text),
  public.serve_table_dish(text, text, boolean)
  from public, anon;

grant execute on function
  public.cook_dish(text, int),
  public.eat_dish(text, boolean),
  public.sell_dish(text, boolean),
  public.share_dish(text, boolean, text),
  public.serve_table_dish(text, text, boolean)
  to authenticated;
