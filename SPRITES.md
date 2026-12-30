# SPRITES.md — Procedural Pixel Art & Web Audio Specification

## 1. Rendering Rules
- Base tile size: **16x16 logical pixels** (landmarks and large props use **32x32** / 2x2 tile footprints).
- Display scaling: Integer zoom (`3x` = 48px tiles on mobile, `3x` or `4x` = 64px tiles on desktop) with `ctx.imageSmoothingEnabled = false` and CSS `image-rendering: pixelated`.
- Perspective: Top-down square grid with a 3/4 front-facing tilt on trees, rocks, critters, avatars, and landmarks so sprites overlap slightly upward for diorama depth.
- All UI icons (`16x16`) are baked from the exact same sprite baker into cached data URLs for React `<img className="pixelated" />` tags—never use Unicode emojis.

## 2. Locked 20-Color Tropical Palette (`src/assets/palette.ts`)
Every sprite matrix uses single-character keys mapped strictly to these 20 colors:

| Key | Hex | Usage |
| :--- | :--- | :--- |
| `.` | transparent | Background transparency |
| `K` | `#1A1C2C` | Deep ink outline / shadows |
| `W` | `#F4F4F4` | Pure white highlights / seafoam / clouds |
| `M` | `#D7E8F0` | Soft mist / pale cloud shade |
| `S` | `#F4D29C` | Sunlit warm sand / parchment |
| `D` | `#C28D5E` | Dark sand / light plank wood |
| `B` | `#7A442A` | Tree bark / dark timber / signboard frame |
| `E` | `#472D23` | Deep wood shadow / soil |
| `L` | `#A8E05F` | Sunlit leaf / grass highlight |
| `G` | `#63AB3F` | Mid grass / palm fronds |
| `F` | `#3B7D4F` | Deep foliage shadow / bamboo shade |
| `T` | `#73EFE8` | Shallow water sparkle / crystal highlight |
| `U` | `#4FA4B8` | Lagoon teal water |
| `O` | `#2E6F95` | Deep ocean blue |
| `R` | `#8B93AF` | Stone / iron mid-tone |
| `A` | `#5A607A` | Stone shadow / obsidian mid |
| `V` | `#333941` | Volcanic basalt / dark iron |
| `C` | `#E86A73` | Coral / crab red / pixel heart / roof tile |
| `Y` | `#FFD541` | Gold coin / lantern glow / starlight / koi |
| `P` | `#B55088` | Hibiscus / pearl tint / meteorite amethyst |

## 3. Sprite Baker Specification (`src/assets/spriteBaker.ts`)
- Accepts `Record<string, string[]>` where each entry is 16 or 32 rows of 16 or 32 characters (32x16 is used by wide furniture, 16x32 by the same turned).
- Compiles each matrix once at boot into:
  1. `HTMLCanvasElement` (for 60fps `ctx.drawImage` rendering)
  2. `string` PNG Data URL (for crisp pixel icons inside React HUD menus)
- Supports a `tintMap` option for avatar hair/outfit swaps and white hit-flash silhouette variants (`bakeFlashVariant`).

## 4. Required Sprite Manifest (2 Frames Minimum for Animated Tiles/Entities)
- **Terrain (16x16):** `water_deep_0/1`, `water_shallow_0/1`, `sand_0/1`, `grass_0/1`, `volcanic_ground`, `fog_wisp` (32x16, scattered unevenly over both mist sheets), `wood_path`.
- **Resource Nodes (16x16):** `palm_tree_0/1`, `stump`, `rock_boulder`, `rubble`, `tide_pool_0/1`, `bamboo_clump_0/1`, `berry_bush`, `clay_bank`, `coral_reef_0/1`, `iron_cave`, `obsidian_vein`, `starlight_crater_0/1`, `sapling_0/1`, `bamboo_shoot`, `bamboo_shoot_1`, `fished_out_pool`.
- **Turned art:** `<id>_side` faces west (east is its mirror), `<id>_back` faces north; items without
  them only mirror. Sides: fence, bench, bed, couch, chair, stove, table, sink, fireplace. Backs:
  fence, bench, bed, couch, chair, stove. Never draw a sprite rotated.
- **Helpers (16x16, idle + walk frames):** `timber_spirit_0/1`, `crab_miner_0/1`, `fisher_cat_0/1`, `capybara_0/1`, `pearl_otter_0/1`, `starlight_moth_0/1`.
- **Props & Landmarks:** `signboard` (16x16), `harvest_chest_closed`, `harvest_chest_ready` (16x16), `lantern_off`, `lantern_lit` (16x16), `lighthouse_1..5` (32x32), `greenhouse_1..5` (32x32), `cafe_1..5` (32x32), `observatory_1..5` (32x32), `junk_boat_0/1` (32x32), `golden_koi_0/1` (16x16), `meteor_geode_0/1` (16x16).
- **Avatars (16x16):** `avatar_idle_0/1`, `avatar_walk_0/1`, `avatar_swing`, plus swappable hat/hair overlay sprites (`sun_hat`, `beanie`, `flower_crown`, `captain_cap`).
- **UI & Emote Icons (16x16 — Zero Emojis):**
  - Resources: `icon_wood`, `icon_stone`, `icon_fish`, `icon_bamboo`, `icon_berry`, `icon_coconut`, `icon_iron`, `icon_shell`, `icon_obsidian`, `icon_starlight`, `icon_coin`, `icon_heart_gem`.
  - Nav & Tools: `icon_island`, `icon_helper`, `icon_craft`, `icon_book`, `icon_decor`, `icon_axe`, `icon_pickaxe`, `icon_rod`, `icon_basket`, `icon_sound_on`, `icon_sound_off`.
  - Pixel Emote Speech Bubbles: `emote_heart`, `emote_wave`, `emote_alert`, `emote_fish`.

- **Stations (16x16):** `sawmill`, `kiln`, `workbench` (`src/assets/sprites/structures.ts`). Smoke puffs and the ready bubble (`emote_alert`) are drawn by the renderer.
- **Decor (16x16):** `wood_path`, `stone_path`, `woven_rug` (flat, walkable), `wooden_fence`, `flower_bed`, `wood_bench`, `campfire_0/1`.
- **HUD (16x16):** `icon_settings` (dock), `icon_recenter` (map button), `icon_help` (How to play, in the panel header), `icon_rotate`, `icon_sapling`, `icon_bamboo_shoot`, `fish_fry`.

- **Island Cabin:** `island_cabin` (32x32) and the badge icon `icon_cabin` (16x16), in `src/assets/sprites/indoorDecor.ts`. Chimney smoke is drawn by the renderer.
- **Indoor catalog** (same file, the `indoor` sheet): 32x32 `double_bed`, `woven_carpet`, `wall_window_curtain`; 32x16 `cozy_couch`, `wooden_table`, `kitchen_sink_counter`, `fireplace_0/1`; 16x16 `dining_chair`, `bookshelf`, `nightstand`, `potted_monstera`, `wall_painting`, `kitchen_stove`, `retro_fridge`, `coffee_maker`, `standing_lamp`, `retro_radio`.
- **Room shell:** floors, walls, windows and the doormat are drawn by code in `src/game/engine/drawCabin.ts`.

- **Fog of war:** terrain, nodes and points of interest are drawn first, then two drifting layers of mist in world space: a mist sheet (4 px/s sideways) at 0.58, 0.78 or 0.92 alpha for tiles 1, 2 or 3+ from open land, and sparser wisps (diagonal) at 0.22. Open tiles beside fog get a 6px stepped bleed (0.28, 0.14, 0.06), pre-baked for all neighbour combinations by `bakeFogEdges()`.
- **Animals** (`src/assets/sprites/animals.ts`, 16x16, facing east, mirrored for west): `cow_0/1`, `calf_0/1`, `chicken_0/1`, `chick_0/1`, `pig_0/1`, `piglet_0/1`. Love hearts and item bubbles are drawn by the renderer.
- **Farming** (`src/assets/sprites/farm.ts`): `farmland_dry`, `farmland_wet`, `tall_grass`, `crop_<wheat|carrot|potato|pumpkin|melon>_0..3`, `stone_well`, `fence_gate` (`_side`, `_half`, `_open`) and the farm-goods icons.
- **Production Buildings & Bakery** (`src/assets/sprites/production.ts`, locked 20-color palette, zero emojis): `deep_quarry` (32x32), `composter` (16x16), `fish_hatchery` (32x16), `animal_barn` (32x32), `chicken_coop` (32x32), `seed_mill` (32x32), `bakery` (32x16); icons `icon_clay`, `icon_iron`, `icon_berry`, `icon_coconut`, `icon_coin`, `icon_bread`, `icon_scone`, `icon_hash`, `icon_tart`, `icon_flatbread`, and buff badges `icon_buff_growth`, `icon_buff_swing`, `icon_buff_crit`, `icon_buff_drops`.
- **Fishing** (`src/assets/sprites/fishing.ts` & `avatar_cast` in `avatars.ts`, locked 20-color palette, zero emojis): `rod_driftwood`, `rod_bamboo`, `rod_iron`, `rod_starlight`, `bobber_idle_0/1`, `bobber_bite`, `icon_bait`, `icon_treasure_chest`, `fish_tide`, `fish_snapper`, `fish_lagoon_carp`, `fish_deep_tuna`, `fish_lantern`, `fish_golden_koi`.
- **Build Category Tab Icons** (`src/assets/sprites/uiIcons.ts`, 16x16): `icon_tab_production`, `icon_tab_ranch`, `icon_tab_landmarks`, `icon_tab_decor`.

## 5. Day / Golden Hour / Night Lighting Overlay
Synced to local device clock (with a manual debug toggle in Settings):
- **Day (06:00-16:59):** Clear full brightness.
- **Golden Hour (17:00-18:59):** Warm amber multiply tint (`rgba(255, 160, 80, 0.16)`).
- **Night (19:00-05:59):** Deep twilight indigo overlay (`rgba(20, 26, 58, 0.42)`) with radial golden additive light pools carved around `lantern_lit`, `lighthouse`, `campfire`, `starlight_moth`, and floating pixel fireflies.

## 6. Procedural Web Audio SFX (`src/audio/sfx.ts`)
- Muted until first user tap (respects mobile autoplay policy) with an explicit pixel audio toggle in the top bar.
- Synthesized sounds:
  - `sfxChop`: Short pitched triangle-to-noise thud.
  - `sfxMine`: High metallic square ping with fast decay.
  - `sfxSplash`: Filtered white-noise sweep.
  - `sfxCrit`: Ascending 3-note major arpeggio chime (`C5 -> E5 -> G5`).
  - `sfxUnlockFog`: Soft airy low-pass noise swell + warm fifth chord.
  - `sfxCoin`: Crisp two-tone retro ding (`B5 -> E6`).
  - `sfxCoopSpawn`: Distinct bell fanfare alerting both players.
  - `toggleRadio`: a slow random walk over a C pentatonic scale; silent while muted or hidden, off on leaving the cabin.

## 5. Step I Helpers & Cooking Icons (16x16, Locked 20-Color Palette)
- **Helpers (`src/assets/sprites/helpers.ts`):** `capybara_0`, `capybara_1` (Ranch Capybara, 2-frame idle/walk), `fisher_cat_0`, `fisher_cat_1` (Fisher Cat, 2-frame idle/walk).
- **Food Icons (`src/assets/sprites/food.ts`, merged into `uiIcons`):** `food_tide_skewers`, `food_garlic_fish`, `food_truffle_pasta`, `food_egg_omelette`, `food_potato_stew`, `food_pumpkin_pie`, `food_berry_broth`, `food_country_loaf`, `food_berry_tart`, `food_coconut_pie`, `food_herb_flatbread`, `food_melon_cooler`, `food_coconut_coffee`, `food_halo_halo` (strictly zero mangoes, zero ampalaya, zero string beans, zero emojis).
- **Chat Icon (`src/assets/sprites/uiIcons.ts`):** `icon_chat` (16x16 pixel speech bubble with 3 dots).
- **Chat Chime (`src/audio/sfx.ts`):** `sfxChat` (soft two-note sine ping `G5 -> C6`, low gain).

## 6. Step K Tinker Raccoon, Workstations & Gourmet Icons (Locked 20-Color Palette)
- **Helper (`src/assets/sprites/helpers.ts`, 16x16):** `tinker_raccoon_0`, `tinker_raccoon_1`.
- **Workstations (`src/assets/sprites/workstations.ts`):** `dairy_press` (16x16), `preserves_barrel` (16x16), `brewing_bar` (32x16), `loom` (32x16), `glassblower` (32x16), `foundry` (32x16).
- **Intermediate & Dish Icons (16x16, merged into `uiIcons`):** `icon_butter`, `icon_aged_cheese`, `icon_berry_jam`, `icon_coconut_syrup`, `icon_pickled_carrots`, `icon_salted_fish`, `icon_coconut_coffee`, `icon_berry_tea`, `icon_melon_fizz`, `icon_spiced_milk`, `icon_woven_cloth`, `icon_sturdy_rope`, `icon_glass_pane`, `icon_starlight_glass`, `icon_iron_ingot`, `icon_iron_nails`, `icon_forged_steel`, `food_cheesy_potatoes`, `food_garlic_butter_bread`, `food_truffle_cheese_tart`, `food_creamy_fish_chowder`.

## 7. Step L Expanded Recipe Icons (16x16, Locked 20-Color Palette)
- `src/assets/sprites/expandedRecipes.ts` (merged into `uiIcons`): `icon_wood_chips`, `icon_bamboo_slats`, `icon_wooden_stakes`, `icon_shipping_crate`, `icon_charcoal`, `icon_fired_bricks`, `icon_ceramic_pot`, `icon_smooth_cobble`, `icon_rich_mulch`, `icon_super_fertilizer`, `icon_lagoon_fry`, `icon_golden_fry`, `icon_flour`, `icon_animal_feed`, `icon_wildflower_seeds`, `icon_obsidian`, `icon_crystal`.
- **Bag Icon (`src/assets/sprites/uiIcons.ts`, 16x16):** `icon_bag`.

## 8. Step N Sprout Frog & Crop Sign (16x16, Locked 20-Color Palette)
- **Helper (`src/assets/sprites/helpers.ts`):** `sprout_frog_0`, `sprout_frog_1` (idle/hop frames with leaf sprout), `sprout_frog_water` (watering splash frame).
- **Structure (`src/assets/sprites/farm.ts`):** `crop_sign` (wooden post + blank plaque; assigned crop's icon renders dynamically on top).

## 9. Step O Butcher Bear, Smokehouse & Meat Dishes (Locked 20-Color Palette)
- **Helper (`src/assets/sprites/helpers.ts`, 16x16):** `butcher_bear_0`, `butcher_bear_1`.
- **Workstation (`src/assets/sprites/stepO.ts`, 32x16):** `smokehouse`, `smokehouse_0`, `smokehouse_1` (animated chimney smoke while active).
- **Raw & Processed Icons (`src/assets/sprites/stepO.ts`, 16x16):** `icon_raw_beef`, `icon_raw_poultry`, `icon_raw_pork`, `icon_leather`, `icon_feathers`, `icon_beef_jerky`, `icon_smoked_bacon`, `icon_smoked_poultry`, `icon_cured_leather`.
- **Dish Icons (`src/assets/sprites/stepO.ts`, 16x16):** `dish_adobo`, `dish_sisig`, `dish_beef_stew`, `dish_bacon_eggs`, `dish_fresh_coffee`.
- **Chicken Dish Icons (`src/assets/sprites/food.ts`, 16x16):** `dish_chicken_pastil`, `dish_fried_chicken`, `dish_coconut_chicken`, `dish_cheesy_chicken`, `dish_truffle_roast`.
- **Coffee Maker Drink Icons (`src/assets/sprites/food.ts`, 16x16):** `dish_americano`, `dish_caramel_macchiato`.