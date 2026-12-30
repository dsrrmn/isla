-- Isla: combined full schema (generated from supabase/migrations/001..017).
-- Pre-filled with Player 1 & Player 2 UIDs in 001_init.sql SEED block.
-- Safe to run in the Supabase SQL Editor on a fresh or existing database.
-- All migrations are idempotent. Do not edit by hand; regenerate if migrations change.

-- ===========================================================================
-- 001_init.sql
-- ===========================================================================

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


-- ===========================================================================
-- 002_world_and_cabin.sql
-- ===========================================================================

-- Isla: the Island Cabin and its furniture.
-- Run AFTER 001_init.sql, in the Supabase SQL Editor. Safe to run again.
-- 001 replaces two functions that this file extends (isla_state and isla_can_place), so
-- whenever you run 001 again, run this file again straight after it, and then 003_resources.sql.

-- Mirrors CABIN_COST, CABIN_ITEMS and ROOM in src/game/config; `npm test` fails when they drift.
create or replace function public.isla_cabin_config() returns jsonb
language sql immutable set search_path = public as $fn$
select $cabin$
{
  "cabinCost": {"planks": 40, "cutStone": 30, "wood": 25, "stone": 15},
  "room": [
    "wwwoowwwwoowww",
    "wwwoowwwwoowww",
    "bbbb#ffffkkkkk",
    "bbbb#ffffkkkkk",
    "bbbbfffffkkkkk",
    "bbbbfffffkkkkk",
    "ffffffffffffff",
    "ffffffffffffff",
    "ffffffffffffff",
    "ffffffffffffff",
    "ffffffffffffff",
    "ffffffmmffffff"
  ],
  "items": {
    "double_bed": {"category": "furniture", "w": 2, "h": 2, "layer": "floor", "cost": {"planks": 8, "wood": 10}},
    "cozy_couch": {"category": "furniture", "w": 2, "h": 1, "layer": "floor", "cost": {"planks": 5, "wood": 8}},
    "wooden_table": {"category": "furniture", "w": 2, "h": 1, "layer": "floor", "cost": {"planks": 4}},
    "dining_chair": {"category": "furniture", "w": 1, "h": 1, "layer": "floor", "cost": {"planks": 2}},
    "bookshelf": {"category": "furniture", "w": 1, "h": 1, "layer": "floor", "cost": {"planks": 6}},
    "woven_carpet": {"category": "furniture", "w": 2, "h": 2, "layer": "rug", "cost": {"wood": 12}},
    "nightstand": {"category": "furniture", "w": 1, "h": 1, "layer": "floor", "cost": {"planks": 3}},
    "potted_monstera": {"category": "furniture", "w": 1, "h": 1, "layer": "floor", "cost": {"wood": 4, "stone": 4}},
    "wall_painting": {"category": "furniture", "w": 1, "h": 1, "layer": "wall", "cost": {"planks": 2}},
    "wall_window_curtain": {"category": "furniture", "w": 2, "h": 2, "layer": "wall", "cost": {"wood": 6}},
    "fireplace": {"category": "furniture", "w": 2, "h": 1, "layer": "floor", "cost": {"cutStone": 12, "stone": 10}},
    "kitchen_stove": {"category": "appliance", "w": 1, "h": 1, "layer": "floor", "cost": {"cutStone": 8}},
    "retro_fridge": {"category": "appliance", "w": 1, "h": 1, "layer": "floor", "cost": {"cutStone": 10, "planks": 2}},
    "kitchen_sink_counter": {"category": "appliance", "w": 2, "h": 1, "layer": "floor", "cost": {"cutStone": 6, "planks": 4}},
    "coffee_maker": {"category": "appliance", "w": 1, "h": 1, "layer": "floor", "cost": {"cutStone": 4}},
    "standing_lamp": {"category": "appliance", "w": 1, "h": 1, "layer": "floor", "cost": {"planks": 2, "cutStone": 2}},
    "retro_radio": {"category": "appliance", "w": 1, "h": 1, "layer": "floor", "cost": {"planks": 3, "cutStone": 3}}
  }
}
$cabin$::jsonb
$fn$;

-- ---------------------------------------------------------------------------
-- Schema
-- ---------------------------------------------------------------------------
alter table public.islands add column if not exists cabin_built boolean not null default false;
alter table public.islands add column if not exists cabin_x int;
alter table public.islands add column if not exists cabin_y int;
-- already created by 001; kept here so this file stands on any earlier version of it
alter table public.islands add column if not exists looted_pois jsonb not null default '[]';
alter table public.islands add column if not exists repaired_pois jsonb not null default '[]';
alter table public.islands add column if not exists unlocked_blueprints jsonb not null default '[]';

-- 4 tells the game that the cabin exists on this database
alter table public.islands alter column map_version set default 4;
update public.islands set map_version = 4 where map_version = 3;

-- No unique anchor: a rug and the table on it may share their top-left tile. The RPCs check
-- footprints under the island row lock.
create table if not exists public.island_cabin_decor (
  id uuid primary key default gen_random_uuid(),
  island_id uuid not null references public.islands (id) on delete cascade,
  item_key text not null,
  category text not null check (category in ('furniture', 'appliance')),
  grid_x int not null check (grid_x between 0 and 13),
  grid_y int not null check (grid_y between 0 and 11),
  placed_at timestamptz not null default now()
);
create index if not exists island_cabin_decor_island on public.island_cabin_decor (island_id);

alter table public.island_cabin_decor enable row level security;
revoke all on public.island_cabin_decor from public, anon, authenticated;
grant select on public.island_cabin_decor to authenticated;
drop policy if exists "members read cabin decor" on public.island_cabin_decor;
create policy "members read cabin decor" on public.island_cabin_decor
  for select to authenticated using (public.is_island_member(island_id));

-- ---------------------------------------------------------------------------
-- Internal helpers
-- ---------------------------------------------------------------------------
-- Under the cabin, or on the doorstep that keeps it reachable
create or replace function public.isla_on_cabin(p_island uuid, p_x int, p_y int) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from islands
    where id = p_island and cabin_built
      and ((p_x between cabin_x and cabin_x + 1 and p_y between cabin_y and cabin_y + 1)
        or (p_x = cabin_x and p_y = cabin_y + 2)))
$$;

-- 001's rule, plus the cabin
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
    and not isla_on_cabin(p_island, p_x, p_y)
    and not (
      p_x >= (v_site->>'x')::int and p_x < (v_site->>'x')::int + (v_site->>'size')::int
      and p_y >= (v_site->>'y')::int and p_y < (v_site->>'y')::int + (v_site->>'size')::int)
    and not exists (
      select 1 from island_decor
      where island_id = p_island and grid_x = p_x and grid_y = p_y
        and id is distinct from p_moving);
end $$;

-- Does the whole footprint suit the item, with nothing else in its layer there?
create or replace function public.isla_can_furnish(
  p_island uuid, p_item text, p_x int, p_y int, p_moving uuid default null)
returns boolean language plpgsql stable security definer set search_path = public as $$
declare
  c jsonb := isla_cabin_config();
  v_item jsonb := c->'items'->p_item;
  v_w int := (v_item->>'w')::int;
  v_h int := (v_item->>'h')::int;
  v_layer text := v_item->>'layer';
  v_key text;
begin
  -- a negative index would count from the end of the room, so it is refused here
  if v_item is null or p_x is null or p_y is null or p_x < 0 or p_y < 0 then
    return false;
  end if;
  for dy in 0 .. v_h - 1 loop
    for dx in 0 .. v_w - 1 loop
      v_key := coalesce(substr(c->'room'->>(p_y + dy), p_x + dx + 1, 1), '');
      if v_key = '' or position(v_key in case when v_layer = 'wall' then 'wo' else 'fbk' end) = 0 then
        return false;
      end if;
    end loop;
  end loop;
  return not exists (
    select 1 from island_cabin_decor d
    where d.island_id = p_island and d.id is distinct from p_moving
      and c->'items'->d.item_key->>'layer' = v_layer
      and d.grid_x < p_x + v_w and p_x < d.grid_x + (c->'items'->d.item_key->>'w')::int
      and d.grid_y < p_y + v_h and p_y < d.grid_y + (c->'items'->d.item_key->>'h')::int);
end $$;

-- 001's state, plus the cabin and its contents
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
    'cabin_decor', coalesce((
      select jsonb_agg(jsonb_build_object(
        'item_key', d.item_key, 'category', d.category, 'grid_x', d.grid_x, 'grid_y', d.grid_y)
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
-- unlock_plot (plot ids "0,0" to "15,15"), loot_poi and repair_poi already live in 001_init.sql,
-- row lock and all. They are not repeated here, so that two copies cannot drift apart.

-- Builds the cabin the first time, at a price; after that it moves for free
create or replace function public.build_or_move_cabin(p_x int, p_y int) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_island islands := isla_lock_island();
begin
  -- the cabin's own spot must not count against its new one; a failure below undoes this
  update islands set cabin_built = false where id = v_island.id;
  if p_x is null or p_y is null
     or not (isla_can_place(v_island.id, p_x, p_y) and isla_can_place(v_island.id, p_x + 1, p_y)
       and isla_can_place(v_island.id, p_x, p_y + 1) and isla_can_place(v_island.id, p_x + 1, p_y + 1)
       and isla_can_place(v_island.id, p_x, p_y + 2)) then
    raise exception 'NOT_ALLOWED';
  end if;
  if not v_island.cabin_built then
    perform isla_pay(v_island.id, isla_cabin_config()->'cabinCost');
  end if;
  update islands set cabin_built = true, cabin_x = p_x, cabin_y = p_y, updated_at = now()
    where id = v_island.id;
  return isla_state(v_island.id);
end $$;

create or replace function public.craft_and_place_cabin_decor(p_item text, p_x int, p_y int) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_island islands := isla_lock_island();
  v_item jsonb := isla_cabin_config()->'items'->p_item;
begin
  if not v_island.cabin_built or not isla_can_furnish(v_island.id, p_item, p_x, p_y) then
    raise exception 'NOT_ALLOWED';
  end if;
  perform isla_pay(v_island.id, v_item->'cost');
  insert into island_cabin_decor (island_id, item_key, category, grid_x, grid_y)
    values (v_island.id, p_item, v_item->>'category', p_x, p_y);
  -- the partner listens on the island row too
  update islands set updated_at = now() where id = v_island.id;
  return isla_state(v_island.id);
end $$;

-- With a target tile the item moves there for free; without one it is picked up and refunded
create or replace function public.move_or_remove_cabin_decor(
  p_item text, p_from_x int, p_from_y int, p_to_x int default null, p_to_y int default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_island islands := isla_lock_island();
  d island_cabin_decor;
begin
  select * into d from island_cabin_decor
    where island_id = v_island.id and item_key = p_item and grid_x = p_from_x and grid_y = p_from_y
    limit 1;
  if d.id is null then raise exception 'NOT_ALLOWED'; end if;
  if p_to_x is null and p_to_y is null then
    delete from island_cabin_decor where id = d.id;
    update islands set
      resources = isla_add(resources, isla_cabin_config()->'items'->d.item_key->'cost', 1),
      updated_at = now()
    where id = v_island.id;
  else
    if not isla_can_furnish(v_island.id, d.item_key, p_to_x, p_to_y, d.id) then
      raise exception 'NOT_ALLOWED';
    end if;
    update island_cabin_decor set grid_x = p_to_x, grid_y = p_to_y where id = d.id;
    update islands set updated_at = now() where id = v_island.id;
  end if;
  return isla_state(v_island.id);
end $$;

-- ---------------------------------------------------------------------------
-- Function privileges: signed-in players get the RPCs, nobody gets the internals
-- ---------------------------------------------------------------------------
revoke execute on function
  public.isla_on_cabin(uuid, int, int),
  public.isla_can_place(uuid, int, int, uuid),
  public.isla_can_furnish(uuid, text, int, int, uuid),
  public.isla_state(uuid)
  from public, anon, authenticated;
revoke execute on function public.isla_cabin_config() from public, anon;

revoke execute on function
  public.build_or_move_cabin(int, int),
  public.craft_and_place_cabin_decor(text, int, int),
  public.move_or_remove_cabin_decor(text, int, int, int, int)
  from public, anon;
grant execute on function
  public.build_or_move_cabin(int, int),
  public.craft_and_place_cabin_decor(text, int, int),
  public.move_or_remove_cabin_decor(text, int, int, int, int)
  to authenticated;

-- ---------------------------------------------------------------------------
-- Realtime
-- ---------------------------------------------------------------------------
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (
       select 1 from pg_publication_tables
       where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'island_cabin_decor')
  then
    alter publication supabase_realtime add table public.island_cabin_decor;
  end if;
end $$;


-- ===========================================================================
-- 003_resources.sql
-- ===========================================================================

-- Isla: finite resources, replanting, rotation, and a movable signboard and chest.
-- Run AFTER 001_init.sql and 002_world_and_cabin.sql. Safe to run again.
-- It extends functions both of them define, so run it again whenever either is run again.

-- Mirrors CLEARED_NODES, FISH_NODES, SEED_DROP, CROPS and the pier spot; `npm test` compares them.
create or replace function public.isla_resource_config() returns jsonb
language sql immutable set search_path = public as $fn$
select $resources$
{
  "clears": {"P": "palm", "K": "pine", "B": "bamboo", "R": "rock", "I": "iron_cave"},
  "fish": {"T": "tide_pool", "F": "coral_reef"},
  "seeds": {"palm": "sapling", "pine": "sapling", "bamboo": "bambooShoot"},
  "crops": {"palm": {"item": "sapling", "seconds": 600}, "bamboo": {"item": "bambooShoot", "seconds": 300}},
  "pier": {"poi": "pier_lagoon", "x": 46, "y": 51}
}
$resources$::jsonb
$fn$;

-- ---------------------------------------------------------------------------
-- Schema. Both new columns sit on the island row, so its lock and Realtime feed cover them.
-- ---------------------------------------------------------------------------
-- tile keys "x,y" whose tree or boulder is gone, or whose fish spot is empty
alter table public.islands add column if not exists depleted jsonb not null default '[]';
-- "x,y" -> {"kind": ..., "at": server ms}
alter table public.islands add column if not exists planted jsonb not null default '{}';
alter table public.island_decor add column if not exists rot int not null default 0 check (rot between 0 and 3);
alter table public.island_cabin_decor add column if not exists rot int not null default 0 check (rot between 0 and 3);

drop index if exists public.island_decor_one_station;
create unique index island_decor_one_station
  on public.island_decor (island_id, item_key)
  where item_key in ('sawmill', 'kiln', 'workbench', 'signboard', 'harvest_chest');

-- 5 tells the game that this file has run
alter table public.islands alter column map_version set default 5;
update public.islands set map_version = 5 where map_version = 4;

-- ---------------------------------------------------------------------------
-- Internal helpers
-- ---------------------------------------------------------------------------
-- What grows or lies on a tile, or null when it is bare. A fished-out pool is still there.
create or replace function public.isla_node_kind(p_island uuid, p_x int, p_y int) returns text
language sql stable security definer set search_path = public as $$
  select case
    when i.planted ? k.key then i.planted->k.key->>'kind'
    when isla_resource_config()->'clears' ? k.letter and i.depleted ? k.key then null
    else nullif(k.letter, '.') end
  from islands i,
    lateral (select p_x || ',' || p_y as key,
                    substr(isla_config()->'objects'->>p_y, p_x + 1, 1) as letter) k
  where i.id = p_island
$$;

-- 002's rule, with felled tiles free and planted ones taken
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

-- A quarter turn swaps width and height; rugs and wall items never turn
drop function if exists public.isla_can_furnish(uuid, text, int, int, uuid);
create or replace function public.isla_can_furnish(
  p_island uuid, p_item text, p_x int, p_y int, p_moving uuid default null, p_rot int default 0)
returns boolean language plpgsql stable security definer set search_path = public as $$
declare
  c jsonb := isla_cabin_config();
  v_item jsonb := c->'items'->p_item;
  v_turned boolean := coalesce(p_rot, 0) % 2 = 1;
  v_w int := (v_item->>case when v_turned then 'h' else 'w' end)::int;
  v_h int := (v_item->>case when v_turned then 'w' else 'h' end)::int;
  v_layer text := v_item->>'layer';
  v_key text;
begin
  -- a negative index would count from the end of the room, so it is refused here
  if v_item is null or p_x is null or p_y is null or p_x < 0 or p_y < 0
     or coalesce(p_rot, -1) not between 0 and 3 or (p_rot <> 0 and v_layer <> 'floor') then
    return false;
  end if;
  for dy in 0 .. v_h - 1 loop
    for dx in 0 .. v_w - 1 loop
      v_key := coalesce(substr(c->'room'->>(p_y + dy), p_x + dx + 1, 1), '');
      if v_key = '' or position(v_key in case when v_layer = 'wall' then 'wo' else 'fbk' end) = 0 then
        return false;
      end if;
    end loop;
  end loop;
  return not exists (
    select 1 from island_cabin_decor d
    where d.island_id = p_island and d.id is distinct from p_moving
      and c->'items'->d.item_key->>'layer' = v_layer
      and d.grid_x < p_x + v_w
      and p_x < d.grid_x + (c->'items'->d.item_key->>case when d.rot % 2 = 1 then 'h' else 'w' end)::int
      and d.grid_y < p_y + v_h
      and p_y < d.grid_y + (c->'items'->d.item_key->>case when d.rot % 2 = 1 then 'w' else 'h' end)::int);
end $$;

-- 002's state, plus depleted, planted and every rot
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
-- A tree felled, a boulder mined or a pool emptied. The server cannot see the swings, so like
-- gathering it trusts the player; each tile still pays its seeds or fry only once.
create or replace function public.break_node(p_x int, p_y int) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_island islands := isla_lock_island();
  c jsonb := isla_resource_config();
  v_key text := p_x || ',' || p_y;
  v_plant jsonb;
  v_letter text;
  v_kind text;
  v_seed text;
  v_gain jsonb := '{}';
begin
  if p_x is null or p_y is null or p_x < 0 or p_y < 0 or p_x > 63 or p_y > 63
     or not v_island.unlocked_plots ? ((p_x / 4) || ',' || (p_y / 4)) then
    raise exception 'NOT_ALLOWED';
  end if;
  v_plant := v_island.planted->v_key;
  if v_plant is not null then
    v_kind := v_plant->>'kind';
    -- two seconds of grace for the network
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
  update islands set resources = isla_add(resources, v_gain, 1), updated_at = now()
    where id = v_island.id;
  return isla_state(v_island.id);
end $$;

create or replace function public.plant_crop(p_kind text, p_x int, p_y int) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_island islands := isla_lock_island();
  v_crop jsonb := isla_resource_config()->'crops'->p_kind;
begin
  if v_crop is null or not isla_can_place(v_island.id, p_x, p_y)
     or substr(isla_config()->'terrain'->>p_y, p_x + 1, 1) not in ('s', 'g') then
    raise exception 'NOT_ALLOWED';
  end if;
  perform isla_pay(v_island.id, jsonb_build_object(v_crop->>'item', 1));
  update islands set
    planted = planted || jsonb_build_object(p_x || ',' || p_y,
      jsonb_build_object('kind', p_kind, 'at', isla_ms(now()))),
    updated_at = now()
  where id = v_island.id;
  return isla_state(v_island.id);
end $$;

-- Only an emptied spot can be in "depleted" and hold fish: a felled tile has neither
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
  update islands set depleted = depleted - v_key, updated_at = now() where id = v_island.id;
  return isla_state(v_island.id);
end $$;

-- The decor RPCs gain p_rot; the old signatures go, or calls would be ambiguous
drop function if exists public.craft_and_place_decor(text, int, int);
create or replace function public.craft_and_place_decor(p_item text, p_x int, p_y int, p_rot int default 0)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_island islands := isla_lock_island();
  v_item jsonb := isla_config()->'items'->p_item;
begin
  if v_item is null or (v_item->>'unique')::boolean or not isla_can_place(v_island.id, p_x, p_y)
     or (coalesce((v_item->>'blueprint')::boolean, false) and not v_island.unlocked_blueprints ? p_item) then
    raise exception 'NOT_ALLOWED';
  end if;
  perform isla_pay(v_island.id, v_item->'cost');
  insert into island_decor (island_id, item_key, category, grid_x, grid_y, rot)
    values (v_island.id, p_item, v_item->>'category', p_x, p_y, coalesce(p_rot, 0));
  return isla_state(v_island.id);
end $$;

drop function if exists public.move_or_remove_decor(int, int, int, int);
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
  if d.id is null then raise exception 'NOT_ALLOWED'; end if;
  v_item := isla_config()->'items'->d.item_key;
  if p_to_x is null and p_to_y is null then
    if (v_item->>'unique')::boolean then raise exception 'NOT_ALLOWED'; end if;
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

drop function if exists public.craft_and_place_cabin_decor(text, int, int);
create or replace function public.craft_and_place_cabin_decor(p_item text, p_x int, p_y int, p_rot int default 0)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_island islands := isla_lock_island();
  v_item jsonb := isla_cabin_config()->'items'->p_item;
begin
  if not v_island.cabin_built
     or not isla_can_furnish(v_island.id, p_item, p_x, p_y, null, coalesce(p_rot, 0)) then
    raise exception 'NOT_ALLOWED';
  end if;
  perform isla_pay(v_island.id, v_item->'cost');
  insert into island_cabin_decor (island_id, item_key, category, grid_x, grid_y, rot)
    values (v_island.id, p_item, v_item->>'category', p_x, p_y, coalesce(p_rot, 0));
  update islands set updated_at = now() where id = v_island.id;
  return isla_state(v_island.id);
end $$;

drop function if exists public.move_or_remove_cabin_decor(text, int, int, int, int);
create or replace function public.move_or_remove_cabin_decor(
  p_item text, p_from_x int, p_from_y int,
  p_to_x int default null, p_to_y int default null, p_rot int default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_island islands := isla_lock_island();
  d island_cabin_decor;
begin
  select * into d from island_cabin_decor
    where island_id = v_island.id and item_key = p_item and grid_x = p_from_x and grid_y = p_from_y
    limit 1;
  if d.id is null then raise exception 'NOT_ALLOWED'; end if;
  if p_to_x is null and p_to_y is null then
    delete from island_cabin_decor where id = d.id;
    update islands set
      resources = isla_add(resources, isla_cabin_config()->'items'->d.item_key->'cost', 1),
      updated_at = now()
    where id = v_island.id;
  else
    if not isla_can_furnish(v_island.id, d.item_key, p_to_x, p_to_y, d.id, coalesce(p_rot, d.rot)) then
      raise exception 'NOT_ALLOWED';
    end if;
    update island_cabin_decor set grid_x = p_to_x, grid_y = p_to_y, rot = coalesce(p_rot, rot) where id = d.id;
    update islands set updated_at = now() where id = v_island.id;
  end if;
  return isla_state(v_island.id);
end $$;

-- ---------------------------------------------------------------------------
-- Existing islands get the signboard and chest as movable rows, at their old spots if free
-- ---------------------------------------------------------------------------
do $$
declare
  i record;
  v_id text;
  v_x int;
  v_y int;
begin
  for i in select id from islands loop
    foreach v_id in array array['signboard', 'harvest_chest'] loop
      continue when exists (select 1 from island_decor where island_id = i.id and item_key = v_id);
      select x, y into v_x, v_y from generate_series(0, 63) x, generate_series(0, 63) y
        where isla_can_place(i.id, x, y)
        order by abs(x - (isla_config()->'stationSpots'->v_id->>'x')::int)
          + abs(y - (isla_config()->'stationSpots'->v_id->>'y')::int)
        limit 1;
      insert into island_decor (island_id, item_key, category, grid_x, grid_y)
        values (i.id, v_id, 'station', v_x, v_y);
    end loop;
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- Function privileges
-- ---------------------------------------------------------------------------
revoke execute on function
  public.isla_node_kind(uuid, int, int),
  public.isla_can_place(uuid, int, int, uuid),
  public.isla_can_furnish(uuid, text, int, int, uuid, int),
  public.isla_state(uuid)
  from public, anon, authenticated;
revoke execute on function public.isla_resource_config() from public, anon;

revoke execute on function
  public.break_node(int, int),
  public.plant_crop(text, int, int),
  public.restock_spot(int, int),
  public.craft_and_place_decor(text, int, int, int),
  public.move_or_remove_decor(int, int, int, int, int),
  public.craft_and_place_cabin_decor(text, int, int, int),
  public.move_or_remove_cabin_decor(text, int, int, int, int, int)
  from public, anon;
grant execute on function
  public.break_node(int, int),
  public.plant_crop(text, int, int),
  public.restock_spot(int, int),
  public.craft_and_place_decor(text, int, int, int),
  public.move_or_remove_decor(int, int, int, int, int),
  public.craft_and_place_cabin_decor(text, int, int, int),
  public.move_or_remove_cabin_decor(text, int, int, int, int, int)
  to authenticated;


-- ===========================================================================
-- 004_farming.sql
-- ===========================================================================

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


-- ===========================================================================
-- 005_production_buildings.sql
-- ===========================================================================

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


-- ===========================================================================
-- 006_fishing_rods.sql
-- ===========================================================================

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


-- ===========================================================================
-- 007_stations_and_pathfinding.sql
-- ===========================================================================

-- Isla Step H: instant sapling/shoot uprooting, multiple crafting station instances
-- with unique uid, per-station upgrades (Lv.1..5), and independent per-station queues.
-- Run AFTER 001_init.sql through 006_fishing_rods.sql. Safe to run again.
-- Strictly zero mangoes and zero emojis anywhere.

-- Mirrors src/game/config/stations.ts; `npm test` compares them.
create or replace function public.isla_station_config() returns jsonb
language sql immutable set search_path = public as $fn$
select $stations$
{
  "levels": [
    {"level":1,"slots":2,"speed":1,"upgradeCost":{"planks":10,"cutStone":8}},
    {"level":2,"slots":3,"speed":1.25,"upgradeCost":{"planks":20,"cutStone":15}},
    {"level":3,"slots":4,"speed":1.5,"upgradeCost":{"planks":35,"cutStone":25,"ironOre":6,"ironNails":8}},
    {"level":4,"slots":5,"speed":1.85,"upgradeCost":{"planks":55,"cutStone":40,"ironOre":12,"clay":8,"wovenCloth":6,"glassPane":4,"ironNails":12}},
    {"level":5,"slots":6,"speed":2.25}
  ],
  "extraStations": {
    "sawmill": {"cost":{"wood":20,"stone":10}},
    "kiln": {"cost":{"stone":20,"wood":10}}
  }
}
$stations$::jsonb
$fn$;

-- ---------------------------------------------------------------------------
-- Schema updates (idempotent)
-- ---------------------------------------------------------------------------
alter table public.island_decor
  add column if not exists uid text,
  add column if not exists level smallint not null default 1 check (level between 1 and 5);

update public.island_decor set uid = 'starter:' || item_key
  where uid is null and category = 'station' and item_key in ('sawmill', 'kiln');
update public.island_decor set uid = 'b:' || item_key || ':' || grid_x || ',' || grid_y
  where uid is null and category = 'production';

alter table public.island_crafting_queue add column if not exists station_id text;
update public.island_crafting_queue set station_id = 'starter:' || station_type
  where station_id is null and station_type in ('sawmill', 'kiln');

alter table public.island_crafting_queue drop constraint if exists island_crafting_queue_island_id_station_type_slot_key;
create unique index if not exists island_crafting_queue_station_slot_idx
  on public.island_crafting_queue (island_id, coalesce(station_id, station_type), slot);

-- 9 tells the game that this file has run
alter table public.islands alter column map_version set default 9;
update public.islands set map_version = 9 where map_version = 8;

-- ---------------------------------------------------------------------------
-- Updated isla_state (includes uid & level on decor, station_id on queue)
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
-- Updated place_production_building (allows extra sawmills/kilns with uid)
-- ---------------------------------------------------------------------------
create or replace function public.place_production_building(
  p_item text, p_x int, p_y int, p_rot int default 0)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_island islands := isla_lock_island();
  v_extra jsonb := isla_station_config()->'extraStations'->p_item;
  v_def jsonb := isla_production_config()->'buildings'->p_item;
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

-- ---------------------------------------------------------------------------
-- Step H RPCs: instant uproot + per-station upgrades & queues
-- ---------------------------------------------------------------------------
create or replace function public.uproot_planted_node(p_x int, p_y int) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_island islands := isla_lock_island();
  v_key text := p_x || ',' || p_y;
  v_plant jsonb := v_island.planted->v_key;
  v_refund text;
begin
  if v_plant is null or not isla_plot_open(v_island.id, p_x, p_y) then
    raise exception 'NOT_ALLOWED';
  end if;
  v_refund := isla_resource_config()->'crops'->(v_plant->>'kind')->>'item';
  update islands set
    planted = planted - v_key,
    resources = isla_add(resources, jsonb_build_object(v_refund, 1), 1),
    updated_at = now()
  where id = v_island.id;
  return isla_state(v_island.id);
end $$;

create or replace function public.upgrade_station_instance(p_uid text, p_from_level int) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_island islands := isla_lock_island();
  d island_decor;
  v_cost jsonb;
begin
  select * into d from island_decor where island_id = v_island.id and uid = p_uid;
  if d.id is null or d.level is distinct from p_from_level or d.level >= 5 then
    raise exception 'NOT_ALLOWED';
  end if;
  v_cost := isla_station_config()->'levels'->(d.level - 1)->'upgradeCost';
  if v_cost is null then raise exception 'NOT_ALLOWED'; end if;
  perform isla_pay(v_island.id, v_cost);
  update island_decor set level = d.level + 1 where id = d.id;
  update islands set updated_at = now() where id = v_island.id;
  return isla_state(v_island.id);
end $$;

create or replace function public.queue_station_job(p_uid text, p_recipe text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_island islands := isla_lock_island();
  d island_decor;
  sc jsonb := isla_station_config();
  pc jsonb := isla_production_config();
  v_station text;
  v_recipe jsonb;
  v_lvl jsonb;
  v_slot int;
  v_base double precision;
  v_seconds double precision;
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
  perform isla_pay(v_island.id, v_recipe->'input');
  v_seconds := v_base / (v_lvl->>'speed')::float / case when isla_together(v_island.id) then 2 else 1 end;
  insert into island_crafting_queue (island_id, station_type, station_id, recipe_key, slot, completes_at)
    values (v_island.id, v_station, p_uid, p_recipe, v_slot, now() + make_interval(secs => v_seconds));
  update islands set updated_at = now() where id = v_island.id;
  return isla_state(v_island.id);
end $$;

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
  v_recipe := coalesce(isla_config()->'recipes'->q.recipe_key, isla_production_config()->'recipes'->q.recipe_key);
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

-- ---------------------------------------------------------------------------
-- Function privileges
-- ---------------------------------------------------------------------------
revoke execute on function public.isla_state(uuid) from public, anon, authenticated;
revoke execute on function public.isla_station_config() from public, anon;

revoke execute on function
  public.place_production_building(text, int, int, int),
  public.uproot_planted_node(int, int),
  public.upgrade_station_instance(text, int),
  public.queue_station_job(text, text),
  public.claim_station_job(text, int)
  from public, anon;

grant execute on function
  public.place_production_building(text, int, int, int),
  public.uproot_planted_node(int, int),
  public.upgrade_station_instance(text, int),
  public.queue_station_job(text, text),
  public.claim_station_job(text, int)
  to authenticated;


-- ===========================================================================
-- 008_helpers_and_cooking.sql
-- ===========================================================================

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


-- ===========================================================================
-- 009_chat_and_polish.sql
-- ===========================================================================

-- Isla Step J: In-game two-player pixel chat, system activity feed,
-- shared island_dishes table, UUID station_decor_id queue FK, and helper perk_enabled.
-- Run AFTER 001_init.sql through 008_helpers_and_cooking.sql. Safe to run again.
-- Note: Layered as 009 (repo already has 004_farming.sql through 008_helpers_and_cooking.sql).
-- Strictly zero emojis, zero mangoes, zero ampalaya, and zero string beans.

-- ---------------------------------------------------------------------------
-- Schema updates (idempotent)
-- ---------------------------------------------------------------------------
alter table public.island_decor
  add column if not exists level smallint not null default 1 check (level between 1 and 5);

alter table public.island_crafting_queue
  add column if not exists station_decor_id uuid references public.island_decor (id) on delete cascade;

alter table public.island_helpers
  add column if not exists perk_enabled boolean not null default true;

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

-- Shared pantry, gifted dishes, and table-served meals
create table if not exists public.island_dishes (
  id uuid primary key default gen_random_uuid(),
  island_id uuid not null references public.islands (id) on delete cascade,
  recipe_key text not null,
  quality text not null default 'normal' check (quality in ('normal', 'star')),
  cooked_by uuid references auth.users (id) on delete set null,
  shared_to uuid references auth.users (id) on delete set null,
  share_note text not null default '' check (char_length(share_note) <= 60),
  table_decor_id uuid references public.island_decor (id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists island_dishes_island_idx on public.island_dishes (island_id, created_at desc);

-- Two-player pixel chat & system activity feed
create table if not exists public.island_chat_messages (
  id uuid primary key default gen_random_uuid(),
  island_id uuid not null references public.islands (id) on delete cascade,
  sender_id uuid references auth.users (id) on delete set null,
  sender_name text not null default 'System' check (char_length(sender_name) <= 40),
  message text not null check (char_length(message) between 1 and 200),
  is_system boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists island_chat_island_created_idx
  on public.island_chat_messages (island_id, created_at desc);

-- Strict RLS lockdown (read-only for island members; mutations go through RPCs)
alter table public.island_dishes enable row level security;
alter table public.island_chat_messages enable row level security;

drop policy if exists "island_dishes_select" on public.island_dishes;
create policy "island_dishes_select" on public.island_dishes
  for select using (public.is_island_member(island_id));

drop policy if exists "island_chat_select" on public.island_chat_messages;
create policy "island_chat_select" on public.island_chat_messages
  for select using (public.is_island_member(island_id));

-- Add new tables to supabase_realtime publication safely
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'island_dishes'
    ) then
      alter publication supabase_realtime add table public.island_dishes;
    end if;
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'island_chat_messages'
    ) then
      alter publication supabase_realtime add table public.island_chat_messages;
    end if;
  end if;
end $$;

-- 11 tells the game that this file has run
alter table public.islands alter column map_version set default 11;
update public.islands set map_version = 11 where map_version = 10;

-- ---------------------------------------------------------------------------
-- Updated isla_state (adds chat feed & map_version = 11)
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
        'uid', d.uid, 'level', d.level)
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

-- ---------------------------------------------------------------------------
-- Step J RPC: send_chat_message (atomic, sanitized, emoji-free, max 200 chars)
-- ---------------------------------------------------------------------------
create or replace function public.send_chat_message(
  p_message text, p_is_system boolean default false)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_island islands := isla_lock_island();
  v_name text;
  v_clean text;
  v_row island_chat_messages;
begin
  -- Strip control characters and trim to 200 chars
  v_clean := left(btrim(regexp_replace(coalesce(p_message, ''), '[[:cntrl:]]+', ' ', 'g')), 200);
  if v_clean = '' then
    raise exception 'NOT_ALLOWED';
  end if;
  if coalesce(p_is_system, false) then
    v_name := 'Island';
  else
    select coalesce(nullif(btrim(display_name), ''), 'Islander') into v_name
      from player_profiles where id = auth.uid();
  end if;
  insert into island_chat_messages (island_id, sender_id, sender_name, message, is_system)
    values (v_island.id, auth.uid(), left(coalesce(v_name, 'Islander'), 40), v_clean, coalesce(p_is_system, false))
    returning * into v_row;
  return jsonb_build_object(
    'id', v_row.id,
    'sender_id', v_row.sender_id,
    'sender_name', v_row.sender_name,
    'message', v_row.message,
    'is_system', v_row.is_system,
    'created_at', isla_ms(v_row.created_at)
  );
end $$;

-- ---------------------------------------------------------------------------
-- Function privileges
-- ---------------------------------------------------------------------------
revoke execute on function public.isla_state(uuid) from public, anon, authenticated;
revoke execute on function public.send_chat_message(text, boolean) from public, anon;
grant execute on function public.send_chat_message(text, boolean) to authenticated;


-- ===========================================================================
-- 010_tinker_and_workstations.sql
-- ===========================================================================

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


-- ===========================================================================
-- 011_expanded_recipes.sql
-- ===========================================================================

-- Isla Step L: Expanded recipe chains for Sawmill, Kiln, Deep Quarry, Composter,
-- Fish Hatchery, and Seed Mill, plus Sell Goods RPC (Shell Coins).
-- Run AFTER 001_init.sql through 010_tinker_and_workstations.sql. Safe to run again.
-- Note: Layered as 011 (repo already has 006..010). Strictly zero emojis, zero mangoes.

-- Mirrors src/game/config/expandedRecipes.ts; `npm test` compares them.
create or replace function public.isla_expanded_recipes_config() returns jsonb
language sql immutable set search_path = public as $fn$
select $expanded$
{
  "recipes": {
    "saw_chips": {"station":"sawmill","input":{"wood":12},"output":{"woodChips":6},"seconds":25},
    "saw_bamboo_slats": {"station":"sawmill","input":{"wood":8},"output":{"bambooSlats":3},"seconds":35},
    "saw_stakes": {"station":"sawmill","input":{"wood":6},"output":{"woodenStakes":4},"seconds":25},
    "saw_crate": {"station":"sawmill","input":{"planks":4,"sturdyRope":2},"output":{"shippingCrate":1},"seconds":60},
    "kiln_charcoal": {"station":"kiln","input":{"wood":8},"output":{"charcoal":4},"seconds":30},
    "kiln_bricks": {"station":"kiln","input":{"clay":6},"output":{"firedBricks":3},"seconds":45},
    "kiln_pot": {"station":"kiln","input":{"clay":4,"stone":2},"output":{"ceramicPot":2},"seconds":45},
    "kiln_cobble": {"station":"kiln","input":{"stone":6,"charcoal":2},"output":{"smoothCobble":2},"seconds":40},
    "quarry_dredge": {"station":"quarry","input":{"wood":4,"sturdyRope":1},"output":{"clay":12,"stone":8},"seconds":50},
    "quarry_iron_vein": {"station":"quarry","input":{"planks":1,"charcoal":2},"output":{"ironOre":10,"stone":6},"seconds":60,"minLevel":2},
    "quarry_basalt_bore": {"station":"quarry","input":{"planks":2,"charcoal":2},"output":{"obsidian":6,"crystal":4},"seconds":90,"minLevel":3},
    "compost_mulch": {"station":"composter","input":{"woodChips":6,"berries":4},"output":{"richMulch":3},"seconds":45},
    "compost_super": {"station":"composter","input":{"compost":2,"charcoal":1},"output":{"superFertilizer":2},"seconds":90},
    "fry_lagoon": {"station":"hatchery","input":{"wheat":3,"berryJam":2},"output":{"lagoonFry":2},"seconds":60},
    "fry_golden": {"station":"hatchery","input":{"wheat":4,"truffle":2,"coconutSyrup":1},"output":{"goldenFry":1},"seconds":150,"minLevel":3},
    "mill_flour": {"station":"seed_mill","input":{"wheat":4},"output":{"flour":3},"seconds":30},
    "mill_animal_feed": {"station":"seed_mill","input":{"wheat":3,"carrot":2,"potato":2},"output":{"animalFeed":5},"seconds":45},
    "mill_wildflowers": {"station":"seed_mill","input":{"berries":4,"wheatSeeds":2},"output":{"wildflowerSeeds":3},"seconds":35}
  },
  "sellable": {
    "shippingCrate": 85,
    "ceramicPot": 45,
    "berryJam": 35,
    "coconutSyrup": 38,
    "pickledCarrots": 30,
    "saltedFish": 42,
    "countryBread": 25,
    "goldenScone": 50,
    "islandHash": 75,
    "berryTart": 90,
    "truffleFlatbread": 110
  }
}
$expanded$::jsonb
$fn$;

-- 13 tells the game that this file has run
alter table public.islands alter column map_version set default 13;
update public.islands set map_version = 13 where map_version = 12;

-- ---------------------------------------------------------------------------
-- Step L RPC: sell_good (atomic Shell Coin sale)
-- ---------------------------------------------------------------------------
create or replace function public.sell_good(p_item text, p_amount int) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_island islands := isla_lock_island();
  v_price int := (isla_expanded_recipes_config()->'sellable'->>p_item)::int;
begin
  if v_price is null or p_amount is null or p_amount < 1 then
    raise exception 'NOT_ALLOWED';
  end if;
  perform isla_pay(v_island.id, jsonb_build_object(p_item, p_amount));
  update islands set
    resources = isla_add(resources, jsonb_build_object('shellCoins', v_price * p_amount), 1),
    updated_at = now()
  where id = v_island.id;
  return isla_state(v_island.id);
end $$;

-- ---------------------------------------------------------------------------
-- Function privileges
-- ---------------------------------------------------------------------------
revoke execute on function public.isla_expanded_recipes_config() from public, anon;
revoke execute on function public.sell_good(text, int) from public, anon;
grant execute on function public.sell_good(text, int) to authenticated;


-- ===========================================================================
-- 012_fix_tinker_and_clear_node.sql
-- ===========================================================================

-- Isla Step M patch: fix hiring/upgrading tinker_raccoon & tinkerAuto perk toggle,
-- support text uid in set_station_auto_recipe, and add clear_node RPC for
-- permanently removing regeneratable resource nodes (berry bushes, clay, obsidian, etc.).
-- Run AFTER 001_init.sql through 011_expanded_recipes.sql. Safe to run again.

-- 14 tells the game that this file has run
alter table public.islands alter column map_version set default 14;
update public.islands set map_version = 14 where map_version = 13;

-- Track accrual for Ranch Capybara & Fisher Cat Harvest Chest drops
alter table public.islands
  add column if not exists extra_helper_since jsonb not null default '{}'::jsonb,
  add column if not exists extra_helper_banked jsonb not null default '{}'::jsonb;

-- Updated isla_state so decor rows include auto_recipe_key for the Auto-Queue UI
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
        'uid', d.uid, 'level', d.level, 'auto_recipe_key', d.auto_recipe_key)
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
revoke execute on function public.isla_state(uuid) from public, anon, authenticated;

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
    extra_helper_since = case when p_id in ('capybara', 'fisher_cat')
      then jsonb_set(extra_helper_since, array[p_id], to_jsonb(isla_ms(now())))
      else extra_helper_since end,
    updated_at = now()
  where id = v_island.id;
  return isla_state(v_island.id);
end $$;

-- Collect Harvest Chest including Ranch Capybara (milk/egg/truffle/compost) & Fisher Cat (fish)
create or replace function public.collect_harvest_chest() returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_island islands := isla_lock_island();
  h island_helpers;
  v_total double precision;
  v_whole bigint;
  v_loot jsonb := '{}';
  v_cap_hrs double precision := (isla_config()->'chestHours'->>(coalesce((v_island.landmarks->>'lighthouse')::int, 0)))::float;
  v_extra_id text;
  v_lvl int;
  v_perk boolean;
  v_since bigint;
  v_banked double precision;
  v_rate double precision;
  v_hrs double precision;
  v_each bigint;
  v_rem bigint;
  v_drops text[] := array['milk', 'egg', 'truffle', 'compost'];
  v_idx int;
  v_since_map jsonb := coalesce(v_island.extra_helper_since, '{}'::jsonb);
  v_banked_map jsonb := coalesce(v_island.extra_helper_banked, '{}'::jsonb);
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

  foreach v_extra_id in array array['capybara', 'fisher_cat'] loop
    v_lvl := coalesce((v_island.extra_helpers->>v_extra_id)::int, 0);
    if v_lvl < 1 then continue; end if;
    v_perk := coalesce((v_island.helper_perks->>(case when v_extra_id = 'capybara' then 'capybaraTend' else 'fisherCast' end))::boolean, true);
    v_banked := coalesce((v_banked_map->>v_extra_id)::float, 0);
    v_since := coalesce((v_since_map->>v_extra_id)::bigint, isla_ms(now()));
    if v_perk then
      v_rate := (isla_cooking_config()->'extraHelpers'->v_extra_id->'rates'->>(least(v_lvl, 5) - 1))::float;
      v_hrs := greatest(0, isla_ms(now()) - v_since) / 3600000.0;
      v_total := least(v_rate * v_cap_hrs, v_banked + v_rate * v_hrs);
    else
      v_total := v_banked;
    end if;
    v_whole := floor(v_total + 1e-6);
    if v_whole > 0 then
      if v_extra_id = 'fisher_cat' then
        v_loot := isla_add(v_loot, jsonb_build_object('fish', v_whole), 1);
      else
        v_each := v_whole / 4;
        v_rem := v_whole % 4;
        for v_idx in 1..4 loop
          if (v_each + case when (v_idx - 1) < v_rem then 1 else 0 end) > 0 then
            v_loot := isla_add(v_loot, jsonb_build_object(v_drops[v_idx], v_each + case when (v_idx - 1) < v_rem then 1 else 0 end), 1);
          end if;
        end loop;
      end if;
    end if;
    v_banked_map := jsonb_set(v_banked_map, array[v_extra_id], to_jsonb(greatest(0, v_total - v_whole)));
    v_since_map := jsonb_set(v_since_map, array[v_extra_id], to_jsonb(isla_ms(now())));
  end loop;

  if v_loot = '{}'::jsonb then raise exception 'NOT_ALLOWED'; end if;
  update islands set
    resources = isla_add(resources, v_loot, 1),
    extra_helper_since = v_since_map,
    extra_helper_banked = v_banked_map,
    updated_at = now()
  where id = v_island.id;
  return isla_state(v_island.id);
end $$;
revoke execute on function public.collect_harvest_chest() from public, anon;
grant execute on function public.collect_harvest_chest() to authenticated;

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

-- Multi-pin aware Tinker Raccoon cycle (Lv.1-2: 1 pin, Lv.3-4: 2 pins, Lv.5: 3 pins)
create or replace function public.run_tinker_raccoon_cycle()
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_island islands := isla_lock_island();
  v_lvl int := coalesce((v_island.extra_helpers->>'tinker_raccoon')::int, 0);
  v_on boolean := coalesce((v_island.helper_perks->>'tinkerAuto')::boolean, true);
  v_wc jsonb := isla_workstation_config();
  v_ec jsonb := isla_expanded_recipes_config();
  v_speed double precision;
  v_limit int;
  q record;
  d record;
  v_pins text[];
  v_pin_key text;
  v_idx int;
  v_tries int;
  v_queued boolean;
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
  v_limit := case when v_lvl >= 5 then 3 when v_lvl >= 3 then 2 else 1 end;

  -- 1. Auto-collect completed craft slots across all stations
  for q in
    delete from island_crafting_queue
     where island_id = v_island.id and completes_at <= now()
     returning recipe_key
  loop
    v_recipe := coalesce(
      isla_config()->'recipes'->q.recipe_key,
      isla_production_config()->'recipes'->q.recipe_key,
      v_wc->'recipes'->q.recipe_key,
      v_ec->'recipes'->q.recipe_key
    );
    if v_recipe is not null then
      v_gain := v_recipe->'output';
      update islands set resources = isla_add(resources, v_gain, 1) where id = v_island.id;
    end if;
  end loop;

  -- 2. Auto-queue pinned recipes round-robin into open slots when materials exist
  for d in
    select * from island_decor
     where island_id = v_island.id and auto_recipe_key is not null and uid is not null
  loop
    v_pins := array(
      select btrim(p) from unnest(string_to_array(d.auto_recipe_key, ',')) p
       where btrim(p) <> ''
       limit v_limit
    );
    if coalesce(array_length(v_pins, 1), 0) = 0 then continue; end if;
    v_slots := (isla_station_config()->'levels'->(d.level - 1)->>'slots')::int;
    v_idx := 1;
    for v_free in
      select s from generate_series(0, v_slots - 1) s
       where not exists (
         select 1 from island_crafting_queue
          where island_id = v_island.id and coalesce(station_id, station_type) = d.uid and slot = s)
       order by s
    loop
      v_queued := false;
      for v_tries in 0..(array_length(v_pins, 1) - 1) loop
        v_pin_key := v_pins[((v_idx - 1 + v_tries) % array_length(v_pins, 1)) + 1];
        v_recipe := coalesce(
          isla_config()->'recipes'->v_pin_key,
          isla_production_config()->'recipes'->v_pin_key,
          v_wc->'recipes'->v_pin_key,
          v_ec->'recipes'->v_pin_key
        );
        if v_recipe is null then continue; end if;
        if (v_recipe->>'minLevel') is not null and d.level < (v_recipe->>'minLevel')::int then continue; end if;
        begin
          perform isla_pay(v_island.id, v_recipe->'input');
        exception when others then
          continue;
        end;
        v_secs := (v_recipe->>'seconds')::float
          / (isla_station_config()->'levels'->(d.level - 1)->>'speed')::float
          / v_speed
          / case when isla_together(v_island.id) then 2 else 1 end;
        insert into island_crafting_queue (island_id, station_type, station_id, recipe_key, slot, completes_at)
          values (v_island.id, coalesce(v_recipe->>'station', d.item_key), d.uid, v_pin_key, v_free, now() + make_interval(secs => v_secs));
        v_idx := ((v_idx - 1 + v_tries + 1) % array_length(v_pins, 1)) + 1;
        v_queued := true;
        exit;
      end loop;
      exit when not v_queued;
    end loop;
  end loop;

  update islands set updated_at = now() where id = v_island.id;
  return isla_state(v_island.id);
end $$;

-- Permanently remove any non-water land resource node (including regeneratable nodes)
create or replace function public.isla_node_kind(p_island uuid, p_x int, p_y int) returns text
language sql stable security definer set search_path = public as $$
  select case
    when i.planted ? k.key then i.planted->k.key->>'kind'
    when not (isla_resource_config()->'fish' ? k.letter) and i.depleted ? k.key then null
    else nullif(k.letter, '.') end
  from islands i,
    lateral (select p_x || ',' || p_y as key,
                    substr(isla_config()->'objects'->>p_y, p_x + 1, 1) as letter) k
  where i.id = p_island
$$;
revoke execute on function public.isla_node_kind(uuid, int, int) from public, anon, authenticated;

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


-- ===========================================================================
-- 013_mobile_bag_and_workstation_placement.sql
-- ===========================================================================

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


-- ===========================================================================
-- 014_sprout_frog_and_crop_signs.sql
-- ===========================================================================

-- Isla Step N: Sprout Frog farming helper, craftable Crop Signs with assigned_crop,
-- and server-authoritative set_crop_sign & run_sprout_frog_cycle RPCs.
-- Run AFTER 001_init.sql through 013_mobile_bag_and_workstation_placement.sql. Safe to run again.
-- Note: Layered as 014 (repo already has 008_helpers_and_cooking.sql through 013).
-- Strictly zero emojis, zero mangoes.

-- ---------------------------------------------------------------------------
-- Schema updates (idempotent)
-- ---------------------------------------------------------------------------
alter table public.island_decor
  add column if not exists assigned_crop text;

-- Support sprout_frog inside island_helpers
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

-- 16 tells the game that this file has run
alter table public.islands alter column map_version set default 16;
update public.islands set map_version = 16 where map_version = 15;

-- ---------------------------------------------------------------------------
-- Updated isla_state (includes assigned_crop on decor rows)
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

-- Update hire_or_upgrade_extra_helper to support sprout_frog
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

-- Update set_helper_perk to allow frogPlant & frogWater
create or replace function public.set_helper_perk(p_key text, p_on boolean) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_island islands := isla_lock_island();
begin
  if p_key not in ('timberReplant', 'crabBoost', 'capybaraTend', 'fisherCast', 'tinkerAuto', 'frogPlant', 'frogWater') then
    raise exception 'NOT_ALLOWED';
  end if;
  update islands set
    helper_perks = jsonb_set(helper_perks, array[p_key], to_jsonb(coalesce(p_on, false))),
    updated_at = now()
  where id = v_island.id;
  return isla_state(v_island.id);
end $$;

-- Assign a crop to a placed Crop Sign by tile coordinates
create or replace function public.set_crop_sign(p_x int, p_y int, p_crop_key text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_island islands := isla_lock_island();
  d island_decor;
begin
  if p_crop_key is not null and not (isla_farming_config()->'crops' ? p_crop_key) then
    raise exception 'NOT_ALLOWED';
  end if;
  select * into d from island_decor
    where island_id = v_island.id and item_key = 'crop_sign' and grid_x = p_x and grid_y = p_y;
  if d.id is null then raise exception 'NOT_ALLOWED'; end if;
  update island_decor set assigned_crop = p_crop_key where id = d.id;
  update islands set updated_at = now() where id = v_island.id;
  return isla_state(v_island.id);
end $$;

-- Server-authoritative Sprout Frog cycle: harvest ripe crops, replant Crop Sign patches, & water dry farmland
create or replace function public.run_sprout_frog_cycle() returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_island islands := isla_lock_island();
  v_lvl int := coalesce((v_island.extra_helpers->>'sprout_frog')::int, 0);
  v_plant boolean := coalesce((v_island.helper_perks->>'frogPlant')::boolean, true);
  v_water boolean := coalesce((v_island.helper_perks->>'frogWater')::boolean, true);
  v_fc jsonb := isla_farming_config();
  v_now bigint := isla_ms(now());
  v_crops jsonb := coalesce(v_island.crops, '{}'::jsonb);
  v_farm jsonb := coalesce(v_island.farmland, '{}'::jsonb);
  v_res jsonb := v_island.resources;
  v_key text;
  v_crop jsonb;
  v_secs double precision;
  v_grown double precision;
  v_yield jsonb;
  v_ykey text;
  v_yrange jsonb;
  -- flood-fill locals for Crop Sign replanting
  v_visited text[] := array[]::text[];
  v_comp text[];
  v_queue text[];
  v_cur text;
  v_cx int;
  v_cy int;
  v_nx int;
  v_ny int;
  v_nkey text;
  v_dx int;
  v_dy int;
  v_signs jsonb := '[]'::jsonb;
  v_touch jsonb;
  v_s jsonb;
  v_best_key text;
  v_best_crop text;
  v_best_dist int;
  v_dist int;
  v_skey text;
  v_seed text;
begin
  if v_lvl < 1 then return isla_state(v_island.id); end if;

  -- 1. Harvest mature crops into shared inventory
  for v_key, v_crop in select * from jsonb_each(v_island.crops) loop
    v_secs := (v_fc->'crops'->(v_crop->>'kind')->>'seconds')::float;
    v_grown := coalesce((v_crop->>'grown')::float, 0) + greatest(0, v_now - (v_crop->>'since')::bigint) / 1000.0;
    if v_grown >= v_secs then
      v_yield := v_fc->'crops'->(v_crop->>'kind')->'yields';
      for v_ykey, v_yrange in select * from jsonb_each(v_yield) loop
        v_res := isla_add(v_res, jsonb_build_object(v_ykey, (v_yrange->>0)::int), 1);
      end loop;
      v_crops := v_crops - v_key;
    end if;
  end loop;

  -- 2. Replant empty tilled farmland claimed by an assigned Crop Sign
  if v_plant then
    select coalesce(jsonb_agg(jsonb_build_object(
      'x', grid_x,
      'y', grid_y,
      'key', grid_x::text || ',' || grid_y::text,
      'crop', assigned_crop
    ) order by grid_x::text || ',' || grid_y::text), '[]'::jsonb)
    into v_signs
    from island_decor
    where island_id = v_island.id and item_key = 'crop_sign';

    if jsonb_array_length(v_signs) > 0 then
      for v_key in select jsonb_object_keys(v_farm) loop
        if v_key = any(v_visited) then continue; end if;
        -- BFS connected component of farmland
        v_comp := array[]::text[];
        v_queue := array[v_key];
        v_visited := array_append(v_visited, v_key);
        while array_length(v_queue, 1) > 0 loop
          v_cur := v_queue[1];
          v_queue := v_queue[2:array_length(v_queue, 1)];
          if v_queue is null then v_queue := array[]::text[]; end if;
          v_comp := array_append(v_comp, v_cur);
          v_cx := split_part(v_cur, ',', 1)::int;
          v_cy := split_part(v_cur, ',', 2)::int;
          for v_dx, v_dy in select * from (values (0,1),(1,0),(-1,0),(0,-1)) as d(dx,dy) loop
            v_nx := v_cx + v_dx;
            v_ny := v_cy + v_dy;
            v_nkey := v_nx::text || ',' || v_ny::text;
            if (v_farm ? v_nkey) and not (v_nkey = any(v_visited)) then
              v_visited := array_append(v_visited, v_nkey);
              v_queue := array_append(v_queue, v_nkey);
            end if;
          end loop;
        end loop;

        -- Find all Crop Signs orthogonally adjacent to this connected patch
        v_touch := '[]'::jsonb;
        for v_s in select * from jsonb_array_elements(v_signs) loop
          v_cx := (v_s->>'x')::int;
          v_cy := (v_s->>'y')::int;
          if ((v_cx::text || ',' || (v_cy + 1)::text) = any(v_comp))
             or (((v_cx + 1)::text || ',' || v_cy::text) = any(v_comp))
             or (((v_cx - 1)::text || ',' || v_cy::text) = any(v_comp))
             or ((v_cx::text || ',' || (v_cy - 1)::text) = any(v_comp)) then
            v_touch := v_touch || jsonb_build_array(v_s);
          end if;
        end loop;

        if jsonb_array_length(v_touch) = 0 then continue; end if;

        -- Assign each empty tile in the patch to its nearest touching sign (tie-break by key)
        foreach v_cur in array v_comp loop
          if v_crops ? v_cur then continue; end if;
          v_cx := split_part(v_cur, ',', 1)::int;
          v_cy := split_part(v_cur, ',', 2)::int;
          v_best_key := null;
          v_best_crop := null;
          v_best_dist := 2147483647;
          for v_s in select * from jsonb_array_elements(v_touch) loop
            v_dist := abs(v_cx - (v_s->>'x')::int) + abs(v_cy - (v_s->>'y')::int);
            v_skey := v_s->>'key';
            if v_dist < v_best_dist or (v_dist = v_best_dist and v_skey < v_best_key) then
              v_best_dist := v_dist;
              v_best_key := v_skey;
              v_best_crop := v_s->>'crop';
            end if;
          end loop;
          if v_best_crop is not null and (v_fc->'crops' ? v_best_crop) then
            v_seed := v_fc->'crops'->v_best_crop->>'seed';
            if coalesce((v_res->>v_seed)::int, 0) >= 1 then
              v_res := isla_add(v_res, jsonb_build_object(v_seed, 1), -1);
              v_crops := jsonb_set(
                v_crops,
                array[v_cur],
                jsonb_build_object('kind', v_best_crop, 'grown', 0, 'since', v_now)
              );
            end if;
          end if;
        end loop;
      end loop;
    end if;
  end if;

  -- 3. Water dry farmland tiles
  if v_water then
    for v_key in select jsonb_object_keys(v_island.farmland) loop
      if coalesce((v_farm->>v_key)::bigint, 0) < v_now then
        v_farm := jsonb_set(v_farm, array[v_key], to_jsonb(v_now + (v_fc->>'wateredMs')::bigint));
      end if;
    end loop;
  end if;

  update islands set
    crops = v_crops,
    farmland = v_farm,
    resources = v_res,
    updated_at = now()
  where id = v_island.id;
  return isla_state(v_island.id);
end $$;

revoke execute on function public.isla_state(uuid) from public, anon, authenticated;
revoke execute on function
  public.hire_or_upgrade_extra_helper(text, int),
  public.set_helper_perk(text, boolean),
  public.set_crop_sign(int, int, text),
  public.run_sprout_frog_cycle()
  from public, anon;

grant execute on function
  public.hire_or_upgrade_extra_helper(text, int),
  public.set_helper_perk(text, boolean),
  public.set_crop_sign(int, int, text),
  public.run_sprout_frog_cycle()
  to authenticated;


-- ===========================================================================
-- 015_livestock_butcher_appliances.sql
-- ===========================================================================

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


-- ===========================================================================
-- 016_chicken_recipes.sql
-- ===========================================================================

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


-- ===========================================================================
-- 017_coffee_drinks.sql
-- ===========================================================================

-- Isla: Coffee Maker expansion (Fresh Island Coffee, Americano, Caramel Macchiato)
-- Tracks coffee_ready_drink so the Together Mode partner bonus cup remembers its exact drink.
-- Run AFTER 001_init.sql through 016_chicken_recipes.sql. Safe to run again.
-- Strictly zero emojis, zero mangoes.

alter table public.islands
  add column if not exists coffee_ready_drink text;

-- Update isla_state to expose coffee_ready_drink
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
      'coffee_ready_drink', i.coffee_ready_drink,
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

drop function if exists public.brew_or_claim_coffee(text);
create or replace function public.brew_or_claim_coffee(p_op text, p_drink text default 'fresh_coffee') returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_island islands := isla_lock_island();
  v_now bigint := isla_ms(now());
  v_drink text;
  v_cost jsonb;
  v_dur bigint;
  v_buffs jsonb;
  v_ready boolean := v_island.coffee_ready;
  v_ready_drink text := v_island.coffee_ready_drink;
begin
  if p_op = 'brew' then
    v_drink := coalesce(p_drink, 'fresh_coffee');
    if v_drink = 'fresh_coffee' then
      v_cost := '{"coconuts":2,"milk":1}'::jsonb;
      v_dur := 15 * 60000;
    elsif v_drink = 'americano' then
      v_cost := '{"coconuts":2,"charcoal":1}'::jsonb;
      v_dur := 15 * 60000;
    elsif v_drink = 'caramel_macchiato' then
      v_cost := '{"coconuts":2,"milk":1,"coconutSyrup":1}'::jsonb;
      v_dur := 20 * 60000;
    else
      raise exception 'NOT_ALLOWED';
    end if;
    perform isla_pay(v_island.id, v_cost);
    if isla_together(v_island.id) then
      v_ready := true;
      v_ready_drink := v_drink;
    end if;
  elsif p_op = 'claim' then
    if not v_island.coffee_ready then raise exception 'NOT_ALLOWED'; end if;
    v_drink := coalesce(v_island.coffee_ready_drink, 'fresh_coffee');
    v_dur := case when v_drink = 'caramel_macchiato' then 20 * 60000 else 15 * 60000 end;
    v_ready := false;
    v_ready_drink := null;
  else
    raise exception 'NOT_ALLOWED';
  end if;

  select coalesce(jsonb_agg(b), '[]'::jsonb) into v_buffs
  from jsonb_array_elements(coalesce(v_island.food_buffs, '[]'::jsonb)) b
  where (b->>'endsAt')::bigint > v_now and b->>'dishId' <> v_drink;
  v_buffs := v_buffs || jsonb_build_array(jsonb_build_object(
    'dishId', v_drink, 'star', false, 'shared', (p_op = 'claim'), 'endsAt', v_now + v_dur
  ));
  if jsonb_array_length(v_buffs) > 2 then
    v_buffs := jsonb_build_array(v_buffs->(jsonb_array_length(v_buffs)-2), v_buffs->(jsonb_array_length(v_buffs)-1));
  end if;

  update islands set
    food_buffs = v_buffs,
    coffee_ready = v_ready,
    coffee_ready_drink = v_ready_drink,
    updated_at = now()
  where id = v_island.id;
  return isla_state(v_island.id);
end $$;

revoke execute on function public.isla_state(uuid) from public, anon, authenticated;
revoke execute on function public.brew_or_claim_coffee(text, text) from public, anon;
grant execute on function public.brew_or_claim_coffee(text, text) to authenticated;
