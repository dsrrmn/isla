import assert from 'node:assert/strict'
import test from 'node:test'
import { PLOT_IDS, poiAt, SPAWN, STARTER_PLOTS, tileAt, tiles, type Point } from '../config/mapLayout.ts'
import { fogEdgeAlpha } from '../../assets/spriteBaker.ts'
import { defaultSave, tileKey } from '../state/rules.ts'
import { findPath, fogField, RING, ringAligned, TILE, World, type WorldEvent } from './world.ts'

const at = (x: number, y: number) => [(x + 0.5) * TILE, (y + 0.5) * TILE] as const
const fresh = (tools = { axe: 1, pickaxe: 1 }) => {
  const world = new World(() => 0.5)
  world.setProgress({ ...defaultSave(), tools })
  return world
}

function run(world: World, seconds: number): WorldEvent[] {
  const events: WorldEvent[] = []
  for (let t = 0; t < seconds; t += 1 / 60) events.push(...world.update(1 / 60))
  return events
}
/** Advances until the predicate is true, returning what happened on the way. */
function until(world: World, done: () => boolean, limit = 15): WorldEvent[] {
  const events: WorldEvent[] = []
  for (let t = 0; t < limit && !done(); t += 1 / 60) events.push(...world.update(1 / 60))
  assert.ok(done(), 'condition not reached')
  return events
}
const amount = (events: WorldEvent[]) =>
  events.reduce((sum, e) => sum + (e.type === 'hit' ? e.amount : 0), 0)
const arrivals = (events: WorldEvent[]) => events.filter((e) => e.type === 'arrive')

test('the enlarged cove holds the starting layout', () => {
  const cove = tiles.filter((t) => STARTER_PLOTS.includes(t.plot))
  assert.equal(cove.length, 64)
  assert.ok(cove.every((t) => t.x >= 28 && t.x <= 35 && t.y >= 28 && t.y <= 35))
  const count = (kind: string) => cove.filter((t) => t.node === kind).length
  assert.deepEqual([count('palm'), count('rock'), count('tide_pool')], [3, 3, 2])
  assert.equal(defaultSave().placedStructures.length, 5)
})

test('one tap harvests a node until it is gone', () => {
  const world = fresh()
  world.press(...at(28, 28))
  const events = run(world, 8)
  assert.equal(amount(events), 5)
  assert.equal(events.filter((e) => e.type === 'break').length, 1)
})

test('the ring pauses the harvest, and an aligned tap is a 3x critical that keeps it going', () => {
  const world = fresh()
  world.press(...at(28, 28))
  until(world, () => !!world.ring)
  until(world, () => ringAligned(world.ring!.age))
  world.press(...at(28, 28))
  assert.equal(amount(world.update(0)), 3)
  assert.equal(world.nodeAt(28, 28)!.hp, 0)
})

test('a mistimed ring tap misses and the harvest carries on', () => {
  const world = fresh()
  world.press(...at(28, 28))
  until(world, () => !!world.ring)
  run(world, RING.grace + 0.05)
  world.press(...at(28, 28))
  const events = run(world, 3)
  assert.equal(events.filter((e) => e.type === 'miss').length, 1)
  assert.equal(amount(events), 1)
})

test('tapping anywhere else stops the harvest', () => {
  for (const [x, y] of [[31, 33], [29, 30], [25, 25]]) {
    const world = fresh()
    world.press(...at(28, 28))
    until(world, () => world.nodeAt(28, 28)!.hp < 5)
    world.press(...at(x, y))
    assert.equal(world.harvestProgress(), null)
    assert.equal(amount(run(world, 4)), 0, `${x},${y}`)
  }
})

test('the countdown follows HP, tool damage and the ring', () => {
  const firstSwing = (axe: number) => {
    const world = fresh({ axe, pickaxe: 1 })
    world.press(...at(28, 28))
    until(world, () => world.nodeAt(28, 28)!.hp < 5)
    return world.harvestProgress()!.seconds
  }
  // 4 swings left: 0.6 + 0.6 + 0.6 + 1.2 while the 4th swing's ring is open
  assert.ok(Math.abs(firstSwing(1) - 3) < 0.05)
  assert.ok(Math.abs(firstSwing(3) - 0.6) < 0.05)
})

test('structures act only once the islander is beside them', () => {
  for (const [x, y, target] of [[32, 29, 'chest'], [31, 29, 'sign'], [29, 30, 'sawmill'], [34, 30, 'workbench']] as const) {
    const world = fresh()
    world.press(...at(x, y))
    assert.equal(arrivals(world.update(1 / 60)).length, 0, `${target} too early`)
    const events = run(world, 5)
    assert.deepEqual(arrivals(events), [{ type: 'arrive', target }])
    assert.equal(Math.abs(world.avatar.x - x) + Math.abs(world.avatar.y - y), 1)
  }
})

test('tapping elsewhere drops the queued visit', () => {
  const world = fresh()
  world.press(...at(32, 29))
  run(world, 0.1)
  world.press(...at(31, 33))
  assert.equal(arrivals(run(world, 5)).length, 0)
})

test('a felled palm stays down; other nodes respawn within 8-15s', () => {
  const world = fresh()
  world.press(...at(28, 28))
  until(world, () => world.nodeAt(28, 28)!.hp === 0)
  const bush = world.nodes.find((n) => n.kind === 'berry_bush')!
  bush.hp = 0
  bush.respawnIn = 12
  run(world, 11)
  assert.equal(bush.hp, 0)
  run(world, 2)
  assert.equal(bush.hp, 5)
  run(world, 30)
  assert.equal(world.nodeAt(28, 28)!.hp, 0)
  assert.equal(world.canWalk(28, 28), true, 'the stump tile is open land')
})

test('with every plot open and the bridge up, all land and every node can be walked to from the start', () => {
  const world = new World()
  world.setProgress({ ...defaultSave(), plots: PLOT_IDS })
  const dry = (x: number, y: number) => {
    const tile = tileAt(x, y)
    // the bridge is a way over water; caches and structures are in the way
    if (poiAt(x, y)) return poiAt(x, y)!.kind === 'bridge'
    return !!tile && !tile.terrain.startsWith('water')
  }
  const seen = new Set([tileKey(SPAWN.x, SPAWN.y)])
  const queue: Point[] = [SPAWN]
  for (const here of queue) {
    for (const [dx, dy] of [[0, 1], [1, 0], [-1, 0], [0, -1]]) {
      const next = { x: here.x + dx, y: here.y + dy }
      if (seen.has(tileKey(next.x, next.y)) || !dry(next.x, next.y)) continue
      seen.add(tileKey(next.x, next.y))
      queue.push(next)
    }
  }
  const land = tiles.filter((t) => dry(t.x, t.y))
  assert.deepEqual(land.filter((t) => !seen.has(tileKey(t.x, t.y))).length, 0, 'cut-off land')
  // reefs stand in the water, so standing on a neighbouring shore is enough
  const stranded = tiles.filter(
    (t) =>
      t.node &&
      ![[0, 1], [1, 0], [-1, 0], [0, -1]].some(([dx, dy]) => seen.has(tileKey(t.x + dx, t.y + dy))),
  )
  assert.deepEqual(stranded.map((t) => tileKey(t.x, t.y)), [])
})

test('a path walks around blocked tiles', () => {
  const wall = (x: number, y: number) => x >= 0 && x < 5 && y >= 0 && y < 5 && !(x === 2 && y < 4)
  const path = findPath({ x: 0, y: 0 }, (p) => p.x === 4 && p.y === 0, wall)!
  assert.equal(path.length, 12)
  assert.deepEqual(path.at(-1), { x: 4, y: 0 })
})

test('mist thickens with distance from open land and feathers onto its edge', () => {
  // one open 4x4 plot, tiles 28..31
  const open = (x: number, y: number) => x >= 28 && x <= 31 && y >= 28 && y <= 31
  const depth = new Uint8Array(64 * 64)
  const edges = new Uint8Array(64 * 64)
  fogField(open, depth, edges)
  const at = (grid: Uint8Array, x: number, y: number) => grid[y * 64 + x]
  assert.deepEqual(
    [[28, 28], [27, 28], [27, 27], [26, 28], [25, 25], [0, 0]].map(([x, y]) => at(depth, x, y)),
    [0, 1, 1, 2, 3, 3],
  )
  assert.equal(at(edges, 29, 29), 0, 'inner tiles stay clear')
  assert.equal(at(edges, 27, 28), 0, 'locked tiles carry no edge mask')
  const corner = at(edges, 28, 28)
  // the corner takes the strongest neighbour once, never a sum
  assert.equal(fogEdgeAlpha(corner, 0, 0), 0.28)
  assert.deepEqual([0, 2, 4, 6].map((x) => fogEdgeAlpha(at(edges, 28, 29), x, 8)), [0.28, 0.14, 0.06, 0])
})
