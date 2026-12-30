/**
 * Pure Step I rules: Ranch Capybara & Fisher Cat helpers, perk toggles,
 * cooking mastery & Star-Quality dishes, Pantry, Shared Plate with daily Heart Gem bonus,
 * Cabin table dish serving, and up to 2 active food buffs. No DOM reads.
 */
import {
  DISH_BY_ID,
  MAX_ACTIVE_FOOD_BUFFS,
  SHARED_DURATION_MULT,
  SHARED_NOTE_MAX,
  STAR_COIN_MULT,
  STAR_DURATION_MULT,
  starChanceFor,
  type DishDef,
  type FoodBuffKind,
} from '../config/cooking.ts'
import { GOURMET_DISHES } from '../config/workstations.ts'
import { COFFEE_DRINKS } from './livestock.ts'

export const ALL_DISHES = [...Object.values(DISH_BY_ID), ...GOURMET_DISHES, ...COFFEE_DRINKS] as DishDef[]
const ALL_DISH_BY_ID = Object.fromEntries(ALL_DISHES.map((d) => [d.id, d])) as Record<string, DishDef>
export const lookupDish = (id: string): DishDef | undefined => ALL_DISH_BY_ID[id]
import {
  EXTRA_HELPER_MAX_LEVEL,
  EXTRA_HELPERS,
  type ExtraHelperId,
  type HelperPerkKey,
} from '../config/extraHelpers.ts'
import { addResources, canAfford, cleanSign, extraAccrued, type SaveData } from './rules.ts'
import type { Cost } from '../config/economy.ts'

export interface PantrySlot {
  normal: number
  star: number
}

export interface SharedPlate {
  dishId: string
  star: boolean
  from: string
  note: string
  at: number
}

export interface ActiveFoodBuff {
  dishId: string
  star: boolean
  shared: boolean
  endsAt: number
}

export interface TableDish {
  dishId: string
  star: boolean
  from: string
}

export type HelperPerks = Record<HelperPerkKey, boolean>

export const defaultHelperPerks = (): HelperPerks => ({
  timberReplant: true,
  crabBoost: true,
  capybaraTend: true,
  fisherCast: true,
  tinkerAuto: true,
  frogPlant: true,
  frogWater: true,
  butcherCull: true,
  butcherProtectNamed: true,
})

export type ExtraHelperAndCookingAction =
  | { type: 'hireOrUpgradeExtra'; id: ExtraHelperId; fromLevel: number }
  | { type: 'setHelperPerk'; key: HelperPerkKey; on: boolean }
  | { type: 'cookDish'; dishId: string; stationLevel: number; star?: boolean }
  | { type: 'eatDish'; dishId: string; star: boolean }
  | { type: 'sellDish'; dishId: string; star: boolean }
  | { type: 'shareDish'; dishId: string; star: boolean; note: string }
  | { type: 'eatSharedPlate' }
  | { type: 'serveTableDish'; tableKey: string; dishId: string; star: boolean }
  | { type: 'eatTableDish'; tableKey: string }

const spend = (save: SaveData, cost: Cost): SaveData | null =>
  canAfford(save.inventory, cost) ? { ...save, inventory: addResources(save.inventory, cost, -1) } : null

const dayKey = (now: number) => Math.floor(now / 86_400_000)

function pushFoodBuff(
  existing: ActiveFoodBuff[] | undefined,
  dishId: string,
  star: boolean,
  shared: boolean,
  now: number,
): ActiveFoodBuff[] {
  const def = lookupDish(dishId)
  if (!def) return existing ?? []
  const duration =
    def.minutes *
    60_000 *
    (star ? STAR_DURATION_MULT : 1) *
    (shared ? SHARED_DURATION_MULT : 1)
  const active = (existing ?? []).filter((b) => b.endsAt > now && b.dishId !== dishId)
  active.push({ dishId, star, shared, endsAt: now + duration })
  return active.slice(-MAX_ACTIVE_FOOD_BUFFS)
}

/** Returns additive buff total (e.g. 0.25 for +25%) across active food buffs. */
export function foodBuffBonus(save: SaveData, kind: FoodBuffKind, now: number): number {
  let total = 0
  for (const buff of save.foodBuffs ?? []) {
    if (buff.endsAt <= now) continue
    const def = DISH_BY_ID[buff.dishId]
    if (!def) continue
    for (const eff of def.effects) {
      if (eff.kind === kind) total += eff.bonus
    }
  }
  return total
}

function takeFromPantry(
  pantry: Record<string, PantrySlot> | undefined,
  dishId: string,
  star: boolean,
): Record<string, PantrySlot> | null {
  const cur = pantry?.[dishId]
  const field = star ? 'star' : 'normal'
  if (!cur || cur[field] < 1) return null
  return {
    ...(pantry ?? {}),
    [dishId]: { ...cur, [field]: cur[field] - 1 },
  }
}

export function applyExtraHelpersAndCooking(
  save: SaveData,
  action: ExtraHelperAndCookingAction,
  now: number,
): SaveData | null {
  switch (action.type) {
    case 'hireOrUpgradeExtra': {
      const def = EXTRA_HELPERS[action.id]
      const current = save.extraHelpers?.[action.id] ?? 0
      if (current !== action.fromLevel || current >= EXTRA_HELPER_MAX_LEVEL) return null
      const cost = current ? def.upgrade(current) : def.hire
      const paid = spend(save, cost)
      if (!paid) return null
      const nextSince = { ...(paid.extraHelperSince ?? {}) }
      const nextBanked = { ...(paid.extraHelperBanked ?? {}) }
      if (action.id === 'capybara' || action.id === 'fisher_cat') {
        nextBanked[action.id] = current > 0 ? extraAccrued(paid, action.id, now) : 0
        nextSince[action.id] = now
      }
      return {
        ...paid,
        extraHelpers: {
          ...(paid.extraHelpers ?? { capybara: 0, fisher_cat: 0, tinker_raccoon: 0, sprout_frog: 0, butcher_bear: 0 }),
          [action.id]: current + 1,
        },
        extraHelperSince: nextSince,
        extraHelperBanked: nextBanked,
      }
    }
    case 'setHelperPerk': {
      const perks = { ...defaultHelperPerks(), ...(save.helperPerks ?? {}), [action.key]: action.on }
      return { ...save, helperPerks: perks }
    }
    case 'cookDish': {
      const def = DISH_BY_ID[action.dishId]
      if (!def) return null
      const paid = spend(save, def.cost)
      if (!paid) return null
      const mastery = (paid.cookingMastery?.[def.id] ?? 0) + 1
      const chance = starChanceFor(action.stationLevel, !!paid.shared?.together, mastery - 1)
      const isStar =
        typeof action.star === 'boolean'
          ? action.star
          : ((now % 1000) / 1000) < chance
      const prev = paid.pantry?.[def.id] ?? { normal: 0, star: 0 }
      const nextSlot = isStar ? { ...prev, star: prev.star + 1 } : { ...prev, normal: prev.normal + 1 }
      return {
        ...paid,
        cookingMastery: { ...(paid.cookingMastery ?? {}), [def.id]: mastery },
        pantry: { ...(paid.pantry ?? {}), [def.id]: nextSlot },
      }
    }
    case 'eatDish': {
      const nextPantry = takeFromPantry(save.pantry, action.dishId, action.star)
      if (!nextPantry) return null
      return {
        ...save,
        pantry: nextPantry,
        foodBuffs: pushFoodBuff(save.foodBuffs, action.dishId, action.star, false, now),
      }
    }
    case 'sellDish': {
      const def = DISH_BY_ID[action.dishId]
      const nextPantry = takeFromPantry(save.pantry, action.dishId, action.star)
      if (!def || !nextPantry) return null
      const coins = Math.round(def.coins * (action.star ? STAR_COIN_MULT : 1))
      return {
        ...save,
        pantry: nextPantry,
        inventory: addResources(save.inventory, { shellCoins: coins }),
      }
    }
    case 'shareDish': {
      const nextPantry = takeFromPantry(save.pantry, action.dishId, action.star)
      if (!nextPantry) return null
      const note = cleanSign(action.note).trim().slice(0, SHARED_NOTE_MAX)
      const me = save.shared?.me ?? 'local'
      return {
        ...save,
        pantry: nextPantry,
        sharedPlate: { dishId: action.dishId, star: action.star, from: me, note, at: now },
      }
    }
    case 'eatSharedPlate': {
      const plate = save.sharedPlate
      if (!plate) return null
      const today = dayKey(now)
      const awardGem = save.lastSharedMealDay !== today
      return {
        ...save,
        sharedPlate: null,
        lastSharedMealDay: today,
        foodBuffs: pushFoodBuff(save.foodBuffs, plate.dishId, plate.star, true, now),
        inventory: awardGem ? addResources(save.inventory, { heartGems: 1 }) : save.inventory,
      }
    }
    case 'serveTableDish': {
      if (!save.cabinDecor.some((d) => d.id === 'wooden_table' && `${d.x},${d.y}` === action.tableKey)) {
        return null
      }
      const nextPantry = takeFromPantry(save.pantry, action.dishId, action.star)
      if (!nextPantry) return null
      const me = save.shared?.me ?? 'local'
      return {
        ...save,
        pantry: nextPantry,
        tableDishes: {
          ...(save.tableDishes ?? {}),
          [action.tableKey]: { dishId: action.dishId, star: action.star, from: me },
        },
      }
    }
    case 'eatTableDish': {
      const dish = save.tableDishes?.[action.tableKey]
      if (!dish) return null
      const me = save.shared?.me ?? 'local'
      const shared = dish.from !== me
      const today = dayKey(now)
      const awardGem = shared && save.lastSharedMealDay !== today
      const tableDishes = { ...(save.tableDishes ?? {}) }
      delete tableDishes[action.tableKey]
      return {
        ...save,
        tableDishes,
        lastSharedMealDay: awardGem ? today : save.lastSharedMealDay,
        foodBuffs: pushFoodBuff(save.foodBuffs, dish.dishId, dish.star, shared, now),
        inventory: awardGem ? addResources(save.inventory, { heartGems: 1 }) : save.inventory,
      }
    }
  }
}
