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