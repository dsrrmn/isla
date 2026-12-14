import assert from 'node:assert/strict'
import test from 'node:test'
import { CABIN_COST, CABIN_ITEMS } from '../config/economy.ts'
import { ROOM_ENTRY } from '../config/cabinLayout.ts'
import { TILE, World, type WorldEvent } from '../engine/world.ts'
import {
  applyAction,
  canFurnish,
  canPlace,
  canPlaceCabin,
  cozyScore,
  defaultSave,
  doorstep,
  emptyInventory,
  parseSave,
  type Action,
  type SaveData,
} from './rules.ts'

const rich = (): SaveData => ({
  ...defaultSave(),
  inventory: { ...emptyInventory(), wood: 999, stone: 999, fish: 999, planks: 999, cutStone: 999 },
})
const act = (save: SaveData, action: Action) => applyAction(save, action, 0)!
const refused = (save: SaveData, action: Action) => assert.equal(applyAction(save, action, 0), null)

/** The first open 2x2 spot on the starter cove. */
const spot = (() => {
  for (let y = 28; y < 36; y++) {
    for (let x = 28; x < 36; x++) if (canPlaceCabin(rich(), x, y)) return { x, y }
  }
  throw new Error('no room for a cabin on the starter cove')
})()
const built = () => act(rich(), { type: 'cabin', ...spot })

function walk(world: World): WorldEvent[] {
  const events: WorldEvent[] = []
  for (let t = 0; t < 15; t += 1 / 60) events.push(...world.update(1 / 60))
  return events
}
const tap = (world: World, x: number, y: number) => world.press((x + 0.5) * TILE, (y + 0.5) * TILE)

test('the cabin is not there at the start, is paid for once and then moves for free', () => {
  assert.equal(defaultSave().cabin, null)
  refused(defaultSave(), { type: 'cabin', ...spot })
  const save = built()
  assert.equal(save.inventory.planks, 999 - CABIN_COST.planks!)
  assert.equal(save.inventory.wood, 999 - CABIN_COST.wood!)
  for (const t of [spot, { x: spot.x + 1, y: spot.y + 1 }, doorstep(spot)]) {
    assert.equal(canPlace(save, t.x, t.y), false, 'the footprint and doorstep are taken')
  }
  assert.equal(canPlaceCabin(save, spot.x, spot.y), true, 'its own spot does not block a move')
  const moved = act(save, { type: 'cabin', ...spot })
  assert.deepEqual(moved.inventory, save.inventory)
})

test('furniture needs its layer free and the right surface', () => {
  refused(rich(), { type: 'placeIndoor', item: 'bookshelf', x: 6, y: 6 }) // no cabin yet
  let save = act(built(), { type: 'placeIndoor', item: 'woven_carpet', x: 6, y: 6 })
  save = act(save, { type: 'placeIndoor', item: 'wooden_table', x: 6, y: 6 }) // on the rug
  refused(save, { type: 'placeIndoor', item: 'dining_chair', x: 7, y: 6 }) // under the table
  assert.equal(canFurnish(save, 'wall_painting', 1, 0), true)
  assert.equal(canFurnish(save, 'wall_painting', 6, 6), false, 'paintings only hang on the wall')
  assert.equal(canFurnish(save, 'bookshelf', 1, 0), false, 'nothing stands on the wall')
  assert.equal(canFurnish(save, 'double_bed', 13, 6), false, 'no hanging over the edge')
  assert.equal(canFurnish(save, 'bookshelf', 4, 2), false, 'the partition is solid')
  assert.equal(cozyScore(save), CABIN_ITEMS.woven_carpet.cozy + CABIN_ITEMS.wooden_table.cozy)

  const moved = act(save, { type: 'moveIndoor', item: 'wooden_table', from: { x: 6, y: 6 }, x: 7, y: 6 })
  assert.ok(moved.cabinDecor.some((d) => d.id === 'wooden_table' && d.x === 7))
  const emptied = act(moved, { type: 'pickUpIndoor', item: 'wooden_table', x: 7, y: 6 })
  assert.equal(emptied.inventory.planks, save.inventory.planks + CABIN_ITEMS.wooden_table.cost.planks!)
  assert.equal(emptied.cabinDecor.length, 1)
})

test('a save keeps the cabin and drops furniture that no longer fits', () => {
  const save = act(built(), { type: 'placeIndoor', item: 'retro_radio', x: 2, y: 8 })
  const kept = parseSave(JSON.stringify({ version: 2, ...save }))
  assert.deepEqual([kept.cabin, kept.cabinDecor], [save.cabin, save.cabinDecor])
  const bad = { ...save, cabinDecor: [{ id: 'retro_radio', x: -1, y: 0 }, { id: 'throne', x: 2, y: 2 }] }
  assert.deepEqual(parseSave(JSON.stringify({ version: 2, ...bad })).cabinDecor, [])
})

test('tapping the cabin walks to the door; the doormat leads back out', () => {
  const save = act(built(), { type: 'placeIndoor', item: 'retro_radio', x: 2, y: 8 })
  const world = new World(() => 0.5)
  world.setProgress(save)
  tap(world, spot.x + 1, spot.y)
  assert.deepEqual(walk(world).filter((e) => e.type === 'arrive'), [{ type: 'arrive', target: 'cabin' }])
  assert.deepEqual({ x: world.avatar.x, y: world.avatar.y }, doorstep(spot))

  world.enter()
  assert.deepEqual({ x: world.avatar.x, y: world.avatar.y }, ROOM_ENTRY)
  assert.deepEqual(walk(world), [], 'arriving inside does not walk straight out again')
  tap(world, 2, 8)
  assert.deepEqual(walk(world), [{ type: 'arrive', target: 'radio' }])
  assert.equal(world.canWalkRoom(2, 8), false)
  tap(world, 7, 11)
  assert.deepEqual(walk(world), [{ type: 'arrive', target: 'doormat' }])
  world.leave()
  assert.deepEqual({ x: world.avatar.x, y: world.avatar.y }, doorstep(spot))
})
