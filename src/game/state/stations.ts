/**
 * Pure Step H rules: instant sapling/bamboo shoot uprooting, multiple station instances
 * with independent uid/level/queues, and per-station upgrades (Lv.1..5). No DOM reads.
 */
import { CROPS, RECIPES, type Cost, type Resource, type RecipeId } from '../config/economy.ts'
import { PRODUCTION_BUILDINGS, PRODUCTION_RECIPES, type ProductionBuildingId, type ProductionRecipeId } from '../config/production.ts'
import type { PlaceableBuildingId } from './production.ts'
import {
  EXTRA_STATIONS,
  MAX_STATION_LEVEL,
  stationLevelDef,
} from '../config/stations.ts'
import { CRAB_BOOST_MULT, CRAB_BOOST_RANGE } from '../config/extraHelpers.ts'
import { TINKER_RACCOON, WORKSTATION_RECIPES, WORKSTATIONS } from '../config/workstations.ts'
import { EXPANDED_RECIPES } from '../config/expandedRecipes.ts'
import { STATION_SPOTS } from '../config/economy.ts'
import { foodBuffBonus } from './cooking.ts'
import { addResources, canAfford, craftSeconds, isUnlocked, type SaveData } from './rules.ts'
import type { Point } from '../config/mapLayout.ts'

export interface StationJobSlot {
  recipe: string
  endsAt: number
}

export type StationInstanceAction =
  | { type: 'uproot'; x: number; y: number }
  | { type: 'upgradeStationInstance'; uid: string; fromLevel: number }
  | { type: 'startStationJob'; uid: string; recipe: string }
  | { type: 'claimStationJob'; uid: string; slot: number }
  | { type: 'setAutoRecipe'; uid: string; recipe: string | null }
  | { type: 'runTinkerCycle' }

export const starterUid = (id: 'sawmill' | 'kiln'): string => `starter:${id}`

export const productionUid = (id: PlaceableBuildingId, x: number, y: number): string =>
  `b:${id}:${x},${y}`

export function stationLevelOf(save: SaveData, uid: string): number {
  return Math.max(1, Math.min(MAX_STATION_LEVEL, save.stationLevels?.[uid] ?? 1))
}

export function stationQueueOf(save: SaveData, uid: string): (StationJobSlot | null)[] {
  const level = stationLevelOf(save, uid)
  const { slots } = stationLevelDef(level)
  const existing = save.stationJobs?.[uid] ?? []
  return Array.from({ length: slots }, (_, i) => existing[i] ?? null)
}

/** Resolves a station uid to its base crafting type. */
export function stationKindOf(save: SaveData, uid: string): string | null {
  if (uid === 'starter:sawmill') return 'sawmill'
  if (uid === 'starter:kiln') return 'kiln'
  const b = save.productionBuildings.find(
    (p) => (p.uid ?? productionUid(p.id, p.x, p.y)) === uid,
  )
  if (!b) return null
  if (b.id in EXTRA_STATIONS) return b.id
  if (b.id in WORKSTATIONS) return b.id
  return PRODUCTION_BUILDINGS[b.id as ProductionBuildingId]?.stationType ?? null
}

/** Whether a recipe belongs to the given station type. */
export function recipeFor(station: string, recipe: string): { input: Cost; output: Cost; seconds: number; bonusPool?: Cost[]; minLevel?: number } | null {
  if (recipe in RECIPES && RECIPES[recipe as RecipeId].station === station) {
    return RECIPES[recipe as RecipeId]
  }
  if (recipe in PRODUCTION_RECIPES && PRODUCTION_RECIPES[recipe as ProductionRecipeId].station === station) {
    return PRODUCTION_RECIPES[recipe as ProductionRecipeId]
  }
  if (recipe in WORKSTATION_RECIPES && WORKSTATION_RECIPES[recipe].station === station) {
    return WORKSTATION_RECIPES[recipe]
  }
  if (recipe in EXPANDED_RECIPES && EXPANDED_RECIPES[recipe].station === station) {
    return EXPANDED_RECIPES[recipe]
  }
  return null
}

/** Whether Crab Miner's +15% aura reaches this station instance. */
export function isCrabBoosted(save: SaveData, uid: string): boolean {
  if (!save.helpers.crab.level || save.helperPerks?.crabBoost === false) return false
  const kind = stationKindOf(save, uid)
  if (kind !== 'quarry' && kind !== 'kiln') return false
  const chest = save.placedStructures.find((s) => s.id === 'harvest_chest') ?? STATION_SPOTS.harvest_chest
  const pos =
    uid === 'starter:kiln'
      ? (save.placedStructures.find((s) => s.id === 'kiln') ?? STATION_SPOTS.kiln)
      : save.productionBuildings.find((p) => (p.uid ?? productionUid(p.id, p.x, p.y)) === uid)
  if (!pos) return false
  return Math.max(Math.abs(pos.x - chest.x), Math.abs(pos.y - chest.y)) <= CRAB_BOOST_RANGE
}

/** How many Auto-Queue recipes Tinker Raccoon can pin per station (Lv.1-2: 1, Lv.3-4: 2, Lv.5: 3). */
export const tinkerPinLimit = (level: number): number => (level >= 5 ? 3 : level >= 3 ? 2 : 1)

export const parseAutoPins = (raw?: string | null): string[] =>
  (raw ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)

export const serializeAutoPins = (pins: string[]): string | null =>
  pins.length ? pins.join(',') : null

/** Tinker Raccoon passive crafting speed multiplier (1.0 when not hired or perk OFF). */
export function tinkerSpeedMult(save: SaveData): number {
  const lvl = save.extraHelpers?.tinker_raccoon ?? 0
  if (!lvl || save.helperPerks?.tinkerAuto === false) return 1
  return 1 + TINKER_RACCOON.speedBonus[Math.min(lvl, 5) - 1]
}

export function stationDurationSeconds(
  save: SaveData,
  uid: string,
  recipe: string,
  now = 0,
): number {
  const station = stationKindOf(save, uid)
  if (!station) return 30
  const def = recipeFor(station, recipe)
  if (!def) return 30
  const base =
    recipe in RECIPES ? craftSeconds(recipe as RecipeId, save.repairedPois) : def.seconds
  const { speed } = stationLevelDef(stationLevelOf(save, uid))
  const crab = isCrabBoosted(save, uid) ? CRAB_BOOST_MULT : 1
  const tinker = tinkerSpeedMult(save)
  const food = now > 0 ? 1 + foodBuffBonus(save, 'craftSpeed', now) : 1
  const coop = save.shared?.together ? 2 : 1
  return base / speed / crab / tinker / food / coop
}

const spend = (save: SaveData, cost: Cost): SaveData | null =>
  canAfford(save.inventory, cost) ? { ...save, inventory: addResources(save.inventory, cost, -1) } : null

export function applyStationOrUproot(
  save: SaveData,
  action: StationInstanceAction,
  now: number,
): SaveData | null {
  switch (action.type) {
    case 'uproot': {
      const planted = save.planted.find((p) => p.x === action.x && p.y === action.y)
      if (!planted || !isUnlocked(new Set(save.plots), action.x, action.y)) return null
      const refund = CROPS[planted.kind].item
      return {
        ...save,
        planted: save.planted.filter((p) => p !== planted),
        inventory: addResources(save.inventory, { [refund]: 1 }),
      }
    }
    case 'upgradeStationInstance': {
      const station = stationKindOf(save, action.uid)
      if (!station) return null
      const current = stationLevelOf(save, action.uid)
      if (current !== action.fromLevel || current >= MAX_STATION_LEVEL) return null
      const cost = stationLevelDef(current).upgradeCost
      if (!cost) return null
      const paid = spend(save, cost)
      if (!paid) return null
      return {
        ...paid,
        stationLevels: { ...(paid.stationLevels ?? {}), [action.uid]: current + 1 },
      }
    }
    case 'startStationJob': {
      const station = stationKindOf(save, action.uid)
      if (!station) return null
      const def = recipeFor(station, action.recipe)
      if (!def) return null
      if (def.minLevel && stationLevelOf(save, action.uid) < def.minLevel) return null
      const queue = stationQueueOf(save, action.uid)
      const slot = queue.indexOf(null)
      if (slot < 0) return null
      const paid = spend(save, def.input)
      if (!paid) return null
      const endsAt = now + stationDurationSeconds(paid, action.uid, action.recipe, now) * 1000
      const nextQueue = [...queue]
      nextQueue[slot] = { recipe: action.recipe, endsAt }
      return {
        ...paid,
        stationJobs: { ...(paid.stationJobs ?? {}), [action.uid]: nextQueue },
      }
    }
    case 'claimStationJob': {
      const station = stationKindOf(save, action.uid)
      if (!station) return null
      const queue = stationQueueOf(save, action.uid)
      const job = queue[action.slot]
      if (!job || now < job.endsAt) return null
      const def = recipeFor(station, job.recipe)
      if (!def) return null
      let gain: Cost = { ...def.output }
      let quarryCount = save.productionStorage.quarryCount
      if (def.bonusPool?.length) {
        const bonus = def.bonusPool[quarryCount % def.bonusPool.length]
        for (const [k, v] of Object.entries(bonus) as [Resource, number][]) {
          gain[k] = (gain[k] ?? 0) + v
        }
        quarryCount += 1
      }
      const nextQueue = [...queue]
      nextQueue[action.slot] = null
      return {
        ...save,
        stationJobs: { ...(save.stationJobs ?? {}), [action.uid]: nextQueue },
        productionStorage: { ...save.productionStorage, quarryCount },
        inventory: addResources(save.inventory, gain),
      }
    }
    case 'setAutoRecipe': {
      const station = stationKindOf(save, action.uid)
      if (!station) return null
      const limit = tinkerPinLimit(save.extraHelpers?.tinker_raccoon ?? 0)
      const pins = parseAutoPins(action.recipe)
      const valid = pins.filter((k, i) => pins.indexOf(k) === i && !!recipeFor(station, k)).slice(0, limit)
      const next = { ...(save.autoRecipes ?? {}) }
      const joined = serializeAutoPins(valid)
      if (!joined) delete next[action.uid]
      else next[action.uid] = joined
      return { ...save, autoRecipes: next }
    }
    case 'runTinkerCycle': {
      const lvl = save.extraHelpers?.tinker_raccoon ?? 0
      if (!lvl || save.helperPerks?.tinkerAuto === false) return null
      const uids: string[] = [
        starterUid('sawmill'),
        starterUid('kiln'),
        ...save.productionBuildings.map((b) => b.uid ?? productionUid(b.id, b.x, b.y)),
      ]
      let cur = save
      let changed = false
      // 1. Auto-collect any completed craft slots
      for (const uid of uids) {
        const q = stationQueueOf(cur, uid)
        for (let slot = 0; slot < q.length; slot++) {
          const job = q[slot]
          if (job && now >= job.endsAt) {
            const next = applyStationOrUproot(cur, { type: 'claimStationJob', uid, slot }, now)
            if (next) {
              cur = next
              changed = true
            }
          }
        }
      }
      // 2. Auto-queue pinned recipes round-robin into open slots when materials exist
      const limit = tinkerPinLimit(lvl)
      for (const uid of uids) {
        const pins = parseAutoPins(cur.autoRecipes?.[uid]).slice(0, limit)
        if (!pins.length) continue
        const q = stationQueueOf(cur, uid)
        let pinIdx = 0
        for (const slot of q) {
          if (slot !== null) continue
          let queued = false
          for (let tries = 0; tries < pins.length; tries++) {
            const key = pins[(pinIdx + tries) % pins.length]
            const next = applyStationOrUproot(cur, { type: 'startStationJob', uid, recipe: key }, now)
            if (next) {
              cur = next
              changed = true
              queued = true
              pinIdx = (pinIdx + tries + 1) % pins.length
              break
            }
          }
          if (!queued) break
        }
      }
      return changed ? cur : null
    }
  }
}

export const buildingUidAt = (save: SaveData, at: Point): string | undefined => {
  const b = save.productionBuildings.find((p) => p.x === at.x && p.y === at.y)
  return b ? (b.uid ?? productionUid(b.id, b.x, b.y)) : undefined
}
