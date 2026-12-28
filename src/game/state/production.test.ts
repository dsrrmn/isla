import assert from 'node:assert/strict'
import test from 'node:test'
import { assertMatrix } from '../../assets/spriteBaker.ts'
import { productionBuildings, productionIcons } from '../../assets/sprites/production.ts'
import { BUFF_MS, PRODUCTION_BUILDINGS } from '../config/production.ts'
import { WILD } from '../config/farming.ts'
import { PLOT_IDS, tiles } from '../config/mapLayout.ts'
import {
  applyAction,
  canPlace,
  cozyScore,
  defaultSave,
  emptyInventory,
  parseSave,
  type Action,
  type SaveData,
} from './rules.ts'
import { canPlaceBuilding, isBuffActive, totalStoredFeed } from './production.ts'

const T0 = 1_000_000_000
const rich = (): SaveData => ({
  ...defaultSave(),
  plots: PLOT_IDS,
  inventory: {
    ...emptyInventory(),
    wood: 500,
    stone: 500,
    planks: 200,
    cutStone: 200,
    wheat: 50,
    wheatSeeds: 50,
    carrot: 20,
    potato: 20,
    pumpkin: 5,
    melonSlice: 5,
    milk: 10,
    egg: 10,
    truffle: 10,
    berries: 10,
    coconuts: 10,
    countryBread: 2,
    goldenScone: 2,
  },
})

const act = (save: SaveData, action: Action, now = T0) => {
  const next = applyAction(save, action, now)
  assert.ok(next, JSON.stringify(action))
  return next
}

test('every Step F sprite matrix is valid and uses only the locked 20-color palette', () => {
  for (const [name, matrix] of Object.entries({ ...productionBuildings, ...productionIcons })) {
    assertMatrix(name, matrix)
    assert.ok(matrix.some((row) => /[^.]/.test(row)), name)
  }
})

test('deep quarry builds, queues excavation and alternates Clay and Iron Ore bonuses', () => {
  const spot = tiles.find((t) => canPlaceBuilding(rich(), 'deep_quarry', t.x, t.y))!
  let save = act(rich(), { type: 'placeBuilding', item: 'deep_quarry', x: spot.x, y: spot.y })
  assert.equal(canPlace(save, spot.x + 1, spot.y + 1), false)
  assert.equal(cozyScore(save), PRODUCTION_BUILDINGS.deep_quarry.cozy)

  save = act(save, { type: 'startProduction', recipe: 'quarry_excavate' })
  assert.equal(applyAction(save, { type: 'claimProduction', recipe: 'quarry_excavate', slot: 0 }, T0 + 1000), null)
  save = act(save, { type: 'claimProduction', recipe: 'quarry_excavate', slot: 0 }, T0 + 30_000)
  assert.equal(save.inventory.stone, 512)
  assert.equal(save.inventory.clay, 2)

  save = act(save, { type: 'startProduction', recipe: 'quarry_excavate' }, T0 + 31_000)
  save = act(save, { type: 'claimProduction', recipe: 'quarry_excavate', slot: 0 }, T0 + 61_000)
  assert.equal(save.inventory.ironOre, 2)
})

test('bakery meals grant 15-minute buffs or sell for Shell Coins', () => {
  let save = act(rich(), { type: 'meal', id: 'countryBread', op: 'eat' })
  assert.ok(isBuffActive(save, 'growth', T0 + BUFF_MS - 1))
  assert.equal(isBuffActive(save, 'growth', T0 + BUFF_MS + 1), false)

  save = act(save, { type: 'meal', id: 'goldenScone', op: 'sell' })
  assert.equal(save.inventory.shellCoins, 50)
})

test('animal barn deposits feed, feeds nearby cows and renames animals cleanly', () => {
  const cow = WILD.find((a) => a.kind === 'cow')!
  const spot = tiles.find(
    (t) =>
      Math.max(Math.abs(t.x - cow.x), Math.abs(t.y - cow.y)) <= 4 &&
      canPlaceBuilding(rich(), 'animal_barn', t.x, t.y),
  )!
  let save = act(rich(), { type: 'placeBuilding', item: 'animal_barn', x: spot.x, y: spot.y })
  save = act(save, { type: 'depositFeed', shelter: 'barn', item: 'wheat', amount: 3 })
  assert.equal(totalStoredFeed(save, 'barn'), 3)
  save = act(save, { type: 'feedNearby', shelter: 'barn', x: spot.x, y: spot.y })
  assert.ok(totalStoredFeed(save, 'barn') < 3)
  save = act(save, { type: 'renameAnimal', id: cow.id, name: 'Bessie \u{1F404}' })
  assert.equal(save.animals[cow.id].name, 'Bessie')

  const roundTrip = parseSave(JSON.stringify({ version: 3, ...save }), T0)
  assert.equal(roundTrip.productionBuildings.length, 1)
  assert.equal(roundTrip.animals[cow.id].name, 'Bessie')
})
