/**
 * Step I: Ranch Capybara & Fisher Cat helper definitions, plus practical perks
 * for Timber Spirit (auto-replant) and Crab Miner (+15% nearby Quarry/Kiln speed).
 * `npm test` compares these with 008_helpers_and_cooking.sql. Zero emojis/mangoes.
 */
import type { Cost } from './economy.ts'

export const EXTRA_HELPER_MAX_LEVEL = 5
export const CRAB_BOOST_RANGE = 4
export const CRAB_BOOST_MULT = 1.15

export const EXTRA_HELPERS = {
  capybara: {
    name: 'Ranch Capybara',
    role: 'Husbandry Helper',
    perkLabel: 'Auto-feeds nearby animals & gathers Milk, Eggs, Truffles, and Compost.',
    rates: [12, 17, 24, 32, 42],
    hire: { wood: 40, planks: 10 } as Cost,
    upgrade: (level: number): Cost => ({ planks: 6 * level, cutStone: 4 * level }),
    sprite: 'capybara_0' as const,
    statusIdle: 'Tending Animals',
  },
  fisher_cat: {
    name: 'Fisher Cat',
    role: 'Fishing Helper',
    perkLabel: 'Casts at pools, piers, or shorelines to fill the Harvest Chest with fish.',
    rates: [20, 28, 38, 52, 68],
    hire: { wood: 35, planks: 12 } as Cost,
    upgrade: (level: number): Cost => ({ planks: 5 * level, cutStone: 5 * level }),
    sprite: 'fisher_cat_0' as const,
    statusIdle: 'Fishing at Pier',
  },
  tinker_raccoon: {
    name: 'Tinker Raccoon',
    role: 'Station Manager',
    perkLabel: 'Auto-collects, queues pinned recipes (2 at Lv.3, 3 at Lv.5) & speeds stations.',
    rates: [10, 15, 20, 25, 30],
    hire: { planks: 25, cutStone: 20, wood: 30 } as Cost,
    upgrade: (level: number): Cost => ({ planks: 10 * level, cutStone: 8 * level }),
    sprite: 'tinker_raccoon_0' as const,
    statusIdle: 'Managing Stations',
  },
  sprout_frog: {
    name: 'Sprout Frog',
    role: 'Farming Helper',
    perkLabel: 'Harvests ripe crops, waters dry soil & replants Crop Sign patches.',
    rates: [20, 32, 46, 64, 88],
    hire: { wood: 45, planks: 16, stone: 10 } as Cost,
    upgrade: (level: number): Cost => ({ planks: 8 * level, cutStone: 6 * level }),
    sprite: 'sprout_frog_0' as const,
    statusIdle: 'Tending Crops',
  },
  butcher_bear: {
    name: 'Butcher Bear',
    role: 'Population Control',
    perkLabel: 'Culls unnamed surplus adult animals above cap into Chest cuts & leather.',
    rates: [10, 20, 30, 40, 50],
    hire: { planks: 24, cutStone: 18, wood: 30 } as Cost,
    upgrade: (level: number): Cost => ({ planks: 10 * level, cutStone: 8 * level }),
    sprite: 'butcher_bear_0' as const,
    statusIdle: 'Checking Pens',
  },
} as const

export type ExtraHelperId = keyof typeof EXTRA_HELPERS
export const EXTRA_HELPER_IDS = Object.keys(EXTRA_HELPERS) as ExtraHelperId[]

export type HelperPerkKey =
  | 'timberReplant'
  | 'crabBoost'
  | 'capybaraTend'
  | 'fisherCast'
  | 'tinkerAuto'
  | 'frogPlant'
  | 'frogWater'
  | 'butcherCull'
  | 'butcherProtectNamed'
