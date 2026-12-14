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
  GRID,
  LIGHTHOUSE_PLOT,
  LIGHTHOUSE_SITE,
  NODE_KEYS,
  POIS,
  type StructureKind,
  PROP_KEYS,
  STARTER_PLOTS,
  TERRAIN_KEYS,
  tileAt,
} from '../config/mapLayout.ts'

const sql = readFileSync(new URL('../../../supabase/migrations/001_init.sql', import.meta.url), 'utf8')
const server = JSON.parse(sql.split('$config$')[1])

const invert = (keys: Record<string, string>) =>
  Object.fromEntries(Object.entries(keys).map(([letter, name]) => [name, letter]))
const terrainKey = invert(TERRAIN_KEYS)
const objectKey = invert({ ...NODE_KEYS, ...PROP_KEYS })
const rows = (key: (x: number, y: number) => string) =>
  Array.from({ length: GRID }, (_, y) => Array.from({ length: GRID }, (_, x) => key(x, y)).join(''))

test('001_init.sql agrees with economy.ts and mapLayout.ts', () => {
  assert.deepEqual(server, {
    starterPlots: STARTER_PLOTS,
    terrain: rows((x, y) => terrainKey[tileAt(x, y)!.terrain]),
    objects: rows((x, y) => {
      const object = tileAt(x, y)!.node ?? tileAt(x, y)!.prop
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
