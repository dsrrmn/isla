-- Isla Step G: craftable fishing rods (tiers 1..4), bait crafting, finite pool stock,
-- expanded fish catches, Sunken Treasure, and personal fish_caught stat tracking.
-- Run AFTER 001_init.sql through 005_production_buildings.sql. Safe to run again.
-- Strictly zero mangoes and zero emojis anywhere.

-- Mirrors src/game/config/fishing.ts; `npm test` compares them.
create or replace function public.isla_fishing_config() returns jsonb
language sql immutable set search_path = public as $fn$
select $fishing$
{
  "rods": [
    {"tier":1,"cost":{"wood":12,"stone":6},"treasureChance":0.15,"rareMult":1,"deepWater":false},
    {"tier":2,"cost":{"planks":15,"wood":12},"treasureChance":0.22,"rareMult":1.35,"deepWater":false},
    {"tier":3,"cost":{"planks":25,"cutStone":20},"treasureChance":0.3,"rareMult":1.75,"deepWater":true},
    {"tier":4,"cost":{"planks":40,"cutStone":30,"ironOre":10,"clay":6},"treasureChance":0.45,"rareMult":2.4,"deepWater":true}
  ],
  "baitRecipes": {
    "bait_seeds": {"cost":{"wheatSeeds":3},"output":{"bait":5}},
    "bait_berries": {"cost":{"berries":2},"output":{"bait":5}},
    "bait_compost": {"cost":{"compost":1},"output":{"bait":5}}
  },
  "baitRareMult": 1.8,
  "partnerTreasureBonus": 0.15,
  "species": [
    {"key":"fish","coins":12,"minTier":1,"biomes":["shallow","pool","pier","deep"],"nightOnly":false,"rare":false,"weight":60},
    {"key":"fishSnapper","coins":24,"minTier":2,"biomes":["shallow","pool","pier"],"nightOnly":false,"rare":true,"weight":28},
    {"key":"fishLagoonCarp","coins":32,"minTier":2,"biomes":["pool","pier"],"nightOnly":false,"rare":true,"weight":22},
    {"key":"fishDeepTuna","coins":55,"minTier":3,"biomes":["deep","pier"],"nightOnly":false,"rare":true,"weight":24},
    {"key":"fishLantern","coins":70,"minTier":1,"biomes":["shallow","pool","pier","deep"],"nightOnly":true,"rare":true,"weight":18},
    {"key":"fishGoldenKoi","coins":120,"minTier":2,"biomes":["pool","pier","deep"],"nightOnly":false,"rare":true,"weight":6}
  ],
  "treasure": [
    {"shellCoins":30},
    {"shellCoins":55},
    {"heartGems":1},
    {"heartGems":2},
    {"pumpkinSeeds":4},
    {"melonSeeds":3}
  ]
}
$fishing$::jsonb
$fn$;

-- ---------------------------------------------------------------------------
-- Schema updates (idempotent)
-- ---------------------------------------------------------------------------
alter table public.islands add column if not exists pool_stock jsonb not null default '{}';
update public.islands set tools = jsonb_set(tools, '{fishing_rod}', '0')
  where not (tools ? 'fishing_rod');

-- 8 tells the game that this file has run
alter table public.islands alter column map_version set default 8;
update public.islands set map_version = 8 where map_version = 7;

-- ---------------------------------------------------------------------------
-- Updated isla_state (includes pool_stock)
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
-- Updated RPCs: upgrade_tool (adds fishing_rod tiers 1..4) and restock_spot
-- ---------------------------------------------------------------------------
create or replace function public.upgrade_tool(p_tool text, p_from_level int) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_island islands := isla_lock_island();
  v_level int;
  v_cost jsonb;
begin
  if p_tool = 'fishing_rod' then
    v_level := coalesce((v_island.tools->>'fishing_rod')::int, 0);
    if v_level is distinct from p_from_level or v_level >= 4 then
      raise exception 'NOT_ALLOWED';
    end if;
    v_cost := isla_fishing_config()->'rods'->v_level->'cost';
    perform isla_pay(v_island.id, v_cost);
    update islands set tools = tools || jsonb_build_object('fishing_rod', v_level + 1), updated_at = now()
      where id = v_island.id;
    return isla_state(v_island.id);
  end if;
  v_level := (v_island.tools->>p_tool)::int;
  v_cost := isla_config()->'toolCosts'->p_tool->(v_level - 1);
  if v_level is distinct from p_from_level or v_cost is null then raise exception 'NOT_ALLOWED'; end if;
  perform isla_pay(v_island.id, v_cost);
  update islands set tools = tools || jsonb_build_object(p_tool, v_level + 1), updated_at = now()
    where id = v_island.id;
  return isla_state(v_island.id);
end $$;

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
  update islands set
    depleted = depleted - v_key,
    pool_stock = pool_stock - v_key,
    updated_at = now()
  where id = v_island.id;
  return isla_state(v_island.id);
end $$;

-- ---------------------------------------------------------------------------
-- New Fishing RPCs
-- ---------------------------------------------------------------------------
create or replace function public.craft_fishing_bait(p_recipe text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_island islands := isla_lock_island();
  v_recipe jsonb := isla_fishing_config()->'baitRecipes'->p_recipe;
begin
  if v_recipe is null then raise exception 'NOT_ALLOWED'; end if;
  perform isla_pay(v_island.id, v_recipe->'cost');
  update islands set resources = isla_add(resources, v_recipe->'output', 1), updated_at = now()
    where id = v_island.id;
  return isla_state(v_island.id);
end $$;

create or replace function public.sell_fish(p_fish text, p_amount int) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_island islands := isla_lock_island();
  v_coins int;
begin
  if p_amount is null or p_amount < 1 then raise exception 'NOT_ALLOWED'; end if;
  select (s->>'coins')::int into v_coins
    from jsonb_array_elements(isla_fishing_config()->'species') s
    where s->>'key' = p_fish limit 1;
  if v_coins is null then raise exception 'NOT_ALLOWED'; end if;
  perform isla_pay(v_island.id, jsonb_build_object(p_fish, p_amount));
  update islands set
    resources = isla_add(resources, jsonb_build_object('shellCoins', v_coins * p_amount), 1),
    updated_at = now()
  where id = v_island.id;
  return isla_state(v_island.id);
end $$;

create or replace function public.claim_fishing_catch(
  p_x int,
  p_y int,
  p_biome text,
  p_perfect boolean default false,
  p_use_bait boolean default false,
  p_night boolean default false,
  p_near_partner boolean default false
) returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_island islands := isla_lock_island();
  fc jsonb := isla_fishing_config();
  v_stats jsonb;
  v_now_s double precision := extract(epoch from now());
  v_tier int := coalesce((v_island.tools->>'fishing_rod')::int, 0);
  v_rod jsonb;
  v_rare_mult double precision;
  v_total_w double precision := 0;
  v_roll double precision;
  v_fish text := 'fish';
  v_qty int;
  v_gain jsonb;
  v_key text := p_x || ',' || p_y;
  v_stock int;
  v_letter text;
  v_chance double precision;
  v_treasure jsonb;
  r record;
begin
  if v_tier < 1 or p_x is null or p_y is null or p_x < 0 or p_y < 0 or p_x > 63 or p_y > 63
     or p_biome not in ('shallow', 'pool', 'pier', 'deep') then
    raise exception 'NOT_ALLOWED';
  end if;
  v_rod := fc->'rods'->(v_tier - 1);
  if p_biome = 'deep' and not coalesce((v_rod->>'deepWater')::boolean, false) then
    raise exception 'NOT_ALLOWED';
  end if;

  -- rate limit per player (min 1.2s between catches)
  select stats into v_stats from player_profiles where id = auth.uid();
  if v_now_s - coalesce((v_stats->>'last_fish_at')::float, 0) < 1.2 then
    raise exception 'NOT_ALLOWED';
  end if;

  if coalesce(p_use_bait, false) then
    perform isla_pay(v_island.id, '{"bait": 1}');
  end if;

  v_rare_mult := (v_rod->>'rareMult')::float
    * case when coalesce(p_use_bait, false) then (fc->>'baitRareMult')::float else 1 end;

  -- server-authoritative weighted catch roll
  for r in
    select s->>'key' as k,
           (s->>'weight')::float
             * case when (s->>'rare')::boolean then v_rare_mult else 1 end
             * case when p_biome = 'pier' and (s->>'rare')::boolean then 1.25 else 1 end as w
    from jsonb_array_elements(fc->'species') s
    where s->'biomes' ? p_biome
      and v_tier >= (s->>'minTier')::int
      and (not (s->>'nightOnly')::boolean or coalesce(p_night, false))
  loop
    v_total_w := v_total_w + r.w;
  end loop;

  if v_total_w > 0 then
    v_roll := random() * v_total_w;
    for r in
      select s->>'key' as k,
             (s->>'weight')::float
               * case when (s->>'rare')::boolean then v_rare_mult else 1 end
               * case when p_biome = 'pier' and (s->>'rare')::boolean then 1.25 else 1 end as w
      from jsonb_array_elements(fc->'species') s
      where s->'biomes' ? p_biome
        and v_tier >= (s->>'minTier')::int
        and (not (s->>'nightOnly')::boolean or coalesce(p_night, false))
    loop
      v_roll := v_roll - r.w;
      if v_roll <= 0 then
        v_fish := r.k;
        exit;
      end if;
    end loop;
  end if;

  v_qty := case when coalesce(p_perfect, false) then 2 else 1 end
    * case when isla_together(v_island.id) then 2 else 1 end;
  v_gain := jsonb_build_object(v_fish, v_qty);

  -- finite pool / pier stock decrement
  if p_biome in ('pool', 'pier') and not v_island.depleted ? v_key then
    v_letter := substr(isla_config()->'objects'->>p_y, p_x + 1, 1);
    if isla_resource_config()->'fish' ? v_letter
       or (p_x = (isla_resource_config()->'pier'->>'x')::int
           and p_y = (isla_resource_config()->'pier'->>'y')::int
           and v_island.repaired_pois ? (isla_resource_config()->'pier'->>'poi')) then
      v_stock := coalesce((v_island.pool_stock->>v_key)::int, 4 + ((p_x * 7 + p_y * 13) % 3)) - 1;
      if v_stock <= 0 then
        v_gain := isla_add(v_gain, '{"fishFry": 1}', 1);
        update islands set
          depleted = depleted || to_jsonb(v_key),
          pool_stock = pool_stock - v_key
        where id = v_island.id;
      else
        update islands set
          pool_stock = jsonb_set(pool_stock, array[v_key], to_jsonb(v_stock))
        where id = v_island.id;
      end if;
    end if;
  end if;

  -- Sunken Treasure chance on Perfect Catch
  if coalesce(p_perfect, false) then
    v_chance := least(0.9, (v_rod->>'treasureChance')::float
      + case when coalesce(p_near_partner, false) and isla_together(v_island.id)
             then (fc->>'partnerTreasureBonus')::float else 0 end);
    if random() < v_chance then
      v_treasure := fc->'treasure'->floor(random() * jsonb_array_length(fc->'treasure'))::int;
      v_gain := isla_add(v_gain, v_treasure, 1);
    end if;
  end if;

  update islands set resources = isla_add(resources, v_gain, 1), updated_at = now()
    where id = v_island.id;
  update player_profiles set stats = isla_add(stats, jsonb_build_object('fish_caught', v_qty), 1)
      || jsonb_build_object('last_fish_at', v_now_s)
    where id = auth.uid();
  return isla_state(v_island.id);
end $$;

-- ---------------------------------------------------------------------------
-- Function privileges
-- ---------------------------------------------------------------------------
revoke execute on function public.isla_state(uuid) from public, anon, authenticated;
revoke execute on function public.isla_fishing_config() from public, anon;

revoke execute on function
  public.upgrade_tool(text, int),
  public.restock_spot(int, int),
  public.craft_fishing_bait(text),
  public.sell_fish(text, int),
  public.claim_fishing_catch(int, int, text, boolean, boolean, boolean, boolean)
  from public, anon;

grant execute on function
  public.upgrade_tool(text, int),
  public.restock_spot(int, int),
  public.craft_fishing_bait(text),
  public.sell_fish(text, int),
  public.claim_fishing_catch(int, int, text, boolean, boolean, boolean, boolean)
  to authenticated;
