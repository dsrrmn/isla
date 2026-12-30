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
  CLEARED_NODES,
  CRAFT_SLOTS,
  CROPS,
  FISH_NODES,
  SEED_DROP,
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
  type CropKind,
  type FixtureId,
  type HelperId,
  type Inventory,
  type ItemId,
  type RecipeId,
  type ToolId,
} from '../config/economy.ts'
import { ANIMAL_KINDS, FARM_CROP_IDS, FARM_CROPS, isGrassTile } from '../config/farming.ts'
import {
  applyFarming,
  farmlandAt,
  settleCrops,
  type Animal,
  type Farmland,
  type FarmingAction,
  type FieldCrop,
} from './farm.ts'
import {
  NODE_BONUS_DROP,
  BUFF_IDS,
  PRODUCTION_RECIPE_IDS,
  type BuffId,
  type ProductionRecipeId,
} from '../config/production.ts'
import {
  applyProduction,
  buildingMeta,
  canPlaceBuilding,
  cleanAnimalName,
  emptyBuffs,
  emptyProductionJobs,
  emptyProductionStorage,
  isPlaceableBuilding,
  onProductionBuilding,
  type ProductionAction,
  type ProductionBuilding,
  type ProductionStorage,
} from './production.ts'
import { applyFishing, type FishingAction } from './fishing.ts'
import { applyStationOrUproot, type StationInstanceAction, type StationJobSlot } from './stations.ts'
import { applyExpandedAction, type ExpandedAction } from './expandedRecipes.ts'
import { runSproutFrogCycle, type CropSignAction } from './cropSigns.ts'
import {
  applyLivestockAction,
  clampCap,
  DEFAULT_LIVESTOCK_CAPS,
  type LivestockAction,
  type LivestockCaps,
} from './livestock.ts'
import { lookupDish } from './cooking.ts'
import { EXTRA_HELPERS } from '../config/extraHelpers.ts'
import {
  applyExtraHelpersAndCooking,
  defaultHelperPerks,
  foodBuffBonus,
  type ActiveFoodBuff,
  type ExtraHelperAndCookingAction,
  type HelperPerks,
  type PantrySlot,
  type SharedPlate,
  type TableDish,
} from './cooking.ts'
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
  type NodeKind,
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

/** 0 faces south (the default, left out), 1 west, 2 north, 3 east */
export type Rotation = 0 | 1 | 2 | 3

export interface Placed extends Point {
  id: ItemId
  rot?: Rotation
}

export interface Furnished extends Point {
  id: CabinItemId
  rot?: Rotation
}

export interface Planted extends Point {
  kind: CropKind
  /** when it went into the ground */
  at: number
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
  tools: Record<ToolId, number> & { fishing_rod?: number }
  /** finite stock remaining per fish spot tile key (absent = full) */
  poolStock?: Record<string, number>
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
  /** tiles whose tree or boulder is gone, or whose fish spot is empty */
  depleted: string[]
  /** saplings and bamboo shoots */
  planted: Planted[]
  farmlandTiles: Farmland[]
  plantedCrops: FieldCrop[]
  /** only the animals something has happened to; see animalsOf */
  animals: Record<string, Animal>
  /** Step F: multi-tile production buildings, queues, storage, and active meal buffs */
  productionBuildings: ProductionBuilding[]
  productionJobs: Record<ProductionRecipeId, (number | null)[]>
  productionStorage: ProductionStorage
  buffs: Record<BuffId, number>
  /** Step H: per-station upgrades (Lv.1..5) and independent per-instance queues */
  stationLevels?: Record<string, number>
  stationJobs?: Record<string, (StationJobSlot | null)[]>
  /** Step I: extra helpers, perk toggles, cooking mastery, shared pantry & table dishes */
  extraHelpers?: { capybara: number; fisher_cat: number; tinker_raccoon?: number; sprout_frog?: number; butcher_bear?: number }
  livestockCaps?: LivestockCaps
  coffeeReady?: boolean
  coffeeReadyDrink?: string | null
  /** Step N: assigned crop key per crop_sign tileKey */
  cropSigns?: Record<string, keyof typeof FARM_CROPS>
  /** Accrual tracking for Ranch Capybara & Fisher Cat Harvest Chest drops */
  extraHelperSince?: { capybara?: number; fisher_cat?: number }
  extraHelperBanked?: { capybara?: number; fisher_cat?: number }
  /** Step K: pinned auto-queue recipe per station uid */
  autoRecipes?: Record<string, string>
  helperPerks?: HelperPerks
  cookingMastery?: Record<string, number>
  pantry?: Record<string, PantrySlot>
  sharedPlate?: SharedPlate | null
  foodBuffs?: ActiveFoodBuff[]
  tableDishes?: Record<string, TableDish>
  lastSharedMealDay?: number
}

export type Action =
  | FarmingAction
  | ProductionAction
  | FishingAction
  | StationInstanceAction
  | ExtraHelperAndCookingAction
  | ExpandedAction
  | CropSignAction
  | LivestockAction
  | { type: 'gather'; batch: Cost }
  /** a finite node was emptied */
  | { type: 'breakNode' | 'removeNode'; x: number; y: number }
  | { type: 'restock'; x: number; y: number; fry?: 'fishFry' | 'lagoonFry' | 'goldenFry' }
  | { type: 'plant'; kind: CropKind; x: number; y: number }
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
  | { type: 'placeIndoor'; item: CabinItemId; x: number; y: number; rot?: Rotation }
  | { type: 'moveIndoor'; item: CabinItemId; from: Point; x: number; y: number; rot?: Rotation }
  | { type: 'pickUpIndoor'; item: CabinItemId; x: number; y: number }
  | { type: 'sign'; text: string }
  | { type: 'place'; item: ItemId; x: number; y: number; rot?: Rotation }
  /** the same tile with a new rot turns it on the spot */
  | { type: 'move'; from: Point; x: number; y: number; rot?: Rotation }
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
  tools: { axe: 1, pickaxe: 1, fishing_rod: 0 },
  poolStock: {},
  lighthouse: 0,
  lootedPois: [],
  repairedPois: [],
  unlockedBlueprints: [],
  cabin: null,
  cabinDecor: [],
  sign: '',
  depleted: [],
  planted: [],
  farmlandTiles: [],
  plantedCrops: [],
  animals: {},
  productionBuildings: [],
  productionJobs: emptyProductionJobs(),
  productionStorage: emptyProductionStorage(),
  buffs: emptyBuffs(),
  stationLevels: {},
  stationJobs: {},
  extraHelpers: { capybara: 0, fisher_cat: 0, tinker_raccoon: 0, sprout_frog: 0, butcher_bear: 0 },
  livestockCaps: { ...DEFAULT_LIVESTOCK_CAPS },
  coffeeReady: false,
  coffeeReadyDrink: null,
  cropSigns: {},
  extraHelperSince: {},
  extraHelperBanked: {},
  autoRecipes: {},
  helperPerks: defaultHelperPerks(),
  cookingMastery: {},
  pantry: {},
  sharedPlate: null,
  foodBuffs: [],
  tableDishes: {},
  lastSharedMealDay: 0,
  placedStructures: (Object.keys(STATION_SPOTS) as FixtureId[]).map((id) => ({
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

/** Tiles an indoor item covers across and down; a quarter turn swaps them. */
export function cabinSize(id: CabinItemId, rot: Rotation = 0): { w: number; h: number } {
  const { w, h } = CABIN_ITEMS[id]
  return rot % 2 ? { w: h, h: w } : { w, h }
}

export const nextRotation = (rot: Rotation = 0): Rotation => ((rot + 1) % 4) as Rotation

/** Stores rot only when turned, so untouched saves keep their shape. */
const turned = <T extends Point & { rot?: Rotation }>(entry: T, rot: Rotation = 0): T => {
  const { rot: _, ...rest } = entry
  return (rot ? { ...rest, rot } : rest) as T
}

export const footprint = (id: CabinItemId, x: number, y: number, rot: Rotation = 0): Point[] => {
  const { w, h } = cabinSize(id, rot)
  return Array.from({ length: w * h }, (_, i) => ({ x: x + (i % w), y: y + Math.floor(i / w) }))
}

/** The item on a room tile: furniture first, then what hangs on the wall, then the rug. */
export function cabinItemAt(save: SaveData, x: number, y: number): Furnished | undefined {
  const here = save.cabinDecor.filter((d) => footprint(d.id, d.x, d.y, d.rot).some((t) => t.x === x && t.y === y))
  return here.find((d) => CABIN_ITEMS[d.id].layer !== 'rug') ?? here[0]
}

/** `moving` is the current anchor of the item being relocated. Layers only collide with themselves. */
export function canFurnish(
  save: SaveData,
  id: CabinItemId,
  x: number,
  y: number,
  moving?: Point,
  rot: Rotation = 0,
): boolean {
  const { layer } = CABIN_ITEMS[id]
  // rugs have no front, and wall items always face into the room
  if (rot && layer !== 'floor') return false
  const tiles = footprint(id, x, y, rot)
  const fits = tiles.every((t) => {
    const key = roomKey(t.x, t.y)
    return layer === 'wall' ? key === 'w' || key === 'o' : key === 'f' || key === 'b' || key === 'k'
  })
  if (!fits) return false
  return save.cabinDecor.every((other) => {
    if (CABIN_ITEMS[other.id].layer !== layer) return true
    if (other.id === id && other.x === moving?.x && other.y === moving?.y) return true
    return !footprint(other.id, other.x, other.y, other.rot).some((a) => tiles.some((b) => a.x === b.x && a.y === b.y))
  })
}

export const plantedAt = (save: SaveData, x: number, y: number): Planted | undefined =>
  save.planted.find((p) => p.x === x && p.y === y)

/** The tree, rock or fish spot standing on a tile. A fished-out spot is still there. */
export function nodeOn(save: SaveData, x: number, y: number): NodeKind | undefined {
  const planted = plantedAt(save, x, y)
  if (planted) return planted.kind
  const kind = tileAt(x, y)?.node
  if (kind && !FISH_NODES.includes(kind) && save.depleted.includes(tileKey(x, y))) return undefined
  return kind
}

/** A repaired pier adds a fish spot on open water. */
const pierSpot = (save: SaveData, x: number, y: number): boolean =>
  POIS.some((p) => p.spot?.x === x && p.spot.y === y && save.repairedPois.includes(p.id))

export const fishSpot = (save: SaveData, x: number, y: number): boolean =>
  pierSpot(save, x, y) || FISH_NODES.includes(tileAt(x, y)?.node!)

export const canPlant = (save: SaveData, x: number, y: number): boolean =>
  canPlace(save, x, y) && ['grass', 'sand'].includes(tileAt(x, y)!.terrain)

/** Open dry land with nothing on it. `moving` is the item being relocated, if any. */
export function canPlace(save: SaveData, x: number, y: number, moving?: Point): boolean {
  const tile = tileAt(x, y)
  if (!tile || nodeOn(save, x, y) || tile.terrain.startsWith('water')) return false
  if (!isUnlocked(new Set(save.plots), x, y) || farmlandAt(save, x, y)) return false
  if (
    siteTiles.some((t) => t.x === x && t.y === y) ||
    poiAt(x, y) ||
    onCabin(save, x, y) ||
    onProductionBuilding(save, x, y)
  ) {
    return false
  }
  const other = itemAt(save, x, y)
  return !other || (other.x === moving?.x && other.y === moving?.y)
}

export const cozyScore = (save: SaveData): number =>
  placedItems(save).reduce((sum, item) => sum + ITEMS[item.id].cozy, 0) +
  save.cabinDecor.reduce((sum, item) => sum + CABIN_ITEMS[item.id].cozy, 0) +
  (save.productionBuildings ?? []).reduce((sum, b) => sum + buildingMeta(b.id).cozy, 0)

const listFor = (id: ItemId) =>
  ITEMS[id].group === 'station' ? 'placedStructures' : 'placedDecor'

export const helperRate = (level: number, id: HelperId): number =>
  level ? HELPERS[id].rates[level - 1] : 0

/** Uncollected loot of one helper, capped at the chest capacity. */
export function accrued(save: SaveData, id: HelperId, now: number): number {
  const { level, banked, since } = save.helpers[id]
  if (!level) return 0
  const rate = helperRate(level, id) * (1 + foodBuffBonus(save, 'helperSpeed', now))
  const hours = Math.max(0, now - since) / 3_600_000
  return Math.min(rate * CHEST_HOURS[save.lighthouse], banked + rate * hours)
}

// the epsilon keeps 29.999999999 from rounding down to 29
const whole = (amount: number) => Math.floor(amount + 1e-6)

export const CAPYBARA_DROPS = ['milk', 'egg', 'truffle', 'compost'] as const

/** Uncollected loot of Ranch Capybara or Fisher Cat, capped at Harvest Chest capacity. */
export function extraAccrued(save: SaveData, id: 'capybara' | 'fisher_cat', now: number): number {
  const level = save.extraHelpers?.[id] ?? 0
  if (!level) return 0
  const perkOn = id === 'capybara' ? save.helperPerks?.capybaraTend !== false : save.helperPerks?.fisherCast !== false
  const banked = save.extraHelperBanked?.[id] ?? 0
  if (!perkOn) return banked
  const since = save.extraHelperSince?.[id] ?? now
  const rate = EXTRA_HELPERS[id].rates[Math.min(level, 5) - 1] * (1 + foodBuffBonus(save, 'helperSpeed', now))
  const hours = Math.max(0, now - since) / 3_600_000
  return Math.min(rate * CHEST_HOURS[save.lighthouse], banked + rate * hours)
}

export function chestLoot(save: SaveData, now: number): Cost {
  const loot: Cost = {}
  for (const id of HELPER_IDS) {
    const amount = whole(accrued(save, id, now))
    if (amount > 0) loot[HELPERS[id].resource] = (loot[HELPERS[id].resource] ?? 0) + amount
  }
  const fishTotal = whole(extraAccrued(save, 'fisher_cat', now))
  if (fishTotal > 0) loot.fish = (loot.fish ?? 0) + fishTotal

  const capyTotal = whole(extraAccrued(save, 'capybara', now))
  if (capyTotal > 0) {
    const each = Math.floor(capyTotal / CAPYBARA_DROPS.length)
    const rem = capyTotal % CAPYBARA_DROPS.length
    CAPYBARA_DROPS.forEach((key, idx) => {
      const n = each + (idx < rem ? 1 : 0)
      if (n > 0) loot[key] = (loot[key] ?? 0) + n
    })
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
    case 'farm':
    case 'farmCraft':
    case 'feed':
    case 'collectAnimal':
    case 'herd':
      return applyFarming(save, action, now)
    case 'placeBuilding':
    case 'moveBuilding':
    case 'pickUpBuilding':
    case 'startProduction':
    case 'claimProduction':
    case 'meal':
    case 'depositFeed':
    case 'feedNearby':
    case 'collectShelter':
    case 'renameAnimal':
      return applyProduction(save, action, now)
    case 'upgradeRod':
    case 'craftBait':
    case 'sellFish':
    case 'fishingCatch':
      return applyFishing(save, action, now)
    case 'uproot':
    case 'upgradeStationInstance':
    case 'startStationJob':
    case 'claimStationJob':
    case 'setAutoRecipe':
    case 'runTinkerCycle':
      return applyStationOrUproot(save, action, now)
    case 'sellGood':
    case 'applyItemToTile':
      return applyExpandedAction(save, action, now)
    case 'setCropSign': {
      if (!save.placedDecor.some((d) => d.id === 'crop_sign' && tileKey(d.x, d.y) === action.key)) {
        return null
      }
      const next = { ...(save.cropSigns ?? {}) }
      if (action.crop === null) delete next[action.key]
      else next[action.key] = action.crop
      return { ...save, cropSigns: next }
    }
    case 'runSproutFrogCycle':
      return runSproutFrogCycle(save, now)
    case 'setLivestockCaps':
    case 'runButcherCycle':
    case 'eatDishChilled':
    case 'brewCoffee':
    case 'claimCoffee':
      return applyLivestockAction(save, action, now, lookupDish)
    case 'hireOrUpgradeExtra':
    case 'setHelperPerk':
    case 'cookDish':
    case 'eatDish':
    case 'sellDish':
    case 'shareDish':
    case 'eatSharedPlate':
    case 'serveTableDish':
    case 'eatTableDish':
      return applyExtraHelpersAndCooking(save, action, now)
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
      const extraHelperSince = { ...(save.extraHelperSince ?? {}) }
      const extraHelperBanked = { ...(save.extraHelperBanked ?? {}) }
      for (const id of ['capybara', 'fisher_cat'] as const) {
        if (!(save.extraHelpers?.[id] ?? 0)) continue
        const total = extraAccrued(save, id, now)
        extraHelperBanked[id] = Math.max(0, total - whole(total))
        extraHelperSince[id] = now
      }
      return { ...save, helpers, extraHelperSince, extraHelperBanked, inventory: addResources(save.inventory, loot) }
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
    case 'breakNode': {
      const { x, y } = action
      if (!isUnlocked(new Set(save.plots), x, y)) return null
      const key = tileKey(x, y)
      const planted = plantedAt(save, x, y)
      const kind = planted?.kind ?? (pierSpot(save, x, y) ? 'tide_pool' : tileAt(x, y)!.node)
      if (planted ? now < planted.at + CROPS[planted.kind].seconds * 1000 : save.depleted.includes(key)) return null
      if (!kind || !(CLEARED_NODES.includes(kind) || FISH_NODES.includes(kind))) return null
      const seed = SEED_DROP[kind]
      // one or two seeds; pure, so the same harvest always gives the same count
      const drop: Cost = seed
        ? { [seed]: 1 + ((x + y + Math.floor(now / 1000)) & 1) }
        : FISH_NODES.includes(kind) ? { fishFry: 1 } : {}
      const bonus = NODE_BONUS_DROP[kind]
      const totalDrop = bonus ? { ...drop, ...bonus } : drop
      return {
        ...save,
        inventory: addResources(save.inventory, totalDrop),
        planted: planted ? save.planted.filter((p) => p !== planted) : save.planted,
        depleted: planted ? save.depleted : [...save.depleted, key],
      }
    }
    case 'removeNode': {
      const { x, y } = action
      if (!isUnlocked(new Set(save.plots), x, y)) return null
      const kind = tileAt(x, y)?.node
      if (!kind || FISH_NODES.includes(kind) || kind === 'shore') return null
      const key = tileKey(x, y)
      if (save.depleted.includes(key)) return null
      return {
        ...save,
        depleted: [...save.depleted, key],
        planted: save.planted.filter((p) => tileKey(p.x, p.y) !== key),
      }
    }
    case 'restock': {
      const key = tileKey(action.x, action.y)
      if (!save.depleted.includes(key) || !fishSpot(save, action.x, action.y)) return null
      const fry = action.fry ?? 'fishFry'
      const paid = spend(save, { [fry]: 1 })
      if (!paid) return null
      const poolStock = { ...(paid.poolStock ?? {}) }
      if (fry === 'lagoonFry') poolStock[key] = 8
      else if (fry === 'goldenFry') poolStock[key] = 10
      else delete poolStock[key]
      const inventory = fry === 'goldenFry' ? addResources(paid.inventory, { fishGoldenKoi: 1 }) : paid.inventory
      return { ...paid, inventory, depleted: paid.depleted.filter((k) => k !== key), poolStock }
    }
    case 'plant': {
      const { kind, x, y } = action
      if (!canPlant(save, x, y)) return null
      const paid = spend(save, { [CROPS[kind].item]: 1 })
      return paid && { ...paid, planted: [...paid.planted, { x, y, kind, at: now }] }
    }
    case 'place': {
      const item = ITEMS[action.item]
      if (item.unique || !canPlace(save, action.x, action.y)) return null
      if (needsBlueprint(action.item) && !save.unlockedBlueprints.includes(action.item)) return null
      // a new well changes how fast crops grow, so their growth so far is banked first
      const paid = spend(action.item === 'stone_well' ? settleCrops(save, now) : save, item.cost)
      if (!paid) return null
      const key = listFor(action.item)
      return { ...paid, [key]: [...paid[key], turned({ id: action.item, x: action.x, y: action.y }, action.rot)] }
    }
    case 'move': {
      const item = itemAt(save, action.from.x, action.from.y)
      if (!item || !canPlace(save, action.x, action.y, action.from)) return null
      const key = listFor(item.id)
      const moved = save[key].map((p) =>
        p === item ? turned({ ...p, x: action.x, y: action.y }, action.rot ?? p.rot) : p,
      )
      return { ...(item.id === 'stone_well' ? settleCrops(save, now) : save), [key]: moved }
    }
    case 'pickUp': {
      const item = itemAt(save, action.x, action.y)
      if (!item || ITEMS[item.id].unique) return null
      const key = listFor(item.id)
      return {
        ...(item.id === 'stone_well' ? settleCrops(save, now) : save),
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
      if (!save.cabin || !canFurnish(save, action.item, action.x, action.y, undefined, action.rot)) return null
      const paid = spend(save, CABIN_ITEMS[action.item].cost)
      const added = turned<Furnished>({ id: action.item, x: action.x, y: action.y }, action.rot)
      return paid && { ...paid, cabinDecor: [...paid.cabinDecor, added] }
    }
    case 'moveIndoor': {
      const { item, from, x, y } = action
      const found = save.cabinDecor.find((d) => d.id === item && d.x === from.x && d.y === from.y)
      const rot = action.rot ?? found?.rot ?? 0
      if (!found || !canFurnish(save, item, x, y, from, rot)) return null
      return { ...save, cabinDecor: save.cabinDecor.map((d) => (d === found ? turned({ ...d, x, y }, rot) : d)) }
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

const rotation = (value: unknown): Rotation => ([1, 2, 3].includes(value as number) ? (value as Rotation) : 0)

/** Re-places saved items one by one, so bad or stacked entries drop out. */
function placeAll(base: SaveData, data: any): SaveData {
  const wanted: any[] = [data.placedStructures, data.placedDecor].flatMap((list) =>
    Array.isArray(list) ? list : [],
  )
  const save: SaveData = { ...base, placedStructures: [], placedDecor: [] }
  const add = (id: ItemId, x: number, y: number, rot?: unknown): boolean => {
    if (ITEMS[id].unique && save.placedStructures.some((p) => p.id === id)) return false
    if (!canPlace(save, x, y)) return false
    save[listFor(id)].push(turned({ id, x, y }, rotation(rot)))
    return true
  }
  for (const entry of wanted) {
    if (!ITEM_IDS.includes(entry?.id) || add(entry.id, entry.x, entry.y, entry.rot)) continue
    // decor placed before a POI took its tile is refunded, not lost
    const id = entry.id as ItemId
    if (!ITEMS[id].unique && (poiAt(entry.x, entry.y) || onCabin(save, entry.x, entry.y))) {
      save.inventory = addResources(save.inventory, ITEMS[id].cost)
    }
  }
  // every island keeps exactly one of each station, falling back to the nearest free tile
  for (const id of Object.keys(STATION_SPOTS) as FixtureId[]) {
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
  base.tools.fishing_rod = Math.floor(number(data.tools?.fishing_rod, 0, 4, 0))
  base.poolStock = {}
  if (data.poolStock && typeof data.poolStock === 'object') {
    for (const [k, v] of Object.entries<any>(data.poolStock)) {
      if (/^\d{1,2},\d{1,2}$/.test(k) && typeof v === 'number' && v >= 0 && v <= 20) {
        base.poolStock[k] = Math.floor(v)
      }
    }
  }
  base.lighthouse = Math.floor(number(data.lighthouse, 0, LIGHTHOUSE_STAGES.length, 0))
  base.sign = typeof data.sign === 'string' ? cleanSign(data.sign) : ''

  const known = (value: unknown, allowed: string[]): string[] =>
    Array.isArray(value) ? allowed.filter((id) => value.includes(id)) : []
  base.lootedPois = known(data.lootedPois, Object.keys(CACHE_LOOT))
  base.repairedPois = known(data.repairedPois, POIS.filter(isStructure).map((poi) => poi.id))
  base.unlockedBlueprints = known(data.unlockedBlueprints, ITEM_IDS.filter(needsBlueprint))
  // caches opened before farming owe their seeds
  if (data.version < 3) {
    for (const id of base.lootedPois) {
      const { carrot, potato, pumpkinSeeds, melonSeeds } = CACHE_LOOT[id].loot
      base.inventory = addResources(base.inventory, { carrot, potato, pumpkinSeeds, melonSeeds })
    }
  }

  // Step 3 stored single tiles in `unlocked`; those are ignored, "2,3" there is not plot 2,3
  if (Array.isArray(data.plots)) {
    base.plots = [...new Set<string>(data.plots)].filter(isPlot)
  }
  if (base.lighthouse && !base.plots.includes(LIGHTHOUSE_PLOT)) base.plots.push(LIGHTHOUSE_PLOT)
  // felled and planted land decides what can be placed, so it is read before anything placed
  if (Array.isArray(data.depleted)) {
    base.depleted = [...new Set<string>(data.depleted)].filter((key) => /^\d{1,2},\d{1,2}$/.test(key))
  }
  for (const p of Array.isArray(data.planted) ? data.planted : []) {
    if (!Object.hasOwn(CROPS, p?.kind) || !tileAt(p.x, p.y) || plantedAt(base, p.x, p.y)) continue
    base.planted.push({ x: p.x, y: p.y, kind: p.kind, at: number(p.at, 0, now, now) })
  }
  // tilled soil cannot be built on, so it too is read first
  for (const f of Array.isArray(data.farmlandTiles) ? data.farmlandTiles : []) {
    if (!tileAt(f?.x, f?.y) || isGrassTile(f.x, f.y) && !base.depleted.includes(tileKey(f.x, f.y))) continue
    if (farmlandAt(base, f.x, f.y)) continue
    base.farmlandTiles.push({ x: f.x, y: f.y, wetUntil: number(f.wetUntil, 0, now + 3_600_000, 0) })
  }
  for (const c of Array.isArray(data.plantedCrops) ? data.plantedCrops : []) {
    if (!FARM_CROP_IDS.includes(c?.kind) || !farmlandAt(base, c.x, c.y)) continue
    if (base.plantedCrops.some((other) => other.x === c.x && other.y === c.y)) continue
    const seconds = FARM_CROPS[c.kind as keyof typeof FARM_CROPS].seconds
    base.plantedCrops.push({ x: c.x, y: c.y, kind: c.kind, grown: number(c.grown, 0, seconds, 0), since: number(c.since, 0, now, now) })
  }
  for (const [id, a] of Object.entries<any>(data.animals ?? {})) {
    if (!ANIMAL_KINDS.includes(a?.kind) || !tileAt(a.x, a.y)) continue
    const time = (value: unknown) => number(value, 0, now + 3_600_000, 0)
    const name = typeof a.name === 'string' ? cleanAnimalName(a.name) : ''
    base.animals[id] = {
      kind: a.kind,
      x: a.x,
      y: a.y,
      born: time(a.born),
      love: time(a.love),
      breed: time(a.breed),
      happy: time(a.happy),
      since: time(a.since),
      held: Math.floor(number(a.held, 0, 100, 0)),
      ...(name && { name }),
    }
  }
  for (const b of Array.isArray(data.productionBuildings) ? data.productionBuildings : []) {
    if (!isPlaceableBuilding(b?.id)) continue
    if (!canPlaceBuilding(base, b.id, b.x, b.y)) continue
    const uid = typeof b.uid === 'string' && b.uid ? b.uid : `b:${b.id}:${b.x},${b.y}`
    base.productionBuildings.push(turned({ id: b.id, x: b.x, y: b.y, uid }, rotation(b.rot)))
  }
  for (const id of PRODUCTION_RECIPE_IDS) {
    const saved: unknown[] = Array.isArray(data.productionJobs?.[id]) ? data.productionJobs[id] : []
    base.productionJobs[id] = base.productionJobs[id].map((_, i) =>
      typeof saved[i] === 'number' ? number(saved[i], 0, now + 3_600_000, now) : null,
    )
  }
  const st = data.productionStorage
  if (st && typeof st === 'object') {
    const cleanBucket = (raw: any) => {
      const out: Partial<Record<string, number>> = {}
      if (raw && typeof raw === 'object') {
        for (const { key } of RESOURCES) {
          const n = Math.floor(number(raw[key], 0, 1e6, 0))
          if (n > 0) out[key] = n
        }
      }
      return out
    }
    base.productionStorage = {
      barnTrough: cleanBucket(st.barnTrough),
      coopFeeder: cleanBucket(st.coopFeeder),
      quarryCount: Math.floor(number(st.quarryCount, 0, 1e9, 0)),
    }
  }
  for (const id of BUFF_IDS) {
    base.buffs[id] = number(data.buffs?.[id], 0, now + 86_400_000, 0)
  }
  base.stationLevels = {}
  if (data.stationLevels && typeof data.stationLevels === 'object') {
    for (const [k, v] of Object.entries<any>(data.stationLevels)) {
      if (typeof v === 'number' && v >= 1 && v <= 5) base.stationLevels[k] = Math.floor(v)
    }
  }
  base.stationJobs = {}
  if (data.stationJobs && typeof data.stationJobs === 'object') {
    for (const [k, list] of Object.entries<any>(data.stationJobs)) {
      if (!Array.isArray(list)) continue
      base.stationJobs[k] = list.slice(0, 6).map((j: any) =>
        j && typeof j.recipe === 'string' && typeof j.endsAt === 'number'
          ? { recipe: j.recipe, endsAt: number(j.endsAt, 0, now + 3_600_000, now) }
          : null,
      )
    }
  }
  base.extraHelpers = {
    capybara: Math.floor(number(data.extraHelpers?.capybara, 0, 5, 0)),
    fisher_cat: Math.floor(number(data.extraHelpers?.fisher_cat, 0, 5, 0)),
    tinker_raccoon: Math.floor(number(data.extraHelpers?.tinker_raccoon, 0, 5, 0)),
    sprout_frog: Math.floor(number(data.extraHelpers?.sprout_frog, 0, 5, 0)),
    butcher_bear: Math.floor(number(data.extraHelpers?.butcher_bear, 0, 5, 0)),
  }
  base.livestockCaps = {
    cow: clampCap(number(data.livestockCaps?.cow, 2, 20, DEFAULT_LIVESTOCK_CAPS.cow)),
    chicken: clampCap(number(data.livestockCaps?.chicken, 2, 20, DEFAULT_LIVESTOCK_CAPS.chicken)),
    pig: clampCap(number(data.livestockCaps?.pig, 2, 20, DEFAULT_LIVESTOCK_CAPS.pig)),
  }
  base.coffeeReady = Boolean(data.coffeeReady)
  base.coffeeReadyDrink = typeof data.coffeeReadyDrink === 'string' ? data.coffeeReadyDrink : null
  base.cropSigns = data.cropSigns && typeof data.cropSigns === 'object' ? { ...data.cropSigns } : {}
  base.extraHelperSince = {
    capybara: typeof data.extraHelperSince?.capybara === 'number' ? data.extraHelperSince.capybara : now,
    fisher_cat: typeof data.extraHelperSince?.fisher_cat === 'number' ? data.extraHelperSince.fisher_cat : now,
  }
  base.extraHelperBanked = {
    capybara: Math.max(0, number(data.extraHelperBanked?.capybara, 0, 1e6, 0)),
    fisher_cat: Math.max(0, number(data.extraHelperBanked?.fisher_cat, 0, 1e6, 0)),
  }
  base.autoRecipes = data.autoRecipes && typeof data.autoRecipes === 'object' ? { ...data.autoRecipes } : {}
  base.helperPerks = { ...defaultHelperPerks(), ...(data.helperPerks ?? {}) }
  base.cookingMastery = data.cookingMastery && typeof data.cookingMastery === 'object' ? { ...data.cookingMastery } : {}
  base.pantry = data.pantry && typeof data.pantry === 'object' ? { ...data.pantry } : {}
  base.sharedPlate = data.sharedPlate ?? null
  base.foodBuffs = Array.isArray(data.foodBuffs)
    ? data.foodBuffs.filter((b: any) => b && typeof b.dishId === 'string' && typeof b.endsAt === 'number')
    : []
  base.tableDishes = data.tableDishes && typeof data.tableDishes === 'object' ? { ...data.tableDishes } : {}
  base.lastSharedMealDay = Math.floor(number(data.lastSharedMealDay, 0, 1e9, 0))
  // the cabin goes first: it is the big investment, so anything under it gives way
  const { x, y } = data.cabin ?? {}
  const open = { ...base, placedStructures: [] }
  if (Number.isInteger(x) && Number.isInteger(y) && canPlaceCabin(open, x, y)) base.cabin = { x, y }

  const save = placeAll(base, data)
  for (const entry of save.cabin && Array.isArray(data.cabinDecor) ? data.cabinDecor : []) {
    if (CABIN_ITEM_IDS.includes(entry?.id) && canFurnish(save, entry.id, entry.x, entry.y, undefined, rotation(entry.rot))) {
      const kept = turned<Furnished>({ id: entry.id, x: entry.x, y: entry.y }, rotation(entry.rot))
      save.cabinDecor = [...save.cabinDecor, kept]
    }
  }
  return save
}
