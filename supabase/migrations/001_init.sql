-- Isla: closed two-player schema, RLS and atomic RPCs.
-- Then run 002_world_and_cabin.sql and 003_resources.sql, and again every time this file is run again.
-- Safe to run again: every statement is guarded. Paste the whole file into the Supabase SQL Editor.

-- ---------------------------------------------------------------------------
-- Economy and map constants. They mirror src/game/config/{economy,mapLayout}.ts,
-- and `npm test` fails when the two drift apart.
-- ---------------------------------------------------------------------------
create or replace function public.isla_config() returns jsonb
language sql immutable set search_path = public as $fn$
select $config$
{
  "starterPlots": ["7,7", "8,7", "7,8", "8,8"],
  "terrain": [
    "oooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooo",
    "ooooouuuuuuuuuoooooooooooooooooooooooooooooooooooooooooooooooooo",
    "oooouuuuuuuuuuuuooooooooooooooooooooooooooooooooooouuuuuuuuooooo",
    "ooouuuusssssuuuuuooooooooooooooooooooooooooooooooouuuuuuuuuuoooo",
    "ooouuussvvvsssuuuuooooooooooooooooooooooooooooooouuuussssuuuuooo",
    "oouuussvvvvvvssuuuouuuuuooooooooooooooooooooooooouuusshhssuuuuoo",
    "oouuusvvvvvvvvssuuouuuuuuoooooooouuuuuooooooooooouusshhhhssuuuoo",
    "oouussvvvvvvvvvsuuuuusuuuuooooouuuuuuuuuuuooooooouusgghhhhssuuoo",
    "oouusvvvvvvvvvvsuuuuussuuuoooouuuuusuuuuuuuuooooouusggghhhhsuuoo",
    "ouuusvvvvvvvvvvsuuuussssuuoooouuusssssssuuuuuoooouusgghhhhhsuuuo",
    "ouuusvvvvvvvvvssuuuusvvsuuuoouuussvvvvvsssuuuuooouushhhhhhhsuuuo",
    "ouussvvvvvvvvvsuuuuusvvsuuuuuuuusvvvvvvvvssuuuuouuushhhhhhhssuuo",
    "ouussssvvvvvvvsuuuuusvvssuuuuuussvvvvvvvggssuuuuuuushhhhhssssuuo",
    "ouuuuussvvvssssuuuussvvvssuuuussvvvvvvvvgggssuuuuussssssssuuuuuo",
    "ouuuuuussvssusssuussvvvvvssuussvvvvvvvvgggghssuuusssuuuussuuuuuo",
    "oooouuuusssuuusssssvvvvvvvssssvvvvvvvvvhgggghssssssuuuuuuuuuoooo",
    "ooooouuuuuuuuuusvvvvvvvvvvvvvvvvvvvvvvvhhhggghhhssuuuuuuuuuuoooo",
    "oooooouuuuuuuussvvvvvvvvvvvvvvvvvvvvvvhhhhhhhhhhsuuuuooooooooooo",
    "oooooouuuuuusssvvvvvvvvvvvvvvvvvvvvvvvhhhhhhhhhhsuuuoooooooooooo",
    "ooooouuuuusssvvvvvvvvvvvvvvvvvvvvvvvvhhhhhhhhhhhsuuuoooooooooooo",
    "ooooouuusssvvvvvvvvvvvvvvvvvvvvvvvvvvhhhhhhhhhhhsuuuuooooooooooo",
    "ooooouussvvvvvvvvvvvvvvvvvvvvvvvvvvvhhhhhhhhhhhhssuuuuoooooooooo",
    "oooouuusggvvvvvvvvvvvvvvvvvvvvvvvvvvhhhhhhhhhhhhhssuuuoooooooooo",
    "oooouuusggggvvvvvvvvvvvvvvvvvvvvvvvvhhhhhhhggghhhhssuuuooooooooo",
    "oooouussggggggvvvvvvvvvvgggggggggggggggghhhggghhhhhsuuuooooooooo",
    "oooouusggggggggggvvvvvvvgggggggggggggggghhhggghhhhhssuuooooooooo",
    "oooouusggggggggggggvvvvvgggggggggggggggghhgggghhhhhgsuuooooooooo",
    "oooouusggggggggggggggvvvgggggggggggggggggggggghhhhggsuuooooooooo",
    "oooouusggggggggggggggggggggggggggggggggggggghhhhhhggsuuooooooooo",
    "oooouussggggggggggggggggggggggggggggggggggghhhhhhhggsuuooooooooo",
    "oooouuusssgggggggggggggggggggggggggggggghhhhhhhhhhhgsuuooooooooo",
    "oooouuuuussggggggggggggggggggggggggggggghhhhhhhhhhhhsuuooooooooo",
    "ooooouuuuusggggggggggggggggggggggggggggghhhhhhhhhhhhsuuooooooooo",
    "ooooooouuussgggggggggggggggggggggggggggghhhhhhhhhhhhsuuooooooooo",
    "oooooooouuusgggggggggggggggggggggggggggghhhhhhhhhhggsuuooooooooo",
    "oooooooouuusgggggggggggggggggggggggggggghhhhhhhhhhggsuuooooooooo",
    "ooooooooouusgggggggggggggggggggggggggggghhhhhhhhhgggsuuooooooooo",
    "oooooooouuusgggggggggggggggggggggggggggghhhhhhhhhhggsuuooooooooo",
    "oooooooouuusggggggggggggggggggggggggggggghhggghhhhggsuuooooooooo",
    "oooooooouussgggggggggggggggggggggggggggggggggghhhhhgsuuooooooooo",
    "oooooooouusggggggggggggggggggggggggggggggggggghhhhhgsuuooooooooo",
    "oooooooouusgggggggggggggggggggggggggggggggggggghhhhgsuuooooooooo",
    "oooooooouussgggggggggggggggggggggggggggssssggggghgggsuuooooooooo",
    "oooooooouuusggggggggggggggggggggggggggssuussggggggggsuuooooooooo",
    "oooooooouuusgggggggggggggggggggggggggssuuuussggggggssuuooooooooo",
    "ooooooooouussggggggggggggggggggggggggsuuuuuussggggssuuuooooooooo",
    "ooooooooouuussggggssssssgggggggggggggsuuuuuuusgggssuuuuooooooooo",
    "ooooooooouuuusgggssuuuussggggggggggggsuuuuuuusgggsuuuuoooooooooo",
    "oooouuuuuuuuusggssuuuuuusggggggggggggssuuuuussssssuuuuuuuuuuoooo",
    "ooouuuuuuuuuussssuuuuuuussggggggggggggssuuussgsusssuuuuuuuuuuooo",
    "oouuuussssuusssuuuuuoouuusgggggggggggggsssssgssuusssuuusssuuuuoo",
    "oouuussggsssssuuuuuooouuusgggggggggggggggggggsuuuussssssgssuuuuo",
    "oouussggggggsuuuuoooooouusgggggsssssssssgggggsuuuuusggggggssuuuo",
    "oouusgggggggsuuuooooooouusssssssuuuouuussgggssuuuuusgggggggssuuo",
    "oouusgggggggsuuuooooooouuuuusuuuuuuouuuusssssuuuuuusggggggggsuuo",
    "oouusgggggggsuuuooooooouuuuuuuuuuuooouuuussuuuuuuussggggggggsuuo",
    "oouusgggggggssuuoooooooooouuuuuouuuouuuuuuuuuuuouusgggggggggsuuo",
    "oouussggggggssuuooooooooooooooouuuuouuuuuuuuuooouussgggggggssuuo",
    "oouuussggggssuuuooooooooooooooouuusssuuuoooooooouuussssggsssuuuo",
    "oouuuussggssuuuuooooooooooooooouussgssuuoooooooouuuuuussssuuuuuo",
    "ooouuuussssuuuuoooooooooooooooouusgggsuuooooooooouuuuuuuuuuuuuoo",
    "oooouuuuuuuuuuooooooooooooooooouussgssuuoooooooooooouuuuuuuuoooo",
    "ooooouuuuuuuuoooooooooooooooooouuusssuuuoooooooooooooooooooooooo",
    "ooooooooooooooooooooooooooooooouuuuuuuuuoooooooooooooooooooooooo"
  ],
  "objects": [
    "................................................................",
    "................................................................",
    "................................................................",
    "................................................................",
    "........Q.O..........................................C..........",
    ".........Q.O....................................................",
    ".........O......................................................",
    "........XO...........R..........................................",
    "........RQ...R..........................................C.......",
    ".............OQ......O..................................R.R.....",
    ".....QQ.............R............X......................C.......",
    ".............X.....................................P............",
    "....X.............................O.O.X...............K.........",
    "........Q.Q.O........................O..................P.......",
    ".....................O...R..............................R.......",
    "...................XX..R.............Q.....I..C.................",
    ".................R.......................I...C.I................",
    ".................Q...OX......X.......O..........................",
    "................................O..Q..CR........................",
    "......................O.Q.........O.............................",
    "...............Q.Q....R.........O......CI.......................",
    "...........O................O.......R.......C...................",
    "...........................OOXX....R.K.....KK.I.K...............",
    ".......B........O...O....O.........R.......K..R....P............",
    "......P..B..K.RO.....O...R.....................R................",
    ".............Y..............................C...C...............",
    "......P.....K................B..............C...................",
    "...........K.....K.........P..B..PR..R......K......I............",
    ".........B.....B.....B......P......P...RR.....K..I..............",
    "..........................R.....................................",
    ".............Y.KBB...................R.........RR...............",
    "..............Y......BBY...P........P......K...K.K..............",
    ".............K...B.B.....P.........R.....I.R.I.....K............",
    "..........P....Y....B.....B.P..............R...K.R..............",
    "...............Y....................P...R.....RC................",
    "................BK.K........R......R........I..I...K............",
    "....................Y......B.R...B..P...CR......K...............",
    ".............B...B............P...R.........I...................",
    "...............KK......B......P.................................",
    ".................B.....B....................R.I.....C...........",
    ".....................K..Y..........................K............",
    "...........K......KB..............................I.............",
    "..........B.YB..KB.B.BBY...I....................................",
    ".........................................F...Y......R...........",
    "...........PKY...B..K........P.......P......I...................",
    ".........................P.....P................................",
    "................BY..P.BP..............F.......PP................",
    "..............................P.............F...................",
    "................................................................",
    "..............................Y.........F.F.I...................",
    "........................F.....P....Y.......I.........F..........",
    "......B..........................................F..I...........",
    "......B.B.......................I.......R.........F.............",
    "..............................P..F..............................",
    "......B....B..................F.........................I.......",
    ".....B.K..BB................................F...................",
    ".............................................................F..",
    ".......B........................................................",
    "......PB.B.......................F...F..........................",
    "..........B.....................F...P................F....F.....",
    "........P.......................F...............................",
    "................................................................",
    "................................................................",
    "................................................................"
  ],
  "lighthouseSite": { "x": 36, "y": 28, "size": 2 },
  "lighthousePlot": "9,7",
  "plotCosts": [
    { "wood": 50, "stone": 25 },
    { "wood": 150, "stone": 90 },
    { "wood": 350, "stone": 220 },
    { "wood": 650, "stone": 450, "planks": 20, "cutStone": 10 },
    { "wood": 1100, "stone": 800, "planks": 45, "cutStone": 30 },
    { "wood": 1800, "stone": 1300, "planks": 80, "cutStone": 60 },
    { "wood": 2800, "stone": 2000, "planks": 130, "cutStone": 100 }
  ],
  "helpers": {
    "timber": { "resource": "wood", "rates": [30, 41, 55, 74, 100], "hire": { "wood": 20, "stone": 10 }, "upgrade": { "planks": 4, "cutStone": 2 } },
    "crab": { "resource": "stone", "rates": [25, 34, 46, 62, 84], "hire": { "wood": 30 }, "upgrade": { "planks": 2, "cutStone": 4 } }
  },
  "recipes": {
    "planks": { "station": "sawmill", "input": { "wood": 10 }, "output": { "planks": 2 }, "seconds": 30 },
    "cutStone": { "station": "kiln", "input": { "stone": 10 }, "output": { "cutStone": 2 }, "seconds": 30 }
  },
  "craftSlots": 2,
  "items": {
    "sawmill": { "category": "station", "unique": true, "cost": {} },
    "kiln": { "category": "station", "unique": true, "cost": {} },
    "workbench": { "category": "station", "unique": true, "cost": {} },
    "signboard": { "category": "station", "unique": true, "cost": {} },
    "harvest_chest": { "category": "station", "unique": true, "cost": {} },
    "lantern": { "category": "station", "unique": false, "cost": { "planks": 2, "cutStone": 2 } },
    "wood_path": { "category": "decor", "unique": false, "cost": { "wood": 2 } },
    "stone_path": { "category": "decor", "unique": false, "cost": { "stone": 2 } },
    "woven_rug": { "category": "decor", "unique": false, "cost": { "wood": 5, "planks": 1 } },
    "fence_gate": { "category": "decor", "unique": false, "cost": { "wood": 6 } },
    "stone_well": { "category": "decor", "unique": false, "cost": { "stone": 20, "planks": 5 } },
    "crop_sign": { "category": "decor", "unique": false, "cost": { "wood": 4, "woodenStakes": 2 } },
    "wooden_fence": { "category": "decor", "unique": false, "cost": { "wood": 4 } },
    "flower_bed": { "category": "decor", "unique": false, "cost": { "wood": 6, "stone": 2 } },
    "wood_bench": { "category": "decor", "unique": false, "cost": { "planks": 2 } },
    "campfire": { "category": "decor", "unique": false, "cost": { "wood": 10, "stone": 5 } },
    "captains_wheel": { "category": "decor", "unique": false, "cost": { "planks": 4 }, "blueprint": true },
    "amphora": { "category": "decor", "unique": false, "cost": { "cutStone": 4 }, "blueprint": true },
    "relic_idol": { "category": "decor", "unique": false, "cost": { "planks": 2, "cutStone": 6 }, "blueprint": true }
  },
  "stationSpots": { "sawmill": { "x": 29, "y": 30 }, "kiln": { "x": 29, "y": 32 }, "workbench": { "x": 34, "y": 30 }, "signboard": { "x": 31, "y": 29 }, "harvest_chest": { "x": 32, "y": 29 } },
  "toolStats": [{ "damage": 1, "yield": 1 }, { "damage": 2, "yield": 1.5 }, { "damage": 3, "yield": 2 }],
  "toolCosts": {
    "axe": [{ "planks": 6, "cutStone": 4 }, { "planks": 14, "cutStone": 10 }],
    "pickaxe": [{ "planks": 4, "cutStone": 6 }, { "planks": 10, "cutStone": 14 }]
  },
  "lighthouse": [{ "planks": 15, "cutStone": 10 }, { "planks": 35, "cutStone": 30 }, { "planks": 60, "cutStone": 50, "fish": 20 }],
  "chestHours": [8, 12, 16, 24],
  "signMax": 140,
  "geodeReward": { "stone": 30, "heartGems": 3 },
  "pois": {
    "crate_southwest": { "kind": "shipwreck_crate", "x": 14, "y": 50, "w": 1, "h": 1, "loot": { "planks": 12, "cutStone": 6, "carrot": 4 }, "blueprint": "captains_wheel" },
    "crate_southeast": { "kind": "shipwreck_crate", "x": 50, "y": 49, "w": 1, "h": 1, "loot": { "planks": 15, "fish": 10, "melonSeeds": 4 } },
    "crate_islet": { "kind": "shipwreck_crate", "x": 34, "y": 61, "w": 1, "h": 1, "loot": { "planks": 30, "cutStone": 30, "heartGems": 5 } },
    "crate_northeast": { "kind": "shipwreck_crate", "x": 49, "y": 16, "w": 1, "h": 1, "loot": { "planks": 10, "cutStone": 14, "potato": 4 } },
    "chest_ridge": { "kind": "ancient_chest", "x": 14, "y": 12, "w": 1, "h": 1, "loot": { "cutStone": 25, "heartGems": 3 } },
    "chest_highlands": { "kind": "ancient_chest", "x": 52, "y": 32, "w": 1, "h": 1, "loot": { "cutStone": 20, "heartGems": 2, "pumpkinSeeds": 4 }, "blueprint": "amphora" },
    "chest_woods": { "kind": "ancient_chest", "x": 11, "y": 36, "w": 1, "h": 1, "loot": { "planks": 25, "heartGems": 2, "pumpkinSeeds": 4 } },
    "barrel_west": { "kind": "supply_barrel", "x": 17, "y": 28, "w": 1, "h": 1, "loot": { "wood": 60, "fish": 8, "carrot": 4 } },
    "barrel_east": { "kind": "supply_barrel", "x": 47, "y": 40, "w": 1, "h": 1, "loot": { "stone": 60, "cutStone": 6, "potato": 4 } },
    "barrel_south": { "kind": "supply_barrel", "x": 25, "y": 52, "w": 1, "h": 1, "loot": { "wood": 40, "fish": 15, "melonSeeds": 4, "potato": 2 } },
    "barrel_north": { "kind": "supply_barrel", "x": 28, "y": 15, "w": 1, "h": 1, "loot": { "wood": 40, "stone": 40 } },
    "relic_north": { "kind": "relic_pedestal", "x": 34, "y": 9, "w": 1, "h": 1, "loot": { "cutStone": 15, "heartGems": 4 } },
    "relic_starlight": { "kind": "relic_pedestal", "x": 7, "y": 8, "w": 1, "h": 1, "loot": { "heartGems": 6 }, "blueprint": "relic_idol" },
    "relic_atoll": { "kind": "relic_pedestal", "x": 54, "y": 54, "w": 1, "h": 1, "loot": { "planks": 20, "heartGems": 4 } },
    "tower_highlands": { "kind": "watchtower", "x": 46, "y": 25, "w": 2, "h": 2, "cost": { "planks": 30, "cutStone": 30 } },
    "tower_woods": { "kind": "watchtower", "x": 14, "y": 36, "w": 2, "h": 2, "cost": { "planks": 30, "cutStone": 30 } },
    "waystone_west": { "kind": "waystone", "x": 21, "y": 23, "w": 1, "h": 1, "cost": { "planks": 5, "cutStone": 15 } },
    "waystone_north": { "kind": "waystone", "x": 30, "y": 18, "w": 1, "h": 1, "cost": { "planks": 5, "cutStone": 15 } },
    "waystone_east": { "kind": "waystone", "x": 46, "y": 35, "w": 1, "h": 1, "cost": { "planks": 5, "cutStone": 15 } },
    "windmill_meadow": { "kind": "windmill", "x": 21, "y": 44, "w": 2, "h": 2, "cost": { "planks": 40, "cutStone": 15 } },
    "windmill_highlands": { "kind": "windmill", "x": 44, "y": 30, "w": 2, "h": 2, "cost": { "planks": 40, "cutStone": 15 } },
    "pier_lagoon": { "kind": "old_pier", "x": 44, "y": 50, "w": 2, "h": 2, "cost": { "wood": 100, "planks": 25 } },
    "bridge_south": { "kind": "bridge", "x": 35, "y": 53, "w": 1, "h": 5, "cost": { "wood": 80, "planks": 30, "cutStone": 10 } }
  },
  "windmillBonus": 0.25,
  "watchtowerRadius": 1
}
$config$::jsonb
$fn$;

-- Removes pictographs, flags, skin tones, keycaps and joiners (the game has no emojis)
create or replace function public.isla_clean_text(p_text text) returns text
language sql immutable set search_path = public as $$
  select regexp_replace(
    coalesce(p_text, ''),
    '[\u00A9\u00AE\u200D\u203C\u2049\u20E3\u2122\u2139\u2194-\u21AA\u231A-\u23FF\u24C2\u25AA-\u27BF\u2934\u2935\u2B00-\u2BFF\u3030\u303D\u3297\u3299\uFE0F\U0001F000-\U0001FAFF\U000E0020-\U000E007F]',
    '', 'g')
$$;

create or replace function public.isla_valid_avatar(p jsonb) returns boolean
language sql immutable set search_path = public as $$
  select jsonb_typeof(p) = 'object'
    and p - 'body' - 'tint' - 'hat' = '{}'::jsonb
    and coalesce(p->>'body' in ('male', 'female'), false)
    and coalesce(p->>'tint' in ('coral', 'lagoon', 'palm', 'hibiscus'), false)
    and coalesce(p->>'hat' in ('none', 'sun_hat', 'beanie'), false)
$$;

create or replace function public.isla_ms(p timestamptz) returns bigint
language sql immutable set search_path = public as $$
  select (extract(epoch from p) * 1000)::bigint
$$;

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------
create table if not exists public.player_profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  username text not null unique,
  display_name text not null check (display_name ~ '^[A-Za-z0-9 _-]{1,16}$'),
  avatar_config jsonb not null default '{"body": "male", "tint": "coral", "hat": "none"}'
    check (public.isla_valid_avatar(avatar_config)),
  stats jsonb not null default '{}',
  last_seen_at timestamptz
);

create table if not exists public.islands (
  id uuid primary key default gen_random_uuid(),
  player1_id uuid not null unique references auth.users (id),
  player2_id uuid not null unique references auth.users (id),
  resources jsonb not null default '{"wood": 0, "stone": 0, "fish": 0, "planks": 0, "cutStone": 0, "heartGems": 0}',
  unlocked_plots jsonb not null default '["7,7", "8,7", "7,8", "8,8"]',
  tools jsonb not null default '{"axe": 1, "pickaxe": 1}',
  landmarks jsonb not null default '{"lighthouse": 0}',
  signboard_note text not null default '',
  signboard_author text,
  signboard_updated_at timestamptz,
  updated_at timestamptz not null default now(),
  -- Together Mode bookkeeping, all stamped by the server
  together_since timestamptz,
  together_at timestamptz,
  coop_event jsonb,
  last_event_at timestamptz,
  -- lets the localhost test button skip the geode cooldown
  allow_dev_events boolean not null default false,
  -- 3 is the 64x64 world with map POIs; older rows are upgraded once, below
  map_version int not null default 3,
  looted_pois jsonb not null default '[]',
  repaired_pois jsonb not null default '[]',
  unlocked_blueprints jsonb not null default '[]',
  check (player1_id <> player2_id)
);

create table if not exists public.island_helpers (
  id uuid primary key default gen_random_uuid(),
  island_id uuid not null references public.islands (id) on delete cascade,
  helper_type text not null check (helper_type in ('timber', 'crab')),
  tier int not null check (tier between 1 and 5),
  rate_per_hour int not null,
  max_capacity int not null,
  -- loot earned before the last rate change, so a new rate never applies to past hours
  banked double precision not null default 0,
  last_collected_at timestamptz not null default now(),
  unique (island_id, helper_type)
);

create table if not exists public.island_crafting_queue (
  id uuid primary key default gen_random_uuid(),
  island_id uuid not null references public.islands (id) on delete cascade,
  station_type text not null check (station_type in ('sawmill', 'kiln')),
  recipe_key text not null,
  slot int not null,
  started_at timestamptz not null default now(),
  completes_at timestamptz not null,
  unique (island_id, station_type, slot)
);

create table if not exists public.island_decor (
  id uuid primary key default gen_random_uuid(),
  island_id uuid not null references public.islands (id) on delete cascade,
  item_key text not null,
  category text not null check (category in ('station', 'decor')),
  grid_x int not null check (grid_x between 0 and 63),
  grid_y int not null check (grid_y between 0 and 63),
  placed_at timestamptz not null default now(),
  unique (island_id, grid_x, grid_y)
);

create unique index if not exists island_decor_one_station
  on public.island_decor (island_id, item_key)
  where item_key in ('sawmill', 'kiln', 'workbench');

-- ---------------------------------------------------------------------------
-- Upgrade from the 16x16 island: it now sits in the middle of the 64x64 world, 24 tiles
-- (6 plots) further across and down. Runs once; a second run finds nothing to move.
-- ---------------------------------------------------------------------------
alter table public.islands add column if not exists map_version int not null default 1;
alter table public.islands alter column map_version set default 3;
alter table public.islands
  add column if not exists looted_pois jsonb not null default '[]',
  add column if not exists repaired_pois jsonb not null default '[]',
  add column if not exists unlocked_blueprints jsonb not null default '[]';
alter table public.islands
  alter column unlocked_plots set default '["7,7", "8,7", "7,8", "8,8"]';
alter table public.island_decor drop constraint if exists island_decor_grid_x_check;
alter table public.island_decor drop constraint if exists island_decor_grid_y_check;
alter table public.island_decor
  add constraint island_decor_grid_x_check check (grid_x between 0 and 63),
  add constraint island_decor_grid_y_check check (grid_y between 0 and 63);

update public.island_decor d set grid_x = d.grid_x + 24, grid_y = d.grid_y + 24
  from public.islands i where i.id = d.island_id and i.map_version = 1;
update public.islands set
    unlocked_plots = (
      select jsonb_agg((split_part(p, ',', 1)::int + 6) || ',' || (split_part(p, ',', 2)::int + 6))
      from jsonb_array_elements_text(unlocked_plots) p),
    coop_event = null,
    map_version = 2
  where map_version = 1;

-- ---------------------------------------------------------------------------
-- Membership and Row-Level Security
-- ---------------------------------------------------------------------------
-- SECURITY DEFINER so the policy on islands can use it without recursing into itself
create or replace function public.is_island_member(p_island_id uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select auth.uid() is not null and exists (
    select 1 from islands
    where id = p_island_id and auth.uid() in (player1_id, player2_id)
  )
$$;

alter table public.player_profiles enable row level security;
alter table public.islands enable row level security;
alter table public.island_helpers enable row level security;
alter table public.island_crafting_queue enable row level security;
alter table public.island_decor enable row level security;

-- Clients may only read. The one exception is their own display name and avatar.
revoke all on public.player_profiles, public.islands, public.island_helpers,
  public.island_crafting_queue, public.island_decor from public, anon, authenticated;
grant select on public.player_profiles, public.islands, public.island_helpers,
  public.island_crafting_queue, public.island_decor to authenticated;
grant update (display_name, avatar_config) on public.player_profiles to authenticated;

drop policy if exists "members read both profiles" on public.player_profiles;
create policy "members read both profiles" on public.player_profiles
  for select to authenticated using (
    exists (
      select 1 from public.islands i
      where public.is_island_member(i.id) and player_profiles.id in (i.player1_id, i.player2_id)
    )
  );

drop policy if exists "players edit their own profile" on public.player_profiles;
create policy "players edit their own profile" on public.player_profiles
  for update to authenticated using (auth.uid() = id) with check (auth.uid() = id);

drop policy if exists "members read their island" on public.islands;
create policy "members read their island" on public.islands
  for select to authenticated using (public.is_island_member(id));

drop policy if exists "members read helpers" on public.island_helpers;
create policy "members read helpers" on public.island_helpers
  for select to authenticated using (public.is_island_member(island_id));

drop policy if exists "members read the queue" on public.island_crafting_queue;
create policy "members read the queue" on public.island_crafting_queue
  for select to authenticated using (public.is_island_member(island_id));

drop policy if exists "members read decor" on public.island_decor;
create policy "members read decor" on public.island_decor
  for select to authenticated using (public.is_island_member(island_id));

-- ---------------------------------------------------------------------------
-- Internal helpers (not callable by clients, see the grants further down)
-- ---------------------------------------------------------------------------
-- Finds the caller's island, locks it for the rest of the transaction and checks membership
create or replace function public.isla_lock_island() returns public.islands
language plpgsql security definer set search_path = public as $$
declare v_island islands;
begin
  select * into v_island from islands
    where auth.uid() in (player1_id, player2_id) for update;
  if v_island.id is null or not is_island_member(v_island.id) then
    raise exception 'UNAUTHORIZED';
  end if;
  return v_island;
end $$;

create or replace function public.isla_add(p_resources jsonb, p_delta jsonb, p_sign int) returns jsonb
language sql immutable set search_path = public as $$
  select p_resources || coalesce(
    (select jsonb_object_agg(key, coalesce((p_resources->>key)::bigint, 0) + p_sign * value::bigint)
     from jsonb_each_text(p_delta)),
    '{}'::jsonb)
$$;

create or replace function public.isla_pay(p_island uuid, p_cost jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare v_resources jsonb;
begin
  select resources into v_resources from islands where id = p_island;
  if exists (
    select 1 from jsonb_each_text(p_cost)
    where coalesce((v_resources->>key)::bigint, 0) < value::bigint
  ) then
    raise exception 'NOT_ALLOWED';
  end if;
  update islands set resources = isla_add(v_resources, p_cost, -1), updated_at = now()
    where id = p_island;
end $$;

-- Is this tile under a cache or a structure?
create or replace function public.isla_on_poi(p_x int, p_y int) returns boolean
language sql immutable set search_path = public as $$
  select exists (
    select 1 from jsonb_each(isla_config()->'pois') poi
    where p_x >= (poi.value->>'x')::int and p_x < (poi.value->>'x')::int + (poi.value->>'w')::int
      and p_y >= (poi.value->>'y')::int and p_y < (poi.value->>'y')::int + (poi.value->>'h')::int)
$$;

-- Open dry land with no node, prop, lighthouse site, POI or other item on it
create or replace function public.isla_can_place(p_island uuid, p_x int, p_y int, p_moving uuid default null)
returns boolean language plpgsql stable security definer set search_path = public as $$
declare
  c jsonb := isla_config();
  v_plots jsonb;
  v_site jsonb := c->'lighthouseSite';
begin
  if p_x is null or p_y is null or p_x < 0 or p_y < 0 or p_x > 63 or p_y > 63 then
    return false;
  end if;
  select unlocked_plots into v_plots from islands where id = p_island;
  return v_plots ? ((p_x / 4)::text || ',' || (p_y / 4)::text)
    and substr(c->'terrain'->>p_y, p_x + 1, 1) in ('s', 'g', 'h', 'v')
    and substr(c->'objects'->>p_y, p_x + 1, 1) = '.'
    and not isla_on_poi(p_x, p_y)
    and not (
      p_x >= (v_site->>'x')::int and p_x < (v_site->>'x')::int + (v_site->>'size')::int
      and p_y >= (v_site->>'y')::int and p_y < (v_site->>'y')::int + (v_site->>'size')::int)
    and not exists (
      select 1 from island_decor
      where island_id = p_island and grid_x = p_x and grid_y = p_y
        and id is distinct from p_moving);
end $$;

-- Both players sent a heartbeat recently
create or replace function public.isla_together(p_island uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select count(*) = 2
  from islands i
  join player_profiles p on p.id in (i.player1_id, i.player2_id)
  where i.id = p_island and p.last_seen_at > now() - interval '45 seconds'
$$;

create or replace function public.isla_accrued(h public.island_helpers) returns double precision
language sql stable set search_path = public as $$
  select least(
    h.max_capacity::double precision,
    h.banked + h.rate_per_hour * greatest(0, extract(epoch from now() - h.last_collected_at))::double precision / 3600)
$$;

-- Banks what was earned so far, before a rate or capacity changes
create or replace function public.isla_settle(p_island uuid) returns void
language sql security definer set search_path = public as $$
  update island_helpers h set banked = isla_accrued(h), last_collected_at = now()
  where h.island_id = p_island
$$;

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
        'item_key', d.item_key, 'category', d.category, 'grid_x', d.grid_x, 'grid_y', d.grid_y)
        order by d.placed_at, d.id)
      from island_decor d where d.island_id = i.id), '[]'),
    'profiles', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', p.id, 'display_name', p.display_name, 'avatar_config', p.avatar_config, 'stats', p.stats))
      from player_profiles p where p.id in (i.player1_id, i.player2_id)), '[]')
  )
  from islands i where i.id = p_island
$$;

-- ---------------------------------------------------------------------------
-- RPCs. Each checks membership, and each one that writes locks the island row.
-- ---------------------------------------------------------------------------
create or replace function public.get_my_island_state() returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_id uuid;
begin
  select id into v_id from islands where auth.uid() in (player1_id, player2_id);
  if v_id is null or not is_island_member(v_id) then raise exception 'UNAUTHORIZED'; end if;
  return isla_state(v_id);
end $$;

-- Sent every 20s while the game is on screen; p_active = false when it is hidden.
-- While both players are here, helpers earn their rate a second time.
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
    update islands set together_at = now(), together_since = coalesce(together_since, now())
      where id = v_island.id;
  elsif v_island.together_at is not null then
    update islands set together_at = null, together_since = null where id = v_island.id;
  end if;
  return isla_state(v_island.id);
end $$;

create or replace function public.update_my_profile(p_display_name text, p_avatar jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_island islands := isla_lock_island();
begin
  -- the table's CHECK constraints reject bad names and avatars
  update player_profiles set
    display_name = coalesce(btrim(p_display_name), display_name),
    avatar_config = coalesce(p_avatar, avatar_config)
  where id = auth.uid();
  return isla_state(v_island.id);
end $$;

-- Drops from auto-harvest and critical hits, batched by the client. A token bucket per player
-- caps them at what the player's best tool could produce.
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

  -- best drop per 0.6s swing, plus half again for critical hits
  v_rate := v_best / 0.6 * 1.5;
  v_burst := v_rate * 10 + 10;
  v_tokens := least(v_burst, coalesce(
    (v_stats->>'tokens')::float
      + greatest(0, extract(epoch from now())::float - (v_stats->>'tokens_at')::float) * v_rate,
    v_burst));
  v_multiplier := case when isla_together(v_island.id) then 2 else 1 end;

  foreach v_key in array array['wood', 'stone', 'fish'] loop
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

create or replace function public.unlock_plot(p_plot_id text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_island islands := isla_lock_island();
  v_x int;
  v_y int;
  v_ring int;
begin
  if p_plot_id is null or p_plot_id !~ '^(1[0-5]|[0-9]),(1[0-5]|[0-9])$'
     or v_island.unlocked_plots ? p_plot_id then
    raise exception 'NOT_ALLOWED';
  end if;
  v_x := split_part(p_plot_id, ',', 1)::int;
  v_y := split_part(p_plot_id, ',', 2)::int;
  if not v_island.unlocked_plots ?| array[
    (v_x + 1) || ',' || v_y, (v_x - 1) || ',' || v_y,
    v_x || ',' || (v_y + 1), v_x || ',' || (v_y - 1)]
  then
    raise exception 'NOT_ALLOWED';
  end if;
  -- rings out from the 2x2 starter block; the price depends on nothing else
  v_ring := greatest(7 - v_x, v_x - 8, 7 - v_y, v_y - 8);
  perform isla_pay(v_island.id, isla_config()->'plotCosts'->(v_ring - 1));
  update islands set unlocked_plots = unlocked_plots || to_jsonb(p_plot_id), updated_at = now()
    where id = v_island.id;
  return isla_state(v_island.id);
end $$;

-- Called when the avatar reaches the chest. Yields come only from server timestamps.
create or replace function public.collect_harvest_chest() returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_island islands := isla_lock_island();
  h island_helpers;
  v_total double precision;
  v_whole bigint;
  v_loot jsonb := '{}';
begin
  for h in select * from island_helpers where island_id = v_island.id loop
    v_total := isla_accrued(h);
    v_whole := floor(v_total + 1e-6);
    if v_whole > 0 then
      v_loot := isla_add(v_loot,
        jsonb_build_object(isla_config()->'helpers'->h.helper_type->>'resource', v_whole), 1);
    end if;
    update island_helpers set banked = greatest(0, v_total - v_whole), last_collected_at = now()
      where id = h.id;
  end loop;
  if v_loot = '{}'::jsonb then raise exception 'NOT_ALLOWED'; end if;
  update islands set resources = isla_add(resources, v_loot, 1), updated_at = now()
    where id = v_island.id;
  return isla_state(v_island.id);
end $$;

-- p_from_tier is the tier the caller saw, so two players pressing at once pay only once
create or replace function public.hire_or_upgrade_helper(p_helper text, p_from_tier int) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_island islands := isla_lock_island();
  v_def jsonb := isla_config()->'helpers'->p_helper;
  v_tier int;
  v_cost jsonb;
  v_rate int;
  v_hours int;
begin
  select coalesce(max(tier), 0) into v_tier from island_helpers
    where island_id = v_island.id and helper_type = p_helper;
  if v_def is null or v_tier is distinct from p_from_tier or v_tier >= jsonb_array_length(v_def->'rates') then
    raise exception 'NOT_ALLOWED';
  end if;
  if v_tier = 0 then
    v_cost := v_def->'hire';
  else
    select jsonb_object_agg(key, value::int * v_tier) into v_cost from jsonb_each_text(v_def->'upgrade');
  end if;
  perform isla_settle(v_island.id);
  perform isla_pay(v_island.id, v_cost);
  v_rate := (v_def->'rates'->>v_tier)::int;
  v_hours := (isla_config()->'chestHours'->>((v_island.landmarks->>'lighthouse')::int))::int;
  insert into island_helpers (island_id, helper_type, tier, rate_per_hour, max_capacity)
    values (v_island.id, p_helper, 1, v_rate, v_rate * v_hours)
  on conflict (island_id, helper_type) do update
    set tier = island_helpers.tier + 1, rate_per_hour = v_rate, max_capacity = v_rate * v_hours;
  return isla_state(v_island.id);
end $$;

create or replace function public.upgrade_tool(p_tool text, p_from_level int) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_island islands := isla_lock_island();
  v_level int := (v_island.tools->>p_tool)::int;
  v_cost jsonb := isla_config()->'toolCosts'->p_tool->(v_level - 1);
begin
  if v_level is distinct from p_from_level or v_cost is null then raise exception 'NOT_ALLOWED'; end if;
  perform isla_pay(v_island.id, v_cost);
  update islands set tools = tools || jsonb_build_object(p_tool, v_level + 1) where id = v_island.id;
  return isla_state(v_island.id);
end $$;

-- Batches started while both players are here take half as long
create or replace function public.queue_craft(p_recipe text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_island islands := isla_lock_island();
  v_recipe jsonb := isla_config()->'recipes'->p_recipe;
  v_slot int;
  v_seconds double precision;
begin
  if v_recipe is null then raise exception 'NOT_ALLOWED'; end if;
  select s into v_slot from generate_series(0, (isla_config()->>'craftSlots')::int - 1) s
    where not exists (
      select 1 from island_crafting_queue
      where island_id = v_island.id and station_type = v_recipe->>'station' and slot = s)
    order by s limit 1;
  if v_slot is null then raise exception 'NOT_ALLOWED'; end if;
  perform isla_pay(v_island.id, v_recipe->'input');
  -- every repaired windmill adds to the crafting speed
  v_seconds := (v_recipe->>'seconds')::float
    / (1 + (isla_config()->>'windmillBonus')::float * (
        select count(*) from jsonb_array_elements_text(v_island.repaired_pois) r
        where isla_config()->'pois'->r->>'kind' = 'windmill'))
    / case when isla_together(v_island.id) then 2 else 1 end;
  insert into island_crafting_queue (island_id, station_type, recipe_key, slot, completes_at)
    values (v_island.id, v_recipe->>'station', p_recipe, v_slot, now() + make_interval(secs => v_seconds));
  return isla_state(v_island.id);
end $$;

create or replace function public.claim_craft(p_recipe text, p_slot int) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_island islands := isla_lock_island();
  v_id uuid;
begin
  delete from island_crafting_queue
    where island_id = v_island.id and recipe_key = p_recipe and slot = p_slot and completes_at <= now()
    returning id into v_id;
  if v_id is null then raise exception 'NOT_ALLOWED'; end if;
  update islands
    set resources = isla_add(resources, isla_config()->'recipes'->p_recipe->'output', 1), updated_at = now()
    where id = v_island.id;
  return isla_state(v_island.id);
end $$;

create or replace function public.upgrade_landmark(p_landmark text, p_from_stage int) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_island islands := isla_lock_island();
  v_stage int := (v_island.landmarks->>'lighthouse')::int;
  v_cost jsonb := isla_config()->'lighthouse'->v_stage;
  v_hours int;
begin
  -- the lighthouse is the only landmark so far
  if p_landmark is distinct from 'lighthouse' or v_stage is distinct from p_from_stage
     or v_cost is null or not v_island.unlocked_plots ? (isla_config()->>'lighthousePlot') then
    raise exception 'NOT_ALLOWED';
  end if;
  perform isla_settle(v_island.id);
  perform isla_pay(v_island.id, v_cost);
  v_hours := (isla_config()->'chestHours'->>(v_stage + 1))::int;
  update island_helpers set max_capacity = rate_per_hour * v_hours where island_id = v_island.id;
  update islands set landmarks = landmarks || jsonb_build_object('lighthouse', v_stage + 1)
    where id = v_island.id;
  return isla_state(v_island.id);
end $$;

create or replace function public.craft_and_place_decor(p_item text, p_x int, p_y int) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_island islands := isla_lock_island();
  v_item jsonb := isla_config()->'items'->p_item;
begin
  if v_item is null or (v_item->>'unique')::boolean or not isla_can_place(v_island.id, p_x, p_y)
     or (coalesce((v_item->>'blueprint')::boolean, false) and not v_island.unlocked_blueprints ? p_item) then
    raise exception 'NOT_ALLOWED';
  end if;
  perform isla_pay(v_island.id, v_item->'cost');
  insert into island_decor (island_id, item_key, category, grid_x, grid_y)
    values (v_island.id, p_item, v_item->>'category', p_x, p_y);
  return isla_state(v_island.id);
end $$;

-- With a target tile the item moves there for free; without one it is picked up and refunded
create or replace function public.move_or_remove_decor(
  p_from_x int, p_from_y int, p_to_x int default null, p_to_y int default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_island islands := isla_lock_island();
  d island_decor;
  v_item jsonb;
begin
  select * into d from island_decor
    where island_id = v_island.id and grid_x = p_from_x and grid_y = p_from_y;
  if d.id is null then raise exception 'NOT_ALLOWED'; end if;
  v_item := isla_config()->'items'->d.item_key;
  if p_to_x is null and p_to_y is null then
    if (v_item->>'unique')::boolean then raise exception 'NOT_ALLOWED'; end if;
    delete from island_decor where id = d.id;
    update islands set resources = isla_add(resources, v_item->'cost', 1), updated_at = now()
      where id = v_island.id;
  else
    if not isla_can_place(v_island.id, p_to_x, p_to_y, d.id) then raise exception 'NOT_ALLOWED'; end if;
    update island_decor set grid_x = p_to_x, grid_y = p_to_y where id = d.id;
    update islands set updated_at = now() where id = v_island.id;
  end if;
  return isla_state(v_island.id);
end $$;

create or replace function public.update_signboard(p_note text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_island islands := isla_lock_island();
begin
  update islands set
    signboard_note = left(isla_clean_text(p_note), (isla_config()->>'signMax')::int),
    signboard_author = (select display_name from player_profiles where id = auth.uid()),
    signboard_updated_at = now(),
    updated_at = now()
  where id = v_island.id;
  return isla_state(v_island.id);
end $$;

-- Meteoric Geode: the server picks the tile. Every ~4 minutes of Together Mode.
create or replace function public.start_coop_event(p_dev boolean default false) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_island islands := isla_lock_island();
  v_skip_wait boolean := coalesce(p_dev, false) and v_island.allow_dev_events;
  v_x int;
  v_y int;
begin
  if not isla_together(v_island.id)
     -- one at a time: a geode waits until both have cracked it
     or coalesce(not (v_island.coop_event->>'claimed')::boolean, false)
     -- greatest() skips nulls; a missing together_since means "not long enough"
     or (not v_skip_wait and now() - coalesce(
           greatest(v_island.together_since, v_island.last_event_at), now()) < interval '4 minutes')
  then
    raise exception 'NOT_ALLOWED';
  end if;
  -- within two plots of the cove, so both players can get there in ten seconds
  select t.x, t.y into v_x, v_y from (
    select px * 4 + dx as x, py * 4 + dy as y
    from jsonb_array_elements_text(v_island.unlocked_plots) plot,
      lateral (select split_part(plot, ',', 1)::int as px, split_part(plot, ',', 2)::int as py) at,
      generate_series(0, 3) dx, generate_series(0, 3) dy
    where px between 5 and 10 and py between 5 and 10
    order by random()) t
    where isla_can_place(v_island.id, t.x, t.y)
    limit 1;
  if v_x is null then raise exception 'NOT_ALLOWED'; end if;
  update islands set
    coop_event = jsonb_build_object(
      'id', gen_random_uuid(), 'x', v_x, 'y', v_y,
      'taps', '[]'::jsonb, 'claimed', false),
    last_event_at = now(),
    updated_at = now()
  where id = v_island.id;
  return isla_state(v_island.id);
end $$;

-- One call per player who reaches the geode; the reward is paid when both have
create or replace function public.claim_coop_event_reward(p_event_id uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_island islands := isla_lock_island();
  e jsonb := v_island.coop_event;
  v_taps jsonb;
  v_done boolean;
begin
  if e is null or e->>'id' is distinct from p_event_id::text or (e->>'claimed')::boolean then
    raise exception 'NOT_ALLOWED';
  end if;
  v_taps := e->'taps';
  if not v_taps ? auth.uid()::text then
    v_taps := v_taps || to_jsonb(auth.uid()::text);
  end if;
  v_done := jsonb_array_length(v_taps) >= 2;
  update islands set
    coop_event = e || jsonb_build_object('taps', v_taps, 'claimed', v_done),
    resources = case when v_done then isla_add(resources, isla_config()->'geodeReward', 1) else resources end,
    -- the four minutes to the next one start when this one is cracked
    last_event_at = case when v_done then now() else last_event_at end,
    updated_at = now()
  where id = v_island.id;
  return isla_state(v_island.id);
end $$;

-- Empties a cache, once per island
create or replace function public.loot_poi(p_poi text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_island islands := isla_lock_island();
  v_poi jsonb := isla_config()->'pois'->p_poi;
begin
  if v_poi is null or v_poi->'loot' is null or v_island.looted_pois ? p_poi
     or not v_island.unlocked_plots ? (((v_poi->>'x')::int / 4) || ',' || ((v_poi->>'y')::int / 4)) then
    raise exception 'NOT_ALLOWED';
  end if;
  update islands set
    resources = isla_add(resources, v_poi->'loot', 1),
    looted_pois = looted_pois || to_jsonb(p_poi),
    unlocked_blueprints = case
      when v_poi->>'blueprint' is null or unlocked_blueprints ? (v_poi->>'blueprint') then unlocked_blueprints
      else unlocked_blueprints || to_jsonb(v_poi->>'blueprint') end,
    updated_at = now()
  where id = v_island.id;
  return isla_state(v_island.id);
end $$;

-- Pays for a structure once; a watchtower also clears the plots around it for free
create or replace function public.repair_poi(p_poi text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_island islands := isla_lock_island();
  v_poi jsonb := isla_config()->'pois'->p_poi;
  v_radius int := (isla_config()->>'watchtowerRadius')::int;
  v_x int;
  v_y int;
  v_plots jsonb := '[]';
begin
  v_x := (v_poi->>'x')::int / 4;
  v_y := (v_poi->>'y')::int / 4;
  if v_poi is null or v_poi->'cost' is null or v_island.repaired_pois ? p_poi
     or not v_island.unlocked_plots ? (v_x || ',' || v_y) then
    raise exception 'NOT_ALLOWED';
  end if;
  perform isla_pay(v_island.id, v_poi->'cost');
  if v_poi->>'kind' = 'watchtower' then
    select coalesce(jsonb_agg(px || ',' || py), '[]') into v_plots
    from generate_series(greatest(0, v_x - v_radius), least(15, v_x + v_radius)) px,
         generate_series(greatest(0, v_y - v_radius), least(15, v_y + v_radius)) py
    where not v_island.unlocked_plots ? (px || ',' || py);
  end if;
  update islands set
    repaired_pois = repaired_pois || to_jsonb(p_poi),
    unlocked_plots = unlocked_plots || v_plots,
    updated_at = now()
  where id = v_island.id;
  return isla_state(v_island.id);
end $$;

-- ---------------------------------------------------------------------------
-- One-time upgrade to map version 3: POIs now take some tiles. Decor standing there is refunded
-- and a station moves to the free tile nearest its starting spot.
-- ---------------------------------------------------------------------------
do $$
declare
  d record;
  v_x int;
  v_y int;
begin
  for d in
    select i.id as island_id, t.id, t.item_key from islands i
    join island_decor t on t.island_id = i.id
    where i.map_version = 2 and isla_on_poi(t.grid_x, t.grid_y)
  loop
    if (isla_config()->'items'->d.item_key->>'unique')::boolean then
      select x, y into v_x, v_y from generate_series(0, 63) x, generate_series(0, 63) y
        where isla_can_place(d.island_id, x, y, d.id)
        order by abs(x - (isla_config()->'stationSpots'->d.item_key->>'x')::int)
          + abs(y - (isla_config()->'stationSpots'->d.item_key->>'y')::int)
        limit 1;
      update island_decor set grid_x = v_x, grid_y = v_y where id = d.id;
    else
      delete from island_decor where id = d.id;
      update islands set resources = isla_add(resources, isla_config()->'items'->d.item_key->'cost', 1)
        where id = d.island_id;
    end if;
  end loop;
  update islands set map_version = 3 where map_version = 2;
end $$;

-- ---------------------------------------------------------------------------
-- Function privileges: signed-in players get the RPCs, nobody gets the internals
-- ---------------------------------------------------------------------------
revoke execute on function
  public.isla_lock_island(),
  public.isla_pay(uuid, jsonb),
  public.isla_can_place(uuid, int, int, uuid),
  public.isla_together(uuid),
  public.isla_settle(uuid),
  public.isla_state(uuid)
  from public, anon, authenticated;

-- harmless helpers, but signed-out visitors get nothing at all. Players still need them: the
-- profile CHECK constraints call isla_valid_avatar.
revoke execute on function
  public.isla_config(),
  public.isla_clean_text(text),
  public.isla_valid_avatar(jsonb),
  public.isla_ms(timestamptz),
  public.isla_add(jsonb, jsonb, int),
  public.isla_accrued(public.island_helpers),
  public.isla_on_poi(int, int)
  from public, anon;
grant execute on function public.isla_valid_avatar(jsonb) to authenticated;

revoke execute on function
  public.is_island_member(uuid),
  public.get_my_island_state(),
  public.heartbeat(boolean),
  public.update_my_profile(text, jsonb),
  public.claim_gather_batch(jsonb),
  public.unlock_plot(text),
  public.collect_harvest_chest(),
  public.hire_or_upgrade_helper(text, int),
  public.upgrade_tool(text, int),
  public.queue_craft(text),
  public.claim_craft(text, int),
  public.upgrade_landmark(text, int),
  public.craft_and_place_decor(text, int, int),
  public.move_or_remove_decor(int, int, int, int),
  public.update_signboard(text),
  public.start_coop_event(boolean),
  public.claim_coop_event_reward(uuid),
  public.loot_poi(text),
  public.repair_poi(text)
  from public, anon;

grant execute on function
  public.is_island_member(uuid),
  public.get_my_island_state(),
  public.heartbeat(boolean),
  public.update_my_profile(text, jsonb),
  public.claim_gather_batch(jsonb),
  public.unlock_plot(text),
  public.collect_harvest_chest(),
  public.hire_or_upgrade_helper(text, int),
  public.upgrade_tool(text, int),
  public.queue_craft(text),
  public.claim_craft(text, int),
  public.upgrade_landmark(text, int),
  public.craft_and_place_decor(text, int, int),
  public.move_or_remove_decor(int, int, int, int),
  public.update_signboard(text),
  public.start_coop_event(boolean),
  public.claim_coop_event_reward(uuid),
  public.loot_poi(text),
  public.repair_poi(text)
  to authenticated;

-- ---------------------------------------------------------------------------
-- Realtime
-- ---------------------------------------------------------------------------
do $$
declare v_table text;
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    foreach v_table in array array[
      'islands', 'player_profiles', 'island_helpers', 'island_crafting_queue', 'island_decor']
    loop
      if not exists (
        select 1 from pg_publication_tables
        where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = v_table
      ) then
        execute format('alter publication supabase_realtime add table public.%I', v_table);
      end if;
    end loop;
  end if;
end $$;

-- Presence and Broadcast use the private channel "island:<id>"; only its two members may join
do $$
begin
  if to_regclass('realtime.messages') is not null then
    drop policy if exists "isla members receive" on realtime.messages;
    create policy "isla members receive" on realtime.messages for select to authenticated using (
      realtime.messages.extension in ('broadcast', 'presence')
      and exists (select 1 from public.islands i where 'island:' || i.id::text = (select realtime.topic())));
    drop policy if exists "isla members send" on realtime.messages;
    create policy "isla members send" on realtime.messages for insert to authenticated with check (
      realtime.messages.extension in ('broadcast', 'presence')
      and exists (select 1 from public.islands i where 'island:' || i.id::text = (select realtime.topic())));
  end if;
end $$;

-- ===========================================================================
-- SEED: bind your two accounts.
--
--   1. Create both users in Authentication > Users (Auto Confirm User on).
--   2. Copy each User UID between the empty quotes below.
--   3. Run this file again. Nothing is duplicated if you run it more than once.
-- ===========================================================================
do $seed$
declare
  player_one_uuid text := '99b8e8eb-d63d-473b-932c-d31e4dd8db76';
  player_two_uuid text := '5d33c5d3-ef4c-4204-aa03-6bbefe0327cf';
  v_player uuid;
  v_island uuid;
  v_station record;
begin
  if player_one_uuid = '' or player_two_uuid = '' then
    raise notice 'Isla seed skipped: paste both user UUIDs into the SEED block first.';
    return;
  end if;

  foreach v_player in array array[player_one_uuid::uuid, player_two_uuid::uuid] loop
    insert into public.player_profiles (id, username, display_name)
      select u.id,
             split_part(u.email, '@', 1),
             coalesce(nullif(left(regexp_replace(initcap(split_part(u.email, '@', 1)), '[^A-Za-z0-9 _-]', '', 'g'), 16), ''), 'Islander')
      from auth.users u where u.id = v_player
    on conflict (id) do nothing;
    if not exists (select 1 from public.player_profiles where id = v_player) then
      raise exception 'No auth user with UUID %', v_player;
    end if;
  end loop;

  insert into public.islands (player1_id, player2_id)
    values (player_one_uuid::uuid, player_two_uuid::uuid)
    on conflict do nothing;
  select id into v_island from public.islands
    where player1_id = player_one_uuid::uuid and player2_id = player_two_uuid::uuid;
  if v_island is null then
    raise exception 'One of these accounts already belongs to a different island';
  end if;

  for v_station in select key, value from jsonb_each(public.isla_config()->'stationSpots') loop
    insert into public.island_decor (island_id, item_key, category, grid_x, grid_y)
      select v_island, v_station.key, 'station', (v_station.value->>'x')::int, (v_station.value->>'y')::int
      where not exists (
        select 1 from public.island_decor where island_id = v_island and item_key = v_station.key)
    on conflict do nothing;
  end loop;
  raise notice 'Isla seed complete: island %', v_island;
end $seed$;
