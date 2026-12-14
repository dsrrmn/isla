import { useEffect, useRef, useState, type PointerEvent } from 'react'
import { getAtlas } from '../../assets/atlas.ts'
import { PALETTE } from '../../assets/palette.ts'
import { GRID, POIS, tiles, type Poi, type Terrain } from '../../game/config/mapLayout.ts'
import type { createEngine } from '../../game/engine/canvasRenderer.ts'
import { isStructure, isUnlocked, nodeOn } from '../../game/state/rules.ts'
import { getIslaState } from '../../game/state/useIslaStore.ts'

const MIST = PALETTE.V
const GROUND: Record<Terrain, string> = {
  water_deep: PALETTE.O,
  water_shallow: PALETTE.U,
  sand: PALETTE.S,
  grass: PALETTE.G,
  highland: PALETTE.D,
  volcanic: PALETTE.A,
}

/** Repaired waystones, once there are two to travel between. */
function waystones(): Poi[] {
  const { repairedPois } = getIslaState()
  const found = POIS.filter((p) => p.kind === 'waystone' && repairedPois.includes(p.id))
  return found.length > 1 ? found : []
}

/** One pixel per tile: what has been explored, who is where, and a click to look there. */
export function Minimap({ engine }: { engine: () => ReturnType<typeof createEngine> | null }) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    if (!open) return
    function paint(): void {
      const ctx = ref.current?.getContext('2d')
      const over = engine()?.overview()
      if (!ctx || !over) return
      const plots = new Set(getIslaState().plots)
      for (const tile of tiles) {
        ctx.fillStyle = !isUnlocked(plots, tile.x, tile.y)
          ? MIST
          : nodeOn(getIslaState(), tile.x, tile.y)
            ? PALETTE.F
            : GROUND[tile.terrain]
        ctx.fillRect(tile.x, tile.y, 1, 1)
      }
      const { view, me, partner, geode } = over
      // subtle markers: gold for a full cache, coral for a ruin, aqua once rebuilt
      const { lootedPois, repairedPois } = getIslaState()
      for (const poi of POIS) {
        if (!isUnlocked(plots, poi.x, poi.y) || lootedPois.includes(poi.id)) continue
        ctx.fillStyle = !isStructure(poi) ? PALETTE.Y : repairedPois.includes(poi.id) ? PALETTE.T : PALETTE.C
        ctx.fillRect(poi.x, poi.y, 2, 2)
      }
      ctx.strokeStyle = PALETTE.W
      ctx.lineWidth = 1
      ctx.strokeRect(Math.round(view.x) + 0.5, Math.round(view.y) + 0.5, view.width, view.height)
      const dot = (at: { x: number; y: number }, color: string) => {
        ctx.fillStyle = PALETTE.K
        ctx.fillRect(Math.round(at.x) - 1, Math.round(at.y) - 1, 4, 4)
        ctx.fillStyle = color
        ctx.fillRect(Math.round(at.x), Math.round(at.y), 2, 2)
      }
      if (geode) dot(geode, PALETTE.P)
      if (partner) dot(partner, PALETTE.C)
      dot(me, PALETTE.Y)
    }
    paint()
    const timer = window.setInterval(paint, 200)
    return () => window.clearInterval(timer)
  }, [open, engine])

  function jump(e: PointerEvent<HTMLCanvasElement>): void {
    if (e.type === 'pointerdown') e.currentTarget.setPointerCapture(e.pointerId)
    else if (e.buttons === 0) return
    const rect = e.currentTarget.getBoundingClientRect()
    const tile = (at: number) => Math.max(0, Math.min(GRID - 1, Math.floor(at * GRID)))
    const x = tile((e.clientX - rect.left) / rect.width)
    const y = tile((e.clientY - rect.top) / rect.height)
    // a press (not a drag) on a waystone travels there
    const stone =
      e.type === 'pointerdown' && waystones().find((p) => Math.abs(p.x - x) <= 2 && Math.abs(p.y - y) <= 2)
    if (stone) engine()?.travel(stone.id)
    else engine()?.lookAtTile(x, y)
  }

  return (
    <div className="pointer-events-none absolute right-1.5 bottom-1.5 flex flex-col items-end gap-1.5">
      {open && (
        <canvas
          ref={ref}
          width={GRID}
          height={GRID}
          className="pixelated pointer-events-auto size-48 max-w-[60vw] cursor-pointer touch-none border-4 border-ink"
          aria-label="Minimap. Tap to look somewhere else."
          data-minimap
          onPointerDown={jump}
          onPointerMove={jump}
        />
      )}
      <button
        type="button"
        className={`frame ${open ? 'frame-active' : 'frame-button'} pointer-events-auto grid size-12 cursor-pointer place-items-center p-0`}
        aria-label="Minimap"
        aria-pressed={open}
        onClick={() => setOpen(!open)}
      >
        <img className="pixelated" src={getAtlas().uiIcons.icon_map.url} width={32} height={32} alt="" />
      </button>
    </div>
  )
}
