import assert from 'node:assert/strict'
import test from 'node:test'
import { assertMatrix } from '../../assets/spriteBaker.ts'
import { avatarsFemale, avatarsMale } from '../../assets/sprites/avatars.ts'
import { fishingIcons } from '../../assets/sprites/fishing.ts'
import { BAIT_BATCH, FISHING_TIMING } from '../config/fishing.ts'
import { nodeHp, PLOT_IDS } from '../config/economy.ts'
import { tiles } from '../config/mapLayout.ts'
import { biteWaitSeconds, FishingController, pickFishCatch, reelZones } from './fishing.ts'
import { poolStockOf } from '../state/fishing.ts'
import { applyAction, defaultSave, emptyInventory, parseSave, type Action, type SaveData } from '../state/rules.ts'

const T0 = 1_000_000_000
const rich = (): SaveData => ({
  ...defaultSave(),
  plots: PLOT_IDS,
  inventory: {
    ...emptyInventory(),
    wood: 200,
    stone: 200,
    planks: 200,
    cutStone: 200,
    ironOre: 50,
    clay: 50,
    wheatSeeds: 20,
    berries: 20,
    compost: 5,
  },
})
const act = (save: SaveData, action: Action, now = T0) => {
  const next = applyAction(save, action, now)
  assert.ok(next, JSON.stringify(action))
  return next
}

test('every Step G sprite and avatar_cast frame is valid and palette-locked', () => {
  for (const [name, matrix] of Object.entries({
    ...fishingIcons,
    male_cast: avatarsMale.avatar_cast,
    female_cast: avatarsFemale.avatar_cast,
  })) {
    assertMatrix(name, matrix)
    assert.ok(matrix.some((row) => /[^.]/.test(row)), name)
  }
})

test('rod upgrades Tiers 0->4, crafts bait in batches of 5 and sells fish for Shell Coins', () => {
  let save = rich()
  assert.equal(save.tools.fishing_rod, 0)
  for (let tier = 0; tier < 4; tier++) save = act(save, { type: 'upgradeRod', fromTier: tier })
  assert.equal(save.tools.fishing_rod, 4)
  assert.equal(applyAction(save, { type: 'upgradeRod', fromTier: 4 }, T0), null)

  save = act(save, { type: 'craftBait', id: 'bait_seeds' })
  assert.equal(save.inventory.bait, BAIT_BATCH)

  save = act(save, { type: 'fishingCatch', x: 1, y: 1, biome: 'shallow', fish: 'fish', perfect: false, useBait: true, nearPartner: false })
  assert.equal(save.inventory.bait, BAIT_BATCH - 1)
  assert.equal(save.inventory.fish, 1)

  save = act(save, { type: 'sellFish', fish: 'fish', amount: 1 })
  assert.equal(save.inventory.shellCoins, 12)
  assert.equal(parseSave(JSON.stringify({ version: 3, ...save }), T0).tools.fishing_rod, 4)
})

test('bite timers, reel zones and Proximity Spark scale with rod tier, bait and co-op', () => {
  const slow = biteWaitSeconds(1, 'shallow', false, false, () => 0.5)
  const fast = biteWaitSeconds(4, 'pool', true, true, () => 0.5)
  assert.ok(fast < slow)

  const solo = reelZones(1, false)
  const spark = reelZones(1, true)
  const starlight = reelZones(4, true)
  assert.ok(spark.goldEnd - spark.goldStart > solo.goldEnd - solo.goldStart)
  assert.ok(starlight.greenEnd - starlight.greenStart > solo.greenEnd - solo.greenStart)
})

test('fish catch table respects night-only Lantern Fish and Tier 3+ Deep Tuna', () => {
  const dayCatches = new Set(Array.from({ length: 100 }, (_, i) => pickFishCatch('shallow', 4, false, true, () => i / 100).key))
  assert.equal(dayCatches.has('fishLantern'), false)

  const nightCatches = new Set(Array.from({ length: 100 }, (_, i) => pickFishCatch('shallow', 4, true, true, () => i / 100).key))
  assert.ok(nightCatches.has('fishLantern'))

  const tier1Deep = new Set(Array.from({ length: 50 }, (_, i) => pickFishCatch('deep', 1, false, false, () => i / 50).key))
  assert.equal(tier1Deep.has('fishDeepTuna'), false)

  const tier3Deep = new Set(Array.from({ length: 50 }, (_, i) => pickFishCatch('deep', 3, false, false, () => i / 50).key))
  assert.ok(tier3Deep.has('fishDeepTuna'))
})

test('FishingController runs cast -> bite -> reel -> Perfect Catch and timeout miss', () => {
  const ctrl = new FishingController(() => 0.01)
  ctrl.cast({ target: { x: 10, y: 10 }, biome: 'pool', rodTier: 2, useBait: false, isNight: false, together: false, nearPartner: true })
  const bite = ctrl.update(10, true)
  assert.equal(bite?.type, 'bite')
  assert.equal(ctrl.tap(), null) // transitions bite -> reeling
  assert.equal(ctrl.state?.phase, 'reeling')
  ctrl.state!.cursor = 0.5
  const caught = ctrl.tap()
  assert.equal(caught?.type, 'catch')
  if (caught?.type === 'catch') {
    assert.equal(caught.perfect, true)
    assert.equal(caught.treasure, true)
  }

  ctrl.cast({ target: { x: 10, y: 10 }, biome: 'shallow', rodTier: 1, useBait: false, isNight: false, together: false, nearPartner: false })
  ctrl.update(10, false)
  const miss = ctrl.update(FISHING_TIMING.biteWindow + 0.1, false)
  assert.deepEqual(miss, { type: 'miss', reason: 'timeout' })
})

test('finite pool stock decrements to depletion, drops Fish Fry and resets on restock', () => {
  const reef = tiles.find((t) => t.node === 'coral_reef')!
  let save = act(rich(), { type: 'upgradeRod', fromTier: 0 })
  const initial = nodeHp('coral_reef', reef.x, reef.y)
  assert.equal(poolStockOf(save, reef.x, reef.y), initial)
  for (let i = 0; i < initial; i++) {
    save = act(save, {
      type: 'fishingCatch',
      x: reef.x,
      y: reef.y,
      biome: 'pool',
      fish: 'fish',
      perfect: false,
      useBait: false,
      nearPartner: false,
    })
  }
  assert.equal(poolStockOf(save, reef.x, reef.y), 0)
  assert.equal(save.inventory.fishFry, 1)
  save = act(save, { type: 'restock', x: reef.x, y: reef.y })
  assert.equal(poolStockOf(save, reef.x, reef.y), initial)
})
