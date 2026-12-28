/**
 * Step F: craftable production buildings, workstation recipes, animal shelters, bakery meals,
 * buffs, and Shell Coins. `npm test` compares these with 005_production_buildings.sql.
 * Strictly zero mangoes and zero emojis anywhere.
 */
import type { Cost, Resource } from './economy.ts'
import type { AnimalKind } from './farming.ts'

export type ProductionGroup = 'station' | 'landmark'
export type ProductionStationType =
  | 'quarry'
  | 'composter'
  | 'hatchery'
  | 'seed_mill'
  | 'bakery'
  | 'barn'
  | 'coop'

export interface ProductionBuildingDef {
  name: string
  description: string
  group: ProductionGroup
  stationType: ProductionStationType
  w: 1 | 2
  h: 1 | 2
  cozy: number
  cost: Cost
  /** radius in tiles for Animal Barn / Chicken Coop auto-feeding and drop collection */
  shelterRange?: number
}

export const PRODUCTION_BUILDINGS = {
  deep_quarry: {
    name: 'Deep Quarry',
    description: 'Load timber beams and fuel to excavate Stone plus Clay or Iron Ore.',
    group: 'landmark',
    stationType: 'quarry',
    w: 2,
    h: 2,
    cozy: 10,
    cost: { planks: 20, wood: 15 } as Cost,
  },
  composter: {
    name: 'Composter',
    description: 'Turns spare seeds and crops into Rich Compost to boost growth.',
    group: 'station',
    stationType: 'composter',
    w: 1,
    h: 1,
    cozy: 4,
    cost: { wood: 10, planks: 4 } as Cost,
  },
  fish_hatchery: {
    name: 'Fish Hatchery',
    description: 'Breeds Fish Fry from wheat or seeds to restock depleted reefs.',
    group: 'station',
    stationType: 'hatchery',
    w: 2,
    h: 1,
    cozy: 8,
    cost: { planks: 12, cutStone: 8 } as Cost,
  },
  animal_barn: {
    name: 'Animal Barn',
    description: 'Feed trough and Milk/Truffle bin for nearby Cows and Pigs.',
    group: 'landmark',
    stationType: 'barn',
    w: 2,
    h: 2,
    cozy: 14,
    cost: { planks: 25, cutStone: 15, wood: 20 } as Cost,
    shelterRange: 6,
  },
  chicken_coop: {
    name: 'Chicken Coop',
    description: 'Seed feeder and Egg Nest Box for nearby Chickens.',
    group: 'landmark',
    stationType: 'coop',
    w: 2,
    h: 2,
    cozy: 12,
    cost: { planks: 18, wood: 10, cutStone: 8 } as Cost,
    shelterRange: 6,
  },
  seed_mill: {
    name: 'Seed Mill & Silo',
    description: 'Mills harvested Wheat, Pumpkins, and Melons into extra seeds.',
    group: 'station',
    stationType: 'seed_mill',
    w: 2,
    h: 2,
    cozy: 10,
    cost: { planks: 16, cutStone: 12 } as Cost,
  },
  bakery: {
    name: 'Brick Oven',
    description: 'Bakes farm produce into hearty Island Meals for buffs or Shell Coins.',
    group: 'station',
    stationType: 'bakery',
    w: 2,
    h: 1,
    cozy: 10,
    cost: { cutStone: 14, planks: 10, wood: 8 } as Cost,
  },
} satisfies Record<string, ProductionBuildingDef>

export type ProductionBuildingId = keyof typeof PRODUCTION_BUILDINGS
export const PRODUCTION_BUILDING_IDS = Object.keys(PRODUCTION_BUILDINGS) as ProductionBuildingId[]

export const isProductionBuilding = (id: string): id is ProductionBuildingId =>
  Object.hasOwn(PRODUCTION_BUILDINGS, id)

export interface ProductionRecipe {
  label: string
  station: ProductionStationType
  input: Cost
  output: Cost
  seconds: number
  /** alternating bonus drop paid out on claim (Deep Quarry Clay / Iron Ore) */
  bonusPool?: Cost[]
}

export const PRODUCTION_RECIPES = {
  quarry_excavate: {
    label: 'Excavate Stone',
    station: 'quarry',
    input: { planks: 4, wood: 8 } as Cost,
    output: { stone: 12 } as Cost,
    seconds: 30,
    bonusPool: [{ clay: 2 }, { ironOre: 2 }],
  },
  compost_seeds: {
    label: 'Seed Compost',
    station: 'composter',
    input: { wheatSeeds: 3 } as Cost,
    output: { compost: 1 } as Cost,
    seconds: 15,
  },
  compost_wheat: {
    label: 'Wheat Compost',
    station: 'composter',
    input: { wheat: 2 } as Cost,
    output: { compost: 1 } as Cost,
    seconds: 15,
  },
  compost_carrot: {
    label: 'Carrot Compost',
    station: 'composter',
    input: { carrot: 2 } as Cost,
    output: { compost: 2 } as Cost,
    seconds: 20,
  },
  compost_potato: {
    label: 'Potato Compost',
    station: 'composter',
    input: { potato: 2 } as Cost,
    output: { compost: 2 } as Cost,
    seconds: 20,
  },
  fry_wheat: {
    label: 'Breed Fry (Wheat)',
    station: 'hatchery',
    input: { wheat: 2 } as Cost,
    output: { fishFry: 2 } as Cost,
    seconds: 20,
  },
  fry_seeds: {
    label: 'Breed Fry (Seeds)',
    station: 'hatchery',
    input: { wheatSeeds: 3 } as Cost,
    output: { fishFry: 1 } as Cost,
    seconds: 15,
  },
  mill_wheat: {
    label: 'Mill Wheat',
    station: 'seed_mill',
    input: { wheat: 1 } as Cost,
    output: { wheatSeeds: 3 } as Cost,
    seconds: 15,
  },
  mill_pumpkin: {
    label: 'Mill Pumpkin',
    station: 'seed_mill',
    input: { pumpkin: 1 } as Cost,
    output: { pumpkinSeeds: 5 } as Cost,
    seconds: 20,
  },
  mill_melon: {
    label: 'Mill Melon Slice',
    station: 'seed_mill',
    input: { melonSlice: 1 } as Cost,
    output: { melonSeeds: 2 } as Cost,
    seconds: 15,
  },
  bake_bread: {
    label: 'Country Bread',
    station: 'bakery',
    input: { wheat: 3 } as Cost,
    output: { countryBread: 1 } as Cost,
    seconds: 20,
  },
  bake_scone: {
    label: 'Golden Scone',
    station: 'bakery',
    input: { wheat: 2, milk: 1, egg: 1 } as Cost,
    output: { goldenScone: 1 } as Cost,
    seconds: 25,
  },
  bake_hash: {
    label: 'Island Hash',
    station: 'bakery',
    input: { potato: 2, egg: 1, truffle: 1 } as Cost,
    output: { islandHash: 1 } as Cost,
    seconds: 30,
  },
  bake_tart: {
    label: 'Berry Coconut Tart',
    station: 'bakery',
    input: { wheat: 2, berries: 2, coconuts: 2 } as Cost,
    output: { berryTart: 1 } as Cost,
    seconds: 30,
  },
  bake_flatbread: {
    label: 'Truffle Flatbread',
    station: 'bakery',
    input: { wheat: 2, milk: 1, truffle: 2 } as Cost,
    output: { truffleFlatbread: 1 } as Cost,
    seconds: 35,
  },
} satisfies Record<string, ProductionRecipe>

export type ProductionRecipeId = keyof typeof PRODUCTION_RECIPES
export const PRODUCTION_RECIPE_IDS = Object.keys(PRODUCTION_RECIPES) as ProductionRecipeId[]

/** Queue slots shared per production station type. */
export const PRODUCTION_SLOTS = 2

export const BUFF_IDS = ['growth', 'swing', 'crit', 'drops'] as const
export type BuffId = (typeof BUFF_IDS)[number]

export const BUFF_MS = 15 * 60_000

export const BUFF_META: Record<BuffId, { label: string; short: string; icon: string }> = {
  growth: { label: '+35% crop growth', short: 'GROW', icon: 'icon_buff_growth' },
  swing: { label: '+30% swing speed', short: 'FAST', icon: 'icon_buff_swing' },
  crit: { label: '+30% wider crit ring', short: 'CRIT', icon: 'icon_buff_crit' },
  drops: { label: '+50% extra drops', short: 'DROP', icon: 'icon_buff_drops' },
}

export const BUFF_GROWTH_MULT = 1.35
export const BUFF_SWING_MULT = 1.3
export const BUFF_CRIT_MULT = 1.3
export const BUFF_DROPS_MULT = 1.5

export interface MealDef {
  name: string
  resource: Resource
  buffs: BuffId[]
  buffLabel: string
  coins: number
}

export const BAKERY_MEALS = {
  countryBread: {
    name: 'Country Bread',
    resource: 'countryBread',
    buffs: ['growth'],
    buffLabel: '+35% crop growth (15m)',
    coins: 25,
  },
  goldenScone: {
    name: 'Golden Scone',
    resource: 'goldenScone',
    buffs: ['swing'],
    buffLabel: '+30% swing speed (15m)',
    coins: 50,
  },
  islandHash: {
    name: 'Island Hash',
    resource: 'islandHash',
    buffs: ['crit'],
    buffLabel: '+30% wider crit ring (15m)',
    coins: 75,
  },
  berryTart: {
    name: 'Berry Coconut Tart',
    resource: 'berryTart',
    buffs: ['drops'],
    buffLabel: '+50% extra drops (15m)',
    coins: 90,
  },
  truffleFlatbread: {
    name: 'Truffle Flatbread',
    resource: 'truffleFlatbread',
    buffs: ['swing', 'crit'],
    buffLabel: '+30% swing & crit ring (15m)',
    coins: 110,
  },
} satisfies Partial<Record<Resource, MealDef>>

export type MealId = keyof typeof BAKERY_MEALS
export const MEAL_IDS = Object.keys(BAKERY_MEALS) as MealId[]

export const SHELTER_FEED: Record<'barn' | 'coop', { kinds: AnimalKind[]; feeds: Resource[]; range: number }> = {
  barn: { kinds: ['cow', 'pig'], feeds: ['wheat', 'carrot', 'potato'], range: 6 },
  coop: { kinds: ['chicken'], feeds: ['wheatSeeds', 'pumpkinSeeds', 'melonSeeds'], range: 6 },
}

export const ANIMAL_NAME_MAX = 18

/** Extra drops when breaking natural nodes so Bakery & Quarry stay self-sustaining. */
export const NODE_BONUS_DROP: Partial<Record<string, Cost>> = {
  palm: { coconuts: 1 },
  berry_bush: { berries: 1 },
  clay_bank: { clay: 1 },
  iron_cave: { ironOre: 1 },
}
