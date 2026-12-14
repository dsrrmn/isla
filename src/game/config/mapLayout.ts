/** Deterministic 64x64 world made of 4x4 plots. Rows run y = 0..63, columns x = 0..63. */
import { OBJECTS, TERRAIN } from './mapData.ts'
import { REGION_NAMES, regionOf } from './regions.ts'

export const GRID = 64
export const PLOT = 4
const PLOTS_ACROSS = GRID / PLOT

export type Terrain = 'water_deep' | 'water_shallow' | 'sand' | 'grass' | 'highland' | 'volcanic'
export type NodeKind =
  | 'palm'
  | 'rock'
  | 'tide_pool'
  | 'bamboo'
  | 'berry_bush'
  | 'pine'
  | 'clay_bank'
  | 'iron_cave'
  | 'coral_reef'
  | 'obsidian_vein'
  | 'crystal'
  | 'starlight_crater'
export type PropKind = 'signboard' | 'harvest_chest'

export interface Point {
  x: number
  y: number
}

export interface Tile extends Point {
  terrain: Terrain
  /** "px,py" of the 4x4 plot this tile belongs to */
  plot: string
  node?: NodeKind
  prop?: PropKind
}

export const TERRAIN_KEYS: Record<string, Terrain> = {
  o: 'water_deep',
  u: 'water_shallow',
  s: 'sand',
  g: 'grass',
  h: 'highland',
  v: 'volcanic',
}
export const NODE_KEYS: Record<string, NodeKind> = {
  P: 'palm',
  R: 'rock',
  T: 'tide_pool',
  B: 'bamboo',
  Y: 'berry_bush',
  K: 'pine',
  C: 'clay_bank',
  I: 'iron_cave',
  F: 'coral_reef',
  O: 'obsidian_vein',
  X: 'crystal',
  Q: 'starlight_crater',
}
export const PROP_KEYS: Record<string, PropKind> = { S: 'signboard', H: 'harvest_chest' }

/** 2x2 footprint of the lighthouse, inside plot 9,7. */
export const LIGHTHOUSE_SITE = { x: 36, y: 28, size: 2 } as const
export const LIGHTHOUSE_PLOT = '9,7'

export const SPAWN: Point = { x: 31, y: 32 }

export const plotOf = (x: number, y: number): string =>
  `${Math.floor(x / PLOT)},${Math.floor(y / PLOT)}`

/** The center 2x2 plots, tiles x 28..35 and y 28..35. */
export const STARTER_PLOTS = ['7,7', '8,7', '7,8', '8,8']

/** Every plot that has to be bought. */
export const PLOT_IDS: string[] = Array.from({ length: PLOTS_ACROSS ** 2 }, (_, i) =>
  `${i % PLOTS_ACROSS},${Math.floor(i / PLOTS_ACROSS)}`,
).filter((id) => !STARTER_PLOTS.includes(id))

const PLOT_SET = new Set(PLOT_IDS)
export const isPlot = (id: string): boolean => PLOT_SET.has(id)

/** How many plot rings out from Starter Cove: 0 for the cove, up to 7 at the edge of the world. */
export function plotRing(id: string): number {
  const [x, y] = id.split(',').map(Number)
  return Math.max(0, 7 - x, x - 8, 7 - y, y - 8)
}

/** The twelve plots around the cove keep the names they have always had. */
const NAMED: Record<string, string> = {
  '6,6': 'Palm Knoll',
  '7,6': 'Bamboo Grove',
  '8,6': 'Orchard Rise',
  '9,6': 'Ridge Foot',
  '6,7': 'West Shallows',
  '9,7': 'Lighthouse Point',
  '6,8': 'Tidal Flats',
  '9,8': 'Coral Lagoon',
  '6,9': 'Driftwood Cape',
  '7,9': 'South Beach',
  '8,9': 'Cafe Shore',
  '9,9': 'Coconut Spit',
}

export type CacheKind = 'shipwreck_crate' | 'ancient_chest' | 'supply_barrel' | 'relic_pedestal'
export type StructureKind = 'watchtower' | 'waystone' | 'windmill' | 'old_pier' | 'bridge'

/** A lootable cache or repairable structure; x, y is the top-left tile of its w x h footprint. */
export interface Poi extends Point {
  id: string
  kind: CacheKind | StructureKind
  w: number
  h: number
  /** the pier's fishing spot, a water tile that opens up on repair */
  spot?: Point
}

const at = (id: string, kind: Poi['kind'], x: number, y: number, size = 1): Poi => ({ id, kind, x, y, w: size, h: size })

export const POIS: readonly Poi[] = [
  at('crate_southwest', 'shipwreck_crate', 14, 50),
  at('crate_southeast', 'shipwreck_crate', 50, 49),
  at('crate_islet', 'shipwreck_crate', 34, 61),
  at('crate_northeast', 'shipwreck_crate', 49, 16),
  at('chest_ridge', 'ancient_chest', 14, 12),
  at('chest_highlands', 'ancient_chest', 52, 32),
  at('chest_woods', 'ancient_chest', 11, 36),
  at('barrel_west', 'supply_barrel', 17, 28),
  at('barrel_east', 'supply_barrel', 47, 40),
  at('barrel_south', 'supply_barrel', 25, 52),
  at('barrel_north', 'supply_barrel', 28, 15),
  at('relic_north', 'relic_pedestal', 34, 9),
  at('relic_starlight', 'relic_pedestal', 7, 8),
  at('relic_atoll', 'relic_pedestal', 54, 54),
  at('tower_highlands', 'watchtower', 46, 25, 2),
  at('tower_woods', 'watchtower', 14, 36, 2),
  at('waystone_west', 'waystone', 21, 23),
  at('waystone_north', 'waystone', 30, 18),
  at('waystone_east', 'waystone', 46, 35),
  at('windmill_meadow', 'windmill', 21, 44, 2),
  at('windmill_highlands', 'windmill', 44, 30, 2),
  { ...at('pier_lagoon', 'old_pier', 44, 50, 2), spot: { x: 46, y: 51 } },
  // five planks over deep water, from the south beach to the cut-off islet
  { id: 'bridge_south', kind: 'bridge', x: 35, y: 53, w: 1, h: 5 },
]

export const poiTiles = (poi: Poi): Point[] =>
  Array.from({ length: poi.w * poi.h }, (_, i) => ({
    x: poi.x + (i % poi.w),
    y: poi.y + Math.floor(i / poi.w),
  }))

const POI_BY_TILE = new Map(POIS.flatMap((poi) => poiTiles(poi).map((t) => [`${t.x},${t.y}`, poi] as const)))
export const poiAt = (x: number, y: number): Poi | undefined => POI_BY_TILE.get(`${x},${y}`)
export const poiById = (id: string): Poi | undefined => POIS.find((poi) => poi.id === id)

for (const [name, rows] of [['TERRAIN', TERRAIN], ['OBJECTS', OBJECTS]] as const) {
  if (rows.length !== GRID || rows.some((row) => row.length !== GRID)) {
    throw new Error(`mapLayout: ${name} must be ${GRID}x${GRID}`)
  }
}

export const tiles: readonly Tile[] = TERRAIN.flatMap((row, y) =>
  [...row].map((key, x) => {
    const object = OBJECTS[y][x]
    return {
      x,
      y,
      plot: plotOf(x, y),
      terrain: TERRAIN_KEYS[key],
      node: NODE_KEYS[object],
      prop: PROP_KEYS[object],
    }
  }),
)

export function tileAt(x: number, y: number): Tile | undefined {
  if (x < 0 || y < 0 || x >= GRID || y >= GRID) return undefined
  return tiles[y * GRID + x]
}

for (const poi of POIS) {
  for (const { x, y } of poiTiles(poi)) {
    const tile = tileAt(x, y)
    const water = !!tile?.terrain.startsWith('water')
    if (!tile || tile.node || tile.prop || water !== (poi.kind === 'bridge') || poiAt(x, y) !== poi) {
      throw new Error(`mapLayout: ${poi.id} cannot stand on ${x},${y}`)
    }
  }
}

export function plotName(id: string): string {
  if (NAMED[id]) return NAMED[id]
  const [px, py] = id.split(',').map(Number)
  const dry = tiles.some((t) => t.plot === id && !t.terrain.startsWith('water'))
  const region = regionOf(px * PLOT + 2, py * PLOT + 2)
  return `${dry ? REGION_NAMES[region] : 'Open Sea'} ${px},${py}`
}
