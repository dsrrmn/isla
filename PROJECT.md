# PROJECT.md — Isla (16-Bit Co-op Incremental Island)

## 1. Overview
**Isla** is a mobile-first, cross-device (Desktop PC + Mobile Browser) two-player cooperative incremental island builder. Players share a persistent 64x64 tropical pixel archipelago with a home of their own, blending passive idle automation with active co-op synergy and long-term base expansion.

## 2. Tech Stack
- **Frontend:** React 19, Vite, TypeScript, Tailwind CSS v4
- **Canvas Renderer:** HTML5 2D Canvas (`ctx.imageSmoothingEnabled = false`, integer pixel scaling)
- **Backend & Sync:** Supabase (PostgreSQL, Realtime Presence, Broadcast channels, Postgres RPC)
- **Hosting:** Vercel (Static SPA) + Supabase Free Tier
- **Fonts:** `Press Start 2P` (titles/headers) and `Silkscreen` or `VT323` (HUD numbers and body copy)

## 3. Non-Negotiable Rules
1. **Zero External Media Assets:** Do not reference external PNGs, SVGs, MP3s, or WAVs. Every sprite is generated from code-defined pixel matrices (`src/assets/sprites/`) baked to offscreen canvases at startup. Every sound effect and ambient chime is synthesized via the Web Audio API (`src/audio/sfx.ts`).
2. **Zero Emojis Anywhere:** Never use Unicode emojis in UI buttons, resource counters, emotes, toast messages, signboard presets, or code comments visible to users. Every icon and in-world emote must be a custom 16x16 pixel-art sprite rendered via canvas or crisp-edge inline SVG.
3. **Mobile-First Ergonomics:**
   - Portrait viewport (`375x812`, `100dvh`, `overflow-hidden`): Top 55-60% is the interactive island canvas; bottom is a chunky 4-tab thumb dock (`Island`, `Helpers`, `Build`, `Settings`). Touch targets must be at least 44x44px.
   - Desktop landscape viewport: Centered tabletop island canvas framed by persistent side panels for helpers, crafting queues, and logs without tab hopping.
   - Phone landscape (height <= 540px): canvas over at least 80% of the screen, floating counters, a right-hand icon rail and a slide-over drawer; safe-area insets on all sides.
4. **Server-Authoritative Economy (Phase 2+):** Never trust client clocks for offline helper storage or crafting completion. All resource spends, tile unlocks, and collections must execute inside atomic Postgres RPC functions using `FOR UPDATE` row locks.
5. **No Punishing Decay:** Offline time is strictly additive. Crops never wilt, helpers never starve, and missed days never erase progress.
6. **Personal Flavor Constraint:** Orchard and kitchen recipes feature tropical fruits like coconuts and wild berries, with strictly zero mangoes anywhere in the game.

## 4. Target Directory Structure
```text
src/
  assets/
    palette.ts          # Locked 20-color hex palette
    spriteBaker.ts      # Compiles string matrices -> cached offscreen canvases & data URLs
    sprites/
      terrain.ts        # Water, sand, grass, paths, fog clouds
      nodes.ts          # Trees, rocks, bamboo, tide pools, reefs, obsidian
      helpers.ts        # 6 roaming critters (idle + walk + work frames)
      landmarks.ts      # Signboard, harvest chest, 4 landmarks (stages 1-5)
      avatars.ts        # Player base sprites, hair/hat overlays, tool swings
      uiIcons.ts        # Pixel icons for resources, tools, tabs, and 4 emote bubbles
      indoorDecor.ts    # Island Cabin, indoor furniture and appliances
  audio/
    sfx.ts              # Web Audio procedural retro synth (chops, crits, coins, splashes)
  game/
    config/
      mapLayout.ts      # 64x64 world, plots and points of interest
      cabinLayout.ts    # Cabin interior grid: 14x10 floor under a 2-tile wall
      economy.ts        # Tools, helpers, crafting recipes, landmarks, sticker book data
    engine/
      canvasRenderer.ts # 60fps loop: tiles, depth sorting, helpers, particles, day/night tint
      drawCabin.ts      # Cabin room shell
      helperAI.ts       # Local visual pathing for roaming helpers between chest and nodes
      coopEvents.ts     # Giant Golden Koi, Meteoric Geode, Traveling Junk Boat logic
    state/
      storageAdapter.ts # Abstraction layer (localStorage in M1-M2, Supabase in M3+)
      scene.ts          # Island or cabin, for this device
      useIslaStore.ts   # Zustand or React Context state synced with adapter
  components/
    hud/                # Top resource bar, Together Aura badge, bottom nav dock
    modals/             # Signboard, Helpers, Crafting, Decor, Sticker Book, Avatar Customizer
    coop/               # Koi tension minigame overlay, Junk Boat deal modal, pixel emote wheel
supabase/
  migrations/
    001_init.sql        # Tables, RLS policies, and atomic RPC functions
    002_world_and_cabin.sql  # Cabin columns, indoor decor table and RPCs; run after 001
    003_resources.sql # Finite resources, planting, rotation; run after 002
    004_farming.sql   # Farming and animals; run after 003
    005_production_buildings.sql # Step F buildings, queues, buffs, shelters; run after 004
    006_fishing_rods.sql # Step G fishing rods, bait, pool stock, catches; run after 005
    007_stations_and_pathfinding.sql # Step H sapling uproot, multi-station upgrades & queues; run after 006
    008_helpers_and_cooking.sql # Step I extra helpers, perks, 14-dish cooking, sharing & table dishes; run after 007
    009_chat_and_polish.sql # Step J pixel chat, island_dishes, perk_enabled & station_decor_id FK; run after 008
    010_tinker_and_workstations.sql # Step K Tinker Raccoon, 6 new workstations, auto_recipe_key & RPCs; run after 009
    011_expanded_recipes.sql # Step L 18 expanded workstation recipes & sell_good RPC; run after 010
    012_fix_tinker_and_clear_node.sql # Tinker Raccoon hire/perk/multi-pin, clear_node, Chest drops; run after 011
    013_mobile_bag_and_workstation_placement.sql # Step M workstation placement/move/queue/claim RPC fixes; run after 012
    014_sprout_frog_and_crop_signs.sql # Step N Sprout Frog helper, Crop Signs & assigned_crop; run after 013
    015_livestock_butcher_appliances.sql # Step O Butcher Bear, Smokehouse, Fridge & Coffee Maker; run after 014
    016_chicken_recipes.sql # 5 chicken recipes + unified gourmet dish RPC lookup; run after 015
    017_coffee_drinks.sql # Americano & Caramel Macchiato + coffee_ready_drink; run after 016