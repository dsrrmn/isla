/** Step K tests: Tinker Raccoon auto-collect/auto-queue, speed bonus, 6 new workstations & 4 gourmet dishes. */
import assert from 'node:assert/strict'
import test from 'node:test'
import { GOURMET_DISHES, TINKER_RACCOON, WORKSTATION_IDS, WORKSTATION_RECIPES } from '../config/workstations.ts'
import { applyAction, defaultSave, type SaveData } from './rules.ts'
import { stationDurationSeconds, tinkerSpeedMult } from './stations.ts'

const NOW = 1_700_000_000_000

const stocked = (): SaveData => {
  const s = defaultSave()
  s.inventory.wood = 200
  s.inventory.stone = 200
  s.inventory.planks = 200
  s.inventory.cutStone = 200
  s.inventory.milk = 20
  s.inventory.wheat = 20
  s.inventory.potato = 20
  s.inventory.egg = 20
  s.inventory.truffle = 20
  s.inventory.fishLagoonCarp = 10
  s.inventory.flour = 20
  return s
}

test('hire Tinker Raccoon, scale crafting speed +10%..+30%, and auto-collect/auto-queue', () => {
  assert.equal(WORKSTATION_IDS.length, 6)
  assert.equal(Object.keys(WORKSTATION_RECIPES).length, 17)
  let s = stocked()
  s = applyAction(s, { type: 'hireOrUpgradeExtra', id: 'tinker_raccoon', fromLevel: 0 }, NOW)!
  assert.equal(s.extraHelpers?.tinker_raccoon, 1)
  assert.ok(Math.abs(tinkerSpeedMult(s) - (1 + TINKER_RACCOON.speedBonus[0])) < 1e-6)

  const fast = stationDurationSeconds(s, 'starter:sawmill', 'planks', NOW)
  s = applyAction(s, { type: 'setHelperPerk', key: 'tinkerAuto', on: false }, NOW)!
  const slow = stationDurationSeconds(s, 'starter:sawmill', 'planks', NOW)
  assert.ok(fast < slow)

  s = applyAction(s, { type: 'setHelperPerk', key: 'tinkerAuto', on: true }, NOW)!
  s = applyAction(s, { type: 'setAutoRecipe', uid: 'starter:sawmill', recipe: 'planks' }, NOW)!
  assert.equal(s.autoRecipes?.['starter:sawmill'], 'planks')

  // runTinkerCycle auto-queues planks into the open slots
  s = applyAction(s, { type: 'runTinkerCycle' }, NOW)!
  assert.ok(s.stationJobs?.['starter:sawmill']?.some((j) => j !== null && j.recipe === 'planks'))

  // advance past completion and run again -> claims output and re-queues
  const doneAt = s.stationJobs!['starter:sawmill']![0]!.endsAt + 1000
  const planksBefore = s.inventory.planks
  s = applyAction(s, { type: 'runTinkerCycle' }, doneAt)!
  assert.ok(s.inventory.planks > planksBefore)
})

test('4 gourmet dishes cook cleanly into pantry', () => {
  assert.equal(GOURMET_DISHES.length, 4)
  let s = stocked()
  // make butter & agedCheese via dairy_press recipe test
  s.inventory.butter = 5
  s.inventory.agedCheese = 5
  for (const dish of GOURMET_DISHES) {
    s = applyAction(s, { type: 'cookDish', dishId: dish.id, stationLevel: 2, star: false }, NOW)!
    assert.equal(s.pantry?.[dish.id]?.normal, 1)
  }
})
