/**
 * Pure game rules over the save data: what each purchase costs and does.
 * The Supabase version of these becomes Postgres RPCs, so nothing here reads a clock.
 */
import { avatarBodies, avatarTints, hats } from '../../assets/sprites/avatars.ts'
import {
  CABIN_COST,
  CABIN_ITEM_IDS,
  CABIN_ITEMS,
  CHEST_HOURS,
  CRAFT_SLOTS,
  HELPER_IDS,
  HELPERS,
  ITEM_IDS,
  ITEMS,
  LIGHTHOUSE_STAGES,
  MAX_HELPER_LEVEL,
  needsBlueprint,
  plotCost,
  type CabinItemId,
  CACHE_LOOT,
  STRUCTURES,
  WATCHTOWER_RADIUS,
  WINDMILL_BONUS,
  RECIPE_IDS,
  RECIPES,
  RESOURCES,
  SIGN_MAX,
  STATION_SPOTS,
  TOOL_STATS,
  TOOLS,
  type Cost,
  type HelperId,
  type Inventory,
  type ItemId,
  type RecipeId,
  type StationId,
  type ToolId,
} from '../config/economy.ts'
import { roomKey } from '../config/cabinLayout.ts'
import {
  isPlot,
  LIGHTHOUSE_PLOT,
  PLOT,
  LIGHTHOUSE_SITE,
  poiAt,
  poiById,
  POIS,
  STARTER_PLOTS,
  tileAt,
  tiles,
  type Poi,
  type Point,
  type StructureKind,
} from '../config/mapLayout.ts'
import type { AvatarLook } from '../engine/canvasRenderer.ts'

export interface HelperState {
  /** 0 = not hired */
  level: number
  /** loot already earned but not collected (may be fractional) */
  banked: number
  /** timestamp the current rate started accruing */
  since: number
}

export interface Placed extends Point {
  id: ItemId
}

export interface Furnished extends Point {
  id: CabinItemId
}

export interface Player {
  id: string
  name: string
  look: AvatarLook
  /** resources this player has gathered by hand */
  stats: Cost
}

export interface CoopEvent extends Point {
  id: string
  /** client-clock time the geode vanishes */
  expiresAt: number
  claimed: boolean
}

/** Only present when playing online: what the server knows about the two players. */
export interface Shared {
  islandId: string
  me: string
  playerIds: [string, string]
  players: Player[]
  /** the server has seen both players recently, so it doubles yields */
  together: boolean
  event: CoopEvent | null
  /** client-clock time the next geode may start */
  nextEventAt: number | null
  signAuthor: string | null
}

export interface SaveData {
  shared?: Shared
  inventory: Inventory
  avatar: AvatarLook
  /** plots bought, as "px,py"; the starter cove is always open */
  plots: string[]
  helpers: Record<HelperId, HelperState>
  /** per recipe: when each queued batch is done, or null for a free slot */
  jobs: Record<RecipeId, (number | null)[]>
  tools: Record<ToolId, number>
  lighthouse: number
  /** POI ids already emptied or rebuilt, and decor items found in caches */
  lootedPois: string[]
  repairedPois: string[]
  unlockedBlueprints: string[]
  /** top-left tile of the 2x2 cabin, or null while it has not been built */
  cabin: Point | null
  cabinDecor: Furnished[]
  sign: string
  placedStructures: Placed[]
  placedDecor: Placed[]
}

export type Action =
  | { type: 'gather'; batch: Cost }
  | { type: 'avatar'; avatar: AvatarLook }
  | { type: 'unlockPlot'; plot: string }
  | { type: 'hire'; id: HelperId }
  | { type: 'upgradeHelper'; id: HelperId }
  | { type: 'collect' }
  | { type: 'startCraft'; recipe: RecipeId }
  | { type: 'claimCraft'; recipe: RecipeId; slot: number }
  | { type: 'upgradeTool'; tool: ToolId }
  | { type: 'buildLighthouse' }
  | { type: 'lootPoi' | 'repairPoi'; id: string }
  /** builds the cabin the first time, moves it after that */
  | { type: 'cabin'; x: number; y: number }
  | { type: 'placeIndoor'; item: CabinItemId; x: number; y: number }
  | { type: 'moveIndoor'; item: CabinItemId; from: Point; x: number; y: number }
  | { type: 'pickUpIndoor'; item: CabinItemId; x: number; y: number }
  | { type: 'sign'; text: string }
  | { type: 'place'; item: ItemId; x: number; y: number }
  | { type: 'move'; from: Point; x: number; y: number }
  | { type: 'pickUp'; x: number; y: number }
  // online only
  | { type: 'profile'; name: string }
  | { type: 'geodeStart'; dev: boolean }
  | { type: 'geodeTap'; id: string }

export const tileKey = (x: number, y: number) => `${x},${y}`

export const emptyInventory = (): Inventory =>
  Object.fromEntries(RESOURCES.map((r) => [r.key, 0])) as Inventory

export function addResources(inventory: Inventory, delta: Cost, sign: 1 | -1 = 1): Inventory {
  const next = { ...inventory }
  for (const { key } of RESOURCES) next[key] += sign * (delta[key] ?? 0)
  return next
}

export const canAfford = (inventory: Inventory, cost: Cost): boolean =>
  RESOURCES.every(({ key }) => inventory[key] >= (cost[key] ?? 0))

export const defaultSave = (): SaveData => ({
  inventory: emptyInventory(),
  avatar: { body: 'male', tint: 'coral', hat: 'none' },
  plots: [],
  helpers: {
    timber: { level: 0, banked: 0, since: 0 },
    crab: { level: 0, banked: 0, since: 0 },
  },
  jobs: Object.fromEntries(
    RECIPE_IDS.map((id) => [id, Array<number | null>(CRAFT_SLOTS).fill(null)]),
  ) as SaveData['jobs'],
  tools: { axe: 1, pickaxe: 1 },
  lighthouse: 0,
  lootedPois: [],
  repairedPois: [],
  unlockedBlueprints: [],
  cabin: null,
  cabinDecor: [],
  sign: '',
  placedStructures: (Object.keys(STATION_SPOTS) as StationId[]).map((id) => ({
    id,
    ...STATION_SPOTS[id],
  })),
  placedDecor: [],
})

export const isUnlocked = (plots: ReadonlySet<string>, x: number, y: number): boolean => {
  const tile = tileAt(x, y)
  return !!tile && (STARTER_PLOTS.includes(tile.plot) || plots.has(tile.plot))
}

const isOpenPlot = (plots: ReadonlySet<string>, id: string) =>
  STARTER_PLOTS.includes(id) || plots.has(id)

/** A plot can be bought only when it shares an edge with an open one. */
export function canUnlockPlot(plots: ReadonlySet<string>, id: string): boolean {
  if (!isPlot(id) || isOpenPlot(plots, id)) return false
  const [px, py] = id.split(',').map(Number)
  return [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) =>
    isOpenPlot(plots, `${px + dx},${py + dy}`),
  )
}

export const siteTiles: Point[] = tiles.filter(
  (t) =>
    t.x >= LIGHTHOUSE_SITE.x &&
    t.x < LIGHTHOUSE_SITE.x + LIGHTHOUSE_SITE.size &&
    t.y >= LIGHTHOUSE_SITE.y &&
    t.y < LIGHTHOUSE_SITE.y + LIGHTHOUSE_SITE.size,
)

export const placedItems = (save: SaveData): Placed[] => [
  ...save.placedStructures,
  ...save.placedDecor,
]

export const itemAt = (save: SaveData, x: number, y: number): Placed | undefined =>
  placedItems(save).find((item) => item.x === x && item.y === y)

export const cabinTiles = ({ x, y }: Point): Point[] => [
  { x, y },
  { x: x + 1, y },
  { x, y: y + 1 },
  { x: x + 1, y: y + 1 },
]
/** The tile in front of the door (bottom left), kept clear so the cabin can always be entered. */
export const doorstep = ({ x, y }: Point): Point => ({ x, y: y + 2 })

export const onCabin = (save: SaveData, x: number, y: number): boolean =>
  !!save.cabin &&
  [...cabinTiles(save.cabin), doorstep(save.cabin)].some((t) => t.x === x && t.y === y)

/** All four tiles and the doorstep are free; the cabin's current spot does not count. */
export function canPlaceCabin(save: SaveData, x: number, y: number): boolean {
  const bare = { ...save, cabin: null }
  return [...cabinTiles({ x, y }), doorstep({ x, y })].every((t) => canPlace(bare, t.x, t.y))
}

const footprint = (id: CabinItemId, x: number, y: number): Point[] => {
  const { w, h } = CABIN_ITEMS[id]
  return Array.from({ length: w * h }, (_, i) => ({ x: x + (i % w), y: y + Math.floor(i / w) }))
}

/** The item on a room tile: furniture first, then what hangs on the wall, then the rug. */
export function cabinItemAt(save: SaveData, x: number, y: number): Furnished | undefined {
  const here = save.cabinDecor.filter((d) => footprint(d.id, d.x, d.y).some((t) => t.x === x && t.y === y))
  return here.find((d) => CABIN_ITEMS[d.id].layer !== 'rug') ?? here[0]
}

/** `moving` is the current anchor of the item being relocated. Layers only collide with themselves. */
export function canFurnish(save: SaveData, id: CabinItemId, x: number, y: number, moving?: Point): boolean {
  const { layer } = CABIN_ITEMS[id]
  const tiles = footprint(id, x, y)
  const fits = tiles.every((t) => {
    const key = roomKey(t.x, t.y)
    return layer === 'wall' ? key === 'w' || key === 'o' : key === 'f' || key === 'b' || key === 'k'
  })
  if (!fits) return false
  return save.cabinDecor.every((other) => {
    if (CABIN_ITEMS[other.id].layer !== layer) return true
    if (other.id === id && other.x === moving?.x && other.y === moving?.y) return true
    return !footprint(other.id, other.x, other.y).some((a) => tiles.some((b) => a.x === b.x && a.y === b.y))
  })
}

/** Open dry land with nothing on it. `moving` is the item being relocated, if any. */
export function canPlace(save: SaveData, x: number, y: number, moving?: Point): boolean {
  const tile = tileAt(x, y)
  if (!tile || tile.node || tile.prop || tile.terrain.startsWith('water')) return false
  if (!isUnlocked(new Set(save.plots), x, y)) return false
  if (siteTiles.some((t) => t.x === x && t.y === y) || poiAt(x, y) || onCabin(save, x, y)) return false
  const other = itemAt(save, x, y)
  return !other || (other.x === moving?.x && other.y === moving?.y)
}

export const cozyScore = (save: SaveData): number =>
  placedItems(save).reduce((sum, item) => sum + ITEMS[item.id].cozy, 0) +
  save.cabinDecor.reduce((sum, item) => sum + CABIN_ITEMS[item.id].cozy, 0)

const listFor = (id: ItemId) =>
  ITEMS[id].group === 'station' ? 'placedStructures' : 'placedDecor'

export const helperRate = (level: number, id: HelperId): number =>
  level ? HELPERS[id].rates[level - 1] : 0

/** Uncollected loot of one helper, capped at the chest capacity. */
export function accrued(save: SaveData, id: HelperId, now: number): number {
  const { level, banked, since } = save.helpers[id]
  if (!level) return 0
  const rate = helperRate(level, id)
  const hours = Math.max(0, now - since) / 3_600_000
  return Math.min(rate * CHEST_HOURS[save.lighthouse], banked + rate * hours)
}

// the epsilon keeps 29.999999999 from rounding down to 29
const whole = (amount: number) => Math.floor(amount + 1e-6)

export function chestLoot(save: SaveData, now: number): Cost {
  const loot: Cost = {}
  for (const id of HELPER_IDS) {
    const amount = whole(accrued(save, id, now))
    if (amount > 0) loot[HELPERS[id].resource] = (loot[HELPERS[id].resource] ?? 0) + amount
  }
  return loot
}

/** Banks what was earned at the old rate and cap, so a change never applies to past hours. */
function settle(save: SaveData, now: number): SaveData {
  const helpers = { ...save.helpers }
  for (const id of HELPER_IDS) {
    if (!helpers[id].level) continue
    helpers[id] = { ...helpers[id], banked: accrued(save, id, now), since: now }
  }
  return { ...save, helpers }
}

function spend(save: SaveData, cost: Cost): SaveData | null {
  if (!canAfford(save.inventory, cost)) return null
  return { ...save, inventory: addResources(save.inventory, cost, -1) }
}

// Source stays ASCII; these classes cover pictographs, flags, skin tones, keycaps and joiners
const EMOJI =
  /[\p{Extended_Pictographic}\p{Regional_Indicator}\p{Emoji_Modifier}\u{200D}\u{20E3}\u{FE0F}\u{E0020}-\u{E007F}]/gu

export const cleanSign = (text: string): string => text.replace(EMOJI, '').slice(0, SIGN_MAX)

export const isStructure = (poi: Poi): poi is Poi & { kind: StructureKind } => poi.kind in STRUCTURES

/** A batch takes this long before Together Mode: every repaired windmill adds 25% speed. */
export function craftSeconds(recipe: RecipeId, repaired: readonly string[]): number {
  const mills = repaired.filter((id) => poiById(id)?.kind === 'windmill').length
  return RECIPES[recipe].seconds / (1 + WINDMILL_BONUS * mills)
}

/** The plots a watchtower clears. */
export function towerPlots(poi: Point): string[] {
  const px = Math.floor(poi.x / PLOT)
  const py = Math.floor(poi.y / PLOT)
  const plots: string[] = []
  for (let dy = -WATCHTOWER_RADIUS; dy <= WATCHTOWER_RADIUS; dy++) {
    for (let dx = -WATCHTOWER_RADIUS; dx <= WATCHTOWER_RADIUS; dx++) {
      const id = `${px + dx},${py + dy}`
      if (isPlot(id)) plots.push(id)
    }
  }
  return plots
}

/** Returns the new save, or null when the action is not allowed. */
export function applyAction(save: SaveData, action: Action, now: number): SaveData | null {
  switch (action.type) {
    case 'gather':
      return { ...save, inventory: addResources(save.inventory, action.batch) }
    case 'avatar':
      return { ...save, avatar: action.avatar }
    case 'sign':
      return { ...save, sign: cleanSign(action.text) }
    case 'unlockPlot': {
      if (!canUnlockPlot(new Set(save.plots), action.plot)) return null
      const paid = spend(save, plotCost(action.plot))
      return paid && { ...paid, plots: [...paid.plots, action.plot] }
    }
    case 'hire':
    case 'upgradeHelper': {
      const { level } = save.helpers[action.id]
      const hiring = action.type === 'hire'
      if (hiring ? level !== 0 : level === 0 || level >= MAX_HELPER_LEVEL) return null
      const def = HELPERS[action.id]
      const paid = spend(settle(save, now), hiring ? def.hire : def.upgrade(level))
      if (!paid) return null
      const helper = { ...paid.helpers[action.id], level: level + 1, since: now }
      return { ...paid, helpers: { ...paid.helpers, [action.id]: helper } }
    }
    case 'collect': {
      const loot = chestLoot(save, now)
      if (Object.keys(loot).length === 0) return null
      const helpers = { ...save.helpers }
      for (const id of HELPER_IDS) {
        if (!helpers[id].level) continue
        const total = accrued(save, id, now)
        helpers[id] = { ...helpers[id], banked: Math.max(0, total - whole(total)), since: now }
      }
      return { ...save, helpers, inventory: addResources(save.inventory, loot) }
    }
    case 'startCraft': {
      const recipe = RECIPES[action.recipe]
      const slot = save.jobs[action.recipe].indexOf(null)
      if (slot < 0) return null
      const paid = spend(save, recipe.input)
      if (!paid) return null
      const queue = [...paid.jobs[action.recipe]]
      queue[slot] = now + craftSeconds(action.recipe, save.repairedPois) * 1000
      return { ...paid, jobs: { ...paid.jobs, [action.recipe]: queue } }
    }
    case 'claimCraft': {
      const endsAt = save.jobs[action.recipe][action.slot]
      if (endsAt == null || now < endsAt) return null
      const queue = [...save.jobs[action.recipe]]
      queue[action.slot] = null
      return {
        ...save,
        jobs: { ...save.jobs, [action.recipe]: queue },
        inventory: addResources(save.inventory, RECIPES[action.recipe].output),
      }
    }
    case 'place': {
      const item = ITEMS[action.item]
      if (item.unique || !canPlace(save, action.x, action.y)) return null
      if (needsBlueprint(action.item) && !save.unlockedBlueprints.includes(action.item)) return null
      const paid = spend(save, item.cost)
      if (!paid) return null
      const key = listFor(action.item)
      return { ...paid, [key]: [...paid[key], { id: action.item, x: action.x, y: action.y }] }
    }
    case 'move': {
      const item = itemAt(save, action.from.x, action.from.y)
      if (!item || !canPlace(save, action.x, action.y, action.from)) return null
      const key = listFor(item.id)
      const moved = save[key].map((p) => (p === item ? { ...p, x: action.x, y: action.y } : p))
      return { ...save, [key]: moved }
    }
    case 'pickUp': {
      const item = itemAt(save, action.x, action.y)
      if (!item || ITEMS[item.id].unique) return null
      const key = listFor(item.id)
      return {
        ...save,
        [key]: save[key].filter((p) => p !== item),
        inventory: addResources(save.inventory, ITEMS[item.id].cost),
      }
    }
    case 'upgradeTool': {
      const level = save.tools[action.tool]
      if (level >= TOOL_STATS.length) return null
      const paid = spend(save, TOOLS[action.tool].costs[level - 1])
      return paid && { ...paid, tools: { ...paid.tools, [action.tool]: level + 1 } }
    }
    case 'buildLighthouse': {
      const open = new Set(save.plots)
      const stage = LIGHTHOUSE_STAGES[save.lighthouse]
      if (!stage || !siteTiles.every((t) => isUnlocked(open, t.x, t.y))) return null
      const paid = spend(settle(save, now), stage.cost)
      return paid && { ...paid, lighthouse: save.lighthouse + 1 }
    }
    case 'lootPoi': {
      const poi = poiById(action.id)
      const cache = poi && CACHE_LOOT[poi.id]
      if (!cache || save.lootedPois.includes(poi.id)) return null
      if (!isUnlocked(new Set(save.plots), poi.x, poi.y)) return null
      return {
        ...save,
        inventory: addResources(save.inventory, cache.loot),
        lootedPois: [...save.lootedPois, poi.id],
        unlockedBlueprints: cache.blueprint
          ? [...new Set([...save.unlockedBlueprints, cache.blueprint])]
          : save.unlockedBlueprints,
      }
    }
    case 'repairPoi': {
      const poi = poiById(action.id)
      if (!poi || !isStructure(poi) || save.repairedPois.includes(poi.id)) return null
      if (!isUnlocked(new Set(save.plots), poi.x, poi.y)) return null
      const paid = spend(save, STRUCTURES[poi.kind].cost)
      if (!paid) return null
      const plots =
        poi.kind === 'watchtower'
          ? [...new Set([...paid.plots, ...towerPlots(poi).filter((id) => !STARTER_PLOTS.includes(id))])]
          : paid.plots
      return { ...paid, plots, repairedPois: [...paid.repairedPois, poi.id] }
    }
    case 'cabin': {
      if (!canPlaceCabin(save, action.x, action.y)) return null
      const paid = save.cabin ? save : spend(save, CABIN_COST)
      return paid && { ...paid, cabin: { x: action.x, y: action.y } }
    }
    case 'placeIndoor': {
      if (!save.cabin || !canFurnish(save, action.item, action.x, action.y)) return null
      const paid = spend(save, CABIN_ITEMS[action.item].cost)
      const added = { id: action.item, x: action.x, y: action.y }
      return paid && { ...paid, cabinDecor: [...paid.cabinDecor, added] }
    }
    case 'moveIndoor': {
      const { item, from, x, y } = action
      const found = save.cabinDecor.find((d) => d.id === item && d.x === from.x && d.y === from.y)
      if (!found || !canFurnish(save, item, x, y, from)) return null
      return { ...save, cabinDecor: save.cabinDecor.map((d) => (d === found ? { ...d, x, y } : d)) }
    }
    case 'pickUpIndoor': {
      const found = save.cabinDecor.find((d) => d.id === action.item && d.x === action.x && d.y === action.y)
      if (!found) return null
      return {
        ...save,
        cabinDecor: save.cabinDecor.filter((d) => d !== found),
        inventory: addResources(save.inventory, CABIN_ITEMS[found.id].cost),
      }
    }
    case 'profile':
    case 'geodeStart':
    case 'geodeTap':
      return null
  }
}

const number = (value: unknown, min: number, max: number, fallback: number): number =>
  typeof value === 'number' && Number.isFinite(value)
    ? Math.min(max, Math.max(min, value))
    : fallback

const pick = <T extends string>(value: unknown, allowed: string[], fallback: T): T =>
  allowed.includes(value as string) ? (value as T) : fallback

/** Re-places saved items one by one, so bad or stacked entries drop out. */
function placeAll(base: SaveData, data: any): SaveData {
  const wanted: any[] = [data.placedStructures, data.placedDecor].flatMap((list) =>
    Array.isArray(list) ? list : [],
  )
  const save: SaveData = { ...base, placedStructures: [], placedDecor: [] }
  const add = (id: ItemId, x: number, y: number): boolean => {
    if (ITEMS[id].unique && save.placedStructures.some((p) => p.id === id)) return false
    if (!canPlace(save, x, y)) return false
    save[listFor(id)].push({ id, x, y })
    return true
  }
  for (const entry of wanted) {
    if (!ITEM_IDS.includes(entry?.id) || add(entry.id, entry.x, entry.y)) continue
    // decor placed before a POI took its tile is refunded, not lost
    const id = entry.id as ItemId
    if (!ITEMS[id].unique && (poiAt(entry.x, entry.y) || onCabin(save, entry.x, entry.y))) {
      save.inventory = addResources(save.inventory, ITEMS[id].cost)
    }
  }
  // every island keeps exactly one of each station, falling back to the nearest free tile
  for (const id of Object.keys(STATION_SPOTS) as StationId[]) {
    if (save.placedStructures.some((p) => p.id === id)) continue
    const spot = STATION_SPOTS[id]
    const byDistance = [...tiles].sort(
      (a, b) =>
        Math.abs(a.x - spot.x) + Math.abs(a.y - spot.y) -
        (Math.abs(b.x - spot.x) + Math.abs(b.y - spot.y)),
    )
    byDistance.some((t) => add(id, t.x, t.y))
  }
  return save
}

/**
 * Version 1 saves come from the 16x16 island, which now sits at the heart of the world:
 * every tile moved 24 across and down, which is 6 plots.
 */
function upgrade(data: any): any {
  if (data.version >= 2) return data
  const tile = (p: any) => ({ ...p, x: p?.x + 24, y: p?.y + 24 })
  return {
    ...data,
    plots: Array.isArray(data.plots)
      ? data.plots
          .filter((id: unknown) => typeof id === 'string' && /^[0-3],[0-3]$/.test(id))
          .map((id: string) => id.split(',').map((n) => Number(n) + 6).join())
      : data.plots,
    placedStructures: Array.isArray(data.placedStructures)
      ? data.placedStructures.map(tile)
      : data.placedStructures,
    placedDecor: Array.isArray(data.placedDecor) ? data.placedDecor.map(tile) : data.placedDecor,
  }
}

/** Loads any earlier or tampered save: each missing or bad field falls back to its default. */
export function parseSave(raw: string | null, now: number): SaveData {
  const base = defaultSave()
  let data: any = {}
  try {
    data = upgrade(JSON.parse(raw ?? '{}') ?? {})
  } catch {
    console.warn('Isla: save data was unreadable, starting fresh')
  }

  for (const { key } of RESOURCES) {
    base.inventory[key] = Math.floor(number(data.inventory?.[key], 0, Number.MAX_SAFE_INTEGER, 0))
  }
  base.avatar = {
    body: pick(data.avatar?.body, Object.keys(avatarBodies), 'male'),
    tint: pick(data.avatar?.tint, Object.keys(avatarTints), 'coral'),
    hat: pick(data.avatar?.hat, ['none', ...Object.keys(hats)], 'none'),
  }
  for (const id of HELPER_IDS) {
    const saved = data.helpers?.[id]
    base.helpers[id] = {
      level: Math.floor(number(saved?.level, 0, MAX_HELPER_LEVEL, 0)),
      banked: number(saved?.banked, 0, 1e6, 0),
      since: number(saved?.since, 0, now, now),
    }
  }
  for (const id of RECIPE_IDS) {
    // Step 3 kept one shared list of { recipe, endsAt }
    const saved: unknown[] = Array.isArray(data.jobs)
      ? data.jobs.filter((job: any) => job?.recipe === id).map((job: any) => job.endsAt)
      : (data.jobs?.[id] ?? [])
    base.jobs[id] = base.jobs[id].map((_, i) =>
      typeof saved[i] === 'number' ? number(saved[i], 0, now + 3_600_000, now) : null,
    )
  }
  for (const tool of Object.keys(TOOLS) as ToolId[]) {
    base.tools[tool] = Math.floor(number(data.tools?.[tool], 1, TOOL_STATS.length, 1))
  }
  base.lighthouse = Math.floor(number(data.lighthouse, 0, LIGHTHOUSE_STAGES.length, 0))
  base.sign = typeof data.sign === 'string' ? cleanSign(data.sign) : ''

  const known = (value: unknown, allowed: string[]): string[] =>
    Array.isArray(value) ? allowed.filter((id) => value.includes(id)) : []
  base.lootedPois = known(data.lootedPois, Object.keys(CACHE_LOOT))
  base.repairedPois = known(data.repairedPois, POIS.filter(isStructure).map((poi) => poi.id))
  base.unlockedBlueprints = known(data.unlockedBlueprints, ITEM_IDS.filter(needsBlueprint))

  // Step 3 stored single tiles in `unlocked`; those are ignored, "2,3" there is not plot 2,3
  if (Array.isArray(data.plots)) {
    base.plots = [...new Set<string>(data.plots)].filter(isPlot)
  }
  if (base.lighthouse && !base.plots.includes(LIGHTHOUSE_PLOT)) base.plots.push(LIGHTHOUSE_PLOT)
  // the cabin goes first: it is the big investment, so anything under it gives way
  const { x, y } = data.cabin ?? {}
  const open = { ...base, placedStructures: [] }
  if (Number.isInteger(x) && Number.isInteger(y) && canPlaceCabin(open, x, y)) base.cabin = { x, y }

  const save = placeAll(base, data)
  for (const entry of save.cabin && Array.isArray(data.cabinDecor) ? data.cabinDecor : []) {
    if (CABIN_ITEM_IDS.includes(entry?.id) && canFurnish(save, entry.id, entry.x, entry.y)) {
      save.cabinDecor = [...save.cabinDecor, { id: entry.id, x: entry.x, y: entry.y }]
    }
  }
  return save
}
