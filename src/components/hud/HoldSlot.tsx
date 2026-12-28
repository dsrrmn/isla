import { useState, useSyncExternalStore } from 'react'
import { getAtlas } from '../../assets/atlas.ts'
import { RESOURCES } from '../../game/config/economy.ts'
import { HOLDABLE, type Held } from '../../game/state/farm.ts'
import { getHeld, heldNow, setHeld, subscribeHeld } from '../../game/state/held.ts'
import { useIslaStore } from '../../game/state/useIslaStore.ts'

const info = (key: Exclude<Held, null>) => RESOURCES.find((r) => r.key === key)!

/** What is in your hand, and a tray to change it. */
export function HoldSlot() {
  const { inventory } = useIslaStore()
  const { held, water } = useSyncExternalStore(subscribeHeld, getHeld)
  const [open, setOpen] = useState(false)
  const owned = HOLDABLE.filter((key) => inventory[key] > 0)
  const holding = held && heldNow(inventory)
  const count = (key: Exclude<Held, null>) =>
    key === 'wateringCan' ? String(water) : key === 'hoe' ? '' : String(inventory[key])

  const slot = (key: Held, label: string, onClick: () => void, expanded?: boolean) => {
    const labelCount = key ? count(key) : ''
    return (
      <button
        key={key ?? 'none'}
        type="button"
        className={`frame frame-button relative grid size-12 cursor-pointer place-items-center p-0 ${
          expanded === undefined && key === holding ? 'brightness-90' : ''
        }`}
        aria-label={label}
        aria-expanded={expanded}
        title={label}
        onClick={onClick}
      >
        {key && <img className="pixelated" src={getAtlas().uiIcons[info(key).icon].url} width={32} height={32} alt="" />}
        {labelCount && (
          <span className="pointer-events-none absolute right-0.5 bottom-0.5 bg-[#1A1C2C]/90 px-1 text-[10px] font-bold leading-none text-foam">
            {labelCount}
          </span>
        )}
      </button>
    )
  }

  const stop = (e: React.SyntheticEvent) => e.stopPropagation()

  if (!owned.length) return null
  return (
    <>
      {open && (
        <div
          className="fixed inset-0 z-20"
          aria-hidden="true"
          onPointerDown={(e) => {
            e.stopPropagation()
            setOpen(false)
          }}
          onPointerUp={stop}
          onClick={stop}
        />
      )}
      <div
        className={`absolute bottom-1.5 left-1.5 flex flex-col items-start gap-1 ${open ? 'z-30' : 'z-10'}`}
        onPointerDown={stop}
        onPointerUp={stop}
        onWheel={stop}
      >
        {open && (
          <div
            className="frame frame-panel relative z-30 grid max-h-[55dvh] grid-cols-4 gap-1 overflow-y-auto overscroll-contain"
            role="group"
            aria-label="Hold an item"
          >
            {[null, ...owned].map((key) =>
              slot(key, key ? `Hold ${info(key).label}` : 'Empty hands', () => {
                setHeld({ held: key })
                setOpen(false)
              }),
            )}
          </div>
        )}
        <div className="relative z-30 flex items-center gap-1">
          {slot(holding, holding ? `Holding ${info(holding).label}` : 'Holding nothing', () => setOpen(!open), open)}
          <span className="rounded-sm bg-ink px-1 text-[10px] text-sand">
            {holding ? info(holding).label : 'Hold item'}
          </span>
        </div>
      </div>
    </>
  )
}
