/** Persistence seam: localStorage for the offline sandbox, Supabase RPCs for two players. */
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { CRAFT_SLOTS, HELPER_IDS, RECIPE_IDS, type Cost, type RecipeId } from '../config/economy.ts'
import { STARTER_PLOTS } from '../config/mapLayout.ts'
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
    signboard_note: string
    signboard_author: string | null
    coop_event: { id: string; x: number; y: number; expiresAt: number; claimed: boolean } | null
    next_event_at: number | null
  }
  helpers: { helper_type: string; tier: number; banked: number; last_collected_at: number }[]
  queue: { recipe_key: RecipeId; slot: number; completes_at: number }[]
  decor: { item_key: Placed['id']; category: 'station' | 'decor'; grid_x: number; grid_y: number; rot?: Rotation }[]
  cabin_decor?: { item_key: Furnished['id']; grid_x: number; grid_y: number; rot?: Rotation }[]
  profiles: { id: string; display_name: string; avatar_config: SaveData['avatar']; stats: Cost }[]
}

function toSave(state: ServerState): SaveData {
  const { island } = state
  // old coordinates would scatter stations and plots across the new map
  if (island.map_version !== 6 || island.cabin_built === undefined || !island.animals) throw new Error('OLD_SERVER')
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
  save.tools = island.tools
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
  const at = (ms: number) => ms && local(ms)
  save.animals = Object.fromEntries(
    Object.entries(island.animals).map(([id, a]) => [
      id,
      { ...a, born: at(a.born), love: at(a.love), breed: at(a.breed), happy: at(a.happy), since: at(a.since) },
    ]),
  )
  save.planted = Object.entries(island.planted ?? {}).map(([key, { kind, at }]) => {
    const [x, y] = key.split(',').map(Number)
    return { x, y, kind, at: local(at) }
  })
  save.sign = island.signboard_note
  save.lootedPois = island.looted_pois
  save.repairedPois = island.repaired_pois
  save.unlockedBlueprints = island.unlocked_blueprints
  const placed = (category: string) =>
    state.decor
      .filter((d) => d.category === category)
      .map((d) => ({ id: d.item_key, x: d.grid_x, y: d.grid_y, ...(d.rot && { rot: d.rot }) }))
  save.placedStructures = placed('station')
  save.placedDecor = placed('decor')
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
    event: event && { ...event, expiresAt: local(event.expiresAt) },
    nextEventAt: island.next_event_at === null ? null : local(island.next_event_at),
    signAuthor: island.signboard_author,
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
      ]) {
        // RLS limits these to our own island
        channel.on('postgres_changes', { event: '*', schema: 'public', table }, refetch)
      }
      // also catches up on anything missed while the socket was down
      channel.subscribe((status) => status === 'SUBSCRIBED' && refetch())
    },
    /** Tells the server this player is (or stopped) looking at the island. */
    heartbeat: (active: boolean) => publish('heartbeat', { p_active: active }),
  }
  return adapter satisfies StorageAdapter
}

export const online = supabase ? createSupabaseAdapter(supabase) : null
export const adapter: StorageAdapter = online ?? createLocalStorageAdapter()
