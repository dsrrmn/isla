import assert from 'node:assert/strict'
import test from 'node:test'
import { CROPS, HELPERS, nodeHp, PLOT_COSTS } from '../config/economy.ts'
import { PLOT_IDS, STARTER_PLOTS, tiles } from '../config/mapLayout.ts'
import { createHelper, stepHelper } from '../engine/helperAI.ts'
import { TILE, World, type WorldEvent } from '../engine/world.ts'
import {
  applyAction,
  canPlace,
  defaultSave,
  nodeOn,
  parseSave,
  type Action,
  type SaveData,
} from './rules.ts'

const T0 = 1_000_000_000
const rich = (): SaveData => {
  const save = defaultSave()
  for (const key of Object.keys(save.inventory) as (keyof SaveData['inventory'])[]) save.inventory[key] = 999
  return save
}
const act = (save: SaveData, action: Action, now = T0) => applyAction(save, action, now)!
const refused = (save: SaveData, action: Action, now = T0) => assert.equal(applyAction(save, action, now), null)
const run = (world: World, seconds: number): WorldEvent[] => {
  const events: WorldEvent[] = []
  for (let t = 0; t < seconds; t += 1 / 60) events.push(...world.update(1 / 60))
  return events
}
const tap = (world: World, x: number, y: number) => world.press((x + 0.5) * TILE, (y + 0.5) * TILE)
const cove = tiles.filter((t) => STARTER_PLOTS.includes(t.plot))

test('finite stone cannot strand a fresh island', () => {
  const stone = cove.filter((t) => t.node === 'rock').reduce((n, t) => n + nodeHp('rock', t.x, t.y), 0)
  assert.ok(stone >= PLOT_COSTS[0].stone!, 'the cove pays for a first plot')
  assert.equal(HELPERS.crab.hire.stone, undefined, 'the stone helper needs only renewable wood')
})

test('a felled palm clears its tile, drops saplings and can be replanted and grown', () => {
  const tree = cove.find((t) => t.node === 'palm')!
  const at = { x: tree.x, y: tree.y }
  assert.equal(canPlace(defaultSave(), at.x, at.y), false)
  const felled = act(defaultSave(), { type: 'breakNode', ...at })
  assert.ok([1, 2].includes(felled.inventory.sapling))
  assert.equal(nodeOn(felled, at.x, at.y), undefined)
  assert.equal(canPlace(felled, at.x, at.y), true)
  refused(felled, { type: 'breakNode', ...at })

  const planted = act(felled, { type: 'plant', kind: 'palm', ...at })
  assert.equal(planted.inventory.sapling, felled.inventory.sapling - 1)
  assert.equal(canPlace(planted, at.x, at.y), false)
  const ripe = T0 + CROPS.palm.seconds * 1000
  refused(planted, { type: 'breakNode', ...at }, ripe - 1)
  const again = act(planted, { type: 'breakNode', ...at }, ripe)
  assert.deepEqual([again.planted, nodeOn(again, at.x, at.y)], [[], undefined])
  assert.ok(again.inventory.sapling > planted.inventory.sapling)
  assert.deepEqual(parseSave(JSON.stringify({ version: 2, ...planted }), T0).planted, planted.planted)
})

test('a fish spot runs out, leaves one fry and is restocked with it', () => {
  // reefs stand in the sea, so this one is reached from the land beside it
  const land = (x: number, y: number) => tiles.find((t) => t.x === x && t.y === y && !t.terrain.startsWith('water') && !t.node)
  const shore = (t: (typeof tiles)[number]) => land(t.x - 1, t.y) ?? land(t.x + 1, t.y) ?? land(t.x, t.y - 1) ?? land(t.x, t.y + 1)
  const reef = tiles.find((t) => t.node === 'coral_reef' && shore(t))!
  const at = { x: reef.x, y: reef.y }
  const stock = nodeHp('coral_reef', reef.x, reef.y)
  assert.ok(stock >= 4 && stock <= 6)
  const empty = act({ ...defaultSave(), plots: PLOT_IDS }, { type: 'breakNode', ...at })
  assert.equal(empty.inventory.fishFry, 1)
  assert.equal(nodeOn(empty, at.x, at.y), 'coral_reef', 'the reef itself stays')

  const world = new World(() => 0.5)
  Object.assign(world.avatar, { x: shore(reef)!.x, y: shore(reef)!.y })
  world.setProgress(empty)
  tap(world, at.x, at.y)
  assert.ok(run(world, 10).some((e) => e.type === 'arrive' && e.target === `restock:${at.x},${at.y}`))
  const full = act(empty, { type: 'restock', ...at })
  assert.equal(full.inventory.fishFry, 0)
  world.setProgress(full)
  assert.equal(world.nodeAt(at.x, at.y)!.hp, stock)

  // with no fry, the quiet pool can still be fished slowly, for ever
  world.setProgress({ ...empty, inventory: { ...empty.inventory, fishFry: 0 } })
  tap(world, at.x, at.y)
  const caught = run(world, 30).reduce((n, e) => n + (e.type === 'hit' ? e.amount : 0), 0)
  assert.ok(caught >= 5 && caught <= 20, `${caught}`)
  assert.ok(world.casting)
})

test('a moved chest takes its helpers with it and is never picked up', () => {
  const from = { x: 32, y: 29 }
  refused(rich(), { type: 'pickUp', ...from })
  const moved = act(rich(), { type: 'move', from, x: 31, y: 33 })
  const world = new World()
  world.setProgress(moved)
  assert.deepEqual([world.chest.x, world.chest.y, world.visitAt(31, 33)], [31, 33, 'chest'])
  const helper = createHelper('timber', world)
  assert.equal(Math.abs(helper.x - 31) + Math.abs(helper.y - 33), 1)
  world.setProgress(rich())
  for (let i = 0; i < 60 * 40; i++) stepHelper(helper, 1 / 60, world, () => 0)
  while (helper.mode !== 'rest') stepHelper(helper, 1 / 60, world, () => 0)
  assert.equal(Math.abs(helper.x - from.x) + Math.abs(helper.y - from.y), 1, 'back beside the chest where it is now')
})

test('turning swaps a two-wide footprint and survives a save', () => {
  let save = act(rich(), { type: 'cabin', x: 30, y: 32 })
  refused(save, { type: 'placeIndoor', item: 'cozy_couch', x: 13, y: 6 })
  save = act(save, { type: 'placeIndoor', item: 'cozy_couch', x: 13, y: 6, rot: 1 })
  refused(save, { type: 'placeIndoor', item: 'dining_chair', x: 13, y: 7 })
  refused(save, { type: 'placeIndoor', item: 'wall_painting', x: 1, y: 0, rot: 1 })
  refused(save, { type: 'moveIndoor', item: 'cozy_couch', from: { x: 13, y: 6 }, x: 13, y: 6, rot: 0 })
  save = act(save, { type: 'move', from: { x: 29, y: 30 }, x: 29, y: 30, rot: 3 })
  const kept = parseSave(JSON.stringify({ version: 2, ...save }), T0)
  assert.equal(kept.cabinDecor[0].rot, 1)
  assert.equal(kept.placedStructures.find((p) => p.id === 'sawmill')!.rot, 3)
})
