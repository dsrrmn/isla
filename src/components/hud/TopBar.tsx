import { useSyncExternalStore } from 'react'
import { getAtlas } from '../../assets/atlas.ts'
import * as sfx from '../../audio/sfx.ts'
import { RESOURCES } from '../../game/config/economy.ts'
import { useIslaStore } from '../../game/state/useIslaStore.ts'

/** Five counters share the bar, so big numbers are abbreviated. */
const short = (n: number) => (n < 10_000 ? String(n) : `${Math.floor(n / 1000)}k`)

export function TopBar() {
  const { inventory } = useIslaStore()
  const muted = useSyncExternalStore(sfx.subscribeMuted, sfx.isMuted)
  const { uiIcons } = getAtlas()

  return (
    <header className="flex items-center gap-1.5 border-b-4 border-bark bg-ocean p-1.5 [grid-area:top]">
      <ul className="m-0 flex min-w-0 flex-1 list-none gap-1.5 p-0">
        {RESOURCES.filter(({ key }) => key !== 'heartGems').map(({ key, label, icon }) => (
          <li
            key={key}
            className="frame frame-slot flex min-w-0 flex-1 flex-col items-center text-xs text-foam desk:max-w-24"
            title={label}
          >
            <img className="pixelated" src={uiIcons[icon].url} width={32} height={32} alt={label} />
            <span data-resource={key} data-value={inventory[key]}>
              {short(inventory[key])}
            </span>
          </li>
        ))}
      </ul>
      <button
        type="button"
        data-audio-toggle
        className="frame frame-button ml-auto grid size-12 shrink-0 cursor-pointer place-items-center p-0"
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
