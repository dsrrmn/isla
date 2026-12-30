/** Every cost, rate, duration and cap in one place. UI and rules both read from here. */
import { plotRing, type CacheKind, type NodeKind, type StructureKind } from './mapLayout.ts'

export const RESOURCES = [
  { key: 'wood', label: 'Wood', icon: 'icon_wood' },
  { key: 'stone', label: 'Stone', icon: 'icon_stone' },
  { key: 'fish', label: 'Tide Fish', icon: 'icon_fish' },
  { key: 'planks', label: 'Planks', icon: 'icon_plank' },
  { key: 'cutStone', label: 'Cut Stone', icon: 'icon_cut_stone' },
  // replanting and restocking; kept out of the top bar
  { key: 'sapling', label: 'Saplings', icon: 'icon_sapling' },
  { key: 'bambooShoot', label: 'Bamboo Shoots', icon: 'icon_bamboo_shoot' },
  { key: 'fishFry', label: 'Fish Fry', icon: 'fish_fry' },
  // farm tools are owned once; the rest is grown, gathered from animals or both
  { key: 'hoe', label: 'Hoe', icon: 'icon_hoe' },
  { key: 'wateringCan', label: 'Watering Can', icon: 'icon_watering_can' },
  { key: 'wheat', label: 'Wheat', icon: 'icon_wheat' },
  { key: 'wheatSeeds', label: 'Wheat Seeds', icon: 'icon_wheat_seeds' },
  { key: 'carrot', label: 'Carrots', icon: 'icon_carrot' },
  { key: 'potato', label: 'Potatoes', icon: 'icon_potato' },
  { key: 'pumpkin', label: 'Pumpkins', icon: 'icon_pumpkin' },
  { key: 'pumpkinSeeds', label: 'Pumpkin Seeds', icon: 'icon_pumpkin_seeds' },
  { key: 'melonSlice', label: 'Melon Slices', icon: 'icon_melon_slice' },
  { key: 'melonSeeds', label: 'Melon Seeds', icon: 'icon_melon_seeds' },
  { key: 'compost', label: 'Rich Compost', icon: 'icon_compost' },
  { key: 'milk', label: 'Milk', icon: 'icon_milk' },
  { key: 'egg', label: 'Eggs', icon: 'icon_egg' },
  { key: 'truffle', label: 'Truffles', icon: 'icon_truffle' },
  // Step F: quarry, forage, coins and bakery meals (strictly zero mangoes)
  { key: 'clay', label: 'Clay', icon: 'icon_clay' },
  { key: 'ironOre', label: 'Iron Ore', icon: 'icon_iron' },
  { key: 'berries', label: 'Wild Berries', icon: 'icon_berry' },
  { key: 'coconuts', label: 'Coconuts', icon: 'icon_coconut' },
  { key: 'shellCoins', label: 'Shell Coins', icon: 'icon_coin' },
  { key: 'countryBread', label: 'Country Bread', icon: 'icon_bread' },
  { key: 'goldenScone', label: 'Golden Scone', icon: 'icon_scone' },
  { key: 'islandHash', label: 'Island Hash', icon: 'icon_hash' },
  { key: 'berryTart', label: 'Berry Coconut Tart', icon: 'icon_tart' },
  { key: 'truffleFlatbread', label: 'Truffle Flatbread', icon: 'icon_flatbread' },
  // Step G: fishing bait and expanded fish catches
  { key: 'bait', label: 'Fishing Bait', icon: 'icon_bait' },
  { key: 'fishSnapper', label: 'Coral Snapper', icon: 'fish_snapper' },
  { key: 'fishLagoonCarp', label: 'Lagoon Carp', icon: 'fish_lagoon_carp' },
  { key: 'fishDeepTuna', label: 'Deep Tuna', icon: 'fish_deep_tuna' },
  { key: 'fishLantern', label: 'Lantern Fish', icon: 'fish_lantern' },
  { key: 'fishGoldenKoi', label: 'Golden Koi', icon: 'fish_golden_koi' },
  // Step K: Dairy Press, Preserves, Brewing, Loom, Glassblower & Foundry outputs
  { key: 'butter', label: 'Butter', icon: 'icon_butter' },
  { key: 'agedCheese', label: 'Aged Cheese', icon: 'icon_aged_cheese' },
  { key: 'berryJam', label: 'Berry Jam', icon: 'icon_berry_jam' },
  { key: 'coconutSyrup', label: 'Coconut Syrup', icon: 'icon_coconut_syrup' },
  { key: 'pickledCarrots', label: 'Pickled Carrots', icon: 'icon_pickled_carrots' },
  { key: 'saltedFish', label: 'Salted Fish', icon: 'icon_salted_fish' },
  { key: 'coconutCoffee', label: 'Iced Coconut Coffee', icon: 'icon_coconut_coffee' },
  { key: 'berryTea', label: 'Berry Tea', icon: 'icon_berry_tea' },
  { key: 'melonFizz', label: 'Melon Fizz', icon: 'icon_melon_fizz' },
  { key: 'spicedMilk', label: 'Spiced Milk', icon: 'icon_spiced_milk' },
  { key: 'wovenCloth', label: 'Woven Cloth', icon: 'icon_woven_cloth' },
  { key: 'sturdyRope', label: 'Sturdy Rope', icon: 'icon_sturdy_rope' },
  { key: 'glassPane', label: 'Glass Panes', icon: 'icon_glass_pane' },
  { key: 'starlightGlass', label: 'Starlight Glass', icon: 'icon_starlight_glass' },
  { key: 'ironIngot', label: 'Iron Ingots', icon: 'icon_iron_ingot' },
  { key: 'ironNails', label: 'Iron Nails', icon: 'icon_iron_nails' },
  { key: 'forgedSteel', label: 'Forged Steel', icon: 'icon_forged_steel' },
  // Step L: expanded workstation intermediates & high-tier ore
  { key: 'woodChips', label: 'Wood Chips', icon: 'icon_wood_chips' },
  { key: 'bambooSlats', label: 'Bamboo Slats', icon: 'icon_bamboo_slats' },
  { key: 'woodenStakes', label: 'Wooden Stakes', icon: 'icon_wooden_stakes' },
  { key: 'shippingCrate', label: 'Shipping Crates', icon: 'icon_shipping_crate' },
  { key: 'charcoal', label: 'Charcoal', icon: 'icon_charcoal' },
  { key: 'firedBricks', label: 'Fired Bricks', icon: 'icon_fired_bricks' },
  { key: 'ceramicPot', label: 'Ceramic Pots', icon: 'icon_ceramic_pot' },
  { key: 'smoothCobble', label: 'Smooth Cobble', icon: 'icon_smooth_cobble' },
  { key: 'richMulch', label: 'Rich Mulch', icon: 'icon_rich_mulch' },
  { key: 'superFertilizer', label: 'Super Fertilizer', icon: 'icon_super_fertilizer' },
  { key: 'lagoonFry', label: 'Lagoon Fry', icon: 'icon_lagoon_fry' },
  { key: 'goldenFry', label: 'Golden Fry', icon: 'icon_golden_fry' },
  { key: 'flour', label: 'Flour', icon: 'icon_flour' },
  { key: 'animalFeed', label: 'Animal Feed', icon: 'icon_animal_feed' },
  { key: 'wildflowerSeeds', label: 'Wildflower Seeds', icon: 'icon_wildflower_seeds' },
  { key: 'obsidian', label: 'Obsidian', icon: 'icon_obsidian' },
  { key: 'crystal', label: 'Crystals', icon: 'icon_crystal' },
  // Step O: livestock cuts, leather, feathers, and smoked goods
  { key: 'rawBeef', label: 'Raw Beef', icon: 'icon_raw_beef' },
  { key: 'rawPoultry', label: 'Raw Poultry', icon: 'icon_raw_poultry' },
  { key: 'rawPork', label: 'Raw Pork', icon: 'icon_raw_pork' },
  { key: 'leather', label: 'Leather', icon: 'icon_leather' },
  { key: 'feathers', label: 'Feathers', icon: 'icon_feathers' },
  { key: 'beefJerky', label: 'Beef Jerky', icon: 'icon_beef_jerky' },
  { key: 'smokedBacon', label: 'Smoked Bacon', icon: 'icon_smoked_bacon' },
  { key: 'smokedPoultry', label: 'Smoked Poultry', icon: 'icon_smoked_poultry' },
  { key: 'curedLeather', label: 'Cured Leather', icon: 'icon_cured_leather' },
  // earned only from co-op events
  { key: 'heartGems', label: 'Heart Gems', icon: 'icon_heart_gem' },
] as const

export type Resource = (typeof RESOURCES)[number]['key']
export type Inventory = Record<Resource, number>
export type Cost = Partial<Inventory>

/** Price of a plot by how many rings out from Starter Cove it lies: ring 1 first, ring 7 last. */
export const PLOT_COSTS: Cost[] = [
  { wood: 50, stone: 25 },
  { wood: 150, stone: 90 },
  { wood: 350, stone: 220 },
  { wood: 650, stone: 450, planks: 20, cutStone: 10 },
  { wood: 1100, stone: 800, planks: 45, cutStone: 30 },
  { wood: 1800, stone: 1300, planks: 80, cutStone: 60 },
  { wood: 2800, stone: 2000, planks: 130, cutStone: 100 },
]
export const plotCost = (plot: string): Cost => PLOT_COSTS[plotRing(plot) - 1]

// The newer biomes pay into the three raw resources until they get their own
export const NODE_DROP: Record<NodeKind, Resource> = {
  palm: 'wood',
  bamboo: 'wood',
  berry_bush: 'wood',
  pine: 'wood',
  rock: 'stone',
  clay_bank: 'stone',
  iron_cave: 'stone',
  obsidian_vein: 'stone',
  crystal: 'stone',
  starlight_crater: 'stone',
  tide_pool: 'fish',
  coral_reef: 'fish',
  shore: 'fish',
}

/** Gone for good once harvested: the tile turns into open land. Everything else respawns. */
export const CLEARED_NODES: NodeKind[] = ['palm', 'pine', 'bamboo', 'rock', 'iron_cave']
/** Finite stock: a fished-out spot stays quiet until Fish Fry restock it. */
export const FISH_NODES: NodeKind[] = ['tide_pool', 'coral_reef']
export const isExhaustible = (kind: NodeKind): boolean => CLEARED_NODES.includes(kind) || FISH_NODES.includes(kind)

/** Swings to empty a node. A fish spot holds 4 to 6 catches, fixed by its tile. */
export function nodeHp(kind: NodeKind, x: number, y: number): number {
  if (FISH_NODES.includes(kind)) return 4 + ((x * 7 + y * 13) % 3)
  // finite stone gives double, so the cove's three boulders can pay for the first plot
  return kind === 'rock' || kind === 'iron_cave' ? 10 : 5
}

/** What a felled tree or clump drops, always at least one. */
export const SEED_DROP: Partial<Record<NodeKind, 'sapling' | 'bambooShoot'>> = {
  palm: 'sapling',
  pine: 'sapling',
  bamboo: 'bambooShoot',
}
export const CROPS = {
  palm: { name: 'Palm Sapling', item: 'sapling' as Resource, seconds: 600 },
  bamboo: { name: 'Bamboo Shoot', item: 'bambooShoot' as Resource, seconds: 300 },
}
export type CropKind = keyof typeof CROPS
/** Wild coastal casting: a quarter of a fish per swing, and it never runs out. */
export const SHORE_YIELD = 0.25

export const MAX_HELPER_LEVEL = 5

/** Geometric curve through GAMEPLAY.md's Lv.1 and Lv.10 rates (per hour). */
const rates = (lv1: number, lv10: number): number[] =>
  Array.from({ length: MAX_HELPER_LEVEL }, (_, i) => Math.round(lv1 * (lv10 / lv1) ** (i / 9)))

export const HELPERS = {
  timber: {
    name: 'Timber Spirit',
    resource: 'wood' as Resource,
    nodes: ['palm', 'bamboo', 'berry_bush', 'pine'] as NodeKind[],
    rates: rates(30, 450),
    hire: { wood: 20, stone: 10 } as Cost,
    upgrade: (level: number): Cost => ({ planks: 4 * level, cutStone: 2 * level }),
  },
  crab: {
    name: 'Crab Miner',
    resource: 'stone' as Resource,
    nodes: ['rock', 'clay_bank', 'iron_cave', 'obsidian_vein', 'crystal'] as NodeKind[],
    rates: rates(25, 380),
    // wood only: boulders are finite, so the stone helper must never need stone
    hire: { wood: 30 } as Cost,
    upgrade: (level: number): Cost => ({ planks: 2 * level, cutStone: 4 * level }),
  },
}
export type HelperId = keyof typeof HELPERS
export const HELPER_IDS = Object.keys(HELPERS) as HelperId[]

export const RECIPES = {
  planks: { station: 'sawmill', input: { wood: 10 } as Cost, output: { planks: 2 } as Cost, seconds: 30 },
  cutStone: { station: 'kiln', input: { stone: 10 } as Cost, output: { cutStone: 2 } as Cost, seconds: 30 },
} as const
export type RecipeId = keyof typeof RECIPES
export const RECIPE_IDS = Object.keys(RECIPES) as RecipeId[]
/** Queue slots per station. */
export const CRAFT_SLOTS = 2

/**
 * Everything that can be set down on a tile. Cost is paid on placing and refunded on pick-up.
 * Unique stations are already on the island and can only be moved.
 */
export const ITEMS = {
  sawmill: { name: 'Sawmill', group: 'station', unique: true, walkable: false, cozy: 0, cost: {} as Cost },
  kiln: { name: 'Kiln', group: 'station', unique: true, walkable: false, cozy: 0, cost: {} as Cost },
  workbench: { name: 'Workbench', group: 'station', unique: true, walkable: false, cozy: 0, cost: {} as Cost },
  signboard: { name: 'Signboard', group: 'station', unique: true, walkable: false, cozy: 0, cost: {} as Cost },
  harvest_chest: { name: 'Harvest Chest', group: 'station', unique: true, walkable: false, cozy: 0, cost: {} as Cost },
  lantern: { name: 'Lantern Post', group: 'station', unique: false, walkable: false, cozy: 3, cost: { planks: 2, cutStone: 2 } as Cost },
  wood_path: { name: 'Wood Path', group: 'decor', unique: false, walkable: true, cozy: 1, cost: { wood: 2 } as Cost },
  stone_path: { name: 'Stone Path', group: 'decor', unique: false, walkable: true, cozy: 1, cost: { stone: 2 } as Cost },
  woven_rug: { name: 'Woven Rug', group: 'decor', unique: false, walkable: true, cozy: 4, cost: { wood: 5, planks: 1 } as Cost },
  wooden_fence: { name: 'Wooden Fence', group: 'decor', unique: false, walkable: false, cozy: 1, cost: { wood: 4 } as Cost },
  flower_bed: { name: 'Flower Bed', group: 'decor', unique: false, walkable: false, cozy: 4, cost: { wood: 6, stone: 2 } as Cost },
  wood_bench: { name: 'Wood Bench', group: 'decor', unique: false, walkable: false, cozy: 5, cost: { planks: 2 } as Cost },
  campfire: { name: 'Campfire', group: 'decor', unique: false, walkable: false, cozy: 6, cost: { wood: 10, stone: 5 } as Cost },
  fence_gate: { name: 'Fence Gate', group: 'decor', unique: false, walkable: true, cozy: 1, cost: { wood: 6 } as Cost },
  stone_well: { name: 'Stone Well', group: 'decor', unique: false, walkable: false, cozy: 6, cost: { stone: 20, planks: 5 } as Cost },
  crop_sign: { name: 'Crop Sign', group: 'decor', unique: false, walkable: false, cozy: 2, cost: { wood: 4, woodenStakes: 2 } as Cost },
  // cabin decor that needs a blueprint found in a cache
  captains_wheel: { name: "Captain's Wheel", group: 'decor', unique: false, walkable: false, cozy: 8, cost: { planks: 4 } as Cost, blueprint: true },
  amphora: { name: 'Sunken Amphora', group: 'decor', unique: false, walkable: false, cozy: 9, cost: { cutStone: 4 } as Cost, blueprint: true },
  relic_idol: { name: 'Relic Idol', group: 'decor', unique: false, walkable: false, cozy: 12, cost: { planks: 2, cutStone: 6 } as Cost, blueprint: true },
} as const
export type ItemId = keyof typeof ITEMS
export const ITEM_IDS = Object.keys(ITEMS) as ItemId[]
export type StationId = 'sawmill' | 'kiln' | 'workbench'
export const needsBlueprint = (id: ItemId): boolean => 'blueprint' in ITEMS[id]

/** Where the stations, the signboard and the chest stand on a fresh island. All can be moved. */
export const STATION_SPOTS: Record<StationId | 'signboard' | 'harvest_chest', { x: number; y: number }> = {
  sawmill: { x: 29, y: 30 },
  kiln: { x: 29, y: 32 },
  workbench: { x: 34, y: 30 },
  signboard: { x: 31, y: 29 },
  harvest_chest: { x: 32, y: 29 },
}
export type FixtureId = keyof typeof STATION_SPOTS

/** Index 0 is Lv.1. */
export const TOOL_STATS = [
  { damage: 1, yield: 1 },
  { damage: 2, yield: 1.5 },
  { damage: 3, yield: 2 },
]

export const TOOLS = {
  axe: {
    name: 'Axe',
    icon: 'icon_axe' as const,
    costs: [{ planks: 6, cutStone: 4 }, { planks: 14, cutStone: 10 }] as Cost[],
  },
  pickaxe: {
    name: 'Pickaxe',
    icon: 'icon_pickaxe' as const,
    costs: [{ planks: 4, cutStone: 6 }, { planks: 10, cutStone: 14 }] as Cost[],
  },
}
export type ToolId = keyof typeof TOOLS

/** Tide pools and reefs have no upgradeable tool yet. */
export const NODE_TOOL: Partial<Record<NodeKind, ToolId>> = {
  palm: 'axe',
  bamboo: 'axe',
  berry_bush: 'axe',
  pine: 'axe',
  rock: 'pickaxe',
  clay_bank: 'pickaxe',
  iron_cave: 'pickaxe',
  obsidian_vein: 'pickaxe',
  crystal: 'pickaxe',
  starlight_crater: 'pickaxe',
}

export const LIGHTHOUSE_STAGES: { name: string; cost: Cost }[] = [
  { name: 'Wooden Pier', cost: { planks: 15, cutStone: 10 } },
  { name: 'Stone Tower', cost: { planks: 35, cutStone: 30 } },
  { name: 'Beacon Lighthouse', cost: { planks: 60, cutStone: 50, fish: 20 } },
]

/** Offline capacity of the Harvest Chest by lighthouse stage. */
export const CHEST_HOURS = [8, 12, 16, 24]

/** The Island Cabin: a mid-game grind, paid once. Moving it afterwards is free. */
export const CABIN_COST: Cost = { planks: 40, cutStone: 30, wood: 25, stone: 15 }

/** floor items block walking, rugs lie under them, wall items hang on the north wall. */
export type CabinLayer = 'floor' | 'rug' | 'wall'
export interface CabinItem {
  name: string
  group: 'furniture' | 'appliance'
  w: 1 | 2
  h: 1 | 2
  layer: CabinLayer
  cozy: number
  cost: Cost
}
const item = (
  name: string,
  group: CabinItem['group'],
  [w, h]: [1 | 2, 1 | 2],
  cozy: number,
  cost: Cost,
  layer: CabinLayer = 'floor',
): CabinItem => ({ name, group, w, h, layer, cozy, cost })

/** Indoor-only catalog, kept apart from the outdoor ITEMS. Cost is refunded on pick-up. */
export const CABIN_ITEMS = {
  double_bed: item('Double Bed', 'furniture', [2, 2], 14, { planks: 8, wood: 10 }),
  cozy_couch: item('Cozy Couch', 'furniture', [2, 1], 10, { planks: 5, wood: 8 }),
  wooden_table: item('Wooden Table', 'furniture', [2, 1], 6, { planks: 4 }),
  dining_chair: item('Dining Chair', 'furniture', [1, 1], 3, { planks: 2 }),
  bookshelf: item('Bookshelf', 'furniture', [1, 1], 8, { planks: 6 }),
  woven_carpet: item('Woven Carpet', 'furniture', [2, 2], 6, { wood: 12 }, 'rug'),
  nightstand: item('Nightstand', 'furniture', [1, 1], 4, { planks: 3 }),
  potted_monstera: item('Potted Monstera', 'furniture', [1, 1], 6, { wood: 4, stone: 4 }),
  wall_painting: item('Wall Painting', 'furniture', [1, 1], 5, { planks: 2 }, 'wall'),
  wall_window_curtain: item('Window Curtain', 'furniture', [2, 2], 5, { wood: 6 }, 'wall'),
  fireplace: item('Fireplace', 'furniture', [2, 1], 15, { cutStone: 12, stone: 10 }),
  kitchen_stove: item('Kitchen Stove', 'appliance', [1, 1], 6, { cutStone: 8 }),
  retro_fridge: item('Retro Fridge', 'appliance', [1, 1], 6, { cutStone: 10, planks: 2 }),
  kitchen_sink_counter: item('Sink Counter', 'appliance', [2, 1], 7, { cutStone: 6, planks: 4 }),
  coffee_maker: item('Coffee Maker', 'appliance', [1, 1], 5, { cutStone: 4 }),
  standing_lamp: item('Standing Lamp', 'appliance', [1, 1], 5, { planks: 2, cutStone: 2 }),
  retro_radio: item('Retro Radio', 'appliance', [1, 1], 8, { planks: 3, cutStone: 3 }),
}
export type CabinItemId = keyof typeof CABIN_ITEMS
export const CABIN_ITEM_IDS = Object.keys(CABIN_ITEMS) as CabinItemId[]

export const CACHE_NAMES: Record<CacheKind, string> = {
  shipwreck_crate: 'Shipwreck Crate',
  ancient_chest: 'Ancient Chest',
  supply_barrel: 'Supply Barrel',
  relic_pedestal: 'Relic Pedestal',
}

/** What each cache holds, keyed by its id in POIS. Each opens once per island. */
export const CACHE_LOOT: Record<string, { loot: Cost; blueprint?: ItemId }> = {
  crate_southwest: { loot: { planks: 12, cutStone: 6, carrot: 4 }, blueprint: 'captains_wheel' },
  crate_southeast: { loot: { planks: 15, fish: 10, melonSeeds: 4 } },
  crate_islet: { loot: { planks: 30, cutStone: 30, heartGems: 5 } },
  crate_northeast: { loot: { planks: 10, cutStone: 14, potato: 4 } },
  chest_ridge: { loot: { cutStone: 25, heartGems: 3 } },
  chest_highlands: { loot: { cutStone: 20, heartGems: 2, pumpkinSeeds: 4 }, blueprint: 'amphora' },
  chest_woods: { loot: { planks: 25, heartGems: 2, pumpkinSeeds: 4 } },
  barrel_west: { loot: { wood: 60, fish: 8, carrot: 4 } },
  barrel_east: { loot: { stone: 60, cutStone: 6, potato: 4 } },
  barrel_south: { loot: { wood: 40, fish: 15, melonSeeds: 4, potato: 2 } },
  barrel_north: { loot: { wood: 40, stone: 40 } },
  relic_north: { loot: { cutStone: 15, heartGems: 4 } },
  relic_starlight: { loot: { heartGems: 6 }, blueprint: 'relic_idol' },
  relic_atoll: { loot: { planks: 20, heartGems: 4 } },
}

export const STRUCTURES: Record<StructureKind, { name: string; description: string; perk: string; cost: Cost }> = {
  watchtower: {
    name: 'Watchtower',
    description: 'A toppled lookout with a sound stone base.',
    perk: 'Clears the fog from the 3x3 plots around it.',
    cost: { planks: 30, cutStone: 30 },
  },
  waystone: {
    name: 'Ancient Waystone',
    description: 'A cracked standing stone that still hums faintly.',
    perk: 'Fast travel between repaired waystones.',
    cost: { planks: 5, cutStone: 15 },
  },
  windmill: {
    name: 'Old Windmill',
    description: 'Its sails are torn and the axle has seized.',
    perk: 'Sawmill and Kiln work 25% faster.',
    cost: { planks: 40, cutStone: 15 },
  },
  old_pier: {
    name: 'Collapsed Pier',
    description: 'Rotten boards over a promising stretch of water.',
    perk: 'A rich fishing spot: 50% more fish.',
    cost: { wood: 100, planks: 25 },
  },
  bridge: {
    name: 'Broken Bridge',
    description: 'Only the posts still cross the deep channel.',
    perk: 'A walkway to the southern islet.',
    cost: { wood: 80, planks: 30, cutStone: 10 },
  },
}

export const WINDMILL_BONUS = 0.25
/** Plots cleared each way from a repaired watchtower's plot. */
export const WATCHTOWER_RADIUS = 1
export const PIER_YIELD = 1.5

export const SIGN_MAX = 140

/** Paid by the server once both players have cracked a Meteoric Geode. */
export const GEODE_REWARD = { stone: 30, heartGems: 3 }
