import { useState, useSyncExternalStore } from 'react'
import { getAtlas } from '../../assets/atlas.ts'
import { avatarBodies, avatarTints, hats } from '../../assets/sprites/avatars.ts'
import * as sfx from '../../audio/sfx.ts'
import {
  CACHE_LOOT,
  CHEST_HOURS,
  HELPER_IDS,
  HELPERS,
  ITEM_IDS,
  LIGHTHOUSE_STAGES,
  needsBlueprint,
  RECIPE_IDS,
  RESOURCES,
  TOOLS,
  type ToolId,
} from '../../game/config/economy.ts'
import { lookupDish } from '../../game/state/cooking.ts'
import { EXTRA_HELPER_IDS, EXTRA_HELPERS } from '../../game/config/extraHelpers.ts'
import { PLOT_IDS, POIS } from '../../game/config/mapLayout.ts'
import {
  LIGHT_CHOICES,
  getLightChoice,
  setLightChoice,
  subscribeLight,
} from '../../game/engine/lighting.ts'
import { accrued, cozyScore, extraAccrued, helperRate, isStructure } from '../../game/state/rules.ts'
import { setAvatar, useIslaStore } from '../../game/state/useIslaStore.ts'
import { HelpModal } from '../modals/HelpModal.tsx'
import { BuildTab } from './BuildTab.tsx'
import type { Tab } from './Dock.tsx'
import { HelpersTab } from './HelpersTab.tsx'
import { ProfileSection } from './ProfileSection.tsx'
import { PixelButton, useNow, type BuildMode } from './ui.tsx'

function Choice<T extends string>({
  label,
  options,
  value,
  onPick,
}: {
  label: string
  options: T[]
  value: T
  onPick: (value: T) => void
}) {
  return (
    <div className="mb-2 flex flex-wrap items-center gap-1.5" role="group" aria-label={label}>
      {options.map((option) => (
        <button
          key={option}
          type="button"
          className={`frame ${option === value ? 'frame-active' : 'frame-button'} min-h-11 min-w-11 cursor-pointer px-1.5 text-xs text-ink capitalize`}
          aria-pressed={option === value}
          onClick={() => onPick(option)}
        >
          {option.replace('_', ' ')}
        </button>
      ))}
    </div>
  )
}

function IslandTab() {
  const save = useIslaStore()
  const now = useNow(5000)
  const { uiIcons } = getAtlas()

  // Ready-to-claim station crafts across legacy jobs, production jobs, and per-station queues
  let readyCrafts = 0
  for (const id of RECIPE_IDS) {
    for (const endsAt of save.jobs[id]) if (endsAt !== null && endsAt <= now) readyCrafts++
  }
  for (const list of Object.values(save.productionJobs ?? {})) {
    for (const endsAt of list) if (endsAt !== null && endsAt <= now) readyCrafts++
  }
  for (const list of Object.values(save.stationJobs ?? {})) {
    for (const slot of list) if (slot !== null && slot.endsAt <= now) readyCrafts++
  }

  // Harvest Chest fill percentage
  const capHours = CHEST_HOURS[save.lighthouse]
  let chestCur = 0
  let chestCap = 0
  for (const id of HELPER_IDS) {
    const lvl = save.helpers[id].level
    if (!lvl) continue
    chestCur += accrued(save, id, now)
    chestCap += helperRate(lvl, id) * capHours
  }
  for (const id of ['capybara', 'fisher_cat'] as const) {
    const lvl = save.extraHelpers?.[id] ?? 0
    if (!lvl) continue
    chestCur += extraAccrued(save, id, now)
    chestCap += EXTRA_HELPERS[id].rates[Math.min(lvl, 5) - 1] * capHours
  }
  const chestPct = chestCap > 0 ? Math.min(100, Math.round((chestCur / chestCap) * 100)) : 0
  const activeFood = (save.foodBuffs ?? []).filter((b) => b.endsAt > now).slice(0, 2)
  const hiredCount =
    HELPER_IDS.filter((id) => save.helpers[id].level > 0).length +
    EXTRA_HELPER_IDS.filter((id) => (save.extraHelpers?.[id] ?? 0) > 0).length

  const stats: [string, string | number][] = [
    ['Plots bought', `${save.plots.length} / ${PLOT_IDS.length}`],
    ['Cozy Score', cozyScore(save)],
    ['Lighthouse', `${save.lighthouse} / ${LIGHTHOUSE_STAGES.length}`],
    ['Island Cabin', save.cabin ? 'Built' : 'Not built'],
    ['Cabin furnishings', save.cabinDecor.length],
    ['Outdoor decor', save.placedDecor.length],
    ['Farm buildings', save.productionBuildings.length],
    ...HELPER_IDS.map((id): [string, string] => {
      const { level } = save.helpers[id]
      return [HELPERS[id].name, level ? `Lv.${level}` : 'Not hired']
    }),
    ...(Object.keys(TOOLS) as ToolId[]).map((id): [string, string] => [TOOLS[id].name, `Lv.${save.tools[id]}`]),
    ['Caches opened', `${save.lootedPois.length} / ${Object.keys(CACHE_LOOT).length}`],
    ['Ruins repaired', `${save.repairedPois.length} / ${POIS.filter(isStructure).length}`],
    ['Blueprints found', `${save.unlockedBlueprints.length} / ${ITEM_IDS.filter(needsBlueprint).length}`],
    ['Fields tilled', save.farmlandTiles.length],
  ]
  // farm goods are listed once you have some
  for (const { key, label } of RESOURCES.slice(RESOURCES.findIndex((r) => r.key === 'wheat'))) {
    if (save.inventory[key]) stats.push([label, save.inventory[key]])
  }
  if (save.shared) stats.push(['Heart Gems', save.inventory.heartGems])
  return (
    <>
      <div className="frame frame-slot mb-2 p-1.5 text-foam" data-island-overview>
        <div className="mb-1 flex justify-between gap-2">
          <span>Crafts ready</span>
          <span className={readyCrafts > 0 ? 'font-bold text-gold' : ''}>{readyCrafts}</span>
        </div>
        <div className="mb-1 flex items-center justify-between gap-2">
          <span>Chest fill ({hiredCount} helpers)</span>
          <span className="font-bold">{chestCap > 0 ? `${chestPct}%` : 'No helpers'}</span>
        </div>
        {chestCap > 0 && (
          <div className="mb-1.5 h-2.5 w-full border-2 border-ink bg-mist">
            <div className="h-full bg-gold" style={{ width: `${chestPct}%` }} />
          </div>
        )}
        <div className="flex flex-wrap items-center gap-1">
          <span>Food buffs:</span>
          {activeFood.length === 0 ? (
            <span className="opacity-75">None</span>
          ) : (
            activeFood.map((b) => {
              const def = lookupDish(b.dishId)
              if (!def) return null
              const mins = Math.max(1, Math.ceil((b.endsAt - now) / 60_000))
              return (
                <span key={b.dishId} className="inline-flex items-center gap-0.5 rounded-sm bg-ink/60 px-1 text-[10px]">
                  <img className="pixelated" src={uiIcons[def.icon as keyof typeof uiIcons].url} width={14} height={14} alt="" />
                  {def.name} ({mins}m)
                </span>
              )
            })
          )}
        </div>
      </div>
      <dl className="m-0" data-stats>
        {stats.map(([label, value]) => (
          <div key={label} className="flex justify-between gap-2 border-b-2 border-bark/30 py-0.5">
            <dt>{label}</dt>
            <dd className="m-0 font-bold">{value}</dd>
          </div>
        ))}
      </dl>
    </>
  )
}

function SettingsTab() {
  const { avatar, shared } = useIslaStore()
  const muted = useSyncExternalStore(sfx.subscribeMuted, sfx.isMuted)
  const light = useSyncExternalStore(subscribeLight, getLightChoice)
  return (
    <>
      {shared && <ProfileSection />}
      <h3 className="mt-0 mb-1.5 text-xs">Sound</h3>
      <PixelButton className="mb-2" data-audio-toggle aria-pressed={!muted} onClick={sfx.toggleMuted}>
        {muted ? 'Sound is off' : 'Sound is on'}
      </PixelButton>
      <h3 className="mb-1.5 text-xs">Light</h3>
      <Choice
        label="Light"
        options={[...LIGHT_CHOICES]}
        value={light}
        onPick={setLightChoice}
      />
      <h3 className="mb-1.5 text-xs">Your islander</h3>
      <Choice
        label="Body"
        options={Object.keys(avatarBodies) as (typeof avatar.body)[]}
        value={avatar.body}
        onPick={(body) => setAvatar({ body })}
      />
      <Choice
        label="Outfit"
        options={Object.keys(avatarTints) as (typeof avatar.tint)[]}
        value={avatar.tint}
        onPick={(tint) => setAvatar({ tint })}
      />
      <Choice
        label="Hat"
        options={['none', ...Object.keys(hats)] as (typeof avatar.hat)[]}
        value={avatar.hat}
        onPick={(hat) => setAvatar({ hat })}
      />
    </>
  )
}

export function TabPanel({
  tab,
  mode,
  onMode,
  onClose,
}: {
  tab: Tab
  mode: BuildMode
  onMode: (mode: BuildMode) => void
  onClose?: () => void
}) {
  const [help, setHelp] = useState(false)
  return (
    <section className="min-h-0 min-w-0 [grid-area:panel]" aria-label={tab}>
      <div className="frame frame-panel flex h-full min-h-0 flex-col text-ink">
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-1.5 text-xs leading-relaxed">
          <div className="mb-1 flex items-center justify-between gap-1">
            <h2 className="font-title m-0 text-[11px]">{tab}</h2>
            <div className="flex items-center gap-0.5">
              <button
                type="button"
                className="grid size-10 cursor-pointer place-items-center border-0 bg-transparent p-0"
                aria-label="How to play"
                onClick={() => setHelp(true)}
              >
                <img className="pixelated" src={getAtlas().uiIcons.icon_help.url} width={22} height={22} alt="" />
              </button>
              {onClose && (
                <PixelButton
                  className="min-h-9 px-1.5 py-0 text-[10px] desk:hidden"
                  aria-label={`Close ${tab}`}
                  onClick={onClose}
                >
                  Close
                </PixelButton>
              )}
            </div>
          </div>
          {tab === 'Island' && <IslandTab />}
          {tab === 'Helpers' && <HelpersTab />}
          {tab === 'Build' && <BuildTab mode={mode} onMode={onMode} />}
          {tab === 'Settings' && <SettingsTab />}
        </div>
      </div>
      {help && <HelpModal onClose={() => setHelp(false)} />}
    </section>
  )
}
