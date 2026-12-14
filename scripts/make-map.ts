// Generates the 64x64 world into mapData.ts and the server's copy in 001_init.sql.
// Run: node scripts/make-map.ts   (deterministic; re-running changes nothing unless this file does)
import { readFileSync, writeFileSync } from 'node:fs'
import { regionOf, type Region } from '../src/game/config/regions.ts'

const SIZE = 64
/** The Step 1-5 island, now the heart of the world: its land and objects stay where they were. */
const AT = 24
const OLD_TERRAIN = [
  'oooooooooooooooo', 'ouuuuuuuuuuuuuuo', 'ouussssssssssuuo', 'ousssggggggsssuo',
  'ousgssssssssgsuo', 'ousgsggggggsgsuo', 'ousgsggggggsgsuo', 'ousgsggggggsgsuo',
  'ousgsggggggsgsuo', 'ousgsggggggsgsuo', 'ousgsggggggsgsuo', 'ousgssssssssgsuo',
  'ousssggggggsssuo', 'ouussssssssssuuo', 'ouuuuuuuuuuuuuuo', 'oooooooooooooooo',
]
const OLD_OBJECTS = [
  '................', '................', '.....B..........', '...P..B..PR..R..',
  '....P......P....', '..R.............', '.............R..', '...P........P...',
  '...........R....', '..B.P........T..', '..T.........P...', '....R.T..T.R....',
  '...B.R...B..P...', '......P...R.....', '................', '................',
]

const hash = (x: number, y: number, salt: number): number => {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(salt, 2246822519)
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}
/** Smooth value noise in [0, 1). */
function noise(x: number, y: number, cell: number, salt: number): number {
  const cx = Math.floor(x / cell)
  const cy = Math.floor(y / cell)
  const ease = (t: number) => t * t * (3 - 2 * t)
  const tx = ease(x / cell - cx)
  const ty = ease(y / cell - cy)
  const mix = (a: number, b: number, t: number) => a + (b - a) * t
  return mix(
    mix(hash(cx, cy, salt), hash(cx + 1, cy, salt), tx),
    mix(hash(cx, cy + 1, salt), hash(cx + 1, cy + 1, salt), tx),
    ty,
  )
}

const MID = 31.5
const ISLETS = [
  { x: 9, y: 9, r: 6 }, // Starlight Ridge
  { x: 55, y: 9, r: 5 },
  { x: 8, y: 55, r: 5 },
  { x: 55, y: 55, r: 5 },
]
const LAGOON = { x: 41, y: 46, r: 3.4 }

/** A cut-off islet in the south: only the Broken Bridge (POIS in mapLayout.ts) reaches it. */
const OUTER = { x: 35, y: 60, r: 2.6 }
const isStrait = (x: number, y: number) => x === OUTER.x && y >= 53 && y <= 57

const old = (rows: string[], x: number, y: number) => rows[y - AT]?.[x - AT]

/** Distance from a point to the sandbar that leads from an islet towards the middle. */
function toBar(x: number, y: number, from: { x: number; y: number }): number {
  const dx = MID - from.x
  const dy = MID - from.y
  const t = Math.max(0, Math.min(1, ((x - from.x) * dx + (y - from.y) * dy) / (dx * dx + dy * dy)))
  return Math.hypot(x - from.x - dx * t, y - from.y - dy * t)
}

const bar: boolean[] = []
const land: boolean[] = []
for (let y = 0; y < SIZE; y++) {
  for (let x = 0; x < SIZE; x++) {
    const kept = old(OLD_TERRAIN, x, y)
    const lagoon = Math.hypot(x - LAGOON.x, y - LAGOON.y) < LAGOON.r
    const main = Math.hypot(x - MID, y - MID) < 17 + 10 * noise(x, y, 7, 1)
    const islet = ISLETS.some((i) => Math.hypot(x - i.x, y - i.y) < i.r - 1 + 2 * noise(x, y, 3, 2))
    const sandbar = ISLETS.some((i) => toBar(x, y, i) < 1.1)
    const outer = Math.hypot(x - OUTER.x, y - OUTER.y) < OUTER.r
    const solid = kept === 's' || kept === 'g' || (!lagoon && (main || islet || outer))
    bar.push(!solid && sandbar)
    land.push(solid || sandbar)
  }
}
const isLand = (x: number, y: number) => x >= 0 && y >= 0 && x < SIZE && y < SIZE && land[y * SIZE + x]
const nearby = (x: number, y: number, reach: number, want: (x: number, y: number) => boolean) => {
  for (let dy = -reach; dy <= reach; dy++) {
    for (let dx = -reach; dx <= reach; dx++) if (want(x + dx, y + dy)) return true
  }
  return false
}

function terrainAt(x: number, y: number): string {
  const kept = old(OLD_TERRAIN, x, y)
  // its old outer beach is inland now: grass, except under the tide pools
  const cove = x >= 28 && x < 36 && y >= 28 && y < 36
  if (kept === 's' || kept === 'g') return cove || old(OLD_OBJECTS, x, y) === 'T' ? kept : 'g'
  if (isStrait(x, y)) return 'o'
  if (!isLand(x, y)) return nearby(x, y, 2, isLand) ? 'u' : 'o'
  if (bar[y * SIZE + x] || nearby(x, y, 1, (a, b) => !isLand(a, b))) return 's'
  const region = regionOf(x, y)
  if (region === 'obsidian') return 'v'
  if (region === 'highlands') return noise(x, y, 4, 3) > 0.42 ? 'h' : 'g'
  if (region === 'coral') return noise(x, y, 4, 4) > 0.5 ? 's' : 'g'
  return 'g'
}

// weighted by repetition: P palm, R rock, T tide pool, B bamboo, Y berry bush, K pine,
// C clay bank, I iron cave, F coral reef, O obsidian, X crystal, Q starlight crater
const NODES: Record<Region, { density: number; land: string; sand: string }> = {
  cove: { density: 0.07, land: 'PPRR', sand: 'PRT' },
  bamboo: { density: 0.17, land: 'BBBBBYYKK', sand: 'PBT' },
  coral: { density: 0.09, land: 'PPYR', sand: 'TTIP' },
  highlands: { density: 0.12, land: 'RRRIIKKKCC', sand: 'RCCP' },
  obsidian: { density: 0.11, land: 'OOOOXXRQ', sand: 'RRXO' },
}

function objectAt(x: number, y: number, terrain: string): string {
  const inOld = old(OLD_OBJECTS, x, y)
  const kept = old(OLD_TERRAIN, x, y)
  if (kept === 's' || kept === 'g') return inOld!
  if (bar[y * SIZE + x]) return '.'
  const region = regionOf(x, y)
  // reefs stand in the shallows, right beside land so they can be reached
  if (terrain === 'u' && region === 'coral') {
    const touches = isLand(x + 1, y) || isLand(x - 1, y) || isLand(x, y + 1) || isLand(x, y - 1)
    return touches && hash(x, y, 5) < 0.22 ? 'F' : '.'
  }
  if (!isLand(x, y)) return '.'
  if (isStrait(x, y)) return '.'
  // Starlight Ridge is where the craters are
  if (x < 18 && y < 18 && terrain === 'v' && hash(x, y, 9) < 0.14) return 'Q'
  const { density, land: inland, sand } = NODES[region]
  if (hash(x, y, 6) >= density) return '.'
  const pool = terrain === 's' ? sand : inland
  return pool[Math.floor(hash(x, y, 7) * pool.length)]
}

/** Sand belongs on the shore: away from water it is grass. Objects are still picked from the
 *  terrain before this, so no node moves. Sand and grass play the same. */
const inland = (x: number, y: number) =>
  !nearby(x, y, 1, (a, b) => 'uo'.includes(terrainAt(a, b)))

const terrain: string[] = []
const objects: string[] = []
for (let y = 0; y < SIZE; y++) {
  let t = ''
  let o = ''
  for (let x = 0; x < SIZE; x++) {
    const key = terrainAt(x, y)
    t += key === 's' && inland(x, y) ? 'g' : key
    // no tide pools on land: fish come from the sea. Dropped after picking, so no other node moves.
    o += objectAt(x, y, key).replace('T', '.')
  }
  terrain.push(t)
  objects.push(o)
}

const list = (rows: string[]) => rows.map((row) => `  '${row}',\n`).join('')
writeFileSync(
  new URL('../src/game/config/mapData.ts', import.meta.url),
  `// Generated by scripts/make-map.ts: edit the generator, not these rows.
export const TERRAIN = [
${list(terrain)}]

export const OBJECTS = [
${list(objects)}]
`,
)

const sqlFile = new URL('../supabase/migrations/001_init.sql', import.meta.url)
const sql = readFileSync(sqlFile, 'utf8')
const block = (name: string, rows: string[]) =>
  `"${name}": [\n${rows.map((row) => `    "${row}"`).join(',\n')}\n  ]`
const next = sql
  .replace(/"terrain": \[[^\]]*\]/, () => block('terrain', terrain))
  .replace(/"objects": \[[^\]]*\]/, () => block('objects', objects))
writeFileSync(sqlFile, next)
