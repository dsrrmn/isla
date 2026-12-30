/**
 * Step K: Tinker Raccoon station-manager helper, 6 new upgradeable workstations,
 * 17 crafting/brewing recipes, and 4 gourmet dishes.
 * Kept separate from Step F/I configs so 005/008 parity tests stay untouched;
 * `migration.test.ts` compares this module directly with 010_tinker_and_workstations.sql.
 * Strictly zero mangoes, zero ampalaya, zero string beans, and zero emojis.
 */
import type { Cost } from './economy.ts'
import type { DishDef } from './cooking.ts'

export const TINKER_RACCOON = {
  id: 'tinker_raccoon',
  name: 'Tinker Raccoon',
  role: 'Station Manager',
  perkLabel: 'Auto-collects finished crafts and queues pinned Auto-Recipes.',
  hire: { planks: 25, cutStone: 20, wood: 30 } as Cost,
  upgrade: (level: number): Cost => ({ planks: 10 * level, cutStone: 8 * level }),
  maxLevel: 5,
  /** Passive crafting speed bonus on stations Tinker Raccoon services (Lv.1..5) */
  speedBonus: [0.1, 0.15, 0.2, 0.25, 0.3],
  /** Walk speed multiplier (Lv.1..5) */
  walkMult: [1.0, 1.15, 1.3, 1.45, 1.65],
  /** Servicing interval in seconds (Lv.1..5) */
  cycleSeconds: [6, 5, 4, 3, 2],
} as const

export type WorkstationId =
  | 'dairy_press'
  | 'preserves_barrel'
  | 'brewing_bar'
  | 'loom'
  | 'glassblower'
  | 'foundry'
  | 'smokehouse'

export interface WorkstationDef {
  name: string
  description: string
  stationType: WorkstationId
  w: 1 | 2
  h: 1 | 2
  cozy: number
  cost: Cost
}

export const WORKSTATIONS: Record<WorkstationId, WorkstationDef> = {
  dairy_press: {
    name: 'Dairy Press',
    description: 'Churns fresh Milk into Butter and Aged Cheese.',
    stationType: 'dairy_press',
    w: 1,
    h: 1,
    cozy: 6,
    cost: { planks: 14, cutStone: 8 } as Cost,
  },
  preserves_barrel: {
    name: 'Preserves Barrel',
    description: 'Turns berries, coconuts, carrots, and fish into pantry goods.',
    stationType: 'preserves_barrel',
    w: 1,
    h: 1,
    cozy: 6,
    cost: { planks: 12, wood: 16, stone: 4 } as Cost,
  },
  brewing_bar: {
    name: 'Brewing Bar',
    description: 'Crafts tropical coffee, tea, fizz, and spiced milk drinks.',
    stationType: 'brewing_bar',
    w: 2,
    h: 1,
    cozy: 10,
    cost: { planks: 18, cutStone: 10, wood: 10 } as Cost,
  },
  loom: {
    name: 'Loom',
    description: 'Weaves Wheat into Woven Cloth and Bamboo into Sturdy Rope.',
    stationType: 'loom',
    w: 2,
    h: 1,
    cozy: 8,
    cost: { planks: 16, wood: 20 } as Cost,
  },
  glassblower: {
    name: 'Glassblower',
    description: 'Kilns Stone and Wood into Glass Panes and Starlight Glass.',
    stationType: 'glassblower',
    w: 2,
    h: 1,
    cozy: 10,
    cost: { cutStone: 18, clay: 8, planks: 10 } as Cost,
  },
  foundry: {
    name: 'Metal Foundry',
    description: 'Smelts Iron Ore into Ingots, Iron Nails, and Forged Steel.',
    stationType: 'foundry',
    w: 2,
    h: 1,
    cozy: 12,
    cost: { cutStone: 22, ironOre: 8, wood: 14 } as Cost,
  },
  smokehouse: {
    name: 'Smokehouse',
    description: 'Smokes cuts into jerky, bacon, poultry, and cured leather.',
    stationType: 'smokehouse',
    w: 2,
    h: 1,
    cozy: 10,
    cost: { planks: 18, cutStone: 12, wood: 16 } as Cost,
  },
}

export const WORKSTATION_IDS = Object.keys(WORKSTATIONS) as WorkstationId[]

export interface WorkstationRecipeDef {
  label: string
  station: WorkstationId
  input: Cost
  output: Cost
  seconds: number
}

export const WORKSTATION_RECIPES: Record<string, WorkstationRecipeDef> = {
  // Dairy Press
  press_butter: { label: 'Butter', station: 'dairy_press', input: { milk: 2 }, output: { butter: 1 }, seconds: 45 },
  press_cheese: { label: 'Aged Cheese', station: 'dairy_press', input: { milk: 3 }, output: { agedCheese: 1 }, seconds: 90 },
  // Preserves Barrel
  preserve_jam: { label: 'Berry Jam', station: 'preserves_barrel', input: { berries: 4 }, output: { berryJam: 1 }, seconds: 60 },
  preserve_syrup: { label: 'Coconut Syrup', station: 'preserves_barrel', input: { coconuts: 4 }, output: { coconutSyrup: 1 }, seconds: 60 },
  preserve_carrots: { label: 'Pickled Carrots', station: 'preserves_barrel', input: { carrot: 4 }, output: { pickledCarrots: 1 }, seconds: 60 },
  preserve_fish: { label: 'Salted Fish', station: 'preserves_barrel', input: { fish: 3, stone: 1 }, output: { saltedFish: 1 }, seconds: 75 },
  // Brewing Bar
  brew_coffee: { label: 'Iced Coconut Coffee', station: 'brewing_bar', input: { coconuts: 2, milk: 1 }, output: { coconutCoffee: 1 }, seconds: 45 },
  brew_tea: { label: 'Berry Tea', station: 'brewing_bar', input: { berries: 3, coconutSyrup: 1 }, output: { berryTea: 1 }, seconds: 45 },
  brew_fizz: { label: 'Melon Fizz', station: 'brewing_bar', input: { melonSlice: 3, berryJam: 1 }, output: { melonFizz: 1 }, seconds: 60 },
  brew_spiced_milk: { label: 'Spiced Milk', station: 'brewing_bar', input: { milk: 2, coconutSyrup: 1 }, output: { spicedMilk: 1 }, seconds: 45 },
  // Loom
  weave_cloth: { label: 'Woven Cloth', station: 'loom', input: { wheat: 6 }, output: { wovenCloth: 2 }, seconds: 45 },
  weave_rope: { label: 'Sturdy Rope', station: 'loom', input: { wood: 6 }, output: { sturdyRope: 2 }, seconds: 45 },
  // Glassblower
  blow_panes: { label: 'Glass Panes', station: 'glassblower', input: { stone: 8, wood: 4 }, output: { glassPane: 2 }, seconds: 60 },
  blow_starlight: { label: 'Starlight Glass', station: 'glassblower', input: { clay: 6, glassPane: 2 }, output: { starlightGlass: 1 }, seconds: 180 },
  // Metal Foundry
  smelt_ingots: { label: 'Iron Ingots', station: 'foundry', input: { ironOre: 6, wood: 4 }, output: { ironIngot: 2 }, seconds: 75 },
  forge_nails: { label: 'Iron Nails', station: 'foundry', input: { ironIngot: 2 }, output: { ironNails: 4 }, seconds: 45 },
  forge_steel: { label: 'Forged Steel', station: 'foundry', input: { ironIngot: 4, stone: 4 }, output: { forgedSteel: 1 }, seconds: 180 },
  // Smokehouse (Step O)
  smoke_jerky: { label: 'Beef Jerky', station: 'smokehouse', input: { rawBeef: 2, charcoal: 1 }, output: { beefJerky: 2 }, seconds: 60 },
  smoke_bacon: { label: 'Smoked Bacon', station: 'smokehouse', input: { rawPork: 2, charcoal: 1 }, output: { smokedBacon: 2 }, seconds: 60 },
  smoke_poultry: { label: 'Smoked Poultry', station: 'smokehouse', input: { rawPoultry: 2, wood: 1 }, output: { smokedPoultry: 2 }, seconds: 50 },
  cure_leather: { label: 'Cured Leather', station: 'smokehouse', input: { leather: 2, sturdyRope: 1 }, output: { curedLeather: 1 }, seconds: 75 },
}

export const WORKSTATION_RECIPE_IDS = Object.keys(WORKSTATION_RECIPES)

/** 4 new gourmet dishes (strictly zero mangoes, zero ampalaya, zero string beans). */
export const GOURMET_DISHES: readonly (Omit<DishDef, 'icon'> & { icon: string })[] = [
  {
    id: 'cheesy_potatoes',
    name: 'Cheesy Baked Potatoes',
    category: 'Skewers & Mains',
    icon: 'food_cheesy_potatoes',
    cost: { potato: 3, agedCheese: 1, butter: 1 },
    minutes: 25,
    buffLabel: '+35% double-drop chance',
    effects: [{ kind: 'doubleDrop', bonus: 0.35 }],
    coins: 125,
  },
  {
    id: 'garlic_butter_bread',
    name: 'Garlic Butter Bread',
    category: 'Baked Goods',
    icon: 'food_garlic_butter_bread',
    cost: { flour: 2, butter: 1, egg: 1 },
    minutes: 25,
    buffLabel: '+25% station craft speed',
    effects: [{ kind: 'craftSpeed', bonus: 0.25 }],
    coins: 110,
  },
  {
    id: 'truffle_cheese_tart',
    name: 'Truffle Cheese Tart',
    category: 'Baked Goods',
    icon: 'food_truffle_cheese_tart',
    cost: { flour: 2, truffle: 1, agedCheese: 1, butter: 1 },
    minutes: 25,
    buffLabel: '2x manual harvest yield',
    effects: [{ kind: 'manualYield', bonus: 1.0 }],
    coins: 160,
  },
  {
    id: 'creamy_fish_chowder',
    name: 'Creamy Fish Chowder',
    category: 'Soups & Stews',
    icon: 'food_creamy_fish_chowder',
    cost: { fishLagoonCarp: 2, potato: 2, milk: 1, butter: 1 },
    minutes: 25,
    buffLabel: '+35% swing & +20% crit ring',
    effects: [
      { kind: 'swingSpeed', bonus: 0.35 },
      { kind: 'critWindow', bonus: 0.2 },
    ],
    coins: 155,
  },
  // Step O meat dishes (strictly zero mangoes, zero ampalaya, zero string beans)
  {
    id: 'adobo',
    name: 'Island Chicken Adobo',
    category: 'Skewers & Mains',
    icon: 'dish_adobo',
    cost: { rawPoultry: 2, charcoal: 1, wood: 1 },
    minutes: 25,
    buffLabel: '+30% swing & +20% yield',
    effects: [
      { kind: 'swingSpeed', bonus: 0.3 },
      { kind: 'manualYield', bonus: 0.2 },
    ],
    coins: 145,
  },
  {
    id: 'sisig',
    name: 'Sizzling Pork Sisig',
    category: 'Skewers & Mains',
    icon: 'dish_sisig',
    cost: { rawPork: 2, egg: 1, butter: 1 },
    minutes: 25,
    buffLabel: '+35% crit yield & +20% speed',
    effects: [
      { kind: 'critYield', bonus: 0.35 },
      { kind: 'moveSpeed', bonus: 0.2 },
    ],
    coins: 155,
  },
  {
    id: 'beef_stew',
    name: 'Hearty Beef Stew',
    category: 'Soups & Stews',
    icon: 'dish_beef_stew',
    cost: { rawBeef: 2, potato: 2, carrot: 2 },
    minutes: 25,
    buffLabel: '+40% double-drop chance',
    effects: [{ kind: 'doubleDrop', bonus: 0.4 }],
    coins: 165,
  },
  {
    id: 'bacon_eggs',
    name: 'Bacon & Egg Platter',
    category: 'Skewers & Mains',
    icon: 'dish_bacon_eggs',
    cost: { smokedBacon: 2, egg: 2, butter: 1 },
    minutes: 25,
    buffLabel: '+30% helper & station speed',
    effects: [
      { kind: 'helperSpeed', bonus: 0.3 },
      { kind: 'craftSpeed', bonus: 0.3 },
    ],
    coins: 160,
  },
]
