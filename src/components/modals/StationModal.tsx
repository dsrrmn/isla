/** Opened on arrival at a station: the sawmill and kiln queues, or the workbench tools. */
import { useState } from 'react'
import { getAtlas } from '../../assets/atlas.ts'
import * as sfx from '../../audio/sfx.ts'
import {
  ITEMS,
  RECIPE_IDS,
  RECIPES,
  RESOURCES,
  TOOL_STATS,
  TOOLS,
  type RecipeId,
  type Resource,
  type StationId,
  type ToolId,
} from '../../game/config/economy.ts'
import { FARM_RECIPES, type FarmRecipeId } from '../../game/config/farming.ts'
import {
  BAIT_RECIPE_IDS,
  BAIT_RECIPES,
  FISH_SPECIES,
  FISHING_RODS,
  rodDef,
} from '../../game/config/fishing.ts'
import { MAX_STATION_LEVEL, stationLevelDef } from '../../game/config/stations.ts'
import { EXPANDED_RECIPE_IDS, EXPANDED_RECIPES } from '../../game/config/expandedRecipes.ts'
import {
  starterUid,
  stationDurationSeconds,
  stationKindOf,
  stationLevelOf,
  stationQueueOf,
} from '../../game/state/stations.ts'
import { postActivity } from '../../game/state/storageAdapter.ts'
import { canAfford } from '../../game/state/rules.ts'
import { dispatch, useIslaStore } from '../../game/state/useIslaStore.ts'
import { CostList, Modal, PixelButton, useNow } from '../hud/ui.tsx'

/** Reusable Lv.1..5 station upgrade box. */
export function StationUpgradeBox({ uid }: { uid: string }) {
  const save = useIslaStore()
  const level = stationLevelOf(save, uid)
  const cur = stationLevelDef(level)
  const next = level < MAX_STATION_LEVEL ? stationLevelDef(level + 1) : null
  const cost = cur.upgradeCost
  return (
    <div className="mt-2 border-t-2 border-bark/40 pt-2" data-station-upgrade={uid}>
      <div className="mb-1 flex items-center justify-between gap-2">
        <span className="font-bold">Station Level: Lv.{level}</span>
        <span>
          {cur.slots} slots | {cur.speed}x speed
        </span>
      </div>
      {next && cost ? (
        <div className="flex flex-wrap items-center justify-between gap-1.5">
          <div className="min-w-0 flex-1">
            <div>
              Next (Lv.{next.level}): {next.slots} slots, {next.speed}x speed
            </div>
            <CostList cost={cost} have={save.inventory} />
          </div>
          <PixelButton
            disabled={!canAfford(save.inventory, cost)}
            onClick={async () => {
              if (await dispatch({ type: 'upgradeStationInstance', uid, fromLevel: level })) {
                const who = save.shared?.players.find((p) => p.id === save.shared?.me)?.name ?? 'Islander'
                const kind = stationKindOf(save, uid) ?? 'station'
                postActivity(`${who} upgraded ${kind.replace('_', ' ')} to Lv. ${level + 1}`)
                sfx.sfxUnlockFog()
              }
            }}
          >
            Upgrade
          </PixelButton>
        </div>
      ) : (
        <div className="opacity-80">Max level reached.</div>
      )}
    </div>
  )
}

export interface AutoRecipeOption {
  id: string
  label: string
  output: Partial<Record<Resource, number>>
}

/** Themed pixel-art Auto-Queue Recipe picker with output item sprites (replaces plain <select>). */
export function AutoRecipePicker({
  uid,
  options,
}: {
  uid: string
  options: AutoRecipeOption[]
}) {
  const save = useIslaStore()
  const { uiIcons } = getAtlas()
  const [open, setOpen] = useState(false)
  const pinned = save.autoRecipes?.[uid] ?? ''
  const selected = options.find((o) => o.id === pinned)

  const iconFor = (opt?: AutoRecipeOption) => {
    if (!opt) return null
    const firstKey = Object.keys(opt.output)[0] as Resource | undefined
    const icon = firstKey ? RESOURCES.find((r) => r.key === firstKey)?.icon : undefined
    return icon ? uiIcons[icon].url : null
  }

  const pick = (recipe: string | null) => {
    setOpen(false)
    void dispatch({ type: 'setAutoRecipe', uid, recipe })
  }

  const selectedIcon = iconFor(selected)

  return (
    <div className="my-2 border-t-2 border-bark/30 pt-2" data-auto-recipe={uid}>
      <div className="mb-1 text-[11px] font-bold">Auto-Queue (Tinker Raccoon)</div>
      <button
        type="button"
        className={`frame ${selected ? 'frame-active' : 'frame-button'} flex min-h-11 w-full cursor-pointer items-center gap-2 px-2 text-left text-xs text-ink`}
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        {selectedIcon && <img className="pixelated shrink-0" src={selectedIcon} width={22} height={22} alt="" />}
        <span className="min-w-0 flex-1 truncate">{selected ? selected.label : 'None (Off)'}</span>
        <span className="shrink-0 text-[10px] opacity-80">{open ? 'Close' : 'Pick'}</span>
      </button>
      {open && (
        <div
          className="frame frame-panel mt-1.5 flex max-h-48 flex-col gap-1 overflow-y-auto overscroll-contain p-1"
          role="listbox"
          aria-label="Auto-Queue recipe options"
        >
          <button
            type="button"
            role="option"
            aria-selected={!pinned}
            className={`frame ${!pinned ? 'frame-active' : 'frame-button'} flex min-h-11 w-full cursor-pointer items-center gap-2 px-2 text-left text-xs text-ink`}
            onClick={() => pick(null)}
          >
            <span className="min-w-0 flex-1">None (Off)</span>
          </button>
          {options.map((opt) => {
            const url = iconFor(opt)
            const active = opt.id === pinned
            return (
              <button
                key={opt.id}
                type="button"
                role="option"
                aria-selected={active}
                className={`frame ${active ? 'frame-active' : 'frame-button'} flex min-h-11 w-full cursor-pointer items-center gap-2 px-2 text-left text-xs text-ink`}
                onClick={() => pick(opt.id)}
              >
                {url && <img className="pixelated shrink-0" src={url} width={22} height={22} alt="" />}
                <span className="min-w-0 flex-1 truncate">{opt.label}</span>
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}

function Queue({ uid, recipe }: { uid: string; recipe: RecipeId }) {
  const save = useIslaStore()
  const queue = stationQueueOf(save, uid)
  const now = useNow(250, queue.some(Boolean))
  const { input, output, station } = RECIPES[recipe]
  const totalMs = stationDurationSeconds(save, uid, recipe) * 1000
  const autoOptions: AutoRecipeOption[] = [
    { id: recipe, label: station === 'sawmill' ? 'Saw Planks' : 'Fire Cut Stone', output },
    ...EXPANDED_RECIPE_IDS.filter((id) => EXPANDED_RECIPES[id].station === station).map((id) => ({
      id,
      label: EXPANDED_RECIPES[id].label,
      output: EXPANDED_RECIPES[id].output,
    })),
  ]

  return (
    <>
      {queue.map((job, slot) => {
        if (job === null) {
          return (
            <div key={slot} className="frame frame-slot mb-1.5 flex min-h-11 items-center px-1 text-foam" data-slot="">
              Empty slot
            </div>
          )
        }
        const left = Math.max(0, job.endsAt - now)
        const progress = Math.max(0, Math.min(1, 1 - left / totalMs))
        return (
          <div key={slot} className="mb-1.5 flex min-h-11 items-center gap-2" data-slot={recipe}>
            <CostList cost={output} />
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
      <PixelButton
        data-recipe={recipe}
        disabled={!queue.includes(null) || !canAfford(save.inventory, input)}
        onClick={() => void dispatch({ type: 'startStationJob', uid, recipe })}
      >
        <CostList cost={input} have={save.inventory} />
        {' to '}
        <CostList cost={output} />
      </PixelButton>
      <AutoRecipePicker uid={uid} options={autoOptions} />
      <StationUpgradeBox uid={uid} />
    </>
  )
}

function Tools() {
  const save = useIslaStore()
  const { uiIcons } = getAtlas()

  return (
    <>
      {(Object.keys(TOOLS) as ToolId[]).map((id) => {
        const { name, icon, costs } = TOOLS[id]
        const level = save.tools[id]
        const stats = TOOL_STATS[level - 1]
        const cost = costs[level - 1]
        return (
          <div key={id} className="mb-2 flex items-center gap-2" data-tool={id}>
            <img className="pixelated" src={uiIcons[icon].url} width={32} height={32} alt="" />
            <div className="min-w-0 flex-1">
              <div className="font-bold">
                {name} Lv.{level}
              </div>
              <div>
                {stats.damage} damage, {stats.yield}x drops
              </div>
              {cost && <CostList cost={cost} have={save.inventory} />}
            </div>
            <PixelButton
              disabled={!cost || !canAfford(save.inventory, cost)}
              onClick={() => void dispatch({ type: 'upgradeTool', tool: id })}
            >
              {cost ? 'Upgrade' : 'Max'}
            </PixelButton>
          </div>
        )
      })}
    </>
  )
}

/** Farm tools and seed making, also at the workbench. */
function FarmGoods() {
  const save = useIslaStore()
  const { uiIcons } = getAtlas()

  return (
    <>
      <h3 className="mt-0 mb-1.5 text-xs">Farming</h3>
      {(Object.keys(FARM_RECIPES) as FarmRecipeId[]).map((id) => {
        const { name, cost, output, once } = FARM_RECIPES[id]
        const icon = RESOURCES.find((r) => r.key in output)!.icon
        const owned = once && Object.keys(output).some((key) => save.inventory[key as Resource] > 0)
        return (
          <div key={id} className="mb-2 flex items-center gap-2" data-recipe={id}>
            <img className="pixelated" src={uiIcons[icon].url} width={32} height={32} alt="" />
            <div className="min-w-0 flex-1">
              <div className="font-bold">{name}</div>
              {!owned && <CostList cost={cost} have={save.inventory} />}
            </div>
            <PixelButton
              disabled={owned || !canAfford(save.inventory, cost)}
              onClick={() => void dispatch({ type: 'farmCraft', id })}
            >
              {owned ? 'Owned' : 'Craft'}
            </PixelButton>
          </div>
        )
      })}
    </>
  )
}

/** Step G fishing rod upgrades, bait crafting, and fish selling at the workbench. */
function FishingGear() {
  const save = useIslaStore()
  const { uiIcons } = getAtlas()
  const tier = save.tools.fishing_rod ?? 0
  const currentRod = rodDef(tier)
  const nextRod = rodDef(tier + 1)
  const ownedFish = FISH_SPECIES.filter((f) => save.inventory[f.key] > 0)

  return (
    <div className="mt-2 border-t-2 border-bark/40 pt-2">
      <h3 className="mt-0 mb-1.5 text-xs">Fishing Rod</h3>
      <div className="mb-2 flex items-center gap-2" data-tool="fishing_rod">
        <img
          className="pixelated shrink-0"
          src={uiIcons[(nextRod ?? currentRod ?? FISHING_RODS[0]).icon].url}
          width={32}
          height={32}
          alt=""
        />
        <div className="min-w-0 flex-1">
          <div className="font-bold">
            {currentRod ? `${currentRod.name} (Tier ${tier})` : 'No Fishing Rod'}
          </div>
          {nextRod ? (
            <>
              <div className="opacity-85">
                Next: {nextRod.name} — {nextRod.perk}
              </div>
              <CostList cost={nextRod.cost} have={save.inventory} />
            </>
          ) : (
            <div className="opacity-85">Max tier reached.</div>
          )}
        </div>
        <PixelButton
          disabled={!nextRod || !canAfford(save.inventory, nextRod.cost)}
          onClick={async () => {
            if (await dispatch({ type: 'upgradeRod', fromTier: tier })) sfx.sfxCrit()
          }}
        >
          {nextRod ? (tier === 0 ? 'Craft' : 'Upgrade') : 'Max'}
        </PixelButton>
      </div>

      <h3 className="mt-0 mb-1.5 text-xs">Fishing Bait (Bag: {save.inventory.bait})</h3>
      {BAIT_RECIPE_IDS.map((id) => {
        const recipe = BAIT_RECIPES[id]
        return (
          <div key={id} className="mb-1.5 flex items-center gap-2" data-recipe={id}>
            <img className="pixelated shrink-0" src={uiIcons.icon_bait.url} width={24} height={24} alt="" />
            <div className="min-w-0 flex-1">
              <div className="font-bold">{recipe.name} (+5)</div>
              <CostList cost={recipe.cost} have={save.inventory} />
            </div>
            <PixelButton
              disabled={!canAfford(save.inventory, recipe.cost)}
              onClick={async () => {
                if (await dispatch({ type: 'craftBait', id })) sfx.sfxCoin()
              }}
            >
              Craft
            </PixelButton>
          </div>
        )
      })}

      {ownedFish.length > 0 && (
        <div className="mt-2 border-t-2 border-bark/25 pt-1.5">
          <div className="mb-1 flex items-center justify-between gap-2">
            <h3 className="m-0 text-xs">Sell Catch</h3>
            <span className="inline-flex items-center gap-0.5 font-bold">
              <img className="pixelated" src={uiIcons.icon_coin.url} width={16} height={16} alt="Shell Coins" />
              {save.inventory.shellCoins}
            </span>
          </div>
          {ownedFish.map((f) => (
            <div key={f.key} className="mb-1.5 flex items-center gap-2">
              <img className="pixelated shrink-0" src={uiIcons[f.icon].url} width={24} height={24} alt="" />
              <div className="min-w-0 flex-1">
                <div className="font-bold">
                  {f.name} x{save.inventory[f.key]}
                </div>
                <div className="opacity-80">{f.coins} coins each</div>
              </div>
              <PixelButton
                onClick={async () => {
                  if (await dispatch({ type: 'sellFish', fish: f.key, amount: 1 })) sfx.sfxCoin()
                }}
              >
                +{f.coins}
              </PixelButton>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

export function StationModal({ station, onClose }: { station: StationId; onClose: () => void }) {
  const recipe = RECIPE_IDS.find((id) => RECIPES[id].station === station)
  return (
    <Modal title={ITEMS[station].name} onClose={onClose}>
      {recipe ? (
        <Queue uid={starterUid(station as 'sawmill' | 'kiln')} recipe={recipe} />
      ) : (
        <>
          <Tools />
          <FishingGear />
          <FarmGoods />
        </>
      )}
      <div className="mt-2 flex justify-end">
        <PixelButton onClick={onClose}>Close</PixelButton>
      </div>
    </Modal>
  )
}
