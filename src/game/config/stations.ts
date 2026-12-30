/**
 * Step H: per-station upgrade curve (Lv.1..5), extra placeable Sawmill/Kiln definitions,
 * and standardized Build Tab category metadata. `npm test` compares these with
 * 007_stations_and_pathfinding.sql. Zero emojis and zero mangoes.
 */
import type { Cost } from './economy.ts'

export interface StationLevelDef {
  level: 1 | 2 | 3 | 4 | 5
  slots: number
  speed: number
  /** cost to upgrade FROM this level to the next (undefined at max Lv.5) */
  upgradeCost?: Cost
}

export const STATION_LEVELS: readonly StationLevelDef[] = [
  { level: 1, slots: 2, speed: 1.0, upgradeCost: { planks: 10, cutStone: 8 } },
  { level: 2, slots: 3, speed: 1.25, upgradeCost: { planks: 20, cutStone: 15 } },
  { level: 3, slots: 4, speed: 1.5, upgradeCost: { planks: 35, cutStone: 25, ironOre: 6, ironNails: 8 } },
  { level: 4, slots: 5, speed: 1.85, upgradeCost: { planks: 55, cutStone: 40, ironOre: 12, clay: 8, wovenCloth: 6, glassPane: 4, ironNails: 12 } },
  { level: 5, slots: 6, speed: 2.25 },
]

export const stationLevelDef = (level: number): StationLevelDef =>
  STATION_LEVELS[Math.max(0, Math.min(STATION_LEVELS.length - 1, level - 1))]

export const EXTRA_STATIONS = {
  sawmill: { name: 'Sawmill', tag: 'Turns Wood into Planks', cozy: 4, cost: { wood: 20, stone: 10 } as Cost },
  kiln: { name: 'Kiln', tag: 'Fires Stone into Cut Stone', cozy: 4, cost: { stone: 20, wood: 10 } as Cost },
} as const
export type ExtraStationId = keyof typeof EXTRA_STATIONS

export const MAX_STATION_LEVEL = 5

/** Short 1-line function tags for every Build Tab card. */
export const ITEM_TAGS: Record<string, string> = {
  sawmill: 'Refines Wood into Planks',
  kiln: 'Refines Stone into Cut Stone',
  workbench: 'Upgrades tools, rods & bait',
  signboard: 'Shared island note board',
  harvest_chest: 'Stores offline helper loot',
  lantern: 'Warm glow at night',
  wood_path: 'Walkable timber walkway',
  stone_path: 'Walkable stone stepping path',
  woven_rug: 'Cozy walkable outdoor rug',
  wooden_fence: 'Keeps animals inside pens',
  fence_gate: 'Openable gate for herding',
  stone_well: 'Auto-hydrates 4-tile radius',
  crop_sign: 'Assigns crop for Sprout Frog',
  flower_bed: 'Decorative island blossoms',
  wood_bench: 'Timber garden seat',
  campfire: 'Glowing night hearth',
  captains_wheel: 'Nautical relic decor',
  amphora: 'Ancient highland vessel',
  relic_idol: 'Starlight Ridge statue',
  deep_quarry: 'Excavates Stone, Clay & Iron',
  composter: 'Brews seeds into Compost',
  fish_hatchery: 'Breeds Fish Fry for reefs',
  animal_barn: 'Auto-feeds Cows & Pigs',
  chicken_coop: 'Auto-feeds Chickens & eggs',
  seed_mill: 'Mills crops into extra seeds',
  bakery: 'Bakes 15m buff meals & coins',
  dairy_press: 'Churns Milk into Butter & Cheese',
  preserves_barrel: 'Makes jam, syrup, pickles & fish',
  brewing_bar: 'Brews tropical coffee, tea & fizz',
  loom: 'Weaves cloth and sturdy rope',
  glassblower: 'Kilns glass panes & starlight glass',
  foundry: 'Smelts iron ingots, nails & steel',
  smokehouse: 'Smokes meat & cures leather',
  island_cabin: 'Home for two with interior',
}
