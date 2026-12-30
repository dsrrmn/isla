/**
 * Step I: in-depth Cooking Recipe Book (14 dishes across 4 categories),
 * mastery tracking, Star-Quality dishes, and two-player dish sharing bonuses.
 * Strictly zero mangoes, zero ampalaya, and zero string beans. Zero emojis.
 */
import type { Cost } from './economy.ts'

export const DISH_CATEGORIES = [
  'Skewers & Mains',
  'Soups & Stews',
  'Baked Goods',
  'Drinks & Sweets',
] as const
export type DishCategory = (typeof DISH_CATEGORIES)[number]

export type FoodBuffKind =
  | 'swingSpeed'
  | 'critWindow'
  | 'critYield'
  | 'doubleDrop'
  | 'manualYield'
  | 'moveSpeed'
  | 'helperSpeed'
  | 'craftSpeed'
  | 'growthSpeed'
  | 'cozyBonus'

export interface DishBuffEffect {
  kind: FoodBuffKind
  /** e.g. 0.25 means +25%, 1.0 means 2x */
  bonus: number
}

export interface DishDef {
  id: string
  name: string
  category: DishCategory
  icon:
    | 'food_tide_skewers'
    | 'food_garlic_fish'
    | 'food_truffle_pasta'
    | 'food_egg_omelette'
    | 'food_potato_stew'
    | 'food_pumpkin_pie'
    | 'food_berry_broth'
    | 'food_country_loaf'
    | 'food_berry_tart'
    | 'food_coconut_pie'
    | 'food_herb_flatbread'
    | 'food_melon_cooler'
    | 'food_coconut_coffee'
    | 'food_halo_halo'
    | 'dish_chicken_pastil'
    | 'dish_fried_chicken'
    | 'dish_coconut_chicken'
    | 'dish_cheesy_chicken'
    | 'dish_truffle_roast'
  cost: Cost
  minutes: number
  buffLabel: string
  effects: DishBuffEffect[]
  coins: number
}

export const DISHES: readonly DishDef[] = [
  // Skewers & Mains
  {
    id: 'tide_skewers',
    name: 'Grilled Tide Skewers',
    category: 'Skewers & Mains',
    icon: 'food_tide_skewers',
    cost: { saltedFish: 1, charcoal: 1 },
    minutes: 15,
    buffLabel: '+20% swing speed',
    effects: [{ kind: 'swingSpeed', bonus: 0.2 }],
    coins: 45,
  },
  {
    id: 'garlic_fish',
    name: 'Garlic Butter Fish',
    category: 'Skewers & Mains',
    icon: 'food_garlic_fish',
    cost: { fishLagoonCarp: 1, butter: 1, charcoal: 1 },
    minutes: 20,
    buffLabel: '+30% swing & +15% crit ring',
    effects: [
      { kind: 'swingSpeed', bonus: 0.3 },
      { kind: 'critWindow', bonus: 0.15 },
    ],
    coins: 85,
  },
  {
    id: 'truffle_pasta',
    name: 'Truffle Cream Pasta',
    category: 'Skewers & Mains',
    icon: 'food_truffle_pasta',
    cost: { flour: 2, butter: 1, truffle: 1, egg: 1 },
    minutes: 15,
    buffLabel: '2x manual harvest yield',
    effects: [{ kind: 'manualYield', bonus: 1.0 }],
    coins: 120,
  },
  {
    id: 'egg_omelette',
    name: 'Savory Egg Omelette',
    category: 'Skewers & Mains',
    icon: 'food_egg_omelette',
    cost: { egg: 2, agedCheese: 1, pickledCarrots: 1 },
    minutes: 15,
    buffLabel: '+25% movement speed',
    effects: [{ kind: 'moveSpeed', bonus: 0.25 }],
    coins: 65,
  },
  // Soups & Stews
  {
    id: 'potato_stew',
    name: 'Hearty Potato Stew',
    category: 'Soups & Stews',
    icon: 'food_potato_stew',
    cost: { potato: 2, pickledCarrots: 1, butter: 1 },
    minutes: 20,
    buffLabel: '+25% double-drop chance',
    effects: [{ kind: 'doubleDrop', bonus: 0.25 }],
    coins: 75,
  },
  {
    id: 'pumpkin_pie',
    name: 'Pumpkin Pot Pie',
    category: 'Soups & Stews',
    icon: 'food_pumpkin_pie',
    cost: { pumpkin: 1, flour: 2, butter: 1, egg: 1 },
    minutes: 25,
    buffLabel: '+35% helper gather speed',
    effects: [{ kind: 'helperSpeed', bonus: 0.35 }],
    coins: 105,
  },
  {
    id: 'berry_broth',
    name: 'Warm Berry Broth',
    category: 'Soups & Stews',
    icon: 'food_berry_broth',
    cost: { berryJam: 1, pickledCarrots: 1 },
    minutes: 15,
    buffLabel: '+20% crop growth speed',
    effects: [{ kind: 'growthSpeed', bonus: 0.2 }],
    coins: 50,
  },
  // Baked Goods
  {
    id: 'country_loaf',
    name: 'Country Loaf',
    category: 'Baked Goods',
    icon: 'food_country_loaf',
    cost: { flour: 2, butter: 1, egg: 1 },
    minutes: 15,
    buffLabel: '+15% crafting speed',
    effects: [{ kind: 'craftSpeed', bonus: 0.15 }],
    coins: 60,
  },
  {
    id: 'berry_tart',
    name: 'Berry Tart',
    category: 'Baked Goods',
    icon: 'food_berry_tart',
    cost: { berryJam: 1, flour: 2, egg: 1 },
    minutes: 20,
    buffLabel: '+20% crit harvest yield',
    effects: [{ kind: 'critYield', bonus: 0.2 }],
    coins: 80,
  },
  {
    id: 'coconut_pie',
    name: 'Sweet Coconut Pie',
    category: 'Baked Goods',
    icon: 'food_coconut_pie',
    cost: { coconutSyrup: 1, flour: 2, butter: 1, egg: 1 },
    minutes: 25,
    buffLabel: '+20% Cozy bonus',
    effects: [{ kind: 'cozyBonus', bonus: 0.2 }],
    coins: 130,
  },
  {
    id: 'herb_flatbread',
    name: 'Garden Herb Flatbread',
    category: 'Baked Goods',
    icon: 'food_herb_flatbread',
    cost: { flour: 2, potato: 1, truffle: 1 },
    minutes: 20,
    buffLabel: '+20% swing & +15% craft speed',
    effects: [
      { kind: 'swingSpeed', bonus: 0.2 },
      { kind: 'craftSpeed', bonus: 0.15 },
    ],
    coins: 95,
  },
  // Drinks & Sweets (strictly zero mangoes)
  {
    id: 'melon_cooler',
    name: 'Melon Cooler',
    category: 'Drinks & Sweets',
    icon: 'food_melon_cooler',
    cost: { melonSlice: 2, berryJam: 1 },
    minutes: 20,
    buffLabel: '+25% crop & sapling growth',
    effects: [{ kind: 'growthSpeed', bonus: 0.25 }],
    coins: 65,
  },
  {
    id: 'coconut_coffee',
    name: 'Iced Coconut Coffee',
    category: 'Drinks & Sweets',
    icon: 'food_coconut_coffee',
    cost: { coconutSyrup: 1, milk: 1, berryJam: 1 },
    minutes: 20,
    buffLabel: '+30% helper & station speed',
    effects: [
      { kind: 'helperSpeed', bonus: 0.3 },
      { kind: 'craftSpeed', bonus: 0.3 },
    ],
    coins: 85,
  },
  {
    id: 'halo_halo',
    name: 'Island Halo-Halo',
    category: 'Drinks & Sweets',
    icon: 'food_halo_halo',
    cost: { berryJam: 1, coconutSyrup: 1, milk: 1, melonSlice: 2 },
    minutes: 25,
    buffLabel: '+30% all drops & +25% crit ring',
    effects: [
      { kind: 'manualYield', bonus: 0.3 },
      { kind: 'critWindow', bonus: 0.25 },
    ],
    coins: 150,
  },
  // Chicken-focused dishes (strictly zero mangoes, zero ampalaya, zero string beans)
  {
    id: 'chicken_pastil',
    name: 'Chicken Pastil',
    category: 'Skewers & Mains',
    icon: 'dish_chicken_pastil',
    cost: { rawPoultry: 2, wheat: 2, charcoal: 1 },
    minutes: 25,
    buffLabel: '+25% speed & +20% growth',
    effects: [
      { kind: 'moveSpeed', bonus: 0.25 },
      { kind: 'growthSpeed', bonus: 0.2 },
    ],
    coins: 135,
  },
  {
    id: 'fried_chicken',
    name: 'Crispy Fried Chicken',
    category: 'Skewers & Mains',
    icon: 'dish_fried_chicken',
    cost: { rawPoultry: 2, flour: 2, egg: 1 },
    minutes: 25,
    buffLabel: '+35% swing & +15% crit ring',
    effects: [
      { kind: 'swingSpeed', bonus: 0.35 },
      { kind: 'critWindow', bonus: 0.15 },
    ],
    coins: 150,
  },
  {
    id: 'coconut_chicken',
    name: 'Coconut Chicken Curry',
    category: 'Skewers & Mains',
    icon: 'dish_coconut_chicken',
    cost: { rawPoultry: 2, coconuts: 2, potato: 1 },
    minutes: 25,
    buffLabel: '+35% double-drop chance',
    effects: [{ kind: 'doubleDrop', bonus: 0.35 }],
    coins: 145,
  },
  {
    id: 'cheesy_chicken',
    name: 'Cheesy Chicken Bake',
    category: 'Baked Goods',
    icon: 'dish_cheesy_chicken',
    cost: { smokedPoultry: 2, agedCheese: 1, butter: 1, wheat: 1 },
    minutes: 25,
    buffLabel: '+35% station craft speed',
    effects: [{ kind: 'craftSpeed', bonus: 0.35 }],
    coins: 165,
  },
  {
    id: 'truffle_roast',
    name: 'Truffle Roast Chicken',
    category: 'Skewers & Mains',
    icon: 'dish_truffle_roast',
    cost: { rawPoultry: 2, truffle: 1, butter: 1, charcoal: 1 },
    minutes: 25,
    buffLabel: '2x manual harvest yield',
    effects: [{ kind: 'manualYield', bonus: 1.0 }],
    coins: 195,
  },
]

export type DishId = (typeof DISHES)[number]['id']
export const DISH_BY_ID = Object.fromEntries(DISHES.map((d) => [d.id, d])) as Record<string, DishDef>

export const MAX_ACTIVE_FOOD_BUFFS = 2
export const STAR_DURATION_MULT = 1.35
export const STAR_COIN_MULT = 1.5
export const SHARED_DURATION_MULT = 1.5
export const SHARED_NOTE_MAX = 60

export function starChanceFor(stationLevel: number, together: boolean, mastery: number): number {
  const base = 0.08 + Math.max(0, stationLevel - 1) * 0.08 + (together ? 0.12 : 0) + Math.min(0.15, mastery * 0.02)
  return Math.min(0.85, base)
}
