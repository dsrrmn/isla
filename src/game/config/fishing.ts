/**
 * Step G: craftable fishing rods, bait recipes, fish catch loot table, Sunken Treasure,
 * and active casting/reel timings. `npm test` compares these with 006_fishing_rods.sql.
 * Strictly zero mangoes and zero emojis.
 */
import type { Cost, Resource } from './economy.ts'

export type FishingBiome = 'shallow' | 'pool' | 'pier' | 'deep'

export interface FishingRodDef {
  tier: 1 | 2 | 3 | 4
  name: string
  icon: 'rod_driftwood' | 'rod_bamboo' | 'rod_iron' | 'rod_starlight'
  perk: string
  cost: Cost
  /** multiplied into bite wait delay (smaller = faster bite) */
  waitMult: number
  /** multiplied into reel green & gold zone widths */
  windowMult: number
  /** whether this rod can cast into deep ocean tiles */
  deepWater: boolean
  /** base chance (0..1) of Sunken Treasure on a Perfect Catch */
  treasureChance: number
  /** rare fish weight multiplier */
  rareMult: number
}

export const FISHING_RODS: readonly FishingRodDef[] = [
  {
    tier: 1,
    name: 'Driftwood Rod',
    icon: 'rod_driftwood',
    perk: 'Casts into tide pools and shallow shores.',
    cost: { wood: 12, stone: 6 },
    waitMult: 1,
    windowMult: 1,
    deepWater: false,
    treasureChance: 0.15,
    rareMult: 1,
  },
  {
    tier: 2,
    name: 'Bamboo Rod',
    icon: 'rod_bamboo',
    perk: '-20% bite wait, +15% catch window, unlocks Coral Lagoon catches.',
    cost: { planks: 15, wood: 12 },
    waitMult: 0.8,
    windowMult: 1.15,
    deepWater: false,
    treasureChance: 0.22,
    rareMult: 1.35,
  },
  {
    tier: 3,
    name: 'Iron-Spool Rod',
    icon: 'rod_iron',
    perk: 'Deep Ocean casting and Repaired Pier bonus drops.',
    cost: { planks: 25, cutStone: 20 },
    waitMult: 0.72,
    windowMult: 1.25,
    deepWater: true,
    treasureChance: 0.3,
    rareMult: 1.75,
  },
  {
    tier: 4,
    name: 'Starlight Rod',
    icon: 'rod_starlight',
    perk: '-40% bite wait, +35% catch window, best rare fish & treasure odds.',
    cost: { planks: 40, cutStone: 30, ironOre: 10, clay: 6 },
    waitMult: 0.6,
    windowMult: 1.35,
    deepWater: true,
    treasureChance: 0.45,
    rareMult: 2.4,
  },
]

export const rodDef = (tier: number): FishingRodDef | undefined =>
  FISHING_RODS.find((r) => r.tier === tier)

export const BAIT_BATCH = 5
export const BAIT_WAIT_MULT = 0.65 // -35% wait time
export const BAIT_RARE_MULT = 1.8

export const BAIT_RECIPES = {
  bait_seeds: { name: 'Seed Bait', cost: { wheatSeeds: 3 } as Cost, output: { bait: BAIT_BATCH } as Cost },
  bait_berries: { name: 'Berry Bait', cost: { berries: 2 } as Cost, output: { bait: BAIT_BATCH } as Cost },
  bait_compost: { name: 'Compost Bait', cost: { compost: 1 } as Cost, output: { bait: BAIT_BATCH } as Cost },
} as const
export type BaitRecipeId = keyof typeof BAIT_RECIPES
export const BAIT_RECIPE_IDS = Object.keys(BAIT_RECIPES) as BaitRecipeId[]

export interface FishDef {
  key: Resource
  name: string
  icon: 'fish_tide' | 'fish_snapper' | 'fish_lagoon_carp' | 'fish_deep_tuna' | 'fish_lantern' | 'fish_golden_koi'
  coins: number
  minTier: 1 | 2 | 3 | 4
  biomes: FishingBiome[]
  nightOnly?: boolean
  rare?: boolean
  weight: number
}

export const FISH_SPECIES: readonly FishDef[] = [
  {
    key: 'fish',
    name: 'Tide Fish',
    icon: 'fish_tide',
    coins: 12,
    minTier: 1,
    biomes: ['shallow', 'pool', 'pier', 'deep'],
    weight: 60,
  },
  {
    key: 'fishSnapper',
    name: 'Coral Snapper',
    icon: 'fish_snapper',
    coins: 24,
    minTier: 2,
    biomes: ['shallow', 'pool', 'pier'],
    rare: true,
    weight: 28,
  },
  {
    key: 'fishLagoonCarp',
    name: 'Lagoon Carp',
    icon: 'fish_lagoon_carp',
    coins: 32,
    minTier: 2,
    biomes: ['pool', 'pier'],
    rare: true,
    weight: 22,
  },
  {
    key: 'fishDeepTuna',
    name: 'Deep Tuna',
    icon: 'fish_deep_tuna',
    coins: 55,
    minTier: 3,
    biomes: ['deep', 'pier'],
    rare: true,
    weight: 24,
  },
  {
    key: 'fishLantern',
    name: 'Lantern Fish',
    icon: 'fish_lantern',
    coins: 70,
    minTier: 1,
    biomes: ['shallow', 'pool', 'pier', 'deep'],
    nightOnly: true,
    rare: true,
    weight: 18,
  },
  {
    key: 'fishGoldenKoi',
    name: 'Golden Koi',
    icon: 'fish_golden_koi',
    coins: 120,
    minTier: 2,
    biomes: ['pool', 'pier', 'deep'],
    rare: true,
    weight: 6,
  },
]

export const FISH_BY_KEY = Object.fromEntries(FISH_SPECIES.map((f) => [f.key, f])) as Record<string, FishDef>

export const FISHING_TIMING = {
  /** base randomized bite wait window in seconds */
  waitMin: 2.0,
  waitMax: 5.0,
  /** open water is slightly slower than stocked pools/piers */
  openWaterMult: 1.25,
  poolMult: 0.85,
  togetherMult: 0.75,
  /** seconds player has to tap after bite */
  biteWindow: 1.8,
  /** base green & gold reel bar proportions (0..1 of bar width) */
  greenWidth: 0.34,
  goldWidth: 0.1,
  /** Proximity Spark: fishing within 3 tiles of partner */
  partnerRange: 3,
  partnerGoldMult: 1.25,
  partnerTreasureBonus: 0.15,
  /** cursor sweep speed across the reel bar (full widths per second) */
  cursorSpeed: 1.15,
} as const

export const TREASURE_REWARDS: readonly Cost[] = [
  { shellCoins: 30 },
  { shellCoins: 55 },
  { heartGems: 1 },
  { heartGems: 2 },
  { pumpkinSeeds: 4 },
  { melonSeeds: 3 },
]
