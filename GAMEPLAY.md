---

## 2. `GAMEPLAY.md`

```markdown
# GAMEPLAY.md — Isla Mechanics, Economy & Progression Bible

## 1. World Map: 64x64 Tiles in 4x4 Plots
Coordinates run from `(0,0)` top-left to `(63,63)` bottom-right. The world is divided into 256 plots of 4x4 tiles, named `"0,0"` to `"15,15"`. A fogged plot can be bought when it shares an edge with an open plot, and clears all 16 tiles at once. Fog is a translucent coastal mist, thicker further from your land, so shapes beside you show faintly.

### Starter Cove (plots 7,7 / 8,7 / 7,8 / 8,8: x 28..35, y 28..35, open at start)
- **Layout:** open grass ringed by nodes, with a 6x6 middle left free for building. Sand only appears on the shore.
- **Stations:** Sawmill `(29,30)`, Kiln `(29,32)`, Workbench `(34,30)`, Shared Wooden Signboard
  `(31,29)`, Harvest Chest `(32,29)`. All movable, never removable.
- **Starter Nodes:** 3 Driftwood Palms, 3 Pebble Boulders. No tide pools: fish come from the sea.

### Regions
| Region | Direction | Found there |
| :--- | :--- | :--- |
| Whispering Bamboo Woods | west, southwest | dense bamboo, berry bushes, timber |
| Coral Shallows and Sunken Lagoon | south, southeast | sandbars, reefs, fishing spots, iron caves |
| Amber Highlands | east, northeast | rock plateaus, iron, pines, clay banks |
| Obsidian Caldera and Starlight Ridge | north, northwest | volcanic ground, obsidian, crystals, craters |

Four smaller islets sit in the deep ocean, each joined to the main island by a sandbar.

- **Unlock Cost:** by distance in plots from the cove; see `PLOT_COSTS` in `economy.ts`.
- **Landmark Sites:** **Lighthouse** on Lighthouse Point (plot 9,7, `(36..37, 28..29)`). Greenhouse, Seaside Cafe and Observatory sites are still to be chosen.
- **Cut-off islet:** a fifth, small islet lies south of the cove. Only the Broken Bridge reaches it (section 4c).
- **Later resources:** the new biome nodes give wood, stone or fish until berries, clay, iron, obsidian and the rest get resources of their own. Zero mangoes.

---

## 2. Manual Gathering & Tools
- **Tap-Once Auto-Harvest:** Tapping a node moves the avatar adjacent and swings every `600ms` until the node is depleted. Tapping any other tile or structure cancels it.
- **Progress Bar:** A bar above the avatar shows progress and seconds left, from node HP, tool damage, swing speed and pending critical rings.
- **Critical Harvest Rhythm:** Every 4th swing spawns a shrinking pixel ring over the node. Tapping when the ring aligns with the center triggers a **Critical Harvest** (`3x yield`, gold pixel burst, chime). The ring is always manual; auto-harvest waits while it is open and continues afterwards.
- **Walk to Interact:** The chest, signboard and stations act only once the avatar arrives beside them.
- **Node HP:** `5 HP`; rocks and iron caves `10`; fish spots `4-6` catches. See 4e for what comes back.
- **4 Upgradeable Tool Tracks (Workbench):**
  1. **Axe** (Wood, Bamboo)
  2. **Pickaxe** (Stone, Clay, Iron, Obsidian)
  3. **Fishing Rod** (Tide Fish, Deep-Sea Fish)
  4. **Foraging Basket** (Berries, Coconuts, Shells, Pearls, Starlight Shards)
- **Tool Tiers (Lv. 1 to 5):** Driftwood -> Stone -> Treated Bamboo -> Forged Iron -> Starlight. Damage per swing scales `1 -> 2 -> 3 -> 4 -> 5`, base yield scales `1x -> 1.5x -> 2x -> 3x -> 5x`.

---

## 3. Roaming Pixel Helpers (Idle System)
Max **6 active helper slots** (start with 1 slot; unlock slots 2-6 via fog milestones and Sticker Book rows). Helpers physically roam on canvas between the Harvest Chest and matching resource nodes.

| Helper | Resource Focus | Lv. 1 Rate | Lv. 10 Rate | Lv. 5 Passive Perk |
| :--- | :--- | :--- | :--- | :--- |
| Timber Spirit | Wood, Bamboo | 30 / hr | 450 / hr | 10% chance for bonus Sap |
| Crab Miner | Stone, Clay, Iron | 25 / hr | 380 / hr | One-snip rock break + Geode Fragments |
| Fisher Cat | Tide Fish, Deep Fish | 20 / hr | 300 / hr | Occasionally hooks Message Bottles (Shell Coins) |
| Capybara Forager | Berries, Coconuts | 25 / hr | 360 / hr | +15% walk speed aura to nearby helpers |
| Pearl Otter | Shells, Pearls | 12 / hr | 180 / hr | Bonus Shiny Pearls during Night hours |
| Starlight Moth | Crystals, Starlight | 8 / hr | 120 / hr | Emits lantern light at night; 2x yield in Meteor Showers |

- **Offline Vault:** Harvest Chest stores up to `8 hours` base capacity, scaling up to `24 hours` via chest & Lighthouse upgrades.
- **Collection Formula:** `earned = min(max_capacity, floor(hours_elapsed * rate_per_hour))`.

---

## 4. Crafting & Refining Stations (3 Stations)
Stations are physical structures on the island. They can be moved but not removed. Smoke rises while a batch cooks and a bubble appears when one is ready.
Each station has 2-3 passive queue slots (running `2x` faster during Together Mode).

1. **Sawmill & Kiln:**
   - `10 Wood` -> `2 Planks` (`30s`)
   - `10 Stone` -> `2 Cut Stone` (`30s`)
   - `15 Bamboo + 5 Planks` -> `2 Treated Timber` (`2m`)
   - `10 Iron Ore + 5 Clay` -> `2 Iron Ingots` (`3m`)
   - `10 Starlight Shards + 5 Obsidian` -> `1 Starlight Glass` (`10m`)
2. **Camp Kitchen (Buffs & Cafe Stock):**
   - `Grilled Tide Skewers` (3 Tide Fish + 2 Wood): +25% swing speed for 15m, or sells for 45 Shell Coins.
   - `Iced Coconut Coffee` (3 Coconuts + 2 Berries): +30% helper speed for 15m, or sells for 60 Shell Coins.
   - `Bamboo Rice Cakes` (4 Bamboo + 3 Berries): +20% Crit Harvest yield for 15m, or sells for 75 Shell Coins.
   - `Island Halo-Halo` (3 Berries + 3 Coconuts + 2 Crystals — strictly mango-free): 2x all manual drops for 10m, or sells for 150 Shell Coins.
3. **Workbench:**
   - Crafts Tool Tiers, Helper Level Upgrades, and 40+ placeable decorative items (wooden paths, stone lanterns, hammocks, flower beds, koi ponds, campfires, pixel arcade cabinet).

---

## 4b. Building, Decor & Cozy Score
- The **Build** tab has Landmarks, Stations and Decor. Items are placed on open, unlocked land (not water, nodes, props or the lighthouse site).
- The cost is paid on placing and fully refunded on pick-up; moving is free.
- **Cozy Score** is the sum of points of everything placed.

| Item | Cost | Cozy | Walkable |
| :--- | :--- | :--- | :--- |
| Wood Path | 2 Wood | 1 | yes |
| Stone Path | 2 Stone | 1 | yes |
| Woven Rug | 5 Wood + 1 Plank | 4 | yes |
| Wooden Fence | 4 Wood | 1 | no |
| Flower Bed | 6 Wood + 2 Stone | 4 | no |
| Wood Bench | 2 Planks | 5 | no |
| Campfire | 10 Wood + 5 Stone | 6 | no |
| Lantern Post (Stations) | 2 Planks + 2 Cut Stone | 3 | no |

---

## 4c. Map Points of Interest
POIs stand on the outer plots, seen only as faint shapes through the mist until their plot is open, then marked on the minimap. Tap one and the islander walks over before anything happens. Each is shared by both players and done once. Nothing can be built on them. Loot and costs live in `economy.ts`, positions in `mapLayout.ts`.

**Lootable caches (14):** 4 Shipwreck Crates, 3 Ancient Chests, 4 Supply Barrels, 3 Relic Pedestals. They pay planks, cut stone, wood, stone, fish and Heart Gems. Rare biome resources join the tables once those resources exist.

**Cabin decor blueprints (from caches, placed from Build > Decor):**
| Item | Found in | Cost | Cozy |
| :--- | :--- | :--- | :--- |
| Captain's Wheel | southwest crate | 4 Planks | 8 |
| Sunken Amphora | highland chest | 4 Cut Stone | 9 |
| Relic Idol | Starlight Ridge pedestal | 2 Planks + 6 Cut Stone | 12 |

**Repairable structures (9):**
| Structure | Count | Repair cost | Permanent perk |
| :--- | :--- | :--- | :--- |
| Watchtower | 2 | 30 Planks + 30 Cut Stone | Clears the 3x3 plots centred on its plot, free |
| Ancient Waystone | 3 | 5 Planks + 15 Cut Stone | Fast travel: from a repaired stone, or by tapping one on the minimap (needs two repaired) |
| Old Windmill | 2 | 40 Planks + 15 Cut Stone | Sawmill and Kiln +25% speed each, stacking with Together Mode |
| Collapsed Pier | 1 | 100 Wood + 25 Planks | A rich fishing spot: 50% more fish |
| Broken Bridge | 1 | 80 Wood + 30 Planks + 10 Cut Stone | Plank walkway over 5 water tiles to the cut-off islet |

---

## 4d. The Island Cabin
Not on the island at the start. **Build > Landmarks > Island Cabin** costs 40 Planks, 30 Cut Stone, 25 Wood and 15 Stone, once. It takes any open 2x2 spot whose tile in front of the door is also free, and moves for free from **Build > Stations**. Tap it to walk to the door and go inside. Leave by the doormat or the **Exit to Island** button.

**The room:** 14x10 floor tiles under a two-tile north wall with two windows that show day, golden hour or night. A bedroom nook (top left), kitchen tiles (top right), an open living area and the doormat (bottom centre). It starts empty. Inside, the Build tab offers **Cabin Furniture** and **Appliances**. Placing costs the price, picking up refunds it, moving is free. Rugs lie under furniture, wall items hang only on the north wall, and everything adds to the Cozy Score.

| Furniture | Size | Cost | Cozy |
| :--- | :--- | :--- | :--- |
| Double Bed | 2x2 | 8 Planks + 10 Wood | 14 |
| Cozy Couch | 2x1 | 5 Planks + 8 Wood | 10 |
| Wooden Table | 2x1 | 4 Planks | 6 |
| Dining Chair | 1x1 | 2 Planks | 3 |
| Bookshelf | 1x1 | 6 Planks | 8 |
| Woven Carpet (rug) | 2x2 | 12 Wood | 6 |
| Nightstand | 1x1 | 3 Planks | 4 |
| Potted Monstera | 1x1 | 4 Wood + 4 Stone | 6 |
| Wall Painting (wall) | 1x1 | 2 Planks | 5 |
| Window Curtain (wall) | 2x2 | 6 Wood | 5 |
| Fireplace (glows at night) | 2x1 | 12 Cut Stone + 10 Stone | 15 |

| Appliance | Size | Cost | Cozy |
| :--- | :--- | :--- | :--- |
| Kitchen Stove | 1x1 | 8 Cut Stone | 6 |
| Retro Fridge | 1x1 | 10 Cut Stone + 2 Planks | 6 |
| Sink Counter | 2x1 | 6 Cut Stone + 4 Planks | 7 |
| Coffee Maker | 1x1 | 4 Cut Stone | 5 |
| Standing Lamp (glows at night) | 1x1 | 2 Planks + 2 Cut Stone | 5 |
| Retro Radio (tap for a chime loop) | 1x1 | 3 Planks + 3 Cut Stone | 8 |

---

## 4e. Finite and Replantable Resources
| Node | When emptied | Drops besides the harvest | Comes back |
| :--- | :--- | :--- | :--- |
| Palm, Pine | open land | 1-2 Saplings | plant a Sapling (palm, 10 min) |
| Bamboo | open land | 1-2 Bamboo Shoots | plant a Shoot (bamboo, 5 min) |
| Rock, Iron Cave | open land | none | never; Deep Quarry comes in Step F |
| Coral Reef, repaired Pier | quiet "fished out" water | 1 Fish Fry | tap it with a Fish Fry |
| Berry Bush, Clay, Obsidian, Crystal, Crater | stump or rubble | none | by itself in 8-15s |

- Plant from **Build > Garden** on open grass or sand. Planted crops have three stages (planted,
  growing, mature), run on timestamps and never wilt.
- There are no tide pools on land. Fish come from casting into the sea, reefs and the repaired pier.
- **Fences** join neighbouring fences and gates into runs, corners and crossings; a gate turns to fit.
- **Coastal casting:** tap open water beside land, or a fished-out spot. A quarter fish per swing,
  no limit.
- **Rotation:** the Rotate button or `R` while placing, moving or with an item picked. Cabin 2x1
  furniture swaps width and height; rugs and wall items do not turn.
- The Crab Miner costs 30 wood and no stone.

---

## 4f. Farming
- **Tools** (Workbench, bought once): Hoe (15 wood), Watering Can (4 planks, 10 waterings, refilled at
  any water or Stone Well).
- **Hold Item** slot, bottom left: what you hold decides what a tap does.
- **Wild Tall Grass** covers patches of grassland. Tap it to cut it, holding anything
  but the Watering Can or Compost. It gives Wheat Seeds (always, if you have none), sometimes a
  Carrot, Potato, Pumpkin Seeds or Melon Seeds. It does not grow back.
- **Till** open grass or highland with the Hoe; tap empty soil with the Hoe again to undo.
- **Water:** soil within 4 tiles of water or a Stone Well stays wet. The can keeps it wet 10 minutes.
  Wet soil grows at full speed, dry at 35%. Crops never wilt. Together Mode doubles growth.

| Crop | Planted from | Wet time | Harvest |
| :--- | :--- | :--- | :--- |
| Wheat | Wheat Seeds | 4 min | 1 Wheat + 1-2 Seeds |
| Carrot | Carrot | 5 min | 2-3 |
| Potato | Potato | 6 min | 2-3 |
| Pumpkin | Pumpkin Seeds | 10 min | 1 (4 Seeds at the Workbench) |
| Melon | Melon Seeds | 10 min | 3-5 Slices (1 Slice makes 1 Seed) |

- **Rich Compost** is the fertilizer: 4 Wheat at the Workbench, or from pigs. It advances a crop,
  sapling or shoot by 1-2 stages.
- Carrots, potatoes, pumpkin seeds and melon seeds also come from caches.

## 4g. Animals
| Animal | Follows and eats | Gives |
| :--- | :--- | :--- |
| Cow | Wheat | Milk |
| Chicken | Wheat, Pumpkin or Melon Seeds | Egg |
| Pig | Carrot, Potato | Truffle + Rich Compost |

- Wild animals wait on fixed spots and appear as their plots are bought; a starter herd is close by.
- Held food within 5 tiles makes them follow. Fences, buildings and water stop them. A **Fence Gate**
  (6 wood) lets players through; only an animal that is following can use it, and only while it is open.
- Feeding gives 30s of love and 30 min of happiness. Two loved adults of a kind within 3 tiles have a
  baby (adult after 10 min, 10 min rest for the parents, at most 60 animals).
- A happy adult makes one drop every 5 min and holds up to 3. Tap the animal to collect.
- Nothing hurts or removes an animal.

## 4h. Production Buildings, Workstations & Bakery
- **Build > Landmarks & Build > Stations** offer multi-tile Step F buildings (all movable and refundable):
  - **Deep Quarry (32x32, Landmarks):** `20 Planks + 15 Wood`. Queue `4 Planks + 8 Wood` (`30s`) to excavate `12 Stone` plus alternating bonus `2 Clay` or `2 Iron Ore`.
  - **Animal Barn (32x32, Landmarks):** `25 Planks + 15 Cut Stone + 20 Wood`. Shared **Feed Trough** (`Wheat`, `Carrots`, `Potatoes`) to auto-feed nearby Cows & Pigs (`6`-tile range), **Milk & Truffle Bin**, and animal renaming.
  - **Chicken Coop (32x32, Landmarks):** `18 Planks + 10 Wood + 8 Cut Stone`. Shared **Seed Feeder** (`Wheat`/`Pumpkin`/`Melon Seeds`) to auto-feed nearby Chickens (`6`-tile range), **Egg Nest Box**, and animal renaming.
  - **Composter (16x16, Stations):** `10 Wood + 4 Planks`. Brews spare seeds or crops into **Rich Compost**.
  - **Fish Hatchery (32x16, Stations):** `12 Planks + 8 Cut Stone`. Breeds **Fish Fry** from `Wheat` or `Wheat Seeds` to restock depleted reefs.
  - **Seed Mill & Silo (32x32, Stations):** `16 Planks + 12 Cut Stone`. Mills `Wheat`, `Pumpkin`, and `Melon Slices` into extra seeds and tracks stored animal feed across Barn, Coop, and inventory.
  - **Brick Oven / Bakery (32x16, Stations):** `14 Cut Stone + 10 Planks + 8 Wood`. Bakes farm produce (`Wheat`, `Milk`, `Eggs`, `Potatoes`, `Truffles`, `Berries`, `Coconuts` — strictly zero mangoes) into **Island Meals**. Eat for 15-minute buffs (`+35%` crop growth, `+30%` swing speed, `+30%` wider crit ring, `+50%` extra drops) or sell for **Shell Coins**.
- **Bonus forage drops:** Breaking `Palm` yields `1 Coconut`, `Berry Bush` yields `1 Wild Berry`, `Clay Bank` yields `1 Clay`, and `Iron Cave` yields `1 Iron Ore`.
- **Held-item Presence:** In Together Mode, both players see what crop or tool the partner is holding beside their avatar.

## 4i. Fishing Rods, Casting, Bait & Catches
- **Workbench Fishing Rods (`islands.tools.fishing_rod`, Tiers 0-4):**
  - Tier 1 **Driftwood Rod:** `12 Wood + 6 Stone` — casts into tide pools, coral reefs, and shallow shores.
  - Tier 2 **Bamboo Rod:** `15 Planks + 12 Wood` (bamboo resource stands in as wood) — `-20%` bite wait, `+15%` catch window, unlocks Coral Lagoon catches.
  - Tier 3 **Iron-Spool Rod:** `25 Planks + 20 Cut Stone` — enables Deep Ocean casting and Repaired Pier bonus odds.
  - Tier 4 **Starlight Rod:** `40 Planks + 30 Cut Stone + 10 Iron Ore + 6 Clay` — `-40%` bite wait, `+35%` catch window, highest rare fish & Sunken Treasure odds.
- **Fishing Bait:** Crafted in batches of `5` at the Workbench using `3 Wheat Seeds`, `2 Wild Berries`, or `1 Rich Compost`. Toggle Bait in the bottom-left HUD for `-35%` bite wait and higher rare fish odds.
- **Active Cast, Bite & Pixel Reel Bar:** Tap any stocked fish spot, Repaired Pier edge, or coastal/deep water to walk adjacent and cast (Tier 0 shows a toast pointing to the Workbench). Tap during the `1.8s` bite alert (`bobber_bite` + `emote_alert` + `sfxBite`) to open the **Pixel Reel Bar** above the avatar. Land in green to catch, or gold for a **Perfect Catch** (`2x` yield + chance for **Sunken Treasure** with Shell Coins, Heart Gems, or rare seeds).
- **Co-op Fishing:** Both players see each other's fishing lines and bobbers live. Fishing within 3 tiles of your partner triggers **Proximity Spark** (`+25%` wider gold zone and `+15%` Sunken Treasure odds).
- **Fish Species (sellable for Shell Coins at Workbench):** `Tide Fish` (`12`), `Coral Snapper` (`24`, Tier 2+), `Lagoon Carp` (`32`, Tier 2+ pool/pier), `Deep Tuna` (`55`, Tier 3+ deep/pier), `Lantern Fish` (`70`, **night-only**), and `Golden Koi` (`120`, rare). Finite pool/pier catches decrement stock down to depleted (`+1 Fish Fry`, restockable via Fish Hatchery); open shallow/deep water never runs out.

## 4j. Strict A* Pathfinding, Instant Uproot & Multi-Station Upgrades
- **Strict 4-directional A*:** Island and Cabin movement never clips through fences, water, boulders, mature trees, structures, or solid furniture. Grass, sand, paths, bridges, farmland, immature saplings/shoots, rugs, and `fence_gate` (players only) are walkable. Unreachable taps cancel movement, play `sfxBlocked`, and flash a coral pixel `X` indicator.
- **Instant Sapling / Shoot Removal:** Tap any planted sapling or bamboo shoot to open the quick-action popover with **Uproot (+1)**, refunding `1` Sapling or Bamboo Shoot immediately with `sfxChop` and leaf particles.
- **Standardized Build Tab:** 4 outdoor tabs with custom 16x16 pixel icons:
  - **Production:** Sawmill, Kiln, Deep Quarry, Composter, Fish Hatchery, Seed Mill & Silo, Brick Oven.
  - **Ranch & Farm:** Animal Barn, Chicken Coop, Stone Well, Wooden Fence, Fence Gate, plus Garden & Replanting.
  - **Core & Landmarks:** Island Cabin, Coastal Lighthouse, Workbench, Signboard (move only), Harvest Chest (move only).
  - **Decor:** Wood Path, Stone Path, Lantern Post, Flower Bed, Wood Bench, Campfire, Woven Rug, and blueprint decor.
  - Cabin interior keeps **Furniture** and **Appliances**.
- **Multiple Upgradeable Crafting Stations:** Players can build extra copies of any production station (`Sawmill`, `Kiln`, `Deep Quarry`, `Composter`, `Fish Hatchery`, `Seed Mill`, `Brick Oven`). Every placed instance has its own `uid`, independent `level` (`Lv.1..5`), independent queue, canvas level badge (`L2`–`L5`), and active progress bar:
  - Lv. 1: `2` slots, `1.0x` speed | Lv. 2: `3` slots, `1.25x` | Lv. 3: `4` slots, `1.5x` | Lv. 4: `5` slots, `1.85x` | Lv. 5: `6` slots, `2.25x`.

## 4k. Expanded Helpers, In-Depth Cooking & Two-Player Dish Sharing
- **Expanded Core Helper Perks (`Helpers` tab, toggleable ON/OFF):**
  - **Timber Spirit:** Gathers Wood/Bamboo; `Auto-replant Saplings/Shoots` toggle updates live status (`Replanting Trees` vs `Gathering Wood`).
  - **Crab Miner:** Gathers Stone/Clay; `+15% Quarry/Kiln speed (4 tiles)` boosts any Quarry or Kiln within 4 tiles of the Harvest Chest (synced client + server).
- **New Hireable & Upgradeable (`Lv.1-5`) Roaming Helpers:**
  - **Ranch Capybara (Husbandry):** Roams between the Harvest Chest, Barn/Coop, and penned animals (`40 Wood + 10 Planks` to hire; `12..42/hr` rating).
  - **Fisher Cat (Fishing):** Roams between the Harvest Chest and unlocked Tide Pools/Coral Reefs/Piers casting a tiny animated line (`35 Wood + 12 Planks` to hire; `20..68/hr` rating).
- **In-Depth Cooking (Brick Oven outside or Kitchen Stove inside Cabin):**
  - 14 dishes across 4 categories (`Skewers & Mains`, `Soups & Stews`, `Baked Goods`, `Drinks & Sweets`), strictly zero mangoes, zero ampalaya, and zero string beans.
  - **Mastery & Star-Quality Dishes:** Each dish tracks cooked mastery count; higher station level, Together Mode, and mastery increase Star-Quality odds (`+35%` buff duration, `+50%` Shell Coin sell value).
  - **Active Food Buff Bar:** Up to 2 active food buffs display as compact pixel icons with countdown timers under the top bar (effects apply to swing speed, crit window/yield, move speed, double drop, manual yield, helper speed, craft speed, crop growth speed, and Cozy bonus).
- **Two-Player Dish Sharing (Pantry):**
  - **Eat:** Consumes 1 dish and applies its buff.
  - **Share with Partner:** Sends the dish to the Shared Plate with an optional short note (`60` chars max) and broadcasts a live pixel notification toast (`dish_shared`). Eating a shared dish grants `+50%` buff duration plus `1 Heart Gem` once per day.
  - **Serve on Cabin Table:** Places the dish sprite visibly on a placed `wooden_table` inside the Cabin so either player can walk up and eat it directly in-world.

## 4l. In-Game Pixel Chat & Gameplay Polish
- **Two-Player Pixel Chat (`ChatPanel`):**
  - Desktop shows a collapsible chat box anchored bottom-left with timestamps, avatar-color-tinted sender names, and `Enter`-to-send input (max `200` chars, strictly zero emojis).
  - Mobile portrait and landscape show a compact pixel speech-bubble button (`>=44x44px`) with unread counter badge that opens a non-blocking slide-up drawer without breaking `100dvh`.
  - Subtle system activity lines appear automatically for plot unlocks, station upgrades, cooked dishes, and shared dishes. Incoming partner messages play a soft chime (`sfxChat`).
- **Interaction Clarity & Overview:**
  - Hovering on desktop highlights interactable stations, production buildings, animals, saplings/shoots, and POIs with a crisp yellow pixel outline and floating label.
  - The `Island` tab displays a compact overview card with ready-to-claim crafts count, Harvest Chest fill percentage bar, active helper count, and active food buffs with remaining minutes.
- **Input & Performance Polish:**
  - Pointer/wheel/key events inside Chat and dialogs never leak to the canvas or trigger `R`/rotate hotkeys while any `input`, `textarea`, `select`, or `contentEditable` field is focused.
  - A* pathfinding uses a binary min-heap, packed integer tile keys, and a `4200`-node expansion cap so unreachable taps on the 64x64 grid never stall mobile frame rates.

## 4m. Tinker Raccoon, 6 New Workstations & Gourmet Recipes
- **Tinker Raccoon (Station Manager Helper, Lv.1-5):**
  - Roams between the Harvest Chest and placed production stations using A* pathfinding.
  - **Auto-Collect & Auto-Queue:** When `tinkerAuto` perk is ON, automatically claims completed craft slots and queues each station's pinned **Auto-Queue Recipe** (configured in every station modal) whenever materials are available.
  - Applies passive crafting speed bonus (`+10% / +15% / +20% / +25% / +30%` by level) and scales servicing interval (`6s -> 2s`).
- **6 New Upgradeable Workstations (`Build -> Production`, Lv.1-5, multiple instances):**
  - **Dairy Press (16x16):** `Milk -> Butter` (`45s`), `Milk -> Aged Cheese` (`90s`).
  - **Preserves Barrel (16x16):** `Berries -> Berry Jam` (`60s`), `Coconuts -> Coconut Syrup` (`60s`), `Carrots -> Pickled Carrots` (`60s`), `Tide Fish + Stone -> Salted Fish` (`75s`).
  - **Brewing Bar (32x16):** `Iced Coconut Coffee`, `Berry Tea`, `Melon Fizz`, `Spiced Milk`.
  - **Loom (32x16):** `Wheat -> Woven Cloth` (`45s`), `Wood/Bamboo -> Sturdy Rope` (`45s`).
  - **Glassblower (32x16):** `Stone + Wood -> Glass Panes` (`60s`), `Clay + Glass Panes -> Starlight Glass` (`180s`).
  - **Metal Foundry (32x16):** `Iron Ore + Wood -> Iron Ingots` (`75s`), `Iron Ingots -> Iron Nails` (`45s`), `Iron Ingots + Stone -> Forged Steel` (`180s`).
- **4 New Gourmet Dishes (`Brick Oven / Kitchen Stove`, zero mangoes/ampalaya/string beans):**
  - *Cheesy Baked Potatoes* (`+35%` double-drop, 25m), *Garlic Butter Bread* (`+25%` craft speed, 25m), *Truffle Cheese Tart* (`2x` manual yield, 25m), *Creamy Fish Chowder* (`+35%` swing & `+20%` crit ring, 25m).

## 4n. Expanded Recipe Chains & Sell Goods
- **Sawmill:** Wood Chips (`12 Wood -> 6`, `25s`), Bamboo Slats (`8 Wood -> 3`, `35s`), Wooden Stakes (`6 Wood -> 4`, `25s`), Shipping Crate (`4 Planks + 2 Sturdy Rope -> 1`, `60s`, sellable for `85` Shell Coins).
- **Kiln:** Charcoal (`8 Wood -> 4`, `30s`), Fired Bricks (`6 Clay -> 3`, `45s`), Ceramic Pots (`4 Clay + 2 Stone -> 2`, `45s`), Smooth Cobble (`6 Stone + 2 Charcoal -> 2`, `40s`).
- **Deep Quarry:** Excavate Stone (`4 Wood -> 14 Stone + alternating 3 Clay / 3 Iron Ore`, `25s`), Clay & Stone Dredge (`4 Wood + 1 Sturdy Rope -> 12 Clay + 8 Stone`, `50s`), Deep Iron Vein (`Lv. 2+`, `1 Plank + 2 Charcoal -> 10 Iron Ore + 6 Stone`, `60s`), Basalt Core Bore (`Lv. 3+`, `2 Planks + 2 Charcoal -> 6 Obsidian + 4 Crystals`, `90s`).
- **Composter:** Rich Mulch (`6 Wood Chips + 4 Berries -> 3`, `45s`, accelerates sapling/shoot growth), Super Fertilizer (`2 Rich Compost + 1 Charcoal -> 2`, `90s`, instantly matures a planted crop or sapling).
- **Fish Hatchery:** Lagoon Fry (`3 Wheat + 2 Berry Jam -> 2`, `60s`), Golden Fry (`Lv. 3+`, `4 Wheat + 2 Truffles + 1 Coconut Syrup -> 1`, `150s`).
- **Seed Mill:** Fine Flour (`4 Wheat -> 3`, `30s`), Mixed Animal Feed (`3 Wheat + 2 Carrots + 2 Potatoes -> 5`, `45s`, accepted by both Barn and Coop troughs), Wildflower Seeds (`4 Berries + 2 Wheat Seeds -> 3`, `35s`).
- **Sell Goods (`Seed Mill` modal):** Convert surplus Shipping Crates, Ceramic Pots, Preserves, and Baked Goods directly into Shell Coins.

### 4o. Step N — Sprout Frog Helper, Crop Signs & Mobile HUD Fix
- **Crop Sign (`Build -> Ranch & Farm`, `1x1`, rotatable, `4 Wood + 2 Wooden Stakes`):** Tap a placed sign to assign `None`, `Wheat`, `Carrots`, `Potatoes`, `Pumpkins`, or `Melons`. Uses orthogonal flood-fill over connected `farmland` tiles adjacent to the sign (nearest-sign Manhattan tie-breaking with a contested-patch warning when two signs share one field). The assigned crop icon renders directly on the sign plaque on the canvas.
- **Sprout Frog (`Helpers` tab, `Lv. 1-5`):** Roams via A* pathfinding between farmland tiles, Stone Wells, and the Harvest Chest. Automatically harvests mature (`stage 3`) crops into shared inventory, replants empty tilled farmland claimed by an assigned **Crop Sign** (never wasting seeds on unclaimed tiles), and waters dry tiles when `Auto-Plant` (`frogPlant`) and `Auto-Water` (`frogWater`) perks are toggled on. Displays live task status in the `Helpers` tab.
- **Unified Top HUD Overlay:** Top-left (`2X TOGETHER`, partner scene, Heart Gems, bakery/food buff timers) and top-right (`Bait`, `Bag`, `Audio`, `Recenter`) share a single flex row with safe-area padding so badges never overlap on `375x667`, `667x375`/`812x375`, or `1920x1080`.

### 4p. Step O — Butcher Bear, Smokehouse & Functional Cabin Appliances
- **Butcher Bear (`Helpers` tab, `Lv. 1-5`):** Livestock population control with `Auto-Cull` and `Protect Named` toggles (both ON by default) and per-species caps (`Keep Cows`, `Keep Chickens`, `Keep Pigs`, range `2..20`, defaults `4/6/4`). Walks orthogonally within 1 tile via A* to check adult livestock, skips babies (`is_baby = true`) and named pets, and deposits cuts/leather/feathers (`+10%` per level bonus drop chance) into shared inventory.
- **Smokehouse (`Build -> Production`, `32x16`, rotatable, `Lv. 1-5` upgrades & Auto-Queue):** Smokes `Raw Beef` -> `Beef Jerky` (`60s`), `Raw Pork` -> `Smoked Bacon` (`60s`), `Raw Poultry` -> `Smoked Poultry` (`50s`), and cures `Leather` + `Sturdy Rope` -> `Cured Leather` (`75s`).
- **4 Hearty Meat Dishes (strictly zero mangoes, zero ampalaya, zero string beans):** *Island Chicken Adobo*, *Sizzling Pork Sisig*, *Hearty Beef Stew*, and *Bacon & Egg Platter*.
- **5 Chicken Dishes (strictly zero mangoes, zero ampalaya, zero string beans):** *Chicken Pastil* (`2 Raw Poultry + 2 Wheat + 1 Charcoal`, `+25%` move speed & `+20%` growth, `25m`), *Crispy Fried Chicken* (`2 Raw Poultry + 2 Flour + 1 Eggs`, `+35%` swing speed & `+15%` crit ring, `25m`), *Coconut Chicken Curry* (`2 Raw Poultry + 2 Coconuts + 1 Potatoes`, `+35%` double-drop, `25m`), *Cheesy Chicken Bake* (`2 Smoked Poultry + 1 Aged Cheese + 1 Butter + 1 Wheat`, `+35%` craft speed, `25m`), and *Truffle Roast Chicken* (`2 Raw Poultry + 1 Truffles + 1 Butter + 1 Charcoal`, `2x` manual harvest yield, `25m`).
- **Retro Fridge (`Chilled Pantry`):** Displays cooked dishes, drinks, dairy, and raw/smoked meats; eating from the fridge grants `+15%` **Chilled Freshness** buff duration bonus. Supports Share and Serve on Cabin Table.
- **Coffee Maker:** Brews **Fresh Island Coffee** (`2 Coconuts + 1 Milk` -> `+25%` move speed & `+20%` swing speed for `15m`), **Americano** (`2 Coconuts + 1 Charcoal` -> `+30%` swing speed & `+15%` move speed for `15m`), and **Caramel Macchiato** (`2 Coconuts + 1 Milk + 1 Coconut Syrup` -> `+30%` move speed, `+20%` crit window & `+20%` helper speed for `20m`). In Together Mode, brewing leaves a free second cup of that exact drink steaming on the machine for your partner to claim.

---

## 5. Two-Player Co-op Mechanics ("Together Mode")
Triggered automatically when both accounts are present, via Supabase Realtime Presence. The server only pays doubled yields while both sent a heartbeat in the last 45s.

### Passive Synergy
- **2x Together Aura:** All manual drops, helper tick rates, and crafting timers run at `2x`.
- **Cabin or island:** you only see each other in the same place. A badge under "2x Together" says where your partner is. The aura does not care.
- **Proximity Spark:** Standing within 2 tiles of each other widens the Critical Harvest ring by `+30%` and spawns floating pixel hearts.
- **Pixel Emote Wheel & Tile Pings:** Tap own avatar to broadcast one of 4 pixel speech bubbles (`heart`, `wave`, `alert`, `fish`). Long-press any tile to drop a pulsing pixel beacon visible to the partner.

### Synchronized Co-op Events (Spawns every ~4 mins in Together Mode)
Awards **Heart Gems** (the co-op-only currency for rare avatar hats, helper skins, and exclusive furniture).
1. **Giant Golden Koi (East Coast / Pier):** 15-second two-player minigame. Player A holds a button to keep tension inside a drifting green bar; Player B taps rhythmically on beat to fill the reel meter. Drops rare fish scales + `2-5 Heart Gems`.
2. **Meteoric Geode (Random Open Tile):** Lands with a screen-shake particle effect. It stays until both players have tapped it, not necessarily at the same time, and only one exists at once. The next can fall 4 minutes after it is cracked. Currently pays 30 Stone and `3 Heart Gems`; high-tier ore comes with later resources.
3. **Traveling Junk Boat (South Coast):** Docks for `5 minutes` with 3 rotating rare blueprints/hats. Both players tap "Deal" to pool Shell Coins and claim the item.

---

## 6. Long-Term Endgame Loops
1. **4 Multi-Stage Landmarks (5 Tiers Each):**
   - **Lighthouse:** Expands Harvest Chest offline cap (`8h -> 12h -> 16h -> 20h -> 24h`) and boosts Junk Boat rarity.
   - **Greenhouse:** Unlocks up to 6 planter beds; placing two adjacent flowers cross-breeds 18 rare hybrid flower colors over time.
   - **Seaside Cafe:** Converts island **Cozy Score** (unique placed furniture + hybrid flowers) into hourly passive Shell Coins.
   - **Stargazing Observatory:** Spend Starlight Glass to trigger a 10-minute **Meteor Shower** on demand (boosts drops and spawns rapid co-op events).
2. **Shared Sticker Book (Encyclopedia):**
   - Tracks 24 Fish, 18 Minerals/Relics, 18 Hybrid Flowers, and 40 Furniture items. Completing any category row unlocks permanent account-wide passives (extra helper slot, +10% crit yield, faster respawns).
3. **Islet Expansion (Prestige Layer):**
   - Once all 4 Landmarks hit Lv. 5, players can chart a **Neighboring Atoll**: keeps all tools, helpers, stickers, Heart Gems, and cosmetics while resetting the 16x16 plot grid with higher resource tiers and golden prestige monuments.