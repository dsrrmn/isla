-- Isla Step M patch: fix hiring/upgrading tinker_raccoon & tinkerAuto perk toggle,
-- support text uid in set_station_auto_recipe, and add clear_node RPC for
-- permanently removing regeneratable resource nodes (berry bushes, clay, obsidian, etc.).
-- Run AFTER 001_init.sql through 011_expanded_recipes.sql. Safe to run again.

-- 14 tells the game that this file has run
alter table public.islands alter column map_version set default 14;
update public.islands set map_version = 14 where map_version = 13;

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
    updated_at = now()
  where id = v_island.id;
  return isla_state(v_island.id);
end $$;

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

-- Permanently remove any non-water land resource node (including regeneratable nodes)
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
