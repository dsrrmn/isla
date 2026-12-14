import { useState, useSyncExternalStore } from 'react'
import { getAtlas } from '../../assets/atlas.ts'
import { avatarBodies, avatarTints, hats } from '../../assets/sprites/avatars.ts'
import * as sfx from '../../audio/sfx.ts'
import {
  CACHE_LOOT,
  HELPER_IDS,
  HELPERS,
  ITEM_IDS,
  LIGHTHOUSE_STAGES,
  needsBlueprint,
  RESOURCES,
  TOOLS,
  type ToolId,
} from '../../game/config/economy.ts'
import { PLOT_IDS, POIS } from '../../game/config/mapLayout.ts'
import {
  LIGHT_CHOICES,
  getLightChoice,
  setLightChoice,
  subscribeLight,
} from '../../game/engine/lighting.ts'
import { cozyScore, isStructure } from '../../game/state/rules.ts'
import { setAvatar, useIslaStore } from '../../game/state/useIslaStore.ts'
import { HelpModal } from '../modals/HelpModal.tsx'
import { BuildTab } from './BuildTab.tsx'
import type { Tab } from './Dock.tsx'
import { HelpersTab } from './HelpersTab.tsx'
import { ProfileSection } from './ProfileSection.tsx'
import { PixelButton, type BuildMode } from './ui.tsx'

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
  const stats: [string, string | number][] = [
    ['Plots bought', `${save.plots.length} / ${PLOT_IDS.length}`],
    ['Cozy Score', cozyScore(save)],
    ['Lighthouse', `${save.lighthouse} / ${LIGHTHOUSE_STAGES.length}`],
    ['Island Cabin', save.cabin ? 'Built' : 'Not built'],
    ['Cabin furnishings', save.cabinDecor.length],
    ['Outdoor decor', save.placedDecor.length],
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
    <dl className="m-0" data-stats>
      {stats.map(([label, value]) => (
        <div key={label} className="flex justify-between gap-2 border-b-2 border-bark/30 py-0.5">
          <dt>{label}</dt>
          <dd className="m-0 font-bold">{value}</dd>
        </div>
      ))}
    </dl>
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
}: {
  tab: Tab
  mode: BuildMode
  onMode: (mode: BuildMode) => void
}) {
  const [help, setHelp] = useState(false)
  return (
    <section className="min-h-0 min-w-0 [grid-area:panel]" aria-label={tab}>
      <div className="frame frame-panel flex h-full flex-col text-ink">
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-1.5 text-xs leading-relaxed">
          <div className="mb-1 flex items-center justify-between">
            <h2 className="font-title m-0 text-[11px]">{tab}</h2>
            <button
              type="button"
              className="grid size-11 cursor-pointer place-items-center border-0 bg-transparent p-0"
              aria-label="How to play"
              onClick={() => setHelp(true)}
            >
              <img className="pixelated" src={getAtlas().uiIcons.icon_help.url} width={24} height={24} alt="" />
            </button>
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
