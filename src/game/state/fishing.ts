/**
 * Pure Step G rules over SaveData: fishing rod upgrades, bait crafting, selling fish,
 * claiming catches (finite pool stock decrement + Sunken Treasure on Perfect Catch).
 * Mirrors 006_fishing_rods.sql; no DOM reads.
 */
import { addResources, canAfford, tileKey, type SaveData } from './rules.ts'
import {
  BAIT_RECIPE_IDS,
  BAIT_RECIPES,
  FISH_BY_KEY,
  FISHING_RODS,
  FISHING_TIMING,
  rodDef,
  TREASURE_REWARDS,
  type BaitRecipeId,
  type FishingBiome,
} from '../config/fishing.ts'
import { FISH_NODES, nodeHp, type Cost, type Resource } from '../config/economy.ts'
import { poiById, tileAt } from '../config/mapLayout.ts'

export type FishingAction =
  | { type: 'upgradeRod'; fromTier: number }
  | { type: 'craftBait'; id: BaitRecipeId }
  | { type: 'sellFish'; fish: Resource; amount: number }
  | {
      type: 'fishingCatch'
      x: number
      y: number
      biome: FishingBiome
      fish: Resource
      perfect: boolean
      useBait: boolean
      nearPartner: boolean
      treasure?: boolean
    }

const spend = (save: SaveData, cost: Cost): SaveData | null =>
  canAfford(save.inventory, cost) ? { ...save, inventory: addResources(save.inventory, cost, -1) } : null

const isFishSpotTile = (save: SaveData, x: number, y: number): boolean => {
  const tile = tileAt(x, y)
  if (!tile) return false
  if (FISH_NODES.includes(tile.node!)) return true
  const pier = poiById('pier_lagoon')
  return !!pier?.spot && pier.spot.x === x && pier.spot.y === y && save.repairedPois.includes(pier.id)
}

export function poolStockOf(save: SaveData, x: number, y: number): number {
  const key = tileKey(x, y)
  if (save.depleted.includes(key)) return 0
  const saved = save.poolStock?.[key]
  if (typeof saved === 'number') return Math.max(0, saved)
  const tile = tileAt(x, y)
  if (tile?.node && FISH_NODES.includes(tile.node)) return nodeHp(tile.node, x, y)
  return 5
}

export function applyFishing(save: SaveData, action: FishingAction, now: number): SaveData | null {
  switch (action.type) {
    case 'upgradeRod': {
      const current = save.tools.fishing_rod ?? 0
      if (current !== action.fromTier || current >= FISHING_RODS.length) return null
      const next = rodDef(current + 1)
      if (!next) return null
      const paid = spend(save, next.cost)
      return paid && { ...paid, tools: { ...paid.tools, fishing_rod: next.tier } }
    }
    case 'craftBait': {
      if (!BAIT_RECIPE_IDS.includes(action.id)) return null
      const recipe = BAIT_RECIPES[action.id]
      const paid = spend(save, recipe.cost)
      return paid && { ...paid, inventory: addResources(paid.inventory, recipe.output) }
    }
    case 'sellFish': {
      const def = FISH_BY_KEY[action.fish]
      if (!def || action.amount < 1 || !Number.isInteger(action.amount)) return null
      const paid = spend(save, { [action.fish]: action.amount })
      return paid && { ...paid, inventory: addResources(paid.inventory, { shellCoins: def.coins * action.amount }) }
    }
    case 'fishingCatch': {
      const tier = save.tools.fishing_rod ?? 0
      const def = FISH_BY_KEY[action.fish]
      const rod = rodDef(tier)
      if (!rod || !def || tier < def.minTier) return null
      let next = save
      if (action.useBait) {
        const paid = spend(next, { bait: 1 })
        if (!paid) return null
        next = paid
      }
      const qty = (action.perfect ? 2 : 1) * (next.shared?.together ? 2 : 1)
      let gain: Cost = { [action.fish]: qty }
      const key = tileKey(action.x, action.y)
      let depleted = next.depleted
      let poolStock = { ...(next.poolStock ?? {}) }

      if ((action.biome === 'pool' || action.biome === 'pier') && isFishSpotTile(next, action.x, action.y)) {
        const left = poolStockOf(next, action.x, action.y)
        if (left > 0) {
          const remaining = left - 1
          if (remaining <= 0) {
            delete poolStock[key]
            if (!depleted.includes(key)) depleted = [...depleted, key]
            gain = { ...gain, fishFry: (gain.fishFry ?? 0) + 1 }
          } else {
            poolStock[key] = remaining
          }
        }
      }

      // Sunken Treasure on Perfect Catch (deterministic roll fallback if not pre-rolled)
      if (action.perfect && action.treasure) {
        const bonus = TREASURE_REWARDS[(action.x + action.y + Math.floor(now / 1000)) % TREASURE_REWARDS.length]
        for (const [k, v] of Object.entries(bonus) as [Resource, number][]) {
          gain[k] = (gain[k] ?? 0) + v
        }
      }

      return {
        ...next,
        inventory: addResources(next.inventory, gain),
        depleted,
        poolStock,
      }
    }
  }
}

export const treasureChanceFor = (tier: number, nearPartner: boolean): number => {
  const rod = rodDef(tier)
  if (!rod) return 0
  return Math.min(0.9, rod.treasureChance + (nearPartner ? FISHING_TIMING.partnerTreasureBonus : 0))
}
