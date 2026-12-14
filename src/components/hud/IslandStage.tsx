import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { getAtlas } from '../../assets/atlas.ts'
import * as sfx from '../../audio/sfx.ts'
import {
  CABIN_ITEMS,
  CACHE_LOOT,
  CROPS,
  isExhaustible,
  ITEMS,
  NODE_DROP,
  plotCost,
  RESOURCES,
  type Cost,
  type ItemId,
  type StationId,
} from '../../game/config/economy.ts'
import { ANIMALS, CAN_CHARGES } from '../../game/config/farming.ts'
import { farmAction, isBaby } from '../../game/state/farm.ts'
import { getHeld, heldNow, setHeld } from '../../game/state/held.ts'
import { plotName, poiById, type NodeKind, type Point } from '../../game/config/mapLayout.ts'
import { createEngine, type TapTarget } from '../../game/engine/canvasRenderer.ts'
import type { WorldEvent } from '../../game/engine/world.ts'
import {
  cabinItemAt,
  cabinSize,
  canAfford,
  canFurnish,
  canPlace,
  canPlaceCabin,
  canPlant,
  isStructure,
  itemAt,
  nextRotation,
  type Action,
  type Rotation,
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
import { HoldSlot } from './HoldSlot.tsx'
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
  shore: sfx.sfxSplash,
}
const POPOVER_WIDTH = 208

type Engine = ReturnType<typeof createEngine>
type PlotTarget = Extract<TapTarget, { type: 'plot' }>
type SelfTarget = Extract<TapTarget, { type: 'self' }>

/** Runs an action and floats whatever it paid out above `at` (the chest by default). */
async function reward(engine: Engine, action: Action, at?: Point): Promise<void> {
  const before = getIslaState().inventory
  if (!(await dispatch(action))) return
  const after = getIslaState().inventory
  const gained: Cost = Object.fromEntries(
    RESOURCES.map(({ key }) => [key, after[key] - before[key]]).filter(([, n]) => Number(n) > 0),
  )
  if (!Object.keys(gained).length) return
  engine.loot(gained, at)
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

/** Does whatever the thing in hand does to this tile. */
async function chore(engine: Engine, x: number, y: number): Promise<void> {
  const save = getIslaState()
  const todo = farmAction(save, heldNow(save.inventory), x, y, Date.now())
  if (!todo) return
  if (todo.type === 'refill') {
    setHeld({ water: CAN_CHARGES })
    return sfx.sfxSplash()
  }
  if (todo.op === 'harvest' || todo.op === 'cutGrass') return reward(engine, todo, { x, y })
  if (todo.op === 'water' && !getHeld().water) return
  if (!(await dispatch(todo))) return
  if (todo.op === 'water') {
    setHeld({ water: getHeld().water - 1 })
    sfx.sfxSplash()
  } else if (todo.op === 'fertilize') {
    engine.sparkle({ x, y })
    sfx.sfxCoin()
  } else if (todo.op === 'sow') sfx.sfxChop()
  else sfx.sfxMine()
}

/** Feeds the animal walked up to, or takes what it has to give. */
async function tend(engine: Engine, id: string): Promise<void> {
  const animal = engine.animal(id)
  if (!animal) return
  const held = heldNow(getIslaState().inventory)
  const at = { x: Math.round(animal.x), y: Math.round(animal.y) }
  const food = ANIMALS[animal.kind].foods.find((f) => f === held)
  const now = Date.now()
  if (food && !isBaby(animal.record, now) && animal.record.love <= now) {
    if (await dispatch({ type: 'feed', id, food, ...at })) sfx.sfxCoin()
  } else await reward(engine, { type: 'collectAnimal', id }, at)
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

  // what the Rotate button would turn: the picked item, else the one being placed or moved
  const spinning = picked
    ? !!pickedItem || (!!pickedFurniture && CABIN_ITEMS[pickedFurniture.id].layer === 'floor')
    : mode?.type === 'place' ||
      mode?.type === 'move' ||
      ((mode?.type === 'placeIndoor' || mode?.type === 'moveIndoor') && CABIN_ITEMS[mode.item].layer === 'floor')

  async function rotate(): Promise<void> {
    if (!spinning) return
    if (picked && pickedItem) {
      const rot = nextRotation(pickedItem.rot)
      await dispatch({ type: 'move', from: picked, x: pickedItem.x, y: pickedItem.y, rot })
    } else if (picked && pickedFurniture) {
      const { id, x, y } = pickedFurniture
      // skip the quarter turns that would not fit here
      let rot: Rotation = pickedFurniture.rot ?? 0
      for (let i = 0; i < 3; i++) {
        rot = nextRotation(rot)
        if (!canFurnish(save, id, x, y, { x, y }, rot)) continue
        await dispatch({ type: 'moveIndoor', item: id, from: { x, y }, x, y, rot })
        break
      }
    } else if (
      mode?.type === 'place' ||
      mode?.type === 'move' ||
      mode?.type === 'placeIndoor' ||
      mode?.type === 'moveIndoor'
    ) {
      onMode({ ...mode, rot: nextRotation(mode.rot) })
    }
  }
  const rotateRef = useRef(rotate)
  rotateRef.current = rotate
  useEffect(() => {
    function onKey(e: KeyboardEvent): void {
      if (e.key.toLowerCase() !== 'r' || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return
      if ((e.target as Element).closest?.('input, textarea, dialog')) return
      void rotateRef.current()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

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
      const { item, from, rot = 0 } = mode
      if (await dispatch({ type: 'moveIndoor', item, from, x, y, rot })) onMode({ type: 'editIndoor' })
      return
    }
    if (mode?.type === 'editIndoor') return setPicked(cabinItemAt(current, x, y) ? { x, y } : null)
    if (mode?.type === 'placeIndoor') {
      // a tap on something in the same layer picks it up instead; a rug still takes a table
      const there = cabinItemAt(current, x, y)
      if (there && CABIN_ITEMS[there.id].layer === CABIN_ITEMS[mode.item].layer) return setPicked({ x, y })
      setPicked(null)
      await dispatch({ type: 'placeIndoor', item: mode.item, x, y, rot: mode.rot })
      return
    }
    if (mode?.type === 'move') {
      if (await dispatch({ type: 'move', from: mode.from, x, y, rot: mode.rot ?? 0 })) onMode({ type: 'edit' })
      return
    }
    if (mode?.type === 'plant') {
      if (await dispatch({ type: 'plant', kind: mode.kind, x, y })) sfx.sfxChop()
      return
    }
    if (itemAt(current, x, y)) return setPicked({ x, y })
    setPicked(null)
    if (mode?.type === 'place') await dispatch({ type: 'place', item: mode.item, x, y, rot: mode.rot })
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
        const { x, y, kind } = event.node
        if (isExhaustible(kind)) void reward(engine, { type: 'breakNode', x, y }, { x, y })
        else void flush()
      } else if (event.type === 'herded') {
        void dispatch({ type: 'herd', moves: event.moves })
      } else if (event.type === 'arrive') {
        if (event.target.startsWith('chore:')) {
          const [x, y] = event.target.slice(6).split(',').map(Number)
          void chore(engine, x, y)
        } else if (event.target.startsWith('animal:')) void tend(engine, event.target.slice(7))
        else if (event.target === 'geode') {
          const geode = getIslaState().shared?.event
          if (geode) void dispatch({ type: 'geodeTap', id: geode.id })
        } else if (event.target === 'chest') void reward(engine, { type: 'collect' })
        else if (event.target.startsWith('restock:')) {
          const [x, y] = event.target.slice(8).split(',').map(Number)
          void dispatch({ type: 'restock', x, y }).then((ok) => ok && sfx.sfxSplash())
        }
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
    const box = (at: Point, id: keyof typeof CABIN_ITEMS, rot?: Rotation) => ({ x: at.x, y: at.y, ...cabinSize(id, rot) })
    switch (mode.type) {
      case 'plant':
        return engine.setPlacement({ valid: (x, y) => canPlant(save, x, y) })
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
        const rot = mode.rot ?? 0
        const old = from && cabinItemAt(save, from.x, from.y)
        return engine.setPlacement({
          ...cabinSize(mode.item, rot),
          highlight: from ? box(from, mode.item, old?.rot) : furniture && box(furniture, furniture.id, furniture.rot),
          valid: (x, y) => canFurnish(save, mode.item, x, y, from, rot),
        })
      }
      case 'editIndoor':
        return engine.setPlacement({
          highlight: furniture && box(furniture, furniture.id, furniture.rot),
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
            : mode?.type === 'plant'
              ? `Tap open grass or sand: ${CROPS[mode.kind].name}`
              : moving
              ? `Tap a new spot: ${ITEMS[moving.id].name}`
              : mode?.type === 'moveIndoor'
                ? `Tap a new spot: ${CABIN_ITEMS[mode.item].name}`
                : 'Tap something to move it'

  // outdoor art only turns once it is placed, so the banner shows what Rotate did
  const facing = !picked && (mode?.type === 'place' || mode?.type === 'move') ? `, facing ${'SWNE'[mode.rot ?? 0]}` : ''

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
          {!mode && !inside && <HoldSlot />}
          {/* the placement banner uses the same corner */}
          {!mode && !inside && <Minimap engine={getEngine} />}
          {mode && (
            <div
              className="frame frame-panel absolute right-1 bottom-1 left-1 flex flex-wrap items-center justify-end gap-1.5 text-xs text-ink"
              data-mode={mode.type}
            >
              <span className="mr-auto px-1">
                {hint}
                {facing}
              </span>
              {spinning && (
                <PixelButton className="flex items-center gap-1" onClick={() => void rotate()} aria-keyshortcuts="r">
                  <img className="pixelated" src={getAtlas().uiIcons.icon_rotate.url} width={16} height={16} alt="" />
                  Rotate
                </PixelButton>
              )}
              {picked && pickedItem && (
                <>
                  <PixelButton onClick={() => onMode({ type: 'move', from: picked, rot: pickedItem.rot })}>
                    Move
                  </PixelButton>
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
                      const { id, x, y, rot } = pickedFurniture
                      onMode({ type: 'moveIndoor', item: id, from: { x, y }, rot })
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
