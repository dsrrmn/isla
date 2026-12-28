/** Opened on arrival at any Step F production building (workstations, Barn, Coop, Bakery, Seed Mill). */
import { useState } from 'react'
import { getAtlas } from '../../assets/atlas.ts'
import * as sfx from '../../audio/sfx.ts'
import { RECIPES, RESOURCES, type RecipeId, type Resource } from '../../game/config/economy.ts'
import { ANIMALS } from '../../game/config/farming.ts'
import {
  ANIMAL_NAME_MAX,
  BAKERY_MEALS,
  MEAL_IDS,
  PRODUCTION_RECIPE_IDS,
  PRODUCTION_RECIPES,
  SHELTER_FEED,
  type MealId,
  type ProductionRecipeId,
  type ProductionStationType,
} from '../../game/config/production.ts'
import { EXTRA_STATIONS } from '../../game/config/stations.ts'
import {
  WORKSTATION_RECIPE_IDS,
  WORKSTATION_RECIPES,
  WORKSTATIONS,
  type WorkstationId,
} from '../../game/config/workstations.ts'
import {
  EXPANDED_RECIPE_IDS,
  EXPANDED_RECIPES,
  SELLABLE_GOOD_IDS,
  SELLABLE_GOODS,
} from '../../game/config/expandedRecipes.ts'
import { isBaby, produce } from '../../game/state/farm.ts'
import {
  buildingMeta,
  shelterNearbyAnimals,
  totalStoredFeed,
  type PlaceableBuildingId,
} from '../../game/state/production.ts'
import {
  stationDurationSeconds,
  stationLevelOf,
  stationQueueOf,
} from '../../game/state/stations.ts'
import { canAfford } from '../../game/state/rules.ts'
import { dispatch, useIslaStore } from '../../game/state/useIslaStore.ts'
import { CostList, Modal, PixelButton, useNow } from '../hud/ui.tsx'
import { StationUpgradeBox } from './StationModal.tsx'

function WorkstationQueue({ uid, station }: { uid: string; station: ProductionStationType | 'sawmill' | 'kiln' | WorkstationId }) {
  const save = useIslaStore()
  const queue = stationQueueOf(save, uid)
  const now = useNow(250, queue.some(Boolean))
  const stationLevel = stationLevelOf(save, uid)
  const baseRecipes: { id: string; label: string; input: typeof RECIPES.planks.input; output: typeof RECIPES.planks.output; hasBonus?: boolean; minLevel?: number }[] =
    station === 'sawmill' || station === 'kiln'
      ? (Object.keys(RECIPES) as RecipeId[])
          .filter((id) => RECIPES[id].station === station)
          .map((id) => ({
            id,
            label: station === 'sawmill' ? 'Saw Planks' : 'Fire Cut Stone',
            input: RECIPES[id].input,
            output: RECIPES[id].output,
          }))
      : station in WORKSTATIONS
        ? WORKSTATION_RECIPE_IDS.filter((id) => WORKSTATION_RECIPES[id].station === station).map((id) => ({
            id,
            label: WORKSTATION_RECIPES[id].label,
            input: WORKSTATION_RECIPES[id].input,
            output: WORKSTATION_RECIPES[id].output,
          }))
        : PRODUCTION_RECIPE_IDS.filter((id) => PRODUCTION_RECIPES[id].station === station).map((id) => ({
            id,
            label: PRODUCTION_RECIPES[id].label,
            input: PRODUCTION_RECIPES[id].input,
            output: PRODUCTION_RECIPES[id].output,
            hasBonus: 'bonusPool' in PRODUCTION_RECIPES[id] && !!PRODUCTION_RECIPES[id].bonusPool,
          }))
  const expanded: { id: string; label: string; input: typeof RECIPES.planks.input; output: typeof RECIPES.planks.output; hasBonus?: boolean; minLevel?: number }[] =
    EXPANDED_RECIPE_IDS.filter((id) => EXPANDED_RECIPES[id].station === station).map((id) => ({
      id,
      label: EXPANDED_RECIPES[id].label,
      input: EXPANDED_RECIPES[id].input,
      output: EXPANDED_RECIPES[id].output,
      minLevel: EXPANDED_RECIPES[id].minLevel,
    }))
  const recipes = [...baseRecipes, ...expanded]
  const pinned = save.autoRecipes?.[uid] ?? ''

  const freeSlots = queue.filter((j) => j === null).length

  return (
    <>
      <div className="mb-2">
        {queue.map((job, slot) => {
          if (job === null) {
            return (
              <div key={`empty-${slot}`} className="frame frame-slot mb-1.5 flex min-h-11 items-center px-1 text-foam">
                Empty slot
              </div>
            )
          }
          const left = Math.max(0, job.endsAt - now)
          const totalMs = stationDurationSeconds(save, uid, job.recipe) * 1000
          const progress = Math.max(0, Math.min(1, 1 - left / totalMs))
          const out =
            job.recipe in RECIPES
              ? RECIPES[job.recipe as RecipeId].output
              : job.recipe in WORKSTATION_RECIPES
                ? WORKSTATION_RECIPES[job.recipe].output
                : job.recipe in EXPANDED_RECIPES
                  ? EXPANDED_RECIPES[job.recipe].output
                  : PRODUCTION_RECIPES[job.recipe as ProductionRecipeId].output
          return (
            <div key={`${job.recipe}-${slot}`} className="mb-1.5 flex min-h-11 items-center gap-2">
              <CostList cost={out} />
              <div
                className="h-4 min-w-0 flex-1 border-2 border-ink bg-mist"
                role="progressbar"
                aria-valuenow={Math.round(progress * 100)}
              >
                <div className="h-full bg-lagoon" style={{ width: `${progress * 100}%` }} />
              </div>
              <PixelButton
                active={left === 0}
                disabled={left > 0}
                onClick={async () => {
                  if (await dispatch({ type: 'claimStationJob', uid, slot })) sfx.sfxCoin()
                }}
              >
                {left ? `${Math.ceil(left / 1000)}s` : 'Claim'}
              </PixelButton>
            </div>
          )
        })}
      </div>

      <div className="mb-2 flex flex-wrap items-center gap-2 border-b-2 border-bark/30 pb-1.5" data-auto-recipe={uid}>
        <label className="font-bold" htmlFor={`auto-${uid}`}>
          Auto-Queue (Tinker Raccoon):
        </label>
        <select
          id={`auto-${uid}`}
          className="min-h-11 min-w-0 flex-1 border-2 border-ink bg-foam px-1 text-xs text-ink"
          value={pinned}
          onChange={(e) =>
            void dispatch({
              type: 'setAutoRecipe',
              uid,
              recipe: e.target.value || null,
            })
          }
        >
          <option value="">None</option>
          {recipes.map((r) => (
            <option key={r.id} value={r.id}>
              {r.label}
            </option>
          ))}
        </select>
      </div>

      <h3 className="mt-0 mb-1.5 text-xs">Recipes</h3>
      <div className="flex flex-col gap-1.5">
        {recipes.map((def) => {
          const locked = !!def.minLevel && stationLevel < def.minLevel
          const canStart = !locked && freeSlots > 0 && canAfford(save.inventory, def.input)
          const secs = Math.ceil(stationDurationSeconds(save, uid, def.id))
          return (
            <div key={def.id} className="flex flex-wrap items-center justify-between gap-1.5 border-b-2 border-bark/25 pb-1.5">
              <div className="min-w-0 flex-1">
                <div className="font-bold">
                  {def.label}
                  {locked && <span className="ml-1 text-[10px] text-coral">(Requires Lv. {def.minLevel})</span>}
                </div>
                <div className="flex flex-wrap items-center gap-x-1">
                  <CostList cost={def.input} have={save.inventory} />
                  <span>to</span>
                  <CostList cost={def.output} />
                  {def.hasBonus && <span className="opacity-80">+ Clay/Iron</span>}
                </div>
                <div className="opacity-80">{secs}s</div>
              </div>
              <PixelButton
                disabled={!canStart}
                onClick={() => void dispatch({ type: 'startStationJob', uid, recipe: def.id })}
              >
                Start
              </PixelButton>
            </div>
          )
        })}
      </div>
      <StationUpgradeBox uid={uid} />
    </>
  )
}

function SellGoodsSection() {
  const save = useIslaStore()
  const owned = SELLABLE_GOOD_IDS.filter((k) => save.inventory[k] > 0)
  return (
    <div className="mt-2 border-t-2 border-bark/40 pt-2" data-sell-goods>
      <h3 className="mt-0 mb-1 text-xs">Sell Goods</h3>
      {owned.length === 0 ? (
        <p className="m-0 opacity-75">Surplus crates, pots, preserves, and baked goods sell here for Shell Coins.</p>
      ) : (
        <div className="flex flex-col gap-1">
          {owned.map((item) => {
            const meta = RESOURCES.find((r) => r.key === item)
            const price = SELLABLE_GOODS[item] ?? 0
            return (
              <div key={item} className="flex items-center justify-between gap-2">
                <span className="min-w-0 flex-1 truncate">
                  {meta?.label ?? item} x{save.inventory[item]} ({price} each)
                </span>
                <PixelButton
                  onClick={async () => {
                    if (await dispatch({ type: 'sellGood', item, amount: 1 })) sfx.sfxCoin()
                  }}
                >
                  +{price}
                </PixelButton>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}

function SiloSummary() {
  const save = useIslaStore()
  const barnTotal = totalStoredFeed(save, 'barn')
  const coopTotal = totalStoredFeed(save, 'coop')
  const invFeed: Resource[] = ['wheat', 'carrot', 'potato', 'wheatSeeds', 'pumpkinSeeds', 'melonSeeds']
  return (
    <div className="mt-2 border-t-2 border-bark/40 pt-2">
      <h3 className="mt-0 mb-1 text-xs">Silo Feed Tracker</h3>
      <div className="flex justify-between gap-2 py-0.5">
        <span>Barn Trough</span>
        <span className="font-bold">{barnTotal}</span>
      </div>
      <div className="flex justify-between gap-2 py-0.5">
        <span>Coop Feeder</span>
        <span className="font-bold">{coopTotal}</span>
      </div>
      <div className="mt-1 flex flex-wrap gap-x-2 gap-y-0.5">
        {invFeed.map((key) => {
          const info = RESOURCES.find((r) => r.key === key)!
          return (
            <span key={key} className="inline-flex items-center gap-0.5">
              <img className="pixelated" src={getAtlas().uiIcons[info.icon].url} width={16} height={16} alt={info.label} />
              <span>{save.inventory[key]}</span>
            </span>
          )
        })}
      </div>
    </div>
  )
}

function BakeryPantry() {
  const save = useIslaStore()
  const { uiIcons } = getAtlas()
  const ownedMeals = MEAL_IDS.filter((id) => save.inventory[BAKERY_MEALS[id].resource] > 0)
  return (
    <div className="mt-2 border-t-2 border-bark/40 pt-2">
      <div className="mb-1 flex items-center justify-between gap-2">
        <h3 className="m-0 text-xs">Fresh Meals</h3>
        <span className="inline-flex items-center gap-0.5 font-bold">
          <img className="pixelated" src={uiIcons.icon_coin.url} width={16} height={16} alt="Shell Coins" />
          {save.inventory.shellCoins}
        </span>
      </div>
      {ownedMeals.length === 0 ? (
        <p className="m-0 opacity-80">Bake a meal above to eat for a 15m buff or sell for Shell Coins.</p>
      ) : (
        ownedMeals.map((id: MealId) => {
          const meal = BAKERY_MEALS[id]
          const res = RESOURCES.find((r) => r.key === meal.resource)!
          return (
            <div key={id} className="mb-1.5 flex flex-wrap items-center gap-1.5 border-b-2 border-bark/25 pb-1.5">
              <img className="pixelated" src={uiIcons[res.icon].url} width={24} height={24} alt="" />
              <div className="min-w-0 flex-1">
                <div className="font-bold">
                  {meal.name} x{save.inventory[meal.resource]}
                </div>
                <div className="opacity-80">{meal.buffLabel}</div>
              </div>
              <div className="flex gap-1">
                <PixelButton
                  active
                  onClick={async () => {
                    if (await dispatch({ type: 'meal', id, op: 'eat' })) sfx.sfxCrit()
                  }}
                >
                  Eat
                </PixelButton>
                <PixelButton
                  onClick={async () => {
                    if (await dispatch({ type: 'meal', id, op: 'sell' })) sfx.sfxCoin()
                  }}
                >
                  +{meal.coins}
                </PixelButton>
              </div>
            </div>
          )
        })
      )}
    </div>
  )
}

function ShelterView({ shelter, x, y }: { shelter: 'barn' | 'coop'; x: number; y: number }) {
  const save = useIslaStore()
  const now = useNow(1000, true)
  const { uiIcons } = getAtlas()
  const cfg = SHELTER_FEED[shelter]
  const bucket = shelter === 'barn' ? save.productionStorage.barnTrough : save.productionStorage.coopFeeder
  const nearby = shelterNearbyAnimals(save, shelter, { x, y })
  const hungryCount = nearby.filter(([, a]) => !isBaby(a, now) && a.love <= now).length
  const totalDrops = nearby.reduce((sum, [, a]) => sum + produce(a, now), 0)
  const totalFeed = totalStoredFeed(save, shelter)
  const [editing, setEditing] = useState<string | null>(null)
  const [draft, setDraft] = useState('')

  const label = shelter === 'barn' ? 'Feed Trough' : 'Seed Feeder'
  const binLabel = shelter === 'barn' ? 'Milk & Truffle Bin' : 'Egg Nest Box'

  return (
    <>
      <h3 className="mt-0 mb-1 text-xs">{label}</h3>
      <div className="mb-2 flex flex-col gap-1.5">
        {cfg.feeds.map((item) => {
          const info = RESOURCES.find((r) => r.key === item)!
          const stored = bucket[item] ?? 0
          const have = save.inventory[item]
          return (
            <div key={item} className="flex items-center gap-1.5">
              <img className="pixelated" src={uiIcons[info.icon].url} width={24} height={24} alt="" />
              <div className="min-w-0 flex-1">
                <div className="font-bold">{info.label}</div>
                <div>Stored: {stored} (Bag: {have})</div>
              </div>
              <PixelButton
                disabled={have < 1}
                onClick={() => void dispatch({ type: 'depositFeed', shelter, item, amount: 1 })}
              >
                +1
              </PixelButton>
              <PixelButton
                disabled={have < 5}
                onClick={() => void dispatch({ type: 'depositFeed', shelter, item, amount: 5 })}
              >
                +5
              </PixelButton>
            </div>
          )
        })}
      </div>

      <div className="mb-2 flex flex-wrap gap-1.5 border-y-2 border-bark/40 py-2">
        <PixelButton
          active={hungryCount > 0 && totalFeed > 0}
          disabled={hungryCount === 0 || totalFeed === 0}
          onClick={async () => {
            if (await dispatch({ type: 'feedNearby', shelter, x, y })) sfx.sfxCoin()
          }}
        >
          Feed Nearby ({hungryCount})
        </PixelButton>
        <PixelButton
          active={totalDrops > 0}
          disabled={totalDrops === 0}
          onClick={async () => {
            if (await dispatch({ type: 'collectShelter', shelter, x, y })) sfx.sfxCoin()
          }}
        >
          {binLabel} ({totalDrops})
        </PixelButton>
      </div>

      <h3 className="mt-0 mb-1 text-xs">
        Nearby Animals ({nearby.length}, within {cfg.range} tiles)
      </h3>
      {nearby.length === 0 ? (
        <p className="m-0 opacity-80">
          Hold feed to lead {shelter === 'barn' ? 'Cows or Pigs' : 'Chickens'} close by.
        </p>
      ) : (
        <div className="flex flex-col gap-1.5">
          {nearby.map(([id, a]) => {
            const def = ANIMALS[a.kind]
            const ready = produce(a, now)
            const baby = isBaby(a, now)
            const title = a.name || (baby ? def.baby : def.name)
            return (
              <div key={id} className="border-b-2 border-bark/25 pb-1.5">
                <div className="flex items-center justify-between gap-1.5">
                  <div className="min-w-0 flex-1">
                    <div className="font-bold">{title}</div>
                    <div className="opacity-80">
                      {baby ? 'Growing up' : a.love > now ? 'Loved' : a.happy > now ? 'Happy' : 'Hungry'}
                      {ready > 0 ? ` | ${ready} ready` : ''}
                    </div>
                  </div>
                  {editing !== id && (
                    <PixelButton
                      onClick={() => {
                        setEditing(id)
                        setDraft(a.name ?? '')
                      }}
                    >
                      Name
                    </PixelButton>
                  )}
                </div>
                {editing === id && (
                  <form
                    className="mt-1 flex items-center gap-1"
                    onSubmit={async (e) => {
                      e.preventDefault()
                      if (await dispatch({ type: 'renameAnimal', id, name: draft })) setEditing(null)
                    }}
                  >
                    <input
                      type="text"
                      className="min-h-11 min-w-0 flex-1 border-2 border-ink bg-foam px-1.5 text-xs text-ink"
                      maxLength={ANIMAL_NAME_MAX}
                      value={draft}
                      onChange={(e) => setDraft(e.target.value)}
                      placeholder={def.name}
                      aria-label="Animal name"
                    />
                    <PixelButton active type="submit">
                      Save
                    </PixelButton>
                  </form>
                )}
              </div>
            )
          })}
        </div>
      )}
    </>
  )
}

export function ProductionModal({
  id,
  uid,
  x,
  y,
  onOpenCooking,
  onClose,
}: {
  id: PlaceableBuildingId
  uid: string
  x: number
  y: number
  onOpenCooking?: () => void
  onClose: () => void
}) {
  const def = buildingMeta(id)
  const isShelter = !(id in EXTRA_STATIONS) && (def.stationType === 'barn' || def.stationType === 'coop')
  return (
    <Modal title={def.name} onClose={onClose}>
      <p className="mt-0 mb-2 opacity-85">{def.description}</p>
      {isShelter ? (
        <ShelterView shelter={def.stationType as 'barn' | 'coop'} x={x} y={y} />
      ) : (
        <>
          <WorkstationQueue uid={uid} station={def.stationType} />
          {def.stationType === 'seed_mill' && (
            <>
              <SiloSummary />
              <SellGoodsSection />
            </>
          )}
          {def.stationType === 'bakery' && (
            <>
              {onOpenCooking && (
                <div className="mt-2">
                  <PixelButton active onClick={onOpenCooking}>
                    Open Recipe Book & Pantry
                  </PixelButton>
                </div>
              )}
              <BakeryPantry />
            </>
          )}
        </>
      )}
      <div className="mt-2 flex justify-end">
        <PixelButton onClick={onClose}>Close</PixelButton>
      </div>
    </Modal>
  )
}
