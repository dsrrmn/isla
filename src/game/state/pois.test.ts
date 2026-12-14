import assert from 'node:assert/strict'
import test from 'node:test'
import { assertMatrix } from '../../assets/spriteBaker.ts'
import { cabinExterior, cabinIcons, indoorDecor } from '../../assets/sprites/indoorDecor.ts'
import { blueprintSprites, poiSprites } from '../../assets/sprites/pois.ts'
import { CACHE_LOOT, RECIPES, STRUCTURES } from '../config/economy.ts'
import { POIS, poiById, poiTiles } from '../config/mapLayout.ts'
import { TILE, World, type WorldEvent } from '../engine/world.ts'
import {
  applyAction,
  canPlace,
  craftSeconds,
  defaultSave,
  emptyInventory,
  isStructure,
  parseSave,
  type Action,
  type SaveData,
} from './rules.ts'

const T0 = 3_600_000_000
const everywhere = Array.from({ length: 256 }, (_, i) => `${i % 16},${Math.floor(i / 16)}`)
const rich = (plots = everywhere): SaveData => ({
  ...defaultSave(),
  plots,
  inventory: { ...emptyInventory(), wood: 9999, stone: 9999, fish: 0, planks: 999, cutStone: 999 },
})
const act = (save: SaveData, action: Action) => applyAction(save, action, T0)!
const repairAll = (save: SaveData) =>
  POIS.filter(isStructure).reduce((s, p) => act(s, { type: 'repairPoi', id: p.id }), save)

test('every painted sprite is a valid matrix', () => {
  const painted = { ...poiSprites, ...blueprintSprites, ...cabinExterior, ...cabinIcons, ...indoorDecor }
  for (const [name, matrix] of Object.entries(painted)) {
    assertMatrix(name, matrix)
    assert.ok(matrix.some((row) => /[^.]/.test(row)), name)
  }
})

test('there are 14 caches with loot and 9 structures', () => {
  const caches = POIS.filter((p) => !isStructure(p)).map((p) => p.id)
  assert.equal(caches.length, 14)
  assert.deepEqual(Object.keys(CACHE_LOOT).sort(), caches.sort())
  assert.equal(POIS.filter(isStructure).length, 9)
})

test('a cache pays once, only on an open plot, and hands over its blueprint', () => {
  const loot: Action = { type: 'lootPoi', id: 'crate_southwest' }
  assert.equal(applyAction(defaultSave(), loot, T0), null)
  const save = act(rich(), loot)
  assert.equal(save.inventory.planks, 999 + 12)
  assert.deepEqual(save.unlockedBlueprints, ['captains_wheel'])
  assert.equal(applyAction(save, loot, T0), null)
  assert.equal(applyAction(save, { type: 'lootPoi', id: 'windmill_meadow' }, T0), null)
})

test('blueprint decor needs its blueprint', () => {
  const place: Action = { type: 'place', item: 'captains_wheel', x: 30, y: 30 }
  assert.equal(applyAction(rich(), place, T0), null)
  assert.ok(act(act(rich(), { type: 'lootPoi', id: 'crate_southwest' }), place))
})

test('a repair is paid once and windmills speed up crafting', () => {
  const repair: Action = { type: 'repairPoi', id: 'windmill_meadow' }
  assert.equal(applyAction({ ...rich(), inventory: defaultSave().inventory }, repair, T0), null)
  const one = act(rich(), repair)
  assert.equal(one.inventory.planks, 999 - STRUCTURES.windmill.cost.planks!)
  assert.equal(applyAction(one, repair, T0), null)
  const two = act(one, { type: 'repairPoi', id: 'windmill_highlands' })
  assert.equal(craftSeconds('planks', two.repairedPois), RECIPES.planks.seconds / 1.5)
  assert.equal(act(two, { type: 'startCraft', recipe: 'planks' }).jobs.planks[0], T0 + 20_000)
})

test('a watchtower clears the 3x3 plots around it for free', () => {
  const save = act(rich(['11,6']), { type: 'repairPoi', id: 'tower_highlands' })
  const expected = [10, 11, 12].flatMap((x) => [5, 6, 7].map((y) => `${x},${y}`))
  assert.deepEqual([...save.plots].sort(), expected.sort())
})

test('POI tiles cannot be built on, and decor already there is refunded on load', () => {
  assert.equal(canPlace(rich(), 17, 28), false)
  const old = { version: 2, plots: ['4,7'], placedDecor: [{ id: 'campfire', x: 17, y: 28 }] }
  const save = parseSave(JSON.stringify(old), T0)
  assert.deepEqual(save.placedDecor, [])
  assert.deepEqual([save.inventory.wood, save.inventory.stone], [10, 5])
})

test('POI state survives a save and drops unknown ids', () => {
  const raw = { version: 2, lootedPois: ['relic_north', 'nope'], repairedPois: ['bridge_south', 'relic_north'] }
  const save = parseSave(JSON.stringify(raw), T0)
  assert.deepEqual(save.lootedPois, ['relic_north'])
  assert.deepEqual(save.repairedPois, ['bridge_south'])
})

const walk = (world: World, seconds: number): WorldEvent[] => {
  const events: WorldEvent[] = []
  for (let t = 0; t < seconds; t += 1 / 30) events.push(...world.update(1 / 30))
  return events
}
const tap = (world: World, x: number, y: number) => world.press((x + 0.5) * TILE, (y + 0.5) * TILE)

test('every POI can be walked to and visited once the bridge stands', () => {
  for (const poi of POIS) {
    const world = new World(() => 0.5)
    const save = rich()
    // the islet is only reachable over the bridge
    if (poi.kind !== 'bridge') save.repairedPois = ['bridge_south']
    world.setProgress(save)
    tap(world, poi.x, poi.y)
    const events = walk(world, 40)
    assert.ok(events.some((e) => e.type === 'arrive' && e.target === `poi:${poi.id}`), poi.id)
  }
})

test('the islet is cut off until the bridge is repaired', () => {
  const world = new World(() => 0.5)
  world.setProgress(rich())
  const islet = poiById('crate_islet')!
  const beside = (p: { x: number; y: number }) => Math.abs(p.x - islet.x) + Math.abs(p.y - islet.y) === 1
  assert.equal(world.route({ x: 31, y: 32 }, beside), null)
  world.setProgress(repairAll(rich()))
  assert.ok(world.route({ x: 31, y: 32 }, beside))
  for (const t of poiTiles(poiById('bridge_south')!)) assert.ok(world.canWalk(t.x, t.y))
})

test('waystones teleport beside the stone', () => {
  const world = new World(() => 0.5)
  world.setProgress(repairAll(rich()))
  for (const poi of POIS.filter((p) => p.kind === 'waystone')) {
    assert.ok(world.teleport(poi))
    assert.equal(Math.abs(world.avatar.x - poi.x) + Math.abs(world.avatar.y - poi.y), 1)
  }
})

test('the repaired pier opens a fishing spot with half again the fish', () => {
  const world = new World(() => 0.5)
  const { spot } = poiById('pier_lagoon')!
  world.setProgress(rich())
  assert.equal(world.nodeAt(spot!.x, spot!.y), undefined)
  world.setProgress(repairAll(rich()))
  tap(world, spot!.x, spot!.y)
  const events: WorldEvent[] = []
  for (let t = 0; t < 40 && !events.some((e) => e.type === 'break'); t += 1 / 30) events.push(...world.update(1 / 30))
  // 5 HP at 1.5 fish a hit, the half carried over
  assert.equal(events.reduce((n, e) => n + (e.type === 'hit' ? e.amount : 0), 0), 7)
})
