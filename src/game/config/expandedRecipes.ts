/**
 * Step L: expanded recipe chains for existing workstations (Sawmill, Kiln, Deep Quarry,
 * Composter, Fish Hatchery, Seed Mill) + Sell Goods Shell Coin values.
 * Kept separate so parity tests for 001..010 remain 100% untouched;
 * `migration.test.ts` compares this module directly with 011_expanded_recipes.sql.
 * Strictly zero mangoes, zero ampalaya, zero string beans, and zero emojis.
 */
import type { Cost, Resource } from './economy.ts'

export interface ExpandedRecipeDef {
  label: string
  station: 'sawmill' | 'kiln' | 'quarry' | 'composter' | 'hatchery' | 'seed_mill'
  input: Cost
  output: Cost
  seconds: number
  /** Minimum station instance level required to queue this recipe */
  minLevel?: number
}

export const EXPANDED_RECIPES: Record<string, ExpandedRecipeDef> = {
  // Sawmill
  saw_chips: { label: 'Wood Chips', station: 'sawmill', input: { wood: 12 }, output: { woodChips: 6 }, seconds: 25 },
  saw_bamboo_slats: { label: 'Bamboo Slats', station: 'sawmill', input: { wood: 8 }, output: { bambooSlats: 3 }, seconds: 35 },
  saw_stakes: { label: 'Wooden Stakes', station: 'sawmill', input: { wood: 6 }, output: { woodenStakes: 4 }, seconds: 25 },
  saw_crate: { label: 'Shipping Crate', station: 'sawmill', input: { planks: 4, sturdyRope: 2 }, output: { shippingCrate: 1 }, seconds: 60 },
  // Kiln
  kiln_charcoal: { label: 'Charcoal', station: 'kiln', input: { wood: 8 }, output: { charcoal: 4 }, seconds: 30 },
  kiln_bricks: { label: 'Fired Bricks', station: 'kiln', input: { clay: 6 }, output: { firedBricks: 3 }, seconds: 45 },
  kiln_pot: { label: 'Ceramic Pots', station: 'kiln', input: { clay: 4, stone: 2 }, output: { ceramicPot: 2 }, seconds: 45 },
  kiln_cobble: { label: 'Smooth Cobble', station: 'kiln', input: { stone: 6, charcoal: 2 }, output: { smoothCobble: 2 }, seconds: 40 },
  // Deep Quarry
  quarry_dredge: { label: 'Clay & Stone Dredge', station: 'quarry', input: { wood: 4, sturdyRope: 1 }, output: { clay: 12, stone: 8 }, seconds: 50 },
  quarry_iron_vein: { label: 'Deep Iron Vein', station: 'quarry', input: { planks: 1, charcoal: 2 }, output: { ironOre: 10, stone: 6 }, seconds: 60, minLevel: 2 },
  quarry_basalt_bore: { label: 'Basalt Core Bore', station: 'quarry', input: { planks: 2, charcoal: 2 }, output: { obsidian: 6, crystal: 4 }, seconds: 90, minLevel: 3 },
  // Composter
  compost_mulch: { label: 'Rich Mulch', station: 'composter', input: { woodChips: 6, berries: 4 }, output: { richMulch: 3 }, seconds: 45 },
  compost_super: { label: 'Super Fertilizer', station: 'composter', input: { compost: 2, charcoal: 1 }, output: { superFertilizer: 2 }, seconds: 90 },
  // Fish Hatchery
  fry_lagoon: { label: 'Lagoon Fry', station: 'hatchery', input: { wheat: 3, berryJam: 2 }, output: { lagoonFry: 2 }, seconds: 60 },
  fry_golden: { label: 'Golden Fry', station: 'hatchery', input: { wheat: 4, truffle: 2, coconutSyrup: 1 }, output: { goldenFry: 1 }, seconds: 150, minLevel: 3 },
  // Seed Mill
  mill_flour: { label: 'Fine Flour', station: 'seed_mill', input: { wheat: 4 }, output: { flour: 3 }, seconds: 30 },
  mill_animal_feed: { label: 'Mixed Animal Feed', station: 'seed_mill', input: { wheat: 3, carrot: 2, potato: 2 }, output: { animalFeed: 5 }, seconds: 45 },
  mill_wildflowers: { label: 'Wildflower Seeds', station: 'seed_mill', input: { berries: 4, wheatSeeds: 2 }, output: { wildflowerSeeds: 3 }, seconds: 35 },
}

export const EXPANDED_RECIPE_IDS = Object.keys(EXPANDED_RECIPES)

/** Goods sellable directly for Shell Coins in the Seed Mill / Sell Goods section. */
export const SELLABLE_GOODS: Partial<Record<Resource, number>> = {
  shippingCrate: 85,
  ceramicPot: 45,
  berryJam: 35,
  coconutSyrup: 38,
  pickledCarrots: 30,
  saltedFish: 42,
  countryBread: 25,
  goldenScone: 50,
  islandHash: 75,
  berryTart: 90,
  truffleFlatbread: 110,
  curedLeather: 95,
  beefJerky: 48,
  smokedBacon: 50,
  smokedPoultry: 44,
}

export const SELLABLE_GOOD_IDS = Object.keys(SELLABLE_GOODS) as Resource[]
