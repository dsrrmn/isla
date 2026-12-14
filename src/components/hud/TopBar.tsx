import { useSyncExternalStore } from 'react'
import { getAtlas } from '../../assets/atlas.ts'
import * as sfx from '../../audio/sfx.ts'
import { RESOURCES } from '../../game/config/economy.ts'
import { useIslaStore } from '../../game/state/useIslaStore.ts'

/** Seeds, fry and gems have their own places; the bar only has room for these. */
const COUNTERS = ['wood', 'stone', 'fish', 'planks', 'cutStone']

/** Five counters share the bar, so big numbers are abbreviated. */
const short = (n: number) => (n < 10_000 ? String(n) : `${Math.floor(n / 1000)}k`)

export function TopBar() {
  const { inventory } = useIslaStore()
  const muted = useSyncExternalStore(sfx.subscribeMuted, sfx.isMuted)
  const { uiIcons } = getAtlas()

  return (
    <header className="flex items-center gap-1.5 border-b-4 border-bark bg-ocean p-1.5 [grid-area:top] mland:gap-1 mland:border-0 mland:bg-transparent mland:p-0">
      <ul className="m-0 flex min-w-0 flex-1 list-none gap-1.5 p-0 mland:flex-none mland:gap-0.5">
        {RESOURCES.filter(({ key }) => COUNTERS.includes(key)).map(({ key, label, icon }) => (
          <li
            key={key}
            className="frame frame-slot flex min-w-0 flex-1 flex-col items-center text-xs text-foam desk:max-w-24 mland:flex-none mland:flex-row mland:gap-0.5"
            title={label}
          >
            <img className="pixelated mland:size-4" src={uiIcons[icon].url} width={32} height={32} alt={label} />
            <span data-resource={key} data-value={inventory[key]}>
              {short(inventory[key])}
            </span>
          </li>
        ))}
      </ul>
      <button
        type="button"
        data-audio-toggle
        className="frame frame-button ml-auto grid size-12 shrink-0 mland:size-11 cursor-pointer place-items-center p-0"
        onClick={sfx.toggleMuted}
        aria-label={muted ? 'Turn sound on' : 'Turn sound off'}
      >
        <img
          className="pixelated"
          src={(muted ? uiIcons.icon_sound_off : uiIcons.icon_sound_on).url}
          width={32}
          height={32}
          alt=""
        />
      </button>
    </header>
  )
}
