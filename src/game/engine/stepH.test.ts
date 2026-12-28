import assert from 'node:assert/strict'
import test from 'node:test'
import { PLOT_IDS, tiles } from '../config/mapLayout.ts'
import { STATION_LEVELS } from '../config/stations.ts'
import { canPlaceBuilding } from '../state/production.ts'
import { starterUid, stationLevelOf, stationQueueOf } from '../state/stations.ts'
import { applyAction, defaultSave, emptyInventory, parseSave, type Action, type SaveData } from '../state/rules.ts'
import { findPathAStar } from './pathfinding.ts'
import { TILE, World } from './world.ts'

const T0 = 1_000_000_000
const rich = (): SaveData => ({
  ...defaultSave(),
  plots: PLOT_IDS,
  inventory: {
    ...emptyInventory(),
    wood: 500,
    stone: 500,
    planks: 300,
    cutStone: 300,
    ironOre: 50,
    clay: 50,
    sapling: 3,
    bambooShoot: 3,
  },
})
const act = (save: SaveData, action: Action, now = T0) => {
  const next = applyAction(save, action, now)
  assert.ok(next, JSON.stringify(action))
  return next
}

test('strict A* never clips through enclosed fences and emits blocked event', () => {
  const open = { ...rich(), depleted: tiles.filter((t) => t.node).map((t) => `${t.x},${t.y}`) }
  let save = open
  for (let dy = -2; dy <= 2; dy++) {
    for (let dx = -2; dx <= 2; dx++) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) !== 2) continue
      save = act(save, { type: 'place', item: 'wooden_fence', x: 31 + dx, y: 32 + dy })
    }
  }
  const world = new World()
  world.setProgress(save)
  Object.assign(world.avatar, { x: 31, y: 32, path: [] })
  world.press((35 + 0.5) * TILE, (32 + 0.5) * TILE)
  const events = world.update(0.1)
  assert.equal(world.avatar.path.length, 0)
  assert.ok(events.some((e) => e.type === 'blocked'))
  assert.equal(
    findPathAStar({ x: 31, y: 32 }, (p) => p.x === 35 && p.y === 32, world.canWalk),
    null,
  )
})

test('saplings are walkable and instant uproot refunds 1 item', () => {
  const spot = { x: 31, y: 33 }
  const planted = act(rich(), { type: 'plant', kind: 'palm', ...spot }, T0)
  const world = new World()
  world.setProgress(planted)
  assert.equal(world.canWalk(spot.x, spot.y), true)

  world.press((spot.x + 0.5) * TILE, (spot.y + 0.5) * TILE)
  const events = world.update(0.1)
  assert.ok(events.some((e) => e.type === 'sapling' && e.x === spot.x && e.y === spot.y))

  const uprooted = act(planted, { type: 'uproot', ...spot }, T0 + 1000)
  assert.equal(uprooted.planted.length, 0)
  assert.equal(uprooted.inventory.sapling, 3)
})

test('multiple crafting stations have independent levels (Lv.1..5) and queues', () => {
  const spot = tiles.find((t) => canPlaceBuilding(rich(), 'sawmill', t.x, t.y))!
  let save = act(rich(), { type: 'placeBuilding', item: 'sawmill', x: spot.x, y: spot.y })
  const extraUid = save.productionBuildings[0].uid!
  const starter = starterUid('sawmill')

  // Upgrade only the extra sawmill to Lv.3 (4 slots, 1.5x speed)
  save = act(save, { type: 'upgradeStationInstance', uid: extraUid, fromLevel: 1 })
  save = act(save, { type: 'upgradeStationInstance', uid: extraUid, fromLevel: 2 })
  assert.equal(stationLevelOf(save, extraUid), 3)
  assert.equal(stationLevelOf(save, starter), 1)
  assert.equal(stationQueueOf(save, extraUid).length, STATION_LEVELS[2].slots)
  assert.equal(stationQueueOf(save, starter).length, STATION_LEVELS[0].slots)

  // Queue independently
  save = act(save, { type: 'startStationJob', uid: extraUid, recipe: 'planks' }, T0)
  assert.ok(stationQueueOf(save, extraUid)[0] !== null)
  assert.equal(stationQueueOf(save, starter)[0], null)

  // Persistence round-trip
  const kept = parseSave(JSON.stringify({ version: 3, ...save }), T0)
  assert.equal(stationLevelOf(kept, extraUid), 3)
  assert.ok(stationQueueOf(kept, extraUid)[0] !== null)
})
