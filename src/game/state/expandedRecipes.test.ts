/** Step L tests: expanded recipes, minLevel locks, Rich Mulch, Super Fertilizer & Sell Goods. */
import assert from 'node:assert/strict'
import test from 'node:test'
import { CROPS } from '../config/economy.ts'
import { EXPANDED_RECIPES, SELLABLE_GOODS } from '../config/expandedRecipes.ts'
import { applyAction, defaultSave, type SaveData } from './rules.ts'
import { productionUid } from './stations.ts'

const NOW = 1_700_000_000_000

const stocked = (): SaveData => {
  const s = defaultSave()
  s.inventory.wood = 200
  s.inventory.stone = 200
  s.inventory.planks = 200
  s.inventory.charcoal = 50
  s.inventory.shippingCrate = 2
  s.inventory.richMulch = 2
  s.inventory.superFertilizer = 2
  return s
}

test('expanded recipes enforce station minLevel locks', () => {
  assert.equal(Object.keys(EXPANDED_RECIPES).length, 18)
  const s = stocked()
  const qUid = productionUid('deep_quarry', 30, 30)
  s.productionBuildings.push({ id: 'deep_quarry', x: 30, y: 30, uid: qUid })
  // Lv.1 cannot queue Deep Iron Vein (minLevel 2) or Basalt Core Bore (minLevel 3)
  assert.equal(applyAction(s, { type: 'startStationJob', uid: qUid, recipe: 'quarry_iron_vein' }, NOW), null)
  assert.equal(applyAction(s, { type: 'startStationJob', uid: qUid, recipe: 'quarry_basalt_bore' }, NOW), null)
  // Upgrade to Lv.2 unlocks quarry_iron_vein
  s.stationLevels![qUid] = 2
  const queued = applyAction(s, { type: 'startStationJob', uid: qUid, recipe: 'quarry_iron_vein' }, NOW)
  assert.ok(queued?.stationJobs?.[qUid]?.some((j) => j?.recipe === 'quarry_iron_vein'))
})

test('sellGood converts surplus Shipping Crates to Shell Coins', () => {
  const s = stocked()
  const next = applyAction(s, { type: 'sellGood', item: 'shippingCrate', amount: 2 }, NOW)!
  assert.equal(next.inventory.shippingCrate, 0)
  assert.equal(next.inventory.shellCoins, (SELLABLE_GOODS.shippingCrate ?? 0) * 2)
})

test('Rich Mulch and Super Fertilizer accelerate saplings', () => {
  let s = stocked()
  s.planted.push({ x: 30, y: 30, kind: 'palm', at: NOW })
  s = applyAction(s, { type: 'applyItemToTile', item: 'richMulch', x: 30, y: 30 }, NOW)!
  assert.equal(s.inventory.richMulch, 1)
  assert.equal(s.planted[0].at, NOW - CROPS.palm.seconds * 500)

  s = applyAction(s, { type: 'applyItemToTile', item: 'superFertilizer', x: 30, y: 30 }, NOW)!
  assert.equal(s.inventory.superFertilizer, 1)
  assert.ok(NOW >= s.planted[0].at + CROPS.palm.seconds * 1000)
})
