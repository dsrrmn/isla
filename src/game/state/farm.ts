/**
 * Farming and animal rules over the save data. Pure, like rules.ts: 004_farming.sql repeats them
 * for the server, so nothing here reads a clock.
 */
import {
  ANIMALS,
  BREED_COOLDOWN_MS,
  BREED_RANGE,
  CROP_STAGES,
  DRY_SPEED,
  FARM_CROP_IDS,
  FARM_CROPS,
  FARM_RECIPES,
  grassDrop,
  GROW_UP_MS,
  HAPPY_MS,
  isGrassTile,
  LOVE_MS,
  MAX_ANIMALS,
  PRODUCE_MAX,
  PRODUCE_MS,
  WATER_RANGE,
  WATERED_MS,
  WILD,
  type AnimalKind,
  type FarmCrop,
  type FarmRecipeId,
} from '../config/farming.ts'
import { CROPS, type Cost, type Resource } from '../config/economy.ts'
import { BUFF_GROWTH_MULT } from '../config/production.ts'
import { foodBuffBonus } from './cooking.ts'
import { tileAt, type Point } from '../config/mapLayout.ts'
import {
  addResources,
  canAfford,
  canPlace,
  fishSpot,
  isUnlocked,
  itemAt,
  onCabin,
  plantedAt,
  siteTiles,
  tileKey,
  type SaveData,
} from './rules.ts'
import { onProductionBuilding } from './production.ts'

export interface Farmland extends Point {
  /** watered until then */
  wetUntil: number
}

export interface FieldCrop extends Point {
  kind: FarmCrop
  /** full-speed seconds of growth banked up to `since` */
  grown: number
  since: number
}

export interface Animal extends Point {
  kind: AnimalKind
  /** when it was born, 0 for one that arrived grown */
  born: number
  /** in love until */
  love: number
  /** may breed again from */
  breed: number
  /** fed until: it only produces while happy */
  happy: number
  /** produce accrues from here */
  since: number
  held: number
  /** optional player-chosen name (max 18 chars, emoji-free) */
  name?: string
}

export type FarmOp = 'till' | 'untill' | 'cutGrass' | 'water' | 'sow' | 'harvest' | 'fertilize'

export type FarmingAction =
  | { type: 'farm'; op: FarmOp; x: number; y: number; kind?: FarmCrop }
  | { type: 'farmCraft'; id: FarmRecipeId }
  /** x, y is where the animal is standing now */
  | { type: 'feed'; id: string; food: Resource; x: number; y: number }
  | { type: 'collectAnimal'; id: string }
  /** where led animals were left */
  | { type: 'herd'; moves: { id: string; x: number; y: number }[] }

/** What a tap on a tile would do with the thing in hand. Refilling the can stays on this device. */
export type Chore = Extract<FarmingAction, { type: 'farm' }> | { type: 'refill' }

export const farmlandAt = (save: SaveData, x: number, y: number): Farmland | undefined =>
  save.farmlandTiles.find((f) => f.x === x && f.y === y)

export const cropAt = (save: SaveData, x: number, y: number): FieldCrop | undefined =>
  save.plantedCrops.find((c) => c.x === x && c.y === y)

const reach = (a: Point, b: Point) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y))

const isWater = (x: number, y: number) => !!tileAt(x, y)?.terrain.startsWith('water')

/** Within 4 tiles of water or a Stone Well, so the soil never dries. */
export function nearWater(save: SaveData, x: number, y: number): boolean {
  for (let dy = -WATER_RANGE; dy <= WATER_RANGE; dy++) {
    for (let dx = -WATER_RANGE; dx <= WATER_RANGE; dx++) {
      if (isWater(x + dx, y + dy)) return true
    }
  }
  return save.placedDecor.some((p) => p.id === 'stone_well' && reach(p, { x, y }) <= WATER_RANGE)
}

export const isWet = (save: SaveData, field: Farmland, now: number): boolean =>
  now < field.wetUntil || nearWater(save, field.x, field.y)

/** Full-speed seconds grown by `now`: the dry part of the time since the last bank counts less. */
export function cropProgress(save: SaveData, crop: FieldCrop, now: number): number {
  const elapsed = Math.max(0, now - crop.since)
  const wetUntil = farmlandAt(save, crop.x, crop.y)?.wetUntil ?? 0
  const wet = nearWater(save, crop.x, crop.y)
    ? elapsed
    : Math.min(elapsed, Math.max(0, wetUntil - crop.since))
  const buff =
    ((save.buffs?.growth ?? 0) > now ? BUFF_GROWTH_MULT : 1) *
    (1 + foodBuffBonus(save, 'growthSpeed', now))
  return Math.min(FARM_CROPS[crop.kind].seconds, crop.grown + ((wet + (elapsed - wet) * DRY_SPEED) / 1000) * buff)
}

/** 0..3; 3 is ready to harvest. */
export function cropStage(save: SaveData, crop: FieldCrop, now: number): number {
  const share = cropProgress(save, crop, now) / FARM_CROPS[crop.kind].seconds
  // the slack keeps a finished crop from rounding down
  return Math.min(CROP_STAGES - 1, Math.floor(share * (CROP_STAGES - 1) + 1e-9))
}

const ripe = (save: SaveData, crop: FieldCrop, now: number) => cropStage(save, crop, now) === CROP_STAGES - 1

/** Banks growth, so a change of speed never applies to time already passed. */
export function settleCrops(save: SaveData, now: number): SaveData {
  return {
    ...save,
    plantedCrops: save.plantedCrops.map((c) => ({ ...c, grown: cropProgress(save, c, now), since: now })),
  }
}

/** Wild tall grass still standing and not covered by anything. */
export const hasGrass = (save: SaveData, x: number, y: number): boolean =>
  isGrassTile(x, y) &&
  isUnlocked(new Set(save.plots), x, y) &&
  !save.depleted.includes(tileKey(x, y)) &&
  !itemAt(save, x, y) &&
  !farmlandAt(save, x, y) &&
  !plantedAt(save, x, y) &&
  !onCabin(save, x, y) &&
  !onProductionBuilding(save, x, y) &&
  !siteTiles.some((t) => t.x === x && t.y === y)

export const canTill = (save: SaveData, x: number, y: number): boolean =>
  ['grass', 'highland'].includes(tileAt(x, y)?.terrain ?? '') && canPlace(save, x, y)

export const isBaby = (a: Animal, now: number): boolean => !!a.born && now < a.born + GROW_UP_MS

/** Drops waiting on an animal. */
export function produce(a: Animal, now: number): number {
  if (isBaby(a, now)) return 0
  const made = Math.floor(Math.max(0, Math.min(now, a.happy) - a.since) / PRODUCE_MS)
  return Math.min(PRODUCE_MAX, a.held + made)
}

const grown = (kind: AnimalKind, x: number, y: number): Animal => ({
  kind,
  x,
  y,
  born: 0,
  love: 0,
  breed: 0,
  happy: 0,
  since: 0,
  held: 0,
})

/** Every animal on open land: wild ones as the map has them, until the island has a record. */
export function animalsOf(save: SaveData): Record<string, Animal> {
  const plots = new Set(save.plots)
  const all: Record<string, Animal> = {}
  for (const { id, kind, x, y } of WILD) {
    if (isUnlocked(plots, x, y)) all[id] = grown(kind, x, y)
  }
  return Object.assign(all, save.animals)
}

/** Two fed adults of a kind close together make a baby; both then rest. */
function breed(save: SaveData, now: number): SaveData {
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
    const mate = ids.find((o) => o !== id && ready(all[o]) && all[o].kind === a.kind && reach(a, all[o]) <= BREED_RANGE)
    if (!mate) continue
    const rest = { love: 0, breed: now + BREED_COOLDOWN_MS }
    animals[id] = all[id] = { ...a, ...rest }
    animals[mate] = all[mate] = { ...all[mate], ...rest }
    animals[`b${now}:${id}`] = { ...grown(a.kind, a.x, a.y), born: now }
    count++
  }
  return { ...save, animals }
}

const pay = (save: SaveData, cost: Cost): SaveData | null =>
  canAfford(save.inventory, cost) ? { ...save, inventory: addResources(save.inventory, cost, -1) } : null

/** An animal may stand on open dry land. */
const standable = (save: SaveData, x: number, y: number) =>
  isUnlocked(new Set(save.plots), x, y) && !isWater(x, y)

/** Deterministic so the same harvest always gives the same count. */
const between = ([low, high]: [number, number], x: number, y: number, now: number) =>
  low + ((x + y + Math.floor(now / 1000)) % (high - low + 1))

function applyChore(save: SaveData, action: Extract<FarmingAction, { type: 'farm' }>, now: number): SaveData | null {
  const { op, x, y } = action
  if (!isUnlocked(new Set(save.plots), x, y)) return null
  const field = farmlandAt(save, x, y)
  const crop = cropAt(save, x, y)
  switch (op) {
    case 'cutGrass': {
      if (!hasGrass(save, x, y)) return null
      return {
        ...save,
        depleted: [...save.depleted, tileKey(x, y)],
        inventory: addResources(save.inventory, grassDrop(x, y, save.inventory.wheatSeeds)),
      }
    }
    case 'till':
      if (!save.inventory.hoe || !canTill(save, x, y) || hasGrass(save, x, y)) return null
      return { ...save, farmlandTiles: [...save.farmlandTiles, { x, y, wetUntil: 0 }] }
    case 'untill':
      if (!save.inventory.hoe || !field || crop) return null
      return { ...save, farmlandTiles: save.farmlandTiles.filter((f) => f !== field) }
    case 'water': {
      if (!save.inventory.wateringCan || !field) return null
      const settled = settleCrops(save, now)
      const wetUntil = now + WATERED_MS
      return {
        ...settled,
        farmlandTiles: save.farmlandTiles.map((f) => (f === field ? { ...f, wetUntil } : f)),
      }
    }
    case 'sow': {
      if (!field || crop || !action.kind) return null
      const paid = pay(save, { [FARM_CROPS[action.kind].seed]: 1 })
      return paid && { ...paid, plantedCrops: [...paid.plantedCrops, { x, y, kind: action.kind, grown: 0, since: now }] }
    }
    case 'harvest': {
      if (!crop || !ripe(save, crop, now)) return null
      const drop: Cost = {}
      for (const [key, range] of Object.entries(FARM_CROPS[crop.kind].yields) as [Resource, [number, number]][]) {
        drop[key] = between(range, x, y, now)
      }
      return {
        ...save,
        plantedCrops: save.plantedCrops.filter((c) => c !== crop),
        inventory: addResources(save.inventory, drop),
      }
    }
    case 'fertilize': {
      const paid = pay(save, { compost: 1 })
      if (!paid) return null
      const stages = between([1, 2], x, y, now)
      if (crop) {
        if (ripe(save, crop, now)) return null
        const { seconds } = FARM_CROPS[crop.kind]
        const boosted = Math.min(seconds, cropProgress(save, crop, now) + (stages * seconds) / (CROP_STAGES - 1))
        return {
          ...paid,
          plantedCrops: paid.plantedCrops.map((c) => (c === crop ? { ...c, grown: boosted, since: now } : c)),
        }
      }
      // saplings and shoots have three looks, so a stage is half their time
      const node = plantedAt(save, x, y)
      if (!node || now >= node.at + CROPS[node.kind].seconds * 1000) return null
      const at = node.at - stages * CROPS[node.kind].seconds * 500
      return { ...paid, planted: paid.planted.map((p) => (p === node ? { ...p, at } : p)) }
    }
  }
}

/** Returns the new save, or null when the action is not allowed. */
export function applyFarming(save: SaveData, action: FarmingAction, now: number): SaveData | null {
  switch (action.type) {
    case 'farm':
      return applyChore(save, action, now)
    case 'farmCraft': {
      const { cost, output, once } = FARM_RECIPES[action.id]
      if (once && (Object.keys(output) as Resource[]).some((key) => save.inventory[key] > 0)) return null
      const paid = pay(save, cost)
      return paid && { ...paid, inventory: addResources(paid.inventory, output) }
    }
    case 'feed': {
      const animal = animalsOf(save)[action.id]
      if (!animal || isBaby(animal, now) || animal.love > now) return null
      if (!(ANIMALS[animal.kind].foods as Resource[]).includes(action.food) || !standable(save, action.x, action.y)) return null
      const paid = pay(save, { [action.food]: 1 })
      if (!paid) return null
      const fed = {
        ...animal,
        x: action.x,
        y: action.y,
        held: produce(animal, now),
        since: now,
        happy: now + HAPPY_MS,
        love: now + LOVE_MS,
      }
      return breed({ ...paid, animals: { ...paid.animals, [action.id]: fed } }, now)
    }
    case 'collectAnimal': {
      const animal = animalsOf(save)[action.id]
      const count = animal ? produce(animal, now) : 0
      if (!count) return null
      let inventory = save.inventory
      for (let i = 0; i < count; i++) inventory = addResources(inventory, ANIMALS[animal.kind].drop)
      return { ...save, inventory, animals: { ...save.animals, [action.id]: { ...animal, held: 0, since: now } } }
    }
    case 'herd': {
      const all = animalsOf(save)
      const animals = { ...save.animals }
      for (const { id, x, y } of action.moves) {
        if (all[id] && standable(save, x, y)) animals[id] = { ...all[id], x, y }
      }
      return breed({ ...save, animals }, now)
    }
  }
}

/** Which sides of a fence meet another fence or a gate: north 1, east 2, south 4, west 8. */
export const fenceLinks = (fences: Set<string>, x: number, y: number): number =>
  [[0, -1], [1, 0], [0, 1], [-1, 0]].reduce(
    (mask, [dx, dy], i) => (fences.has(tileKey(x + dx, y + dy)) ? mask | (1 << i) : mask),
    0,
  )

export type Held =
  | 'hoe'
  | 'wateringCan'
  | 'compost'
  | 'wheat'
  | 'wheatSeeds'
  | 'carrot'
  | 'potato'
  | 'pumpkinSeeds'
  | 'melonSeeds'
  | null

export const HOLDABLE: Exclude<Held, null>[] = [
  'hoe',
  'wateringCan',
  'compost',
  'wheat',
  'wheatSeeds',
  'carrot',
  'potato',
  'pumpkinSeeds',
  'melonSeeds',
]

/**
 * What tapping a tile does. A ripe crop is picked whatever is in hand; otherwise the held thing
 * decides, and bare hands cut grass.
 */
export function farmAction(save: SaveData, held: Held, x: number, y: number, now: number): Chore | null {
  if (!isUnlocked(new Set(save.plots), x, y)) return null
  const act = (op: FarmOp, kind?: FarmCrop): Chore => ({ type: 'farm', op, x, y, ...(kind && { kind }) })
  const field = farmlandAt(save, x, y)
  const crop = cropAt(save, x, y)
  if (crop && ripe(save, crop, now)) return act('harvest')
  if (held === 'compost') {
    const node = plantedAt(save, x, y)
    return crop || (node && now < node.at + CROPS[node.kind].seconds * 1000) ? act('fertilize') : null
  }
  if (held === 'wateringCan') {
    if (field) return act('water')
    // an emptied reef you hold Fish Fry for gets restocked, not used as a tap
    if (fishSpot(save, x, y) && save.depleted.includes(tileKey(x, y)) && save.inventory.fishFry > 0) return null
    return itemAt(save, x, y)?.id === 'stone_well' || isWater(x, y) ? { type: 'refill' } : null
  }
  if (hasGrass(save, x, y)) return act('cutGrass')
  if (held === 'hoe') return field ? (crop ? null : act('untill')) : canTill(save, x, y) ? act('till') : null
  const kind = FARM_CROP_IDS.find((id) => FARM_CROPS[id].seed === held)
  return kind && field && !crop && save.inventory[held as Resource] > 0 ? act('sow', kind) : null
}
