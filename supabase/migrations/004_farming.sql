-- Isla: farming and animals.
-- Run AFTER 001_init.sql, 002_world_and_cabin.sql and 003_resources.sql. Safe to run again.
-- It extends functions they define, so run it again whenever any of them is run again.

-- Mirrors src/game/config/farming.ts; `npm test` compares them.
create or replace function public.isla_farming_config() returns jsonb
language sql immutable set search_path = public as $fn$
select $farming$
{
  "crops": {"wheat":{"seed":"wheatSeeds","seconds":240,"yields":{"wheat":[1,1],"wheatSeeds":[1,2]}},"carrot":{"seed":"carrot","seconds":300,"yields":{"carrot":[2,3]}},"potato":{"seed":"potato","seconds":360,"yields":{"potato":[2,3]}},"pumpkin":{"seed":"pumpkinSeeds","seconds":600,"yields":{"pumpkin":[1,1]}},"melon":{"seed":"melonSeeds","seconds":600,"yields":{"melonSlice":[3,5]}}},
  "recipes": {"hoe":{"cost":{"wood":15},"output":{"hoe":1},"once":true},"wateringCan":{"cost":{"planks":4},"output":{"wateringCan":1},"once":true},"pumpkinSeeds":{"cost":{"pumpkin":1},"output":{"pumpkinSeeds":4},"once":false},"melonSeeds":{"cost":{"melonSlice":1},"output":{"melonSeeds":1},"once":false},"compost":{"cost":{"wheat":4},"output":{"compost":1},"once":false}},
  "animals": {"cow":{"foods":["wheat"],"drop":{"milk":1}},"chicken":{"foods":["wheatSeeds","pumpkinSeeds","melonSeeds"],"drop":{"egg":1}},"pig":{"foods":["carrot","potato"],"drop":{"truffle":1,"compost":1}}},
  "cropStages": 4,
  "drySpeed": 0.35,
  "togetherSpeed": 2,
  "wateredMs": 600000,
  "waterRange": 4,
  "loveMs": 30000,
  "happyMs": 1800000,
  "produceMs": 300000,
  "produceMax": 3,
  "growUpMs": 600000,
  "breedCooldownMs": 600000,
  "breedRange": 3,
  "maxAnimals": 60,
  "wild": {
    "w6,7:0": {"kind":"chicken","x":25,"y":28},
    "w6,7:1": {"kind":"chicken","x":25,"y":31},
    "w8,6:0": {"kind":"cow","x":33,"y":24},
    "w8,6:1": {"kind":"cow","x":32,"y":27},
    "w7,10:0": {"kind":"pig","x":29,"y":40},
    "w7,10:1": {"kind":"pig","x":30,"y":43},
    "w10,3:0": {"kind":"pig","x":41,"y":12},
    "w10,3:1": {"kind":"pig","x":41,"y":15},
    "w3,6:0": {"kind":"cow","x":12,"y":25},
    "w3,6:1": {"kind":"cow","x":14,"y":27},
    "w3,7:0": {"kind":"pig","x":13,"y":28},
    "w3,7:1": {"kind":"pig","x":13,"y":31},
    "w4,8:0": {"kind":"cow","x":18,"y":32},
    "w4,8:1": {"kind":"cow","x":19,"y":34},
    "w4,9:0": {"kind":"pig","x":17,"y":36},
    "w4,9:1": {"kind":"pig","x":18,"y":39},
    "w3,11:0": {"kind":"chicken","x":15,"y":44},
    "w3,11:1": {"kind":"chicken","x":14,"y":47},
    "w6,12:0": {"kind":"cow","x":26,"y":48},
    "w6,12:1": {"kind":"cow","x":26,"y":51},
    "w8,12:0": {"kind":"chicken","x":33,"y":48},
    "w8,12:1": {"kind":"chicken","x":34,"y":51},
    "w2,13:0": {"kind":"cow","x":10,"y":52},
    "w2,13:1": {"kind":"cow","x":8,"y":55},
    "w13,13:0": {"kind":"chicken","x":53,"y":52},
    "w13,13:1": {"kind":"chicken","x":54,"y":55},
    "w2,14:0": {"kind":"pig","x":9,"y":56},
    "w2,14:1": {"kind":"pig","x":8,"y":59}
  }
}
$farming$::jsonb
$fn$;

-- ---------------------------------------------------------------------------
-- Schema. All three sit on the island row, so its lock and Realtime feed cover them.
-- ---------------------------------------------------------------------------
-- "x,y" -> server ms the tile stays watered until
alter table public.islands add column if not exists farmland jsonb not null default '{}';
-- "x,y" -> {"kind", "grown": full-speed seconds banked, "since": server ms}
alter table public.islands add column if not exists crops jsonb not null default '{}';
-- id -> {"kind","x","y","born","love","breed","happy","since","held"}; only touched animals
alter table public.islands add column if not exists animals jsonb not null default '{}';

-- 6 tells the game that this file has run
alter table public.islands alter column map_version set default 6;
-- caches opened before farming owe their seeds; the version makes this happen once
update public.islands i set
    resources = isla_add(i.resources, coalesce((
      select jsonb_object_agg(k, n) from (
        select l.key as k, sum(l.value::int) as n
        from jsonb_array_elements_text(i.looted_pois) p,
             jsonb_each_text(isla_config()->'pois'->p->'loot') l
        where l.key in ('carrot', 'potato', 'pumpkinSeeds', 'melonSeeds')
        group by l.key) owed), '{}'::jsonb), 1),
    map_version = 6
  where i.map_version = 5;

-- ---------------------------------------------------------------------------
-- Internal helpers
-- ---------------------------------------------------------------------------
create or replace function public.isla_is_water(p_x int, p_y int) returns boolean
language sql immutable set search_path = public as $$
  select p_x between 0 and 63 and p_y between 0 and 63
    and substr(isla_config()->'terrain'->>p_y, p_x + 1, 1) in ('o', 'u')
$$;

create or replace function public.isla_plot_open(p_island uuid, p_x int, p_y int) returns boolean
language sql stable security definer set search_path = public as $$
  select p_x between 0 and 63 and p_y between 0 and 63
    and unlocked_plots ? ((p_x / 4) || ',' || (p_y / 4))
  from islands where id = p_island
$$;

-- isGrassTile in farming.ts: where wild tall grass grows until cut
create or replace function public.isla_grass_tile(p_x int, p_y int) returns boolean
language sql immutable set search_path = public as $$
  select p_x between 0 and 63 and p_y between 0 and 63
    and substr(isla_config()->'terrain'->>p_y, p_x + 1, 1) = 'g'
    and substr(isla_config()->'objects'->>p_y, p_x + 1, 1) = '.'
    and not isla_on_poi(p_x, p_y)
    and ((p_x / 2) * 7 + (p_y / 2) * 13) % 5 < 2
    and (p_x + p_y) % 3 <> 0
$$;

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
    and not (
      p_x >= (v_site->>'x')::int and p_x < (v_site->>'x')::int + (v_site->>'size')::int
      and p_y >= (v_site->>'y')::int and p_y < (v_site->>'y')::int + (v_site->>'size')::int)
    and not exists (select 1 from island_decor where island_id = p_island and grid_x = p_x and grid_y = p_y);
end $$;

create or replace function public.isla_near_water(p_island uuid, p_x int, p_y int) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
      select 1 from
        generate_series(-(r.v), r.v) dx, generate_series(-(r.v), r.v) dy
      where isla_is_water(p_x + dx, p_y + dy))
    or exists (
      select 1 from island_decor
      where island_id = p_island and item_key = 'stone_well'
        and greatest(abs(grid_x - p_x), abs(grid_y - p_y)) <= r.v)
  from (select (isla_farming_config()->>'waterRange')::int as v) r
$$;

-- cropProgress in farm.ts: full-speed seconds grown by p_now
create or replace function public.isla_crop_progress(p_island uuid, p_key text, p_now bigint)
returns numeric language plpgsql stable security definer set search_path = public as $$
declare
  c jsonb := isla_farming_config();
  v islands;
  v_crop jsonb;
  v_since bigint;
  v_elapsed numeric;
  v_wet numeric;
  v_x int := split_part(p_key, ',', 1)::int;
  v_y int := split_part(p_key, ',', 2)::int;
begin
  select * into v from islands where id = p_island;
  v_crop := v.crops->p_key;
  v_since := (v_crop->>'since')::bigint;
  v_elapsed := greatest(0, p_now - v_since);
  v_wet := case when isla_near_water(p_island, v_x, v_y) then v_elapsed
    else least(v_elapsed, greatest(0, coalesce((v.farmland->>p_key)::bigint, 0) - v_since)) end;
  return least(
    (c->'crops'->(v_crop->>'kind')->>'seconds')::numeric,
    (v_crop->>'grown')::numeric + (v_wet + (v_elapsed - v_wet) * (c->>'drySpeed')::numeric) / 1000);
end $$;

-- Banks growth before a speed changes. p_extra adds Together Mode's share, in seconds.
create or replace function public.isla_settle_crops(p_island uuid, p_extra numeric default 0) returns void
language plpgsql security definer set search_path = public as $$
declare
  c jsonb := isla_farming_config();
  v islands;
  r record;
  v_now bigint := isla_ms(now());
  v_wet boolean;
  v_grown numeric;
  v_crops jsonb;
begin
  select * into v from islands where id = p_island;
  v_crops := v.crops;
  for r in select key, value from jsonb_each(v.crops) loop
    v_grown := isla_crop_progress(p_island, r.key, v_now);
    if p_extra > 0 then
      v_wet := coalesce((v.farmland->>r.key)::bigint, 0) > v_now
        or isla_near_water(p_island, split_part(r.key, ',', 1)::int, split_part(r.key, ',', 2)::int);
      v_grown := least((c->'crops'->(r.value->>'kind')->>'seconds')::numeric,
        v_grown + p_extra * case when v_wet then 1 else (c->>'drySpeed')::numeric end);
    end if;
    v_crops := v_crops || jsonb_build_object(r.key,
      r.value || jsonb_build_object('grown', v_grown, 'since', v_now));
  end loop;
  update islands set crops = v_crops where id = p_island;
end $$;

-- A Stone Well set down, moved or lifted changes how fast nearby crops grow
create or replace function public.isla_well_changed() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    if new.item_key = 'stone_well' then perform isla_settle_crops(new.island_id); end if;
    return new;
  end if;
  if old.item_key = 'stone_well' then perform isla_settle_crops(old.island_id); end if;
  if tg_op = 'DELETE' then return old; end if;
  return new;
end $$;
drop trigger if exists isla_well_changed on public.island_decor;
create trigger isla_well_changed before insert or update or delete on public.island_decor
  for each row execute function public.isla_well_changed();

-- animalsOf in farm.ts: wild ones on open plots, overridden by what has happened to them
create or replace function public.isla_animals(p_island uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce((
      select jsonb_object_agg(w.key, w.value || '{"born":0,"love":0,"breed":0,"happy":0,"since":0,"held":0}')
      from jsonb_each(isla_farming_config()->'wild') w
      where i.unlocked_plots ? (((w.value->>'x')::int / 4) || ',' || ((w.value->>'y')::int / 4))
    ), '{}'::jsonb) || i.animals
  from islands i where i.id = p_island
$$;

create or replace function public.isla_is_baby(a jsonb, p_now bigint) returns boolean
language sql immutable set search_path = public as $$
  select (a->>'born')::bigint > 0
    and p_now < (a->>'born')::bigint + (isla_farming_config()->>'growUpMs')::bigint
$$;

create or replace function public.isla_produce(a jsonb, p_now bigint) returns int
language sql immutable set search_path = public as $$
  select case when isla_is_baby(a, p_now) then 0 else
    least((c->>'produceMax')::int,
      (a->>'held')::int + (greatest(0, least(p_now, (a->>'happy')::bigint) - (a->>'since')::bigint)
        / (c->>'produceMs')::bigint)::int) end
  from (select isla_farming_config() as c) x
$$;

-- Two fed adults of a kind close together make a baby; both then rest
create or replace function public.isla_breed(p_island uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  c jsonb := isla_farming_config();
  v_all jsonb := isla_animals(p_island);
  v_now bigint := isla_ms(now());
  v_range int := (c->>'breedRange')::int;
  v_count int;
  v_id text;
  v_mate text;
  a jsonb;
  v_rest jsonb;
begin
  select count(*) into v_count from jsonb_object_keys(v_all);
  for v_id in select k from jsonb_object_keys(v_all) k order by k collate "C" loop
    a := v_all->v_id;
    continue when v_count >= (c->>'maxAnimals')::int
      or (a->>'love')::bigint <= v_now or (a->>'breed')::bigint > v_now or isla_is_baby(a, v_now);
    v_mate := null;
    select o.key into v_mate from jsonb_each(v_all) o
      where o.key <> v_id and o.value->>'kind' = a->>'kind'
        and (o.value->>'love')::bigint > v_now and (o.value->>'breed')::bigint <= v_now
        and not isla_is_baby(o.value, v_now)
        and greatest(abs((o.value->>'x')::int - (a->>'x')::int), abs((o.value->>'y')::int - (a->>'y')::int)) <= v_range
      order by o.key collate "C" limit 1;
    continue when v_mate is null;
    v_rest := jsonb_build_object('love', 0, 'breed', v_now + (c->>'breedCooldownMs')::bigint);
    v_all := v_all || jsonb_build_object(v_id, a || v_rest, v_mate, (v_all->v_mate) || v_rest);
    update islands set animals = animals || jsonb_build_object(
        v_id, v_all->v_id,
        v_mate, v_all->v_mate,
        'b' || v_now || ':' || v_id, jsonb_build_object('kind', a->>'kind', 'x', a->'x', 'y', a->'y',
          'born', v_now, 'love', 0, 'breed', 0, 'happy', 0, 'since', 0, 'held', 0))
      where id = p_island;
    v_count := v_count + 1;
  end loop;
end $$;

-- 003's rule; tilled soil is taken too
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
    and not (
      p_x >= (v_site->>'x')::int and p_x < (v_site->>'x')::int + (v_site->>'size')::int
      and p_y >= (v_site->>'y')::int and p_y < (v_site->>'y')::int + (v_site->>'size')::int)
    and not exists (
      select 1 from island_decor
      where island_id = p_island and grid_x = p_x and grid_y = p_y
        and id is distinct from p_moving);
end $$;

-- 003's state, plus farmland, crops and animals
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
        'item_key', d.item_key, 'category', d.category, 'grid_x', d.grid_x, 'grid_y', d.grid_y, 'rot', d.rot)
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
-- RPCs
-- ---------------------------------------------------------------------------
-- 001's heartbeat; while together, crops also get their second share of growth
create or replace function public.heartbeat(p_active boolean default true) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_island islands := isla_lock_island();
  v_seconds double precision;
begin
  update player_profiles set last_seen_at = case when p_active then now() end where id = auth.uid();
  if isla_together(v_island.id) then
    v_seconds := least(45, greatest(0, extract(epoch from now() - coalesce(v_island.together_at, now()))));
    update island_helpers set banked = banked + rate_per_hour * v_seconds / 3600
      where island_id = v_island.id;
    if v_seconds > 0 and v_island.crops <> '{}' then
      perform isla_settle_crops(v_island.id,
        v_seconds::numeric * ((isla_farming_config()->>'togetherSpeed')::numeric - 1));
    end if;
    update islands set together_at = now(), together_since = coalesce(together_since, now())
      where id = v_island.id;
  elsif v_island.together_at is not null then
    update islands set together_at = null, together_since = null where id = v_island.id;
  end if;
  return isla_state(v_island.id);
end $$;

-- applyChore in farm.ts
create or replace function public.farm_tile(p_op text, p_x int, p_y int, p_kind text default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_island islands := isla_lock_island();
  c jsonb := isla_farming_config();
  r jsonb := isla_resource_config();
  v_key text := p_x || ',' || p_y;
  v_now bigint := isla_ms(now());
  v_crop jsonb;
  v_def jsonb;
  v_drop jsonb := '{}';
  v_range record;
  v_roll int;
  v_stages int;
  v_seconds numeric;
  v_at bigint;
begin
  if p_x is null or p_y is null or not isla_plot_open(v_island.id, p_x, p_y) then
    raise exception 'NOT_ALLOWED';
  end if;
  v_crop := v_island.crops->v_key;
  v_def := c->'crops'->(v_crop->>'kind');

  if p_op = 'cutGrass' then
    if not isla_has_grass(v_island.id, p_x, p_y) then raise exception 'NOT_ALLOWED'; end if;
    v_roll := (p_x * 37 + p_y * 91) % 100;
    v_drop := case
      when v_roll < 50 or coalesce((v_island.resources->>'wheatSeeds')::int, 0) = 0 then '{"wheatSeeds":1}'
      when v_roll < 56 then '{"carrot":1}'
      when v_roll < 62 then '{"potato":1}'
      when v_roll < 66 then '{"pumpkinSeeds":1}'
      when v_roll < 70 then '{"melonSeeds":1}'
      else '{}' end::jsonb;
    update islands set depleted = depleted || to_jsonb(v_key), resources = isla_add(resources, v_drop, 1)
      where id = v_island.id;

  elsif p_op = 'till' then
    if coalesce((v_island.resources->>'hoe')::int, 0) < 1
       or substr(isla_config()->'terrain'->>p_y, p_x + 1, 1) not in ('g', 'h')
       or not isla_can_place(v_island.id, p_x, p_y)
       or isla_has_grass(v_island.id, p_x, p_y) then
      raise exception 'NOT_ALLOWED';
    end if;
    update islands set farmland = farmland || jsonb_build_object(v_key, 0) where id = v_island.id;

  elsif p_op = 'untill' then
    if coalesce((v_island.resources->>'hoe')::int, 0) < 1 or not v_island.farmland ? v_key or v_crop is not null then
      raise exception 'NOT_ALLOWED';
    end if;
    update islands set farmland = farmland - v_key where id = v_island.id;

  elsif p_op = 'water' then
    if coalesce((v_island.resources->>'wateringCan')::int, 0) < 1 or not v_island.farmland ? v_key then
      raise exception 'NOT_ALLOWED';
    end if;
    perform isla_settle_crops(v_island.id);
    update islands set farmland = farmland || jsonb_build_object(v_key, v_now + (c->>'wateredMs')::bigint)
      where id = v_island.id;

  elsif p_op = 'sow' then
    if not v_island.farmland ? v_key or v_crop is not null or p_kind is null or not c->'crops' ? p_kind then
      raise exception 'NOT_ALLOWED';
    end if;
    perform isla_pay(v_island.id, jsonb_build_object(c->'crops'->p_kind->>'seed', 1));
    update islands set crops = crops || jsonb_build_object(v_key,
        jsonb_build_object('kind', p_kind, 'grown', 0, 'since', v_now))
      where id = v_island.id;

  elsif p_op = 'harvest' then
    -- two seconds of grace for the network
    if v_crop is null
       or isla_crop_progress(v_island.id, v_key, v_now + 2000) < (v_def->>'seconds')::numeric then
      raise exception 'NOT_ALLOWED';
    end if;
    for v_range in select key, (value->>0)::int as low, (value->>1)::int as high
                   from jsonb_each(v_def->'yields') loop
      v_drop := v_drop || jsonb_build_object(v_range.key,
        v_range.low + ((p_x + p_y + v_now / 1000) % (v_range.high - v_range.low + 1)));
    end loop;
    update islands set crops = crops - v_key, resources = isla_add(resources, v_drop, 1)
      where id = v_island.id;

  elsif p_op = 'fertilize' then
    perform isla_pay(v_island.id, '{"compost": 1}');
    v_stages := 1 + ((p_x + p_y + v_now / 1000) % 2);
    if v_crop is not null then
      v_seconds := (v_def->>'seconds')::numeric;
      if isla_crop_progress(v_island.id, v_key, v_now) >= v_seconds then raise exception 'NOT_ALLOWED'; end if;
      update islands set crops = jsonb_set(crops, array[v_key], v_crop || jsonb_build_object(
          'grown', least(v_seconds, isla_crop_progress(v_island.id, v_key, v_now)
            + v_stages * v_seconds / ((c->>'cropStages')::int - 1)),
          'since', v_now))
        where id = v_island.id;
    else
      -- a sapling or shoot has three looks, so a stage is half its time
      v_crop := v_island.planted->v_key;
      v_seconds := (r->'crops'->(v_crop->>'kind')->>'seconds')::numeric;
      v_at := (v_crop->>'at')::bigint;
      if v_crop is null or v_now >= v_at + v_seconds * 1000 then raise exception 'NOT_ALLOWED'; end if;
      update islands set planted = jsonb_set(planted, array[v_key, 'at'],
          to_jsonb(v_at - (v_stages * v_seconds * 500)::bigint))
        where id = v_island.id;
    end if;

  else
    raise exception 'NOT_ALLOWED';
  end if;
  update islands set updated_at = now() where id = v_island.id;
  return isla_state(v_island.id);
end $$;

create or replace function public.farm_craft(p_id text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_island islands := isla_lock_island();
  v_recipe jsonb := isla_farming_config()->'recipes'->p_id;
begin
  if v_recipe is null or ((v_recipe->>'once')::boolean and exists (
      select 1 from jsonb_object_keys(v_recipe->'output') k
      where coalesce((v_island.resources->>k)::int, 0) > 0)) then
    raise exception 'NOT_ALLOWED';
  end if;
  perform isla_pay(v_island.id, v_recipe->'cost');
  update islands set resources = isla_add(resources, v_recipe->'output', 1), updated_at = now()
    where id = v_island.id;
  return isla_state(v_island.id);
end $$;

-- Like gathering, the server cannot see where the animal is, so it trusts the tile on open land
create or replace function public.feed_animal(p_id text, p_food text, p_x int, p_y int) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_island islands := isla_lock_island();
  c jsonb := isla_farming_config();
  a jsonb := isla_animals(v_island.id)->p_id;
  v_now bigint := isla_ms(now());
begin
  if a is null or isla_is_baby(a, v_now) or (a->>'love')::bigint > v_now
     or p_food is null or not c->'animals'->(a->>'kind')->'foods' ? p_food
     or p_x is null or p_y is null
     or not isla_plot_open(v_island.id, p_x, p_y) or isla_is_water(p_x, p_y) then
    raise exception 'NOT_ALLOWED';
  end if;
  perform isla_pay(v_island.id, jsonb_build_object(p_food, 1));
  update islands set animals = animals || jsonb_build_object(p_id, a || jsonb_build_object(
      'x', p_x, 'y', p_y, 'held', isla_produce(a, v_now), 'since', v_now,
      'happy', v_now + (c->>'happyMs')::bigint, 'love', v_now + (c->>'loveMs')::bigint)),
    updated_at = now()
    where id = v_island.id;
  perform isla_breed(v_island.id);
  return isla_state(v_island.id);
end $$;

create or replace function public.collect_animal(p_id text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_island islands := isla_lock_island();
  a jsonb := isla_animals(v_island.id)->p_id;
  v_now bigint := isla_ms(now());
  v_count int := case when a is null then 0 else isla_produce(a, v_now + 2000) end;
begin
  if v_count < 1 then raise exception 'NOT_ALLOWED'; end if;
  update islands set
    resources = isla_add(resources, isla_farming_config()->'animals'->(a->>'kind')->'drop', v_count),
    animals = animals || jsonb_build_object(p_id, a || jsonb_build_object('held', 0, 'since', v_now)),
    updated_at = now()
  where id = v_island.id;
  return isla_state(v_island.id);
end $$;

create or replace function public.herd_animals(p_moves jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_island islands := isla_lock_island();
  v_all jsonb := isla_animals(v_island.id);
  m jsonb;
  v_x int;
  v_y int;
begin
  if p_moves is null or jsonb_typeof(p_moves) <> 'array'
     or jsonb_array_length(p_moves) > (isla_farming_config()->>'maxAnimals')::int then
    raise exception 'NOT_ALLOWED';
  end if;
  for m in select * from jsonb_array_elements(p_moves) loop
    v_x := (m->>'x')::int;
    v_y := (m->>'y')::int;
    continue when v_x is null or v_y is null or not coalesce(v_all ? (m->>'id'), false)
      or not isla_plot_open(v_island.id, v_x, v_y) or isla_is_water(v_x, v_y);
    update islands set animals = animals || jsonb_build_object(
        m->>'id', (v_all->(m->>'id')) || jsonb_build_object('x', v_x, 'y', v_y)),
      updated_at = now()
      where id = v_island.id;
  end loop;
  perform isla_breed(v_island.id);
  return isla_state(v_island.id);
end $$;

-- ---------------------------------------------------------------------------
-- Function privileges
-- ---------------------------------------------------------------------------
revoke execute on function
  public.isla_plot_open(uuid, int, int),
  public.isla_has_grass(uuid, int, int),
  public.isla_near_water(uuid, int, int),
  public.isla_crop_progress(uuid, text, bigint),
  public.isla_settle_crops(uuid, numeric),
  public.isla_well_changed(),
  public.isla_animals(uuid),
  public.isla_breed(uuid),
  public.isla_can_place(uuid, int, int, uuid),
  public.isla_state(uuid)
  from public, anon, authenticated;
revoke execute on function
  public.isla_farming_config(),
  public.isla_is_water(int, int),
  public.isla_grass_tile(int, int),
  public.isla_is_baby(jsonb, bigint),
  public.isla_produce(jsonb, bigint)
  from public, anon;

revoke execute on function
  public.heartbeat(boolean),
  public.farm_tile(text, int, int, text),
  public.farm_craft(text),
  public.feed_animal(text, text, int, int),
  public.collect_animal(text),
  public.herd_animals(jsonb)
  from public, anon;
grant execute on function
  public.heartbeat(boolean),
  public.farm_tile(text, int, int, text),
  public.farm_craft(text),
  public.feed_animal(text, text, int, int),
  public.collect_animal(text),
  public.herd_animals(jsonb)
  to authenticated;
