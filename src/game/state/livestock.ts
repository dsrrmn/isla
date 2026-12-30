/**
 * Step O pure rules: Livestock Population Control (Butcher Bear), Retro Fridge chilled eating,
 * and Coffee Maker brewing & Together Mode partner bonus cup. Zero DOM or clock reads.
 * Strictly zero mangoes, zero ampalaya, zero string beans, and zero emojis.
 */
import type { Cost } from '../config/economy.ts'
import { MAX_ACTIVE_FOOD_BUFFS, STAR_DURATION_MULT, type DishDef } from '../config/cooking.ts'
import { ANIMAL_KINDS, type AnimalKind } from '../config/farming.ts'
import { isBaby, type Animal } from './farm.ts'
import { addResources, canAfford, type SaveData } from './rules.ts'
import type { ActiveFoodBuff } from './cooking.ts'

export interface LivestockCaps {
  cow: number
  chicken: number
  pig: number
}

export const DEFAULT_LIVESTOCK_CAPS: LivestockCaps = { cow: 4, chicken: 6, pig: 4 }
export const MIN_LIVESTOCK_CAP = 2
export const MAX_LIVESTOCK_CAP = 20

export const COFFEE_BREW_COST: Cost = { coconuts: 2, milk: 1 }
export const COFFEE_BUFF_MS = 15 * 60_000
export const CHILLED_DURATION_MULT = 1.15

export type CoffeeDrinkId = 'fresh_coffee' | 'americano' | 'caramel_macchiato'

export const FRESH_COFFEE_DISH: Omit<DishDef, 'icon'> & { icon: string } = {
  id: 'fresh_coffee',
  name: 'Fresh Island Coffee',
  category: 'Drinks & Sweets',
  icon: 'dish_fresh_coffee',
  cost: COFFEE_BREW_COST,
  minutes: 15,
  buffLabel: '+25% speed & +20% swing',
  effects: [
    { kind: 'moveSpeed', bonus: 0.25 },
    { kind: 'swingSpeed', bonus: 0.2 },
  ],
  coins: 45,
}

export const AMERICANO_DISH: Omit<DishDef, 'icon'> & { icon: string } = {
  id: 'americano',
  name: 'Americano',
  category: 'Drinks & Sweets',
  icon: 'dish_americano',
  cost: { coconuts: 2, charcoal: 1 },
  minutes: 15,
  buffLabel: '+30% swing & +15% speed',
  effects: [
    { kind: 'swingSpeed', bonus: 0.3 },
    { kind: 'moveSpeed', bonus: 0.15 },
  ],
  coins: 40,
}

export const CARAMEL_MACCHIATO_DISH: Omit<DishDef, 'icon'> & { icon: string } = {
  id: 'caramel_macchiato',
  name: 'Caramel Macchiato',
  category: 'Drinks & Sweets',
  icon: 'dish_caramel_macchiato',
  cost: { coconuts: 2, milk: 1, coconutSyrup: 1 },
  minutes: 20,
  buffLabel: '+30% speed, +20% crit & +20% helper',
  effects: [
    { kind: 'moveSpeed', bonus: 0.3 },
    { kind: 'critWindow', bonus: 0.2 },
    { kind: 'helperSpeed', bonus: 0.2 },
  ],
  coins: 75,
}

export const COFFEE_DRINKS = [
  FRESH_COFFEE_DISH,
  AMERICANO_DISH,
  CARAMEL_MACCHIATO_DISH,
] as const

export const COFFEE_DRINK_BY_ID: Record<CoffeeDrinkId, (typeof COFFEE_DRINKS)[number]> = {
  fresh_coffee: FRESH_COFFEE_DISH,
  americano: AMERICANO_DISH,
  caramel_macchiato: CARAMEL_MACCHIATO_DISH,
}

export const BUTCHER_DROPS: Record<AnimalKind, Cost> = {
  cow: { rawBeef: 2, leather: 1 },
  chicken: { rawPoultry: 2, feathers: 2 },
  pig: { rawPork: 2, leather: 1 },
}

export const BUTCHER_BONUS_ITEM: Record<AnimalKind, keyof Cost> = {
  cow: 'rawBeef',
  chicken: 'rawPoultry',
  pig: 'rawPork',
}

export type LivestockAction =
  | { type: 'setLivestockCaps'; caps: LivestockCaps }
  | { type: 'runButcherCycle' }
  | { type: 'eatDishChilled'; dishId: string; star: boolean }
  | { type: 'brewCoffee'; drink?: CoffeeDrinkId }
  | { type: 'claimCoffee' }

export const clampCap = (n: number): number =>
  Math.max(MIN_LIVESTOCK_CAP, Math.min(MAX_LIVESTOCK_CAP, Math.floor(n)))

/** Finds the oldest eligible unnamed (if protectNamed) adult surplus animal over cap. */
export function findSurplusAdult(
  save: SaveData,
  now: number,
  caps: LivestockCaps,
  protectNamed: boolean,
): { id: string; animal: Animal } | null {
  for (const kind of ANIMAL_KINDS) {
    const adults = Object.entries(save.animals ?? {})
      .filter(([, a]) => a.kind === kind && !isBaby(a, now))
      .sort(([idA, a], [idB, b]) => a.born - b.born || idA.localeCompare(idB))
    if (adults.length <= caps[kind]) continue
    const match = adults.find(([, a]) => !protectNamed || !a.name?.trim())
    if (match) return { id: match[0], animal: match[1] }
  }
  return null
}

function addBuff(list: ActiveFoodBuff[] | undefined, next: ActiveFoodBuff, now: number): ActiveFoodBuff[] {
  const active = (list ?? []).filter((b) => b.endsAt > now && b.dishId !== next.dishId)
  return [...active, next].slice(-MAX_ACTIVE_FOOD_BUFFS)
}

export function applyLivestockAction(
  save: SaveData,
  action: LivestockAction,
  now: number,
  dishLookup: (id: string) => DishDef | undefined,
): SaveData | null {
  switch (action.type) {
    case 'setLivestockCaps': {
      const caps: LivestockCaps = {
        cow: clampCap(action.caps.cow),
        chicken: clampCap(action.caps.chicken),
        pig: clampCap(action.caps.pig),
      }
      return { ...save, livestockCaps: caps }
    }
    case 'runButcherCycle': {
      const lvl = save.extraHelpers?.butcher_bear ?? 0
      if (!lvl || save.helperPerks?.butcherCull === false) return null
      const caps = save.livestockCaps ?? DEFAULT_LIVESTOCK_CAPS
      const protectNamed = save.helperPerks?.butcherProtectNamed !== false
      const target = findSurplusAdult(save, now, caps, protectNamed)
      if (!target) return null
      const nextAnimals = { ...save.animals }
      delete nextAnimals[target.id]
      const drops: Cost = { ...BUTCHER_DROPS[target.animal.kind] }
      // Deterministic bonus drop scaling (+10% per level; at Lv.1-5 uses timestamp bucket)
      const bonusKey = BUTCHER_BONUS_ITEM[target.animal.kind]
      const roll = Math.abs(Math.floor(now / 1000)) % 10
      if (roll < lvl) drops[bonusKey] = (drops[bonusKey] ?? 0) + 1
      return {
        ...save,
        animals: nextAnimals,
        inventory: addResources(save.inventory, drops),
      }
    }
    case 'eatDishChilled': {
      const def = dishLookup(action.dishId)
      if (!def) return null
      const slot = save.pantry?.[action.dishId]
      const field = action.star ? 'star' : 'normal'
      if (!slot || slot[field] < 1) return null
      const nextSlot = { ...slot, [field]: slot[field] - 1 }
      const nextPantry = { ...(save.pantry ?? {}) }
      if (nextSlot.normal + nextSlot.star <= 0) delete nextPantry[action.dishId]
      else nextPantry[action.dishId] = nextSlot
      const dur = def.minutes * 60_000 * (action.star ? STAR_DURATION_MULT : 1) * CHILLED_DURATION_MULT
      return {
        ...save,
        pantry: nextPantry,
        foodBuffs: addBuff(
          save.foodBuffs,
          { dishId: action.dishId, star: action.star, shared: false, endsAt: now + dur },
          now,
        ),
      }
    }
    case 'brewCoffee': {
      const drinkId: CoffeeDrinkId = action.drink ?? 'fresh_coffee'
      const drink = COFFEE_DRINK_BY_ID[drinkId]
      if (!drink || !canAfford(save.inventory, drink.cost)) return null
      return {
        ...save,
        inventory: addResources(save.inventory, drink.cost, -1),
        foodBuffs: addBuff(
          save.foodBuffs,
          { dishId: drink.id, star: false, shared: false, endsAt: now + drink.minutes * 60_000 },
          now,
        ),
        coffeeReady: save.shared?.together ? true : Boolean(save.coffeeReady),
        coffeeReadyDrink: save.shared?.together ? drink.id : (save.coffeeReadyDrink ?? null),
      }
    }
    case 'claimCoffee': {
      if (!save.coffeeReady) return null
      const drinkId: CoffeeDrinkId = (save.coffeeReadyDrink as CoffeeDrinkId) || 'fresh_coffee'
      const drink = COFFEE_DRINK_BY_ID[drinkId] ?? FRESH_COFFEE_DISH
      return {
        ...save,
        coffeeReady: false,
        coffeeReadyDrink: null,
        foodBuffs: addBuff(
          save.foodBuffs,
          { dishId: drink.id, star: false, shared: true, endsAt: now + drink.minutes * 60_000 },
          now,
        ),
      }
    }
  }
}
