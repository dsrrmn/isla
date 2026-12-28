/**
 * Pure Step L rules: selling surplus goods for Shell Coins, applying Rich Mulch
 * (2x sapling/shoot growth jump) and Super Fertilizer (instant crop/sapling maturity).
 * No DOM or clock reads.
 */
import { CROPS, type Resource } from '../config/economy.ts'
import { FARM_CROPS } from '../config/farming.ts'
import { SELLABLE_GOODS } from '../config/expandedRecipes.ts'
import { cropAt } from './farm.ts'
import { addResources, isUnlocked, plantedAt, type SaveData } from './rules.ts'

export type ExpandedAction =
  | { type: 'sellGood'; item: Resource; amount: number }
  | { type: 'applyItemToTile'; item: 'richMulch' | 'superFertilizer'; x: number; y: number }

export function applyExpandedAction(
  save: SaveData,
  action: ExpandedAction,
  now: number,
): SaveData | null {
  switch (action.type) {
    case 'sellGood': {
      const unit = SELLABLE_GOODS[action.item]
      const amount = Math.floor(action.amount)
      if (!unit || amount < 1 || save.inventory[action.item] < amount) return null
      return {
        ...save,
        inventory: addResources(
          addResources(save.inventory, { [action.item]: amount }, -1),
          { shellCoins: unit * amount },
        ),
      }
    }
    case 'applyItemToTile': {
      if (!isUnlocked(new Set(save.plots), action.x, action.y)) return null
      if (save.inventory[action.item] < 1) return null
      const crop = cropAt(save, action.x, action.y)
      const node = plantedAt(save, action.x, action.y)

      if (action.item === 'richMulch') {
        if (!node || now >= node.at + CROPS[node.kind].seconds * 1000) return null
        const halfMs = CROPS[node.kind].seconds * 500
        return {
          ...save,
          inventory: addResources(save.inventory, { richMulch: 1 }, -1),
          planted: save.planted.map((p) => (p === node ? { ...p, at: p.at - halfMs } : p)),
        }
      }
      // superFertilizer: instantly matures a planted crop or sapling/shoot
      if (crop) {
        const seconds = FARM_CROPS[crop.kind].seconds
        return {
          ...save,
          inventory: addResources(save.inventory, { superFertilizer: 1 }, -1),
          plantedCrops: save.plantedCrops.map((c) =>
            c === crop ? { ...c, grown: seconds, since: now } : c,
          ),
        }
      }
      if (node) {
        const at = now - CROPS[node.kind].seconds * 1000 - 1000
        return {
          ...save,
          inventory: addResources(save.inventory, { superFertilizer: 1 }, -1),
          planted: save.planted.map((p) => (p === node ? { ...p, at } : p)),
        }
      }
      return null
    }
  }
}
