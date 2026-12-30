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
  type Resource,
  type StationId,
} from '../../game/config/economy.ts'
import { ANIMALS, CAN_CHARGES } from '../../game/config/farming.ts'
import { NODE_BONUS_DROP } from '../../game/config/production.ts'
import { rodDef, type FishingBiome } from '../../game/config/fishing.ts'
import { poolStockOf } from '../../game/state/fishing.ts'
import type { FishingEvent } from '../../game/engine/fishing.ts'
import { farmAction, isBaby } from '../../game/state/farm.ts'
import {
  buildingAt,
  buildingMeta,
  buildingSize,
  canPlaceBuilding,
  type PlaceableBuildingId,
} from '../../game/state/production.ts'
import { productionUid, stationLevelOf } from '../../game/state/stations.ts'
import { getHeld, heldNow, setHeld } from '../../game/state/held.ts'
import { plotName, poiById, tileAt, type NodeKind, type Point } from '../../game/config/mapLayout.ts'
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
  nodeOn,
  type Action,
  type Rotation,
} from '../../game/state/rules.ts'
import { getScene, subscribeScene } from '../../game/state/scene.ts'
import { postActivity } from '../../game/state/storageAdapter.ts'
import { subscribeDishShared } from '../../game/state/together.ts'
import {
  dispatch,
  flush,
  gather,
  getIslaState,
  useIslaStore,
} from '../../game/state/useIslaStore.ts'
import { ChatPanel } from './ChatPanel.tsx'
import { CoopOverlay, EmoteWheel } from './CoopOverlay.tsx'
import { HoldSlot } from './HoldSlot.tsx'
import { Minimap } from './Minimap.tsx'
import { BagModal } from '../modals/BagModal.tsx'
import { CropSignModal } from '../modals/CropSignModal.tsx'
import { FridgeModal } from '../modals/FridgeModal.tsx'
import { CoffeeModal } from '../modals/CoffeeModal.tsx'
import { BlueprintModal, RepairModal } from '../modals/PoiModal.tsx'
import { CookingModal } from '../modals/CookingModal.tsx'
import { ProductionModal } from '../modals/ProductionModal.tsx'
import { SignboardModal } from '../modals/SignboardModal.tsx'
import { StationModal } from '../modals/StationModal.tsx'
import { lookupDish } from '../../game/state/cooking.ts'
import { CostList, PixelButton, useNow, type BuildMode } from './ui.tsx'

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
            if (await dispatch({ type: 'unlockPlot', plot })) {
              const cur = getIslaState()
              const name = cur.shared?.players.find((p) => p.id === cur.shared?.me)?.name ?? 'Islander'
              postActivity(`${name} unlocked plot (${plot})`)
              onUnlocked()
            }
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
  const [building, setBuilding] = useState<{ id: PlaceableBuildingId; uid: string; x: number; y: number } | null>(null)
  const [cookingLevel, setCookingLevel] = useState<number | null>(null)
  const [cropSignKey, setCropSignKey] = useState<string | null>(null)
  const [fridgeOpen, setFridgeOpen] = useState(false)
  const [coffeeOpen, setCoffeeOpen] = useState(false)
  const [bagOpen, setBagOpen] = useState(false)
  const muted = useSyncExternalStore(sfx.subscribeMuted, sfx.isMuted)
  const anyFood = (save.foodBuffs ?? []).some((b) => b.endsAt > Date.now())
  const buffNow = useNow(5000, anyFood)
  const activeFood = (save.foodBuffs ?? []).filter((b) => b.endsAt > buffNow).slice(0, 2)
  const [sapling, setSapling] = useState<{ x: number; y: number; kind: 'palm' | 'bamboo' } | null>(null)
  const [restockSpot, setRestockSpot] = useState<{ x: number; y: number } | null>(null)
  const [picked, setPicked] = useState<Point | null>(null)
  const [useBait, setUseBait] = useState(false)
  const useBaitRef = useRef(useBait)
  useBaitRef.current = useBait
  const [toast, setToast] = useState<string | null>(null)
  const toastTimer = useRef<number>(0)
  const showToast = useCallback((msg: string) => {
    setToast(msg)
    window.clearTimeout(toastTimer.current)
    toastTimer.current = window.setTimeout(() => setToast(null), 2800)
  }, [])
  useEffect(() => {
    const off = subscribeDishShared((dishName, note) => {
      showToast(note ? `Partner shared ${dishName}: "${note}"` : `Partner shared ${dishName}!`)
      sfx.sfxCoin()
    })
    return () => {
      off()
    }
  }, [showToast])
  const [self, setSelf] = useState<SelfTarget | null>(null)
  const [structure, setStructure] = useState<string | null>(null)
  const [blueprint, setBlueprint] = useState<ItemId | null>(null)
  const inside = useSyncExternalStore(subscribeScene, getScene) === 'cabin'
  const pickedItem = picked && !inside ? itemAt(save, picked.x, picked.y) : undefined
  const pickedBuilding = picked && !inside ? buildingAt(save, picked.x, picked.y) : undefined
  const pickedNode =
    picked && !inside && !pickedItem && !pickedBuilding ? nodeOn(save, picked.x, picked.y) : undefined
  const pickedFurniture = picked && inside ? cabinItemAt(save, picked.x, picked.y) : undefined

  // what the Rotate button would turn: the picked item/building, else the one being placed or moved
  const spinning = picked
    ? !!pickedItem || !!pickedBuilding || (!!pickedFurniture && CABIN_ITEMS[pickedFurniture.id].layer === 'floor')
    : mode?.type === 'place' ||
      mode?.type === 'move' ||
      mode?.type === 'placeBuilding' ||
      mode?.type === 'moveBuilding' ||
      ((mode?.type === 'placeIndoor' || mode?.type === 'moveIndoor') && CABIN_ITEMS[mode.item].layer === 'floor')

  async function rotate(): Promise<void> {
    if (!spinning) return
    if (picked && pickedItem) {
      const rot = nextRotation(pickedItem.rot)
      await dispatch({ type: 'move', from: picked, x: pickedItem.x, y: pickedItem.y, rot })
    } else if (picked && pickedBuilding) {
      const rot = nextRotation(pickedBuilding.rot)
      await dispatch({
        type: 'moveBuilding',
        from: { x: pickedBuilding.x, y: pickedBuilding.y },
        x: pickedBuilding.x,
        y: pickedBuilding.y,
        rot,
      })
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
      mode?.type === 'placeBuilding' ||
      mode?.type === 'moveBuilding' ||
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
      const el = e.target as HTMLElement | null
      if (el?.isContentEditable || el?.closest?.('input, textarea, select, dialog')) return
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
    if (mode?.type === 'moveBuilding') {
      if (await dispatch({ type: 'moveBuilding', from: mode.from, x, y, rot: mode.rot ?? 0 })) {
        onMode({ type: 'edit' })
      }
      return
    }
    if (mode?.type === 'placeBuilding') {
      if (buildingAt(current, x, y) || itemAt(current, x, y)) return setPicked({ x, y })
      setPicked(null)
      if (await dispatch({ type: 'placeBuilding', item: mode.item, x, y, rot: mode.rot })) {
        sfx.sfxUnlockFog()
        onMode(null)
      } else {
        sfx.sfxBlocked()
        showToast('Cannot place here (blocked or missing materials)')
      }
      return
    }
    if (mode?.type === 'plant') {
      if (await dispatch({ type: 'plant', kind: mode.kind, x, y })) sfx.sfxChop()
      return
    }
    if (itemAt(current, x, y) || buildingAt(current, x, y)) return setPicked({ x, y })
    if (mode?.type === 'edit' && nodeOn(current, x, y)) return setPicked({ x, y })
    setPicked(null)
    if (mode?.type === 'place') {
      if (!(await dispatch({ type: 'place', item: mode.item, x, y, rot: mode.rot }))) {
        sfx.sfxBlocked()
        showToast('Cannot place here (blocked or missing materials)')
      }
    }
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
        else {
          const bonus = NODE_BONUS_DROP[kind]
          if (bonus) {
            for (const [k, v] of Object.entries(bonus)) {
              if (v) gather(k as Resource, v)
            }
          }
          void flush()
        }
      } else if (event.type === 'sapling') {
        setSapling({ x: event.x, y: event.y, kind: event.kind })
      } else if (event.type === 'herded') {
        void dispatch({ type: 'herd', moves: event.moves })
      } else if (event.type === 'arrive') {
        if (event.target.startsWith('chore:')) {
          const [x, y] = event.target.slice(6).split(',').map(Number)
          void chore(engine, x, y)
        } else if (event.target.startsWith('animal:')) void tend(engine, event.target.slice(7))
        else if (event.target.startsWith('cropSign:')) {
          setCropSignKey(event.target.slice(9))
        }
        else if (event.target.startsWith('building:')) {
          const [bx, by] = event.target.slice(9).split(',').map(Number)
          const found = buildingAt(getIslaState(), bx, by)
          if (found) {
            setBuilding({
              id: found.id,
              uid: found.uid ?? productionUid(found.id, found.x, found.y),
              x: found.x,
              y: found.y,
            })
          }
        } else if (event.target.startsWith('fish:')) {
          const [fx, fy] = event.target.slice(5).split(',').map(Number)
          const current = getIslaState()
          const tier = current.tools.fishing_rod ?? 0
          if (tier < 1) {
            showToast('Craft a Driftwood Rod at the Workbench to fish!')
            return
          }
          const tile = tileAt(fx, fy)
          const pier = poiById('pier_lagoon')
          const isPier =
            !!pier?.spot && pier.spot.x === fx && pier.spot.y === fy && current.repairedPois.includes(pier.id)
          const isPool = !!tile?.node && ['tide_pool', 'coral_reef'].includes(tile.node) && poolStockOf(current, fx, fy) > 0
          const biome: FishingBiome = isPier
            ? 'pier'
            : isPool
              ? 'pool'
              : tile?.terrain === 'water_deep'
                ? 'deep'
                : 'shallow'
          if (biome === 'deep' && !rodDef(tier)?.deepWater) {
            showToast('Upgrade to Iron-Spool Rod for deep ocean!')
            return
          }
          const baitOn = useBaitRef.current && current.inventory.bait > 0
          engine.startFishing(fx, fy, biome, baitOn)
        }
        else if (event.target === 'geode') {
          const geode = getIslaState().shared?.event
          if (geode) void dispatch({ type: 'geodeTap', id: geode.id })
        } else if (event.target === 'chest') void reward(engine, { type: 'collect' })
        else if (event.target.startsWith('restock:')) {
          const [x, y] = event.target.slice(8).split(',').map(Number)
          const inv = getIslaState().inventory
          if (inv.lagoonFry > 0 || inv.goldenFry > 0) {
            setRestockSpot({ x, y })
          } else {
            void dispatch({ type: 'restock', x, y, fry: 'fishFry' }).then((ok) => ok && sfx.sfxSplash())
          }
        }
        else if (event.target === 'sign') setSignOpen(true)
        else if (event.target === 'stove') setCookingLevel(1)
        else if (event.target === 'fridge') setFridgeOpen(true)
        else if (event.target === 'coffee') setCoffeeOpen(true)
        else if (event.target.startsWith('tableDish:')) {
          const tableKey = event.target.slice(10)
          void dispatch({ type: 'eatTableDish', tableKey }).then((ok) => {
            if (ok) {
              sfx.sfxCrit()
              showToast('Enjoyed dish from the table!')
            }
          })
        }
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
      onTinkerArrive() {
        const cur = getIslaState()
        if ((cur.extraHelpers?.tinker_raccoon ?? 0) > 0 && cur.helperPerks?.tinkerAuto !== false) {
          void dispatch({ type: 'runTinkerCycle' })
        }
      },
      onTimberArrive(at) {
        const cur = getIslaState()
        if (!cur.helpers.timber.level || cur.helperPerks?.timberReplant === false) return
        const kind: 'palm' | 'bamboo' | null =
          cur.inventory.sapling > 0 ? 'palm' : cur.inventory.bambooShoot > 0 ? 'bamboo' : null
        if (!kind) return
        const treeKey = cur.depleted.find((k) => {
          const [tx, ty] = k.split(',').map(Number)
          const n = tileAt(tx, ty)?.node
          return (
            Math.max(Math.abs(tx - at.x), Math.abs(ty - at.y)) <= 2 &&
            (n === 'palm' || n === 'pine' || n === 'bamboo') &&
            canPlant(cur, tx, ty)
          )
        })
        if (!treeKey) return
        const [rx, ry] = treeKey.split(',').map(Number)
        void dispatch({ type: 'plant', kind, x: rx, y: ry }).then((ok) => {
          if (ok) engineRef.current?.sparkle({ x: rx, y: ry })
        })
      },
      onFrogArrive() {
        const cur = getIslaState()
        if ((cur.extraHelpers?.sprout_frog ?? 0) > 0) {
          void dispatch({ type: 'runSproutFrogCycle' })
        }
      },
      onButcherArrive() {
        const cur = getIslaState()
        if ((cur.extraHelpers?.butcher_bear ?? 0) > 0 && cur.helperPerks?.butcherCull !== false) {
          void dispatch({ type: 'runButcherCycle' }).then((ok) => {
            if (ok) sfx.sfxChop()
          })
        }
      },
      onFishing(ev: FishingEvent) {
        if (ev.type === 'bite') {
          showToast('Bite! Tap to reel!')
        } else if (ev.type === 'miss') {
          showToast(ev.reason === 'timeout' ? 'The fish slipped away...' : 'Missed the hook!')
        } else if (ev.type === 'catch') {
          void (async () => {
            const before = getIslaState().inventory
            const ok = await dispatch({
              type: 'fishingCatch',
              x: ev.target.x,
              y: ev.target.y,
              biome: ev.biome,
              fish: ev.fish.key,
              perfect: ev.perfect,
              useBait: ev.useBait,
              nearPartner: ev.nearPartner,
              treasure: ev.treasure,
            })
            if (!ok) return
            const after = getIslaState().inventory
            const gained: Cost = Object.fromEntries(
              RESOURCES.map(({ key }) => [key, after[key] - before[key]]).filter(([, n]) => Number(n) > 0),
            )
            if (Object.keys(gained).length) engine.loot(gained, ev.target)
            const msg = ev.perfect
              ? ev.treasure
                ? `Perfect Catch: ${ev.fish.name} + Sunken Treasure!`
                : `Perfect Catch: 2x ${ev.fish.name}!`
              : `Caught ${ev.fish.name}!`
            showToast(msg)
          })()
        }
      },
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
      case 'placeBuilding':
      case 'moveBuilding': {
        const from = mode.type === 'moveBuilding' ? mode.from : undefined
        const { w, h } = buildingSize(mode.item, mode.rot)
        return engine.setPlacement({
          w,
          h,
          highlight: from ? { x: from.x, y: from.y, w, h } : null,
          valid: (x, y) => canPlaceBuilding(save, mode.item, x, y, from),
        })
      }
      case 'editIndoor':
        return engine.setPlacement({
          highlight: furniture && box(furniture, furniture.id, furniture.rot),
          valid: (x, y) => !!cabinItemAt(save, x, y),
        })
      default: {
        const bldg = picked && !inside ? buildingAt(save, picked.x, picked.y) : undefined
        const highlight =
          mode.type === 'move'
            ? mode.from
            : bldg
              ? { x: bldg.x, y: bldg.y, ...buildingSize(bldg.id, bldg.rot) }
              : picked
        return engine.setPlacement({
          highlight,
          valid: (x, y) =>
            mode.type === 'edit'
              ? !!itemAt(save, x, y) || !!buildingAt(save, x, y)
              : canPlace(save, x, y, mode.type === 'move' ? mode.from : undefined),
        })
      }
    }
  }, [mode, save, picked, inside])

  const moving = mode?.type === 'move' ? itemAt(save, mode.from.x, mode.from.y) : undefined
  const hint = pickedItem
    ? ITEMS[pickedItem.id].name
    : pickedBuilding
      ? buildingMeta(pickedBuilding.id).name
      : pickedFurniture
        ? CABIN_ITEMS[pickedFurniture.id].name
        : mode?.type === 'place'
          ? `Tap a marked tile: ${ITEMS[mode.item].name}`
          : mode?.type === 'placeBuilding'
            ? `Tap a marked spot: ${buildingMeta(mode.item).name}`
            : mode?.type === 'moveBuilding'
              ? `Tap a new spot: ${buildingMeta(mode.item).name}`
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
          {/* Unified top overlay flex row so status badges and action buttons never overlap */}
          <div className="pointer-events-none absolute top-1.5 right-1.5 left-1.5 z-20 flex items-start justify-between gap-2">
            <div className="flex min-w-0 flex-col items-start gap-1">
              <CoopOverlay self={null} onClose={closeWheel} />
              {activeFood.length > 0 && (
                <div className="flex flex-wrap gap-1">
                  {activeFood.map((b) => {
                    const def = lookupDish(b.dishId)
                    if (!def) return null
                    const mins = Math.max(1, Math.ceil((b.endsAt - buffNow) / 60_000))
                    return (
                      <span
                        key={b.dishId}
                        className="frame frame-active inline-flex shrink-0 items-center gap-0.5 px-1 py-0 text-[10px] text-ink"
                        title={`${def.name}: ${def.buffLabel}`}
                      >
                        <img
                          className="pixelated"
                          src={getAtlas().uiIcons[def.icon as keyof ReturnType<typeof getAtlas>['uiIcons']].url}
                          width={14}
                          height={14}
                          alt=""
                        />
                        <span>
                          {b.star ? '*' : ''}
                          {mins}m
                        </span>
                      </span>
                    )
                  })}
                </div>
              )}
            </div>
            <div className="pointer-events-auto flex shrink-0 items-center gap-1">
              {!mode && !inside && (save.tools.fishing_rod ?? 0) > 0 && (
                <button
                  type="button"
                  className={`frame ${useBait && save.inventory.bait > 0 ? 'frame-active' : 'frame-button'} flex size-9 shrink-0 cursor-pointer items-center justify-center gap-0.5 p-0 text-[10px] text-ink desk:size-11`}
                  aria-pressed={useBait && save.inventory.bait > 0}
                  onClick={() => setUseBait((b) => !b)}
                  title="Toggle Fishing Bait (-35% wait, higher rare odds)"
                >
                  <img className="pixelated" src={getAtlas().uiIcons.icon_bait.url} width={16} height={16} alt="" />
                  <span>{save.inventory.bait}</span>
                </button>
              )}
              <button
                type="button"
                className="frame frame-button grid size-9 shrink-0 cursor-pointer place-items-center p-0 desk:size-11"
                aria-label="Open Resource Bag"
                onClick={() => setBagOpen(true)}
                data-bag-toggle
              >
                <img className="pixelated" src={getAtlas().uiIcons.icon_bag.url} width={20} height={20} alt="" />
              </button>
              <button
                type="button"
                data-audio-toggle
                className="frame frame-button grid size-9 shrink-0 cursor-pointer place-items-center p-0 desk:size-11"
                onClick={sfx.toggleMuted}
                aria-label={muted ? 'Turn sound on' : 'Turn sound off'}
              >
                <img
                  className="pixelated"
                  src={(muted ? getAtlas().uiIcons.icon_sound_off : getAtlas().uiIcons.icon_sound_on).url}
                  width={20}
                  height={20}
                  alt=""
                />
              </button>
              <button
                type="button"
                className="frame frame-button grid size-9 shrink-0 cursor-pointer place-items-center p-0 desk:size-11"
                aria-label="Center on your islander"
                onClick={() => engineRef.current?.recenter()}
              >
                <img className="pixelated" src={getAtlas().uiIcons.icon_recenter.url} width={20} height={20} alt="" />
              </button>
            </div>
          </div>
          <EmoteWheel self={self} onClose={closeWheel} />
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
          {toast && (
            <div
              className="frame frame-panel pointer-events-none absolute top-14 left-1/2 z-20 max-w-[calc(100%-1rem)] -translate-x-1/2 px-2 py-1 text-center text-xs text-ink"
              role="status"
            >
              {toast}
            </div>
          )}
          {!mode && !inside && <HoldSlot />}
          {/* bottom-right column: Chat stacked cleanly above Minimap (or Exit to Island indoors) */}
          {!mode && (
            <div className="pointer-events-none absolute right-1.5 bottom-1.5 z-10 flex flex-col items-end gap-2">
              <ChatPanel />
              {inside ? (
                <PixelButton className="pointer-events-auto" onClick={() => engineRef.current?.leaveCabin()}>
                  Exit to Island
                </PixelButton>
              ) : (
                <Minimap engine={getEngine} />
              )}
            </div>
          )}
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
              {picked && pickedBuilding && (
                <>
                  <PixelButton
                    onClick={() =>
                      onMode({
                        type: 'moveBuilding',
                        item: pickedBuilding.id,
                        from: { x: pickedBuilding.x, y: pickedBuilding.y },
                        rot: pickedBuilding.rot,
                      })
                    }
                  >
                    Move
                  </PixelButton>
                  <PixelButton
                    onClick={async () => {
                      if (
                        await dispatch({
                          type: 'pickUpBuilding',
                          x: pickedBuilding.x,
                          y: pickedBuilding.y,
                        })
                      ) {
                        setPicked(null)
                      }
                    }}
                  >
                    Pick up
                  </PixelButton>
                </>
              )}
              {picked && pickedNode && pickedNode !== 'tide_pool' && pickedNode !== 'coral_reef' && pickedNode !== 'shore' && (
                <PixelButton
                  onClick={async () => {
                    if (await dispatch({ type: 'removeNode', x: picked.x, y: picked.y })) {
                      sfx.sfxMine()
                      engineRef.current?.sparkle(picked)
                      setPicked(null)
                    }
                  }}
                >
                  Clear node
                </PixelButton>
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
      {restockSpot && (
        <div
          className="frame frame-panel absolute bottom-16 left-1/2 z-20 flex -translate-x-1/2 flex-wrap items-center justify-center gap-1.5 px-2 py-1.5 text-xs text-ink"
          role="dialog"
          aria-label="Restock fishing spot"
        >
          <span className="font-bold">Restock:</span>
          {(['fishFry', 'lagoonFry', 'goldenFry'] as const).map((fry) => {
            const count = save.inventory[fry]
            const meta = RESOURCES.find((r) => r.key === fry)!
            const label = fry === 'fishFry' ? 'Fish Fry' : fry === 'lagoonFry' ? 'Lagoon Fry' : 'Golden Fry'
            return (
              <PixelButton
                key={fry}
                disabled={count < 1}
                className="flex items-center gap-1"
                onClick={async () => {
                  if (await dispatch({ type: 'restock', x: restockSpot.x, y: restockSpot.y, fry })) {
                    sfx.sfxSplash()
                    engineRef.current?.sparkle(restockSpot)
                  }
                  setRestockSpot(null)
                }}
              >
                <img className="pixelated" src={getAtlas().uiIcons[meta.icon].url} width={16} height={16} alt="" />
                {label} ({count})
              </PixelButton>
            )
          })}
          <PixelButton onClick={() => setRestockSpot(null)}>Cancel</PixelButton>
        </div>
      )}
      {sapling && (
        <div
          className="frame frame-panel absolute bottom-16 left-1/2 z-20 flex -translate-x-1/2 items-center gap-2 px-2 py-1 text-xs text-ink"
          role="dialog"
          aria-label="Remove sapling"
        >
          <span>{sapling.kind === 'palm' ? 'Palm Sapling' : 'Bamboo Shoot'}</span>
          <PixelButton
            active
            onClick={async () => {
              if (await dispatch({ type: 'uproot', x: sapling.x, y: sapling.y })) {
                sfx.sfxChop()
                engineRef.current?.sparkle({ x: sapling.x, y: sapling.y })
              }
              setSapling(null)
            }}
          >
            Uproot (+1)
          </PixelButton>
          <PixelButton onClick={() => setSapling(null)}>Cancel</PixelButton>
        </div>
      )}
      {building && (
        <ProductionModal
          id={building.id}
          uid={building.uid}
          x={building.x}
          y={building.y}
          onOpenCooking={
            building.id === 'bakery'
              ? () => {
                  const lvl = stationLevelOf(getIslaState(), building.uid)
                  setBuilding(null)
                  setCookingLevel(lvl)
                }
              : undefined
          }
          onClose={() => setBuilding(null)}
        />
      )}
      {bagOpen && <BagModal onClose={() => setBagOpen(false)} />}
      {cropSignKey && <CropSignModal signKey={cropSignKey} onClose={() => setCropSignKey(null)} />}
      {fridgeOpen && <FridgeModal onClose={() => setFridgeOpen(false)} />}
      {coffeeOpen && <CoffeeModal onClose={() => setCoffeeOpen(false)} />}
      {cookingLevel !== null && (
        <CookingModal stationLevel={cookingLevel} onClose={() => setCookingLevel(null)} />
      )}
    </main>
  )
}
