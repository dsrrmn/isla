/** Step I tests: extra helpers, perk toggles, Crab Miner aura, cooking, mastery, Star dishes & sharing. */
import assert from 'node:assert/strict'
import test from 'node:test'
import { DISH_BY_ID, DISHES, MAX_ACTIVE_FOOD_BUFFS, SHARED_DURATION_MULT, STAR_COIN_MULT, STAR_DURATION_MULT } from '../config/cooking.ts'
import { CRAB_BOOST_MULT } from '../config/extraHelpers.ts'
import { applyAction, defaultSave, type SaveData } from './rules.ts'
import { foodBuffBonus } from './cooking.ts'
import { isCrabBoosted, stationDurationSeconds } from './stations.ts'

const NOW = 1_700_000_000_000

const stocked = (): SaveData => {
  const s = defaultSave()
  s.inventory.wood = 200
  s.inventory.planks = 200
  s.inventory.cutStone = 200
  s.inventory.fish = 10
  s.inventory.fishLagoonCarp = 10
  s.inventory.wheat = 20
  s.inventory.milk = 20
  s.inventory.egg = 20
  s.inventory.carrot = 20
  s.inventory.potato = 20
  s.inventory.pumpkin = 10
  s.inventory.truffle = 10
  s.inventory.berries = 20
  s.inventory.coconuts = 20
  s.inventory.melonSlice = 20
  s.inventory.saltedFish = 20
  s.inventory.charcoal = 20
  s.inventory.flour = 20
  s.inventory.butter = 20
  s.inventory.agedCheese = 20
  s.inventory.pickledCarrots = 20
  s.inventory.berryJam = 20
  s.inventory.coconutSyrup = 20
  return s
}

test('hire and upgrade Ranch Capybara and Fisher Cat helpers', () => {
  let s = stocked()
  s = applyAction(s, { type: 'hireOrUpgradeExtra', id: 'capybara', fromLevel: 0 }, NOW)!
  assert.equal(s.extraHelpers?.capybara, 1)
  assert.equal(applyAction(s, { type: 'hireOrUpgradeExtra', id: 'capybara', fromLevel: 0 }, NOW), null)
  s = applyAction(s, { type: 'hireOrUpgradeExtra', id: 'capybara', fromLevel: 1 }, NOW)!
  assert.equal(s.extraHelpers?.capybara, 2)

  s = applyAction(s, { type: 'hireOrUpgradeExtra', id: 'fisher_cat', fromLevel: 0 }, NOW)!
  assert.equal(s.extraHelpers?.fisher_cat, 1)
})

test('toggle helper perks and Crab Miner boosts nearby Kiln speed by +15%', () => {
  let s = stocked()
  s.helpers.crab = { level: 1, banked: 0, since: NOW }
  const kiln = s.placedStructures.find((p) => p.id === 'kiln')!
  const chest = s.placedStructures.find((p) => p.id === 'chest')!
  // place chest right next to kiln so Crab Miner's 4-tile aura applies
  chest.x = kiln.x + 1
  chest.y = kiln.y

  assert.equal(isCrabBoosted(s, 'starter:kiln'), true)
  const boosted = stationDurationSeconds(s, 'starter:kiln', 'cutStone', NOW)

  s = applyAction(s, { type: 'setHelperPerk', key: 'crabBoost', on: false }, NOW)!
  assert.equal(isCrabBoosted(s, 'starter:kiln'), false)
  const normal = stationDurationSeconds(s, 'starter:kiln', 'cutStone', NOW)
  assert.ok(Math.abs(normal / boosted - CRAB_BOOST_MULT) < 1e-6)
})

test('cook mastery, Star-Quality dishes, sell multiplier, and max 2 active food buffs', () => {
  assert.equal(DISHES.length, 14)
  let s = stocked()
  s = applyAction(s, { type: 'cookDish', dishId: 'halo_halo', stationLevel: 3, star: true }, NOW)!
  assert.equal(s.cookingMastery?.halo_halo, 1)
  assert.equal(s.pantry?.halo_halo?.star, 1)

  const coinsBefore = s.inventory.shellCoins
  const sSold = applyAction(s, { type: 'sellDish', dishId: 'halo_halo', star: true }, NOW)!
  assert.equal(sSold.inventory.shellCoins - coinsBefore, Math.round(DISH_BY_ID.halo_halo.coins * STAR_COIN_MULT))

  s = applyAction(s, { type: 'cookDish', dishId: 'country_loaf', stationLevel: 1, star: false }, NOW)!
  s = applyAction(s, { type: 'cookDish', dishId: 'melon_cooler', stationLevel: 1, star: false }, NOW)!
  s = applyAction(s, { type: 'eatDish', dishId: 'halo_halo', star: true }, NOW)!
  assert.equal(s.foodBuffs?.length, 1)
  assert.equal(
    s.foodBuffs![0].endsAt,
    NOW + DISH_BY_ID.halo_halo.minutes * 60_000 * STAR_DURATION_MULT,
  )
  s = applyAction(s, { type: 'eatDish', dishId: 'country_loaf', star: false }, NOW)!
  s = applyAction(s, { type: 'eatDish', dishId: 'melon_cooler', star: false }, NOW)!
  assert.equal(s.foodBuffs?.length, MAX_ACTIVE_FOOD_BUFFS)
  assert.ok(foodBuffBonus(s, 'growthSpeed', NOW) > 0)
  assert.ok(foodBuffBonus(s, 'craftSpeed', NOW) > 0)
})

test('share dish grants +50% buff duration and daily Heart Gem once per day', () => {
  let s = stocked()
  s = applyAction(s, { type: 'cookDish', dishId: 'tide_skewers', stationLevel: 1, star: false }, NOW)!
  s = applyAction(s, { type: 'cookDish', dishId: 'berry_tart', stationLevel: 1, star: false }, NOW)!
  s = applyAction(s, { type: 'shareDish', dishId: 'tide_skewers', star: false, note: 'Enjoy!' }, NOW)!
  assert.equal(s.sharedPlate?.note, 'Enjoy!')

  const gems0 = s.inventory.heartGems
  s = applyAction(s, { type: 'eatSharedPlate' }, NOW)!
  assert.equal(s.sharedPlate, null)
  assert.equal(s.inventory.heartGems, gems0 + 1)
  assert.equal(
    s.foodBuffs![0].endsAt,
    NOW + DISH_BY_ID.tide_skewers.minutes * 60_000 * SHARED_DURATION_MULT,
  )

  // second shared meal same day does not award another Heart Gem
  s = applyAction(s, { type: 'shareDish', dishId: 'berry_tart', star: false, note: 'Second!' }, NOW + 1000)!
  s = applyAction(s, { type: 'eatSharedPlate' }, NOW + 2000)!
  assert.equal(s.inventory.heartGems, gems0 + 1)
})

test('serve and eat dish on Cabin wooden_table', () => {
  let s = stocked()
  s.cabinDecor.push({ id: 'wooden_table', x: 5, y: 5 })
  s = applyAction(s, { type: 'cookDish', dishId: 'egg_omelette', stationLevel: 1, star: false }, NOW)!
  s = applyAction(s, { type: 'serveTableDish', tableKey: '5,5', dishId: 'egg_omelette', star: false }, NOW)!
  assert.equal(s.tableDishes?.['5,5']?.dishId, 'egg_omelette')
  s = applyAction(s, { type: 'eatTableDish', tableKey: '5,5' }, NOW)!
  assert.equal(s.tableDishes?.['5,5'], undefined)
  assert.equal(s.foodBuffs?.[0]?.dishId, 'egg_omelette')
})
