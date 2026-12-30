/** Persistence seam: localStorage for the offline sandbox, Supabase RPCs for two players. */
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { CRAFT_SLOTS, HELPER_IDS, RECIPE_IDS, type Cost } from '../config/economy.ts'
import {
  PRODUCTION_RECIPE_IDS,
  PRODUCTION_SLOTS,
  type BuffId,
} from '../config/production.ts'
import { STARTER_PLOTS } from '../config/mapLayout.ts'
import type { FarmCrop } from '../config/farming.ts'
import {
  applyAction,
  defaultSave,
  parseSave,
  type Action,
  type Furnished,
  type Placed,
  type Planted,
  type Rotation,
  type SaveData,
} from './rules.ts'
import type { Animal, FieldCrop } from './farm.ts'
import type { ProductionStorage, PlaceableBuildingId } from './production.ts'
import type { StationJobSlot } from './stations.ts'
import {
  defaultHelperPerks,
  type ActiveFoodBuff,
  type HelperPerks,
  type PantrySlot,
  type SharedPlate,
  type TableDish,
} from './cooking.ts'
import {
  appendChatMessage,
  cleanChat,
  ensureLocalChatLoaded,
  hydrateChat,
  type ChatMessage,
} from './chat.ts'
import { currentPhase } from '../engine/lighting.ts'

const currentNightFlag = () => currentPhase() === 'night'

export interface StorageAdapter {
  load(): Promise<SaveData>
  /** Validates and applies one action atomically; null when it is not allowed. */
  apply(action: Action): Promise<SaveData | null>
  /** Calls back when the other player (or another device) changes something. */
  subscribe?(onRemote: (save: SaveData) => void): void
}

const KEY = 'isla.save.v1'

export function createLocalStorageAdapter(): StorageAdapter {
  // In-memory copy keeps the session working if storage is blocked or full
  let memory: string | null = null

  const read = (): SaveData => {
    let raw = memory
    try {
      raw = localStorage.getItem(KEY) ?? memory
    } catch (error) {
      console.warn('Isla: could not read the save', error)
    }
    return parseSave(raw, Date.now())
  }
  const write = (data: SaveData): void => {
    memory = JSON.stringify({ version: 3, ...data })
    try {
      localStorage.setItem(KEY, memory)
    } catch (error) {
      console.warn('Isla: could not save', error)
    }
  }

  return {
    load: async () => read(),
    async apply(action) {
      const next = applyAction(read(), action, Date.now())
      if (next) write(next)
      return next
    },
  }
}

// ---- Supabase ----------------------------------------------------------------

const { VITE_SUPABASE_URL: url, VITE_SUPABASE_ANON_KEY: anonKey } = import.meta.env

/** null means no credentials were configured, so the game runs as a local sandbox. */
export const supabase: SupabaseClient | null = url && anonKey ? createClient(url, anonKey) : null

/** The JSON every RPC returns (isla_state in 001_init.sql). Times are server milliseconds. */
interface ServerState {
  now: number
  me: string
  together: boolean
  island: {
    id: string
    player1_id: string
    player2_id: string
    resources: Cost
    unlocked_plots: string[]
    /** missing or 1 on a database still laid out for the 16x16 island */
    map_version?: number
    tools: SaveData['tools']
    landmarks: { lighthouse: number }
    looted_pois: string[]
    repaired_pois: string[]
    unlocked_blueprints: string[]
    /** missing until 002_world_and_cabin.sql has run, or after 001 was re-run without it */
    cabin_built?: boolean
    cabin_x: number | null
    cabin_y: number | null
    /** both missing until 003_resources.sql has run */
    depleted?: string[]
    planted?: Record<string, { kind: Planted['kind']; at: number }>
    /** all three missing until 004_farming.sql has run */
    farmland?: Record<string, number>
    crops?: Record<string, { kind: FieldCrop['kind']; grown: number; since: number }>
    animals?: Record<string, Animal>
    /** both missing until 005_production_buildings.sql has run */
    production_storage?: ProductionStorage
    buffs?: Partial<Record<BuffId, number>>
    /** missing until 006_fishing_rods.sql has run */
    pool_stock?: Record<string, number>
    /** missing until 008_helpers_and_cooking.sql has run */
    extra_helpers?: { capybara: number; fisher_cat: number; tinker_raccoon?: number; sprout_frog?: number; butcher_bear?: number }
    livestock_caps?: { cow: number; chicken: number; pig: number }
    coffee_ready?: boolean
    coffee_ready_drink?: string | null
    extra_helper_since?: { capybara?: number; fisher_cat?: number }
    extra_helper_banked?: { capybara?: number; fisher_cat?: number }
    helper_perks?: HelperPerks
    cooking_mastery?: Record<string, number>
    pantry?: Record<string, PantrySlot>
    shared_plate?: SharedPlate | null
    food_buffs?: ActiveFoodBuff[]
    table_dishes?: Record<string, TableDish>
    last_shared_meal_day?: number
    signboard_note: string
    signboard_author: string | null
    coop_event: { id: string; x: number; y: number; claimed: boolean } | null
    next_event_at: number | null
  }
  helpers: { helper_type: string; tier: number; banked: number; last_collected_at: number }[]
  queue: { station_type?: string; station_id?: string | null; recipe_key: string; slot: number; completes_at: number }[]
  decor: {
    item_key: string
    category: 'station' | 'decor' | 'production'
    grid_x: number
    grid_y: number
    rot?: Rotation
    uid?: string | null
    level?: number
    auto_recipe_key?: string | null
    assigned_crop?: string | null
  }[]
  cabin_decor?: { item_key: Furnished['id']; grid_x: number; grid_y: number; rot?: Rotation }[]
  chat?: {
    id: string
    sender_id: string | null
    sender_name: string
    message: string
    is_system: boolean
    created_at: number
  }[]
  profiles: { id: string; display_name: string; avatar_config: SaveData['avatar']; stats: Cost }[]
}

function toSave(state: ServerState): SaveData {
  const { island } = state
  // old coordinates would scatter stations and plots across the new map
  if (
    island.map_version !== 17 ||
    island.cabin_built === undefined ||
    !island.animals ||
    !island.production_storage ||
    !island.extra_helpers
  ) {
    throw new Error('OLD_SERVER')
  }
  // countdowns run on the device clock, so shift server times onto it
  const local = (ms: number) => ms - state.now + Date.now()
  const save = defaultSave()
  Object.assign(save.inventory, island.resources)
  save.avatar = state.profiles.find((p) => p.id === state.me)!.avatar_config
  save.plots = island.unlocked_plots.filter((id) => !STARTER_PLOTS.includes(id))
  for (const id of HELPER_IDS) {
    const row = state.helpers.find((h) => h.helper_type === id)
    if (!row) continue
    save.helpers[id] = { level: row.tier, banked: row.banked, since: local(row.last_collected_at) }
  }
  for (const recipe of RECIPE_IDS) {
    save.jobs[recipe] = Array.from({ length: CRAFT_SLOTS }, (_, slot) => {
      const row = state.queue.find((q) => q.recipe_key === recipe && q.slot === slot)
      return row ? local(row.completes_at) : null
    })
  }
  for (const recipe of PRODUCTION_RECIPE_IDS) {
    save.productionJobs[recipe] = Array.from({ length: PRODUCTION_SLOTS }, (_, slot) => {
      const row = state.queue.find((q) => q.recipe_key === recipe && q.slot === slot)
      return row ? local(row.completes_at) : null
    })
  }
  save.productionStorage = {
    barnTrough: island.production_storage.barnTrough ?? {},
    coopFeeder: island.production_storage.coopFeeder ?? {},
    quarryCount: island.production_storage.quarryCount ?? 0,
  }
  const at = (ms: number) => ms && local(ms)
  for (const id of Object.keys(save.buffs) as BuffId[]) {
    const raw = island.buffs?.[id] ?? 0
    save.buffs[id] = raw ? at(raw) : 0
  }
  save.tools = { ...island.tools, fishing_rod: island.tools.fishing_rod ?? 0 }
  save.poolStock = island.pool_stock ?? {}
  save.extraHelpers = {
    capybara: island.extra_helpers.capybara ?? 0,
    fisher_cat: island.extra_helpers.fisher_cat ?? 0,
    tinker_raccoon: island.extra_helpers.tinker_raccoon ?? 0,
    sprout_frog: island.extra_helpers.sprout_frog ?? 0,
    butcher_bear: island.extra_helpers.butcher_bear ?? 0,
  }
  save.livestockCaps = island.livestock_caps ?? { cow: 4, chicken: 6, pig: 4 }
  save.coffeeReady = Boolean(island.coffee_ready)
  save.coffeeReadyDrink = island.coffee_ready_drink ?? null
  save.extraHelperSince = {
    capybara: island.extra_helper_since?.capybara ? local(island.extra_helper_since.capybara) : Date.now(),
    fisher_cat: island.extra_helper_since?.fisher_cat ? local(island.extra_helper_since.fisher_cat) : Date.now(),
  }
  save.extraHelperBanked = {
    capybara: island.extra_helper_banked?.capybara ?? 0,
    fisher_cat: island.extra_helper_banked?.fisher_cat ?? 0,
  }
  save.helperPerks = { ...defaultHelperPerks(), ...(island.helper_perks ?? {}) }
  save.cookingMastery = island.cooking_mastery ?? {}
  save.pantry = island.pantry ?? {}
  save.sharedPlate = island.shared_plate ? { ...island.shared_plate, at: at(island.shared_plate.at) } : null
  save.foodBuffs = (island.food_buffs ?? []).map((b) => ({ ...b, endsAt: at(b.endsAt) }))
  save.tableDishes = island.table_dishes ?? {}
  save.lastSharedMealDay = island.last_shared_meal_day ?? 0
  save.lighthouse = island.landmarks.lighthouse
  save.cabin = island.cabin_built ? { x: island.cabin_x!, y: island.cabin_y! } : null
  save.cabinDecor = (state.cabin_decor ?? []).map((d) => ({
    id: d.item_key,
    x: d.grid_x,
    y: d.grid_y,
    ...(d.rot && { rot: d.rot }),
  }))
  save.depleted = island.depleted!
  const tile = (key: string) => {
    const [x, y] = key.split(',').map(Number)
    return { x, y }
  }
  save.farmlandTiles = Object.entries(island.farmland ?? {}).map(([key, wetUntil]) => ({
    ...tile(key),
    wetUntil: wetUntil && local(wetUntil),
  }))
  save.plantedCrops = Object.entries(island.crops ?? {}).map(([key, crop]) => ({
    ...tile(key),
    ...crop,
    since: local(crop.since),
  }))
  // 0 means never, so it is not shifted onto this clock
  save.animals = Object.fromEntries(
    Object.entries(island.animals).map(([id, a]) => [
      id,
      { ...a, born: at(a.born), love: at(a.love), breed: at(a.breed), happy: at(a.happy), since: at(a.since) },
    ]),
  )
  save.planted = Object.entries(island.planted ?? {}).map(([key, { kind, at: plantedAt }]) => {
    const [x, y] = key.split(',').map(Number)
    return { x, y, kind, at: local(plantedAt) }
  })
  save.sign = island.signboard_note
  save.lootedPois = island.looted_pois
  save.repairedPois = island.repaired_pois
  save.unlockedBlueprints = island.unlocked_blueprints
  const placed = (category: string) =>
    state.decor
      .filter((d) => d.category === category)
      .map((d) => ({ id: d.item_key as Placed['id'], x: d.grid_x, y: d.grid_y, ...(d.rot && { rot: d.rot }) }))
  save.placedStructures = placed('station')
  save.placedDecor = placed('decor')
  save.productionBuildings = state.decor
    .filter((d) => d.category === 'production')
    .map((d) => ({
      id: d.item_key as PlaceableBuildingId,
      x: d.grid_x,
      y: d.grid_y,
      uid: d.uid ?? `b:${d.item_key}:${d.grid_x},${d.grid_y}`,
      ...(d.rot && { rot: d.rot }),
    }))
  save.stationLevels = {}
  save.autoRecipes = {}
  save.cropSigns = {}
  for (const d of state.decor) {
    if (d.uid && d.level) save.stationLevels[d.uid] = d.level
    if (d.uid && d.auto_recipe_key) save.autoRecipes[d.uid] = d.auto_recipe_key
    if (d.item_key === 'crop_sign' && d.assigned_crop) {
      save.cropSigns[`${d.grid_x},${d.grid_y}`] = d.assigned_crop as FarmCrop
    }
  }
  save.stationJobs = {}
  for (const q of state.queue) {
    if (!q.station_id) continue
    const list = (save.stationJobs[q.station_id] ??= []) as (StationJobSlot | null)[]
    list[q.slot] = { recipe: q.recipe_key, endsAt: local(q.completes_at) }
  }
  const event = island.coop_event
  save.shared = {
    islandId: island.id,
    me: state.me,
    playerIds: [island.player1_id, island.player2_id],
    players: state.profiles.map((p) => ({
      id: p.id,
      name: p.display_name,
      look: p.avatar_config,
      stats: p.stats,
    })),
    together: state.together,
    event,
    nextEventAt: island.next_event_at === null ? null : local(island.next_event_at),
    signAuthor: island.signboard_author,
  }
  if (Array.isArray(state.chat)) {
    const tintById = Object.fromEntries(
      state.profiles.map((p) => [p.id, p.avatar_config.tint]),
    )
    hydrateChat(
      state.chat.map((c) => ({
        id: c.id,
        senderId: c.sender_id,
        senderName: c.sender_name,
        senderTint: c.sender_id ? tintById[c.sender_id] : undefined,
        message: c.message,
        isSystem: c.is_system,
        at: local(c.created_at),
      })),
    )
  }
  return save
}

export function createSupabaseAdapter(client: SupabaseClient) {
  let last: SaveData | null = null
  let lastNow = 0
  let onRemote: (save: SaveData) => void = () => {}

  async function call(fn: string, args?: Record<string, unknown>): Promise<SaveData | null> {
    const { data, error } = await client.rpc(fn, args)
    if (error) {
      // the RPCs raise NOT_ALLOWED and CHECK constraints reject bad input; anything else is real
      if (error.message === 'NOT_ALLOWED' || error.code === '23514') return null
      throw new Error(`${fn}: ${error.message}`)
    }
    const state = data as ServerState
    // responses can overtake each other; never step back in time
    if (state.now >= lastNow) {
      lastNow = state.now
      last = toSave(state)
    }
    return last
  }

  function rpcFor(action: Action): [string, Record<string, unknown>?] {
    const seen = last! // "from" levels stop two players paying twice for one upgrade
    switch (action.type) {
      case 'gather':
        return ['claim_gather_batch', { p_batch: action.batch }]
      case 'avatar':
        return ['update_my_profile', { p_display_name: null, p_avatar: action.avatar }]
      case 'profile':
        return ['update_my_profile', { p_display_name: action.name, p_avatar: null }]
      case 'unlockPlot':
        return ['unlock_plot', { p_plot_id: action.plot }]
      case 'hire':
      case 'upgradeHelper':
        return [
          'hire_or_upgrade_helper',
          { p_helper: action.id, p_from_tier: action.type === 'hire' ? 0 : seen.helpers[action.id].level },
        ]
      case 'collect':
        return ['collect_harvest_chest']
      case 'startCraft':
        return ['queue_craft', { p_recipe: action.recipe }]
      case 'claimCraft':
        return ['claim_craft', { p_recipe: action.recipe, p_slot: action.slot }]
      case 'upgradeTool':
        return ['upgrade_tool', { p_tool: action.tool, p_from_level: seen.tools[action.tool] }]
      case 'buildLighthouse':
        return ['upgrade_landmark', { p_landmark: 'lighthouse', p_from_stage: seen.lighthouse }]
      case 'breakNode':
        return ['break_node', { p_x: action.x, p_y: action.y }]
      case 'restock':
        return ['restock_spot', { p_x: action.x, p_y: action.y }]
      case 'removeNode':
        return ['clear_node', { p_x: action.x, p_y: action.y }]
      case 'plant':
        return ['plant_crop', { p_kind: action.kind, p_x: action.x, p_y: action.y }]
      case 'farm':
        return ['farm_tile', { p_op: action.op, p_x: action.x, p_y: action.y, p_kind: action.kind ?? null }]
      case 'farmCraft':
        return ['farm_craft', { p_id: action.id }]
      case 'feed':
        return ['feed_animal', { p_id: action.id, p_food: action.food, p_x: action.x, p_y: action.y }]
      case 'collectAnimal':
        return ['collect_animal', { p_id: action.id }]
      case 'herd':
        return ['herd_animals', { p_moves: action.moves }]
      case 'placeBuilding':
        return [
          'place_production_building',
          { p_item: action.item, p_x: action.x, p_y: action.y, p_rot: action.rot ?? 0 },
        ]
      case 'moveBuilding':
        return [
          'move_or_remove_production_building',
          {
            p_from_x: action.from.x,
            p_from_y: action.from.y,
            p_to_x: action.x,
            p_to_y: action.y,
            p_rot: action.rot,
          },
        ]
      case 'pickUpBuilding':
        return ['move_or_remove_production_building', { p_from_x: action.x, p_from_y: action.y }]
      case 'startProduction':
        return ['queue_production_craft', { p_recipe: action.recipe }]
      case 'claimProduction':
        return ['claim_production_craft', { p_recipe: action.recipe, p_slot: action.slot }]
      case 'meal':
        return ['eat_or_sell_meal', { p_meal: action.id, p_op: action.op }]
      case 'depositFeed':
        return [
          'deposit_trough_feed',
          { p_building: action.shelter, p_item: action.item, p_amount: action.amount },
        ]
      case 'feedNearby':
        return ['feed_nearby_animals', { p_building: action.shelter, p_x: action.x, p_y: action.y }]
      case 'collectShelter':
        return ['collect_shelter_drops', { p_building: action.shelter, p_x: action.x, p_y: action.y }]
      case 'renameAnimal':
        return ['rename_animal', { p_id: action.id, p_name: action.name }]
      case 'upgradeRod':
        return ['upgrade_tool', { p_tool: 'fishing_rod', p_from_level: action.fromTier }]
      case 'craftBait':
        return ['craft_fishing_bait', { p_recipe: action.id }]
      case 'sellFish':
        return ['sell_fish', { p_fish: action.fish, p_amount: action.amount }]
      case 'fishingCatch':
        return [
          'claim_fishing_catch',
          {
            p_x: action.x,
            p_y: action.y,
            p_biome: action.biome,
            p_perfect: action.perfect,
            p_use_bait: action.useBait,
            p_night: currentNightFlag(),
            p_near_partner: action.nearPartner,
          },
        ]
      case 'uproot':
        return ['uproot_planted_node', { p_x: action.x, p_y: action.y }]
      case 'upgradeStationInstance':
        return ['upgrade_station_instance', { p_uid: action.uid, p_from_level: action.fromLevel }]
      case 'startStationJob':
        return ['queue_station_job', { p_uid: action.uid, p_recipe: action.recipe }]
      case 'claimStationJob':
        return ['claim_station_job', { p_uid: action.uid, p_slot: action.slot }]
      case 'setAutoRecipe':
        return ['set_station_auto_recipe_by_uid', { p_uid: action.uid, p_recipe_key: action.recipe }]
      case 'runTinkerCycle':
        return ['run_tinker_raccoon_cycle']
      case 'setCropSign': {
        const [sx, sy] = action.key.split(',').map(Number)
        return ['set_crop_sign', { p_x: sx, p_y: sy, p_crop_key: action.crop }]
      }
      case 'runSproutFrogCycle':
        return ['run_sprout_frog_cycle']
      case 'setLivestockCaps':
        return ['set_livestock_caps', { p_caps: action.caps }]
      case 'runButcherCycle':
        return ['run_butcher_bear_cycle']
      case 'eatDishChilled':
        return ['eat_dish_chilled', { p_dish: action.dishId, p_star: action.star }]
      case 'brewCoffee':
        return ['brew_or_claim_coffee', { p_op: 'brew', p_drink: action.drink ?? 'fresh_coffee' }]
      case 'claimCoffee':
        return ['brew_or_claim_coffee', { p_op: 'claim', p_drink: null }]
      case 'sellGood':
        return ['sell_good', { p_item: action.item, p_amount: action.amount }]
      case 'applyItemToTile':
        return ['farm_tile', { p_op: 'fertilize', p_x: action.x, p_y: action.y, p_kind: null }]
      case 'hireOrUpgradeExtra':
        return ['hire_or_upgrade_extra_helper', { p_id: action.id, p_from_level: action.fromLevel }]
      case 'setHelperPerk':
        return ['set_helper_perk', { p_key: action.key, p_on: action.on }]
      case 'cookDish':
        return ['cook_dish', { p_dish_id: action.dishId, p_station_level: action.stationLevel }]
      case 'eatDish':
        return ['eat_dish', { p_dish_id: action.dishId, p_star: action.star }]
      case 'sellDish':
        return ['sell_dish', { p_dish_id: action.dishId, p_star: action.star }]
      case 'shareDish':
        return ['share_dish', { p_dish_id: action.dishId, p_star: action.star, p_note: action.note }]
      case 'eatSharedPlate':
        return ['eat_shared_plate']
      case 'serveTableDish':
        return ['serve_table_dish', { p_table_key: action.tableKey, p_dish_id: action.dishId, p_star: action.star }]
      case 'eatTableDish':
        return ['eat_table_dish', { p_table_key: action.tableKey }]
      case 'cabin':
        return ['build_or_move_cabin', { p_x: action.x, p_y: action.y }]
      case 'placeIndoor':
        return [
          'craft_and_place_cabin_decor',
          { p_item: action.item, p_x: action.x, p_y: action.y, p_rot: action.rot ?? 0 },
        ]
      case 'moveIndoor':
        return [
          'move_or_remove_cabin_decor',
          {
            p_item: action.item,
            p_from_x: action.from.x,
            p_from_y: action.from.y,
            p_to_x: action.x,
            p_to_y: action.y,
            p_rot: action.rot,
          },
        ]
      case 'pickUpIndoor':
        return ['move_or_remove_cabin_decor', { p_item: action.item, p_from_x: action.x, p_from_y: action.y }]
      case 'lootPoi':
        return ['loot_poi', { p_poi: action.id }]
      case 'repairPoi':
        return ['repair_poi', { p_poi: action.id }]
      case 'sign':
        return ['update_signboard', { p_note: action.text }]
      case 'place':
        return ['craft_and_place_decor', { p_item: action.item, p_x: action.x, p_y: action.y, p_rot: action.rot ?? 0 }]
      case 'move':
        return [
          'move_or_remove_decor',
          { p_from_x: action.from.x, p_from_y: action.from.y, p_to_x: action.x, p_to_y: action.y, p_rot: action.rot },
        ]
      case 'pickUp':
        return ['move_or_remove_decor', { p_from_x: action.x, p_from_y: action.y }]
      case 'geodeStart':
        return ['start_coop_event', { p_dev: action.dev }]
      case 'geodeTap':
        return ['claim_coop_event_reward', { p_event_id: action.id }]
    }
  }

  const publish = async (fn: string, args?: Record<string, unknown>) => {
    try {
      const save = await call(fn, args)
      if (save) onRemote(save)
    } catch (error) {
      console.warn('Isla: could not reach the island', error)
    }
  }

  const adapter = {
    async load() {
      return (await call('get_my_island_state'))!
    },
    apply: (action: Action) => call(...rpcFor(action)),
    subscribe(listener: (save: SaveData) => void) {
      onRemote = listener
      let timer: ReturnType<typeof setTimeout> | undefined
      const refetch = () => {
        clearTimeout(timer)
        timer = setTimeout(() => void publish('get_my_island_state'), 150)
      }
      const channel = client.channel('isla-changes')
      for (const table of [
        'islands',
        'player_profiles',
        'island_helpers',
        'island_crafting_queue',
        'island_decor',
        'island_cabin_decor',
        'island_dishes',
        'island_chat_messages',
      ]) {
        // RLS limits these to our own island
        channel.on('postgres_changes', { event: '*', schema: 'public', table }, refetch)
      }
      // also catches up on anything missed while the socket was down
      channel.subscribe((status) => status === 'SUBSCRIBED' && refetch())
    },
    /** Tells the server this player is (or stopped) looking at the island. */
    heartbeat: (active: boolean) => publish('heartbeat', { p_active: active }),
    async sendChat(message: string, isSystem = false): Promise<ChatMessage | null> {
      const cleaned = cleanChat(message)
      if (!cleaned) return null
      const { data, error } = await client.rpc('send_chat_message', {
        p_message: cleaned,
        p_is_system: isSystem,
      })
      if (error || !data) return null
      const row = data as {
        id: string
        sender_id: string | null
        sender_name: string
        message: string
        is_system: boolean
        created_at: number
      }
      const me = last?.shared?.me ?? row.sender_id
      const tint = me ? last?.shared?.players.find((p) => p.id === me)?.look.tint : undefined
      const msg: ChatMessage = {
        id: row.id,
        senderId: row.sender_id,
        senderName: row.sender_name,
        senderTint: tint,
        message: row.message,
        isSystem: row.is_system,
        at: Date.now(),
      }
      appendChatMessage(msg)
      return msg
    },
  }
  return adapter satisfies StorageAdapter
}

export const online = supabase ? createSupabaseAdapter(supabase) : null
export const adapter: StorageAdapter = online ?? createLocalStorageAdapter()

/** Sends a player chat line (online via RPC, offline via localStorage). */
export async function sendPlayerChat(
  message: string,
  senderName: string,
  senderTint: SaveData['avatar']['tint'],
  senderId: string | null,
): Promise<ChatMessage | null> {
  const cleaned = cleanChat(message)
  if (!cleaned) return null
  if (online) return online.sendChat(cleaned, false)
  ensureLocalChatLoaded()
  const msg: ChatMessage = {
    id: `local-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    senderId,
    senderName,
    senderTint,
    message: cleaned,
    isSystem: false,
    at: Date.now(),
  }
  appendChatMessage(msg, { persistLocal: true })
  return msg
}

/** Posts a subtle system activity line into the shared chat feed. */
export function postActivity(message: string): void {
  const cleaned = cleanChat(message)
  if (!cleaned) return
  if (online) {
    void online.sendChat(cleaned, true)
    return
  }
  ensureLocalChatLoaded()
  appendChatMessage(
    {
      id: `sys-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      senderId: null,
      senderName: 'Island',
      message: cleaned,
      isSystem: true,
      at: Date.now(),
    },
    { persistLocal: true },
  )
}
