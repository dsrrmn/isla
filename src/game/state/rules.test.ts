import assert from 'node:assert/strict'
import test from 'node:test'
import { createHelper, stepHelper } from '../engine/helperAI.ts'
import { World } from '../engine/world.ts'
import {
  applyAction,
  canPlace,
  canUnlockPlot,
  chestLoot,
  cleanSign,
  cozyScore,
  defaultSave,
  emptyInventory,
  isUnlocked,
  parseSave,
  type Action,
  type SaveData,
} from './rules.ts'
import { nodeHp, PLOT_COSTS } from '../config/economy.ts'

const H = 3_600_000
const T0 = 1_000 * H
const rich = (): SaveData => ({
  ...defaultSave(),
  inventory: { ...emptyInventory(), wood: 999, stone: 999, fish: 999, planks: 999, cutStone: 999 },
})
const act = (save: SaveData, action: Action, now = T0) => applyAction(save, action, now)!

test('plots open only beside open land, cost more further out and clear 16 tiles', () => {
  assert.equal(canUnlockPlot(new Set(), '7,6'), true)
  assert.equal(canUnlockPlot(new Set(), '6,6'), false) // corner touches no open plot
  assert.equal(canUnlockPlot(new Set(), '7,7'), false) // already open
  assert.equal(canUnlockPlot(new Set(), '16,7'), false) // off the map
  const one = act(rich(), { type: 'unlockPlot', plot: '7,6' })
  assert.deepEqual([one.inventory.wood, one.inventory.stone], [949, 974])
  assert.equal(canUnlockPlot(new Set(one.plots), '6,6'), true)
  const two = act(one, { type: 'unlockPlot', plot: '6,6' })
  assert.deepEqual([two.inventory.wood, two.inventory.stone], [899, 949]) // same ring, same price
  const further = act(two, { type: 'unlockPlot', plot: '6,5' })
  assert.deepEqual([further.inventory.wood, further.inventory.stone], [749, 859]) // ring 2
  assert.deepEqual(PLOT_COSTS.map((c) => c.wood), [...PLOT_COSTS.map((c) => c.wood!)].sort((a, b) => a - b))
  const open = new Set(two.plots)
  let cleared = 0
  for (let y = 24; y < 28; y++) for (let x = 28; x < 32; x++) cleared += Number(isUnlocked(open, x, y))
  assert.equal(cleared, 16)
  assert.equal(applyAction(defaultSave(), { type: 'unlockPlot', plot: '7,6' }, T0), null)
})

test('chest accrues from hire time and stops at the capacity', () => {
  const hired = act(rich(), { type: 'hire', id: 'timber' })
  assert.deepEqual(chestLoot(hired, T0), {}) // no payout for time before hiring
  assert.equal(chestLoot(hired, T0 + H).wood, 30)
  assert.equal(chestLoot(hired, T0 + 100 * H).wood, 240) // 8h cap
  assert.deepEqual(chestLoot(hired, T0 - 5 * H), {}) // clock moved backwards
  for (const [stage, hours] of [[1, 12], [2, 16], [3, 24]]) {
    assert.equal(chestLoot({ ...hired, lighthouse: stage }, T0 + 100 * H).wood, 30 * hours)
  }
})

test('an upgrade does not reprice hours already earned', () => {
  const hired = act(rich(), { type: 'hire', id: 'timber' })
  const upgraded = act(hired, { type: 'upgradeHelper', id: 'timber' }, T0 + H)
  assert.equal(chestLoot(upgraded, T0 + H).wood, 30)
})

test('collect grants whole amounts and keeps the fraction', () => {
  const hired = act(rich(), { type: 'hire', id: 'crab' })
  const half = act(hired, { type: 'collect' }, T0 + 1.5 * H) // 37.5 stone
  assert.equal(half.inventory.stone - hired.inventory.stone, 37)
  assert.equal(half.helpers.crab.banked, 0.5)
  assert.equal(applyAction(half, { type: 'collect' }, T0 + 1.5 * H), null)
})

test('each station queues two batches, claimable only when done', () => {
  let save = act(rich(), { type: 'startCraft', recipe: 'planks' })
  save = act(save, { type: 'startCraft', recipe: 'planks' })
  assert.equal(applyAction(save, { type: 'startCraft', recipe: 'planks' }, T0), null)
  save = act(save, { type: 'startCraft', recipe: 'cutStone' }) // the kiln has its own slots
  const claim: Action = { type: 'claimCraft', recipe: 'planks', slot: 0 }
  assert.equal(applyAction(save, claim, T0 + 29_999), null)
  const claimed = act(save, claim, T0 + 30_000)
  assert.equal(claimed.inventory.planks, 1001)
  assert.equal(claimed.inventory.wood, 979)
  assert.equal(claimed.jobs.planks[0], null)
})

test('lighthouse needs its plot and builds three stages', () => {
  assert.equal(applyAction(rich(), { type: 'buildLighthouse' }, T0), null)
  let save = { ...rich(), plots: ['9,7'] }
  for (let i = 0; i < 3; i++) save = act(save, { type: 'buildLighthouse' })
  assert.equal(save.lighthouse, 3)
  assert.equal(save.inventory.fish, 979)
  assert.equal(applyAction(save, { type: 'buildLighthouse' }, T0), null)
})

test('decor costs on placing, moves for free and refunds on pick-up', () => {
  const start = rich()
  const placed = act(start, { type: 'place', item: 'wood_bench', x: 31, y: 33 })
  assert.equal(placed.inventory.planks, 997)
  assert.equal(cozyScore(placed), 5)
  const moved = act(placed, { type: 'move', from: { x: 31, y: 33 }, x: 32, y: 33 })
  assert.equal(moved.inventory.planks, 997)
  assert.equal(moved.placedDecor[0].x, 32)
  const lifted = act(moved, { type: 'pickUp', x: 32, y: 33 })
  assert.deepEqual([lifted.inventory, lifted.placedDecor], [start.inventory, []])
})

test('nothing goes on nodes, props, stations, water, fog or the lighthouse site', () => {
  const save = { ...rich(), plots: ['9,7', '6,7'] }
  for (const [x, y] of [[28, 28], [32, 29], [29, 30], [8, 9], [25, 25], [36, 29]]) {
    assert.equal(canPlace(save, x, y), false, `${x},${y}`)
  }
  assert.equal(canPlace(save, 31, 33), true)
})

test('stations can be moved but never removed or duplicated', () => {
  assert.equal(applyAction(rich(), { type: 'pickUp', x: 29, y: 30 }, T0), null)
  assert.equal(applyAction(rich(), { type: 'place', item: 'kiln', x: 31, y: 33 }, T0), null)
  const moved = act(rich(), { type: 'move', from: { x: 29, y: 30 }, x: 31, y: 33 })
  assert.equal(moved.placedStructures.find((p) => p.id === 'sawmill')!.x, 31)
})

test('signboard drops emoji and stops at 140 characters', () => {
  // pictograph, ZWJ family, flag, keycap, skin tone
  const noisy = 'a\u{1F600}\u{1F468}\u{200D}\u{1F469}\u{1F1EB}\u{1F1F7}1\u{FE0F}\u{20E3}\u{1F44D}\u{1F3FD}b'
  assert.equal(cleanSign(noisy), 'a1b')
  assert.equal(cleanSign('x'.repeat(150)).length, 140)
})

test('a step 3 save keeps progress but gets no free plots', () => {
  const old = JSON.stringify({
    version: 1,
    inventory: { wood: 7, planks: 3 },
    unlocked: ['2,3', '1,0', '7,4'],
    lighthouse: 2,
    jobs: [{ recipe: 'cutStone', endsAt: T0 - 1 }, null],
    sign: 'hi',
  })
  const save = parseSave(old, T0)
  assert.deepEqual([save.inventory.wood, save.inventory.planks, save.sign], [7, 3, 'hi'])
  assert.deepEqual(save.plots, ['9,7']) // only what the lighthouse stands on
  assert.deepEqual(save.jobs, { planks: [null, null], cutStone: [T0 - 1, null] })
  assert.equal(save.placedStructures.length, 5)
})

test('bad saved items drop out and a missing station returns', () => {
  const raw = JSON.stringify({
    version: 2,
    plots: ['20,20', '7,6'],
    placedStructures: [{ id: 'kiln', x: 31, y: 33 }, { id: 'kiln', x: 32, y: 33 }, { id: 'sawmill', x: 0, y: 0 }],
    placedDecor: [{ id: 'campfire', x: 31, y: 33 }, { id: 'nope', x: 32, y: 33 }],
  })
  const save = parseSave(raw, T0)
  assert.deepEqual(save.plots, ['7,6'])
  assert.deepEqual(save.placedStructures.map((p) => p.id).sort(), ['harvest_chest', 'kiln', 'sawmill', 'signboard', 'workbench'])
  assert.deepEqual(save.placedDecor, [])
  assert.equal(parseSave('not json', T0).inventory.wood, 0)
})

test('a 16x16 save moves to the middle of the big world, once', () => {
  const v1 = JSON.stringify({
    version: 1,
    inventory: { wood: 40 },
    plots: ['1,0', '3,1'],
    lighthouse: 1,
    placedStructures: [{ id: 'sawmill', x: 6, y: 9 }, { id: 'kiln', x: 5, y: 8 }, { id: 'workbench', x: 10, y: 6 }],
    placedDecor: [{ id: 'wood_bench', x: 7, y: 9 }, { id: 'lantern', x: 4, y: 3 }],
  })
  const moved = parseSave(v1, T0)
  assert.deepEqual(moved.plots, ['7,6', '9,7'])
  assert.deepEqual(moved.placedStructures, [
    { id: 'sawmill', x: 30, y: 33 },
    { id: 'kiln', x: 29, y: 32 },
    { id: 'workbench', x: 34, y: 30 },
    { id: 'lantern', x: 28, y: 27 }, // on the plot bought at the old 1,0
    { id: 'signboard', x: 31, y: 29 },
    { id: 'harvest_chest', x: 32, y: 29 },
  ])
  assert.equal(moved.placedDecor.length + moved.placedStructures.length, 7, 'nothing is lost')
  const again = parseSave(JSON.stringify({ version: 2, ...moved }), T0)
  assert.deepEqual(again, moved)
})

test('better axes pay more per node and 1.5x carries its fraction', () => {
  const harvest = (axe: number) => {
    const world = new World(() => 0.5)
    world.setProgress({ ...defaultSave(), tools: { axe, pickaxe: 1 } })
    world.press(456, 456) // the palm at 28,28
    const amounts: number[] = []
    for (let t = 0; t < 8; t += 1 / 60) {
      for (const e of world.update(1 / 60)) if (e.type === 'hit') amounts.push(e.amount)
    }
    return amounts
  }
  assert.deepEqual(harvest(1), [1, 1, 1, 1, 1])
  assert.deepEqual(harvest(2), [3, 3, 1]) // 7.5 owed, the half carries over
  assert.deepEqual(harvest(3), [6, 4])
})

test('helpers roam to nodes without damaging them', () => {
  const world = new World()
  world.setProgress(defaultSave())
  const helper = createHelper('crab', world)
  let worked = false
  for (let i = 0; i < 60 * 30; i++) worked = !!stepHelper(helper, 1 / 60, world) || worked
  assert.equal(worked, true)
  assert.ok(world.nodes.every((n) => n.hp === nodeHp(n.kind, n.x, n.y)))
})
