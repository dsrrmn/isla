/**
 * Pure Step F rules over SaveData: multi-tile production buildings, workstation queues,
 * Animal Barn / Chicken Coop feed troughs & collection bins, Bakery meal buffs & Shell Coins,
 * and custom animal naming. Mirrors 005_production_buildings.sql; no DOM or clock reads.
 */
import {
  addResources,
  canAfford,
  canPlace,
  cleanSign,
  isUnlocked,
  tileKey,
  type Rotation,
  type SaveData,
} from './rules.ts'
import { animalsOf, isBaby, produce, type Animal } from './farm.ts'
import {
  ANIMAL_NAME_MAX,
  BAKERY_MEALS,
  BUFF_MS,
  PRODUCTION_BUILDING_IDS,
  PRODUCTION_BUILDINGS,
  PRODUCTION_RECIPES,
  PRODUCTION_SLOTS,
  SHELTER_FEED,
  type BuffId,
  type MealId,
  type ProductionBuildingId,
  type ProductionRecipeId,
  type ProductionStationType,
} from '../config/production.ts'
import { EXTRA_STATIONS, type ExtraStationId } from '../config/stations.ts'
import { WORKSTATIONS, type WorkstationId } from '../config/workstations.ts'
import { ANIMALS, BREED_COOLDOWN_MS, BREED_RANGE, HAPPY_MS, LOVE_MS, MAX_ANIMALS } from '../config/farming.ts'
import type { Cost, Resource } from '../config/economy.ts'
import { poiAt, tileAt, type Point } from '../config/mapLayout.ts'

export type PlaceableBuildingId = ProductionBuildingId | ExtraStationId | WorkstationId

export interface ProductionBuilding extends Point {
  id: PlaceableBuildingId
  rot?: Rotation
  /** unique instance id for per-station upgrades and independent queues */
  uid?: string
}

export interface ProductionStorage {
  barnTrough: Partial<Record<Resource, number>>
  coopFeeder: Partial<Record<Resource, number>>
  /** flips between 0 and 1 so Deep Quarry alternates Clay and Iron Ore */
  quarryCount: number
}

export const emptyProductionStorage = (): ProductionStorage => ({
  barnTrough: {},
  coopFeeder: {},
  quarryCount: 0,
})

export const emptyProductionJobs = (): Record<ProductionRecipeId, (number | null)[]> =>
  Object.fromEntries(
    (Object.keys(PRODUCTION_RECIPES) as ProductionRecipeId[]).map((id) => [
      id,
      Array<number | null>(PRODUCTION_SLOTS).fill(null),
    ]),
  ) as Record<ProductionRecipeId, (number | null)[]>

export const emptyBuffs = (): Record<BuffId, number> => ({
  growth: 0,
  swing: 0,
  crit: 0,
  drops: 0,
})

export type ProductionAction =
  | { type: 'placeBuilding'; item: PlaceableBuildingId; x: number; y: number; rot?: Rotation }
  | { type: 'moveBuilding'; from: Point; x: number; y: number; rot?: Rotation }
  | { type: 'pickUpBuilding'; x: number; y: number }
  | { type: 'startProduction'; recipe: ProductionRecipeId }
  | { type: 'claimProduction'; recipe: ProductionRecipeId; slot: number }
  | { type: 'meal'; id: MealId; op: 'eat' | 'sell' }
  | { type: 'depositFeed'; shelter: 'barn' | 'coop'; item: Resource; amount: number }
  | { type: 'feedNearby'; shelter: 'barn' | 'coop'; x: number; y: number }
  | { type: 'collectShelter'; shelter: 'barn' | 'coop'; x: number; y: number }
  | { type: 'renameAnimal'; id: string; name: string }

export const isPlaceableBuilding = (id: string): id is PlaceableBuildingId =>
  PRODUCTION_BUILDING_IDS.includes(id as ProductionBuildingId) || id in EXTRA_STATIONS || id in WORKSTATIONS

export const buildingMeta = (id: PlaceableBuildingId) =>
  id in EXTRA_STATIONS
    ? {
        name: EXTRA_STATIONS[id as ExtraStationId].name,
        description: EXTRA_STATIONS[id as ExtraStationId].tag,
        w: 1 as const,
        h: 1 as const,
        cozy: EXTRA_STATIONS[id as ExtraStationId].cozy,
        cost: EXTRA_STATIONS[id as ExtraStationId].cost,
        stationType: id as ExtraStationId,
      }
    : id in WORKSTATIONS
      ? WORKSTATIONS[id as WorkstationId]
      : PRODUCTION_BUILDINGS[id as ProductionBuildingId]

export const buildingSize = (id: PlaceableBuildingId, _rot: Rotation = 0): { w: number; h: number } => {
  const { w, h } = buildingMeta(id)
  return { w, h }
}

export function buildingFootprint(id: PlaceableBuildingId, x: number, y: number, rot: Rotation = 0): Point[] {
  const { w, h } = buildingSize(id, rot)
  return Array.from({ length: w * h }, (_, i) => ({ x: x + (i % w), y: y + Math.floor(i / w) }))
}

export const buildingAt = (save: SaveData, x: number, y: number): ProductionBuilding | undefined =>
  save.productionBuildings?.find((b) =>
    buildingFootprint(b.id, b.x, b.y, b.rot).some((t) => t.x === x && t.y === y),
  )

export const onProductionBuilding = (save: SaveData, x: number, y: number): boolean =>
  !!buildingAt(save, x, y)

/** All tiles of the building footprint must be open dry free land (excluding `moving` itself). */
export function canPlaceBuilding(
  save: SaveData,
  id: PlaceableBuildingId,
  x: number,
  y: number,
  moving?: Point,
): boolean {
  const without = moving
    ? {
        ...save,
        productionBuildings: (save.productionBuildings ?? []).filter(
          (b) => !(b.x === moving.x && b.y === moving.y),
        ),
      }
    : save
  return buildingFootprint(id, x, y).every((t) => {
    const tile = tileAt(t.x, t.y)
    return !!tile && !poiAt(t.x, t.y) && canPlace(without, t.x, t.y)
  })
}

const reach = (a: Point, b: Point) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y))

const turned = <T extends Point & { rot?: Rotation }>(entry: T, rot: Rotation = 0): T => {
  const { rot: _, ...rest } = entry
  return (rot ? { ...rest, rot } : rest) as T
}

export const isBuffActive = (save: SaveData, id: BuffId, now: number): boolean =>
  (save.buffs?.[id] ?? 0) > now

export function cleanAnimalName(text: string): string {
  return cleanSign(text).replace(/\s+/g, ' ').trim().slice(0, ANIMAL_NAME_MAX)
}

/** Count of free slots across a station type (shared across recipes of the same station). */
export function stationSlotsUsed(save: SaveData, station: ProductionStationType): number {
  let used = 0
  for (const [id, recipe] of Object.entries(PRODUCTION_RECIPES)) {
    if (recipe.station !== station) continue
    used += (save.productionJobs?.[id as ProductionRecipeId] ?? []).filter((t) => t !== null).length
  }
  return used
}

export function shelterNearbyAnimals(save: SaveData, shelter: 'barn' | 'coop', at: Point): [string, Animal][] {
  const cfg = SHELTER_FEED[shelter]
  return Object.entries(animalsOf(save)).filter(
    ([, a]) => cfg.kinds.includes(a.kind) && reach(a, at) <= cfg.range,
  )
}

export function totalStoredFeed(save: SaveData, shelter: 'barn' | 'coop'): number {
  const bucket = shelter === 'barn' ? save.productionStorage.barnTrough : save.productionStorage.coopFeeder
  return Object.values(bucket).reduce((sum, n) => sum + (n ?? 0), 0)
}

function breedAfterAutoFeed(save: SaveData, now: number): SaveData {
  const all = animalsOf(save)
  const animals = { ...save.animals }
  let count = Object.keys(all).length
  const ready = (a: Animal) => a.love > now && a.breed <= now && !isBaby(a, now)
  const ids = Object.keys(all)
    .filter((id) => ready(all[id]))
    .sort()
  for (const id of ids) {
    const a = all[id]
    if (!ready(a) || count >= MAX_ANIMALS) continue
    const mate = ids.find(
      (o) => o !== id && ready(all[o]) && all[o].kind === a.kind && reach(a, all[o]) <= BREED_RANGE,
    )
    if (!mate) continue
    const rest = { love: 0, breed: now + BREED_COOLDOWN_MS }
    animals[id] = all[id] = { ...a, ...rest }
    animals[mate] = all[mate] = { ...all[mate], ...rest }
    animals[`b${now}:${id}`] = {
      kind: a.kind,
      x: a.x,
      y: a.y,
      born: now,
      love: 0,
      breed: 0,
      happy: 0,
      since: 0,
      held: 0,
    }
    count++
  }
  return { ...save, animals }
}

const spend = (save: SaveData, cost: Cost): SaveData | null =>
  canAfford(save.inventory, cost) ? { ...save, inventory: addResources(save.inventory, cost, -1) } : null

export function applyProduction(save: SaveData, action: ProductionAction, now: number): SaveData | null {
  switch (action.type) {
    case 'placeBuilding': {
      if (!isPlaceableBuilding(action.item)) return null
      if (!canPlaceBuilding(save, action.item, action.x, action.y)) return null
      const paid = spend(save, buildingMeta(action.item).cost)
      if (!paid) return null
      const uid = `b:${action.item}:${action.x},${action.y}:${now}`
      return {
        ...paid,
        productionBuildings: [
          ...paid.productionBuildings,
          turned({ id: action.item, x: action.x, y: action.y, uid }, action.rot),
        ],
        stationLevels: { ...(paid.stationLevels ?? {}), [uid]: 1 },
      }
    }
    case 'moveBuilding': {
      const existing = save.productionBuildings.find((b) => b.x === action.from.x && b.y === action.from.y)
      if (!existing || !canPlaceBuilding(save, existing.id, action.x, action.y, action.from)) return null
      return {
        ...save,
        productionBuildings: save.productionBuildings.map((b) =>
          b === existing ? turned({ ...b, x: action.x, y: action.y }, action.rot ?? b.rot) : b,
        ),
      }
    }
    case 'pickUpBuilding': {
      const existing = save.productionBuildings.find((b) => b.x === action.x && b.y === action.y)
      if (!existing) return null
      return {
        ...save,
        productionBuildings: save.productionBuildings.filter((b) => b !== existing),
        inventory: addResources(save.inventory, buildingMeta(existing.id).cost),
      }
    }
    case 'startProduction': {
      const recipe = PRODUCTION_RECIPES[action.recipe]
      if (!recipe) return null
      // must own at least one building of this station type
      if (
        !save.productionBuildings.some(
          (b) => !(b.id in EXTRA_STATIONS) && PRODUCTION_BUILDINGS[b.id as ProductionBuildingId].stationType === recipe.station,
        )
      ) {
        return null
      }
      if (stationSlotsUsed(save, recipe.station) >= PRODUCTION_SLOTS) return null
      const slot = save.productionJobs[action.recipe].indexOf(null)
      if (slot < 0) return null
      const paid = spend(save, recipe.input)
      if (!paid) return null
      const queue = [...paid.productionJobs[action.recipe]]
      queue[slot] = now + recipe.seconds * 1000
      return {
        ...paid,
        productionJobs: { ...paid.productionJobs, [action.recipe]: queue },
      }
    }
    case 'claimProduction': {
      const recipe = PRODUCTION_RECIPES[action.recipe]
      const endsAt = save.productionJobs[action.recipe]?.[action.slot]
      if (!recipe || endsAt == null || now < endsAt) return null
      const queue = [...save.productionJobs[action.recipe]]
      queue[action.slot] = null
      let gain: Cost = { ...recipe.output }
      let quarryCount = save.productionStorage.quarryCount
      const bonusPool = 'bonusPool' in recipe ? recipe.bonusPool : undefined
      if (bonusPool?.length) {
        const bonus = bonusPool[quarryCount % bonusPool.length]
        for (const [k, v] of Object.entries(bonus) as [Resource, number][]) {
          gain[k] = (gain[k] ?? 0) + v
        }
        quarryCount += 1
      }
      return {
        ...save,
        productionJobs: { ...save.productionJobs, [action.recipe]: queue },
        productionStorage: { ...save.productionStorage, quarryCount },
        inventory: addResources(save.inventory, gain),
      }
    }
    case 'meal': {
      const meal = BAKERY_MEALS[action.id]
      if (!meal || save.inventory[meal.resource] < 1) return null
      const paid = spend(save, { [meal.resource]: 1 })!
      if (action.op === 'sell') {
        return {
          ...paid,
          inventory: addResources(paid.inventory, { shellCoins: meal.coins }),
        }
      }
      const buffs = { ...paid.buffs }
      for (const buffId of meal.buffs) {
        buffs[buffId] = Math.max(buffs[buffId] ?? 0, now) + BUFF_MS
      }
      return { ...paid, buffs }
    }
    case 'depositFeed': {
      const cfg = SHELTER_FEED[action.shelter]
      if ((!cfg.feeds.includes(action.item) && action.item !== 'animalFeed') || action.amount < 1 || !Number.isInteger(action.amount)) return null
      const paid = spend(save, { [action.item]: action.amount })
      if (!paid) return null
      const key = action.shelter === 'barn' ? 'barnTrough' : 'coopFeeder'
      const nextBucket = { ...paid.productionStorage[key] }
      nextBucket[action.item] = (nextBucket[action.item] ?? 0) + action.amount
      return {
        ...paid,
        productionStorage: { ...paid.productionStorage, [key]: nextBucket },
      }
    }
    case 'feedNearby': {
      const building = save.productionBuildings.find(
        (b) => !(b.id in EXTRA_STATIONS) && PRODUCTION_BUILDINGS[b.id as ProductionBuildingId].stationType === action.shelter && b.x === action.x && b.y === action.y,
      )
      if (!building) return null
      const key = action.shelter === 'barn' ? 'barnTrough' : 'coopFeeder'
      const bucket = { ...save.productionStorage[key] }
      const animals = { ...save.animals }
      let fedAny = false
      for (const [id, animal] of shelterNearbyAnimals(save, action.shelter, building)) {
        if (isBaby(animal, now) || animal.love > now) continue
        const food = [...ANIMALS[animal.kind].foods, 'animalFeed' as Resource].find((f) => (bucket[f] ?? 0) > 0)
        if (!food) continue
        bucket[food] = (bucket[food] ?? 0) - 1
        if (bucket[food] === 0) delete bucket[food]
        animals[id] = {
          ...animal,
          held: produce(animal, now),
          since: now,
          happy: now + HAPPY_MS,
          love: now + LOVE_MS,
        }
        fedAny = true
      }
      if (!fedAny) return null
      return breedAfterAutoFeed(
        {
          ...save,
          animals,
          productionStorage: { ...save.productionStorage, [key]: bucket },
        },
        now,
      )
    }
    case 'collectShelter': {
      const building = save.productionBuildings.find(
        (b) => !(b.id in EXTRA_STATIONS) && PRODUCTION_BUILDINGS[b.id as ProductionBuildingId].stationType === action.shelter && b.x === action.x && b.y === action.y,
      )
      if (!building) return null
      let inventory = save.inventory
      const animals = { ...save.animals }
      let collected = false
      for (const [id, animal] of shelterNearbyAnimals(save, action.shelter, building)) {
        const count = produce(animal, now)
        if (count < 1) continue
        for (let i = 0; i < count; i++) inventory = addResources(inventory, ANIMALS[animal.kind].drop)
        animals[id] = { ...animal, held: 0, since: now }
        collected = true
      }
      if (!collected) return null
      return { ...save, inventory, animals }
    }
    case 'renameAnimal': {
      const all = animalsOf(save)
      const animal = all[action.id]
      if (!animal || !isUnlocked(new Set(save.plots), animal.x, animal.y)) return null
      const name = cleanAnimalName(action.name)
      const next: Animal = { ...animal }
      if (name) next.name = name
      else delete next.name
      return { ...save, animals: { ...save.animals, [action.id]: next } }
    }
  }
}

export const productionTileKeys = (save: SaveData): Set<string> =>
  new Set(
    (save.productionBuildings ?? []).flatMap((b) =>
      buildingFootprint(b.id, b.x, b.y, b.rot).map((t) => tileKey(t.x, t.y)),
    ),
  )
