/** The server keeps its own copy of the prices and the map; this fails when they drift. */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { ROOM } from '../config/cabinLayout.ts'
import {
  CABIN_COST,
  CABIN_ITEM_IDS,
  CABIN_ITEMS,
  CACHE_LOOT,
  CHEST_HOURS,
  CLEARED_NODES,
  CROPS,
  FISH_NODES,
  SEED_DROP,
  CRAFT_SLOTS,
  GEODE_REWARD,
  HELPER_IDS,
  HELPERS,
  ITEM_IDS,
  ITEMS,
  LIGHTHOUSE_STAGES,
  PLOT_COSTS,
  RECIPES,
  needsBlueprint,
  SIGN_MAX,
  STATION_SPOTS,
  STRUCTURES,
  WATCHTOWER_RADIUS,
  WINDMILL_BONUS,
  TOOL_STATS,
  TOOLS,
} from '../config/economy.ts'
import {
  ANIMAL_KINDS,
  ANIMALS,
  BREED_COOLDOWN_MS,
  BREED_RANGE,
  CROP_STAGES,
  DRY_SPEED,
  FARM_CROP_IDS,
  FARM_CROPS,
  FARM_RECIPES,
  GROW_UP_MS,
  HAPPY_MS,
  LOVE_MS,
  MAX_ANIMALS,
  PRODUCE_MAX,
  PRODUCE_MS,
  TOGETHER_SPEED,
  WATER_RANGE,
  WATERED_MS,
  WILD,
} from '../config/farming.ts'
import {
  ANIMAL_NAME_MAX,
  BAKERY_MEALS,
  BUFF_GROWTH_MULT,
  BUFF_MS,
  MEAL_IDS,
  NODE_BONUS_DROP,
  PRODUCTION_BUILDING_IDS,
  PRODUCTION_BUILDINGS,
  PRODUCTION_RECIPE_IDS,
  PRODUCTION_RECIPES,
  PRODUCTION_SLOTS,
  SHELTER_FEED,
} from '../config/production.ts'
import {
  BAIT_RECIPES,
  BAIT_RARE_MULT,
  FISH_SPECIES,
  FISHING_RODS,
  FISHING_TIMING,
  TREASURE_REWARDS,
} from '../config/fishing.ts'
import { EXTRA_STATIONS, STATION_LEVELS } from '../config/stations.ts'
import {
  DISHES,
  MAX_ACTIVE_FOOD_BUFFS,
  SHARED_DURATION_MULT,
  SHARED_NOTE_MAX,
  STAR_COIN_MULT,
  STAR_DURATION_MULT,
} from '../config/cooking.ts'
import {
  CRAB_BOOST_MULT,
  CRAB_BOOST_RANGE,
  EXTRA_HELPER_IDS,
  EXTRA_HELPER_MAX_LEVEL,
  EXTRA_HELPERS,
} from '../config/extraHelpers.ts'
import {
  GOURMET_DISHES,
  TINKER_RACCOON,
  WORKSTATION_RECIPES,
  WORKSTATIONS,
} from '../config/workstations.ts'
import { EXPANDED_RECIPES, SELLABLE_GOODS } from '../config/expandedRecipes.ts'
import {
  GRID,
  LIGHTHOUSE_PLOT,
  LIGHTHOUSE_SITE,
  NODE_KEYS,
  POIS,
  type StructureKind,
  STARTER_PLOTS,
  TERRAIN_KEYS,
  tileAt,
} from '../config/mapLayout.ts'

const sql = readFileSync(new URL('../../../supabase/migrations/001_init.sql', import.meta.url), 'utf8')
const server = JSON.parse(sql.split('$config$')[1])

const invert = (keys: Record<string, string>) =>
  Object.fromEntries(Object.entries(keys).map(([letter, name]) => [name, letter]))
const terrainKey = invert(TERRAIN_KEYS)
const objectKey = invert(NODE_KEYS)
const rows = (key: (x: number, y: number) => string) =>
  Array.from({ length: GRID }, (_, y) => Array.from({ length: GRID }, (_, x) => key(x, y)).join(''))

test('001_init.sql agrees with economy.ts and mapLayout.ts', () => {
  assert.deepEqual(server, {
    starterPlots: STARTER_PLOTS,
    terrain: rows((x, y) => terrainKey[tileAt(x, y)!.terrain]),
    objects: rows((x, y) => {
      const object = tileAt(x, y)!.node
      return object ? objectKey[object] : '.'
    }),
    lighthouseSite: LIGHTHOUSE_SITE,
    lighthousePlot: LIGHTHOUSE_PLOT,
    plotCosts: PLOT_COSTS,
    helpers: Object.fromEntries(
      HELPER_IDS.map((id) => {
        const { resource, rates, hire, upgrade } = HELPERS[id]
        return [id, { resource, rates, hire, upgrade: upgrade(1) }]
      }),
    ),
    recipes: RECIPES,
    craftSlots: CRAFT_SLOTS,
    items: Object.fromEntries(
      ITEM_IDS.map((id) => {
        const { group, unique, cost } = ITEMS[id]
        return [id, { category: group, unique, cost, ...(needsBlueprint(id) && { blueprint: true }) }]
      }),
    ),
    stationSpots: STATION_SPOTS,
    toolStats: TOOL_STATS,
    toolCosts: Object.fromEntries(Object.entries(TOOLS).map(([id, tool]) => [id, tool.costs])),
    lighthouse: LIGHTHOUSE_STAGES.map((stage) => stage.cost),
    chestHours: CHEST_HOURS,
    signMax: SIGN_MAX,
    geodeReward: GEODE_REWARD,
    pois: Object.fromEntries(
      POIS.map(({ id, kind, x, y, w, h }) => [
        id,
        { kind, x, y, w, h, ...(CACHE_LOOT[id] ?? { cost: STRUCTURES[kind as StructureKind].cost }) },
      ]),
    ),
    windmillBonus: WINDMILL_BONUS,
    watchtowerRadius: WATCHTOWER_RADIUS,
  })
})

const cabinSql = readFileSync(
  new URL('../../../supabase/migrations/002_world_and_cabin.sql', import.meta.url),
  'utf8',
)

test('002_world_and_cabin.sql agrees with the cabin catalog and room', () => {
  assert.deepEqual(JSON.parse(cabinSql.split('$cabin$')[1]), {
    cabinCost: CABIN_COST,
    room: ROOM,
    items: Object.fromEntries(
      CABIN_ITEM_IDS.map((id) => {
        const { group, w, h, layer, cost } = CABIN_ITEMS[id]
        return [id, { category: group, w, h, layer, cost }]
      }),
    ),
  })
})

const resourceSql = readFileSync(
  new URL('../../../supabase/migrations/003_resources.sql', import.meta.url),
  'utf8',
)

test('003_resources.sql agrees with the finite resources', () => {
  const letters = (kinds: string[]) => Object.fromEntries(kinds.map((kind) => [objectKey[kind], kind]))
  const pier = POIS.find((p) => p.spot)!
  assert.deepEqual(JSON.parse(resourceSql.split('$resources$')[1]), {
    clears: letters(CLEARED_NODES),
    fish: letters(FISH_NODES),
    seeds: SEED_DROP,
    crops: Object.fromEntries(Object.entries(CROPS).map(([id, { item, seconds }]) => [id, { item, seconds }])),
    pier: { poi: pier.id, ...pier.spot },
  })
})

const farmingSql = readFileSync(
  new URL('../../../supabase/migrations/004_farming.sql', import.meta.url),
  'utf8',
)

test('004_farming.sql agrees with farming.ts', () => {
  assert.deepEqual(JSON.parse(farmingSql.split('$farming$')[1]), {
    crops: Object.fromEntries(
      FARM_CROP_IDS.map((id) => {
        const { seed, seconds, yields } = FARM_CROPS[id]
        return [id, { seed, seconds, yields }]
      }),
    ),
    recipes: Object.fromEntries(
      Object.entries(FARM_RECIPES).map(([id, { cost, output, once }]) => [id, { cost, output, once }]),
    ),
    animals: Object.fromEntries(ANIMAL_KINDS.map((id) => [id, { foods: ANIMALS[id].foods, drop: ANIMALS[id].drop }])),
    cropStages: CROP_STAGES,
    drySpeed: DRY_SPEED,
    togetherSpeed: TOGETHER_SPEED,
    wateredMs: WATERED_MS,
    waterRange: WATER_RANGE,
    loveMs: LOVE_MS,
    happyMs: HAPPY_MS,
    produceMs: PRODUCE_MS,
    produceMax: PRODUCE_MAX,
    growUpMs: GROW_UP_MS,
    breedCooldownMs: BREED_COOLDOWN_MS,
    breedRange: BREED_RANGE,
    maxAnimals: MAX_ANIMALS,
    wild: Object.fromEntries(WILD.map(({ id, kind, x, y }) => [id, { kind, x, y }])),
  })
})

const productionSql = readFileSync(
  new URL('../../../supabase/migrations/005_production_buildings.sql', import.meta.url),
  'utf8',
)

test('005_production_buildings.sql agrees with production.ts', () => {
  assert.deepEqual(JSON.parse(productionSql.split('$production$')[1]), {
    buildings: Object.fromEntries(
      PRODUCTION_BUILDING_IDS.map((id) => {
        const { group, stationType, w, h, cost, shelterRange } = PRODUCTION_BUILDINGS[id]
        return [id, { group, stationType, w, h, cost, ...(shelterRange !== undefined && { shelterRange }) }]
      }),
    ),
    recipes: Object.fromEntries(
      PRODUCTION_RECIPE_IDS.map((id) => {
        const { station, input, output, seconds, bonusPool } = PRODUCTION_RECIPES[id]
        return [id, { station, input, output, seconds, ...(bonusPool && { bonusPool }) }]
      }),
    ),
    slots: PRODUCTION_SLOTS,
    meals: Object.fromEntries(
      MEAL_IDS.map((id) => {
        const { resource, buffs, coins } = BAKERY_MEALS[id]
        return [id, { resource, buffs, coins }]
      }),
    ),
    buffMs: BUFF_MS,
    buffGrowthMult: BUFF_GROWTH_MULT,
    shelterFeed: SHELTER_FEED,
    animalNameMax: ANIMAL_NAME_MAX,
    nodeBonusDrop: NODE_BONUS_DROP,
  })
})

const fishingSql = readFileSync(
  new URL('../../../supabase/migrations/006_fishing_rods.sql', import.meta.url),
  'utf8',
)

test('006_fishing_rods.sql agrees with fishing.ts', () => {
  assert.deepEqual(JSON.parse(fishingSql.split('$fishing$')[1]), {
    rods: FISHING_RODS.map(({ tier, cost, treasureChance, rareMult, deepWater }) => ({
      tier,
      cost,
      treasureChance,
      rareMult,
      deepWater,
    })),
    baitRecipes: BAIT_RECIPES,
    baitRareMult: BAIT_RARE_MULT,
    partnerTreasureBonus: FISHING_TIMING.partnerTreasureBonus,
    species: FISH_SPECIES.map(({ key, coins, minTier, biomes, nightOnly = false, rare = false, weight }) => ({
      key,
      coins,
      minTier,
      biomes,
      nightOnly,
      rare,
      weight,
    })),
    treasure: TREASURE_REWARDS,
  })
})

const stationsSql = readFileSync(
  new URL('../../../supabase/migrations/007_stations_and_pathfinding.sql', import.meta.url),
  'utf8',
)

test('007_stations_and_pathfinding.sql agrees with stations.ts', () => {
  assert.deepEqual(JSON.parse(stationsSql.split('$stations$')[1]), {
    levels: STATION_LEVELS,
    extraStations: Object.fromEntries(
      Object.entries(EXTRA_STATIONS).map(([id, { cost }]) => [id, { cost }]),
    ),
  })
})

const cookingSql = readFileSync(
  new URL('../../../supabase/migrations/008_helpers_and_cooking.sql', import.meta.url),
  'utf8',
)

test('008_helpers_and_cooking.sql agrees with extraHelpers.ts and cooking.ts', () => {
  assert.deepEqual(JSON.parse(cookingSql.split('$cooking$')[1]), {
    maxLevel: EXTRA_HELPER_MAX_LEVEL,
    crabBoostRange: CRAB_BOOST_RANGE,
    crabBoostMult: CRAB_BOOST_MULT,
    extraHelpers: Object.fromEntries(
      EXTRA_HELPER_IDS.filter((id) => id !== 'tinker_raccoon').map((id) => {
        const { rates, hire, upgrade } = EXTRA_HELPERS[id]
        return [id, { rates, hire, upgradePerLevel: upgrade(1) }]
      }),
    ),
    maxActiveFoodBuffs: MAX_ACTIVE_FOOD_BUFFS,
    starDurationMult: STAR_DURATION_MULT,
    starCoinMult: STAR_COIN_MULT,
    sharedDurationMult: SHARED_DURATION_MULT,
    sharedNoteMax: SHARED_NOTE_MAX,
    dishes: Object.fromEntries(
      DISHES.map(({ id, category, cost, minutes, effects, coins }) => [
        id,
        { category, cost, minutes, effects, coins },
      ]),
    ),
  })
})

const workstationsSql = readFileSync(
  new URL('../../../supabase/migrations/010_tinker_and_workstations.sql', import.meta.url),
  'utf8',
)

test('010_tinker_and_workstations.sql agrees with workstations.ts', () => {
  assert.deepEqual(JSON.parse(workstationsSql.split('$workstations$')[1]), {
    tinker: {
      speedBonus: TINKER_RACCOON.speedBonus,
      cycleSeconds: TINKER_RACCOON.cycleSeconds,
    },
    workstations: Object.fromEntries(
      Object.entries(WORKSTATIONS).map(([id, { w, h, cost }]) => [id, { w, h, cost }]),
    ),
    recipes: Object.fromEntries(
      Object.entries(WORKSTATION_RECIPES).map(([id, { station, input, output, seconds }]) => [
        id,
        { station, input, output, seconds },
      ]),
    ),
    gourmetDishes: Object.fromEntries(
      GOURMET_DISHES.map(({ id, cost, minutes, coins }) => [id, { cost, minutes, coins }]),
    ),
  })
})

const expandedSql = readFileSync(
  new URL('../../../supabase/migrations/011_expanded_recipes.sql', import.meta.url),
  'utf8',
)

test('011_expanded_recipes.sql agrees with expandedRecipes.ts', () => {
  assert.deepEqual(JSON.parse(expandedSql.split('$expanded$')[1]), {
    recipes: EXPANDED_RECIPES,
    sellable: SELLABLE_GOODS,
  })
})
