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
