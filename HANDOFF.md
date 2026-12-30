# HANDOFF.md

## Status: Update Step O implemented (2026-12-29)

The world is a 64x64 archipelago (256 plots) with translucent mist fog, viewport culling, 2x-4x zoom and a
minimap. Step B added 14 lootable caches, 9 repairable structures, 3 blueprint decor items and a
cut-off southern islet (GAMEPLAY.md 4c). Step C added the craftable Island Cabin, its interior and
17 indoor items (GAMEPLAY.md 4d). Step D added a phone-landscape layout, 4-way rotation, a movable
signboard and Harvest Chest, and finite, replantable resources (GAMEPLAY.md 4e). Step E added crop
farming, five crops, wild grass, cows, chickens, pigs, fence gates and the Stone Well (GAMEPLAY.md
4f, 4g). Step F added Deep Quarry, Composter, Fish Hatchery, Animal Barn, Chicken Coop, Seed Mill &
Silo, Brick Oven / Bakery, 15m meal buffs, Shell Coins, animal renaming, held-item Realtime Presence
sync, and `005_production_buildings.sql` (GAMEPLAY.md 4h). Step G added craftable Fishing Rods
(Tiers 1-4), Fishing Bait, active casting/bobber/Pixel Reel Bar mechanics, 6 fish species, Sunken
Treasure, live co-op fishing line sync, Proximity Spark, and `006_fishing_rods.sql` (GAMEPLAY.md 4i).
Step H added strict 4-directional A* pathfinding with blocked `X` indicator and `sfxBlocked`, instant
sapling/shoot uprooting with refund, standardized 4-category Build tab with custom 16x16 pixel icons,
multiple crafting station instances with independent `Lv.1..5` upgrades & queues, canvas badges/bars,
and `007_stations_and_pathfinding.sql` (GAMEPLAY.md 4j). Step I added Ranch Capybara & Fisher Cat
roaming helpers, toggleable perks (Timber Spirit auto-replant, Crab Miner `+15%` Quarry/Kiln aura
within 4 tiles of Harvest Chest), 14-dish Recipe Book across 4 categories with mastery & Star-Quality
dishes, Pantry (Eat/Sell/Share/Serve on Cabin table), Shared Plate daily Heart Gem bonus, live
`dish_shared` toast, and `008_helpers_and_cooking.sql` (GAMEPLAY.md 4k). Step J added in-game
two-player pixel chat (`ChatPanel.tsx`, `icon_chat`, `sfxChat`, unread badge, avatar-tinted names,
activity feed lines), desktop hover outlines & floating labels, `Island` tab status overview card
(ready crafts, chest fill %, active food buffs), binary-heap capped A* pathfinding, input isolation,
and `009_chat_and_polish.sql` (GAMEPLAY.md 4l). Step K added Tinker Raccoon (station manager
helper with auto-collect, pinned Auto-Queue Recipe, and `+10%..+30%` craft speed scaling), 6 new
upgradeable workstations (Dairy Press, Preserves Barrel, Brewing Bar, Loom, Glassblower, Metal
Foundry) with 17 recipes, 4 new gourmet dishes, 21 procedural pixel icons + 6 workstation sprites +
2 Tinker Raccoon frames, and `010_tinker_and_workstations.sql` (GAMEPLAY.md 4m). Step L added 18
expanded workstation recipes across Sawmill, Kiln, Deep Quarry (`Lv.2`/`Lv.3` locks), Composter,
Fish Hatchery (`Lv.3` lock), and Seed Mill, 17 16x16 pixel icons, Rich Mulch / Super Fertilizer /
Mixed Animal Feed gameplay integration, a `Sell Goods` section for Shell Coins, and
`011_expanded_recipes.sql` (GAMEPLAY.md 4n). Step M removed the fixed top resource bar in favor of a
categorized `BagModal`, switched mobile portrait tabs to a slide-up bottom sheet (`max-h-[62dvh]`),
and fixed Prompt K workstation placement/move/queue/claim RPCs (`013_mobile_bag_and_workstation_placement.sql`).
Step N added the **Sprout Frog** farming helper (`sprout_frog_0/1`, `sprout_frog_water`, `Auto-Plant` /
`Auto-Water` perks), craftable **Crop Signs** (`crop_sign`, orthogonal flood-fill patch resolution with
nearest-sign tie-breaking and dynamic plaque icon), a unified top HUD overlay flex row fixing mobile
badge overlap, and `014_sprout_frog_and_crop_signs.sql` (GAMEPLAY.md 4o). Step O added the **Butcher Bear**
livestock population control helper (per-species caps `2..20`, `Auto-Cull` / `Protect Named` toggles),
**Smokehouse** (`32x16`, 4 smoked/cured recipes, animated smoke), 4 hearty meat dishes, functional Cabin
**Retro Fridge** (`Chilled Pantry`, `+15%` buff duration) and **Coffee Maker** (`Fresh Island Coffee` +
Together Mode partner cup + steam), and `015_livestock_butcher_appliances.sql` (GAMEPLAY.md 4p). Two private accounts share one island.

## Upgrading an existing database

**In the SQL Editor paste and run `supabase/full_schema.sql` (generated from `001`–`015`,
pre-filled with both account UIDs), OR run `001_init.sql` through
`015_livestock_butcher_appliances.sql` in order. Then reload both devices.** `map_version` is now `17`.

001 upgrades older islands once: decor standing where a POI now is gets removed and refunded, a
station there moves back towards its starting spot, and a pre-Step A island moves to the 64x64
centre.

## v1 deployment checklist

- [ ] **1. Close sign-ups.** Supabase Dashboard > Authentication > Sign In / Providers: turn off
  "Allow new users to sign up". Leave anonymous sign-ins off.
- [ ] **2. Create the two accounts.** Authentication > Users > Add user > Create new user, twice.
  Use `<username>@isla.local` with a strong password and tick "Auto Confirm User". In the game you
  type only the username.
- [ ] **3. Run the migrations with your UUIDs.** `supabase/migrations/001_init.sql` and
  `supabase/full_schema.sql` are pre-filled with both account UIDs
  (`player1_id`: `99b8e8eb-d63d-473b-932c-d31e4dd8db76`,
  `player2_id`: `5d33c5d3-ef4c-4204-aa03-6bbefe0327cf`). Paste and run `supabase/full_schema.sql`
  once in the SQL Editor (or `001_init.sql` through `011_expanded_recipes.sql` in order).
- [ ] **4. Deploy to Vercel.** Run `npx vercel`, or push to a private GitHub repo and import it
  (framework Vite, build `npm run build`, output `dist`). Under Settings > Environment Variables
  add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` (values as in your `.env`, never a secret or
  service_role key) for Production and Preview, **then redeploy** (`npx vercel --prod`): the values
  are baked in at build time. A site that opens straight into the game with no login was built
  without them.
  `vercel.json` sets the build, long caching for hashed files and security headers. Its CSP allows
  only Google Fonts and `*.supabase.co`: a custom Supabase domain or a new outside service has to
  be added there. A Vercel build without the two `VITE_` values now fails on purpose, and
  `.vercelignore` keeps `.env` on your machine.
- [ ] **5. Check the live site.** Sign in on two devices: the 2x Together badge shows on both, and a
  harvest on one changes the other. Keep Realtime public access on (the change feed uses a public
  channel; RLS still filters its rows). Make sure `allow_dev_events` is `false`.
- [ ] **6. Add to Home Screen.**
  - iPhone or iPad (Safari): Share button, then "Add to Home Screen", then Add.
  - Android (Chrome): menu (three dots), then "Install app" or "Add to Home screen".
  - Open Isla from the new icon and sign in there once; iOS keeps it separate from Safari.

The installed app still needs a connection: there is no service worker and no offline cache.

## Run it locally

`.env` already has your URL and key; elsewhere copy `.env.example` to `.env`. Leave both values
empty to play the offline sandbox (saved in `localStorage`, never imported online).

```text
npm install
npm run dev                  # or: npm run build && npm run preview
npm test                     # rules, world, SQL parity, lighting hours, PWA files (Node 22.18+)
node scripts/make-map.ts     # only after changing the map generator; also rewrites the SQL copy
node scripts/make-icons.ts   # only after changing the palm sprite or palette
```

To try both players on one computer, use a normal and a private window **side by side**: a minimised
or fully covered window counts as away. To test the geode, run
`update public.islands set allow_dev_events = true;` and use "Drop test geode" in Settings
(localhost only), then set it back to `false`. The sprite sheet (`?sprites=1`) exists only under
`npm run dev`.

## What exists

| Path | Contents |
| :--- | :--- |
| `src/assets/` | Palette, sprite baker, atlas, matrices (stations and decor in `sprites/structures.ts`) |
| `src/audio/sfx.ts` | 7 synthesized SFX |
| `scripts/make-map.ts` | Map generator. Writes `mapData.ts` and the SQL copy |
| `src/game/config/mapData.ts`, `regions.ts` | Generated 64x64 terrain and objects; the five regions |
| `src/game/config/mapLayout.ts` | Map keys, plot ids, rings and names, lighthouse site, spawn, `POIS` |
| `src/assets/sprites/pois.ts` | POI and blueprint sprites, painted by code and auto-outlined |
| `src/components/modals/PoiModal.tsx` | Repair, waystone travel and blueprint dialogs |
| `src/game/config/economy.ts` | Every cost, rate, recipe, item, tool stat and cap. Tune here |
| `src/game/state/rules.ts` | Pure `applyAction(save, action, now)`, `canPlace`, chest math, save parsing |
| `src/game/state/storageAdapter.ts` | Supabase client, RPC and change-feed adapter, localStorage adapter |
| `src/game/state/together.ts` | Presence, broadcast, heartbeat, geode timer |
| `supabase/full_schema.sql` | Combined idempotent schema (`001`–`011`, pre-filled UIDs) for single-paste Supabase setup |
| `supabase/migrations/001_init.sql` | Tables, RLS, RPCs, realtime, seed |
| `supabase/migrations/002_world_and_cabin.sql` | Cabin columns, `island_cabin_decor`, three RPCs |
| `supabase/migrations/003_resources.sql` | `depleted`, `planted`, `rot`; `break_node`, `plant_crop`, `restock_spot` |
| `supabase/migrations/004_farming.sql` | `farmland`, `crops`, `animals`; farm and animal RPCs |
| `supabase/migrations/005_production_buildings.sql` | Step F `production_storage`, `buffs`, `protected` flag, extended `station_type`, production/shelter/bakery/rename RPCs |
| `src/game/config/production.ts` | Step F buildings, recipes, meals, buffs, shelter feed ranges, bonus drops. Tune here |
| `src/game/state/production.ts` | Pure Step F building, queue, trough, meal, buff, and animal-naming rules |
| `src/assets/sprites/production.ts` | Procedural sprites for Step F buildings, resource/meal icons, and buff badges |
| `src/components/modals/ProductionModal.tsx` | Walk-to-interact modal for Quarry, Composter, Hatchery, Barn, Coop, Seed Mill & Bakery |
| `supabase/migrations/006_fishing_rods.sql` | Step G `pool_stock`, `fishing_rod` tiers 1-4 in `upgrade_tool`, `craft_fishing_bait`, `sell_fish`, `claim_fishing_catch` |
| `src/game/config/fishing.ts` | Step G rods, bait recipes, fish species, Sunken Treasure, reel timings |
| `src/game/state/fishing.ts` | Pure Step G fishing rules & finite pool stock helpers |
| `src/game/engine/fishing.ts` | DOM-free casting/bobber/bite/reel state machine & weighted catch picker |
| `src/assets/sprites/fishing.ts` | Procedural sprites for rods, bobbers, bait, treasure chest & 6 fish species |
| `supabase/migrations/007_stations_and_pathfinding.sql` | Step H `uid`/`level` on `island_decor`, `station_id` on queue, `uproot_planted_node`, `upgrade_station_instance`, `queue_station_job`, `claim_station_job` |
| `src/game/engine/pathfinding.ts` | Strict 4-directional A* pathfinder (no clipping) |
| `src/game/config/stations.ts`, `state/stations.ts` | Per-station Lv.1-5 curve, extra Sawmills/Kilns, Build tab tags, uproot & independent queues |
| `supabase/migrations/008_helpers_and_cooking.sql` | Step I `extra_helpers`, `helper_perks`, `cooking_mastery`, `pantry`, `shared_plate`, `food_buffs`, `table_dishes`, `last_shared_meal_day`, Crab Miner aura in `queue_station_job`, and 9 RPCs |
| `src/game/config/extraHelpers.ts`, `cooking.ts` | Step I Capybara/Fisher Cat defs, Crab boost aura, 14 dishes & Star/Shared multipliers |
| `src/game/state/cooking.ts`, `cooking.test.ts` | Pure Step I helper/cooking/sharing rules, active food buff helpers, and unit tests |
| `src/assets/sprites/food.ts` | 14 procedural 16x16 dish icons (locked 20-color palette) |
| `src/components/modals/CookingModal.tsx` | 4-category Recipe Book, Pantry (Eat/Share/Sell/Serve), and Shared Plate banner |
| `supabase/migrations/009_chat_and_polish.sql` | Step J `island_chat_messages`, `island_dishes`, `island_helpers.perk_enabled` (+ `ranch_capybara`/`fisher_cat`), `station_decor_id` FK, `send_chat_message` RPC |
| `src/game/state/chat.ts`, `chat.test.ts` | Pure chat state, emoji stripping, localStorage persistence, and binary-heap A* tests |
| `src/components/hud/ChatPanel.tsx` | Collapsible desktop / mobile drawer pixel chat with unread badge & activity feed |
| `supabase/migrations/010_tinker_and_workstations.sql` | Step K `auto_recipe_key`, `tinker_raccoon`, 6 workstations, 17 recipes, 4 gourmet dishes, `set_station_auto_recipe`, `run_tinker_raccoon_cycle` |
| `src/game/config/workstations.ts`, `state/workstations.test.ts` | Step K Tinker Raccoon curves, 6 workstations, 17 recipes, 4 gourmet dishes & unit tests |
| `src/assets/sprites/workstations.ts` | 6 workstation sprites + 17 intermediate/drink icons + 4 gourmet dish icons (locked 20-color palette) |
| `supabase/migrations/011_expanded_recipes.sql` | Step L `isla_expanded_recipes_config()` & atomic `sell_good` RPC |
| `src/game/config/expandedRecipes.ts`, `state/expandedRecipes.ts`, `expandedRecipes.test.ts` | Step L 18 expanded recipes (`minLevel`), Sell Goods prices, Rich Mulch & Super Fertilizer rules/tests |
| `src/assets/sprites/expandedRecipes.ts` | 17 procedural 16x16 icons (locked 20-color palette) |
| `src/components/modals/BagModal.tsx` | Step M categorized Resource Bag modal (`Owned Only` / `Show All`), replaces top resource bar |
| `supabase/migrations/012_fix_tinker_and_clear_node.sql` | Tinker Raccoon hire/perk/multi-pin, `clear_node`, `isla_node_kind` fix, Capybara/Fisher Cat Chest drops |
| `supabase/migrations/013_mobile_bag_and_workstation_placement.sql` | Step M `isla_on_production`, `place_production_building`, `move_or_remove_production_building`, `queue_station_job`, `claim_station_job` fixes for all 6 Prompt K workstations |
| `src/game/config/farming.ts` | Crops, recipes, animals, timings, wild spots, grass pattern. Tune here |
| `src/game/state/farm.ts`, `held.ts` | Farming and animal rules (pure); what this device holds |
| `src/game/engine/animalAI.ts` | Wandering, following, gates. No DOM |
| `src/assets/sprites/animals.ts`, `farm.ts` | Animal, crop, soil, well, gate and farm icon sprites |
| `src/game/config/cabinLayout.ts`, `engine/drawCabin.ts` | The room grid and how it is drawn |
| `src/assets/sprites/indoorDecor.ts` | Cabin exterior and the indoor catalog |
| `src/game/state/scene.ts` | Which scene this device shows |
| `src/components/AuthGate.tsx` | Username and password gate |
| `src/game/engine/lighting.ts` | Light phase by local hour, preview choice, overlay, fireflies |
| `public/`, `scripts/make-icons.ts` | Manifest and generated icons |
| `src/game/state/useIslaStore.ts` | `gather`, `flush`, `dispatch`, `useIslaStore` |
| `src/game/engine/world.ts` | Walking, routing, auto-harvest, visits, respawn, critical ring. No DOM |
| `src/game/engine/helperAI.ts` | Cosmetic helper roaming |
| `src/game/engine/canvasRenderer.ts` | rAF loop, drawing, effects, tap vs drag, culling, zoom, fog, placement tint |
| `src/components/hud/` | Top bar, stage (plot popover, mode banner, recenter), minimap, tabs, dock, `ui.tsx` |
| `src/components/modals/` | Signboard, station, POI and How to play (`HelpModal.tsx`) dialogs |
| Island tab (`TabPanel.tsx`) | Island statistics; the `?` in every panel header opens the tutorial |

## How it behaves

- **World:** Starter Cove is the four middle plots (tiles 28-35). Bamboo Woods west, Coral
  Shallows south, Amber Highlands east, Obsidian Caldera north, plus four islets on sandbars.
- **Plots:** bought when they share an edge with open land, sea included. The price goes by ring,
  the distance in plots from the cove, so it does not rise with each purchase:

  | Ring | 1 | 2 | 3 | 4 | 5 | 6 | 7 |
  | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
  | Wood / stone | 50/25 | 150/90 | 350/220 | 650/450 | 1100/800 | 1800/1300 | 2800/2000 |
  | Planks / cut stone | none | none | none | 20/10 | 45/30 | 80/60 | 130/100 |

- **New nodes** give the existing wood, stone or fish; there are no new resources yet. Helpers only
  work nodes within 12 tiles of the chest. Geodes only fall on owned plots near the cove.
- **View:** zoom with the wheel or a pinch (2x to 4x). The minimap button is bottom right; tap or
  drag on the map to look there. The minimap still hides fogged terrain; the world view shows it faintly
  through the mist.
- **Input:** every press is a tap unless it moves more than 8px, then it pans. Only the open
  critical ring reacts on touch down.
- **Auto-harvest:** one tap runs until the node falls. Any other tile or structure cancels it;
  tapping the same node does nothing. Swings wait while a ring is open.
- **Visits:** chest, signboard, stations and POIs act on arrival only.
- **POIs:** state is `lootedPois`, `repairedPois`, `unlockedBlueprints`. Teleport is client only,
  like avatar position.
- **Routing:** islanders walk on free tiles and squeeze past nodes, props or decor only when
  there is no clear way.
- **Cabin:** state is `cabin` (top-left tile or null) and `cabinDecor`. Its doorstep stays clear.
  The scene is not saved: a reload starts outdoors. Helpers keep working while you are inside.
- **Stations:** two queue slots each, 30s per batch. Movable, never removable. The signboard and
  Harvest Chest are station rows too; helpers read the chest's tile on every trip.
- **Finite nodes:** state is `depleted` (tile keys) and `planted`. Palms, pines, bamboo, rocks and
  iron caves clear to open land; reefs stay as quiet water. There are no tide pools on land (the
  `tide_pool` kind remains for the repaired pier). They are shared by both
  players. Berry bushes, clay, obsidian, crystal and craters still respawn, per player.
- **shortcut:** only a node's end is saved. A half-harvested tree or half-fished pool is full again
  after a reload. Save per-hit damage if that gets abused.
- **Casting:** open water beside land, or an emptied spot: a quarter fish per swing, no limit.
- **Rotation:** `rot` 0..3 (S, W, N, E), left out when 0. Only indoor 2x1 items change footprint;
  every outdoor item is one tile. East mirrors the west art.
- **Short landscape** (height <= 540px): canvas plus a right-hand rail; the tab panel is a drawer
  that closes when a placement starts.
- **Decor:** paid on placing, refunded on pick-up, free to move. Cozy Score sums placed points.
- **Helpers:** loot comes only from timestamps. Lv.1-5 rates are 30, 41, 55, 74, 100 wood/hr and
  25, 34, 46, 62, 84 stone/hr.
- **Harvest Chest:** capped at `rate x hours` per helper (8h, then 12, 16, 24 by lighthouse stage).
- **Tools:** axe affects the wood nodes, pickaxe the stone nodes. Lv.1-3 is 1/2/3 damage and
  1x/1.5x/2x drops.
- **Old saves:** resources, helpers, tools, sign, avatar and lighthouse stage carry over. Step 3
  single-tile unlocks are dropped (no refund); a built lighthouse grants its plot. A 16x16 save is
  moved to the middle of the new world once.

- **Light:** golden 17:00-18:59, night 19:00-05:59 on each device's clock. Settings > Light
  previews a phase on that device only. Lanterns, campfires and the built lighthouse glow.

## Online rules

- Clients can only read the tables, plus edit their own display name and avatar. Every other
  change is a `SECURITY DEFINER` RPC that locks the island row.
- **Together Mode** is judged by the server: both players sent a heartbeat (every 20s) in the last
  45s. A hidden tab stops counting. The client never sends a "together" flag.
- **2x:** hand drops, helper income (a bonus added per heartbeat) and batches *queued* while
  together. A batch keeps its speed if the partner leaves.
- **Gather cap:** a per-player token bucket sized to the best tool. It limits speed, but it cannot
  prove a node was really harvested.
- **Geode:** the server picks the tile, four minutes apart, and pays 30 stone and 3 Heart Gems
  once both players have reached it. It never expires, only one exists at a time, and the next is due
  four minutes after it is cracked.
- Upgrades carry the level you saw, so two players pressing at once pay once.
- Finite nodes (4e) are shared: felled, mined, planted and fished-out tiles are stored on the island.
  The other nodes and half-done harvests are per player: your partner's swing only shakes them.
- **Free-plan quota (rough, unmeasured):** 2 million Realtime messages a month covers somewhere
  around 40 to 100 hours of two-player play, assuming each delivery counts once. Check the usage
  page after the first sessions; `POSE_MS` in `together.ts` is the knob.
- Known nit: a station's progress bar assumes the batch speed of *now*, so it can read low or high
  if your partner arrives or leaves mid-batch. The claim time itself is right.
- Prices, POIs and the map exist twice, in TypeScript and in `isla_config()`; the cabin's in
  `isla_cabin_config()`, the finite resources' in `isla_resource_config()` (003). `npm test` compares
  them. Change both.
- 004 holds the live copy of `isla_state`, `isla_can_place` and `heartbeat`; 003 that of
  `isla_can_furnish` and the four decor RPCs. Earlier files carry older versions, so edit the latest.
  Farming numbers are in `isla_farming_config()` (004), compared by `npm test`.
- Farming trusts the client for where an animal stands (feeding, herding, so breeding too), like
  gathering. It checks ownership, costs, timers and open dry land.

## Conventions to keep

- Matrices are validated at boot; a wrong row width or unknown key throws with the sprite name.
- Avatar tint keys: `B` is hair and `C` is shirt. The head stays on rows 1-8 so hats line up.
- Elements that toggle audio need `data-audio-toggle`.
- Keep `world.ts`, `helperAI.ts` and `rules.ts` free of DOM and React so `npm test` can run them.
- Every purchase goes through `dispatch`, which writes pending drops first.

## Verified

- Step E: `npm run build`, `npm test` (63). The online adapter turns a PGlite island state into a
  save correctly (fake client, not Supabase). 001-004 on PGlite with Supabase stand-ins, over a Step D
  state and re-run in order; every new RPC, the privileges, and the grass pattern tile by tile against
  TypeScript. Headless Chromium, offline: cut grass, till, sow, water, compost, harvest, lure, feed,
  breed, collect; 1280x800, 390x844 and 812x375; no console errors.
- `npm run build` (no warnings) and `npm test` (53 tests, including that all land, node and POI can
  be reached on foot).
- Step C on PGlite with stand-ins for Supabase auth: 002 over a live 001 (twice), the order
  001, 002, 001, 002, the three cabin RPCs, footprint rules, RLS, privileges and the publication.
- Step C in headless Chromium, offline mode, at 375x812 (2x) and 1200x800: build, walk in, place all
  17 items, night light, both exits; no console errors.
- Step B on PGlite with stand-ins for Supabase auth: an upgrade from the Step A schema run twice,
  and `loot_poi`, `repair_poi`, the blueprint gate and the windmill timer.
- Step B in headless Chromium, offline mode: repair with fog reveal, looting, minimap and dialog
  travel, the blueprint popup, at 1100x800 and 375x812.
- From Step A (not re-run): RLS, channel policy and two-player mock checks, zoom and culling.
- Headless Chromium against production builds: 43 two-player checks against a small mock Supabase,
  45 offline checks, and the zoom, pinch, camera limits, culling and minimap checks at 375x812 and
  1920x1080. The critical-tap check is timing sensitive (5 of 6 repeats).
- Frame time in headless Chromium on this PC (software rendering, not a phone) with the whole world owned, 1920x1080 at 2x (about 1700 tiles): about
  30fps by day and 25fps by night. The starter area holds 60fps.
- Mist fog pass: headless Chromium at 375x812, 1200x800 (day, night, plot hover) and 1920x1080.
  The starter view runs at 59-61fps; 1920x1080 zoomed right out measured 34-44fps across runs
  (software rendering on this PC), since terrain is now drawn under the fog too.
- Source scans: no emoji in `src`, `public` or `supabase`; no mango reference there or in `dist`; no
  external image or audio URL, no sign-up call. The one third-party request besides Supabase is
  Google Fonts.

- Step D: `npm run build`, `npm test` (53). 001, 002, 003 on PGlite with Supabase stand-ins, over a
  live Step C island and re-run in order. Headless Chromium, offline: 812x375 drawer, rotate,
  move chest, fell and replant, turn to 375x812; 1920x1080 cabin with turned furniture.

## Not verified

- Step E: farming and animals against real Supabase or with two players at once; frame rate with a
  large herd or many fields on a phone; whether crop times, drop rates and follow speed feel right.
- **Anything against real Supabase** or a real Vercel deployment.
- Two players looting, repairing or furnishing at once (the RPCs lock the island row, untested live).
- Cabin presence with two players: the partner badge, seeing each other indoors, live furniture.
- The radio by ear.
- Real phones: Add to Home Screen, landscape layout and safe areas on a notched screen, background
  tabs, frame rate at night, sound.
- Step D: two players breaking or planting the same tile at once, the online storage adapter against
  a real server, and a change of pixel ratio alone (the `matchMedia` path). Restock Bait is not built.
- Whether the prices, the gather cap, the critical window and the light levels feel right.

## Choices made where the docs were silent or disagreed

- Step D: rocks and iron caves take 10 swings (10 stone at Lv.1) and the Crab Miner costs 30 wood
  and no stone, so finite stone cannot strand a fresh island.
- Step D: "Bamboo" drops are still wood (there is no bamboo resource). Emptying a fish spot drops
  one Fish Fry; there is no separate Restock Bait.
- Step D: outdoor items stayed one tile.
- Step E: "Fertilizer" is Rich Compost. Hoe and Watering Can are one-time Workbench crafts from wood
  and planks, so finite stone is not at risk; they are stored with the resources.
- Step E: the held item and the can's water are per device; a reload refills the can.
- Step E: `plantedNodes` is the existing `planted` field. Animals are saved only once touched; wild
  ones come from a fixed table. Produce stays on the animal; there are no Coop or Barn collectors.
- Step E: each device moves its own animals; the partner sees where they come to rest, not the walk.
- Step E: wild grass is a map pattern, not a node: you walk through it and it does not regrow.
- Step E: holding the Hoe, a tap on open grass or highland tills it, even if you only meant to walk,
  and tilled soil cannot be built on until you till it back. Tap your islander for emotes.
- Step E: a Fence Gate swings for your own islander and followers, not on screen for your partner.
- Step D: a sapling grows into a palm (10 min), a shoot into a bamboo clump (5 min). A planted crop
  cannot be dug up.

- Ocean plots are sold like any other, so buying the way to an islet can mean buying sea.
- Plot prices, hire, upgrade and item prices are invented; see `economy.ts`.
- Drops are damage dealt times the multiplier, so a node gives 5, 7.5 or 10 at Lv.1, 2, 3.
- Both helpers can be hired at once (GAMEPLAY.md starts with 1 slot). Bamboo counts as wood.
- Cozy Score counts every placed item, not only unique ones, and nothing spends it yet.
- Cancelling a harvest also closes its critical ring.
- SECURITY.md also lists `island_greenhouse` and `island_stickers`; neither exists yet.
- Added beyond the brief: `heartbeat` and `start_coop_event` RPCs, `banked`, `slot` and Together
  columns, Heart Gems (shown on the island, not in the top bar).
- A proximity bonus is applied on the client, like the rest of the critical timing.
- The offline sandbox save is not imported into the online island; it starts fresh.
- Libraries are built into a separate `vendor` chunk (see `vite.config.ts`).
- Step C asked 002 for the POI columns, `loot_poi`, `repair_poi` and a 16x16 `unlock_plot`. Step B
  had already put them in 001, so 002 only re-adds the columns (a no-op) and copies no RPC.
- The cabin and indoor prices are invented; see `economy.ts`. Wall items only need to sit on the
  wall, so they may cover a painted window.
- SPRITES.md lists `lighthouse_1..5`; three stages are drawn.
- Lanterns look lit by day too (`lantern_off` is unused).

## Not built yet

- Rare biome resources: caches pay the existing resources and Heart Gems instead.

- Koi and Junk Boat events, anything that spends Heart Gems or Shell Coins, later helpers,
  resources, tool tiers and landmarks.
- Resources of their own for berries, clay, iron, coral, obsidian, crystals and starlight.
- Faster drawing for a very large owned view (cache the ground to a canvas) if phones need it.
- Damage on a half-harvested node is not stored, and avatar position resets on reload.
- A ping off the partner's screen has no edge marker. The canvas has no keyboard controls.

## Local tooling

`.claude/settings.local.json` turns off skills unrelated to this project (gitignored).
Plugins were left enabled.
