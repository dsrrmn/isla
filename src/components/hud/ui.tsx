/** Small shared HUD pieces. */
import {
  useEffect,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type ReactNode,
} from 'react'
import { getAtlas } from '../../assets/atlas.ts'
import {
  RESOURCES,
  type CabinItemId,
  type Cost,
  type CropKind,
  type Inventory,
  type ItemId,
} from '../../game/config/economy.ts'
import type { Point } from '../../game/config/mapLayout.ts'
import type { PlaceableBuildingId } from '../../game/state/production.ts'
import type { Rotation } from '../../game/state/rules.ts'

export function PixelButton({
  active = false,
  className = '',
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { active?: boolean }) {
  return (
    <button
      type="button"
      className={`frame ${active ? 'frame-active' : 'frame-button'} min-h-11 min-w-11 cursor-pointer px-1.5 text-xs text-ink disabled:cursor-default disabled:opacity-55 ${className}`}
      {...props}
    />
  )
}

/** Resource amounts as icons; anything the player lacks is marked in red. */
export function CostList({ cost, have }: { cost: Cost; have?: Inventory }) {
  const { uiIcons } = getAtlas()
  return (
    <span className="inline-flex flex-wrap items-center gap-x-2">
      {RESOURCES.filter(({ key }) => cost[key]).map(({ key, label, icon }) => (
        <span key={key} className="inline-flex items-center gap-0.5">
          <img className="pixelated" src={uiIcons[icon].url} width={16} height={16} alt={label} />
          <span className={have && have[key] < cost[key]! ? 'font-bold text-[#b0303a]' : ''}>
            {cost[key]}
          </span>
        </span>
      ))}
    </span>
  )
}

/** Re-renders every `ms` while active, for countdowns. */
export function useNow(ms: number, active = true): number {
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    if (!active) return
    setNow(Date.now())
    const id = setInterval(() => setNow(Date.now()), ms)
    return () => clearInterval(id)
  }, [ms, active])
  return now
}

/** What a tap on the island does while the Build tab is arranging things. */
export type BuildMode =
  | { type: 'place'; item: ItemId; rot?: Rotation }
  | { type: 'placeBuilding'; item: PlaceableBuildingId; rot?: Rotation }
  | { type: 'move'; from: Point; rot?: Rotation }
  | { type: 'moveBuilding'; item: PlaceableBuildingId; from: Point; rot?: Rotation }
  | { type: 'plant'; kind: CropKind }
  | { type: 'edit' }
  /** building or moving the 2x2 Island Cabin */
  | { type: 'cabin' }
  | { type: 'placeIndoor'; item: CabinItemId; rot?: Rotation }
  | { type: 'moveIndoor'; item: CabinItemId; from: Point; rot?: Rotation }
  | { type: 'editIndoor' }
  | null

export const buildingIcon = (id: PlaceableBuildingId): string => getAtlas().structures[id].url

export const cabinIcon = (id: CabinItemId): string =>
  getAtlas().indoor[id === 'fireplace' ? 'fireplace_0' : id].url

export function itemIcon(id: ItemId): string {
  const { landmarks, structures } = getAtlas()
  if (id === 'lantern') return landmarks.lantern_lit.url
  if (id === 'signboard') return landmarks.signboard.url
  if (id === 'harvest_chest') return landmarks.harvest_chest_closed.url
  return structures[id === 'campfire' ? 'campfire_0' : id].url
}

/**
 * Parchment dialog. A native dialog traps focus and handles Escape; it sits near the top so a
 * phone keyboard does not cover it.
 */
export function Modal({
  title,
  onClose,
  children,
}: {
  title: string
  onClose: () => void
  children: ReactNode
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    ref.current?.showModal()
  }, [])
  return (
    <dialog
      ref={ref}
      className="frame frame-panel mx-auto mt-[10dvh] max-h-[80dvh] w-[min(20rem,calc(100vw-1.5rem))] text-ink backdrop:bg-ink/60"
      onClose={onClose}
      aria-label={title}
    >
      <div className="p-1.5 text-xs">
        <h2 className="font-title mt-0 mb-2 text-[11px]">{title}</h2>
        {children}
      </div>
    </dialog>
  )
}
