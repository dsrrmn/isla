import assert from 'node:assert/strict'
import test from 'node:test'
import { FARM_CROPS, GROW_UP_MS, grassDrop, isGrassTile, PRODUCE_MAX, PRODUCE_MS, WATERED_MS, WILD } from '../config/farming.ts'
import { nodeHp, PLOT_COSTS } from '../config/economy.ts'
import { PLOT_IDS, plotRing, poiAt, STARTER_PLOTS, tiles } from '../config/mapLayout.ts'
import { TILE, World, type WorldEvent } from '../engine/world.ts'
import { animalsOf, cropAt, cropStage, farmAction, fenceLinks, hasGrass, nearWater, produce, type Held } from './farm.ts'
import { applyAction, canPlace, defaultSave, emptyInventory, parseSave, type Action, type SaveData } from './rules.ts'

const T0 = 1_000_000_000
const rich = (plots = PLOT_IDS): SaveData => ({
  ...defaultSave(),
  plots,
  inventory: {
    ...emptyInventory(),
    wood: 999, stone: 999, planks: 999, cutStone: 999,
    hoe: 1, wateringCan: 1, wheat: 20, wheatSeeds: 20, carrot: 5, compost: 5,
  },
})
const act = (save: SaveData, action: Action, now = T0) => {
  const next = applyAction(save, action, now)
  assert.ok(next, JSON.stringify(action))
  return next
}
const refused = (save: SaveData, action: Action, now = T0) => assert.equal(applyAction(save, action, now), null)

/** An open, grassless tile far enough from water to dry out. */
const dry = tiles.find((t) => t.terrain === 'grass' && !isGrassTile(t.x, t.y) && canPlace(rich(), t.x, t.y) && !nearWater(rich(), t.x, t.y))!
const at = { x: dry.x, y: dry.y }
const sown = () => act(act(rich(), { type: 'farm', op: 'till', ...at }), { type: 'farm', op: 'sow', kind: 'wheat', ...at })
const stage = (save: SaveData, now: number) => cropStage(save, cropAt(save, at.x, at.y)!, now)
const { seconds } = FARM_CROPS.wheat

test('dry soil grows at 35 percent, watered soil at full speed until it dries', () => {
  const save = sown()
  assert.equal(stage(save, T0 + seconds * 1000), 1, 'dry: a third of the way after the full time')
  assert.equal(stage(save, T0 + (seconds / 0.35) * 1000 + 1000), 3, 'never wilts, just slow')
  const wet = act(save, { type: 'farm', op: 'water', ...at })
  assert.equal(stage(wet, T0 + seconds * 1000), 3)
  // watering half way through banks the dry half first
  const later = act(save, { type: 'farm', op: 'water', ...at }, T0 + 100_000)
  assert.equal(cropAt(later, at.x, at.y)!.grown, 35)
  const after = T0 + 100_000 + WATERED_MS * 3
  assert.equal(stage(later, after), 3)
})

test('a Stone Well keeps soil wet and banks growth when it is lifted', () => {
  const beside = tiles.find((t) => canPlace(sown(), t.x, t.y) && Math.max(Math.abs(t.x - at.x), Math.abs(t.y - at.y)) <= 2)!
  const well = act(sown(), { type: 'place', item: 'stone_well', x: beside.x, y: beside.y }, T0)
  assert.ok(nearWater(well, at.x, at.y))
  const gone = act(well, { type: 'pickUp', x: beside.x, y: beside.y }, T0 + 120_000)
  assert.equal(cropAt(gone, at.x, at.y)!.grown, 120)
  assert.equal(stage(gone, T0 + 120_000), 1)
})

test('till, sow, fertilize and harvest; tilled soil cannot be built on', () => {
  refused(defaultSave(), { type: 'farm', op: 'till', x: 31, y: 32 })
  let save = sown()
  refused(save, { type: 'place', item: 'wood_bench', ...at })
  refused(save, { type: 'farm', op: 'untill', ...at })
  refused(save, { type: 'farm', op: 'harvest', ...at })
  save = act(save, { type: 'farm', op: 'fertilize', ...at })
  assert.ok(stage(save, T0) >= 1)
  save = act(save, { type: 'farm', op: 'fertilize', ...at }, T0 + 1000)
  const ripe = act(save, { type: 'farm', op: 'harvest', ...at }, T0 + 2_000_000)
  assert.equal(ripe.inventory.wheat, 21)
  assert.ok(ripe.inventory.wheatSeeds >= 20)
  assert.deepEqual(ripe.plantedCrops, [])
  assert.deepEqual(parseSave(JSON.stringify({ version: 3, ...save }), T0 + 1000).plantedCrops, save.plantedCrops)
})

test('grass is cut once, seeds a new farmer and can supply every crop', () => {
  const cove = tiles.filter((t) => STARTER_PLOTS.includes(t.plot) && hasGrass(defaultSave(), t.x, t.y))
  assert.ok(cove.length >= 5, `${cove.length} tufts in the cove`)
  const tuft = { x: cove[0].x, y: cove[0].y }
  const cut = act(defaultSave(), { type: 'farm', op: 'cutGrass', ...tuft })
  assert.equal(cut.inventory.wheatSeeds, 1, 'never left with no seeds')
  refused(cut, { type: 'farm', op: 'cutGrass', ...tuft })
  // caches open once, so grass must be able to hand out each seed again
  const near = tiles.filter((t) => plotRing(t.plot) <= 3 && isGrassTile(t.x, t.y))
  const found = new Set(near.flatMap((t) => Object.keys(grassDrop(t.x, t.y, 1))))
  assert.deepEqual([...found].sort(), ['carrot', 'melonSeeds', 'potato', 'pumpkinSeeds', 'wheatSeeds'])
  // a hoe must not cost the stone the first plot needs
  const stone = tiles.filter((t) => STARTER_PLOTS.includes(t.plot) && t.node === 'rock').reduce((n, t) => n + nodeHp('rock', t.x, t.y), 0)
  assert.ok(stone >= PLOT_COSTS[0].stone!)
})

test('two fed cows breed once, the calf grows up and drops are capped', () => {
  const cows = WILD.filter((a) => a.id.startsWith('w8,6'))
  refused(rich([]), { type: 'feed', id: cows[0].id, food: 'wheat', x: cows[0].x, y: cows[0].y })
  refused(rich(), { type: 'feed', id: cows[0].id, food: 'carrot', x: cows[0].x, y: cows[0].y })
  const first = act(rich(), { type: 'feed', id: cows[0].id, food: 'wheat', x: cows[0].x, y: cows[0].y })
  refused(first, { type: 'feed', id: cows[0].id, food: 'wheat', x: cows[0].x, y: cows[0].y })
  const bred = act(first, { type: 'feed', id: cows[1].id, food: 'wheat', x: cows[0].x + 2, y: cows[0].y })
  const calves = Object.entries(bred.animals).filter(([id]) => id.startsWith('b'))
  assert.equal(calves.length, 1)
  const [calfId, calf] = calves[0]
  assert.equal(calf.kind, 'cow')
  refused(bred, { type: 'feed', id: calfId, food: 'wheat', x: calf.x, y: calf.y })
  // resting after breeding, even when fed again
  const again = act(bred, { type: 'feed', id: cows[0].id, food: 'wheat', x: cows[0].x, y: cows[0].y }, T0 + 60_000)
  const more = act(again, { type: 'feed', id: cows[1].id, food: 'wheat', x: cows[0].x, y: cows[0].y }, T0 + 61_000)
  assert.equal(Object.keys(more.animals).length, 3)
  const grown = act(more, { type: 'feed', id: calfId, food: 'wheat', x: calf.x, y: calf.y }, T0 + GROW_UP_MS)
  assert.ok(grown)
  const full = T0 + 60 * PRODUCE_MS
  assert.equal(produce(animalsOf(bred)[cows[0].id], full), PRODUCE_MAX)
  const milked = act(bred, { type: 'collectAnimal', id: cows[0].id }, full)
  assert.equal(milked.inventory.milk, PRODUCE_MAX)
  refused(milked, { type: 'collectAnimal', id: cows[0].id }, full)
})

// ---- pens ------------------------------------------------------------------

const run = (world: World, seconds: number, events: WorldEvent[] = []) => {
  for (let t = 0; t < seconds; t += 1 / 30) events.push(...world.update(1 / 30))
  return events
}
const tap = (world: World, x: number, y: number) => world.press((x + 0.5) * TILE, (y + 0.5) * TILE)

/** A 3x3 pen on open meadow round one cow, with the player two tiles outside its south wall. */
function pen(gate: boolean, held: Held = 'wheat') {
  // every tree and boulder felled, to make room
  const open = { ...rich(), depleted: tiles.filter((t) => t.node).map((t) => `${t.x},${t.y}`) }
  const centre = tiles.find((c) =>
    [-2, -1, 0, 1, 2].every((dx) => [-2, -1, 0, 1, 2, 3, 4, 5].every((dy) => canPlace(open, c.x + dx, c.y + dy))),
  )!
  assert.ok(centre, 'an open field to build in')
  let save = open
  for (let dy = -2; dy <= 2; dy++) {
    for (let dx = -2; dx <= 2; dx++) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) !== 2) continue
      const item = gate && dx === 0 && dy === 2 ? 'fence_gate' : 'wooden_fence'
      save = act(save, { type: 'place', item, x: centre.x + dx, y: centre.y + dy })
    }
  }
  const cow = { kind: 'cow' as const, x: centre.x, y: centre.y, born: 0, love: 0, breed: 0, happy: 0, since: 0, held: 0 }
  save = { ...save, animals: { test: cow } }
  const world = new World(Math.random)
  world.setProgress(save)
  world.herd.actors = world.herd.actors.filter((a) => a.id === 'test')
  Object.assign(world.avatar, { x: centre.x, y: centre.y + 4, path: [] })
  world.held = held
  const inside = () => {
    const [a] = world.herd.actors
    return Math.abs(a.x - centre.x) < 2 && Math.abs(a.y - centre.y) < 2
  }
  return { world, centre, inside }
}

test('a closed pen holds an animal that wants the food outside', () => {
  for (const gate of [false, true]) {
    const { world, inside } = pen(gate)
    for (let i = 0; i < 600; i++) {
      world.update(1 / 30)
      assert.ok(inside(), `got out (gate: ${gate})`)
    }
    assert.ok(world.herd.actors[0].following)
  }
})

test('a player walks through a gate and leads an animal out and in; idle animals stay', () => {
  const { world, centre, inside } = pen(true)
  tap(world, centre.x, centre.y + 1)
  run(world, 4)
  assert.equal(Math.round(world.avatar.y), centre.y + 1, 'walked through the gate')
  tap(world, centre.x, centre.y + 5)
  const events = run(world, 6)
  assert.ok(!inside(), 'followed the wheat out')
  assert.ok(events.some((e) => e.type === 'herded'), 'its new spot is reported for saving')
  tap(world, centre.x, centre.y - 1)
  run(world, 8)
  assert.ok(inside(), 'and back in')
  world.held = null
  tap(world, centre.x, centre.y + 5)
  for (let i = 0; i < 600; i++) {
    world.update(1 / 30)
    assert.ok(inside(), 'slipped out behind the player')
  }
})

test('a follower never waits in the gateway', () => {
  const { world, centre, inside } = pen(true)
  tap(world, centre.x, centre.y + 1)
  run(world, 6)
  const [cow] = world.herd.actors
  assert.ok(!(Math.round(cow.x) === centre.x && Math.round(cow.y) === centre.y + 2), 'stopped on the gate')
  world.held = null
  for (let i = 0; i < 900; i++) {
    world.update(1 / 30)
    if (i > 150) assert.ok(inside() || Math.round(cow.y) !== centre.y + 2, 'left standing on the gate')
  }
})

test('wild animals start on open land', () => {
  for (const a of WILD) {
    const t = tiles.find((o) => o.x === a.x && o.y === a.y)!
    assert.ok(t && !t.terrain.startsWith('water') && !t.node && !poiAt(a.x, a.y), `${a.id} at ${a.x},${a.y}`)
  }
})

test('there are no tide pools on land, only reefs in the sea', () => {
  assert.equal(tiles.filter((t) => t.node === 'tide_pool').length, 0)
  assert.ok(tiles.some((t) => t.node === 'coral_reef'))
  assert.ok(tiles.filter((t) => t.node === 'coral_reef').every((t) => t.terrain.startsWith('water')))
})

test('an emptied reef is restocked even with the watering can in hand', () => {
  const reef = tiles.find((t) => t.node === 'coral_reef')!
  const can = { ...rich(), depleted: [`${reef.x},${reef.y}`] }
  const fry = { ...can, inventory: { ...can.inventory, fishFry: 1 } }
  assert.equal(farmAction(fry, 'wateringCan', reef.x, reef.y, T0), null, 'left for the restock')
  assert.deepEqual(farmAction(can, 'wateringCan', reef.x, reef.y, T0), { type: 'refill' })
})

test('fences reach towards every neighbouring fence or gate', () => {
  const at = new Set(['5,4', '6,5', '5,6', '4,5'])
  assert.equal(fenceLinks(at, 5, 5), 15)
  assert.equal(fenceLinks(new Set(['5,4', '6,5']), 5, 5), 3, 'a corner')
  assert.equal(fenceLinks(new Set(['4,5', '6,5']), 5, 5), 10, 'a straight run')
  assert.equal(fenceLinks(new Set(['6,6']), 5, 5), 0, 'diagonals do not join')
})
