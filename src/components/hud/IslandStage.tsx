import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { getAtlas } from '../../assets/atlas.ts'
import * as sfx from '../../audio/sfx.ts'
import {
  CABIN_ITEMS,
  CACHE_LOOT,
  ITEMS,
  NODE_DROP,
  plotCost,
  RESOURCES,
  type Cost,
  type ItemId,
  type StationId,
} from '../../game/config/economy.ts'
import { plotName, poiById, type NodeKind, type Point } from '../../game/config/mapLayout.ts'
import { createEngine, type TapTarget } from '../../game/engine/canvasRenderer.ts'
import type { WorldEvent } from '../../game/engine/world.ts'
import {
  cabinItemAt,
  canAfford,
  canFurnish,
  canPlace,
  canPlaceCabin,
  isStructure,
  itemAt,
} from '../../game/state/rules.ts'
import { getScene, subscribeScene } from '../../game/state/scene.ts'
import {
  dispatch,
  flush,
  gather,
  getIslaState,
  useIslaStore,
} from '../../game/state/useIslaStore.ts'
import { CoopOverlay } from './CoopOverlay.tsx'
import { Minimap } from './Minimap.tsx'
import { BlueprintModal, RepairModal } from '../modals/PoiModal.tsx'
import { SignboardModal } from '../modals/SignboardModal.tsx'
import { StationModal } from '../modals/StationModal.tsx'
import { CostList, PixelButton, type BuildMode } from './ui.tsx'

const SOUNDS: Record<NodeKind, () => void> = {
  palm: sfx.sfxChop,
  bamboo: sfx.sfxChop,
  rock: sfx.sfxMine,
  tide_pool: sfx.sfxSplash,
  berry_bush: sfx.sfxChop,
  pine: sfx.sfxChop,
  clay_bank: sfx.sfxMine,
  iron_cave: sfx.sfxMine,
  obsidian_vein: sfx.sfxMine,
  crystal: sfx.sfxMine,
  starlight_crater: sfx.sfxMine,
  coral_reef: sfx.sfxSplash,
}
const POPOVER_WIDTH = 208

type Engine = ReturnType<typeof createEngine>
type PlotTarget = Extract<TapTarget, { type: 'plot' }>
type SelfTarget = Extract<TapTarget, { type: 'self' }>

async function collect(engine: Engine): Promise<void> {
  const before = getIslaState().inventory
  if (!(await dispatch({ type: 'collect' }))) return
  const after = getIslaState().inventory
  const gained: Cost = Object.fromEntries(
    RESOURCES.map(({ key }) => [key, after[key] - before[key]]).filter(([, n]) => n),
  )
  engine.loot(gained)
  sfx.sfxCoin()
}

/** Empties a cache; resolves to the blueprint inside, if any. */
async function open(engine: Engine, id: string): Promise<ItemId | null> {
  const poi = poiById(id)!
  if (!(await dispatch({ type: 'lootPoi', id }))) return null
  const { loot, blueprint } = CACHE_LOOT[id]
  engine.celebrate(poi)
  engine.loot(loot, poi)
  sfx.sfxCoin()
  return blueprint ?? null
}

/** Confirmation bubble next to the tapped fog plot. */
function PlotPopover({
  target,
  onClose,
  onUnlocked,
}: {
  target: PlotTarget
  onClose: () => void
  onUnlocked: () => void
}) {
  const { inventory } = useIslaStore()
  const [height, setHeight] = useState(150)
  const { rect, stage, plot } = target
  const cost = plotCost(plot)
  const affordable = canAfford(inventory, cost)

  const clamp = (value: number, max: number) => Math.max(4, Math.min(value, max))
  const above = rect.top - height - 4
  const top = clamp(above >= 4 ? above : rect.bottom + 4, stage.height - height - 4)
  const left = clamp(rect.left + rect.width / 2 - POPOVER_WIDTH / 2, stage.width - POPOVER_WIDTH - 4)

  return (
    <div
      ref={(element) => {
        if (element) setHeight(element.offsetHeight)
      }}
      className="frame frame-panel absolute z-10 text-center text-xs text-ink"
      style={{ width: POPOVER_WIDTH, left, top }}
      role="dialog"
      aria-label={plotName(plot)}
    >
      <p className="m-0 mb-1 font-bold">{plotName(plot)}</p>
      <p className="m-0 mb-1">
        <CostList cost={cost} have={inventory} />
      </p>
      {!affordable && <p className="m-0 mb-1">Gather a bit more first.</p>}
      <div className="flex justify-center gap-1.5">
        <PixelButton
          active={affordable}
          disabled={!affordable}
          onClick={async () => {
            if (await dispatch({ type: 'unlockPlot', plot })) onUnlocked()
          }}
        >
          Unlock
        </PixelButton>
        <PixelButton onClick={onClose}>Cancel</PixelButton>
      </div>
    </div>
  )
}

export function IslandStage({
  mode,
  onMode,
}: {
  mode: BuildMode
  onMode: (mode: BuildMode) => void
}) {
  const ref = useRef<HTMLCanvasElement>(null)
  const engineRef = useRef<Engine>(null)
  const save = useIslaStore()
  const [plot, setPlot] = useState<PlotTarget | null>(null)
  const [signOpen, setSignOpen] = useState(false)
  const [station, setStation] = useState<StationId | null>(null)
  const [picked, setPicked] = useState<Point | null>(null)
  const [self, setSelf] = useState<SelfTarget | null>(null)
  const [structure, setStructure] = useState<string | null>(null)
  const [blueprint, setBlueprint] = useState<ItemId | null>(null)
  const inside = useSyncExternalStore(subscribeScene, getScene) === 'cabin'
  const pickedItem = picked && !inside ? itemAt(save, picked.x, picked.y) : undefined
  const pickedFurniture = picked && inside ? cabinItemAt(save, picked.x, picked.y) : undefined

  const closeWheel = useCallback(() => setSelf(null), [])
  const getEngine = useCallback(() => engineRef.current, [])

  /** A tap on a tile while placing, moving or editing. */
  async function arrange(x: number, y: number): Promise<void> {
    const current = getIslaState()
    if (mode?.type === 'cabin') {
      if (await dispatch({ type: 'cabin', x, y })) {
        sfx.sfxUnlockFog()
        onMode(null)
      }
      return
    }
    if (mode?.type === 'moveIndoor') {
      const { item, from } = mode
      if (await dispatch({ type: 'moveIndoor', item, from, x, y })) onMode({ type: 'editIndoor' })
      return
    }
    if (mode?.type === 'editIndoor') return setPicked(cabinItemAt(current, x, y) ? { x, y } : null)
    if (mode?.type === 'placeIndoor') {
      // a tap on something in the same layer picks it up instead; a rug still takes a table
      const there = cabinItemAt(current, x, y)
      if (there && CABIN_ITEMS[there.id].layer === CABIN_ITEMS[mode.item].layer) return setPicked({ x, y })
      setPicked(null)
      await dispatch({ type: 'placeIndoor', item: mode.item, x, y })
      return
    }
    if (mode?.type === 'move') {
      if (await dispatch({ type: 'move', from: mode.from, x, y })) onMode({ type: 'edit' })
      return
    }
    if (itemAt(current, x, y)) return setPicked({ x, y })
    setPicked(null)
    if (mode?.type === 'place') await dispatch({ type: 'place', item: mode.item, x, y })
  }
  // the engine is created once, so it reaches the latest handler through a ref
  const arrangeRef = useRef(arrange)
  arrangeRef.current = arrange

  useEffect(() => {
    function onEvent(event: WorldEvent): void {
      if (event.type === 'hit') {
        SOUNDS[event.node.kind]()
        if (event.crit) sfx.sfxCrit()
        gather(NODE_DROP[event.node.kind], event.amount)
      } else if (event.type === 'break') {
        void flush()
      } else if (event.type === 'arrive') {
        if (event.target === 'geode') {
          const geode = getIslaState().shared?.event
          if (geode) void dispatch({ type: 'geodeTap', id: geode.id })
        } else if (event.target === 'chest') void collect(engine)
        else if (event.target === 'sign') setSignOpen(true)
        else if (event.target.startsWith('poi:')) {
          const poi = poiById(event.target.slice(4))!
          if (isStructure(poi)) setStructure(poi.id)
          else void open(engine, poi.id).then(setBlueprint)
        } else setStation(event.target as StationId)
      }
    }
    const engine: Engine = createEngine(ref.current!, {
      atlas: getAtlas(),
      getState: getIslaState,
      onEvent,
      onTap(target) {
        if (target?.type === 'tile') return void arrangeRef.current(target.x, target.y)
        setSelf(target?.type === 'self' ? target : null)
        setPlot(target?.type === 'plot' ? target : null)
      },
    })
    engineRef.current = engine
    engine.start()
    return engine.stop
  }, [])

  // leaving or switching a mode forgets the picked item
  useEffect(() => {
    setPicked(null)
    if (mode) setPlot(null)
  }, [mode])

  useEffect(() => {
    const engine = engineRef.current
    if (!engine) return
    if (!mode) return engine.setPlacement(null)
    const furniture = picked && inside ? cabinItemAt(save, picked.x, picked.y) : undefined
    const box = (at: Point, id: keyof typeof CABIN_ITEMS) => ({ ...at, w: CABIN_ITEMS[id].w, h: CABIN_ITEMS[id].h })
    switch (mode.type) {
      case 'cabin':
        return engine.setPlacement({
          w: 2,
          h: 2,
          highlight: save.cabin && { ...save.cabin, w: 2, h: 2 },
          valid: (x, y) => canPlaceCabin(save, x, y),
        })
      case 'placeIndoor':
      case 'moveIndoor': {
        const from = mode.type === 'moveIndoor' ? mode.from : undefined
        const { w, h } = CABIN_ITEMS[mode.item]
        return engine.setPlacement({
          w,
          h,
          highlight: from ? box(from, mode.item) : furniture && box(furniture, furniture.id),
          valid: (x, y) => canFurnish(save, mode.item, x, y, from),
        })
      }
      case 'editIndoor':
        return engine.setPlacement({
          highlight: furniture && box(furniture, furniture.id),
          valid: (x, y) => !!cabinItemAt(save, x, y),
        })
      default:
        return engine.setPlacement({
          highlight: mode.type === 'move' ? mode.from : picked,
          valid: (x, y) =>
            mode.type === 'edit'
              ? !!itemAt(save, x, y)
              : canPlace(save, x, y, mode.type === 'move' ? mode.from : undefined),
        })
    }
  }, [mode, save, picked, inside])

  const moving = mode?.type === 'move' ? itemAt(save, mode.from.x, mode.from.y) : undefined
  const hint = pickedItem
    ? ITEMS[pickedItem.id].name
    : pickedFurniture
      ? CABIN_ITEMS[pickedFurniture.id].name
      : mode?.type === 'place'
        ? `Tap a marked tile: ${ITEMS[mode.item].name}`
        : mode?.type === 'placeIndoor'
          ? `Tap a marked tile: ${CABIN_ITEMS[mode.item].name}`
          : mode?.type === 'cabin'
            ? 'Tap a marked spot for the cabin'
            : moving
              ? `Tap a new spot: ${ITEMS[moving.id].name}`
              : mode?.type === 'moveIndoor'
                ? `Tap a new spot: ${CABIN_ITEMS[mode.item].name}`
                : 'Tap something to move it'

  return (
    <main className="min-h-0 min-w-0 [grid-area:stage] desk:p-3">
      <div className="h-full desk:frame desk:frame-panel">
        <div className="relative h-full overflow-hidden bg-ocean">
          <canvas
            ref={ref}
            className="absolute top-0 left-0 block cursor-pointer touch-none select-none [-webkit-touch-callout:none]"
            aria-label={
              inside
                ? 'Cabin room. Tap the floor to walk, step on the doormat to leave.'
                : 'Island map. Tap a resource to harvest it, drag to look around.'
            }
          />
          <button
            type="button"
            className="frame frame-button absolute top-1.5 right-1.5 grid size-12 cursor-pointer place-items-center p-0"
            aria-label="Center on your islander"
            onClick={() => engineRef.current?.recenter()}
          >
            <img className="pixelated" src={getAtlas().uiIcons.icon_recenter.url} width={32} height={32} alt="" />
          </button>
          {/* the minimap's corner, which is free indoors */}
          {inside && !mode && (
            <PixelButton className="absolute right-1.5 bottom-1.5" onClick={() => engineRef.current?.leaveCabin()}>
              Exit to Island
            </PixelButton>
          )}
          {plot && (
            <PlotPopover
              key={plot.plot}
              target={plot}
              onClose={() => {
                engineRef.current?.clearSelection()
                setPlot(null)
              }}
              onUnlocked={() => {
                sfx.sfxUnlockFog()
                engineRef.current?.reveal(plot.plot)
                setPlot(null)
              }}
            />
          )}
          <CoopOverlay self={self} onClose={closeWheel} />
          {/* the placement banner uses the same corner */}
          {!mode && !inside && <Minimap engine={getEngine} />}
          {mode && (
            <div
              className="frame frame-panel absolute right-1 bottom-1 left-1 flex flex-wrap items-center justify-end gap-1.5 text-xs text-ink"
              data-mode={mode.type}
            >
              <span className="mr-auto px-1">{hint}</span>
              {picked && pickedItem && (
                <>
                  <PixelButton onClick={() => onMode({ type: 'move', from: picked })}>Move</PixelButton>
                  {!ITEMS[pickedItem.id].unique && (
                    <PixelButton
                      onClick={async () => {
                        if (await dispatch({ type: 'pickUp', ...picked })) setPicked(null)
                      }}
                    >
                      Pick up
                    </PixelButton>
                  )}
                </>
              )}
              {picked && pickedFurniture && (
                <>
                  <PixelButton
                    onClick={() => {
                      const { id, x, y } = pickedFurniture
                      onMode({ type: 'moveIndoor', item: id, from: { x, y } })
                    }}
                  >
                    Move
                  </PixelButton>
                  <PixelButton
                    onClick={async () => {
                      const { id, x, y } = pickedFurniture
                      if (await dispatch({ type: 'pickUpIndoor', item: id, x, y })) setPicked(null)
                    }}
                  >
                    Pick up
                  </PixelButton>
                </>
              )}
              <PixelButton active onClick={() => onMode(null)}>
                Done
              </PixelButton>
            </div>
          )}
        </div>
      </div>
      {signOpen && <SignboardModal onClose={() => setSignOpen(false)} />}
      {structure && (
        <RepairModal id={structure} engine={getEngine} onClose={() => setStructure(null)} />
      )}
      {blueprint && <BlueprintModal item={blueprint} onClose={() => setBlueprint(null)} />}
      {station && <StationModal station={station} onClose={() => setStation(null)} />}
    </main>
  )
}
