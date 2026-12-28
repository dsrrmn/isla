/** requestAnimationFrame loop: owns the World, draws it and turns its events into effects. */
import type { Atlas } from '../../assets/atlas.ts'
import type { BakedSprite } from '../../assets/spriteBaker.ts'
import { PALETTE } from '../../assets/palette.ts'
import type { AvatarBody, AvatarTint, hats } from '../../assets/sprites/avatars.ts'
import { isRadioOn, sfxBite, sfxBlocked, sfxCast, sfxCoopSpawn, sfxCrit, stopRadio, toggleRadio } from '../../audio/sfx.ts'
import { ROOM_H, ROOM_W } from '../config/cabinLayout.ts'
import {
  CABIN_ITEMS,
  CLEARED_NODES,
  FISH_NODES,
  GEODE_REWARD,
  HELPER_IDS,
  ITEMS,
  RECIPE_IDS,
  RECIPES,
  NODE_TOOL,
  RESOURCES,
  type Cost,
  type Resource,
  type ItemId,
} from '../config/economy.ts'
import { ANIMALS } from '../config/farming.ts'
import {
  PRODUCTION_RECIPES,
  type ProductionRecipeId,
} from '../config/production.ts'
import { EXTRA_HELPER_IDS } from '../config/extraHelpers.ts'
import { DISH_BY_ID } from '../config/cooking.ts'
import { EXTRA_STATIONS, stationLevelDef } from '../config/stations.ts'
import { cropStage, fenceLinks, hasGrass, isBaby, nearWater, produce, type Farmland, type Held } from '../state/farm.ts'
import { getHeld, heldNow } from '../state/held.ts'
import { buildingMeta, shelterNearbyAnimals, type ProductionBuilding } from '../state/production.ts'
import { productionUid, starterUid, stationLevelOf, stationQueueOf } from '../state/stations.ts'
import type { AnimalActor } from './animalAI.ts'
import {
  GRID,
  type Terrain,
  LIGHTHOUSE_SITE,
  PLOT,
  PLOT_IDS,
  poiById,
  POIS,
  poiTiles,
  tileAt,
  tiles,
  type NodeKind,
  type Poi,
  type Point,
} from '../config/mapLayout.ts'
import {
  cabinSize,
  canUnlockPlot,
  chestLoot,
  doorstep,
  placedItems,
  type Placed,
  type Rotation,
  type SaveData,
} from '../state/rules.ts'
import { getScene, setScene, type Scene } from '../state/scene.ts'
import { live, sendPing, sendPose } from '../state/together.ts'
import { bakeFogEdges } from '../../assets/spriteBaker.ts'
import { createLighting, currentPhase, type Light } from './lighting.ts'
import { drawRoom, SHELL } from './drawCabin.ts'
import { createHelper, stepHelper, type AnyHelperId, type HelperActor } from './helperAI.ts'
import { FISHING_TIMING, type FishingBiome } from '../config/fishing.ts'
import { FishingController, reelZones, type FishingEvent } from './fishing.ts'
import {
  RING,
  TILE,
  WALK_SPEED,
  World,
  fogField,
  isMature,
  ringAligned,
  ringRadius,
  type NodeState,
  type WorldEvent,
} from './world.ts'

export interface AvatarLook {
  body: AvatarBody
  tint: AvatarTint
  hat: 'none' | keyof typeof hats
}

export type TapTarget =
  /** rect is the fogged plot and stage the canvas, both in CSS px */
  | { type: 'plot'; plot: string; rect: DOMRect; stage: { width: number; height: number } }
  /** only sent while placing */
  | { type: 'tile'; x: number; y: number }
  /** the player tapped their own islander; x and y are CSS px above its head */
  | { type: 'self'; x: number; y: number; stage: { width: number; height: number } }
  | null

export interface Placement {
  /** whether an item of this size can have its top-left tile here */
  valid: (x: number, y: number) => boolean
  w?: number
  h?: number
  /** the item being moved or picked up */
  highlight?: (Point & { w?: number; h?: number }) | null
}

export interface EngineOptions {
  atlas: Atlas
  getState: () => SaveData
  onEvent: (event: WorldEvent) => void
  onFishing?: (event: FishingEvent) => void
  /** fired when Tinker Raccoon arrives beside a station to auto-collect / auto-queue */
  onTinkerArrive?: () => void
  /** a finished tap that the UI may care about; null dismisses popovers */
  onTap: (target: TapTarget) => void
}

const AMBIENT_FPS = 5
const ACTION_FPS = 10
const MAP = GRID * TILE
/** CSS px per logical px; 3 is the default. */
const MIN_ZOOM = 2
const MAX_ZOOM = 4
const WHEEL_STEP = 50
const PLOT_PX = PLOT * TILE
const FLASH_TIME = 2 / 12 // two frames at 12fps
const SHAKE_TIME = 0.25
const SWING_POSE = 0.22
/** mist opacity by distance from open land: 1 tile, 2 tiles, deeper */
const FOG_ALPHA = [0, 0.58, 0.78, 0.92]
const WISP_ALPHA = 0.22
// where the puffs sit on each repeating sheet: unevenly, so no grid shows, and clear of the edges
const MIST_PUFFS = [[2, 0], [58, 14], [94, 34], [20, 44], [66, 62], [0, 80], [92, 92], [36, 96]] as const
const WISP_PUFFS = [[4, 8], [52, 50]] as const
const DRAG_THRESHOLD = 8 // CSS px before a press becomes a camera pan
const FADE_TIME = 0.25 // each way through a doorway
const FADE_CELL = 8 // logical px
// ordered-dither thresholds, so the fade dissolves in pixels instead of dimming
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]
const LONG_PRESS_MS = 500
const EMOTE_MS = 2500
const PING_MS = 4000
const HEART = ['.#.#.', '#####', '#####', '.###.', '..#..']
const HELPER_ART: Record<
  AnyHelperId,
  | ['timber_spirit_0', 'timber_spirit_1']
  | ['crab_miner_0', 'crab_miner_1']
  | ['capybara_0', 'capybara_1']
  | ['fisher_cat_0', 'fisher_cat_1']
  | ['tinker_raccoon_0', 'tinker_raccoon_1']
> = {
  timber: ['timber_spirit_0', 'timber_spirit_1'],
  crab: ['crab_miner_0', 'crab_miner_1'],
  capybara: ['capybara_0', 'capybara_1'],
  fisher_cat: ['fisher_cat_0', 'fisher_cat_1'],
  tinker_raccoon: ['tinker_raccoon_0', 'tinker_raccoon_1'],
}

const PARTICLES: Record<NodeKind, string[]> = {
  shore: [PALETTE.T, PALETTE.U, PALETTE.W],
  berry_bush: [PALETTE.G, PALETTE.C, PALETTE.P],
  pine: [PALETTE.B, PALETTE.F, PALETTE.G],
  clay_bank: [PALETTE.D, PALETTE.B, PALETTE.S],
  iron_cave: [PALETTE.R, PALETTE.C, PALETTE.V],
  coral_reef: [PALETTE.C, PALETTE.P, PALETTE.T],
  obsidian_vein: [PALETTE.V, PALETTE.A, PALETTE.P],
  crystal: [PALETTE.T, PALETTE.W, PALETTE.U],
  starlight_crater: [PALETTE.Y, PALETTE.W, PALETTE.A],
  palm: [PALETTE.B, PALETTE.D, PALETTE.S],
  bamboo: [PALETTE.G, PALETTE.L, PALETTE.F],
  rock: [PALETTE.R, PALETTE.A, PALETTE.M],
  tide_pool: [PALETTE.T, PALETTE.U, PALETTE.W],
}
const GOLD = [PALETTE.Y, PALETTE.W, PALETTE.Y]
const POPUP_COLOR: Record<NodeKind, string> = {
  shore: PALETTE.T,
  berry_bush: PALETTE.L,
  pine: PALETTE.S,
  clay_bank: PALETTE.M,
  iron_cave: PALETTE.M,
  coral_reef: PALETTE.T,
  obsidian_vein: PALETTE.M,
  crystal: PALETTE.M,
  starlight_crater: PALETTE.M,
  palm: PALETTE.S,
  bamboo: PALETTE.L,
  rock: PALETTE.M,
  tide_pool: PALETTE.T,
}
// 3x5 glyphs for loot popups and the harvest countdown
const GLYPHS: Record<string, string> = {
  '+': '000010111010000',
  '.': '000000000000010',
  s: '000011110011110',
  '0': '111101101101111',
  '1': '010110010010111',
  '2': '111001111100111',
  '3': '111001111001111',
  '4': '101101111001001',
  '5': '111100111001111',
  '6': '111100111101111',
  '7': '111001001001001',
  '8': '111101111101111',
  '9': '111101111001111',
  L: '100100100100111',
}

const plotOrigin = (plot: string): Point => {
  const [x, y] = plot.split(',').map(Number)
  return { x: x * PLOT_PX, y: y * PLOT_PX }
}

interface Particle {
  x: number
  y: number
  vx: number
  vy: number
  life: number
  color: string
  /** clouds drift up instead of falling */
  gravity: number
  size?: number
  heart?: boolean
}
interface Popup {
  x: number
  y: number
  age: number
  text: string
  color: string
  icon?: HTMLCanvasElement
}

export function createEngine(canvas: HTMLCanvasElement, options: EngineOptions) {
  const { atlas, getState, onEvent, onFishing, onTinkerArrive, onTap } = options
  const context = canvas.getContext('2d')
  if (!context) throw new Error('2D canvas is not available')
  const ctx: CanvasRenderingContext2D = context

  const world = new World()
  world.useRodFishing = true
  const fishing = new FishingController()
  const lighting = createLighting(ctx)
  let save = getState()
  /** standing wild grass and always-wet fields, worked out when the save changes */
  let tufts: Point[] = []
  let watered = new Set<Farmland>()
  /** tiles a fence rail can reach to */
  let fences = new Set<string>()
  let helpers: HelperActor[] = []
  let buyable = new Set<string>()
  let placement: Placement | null = null
  let selected: string | null = null
  let hovered: string | null = null
  let hoverEntity: { x: number; y: number; w: number; h: number; label: string } | null = null
  let time = 0
  /** swing count and target sent to the partner */
  let swings = 0
  let target: Point | null = null
  /** the partner's islander, eased towards the last pose received */
  let partner: (Point & { facing: 1 | -1; walkTime: number; swingAge: number; swings: number }) | null = null
  let heartsIn = 0
  let shake = 0
  /** a doorway transition in progress; the scene swaps when it is darkest */
  let fade: { t: number; to: Scene; swapped: boolean } | null = null
  const inside = () => getScene() === 'cabin'
  /** the room is drawn one tile right of the view origin, to leave space for its left wall */
  const shift = () => (inside() ? TILE : 0)
  let eventSeen = ''
  let eventClaimed = ''
  /** plots waiting their turn to puff, so a watchtower's reveal cascades */
  let puffs: { plot: string; at: number }[] = []
  let blockedMark: { x: number; y: number; at: number } | null = null
  let particles: Particle[] = []
  let popups: Popup[] = []
  let ambient = 0
  let action = 0
  let scale = 0
  let zoom = 3
  /** the tiles on screen plus one tile of margin, refreshed every frame */
  let seen = { x0: 0, y0: 0, x1: 0, y1: 0 }
  const inView = (x: number, y: number) =>
    x >= seen.x0 && x < seen.x1 && y >= seen.y0 && y < seen.y1
  /** free tiles for the item being placed; null until worked out */
  let placeable: Point[] | null = null
  /** filled in sync(); see fogField */
  let mistedPlots: string[] | null = null
  const fogDepth = new Uint8Array(GRID * GRID)
  const fogEdges = new Uint8Array(GRID * GRID)
  const edgeMasks = bakeFogEdges()
  const mist = ctx.createPattern(puffSheet(128, 112, MIST_PUFFS, PALETTE.M), 'repeat')!
  const wisps = ctx.createPattern(puffSheet(96, 80, WISP_PUFFS), 'repeat')!
  // moved, never replaced, so the fog pass allocates nothing
  const drift = new DOMMatrix()
  let offX = 0
  let offY = 0
  let frameId = 0
  let last = 0

  // ---- camera --------------------------------------------------------------

  /** Keeps the camera inside the map when it is larger than the view, else centres it. */
  const clampAxis = (offset: number, view: number, extent: number): number => {
    const size = extent * scale
    if (size <= view) return Math.floor((view - size) / 2)
    return Math.round(Math.min(0, Math.max(view - size, offset)))
  }

  /** Points the camera at a logical position. */
  function lookAt(x: number, y: number): void {
    pan(canvas.width / 2 - x * scale, canvas.height / 2 - y * scale)
    // exposed for tests and hit-testing tools
    Object.assign(canvas.dataset, { scale, offX, offY, zoom })
    selected = null
    onTap(null)
  }

  /** Moves the camera, staying inside the map or the room. */
  function pan(x: number, y: number): void {
    offX = clampAxis(x, canvas.width, inside() ? SHELL.width : MAP)
    offY = clampAxis(y, canvas.height, inside() ? SHELL.height : MAP)
  }

  const recenter = () =>
    lookAt((world.avatar.x + 0.5) * TILE + shift(), (world.avatar.y + 0.5) * TILE)

  /** Integer device pixels per logical pixel, but never so large that 5 tiles do not fit. */
  function scaleFor(level: number, dpr: number): number {
    if (inside()) {
      // fit the floor and the north wall; the side walls may be trimmed on a narrow phone
      const fit = Math.floor(Math.min(canvas.width / (ROOM_W * TILE), canvas.height / SHELL.height))
      return Math.max(1, fit + level - 3)
    }
    const short = Math.min(canvas.width, canvas.height)
    return Math.max(1, Math.min(Math.round(level * dpr), Math.floor(short / (5 * TILE))))
  }

  /** Changes zoom, keeping the spot under (cssX, cssY) where it is. */
  function setZoom(level: number, cssX: number, cssY: number): void {
    const next = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, level))
    if (next === zoom) return
    zoom = next
    const rect = canvas.getBoundingClientRect()
    const x = ((cssX - rect.left) * canvas.width) / rect.width
    const y = ((cssY - rect.top) * canvas.height) / rect.height
    const at = { x: (x - offX) / scale, y: (y - offY) / scale }
    scale = scaleFor(zoom, Number(canvas.dataset.dpr) || 1)
    pan(x - at.x * scale, y - at.y * scale)
    selected = null
    hovered = null
    if (!placement) onTap(null)
    Object.assign(canvas.dataset, { scale, offX, offY, zoom })
  }

  function resize(): void {
    const box = canvas.parentElement!
    const dpr = window.devicePixelRatio || 1
    // keep looking at the same spot across rotations and keyboard pop-ups
    const centre = scale
      ? { x: (canvas.width / 2 - offX) / scale, y: (canvas.height / 2 - offY) / scale }
      : null
    canvas.width = Math.max(1, Math.round(box.clientWidth * dpr))
    canvas.height = Math.max(1, Math.round(box.clientHeight * dpr))
    canvas.style.width = `${canvas.width / dpr}px`
    canvas.style.height = `${canvas.height / dpr}px`

    scale = scaleFor(zoom, dpr)
    canvas.dataset.dpr = String(dpr)
    if (centre) lookAt(centre.x, centre.y)
    else recenter()
    draw()
  }

  // ---- input ---------------------------------------------------------------

  const toLogical = (e: PointerEvent) => {
    const rect = canvas.getBoundingClientRect()
    return {
      x: (((e.clientX - rect.left) * canvas.width) / rect.width - offX) / scale - shift(),
      y: (((e.clientY - rect.top) * canvas.height) / rect.height - offY) / scale,
    }
  }

  const tileUnder = (p: Point) => tileAt(Math.floor(p.x / TILE), Math.floor(p.y / TILE))

  /** The plot and stage in CSS px, for anchoring the popover. */
  function plotTarget(plot: string): TapTarget {
    const { width, height } = canvas.getBoundingClientRect()
    const k = width / canvas.width
    const at = plotOrigin(plot)
    const span = PLOT_PX * scale * k
    const rect = new DOMRect((offX + at.x * scale) * k, (offY + at.y * scale) * k, span, span)
    return { type: 'plot', plot, rect, stage: { width, height } }
  }

  // One finger at a time: it is a tap until it moves, then it pans the camera
  let press: { id: number; x: number; y: number; lastX: number; lastY: number; drag: boolean } | null =
    null
  let holdTimer = 0
  const fingers = new Map<number, { x: number; y: number }>()
  /** set while two fingers are down */
  let pinch: { gap: number; zoom: number } | null = null
  let wheeled = 0

  const gap = () => {
    const [a, b] = [...fingers.values()]
    return Math.hypot(a.x - b.x, a.y - b.y)
  }

  function onWheel(e: WheelEvent): void {
    e.preventDefault()
    // a trackpad pinch arrives as ctrl + small deltas
    wheeled += e.ctrlKey ? e.deltaY * 5 : e.deltaY
    if (Math.abs(wheeled) < WHEEL_STEP) return
    setZoom(zoom - Math.sign(wheeled), e.clientX, e.clientY)
    wheeled = 0
  }

  function onDown(e: PointerEvent): void {
    if (e.button !== 0 || fade) return
    e.preventDefault()
    fingers.set(e.pointerId, { x: e.clientX, y: e.clientY })
    if (fingers.size === 2) {
      // a second finger turns the gesture into a pinch: no tap, ping or pan
      press = null
      clearTimeout(holdTimer)
      pinch = { gap: gap() || 1, zoom }
      canvas.setPointerCapture(e.pointerId)
      return
    }
    if (press || fingers.size > 2) return
    canvas.setPointerCapture(e.pointerId)
    const p = toLogical(e)
    // Active fishing bite / reel bar reacts immediately on touch down for crisp thumb timing
    if (!placement && fishing.state && (fishing.state.phase === 'bite' || fishing.state.phase === 'reeling')) {
      onTap(null)
      const ev = fishing.tap()
      if (ev) handleFishingEvent(ev)
      return
    }
    // the critical ring is about timing, so it reacts on touch down
    if (!placement && world.onRing(p.x, p.y)) {
      onTap(null)
      world.press(p.x, p.y)
      return
    }
    const { clientX: x, clientY: y } = e
    press = { id: e.pointerId, x, y, lastX: x, lastY: y, drag: false }
    const tile = !placement && !inside() && tileUnder(p)
    if (!tile) return
    holdTimer = window.setTimeout(() => {
      if (!press || press.drag) return
      press = null // a held finger is a ping, not a tap
      sendPing(tile.x, tile.y)
    }, LONG_PRESS_MS)
  }

  function onMove(e: PointerEvent): void {
    if (fingers.has(e.pointerId)) fingers.set(e.pointerId, { x: e.clientX, y: e.clientY })
    if (pinch && fingers.size === 2) {
      const [a, b] = [...fingers.values()]
      const level = Math.round((pinch.zoom * gap()) / pinch.gap)
      setZoom(level, (a.x + b.x) / 2, (a.y + b.y) / 2)
      return
    }
    if (press?.id !== e.pointerId) {
      if (e.pointerType === 'mouse' && e.buttons === 0) {
        const lp = toLogical(e)
        const tx = Math.floor(lp.x / TILE)
        const ty = Math.floor(lp.y / TILE)
        const plot = tileUnder(lp)?.plot
        hovered = !placement && !inside() && plot && buyable.has(plot) ? plot : null
        hoverEntity = !placement && !inside() && !hovered ? findHoverEntity(tx, ty) : null
      }
      return
    }
    if (!press.drag) {
      press.drag = Math.hypot(e.clientX - press.x, e.clientY - press.y) > DRAG_THRESHOLD
      if (!press.drag) return
      clearTimeout(holdTimer)
      selected = null
      if (!placement) onTap(null)
    }
    const dpr = canvas.width / canvas.getBoundingClientRect().width
    pan(offX + (e.clientX - press.lastX) * dpr, offY + (e.clientY - press.lastY) * dpr)
    press.lastX = e.clientX
    press.lastY = e.clientY
    Object.assign(canvas.dataset, { offX, offY })
  }

  const onSelf = (p: Point) => {
    const me = world.avatar
    return p.x >= me.x * TILE && p.x < (me.x + 1) * TILE && p.y >= me.y * TILE - 3 && p.y < (me.y + 1) * TILE
  }

  function selfTarget(): TapTarget {
    const { width, height } = canvas.getBoundingClientRect()
    const k = width / canvas.width
    return {
      type: 'self',
      x: (offX + ((world.avatar.x + 0.5) * TILE + shift()) * scale) * k,
      y: (offY + world.avatar.y * TILE * scale) * k,
      stage: { width, height },
    }
  }

  function tap(e: PointerEvent): void {
    const p = toLogical(e)
    if (inside()) {
      if (placement) return onTap({ type: 'tile', x: Math.floor(p.x / TILE), y: Math.floor(p.y / TILE) })
      if (onSelf(p)) return onTap(selfTarget())
      onTap(null)
      return world.press(p.x, p.y)
    }
    const tile = tileUnder(p)
    if (placement) {
      if (tile) onTap({ type: 'tile', x: tile.x, y: tile.y })
      return
    }
    selected = null
    if (tile && !world.isOpen(tile.x, tile.y)) {
      world.cancel()
      if (!buyable.has(tile.plot)) return onTap(null)
      selected = tile.plot
      onTap(plotTarget(tile.plot))
      return
    }
    const busyTile =
      tile &&
      (world.visitAt(tile.x, tile.y) || (world.nodeAt(tile.x, tile.y)?.hp ?? 0) > 0 || world.busyAt(tile.x, tile.y))
    if (onSelf(p) && !busyTile) return onTap(selfTarget())
    onTap(null)
    if (fishing.active) fishing.cancel()
    world.press(p.x, p.y)
  }

  function onUp(e: PointerEvent): void {
    fingers.delete(e.pointerId)
    if (fingers.size < 2) pinch = null
    if (press?.id !== e.pointerId) return
    const { drag } = press
    press = null
    clearTimeout(holdTimer)
    if (!drag && e.type === 'pointerup') tap(e)
  }
  const noMenu = (e: Event) => e.preventDefault()
  const onLeave = () => {
    hovered = null
    hoverEntity = null
  }
  const onBlur = () => {
    press = null
    pinch = null
    fingers.clear()
    clearTimeout(holdTimer)
  }

  // ---- effects -------------------------------------------------------------

  const centre = (n: NodeState) => ({ x: n.x * TILE + 8, y: n.y * TILE + 8 })

  function burst(x: number, y: number, colors: string[], count: number): void {
    if (inside()) return // every burst belongs to something out on the island
    for (let i = 0; i < count; i++) {
      particles.push({
        x,
        y,
        vx: (Math.random() - 0.5) * 70,
        vy: -25 - Math.random() * 55,
        life: 0.35 + Math.random() * 0.3,
        color: colors[i % colors.length],
        gravity: 190,
      })
    }
  }

  /** Starts the fade through the cabin door. */
  function go(to: Scene): void {
    if (fade || to === getScene()) return
    press = null
    clearTimeout(holdTimer)
    onTap(null)
    fade = { t: 0, to, swapped: false }
  }

  function swapScene(to: Scene): void {
    if (to === 'cabin') world.enter()
    else {
      world.leave()
      stopRadio()
    }
    setScene(to)
    particles = []
    popups = []
    partner = null
    placement = null
    placeable = null
    selected = null
    hovered = null
    scale = scaleFor(zoom, Number(canvas.dataset.dpr) || 1)
    recenter()
  }

  function react(event: WorldEvent): void {
    if (event.type === 'blocked') {
      blockedMark = { x: event.x, y: event.y, at: performance.now() }
      sfxBlocked()
      return
    }
    if (event.type === 'sapling') return onEvent(event)
    if (event.type === 'herded') return onEvent(event)
    if (event.type === 'arrive') {
      if (event.target === 'cabin') return go('cabin')
      if (event.target === 'doormat') return go('island')
      if (event.target === 'radio') return toggleRadio()
      return onEvent(event)
    }
    const { x, y } = centre(event.node)
    if (event.type === 'hit') {
      swings += 1
      target = { x: event.node.x, y: event.node.y }
      burst(x, y - 2, PARTICLES[event.node.kind], 7)
      if (event.crit) burst(x, y - 4, GOLD, 24)
      popups.push({
        x,
        y: y - 8,
        age: 0,
        text: `+${event.amount * (save.shared?.together ? 2 : 1)}`,
        color: event.crit ? PALETTE.Y : POPUP_COLOR[event.node.kind],
      })
    } else if (event.type === 'break') {
      burst(x, y, PARTICLES[event.node.kind], 12)
    } else if (event.type === 'respawn') {
      burst(x, y, [PALETTE.W, PALETTE.L], 8)
    }
    onEvent(event)
  }

  /** Cloud puffs that dissipate from every tile of a freshly bought plot. */
  function reveal(plot: string): void {
    selected = null
    const at = plotOrigin(plot)
    for (let i = 0; i < PLOT * PLOT * 6; i++) {
      particles.push({
        x: at.x + Math.random() * PLOT_PX,
        y: at.y + Math.random() * PLOT_PX,
        vx: (Math.random() - 0.5) * 30,
        vy: -6 - Math.random() * 18,
        life: 0.5 + Math.random() * 0.6,
        color: i % 3 ? PALETTE.W : PALETTE.M,
        gravity: 0,
        size: 3,
      })
    }
  }

  /** Floating amounts above the Harvest Chest, or above an opened cache. */
  function loot(amounts: Cost, at: Point = world.chest): void {
    RESOURCES.filter(({ key }) => amounts[key]).forEach(({ key, icon }, i) => {
      popups.push({
        x: at.x * TILE + 12,
        y: at.y * TILE - i * 10,
        age: 0,
        text: `+${amounts[key]}`,
        color: PALETTE.Y,
        icon: atlas.uiIcons[icon].canvas,
      })
    })
  }

  /** Burst over a cache or a rebuilt structure. */
  function celebrate(poi: Poi): void {
    for (const t of poiTiles(poi)) burst(t.x * TILE + 8, t.y * TILE + 8, GOLD, 12)
  }

  // ---- drawing -------------------------------------------------------------

  const px = (color: string, x: number, y: number, w = 1, h = 1) => {
    ctx.fillStyle = color
    ctx.fillRect(Math.round(x), Math.round(y), w, h)
  }
  const sprite = (image: HTMLCanvasElement, x: number, y: number) =>
    ctx.drawImage(image, Math.round(x), Math.round(y))

  function outline(color: string, x: number, y: number, width: number, height = width): void {
    px(color, x, y, width, 1)
    px(color, x, y + height - 1, width, 1)
    px(color, x, y, 1, height)
    px(color, x + width - 1, y, 1, height)
  }

  /** Puffs rising from a point: chimneys and busy stations. */
  function smoke(x: number, y: number, color: string = PALETTE.M): void {
    for (let i = 0; i < 3; i++) {
      const phase = (time * 0.7 + i / 3) % 1
      const size = phase < 0.5 ? 2 : 3
      ctx.globalAlpha = 1 - phase
      px(color, x + Math.sin(phase * 6) * 2, y - phase * 11, size, size)
    }
    ctx.globalAlpha = 1
  }

  const itemArt = (id: Exclude<ItemId, 'harvest_chest'>, frame: number): BakedSprite =>
    id === 'lantern'
      ? atlas.landmarks.lantern_lit
      : id === 'signboard'
        ? atlas.landmarks.signboard
        : id === 'campfire'
          ? atlas.structures[frame ? 'campfire_1' : 'campfire_0']
          : atlas.structures[id]

  /** Side or back art when the item has it, and a mirror image for east. Never a rotated draw. */
  function turnedSprite(
    sheet: Record<string, BakedSprite>,
    id: string,
    front: BakedSprite,
    rot: Rotation = 0,
    x: number,
    y: number,
  ): void {
    const image = (rot % 2 ? sheet[`${id}_side`] : rot === 2 ? sheet[`${id}_back`] : undefined) ?? front
    if (rot !== 3) return void sprite(image.canvas, x, y)
    ctx.save()
    ctx.translate(Math.round(x) + image.canvas.width, Math.round(y))
    ctx.scale(-1, 1)
    ctx.drawImage(image.canvas, 0, 0)
    ctx.restore()
  }

  function drawItem(item: Placed, frame: number): void {
    const x = item.x * TILE
    const y = item.y * TILE
    if (item.id === 'harvest_chest') return drawChest(x, y, item.rot)
    // joined fences follow their neighbours; a lone one keeps the way it was turned
    const links = item.id === 'wooden_fence' ? fenceLinks(fences, item.x, item.y) : 0
    if (links) return void sprite(atlas.structures[`wooden_fence_${links}` as 'wooden_fence_1'].canvas, x, y)
    turnedSprite(atlas.structures, item.id, itemArt(item.id, frame), item.rot, x, y)
  }

  /** A switch, not a lookup object: this runs for every tile in view, every frame. */
  function groundArt(terrain: Terrain, frame: number, alt: number) {
    const t = atlas.terrain
    switch (terrain) {
      case 'water_deep':
        return frame ? t.water_deep_1 : t.water_deep_0
      case 'water_shallow':
        return frame ? t.water_shallow_1 : t.water_shallow_0
      case 'sand':
        return alt ? t.sand_1 : t.sand_0
      case 'grass':
        return alt ? t.grass_1 : t.grass_0
      case 'highland':
        return alt ? t.highland_ground_1 : t.highland_ground_0
      case 'volcanic':
        return alt ? t.volcanic_ground_1 : t.volcanic_ground_0
    }
  }

  function drawGround(frame: number): void {
    let drawn = 0
    // fogged tiles too: the mist over them is translucent
    for (let y = seen.y0; y < seen.y1; y++) {
      for (let x = seen.x0; x < seen.x1; x++) {
        const tile = tileAt(x, y)
        if (!tile) continue
        sprite(groundArt(tile.terrain, frame, (x + y) & 1).canvas, x * TILE, y * TILE)
        drawn++
      }
    }
    canvas.dataset.drawn = String(drawn)
    const now = Date.now()
    for (const field of save.farmlandTiles) {
      if (!inView(field.x, field.y)) continue
      const wet = watered.has(field) || now < field.wetUntil
      sprite(atlas.farm[wet ? 'farmland_wet' : 'farmland_dry'].canvas, field.x * TILE, field.y * TILE)
    }
    for (const poi of POIS) {
      if (poi.kind !== 'bridge') continue
      const art = save.repairedPois.includes(poi.id) ? atlas.pois.repaired_bridge : atlas.pois.broken_bridge
      for (const t of poiTiles(poi)) {
        if (inView(t.x, t.y)) sprite(art.canvas, t.x * TILE, t.y * TILE)
      }
    }
    // paths and rugs lie flat, so everything else draws over them
    for (const item of save.placedDecor) {
      // a gate is walked through but stands up, so it is sorted with everything else
      if (ITEMS[item.id].walkable && item.id !== 'fence_gate' && inView(item.x, item.y)) {
        drawItem(item, 0)
      }
    }
  }

  function drawNode(node: NodeState, frame: number): void {
    const n = atlas.nodes
    const x = node.x * TILE
    const y = node.y * TILE
    if (node.hp <= 0) {
      const tool = NODE_TOOL[node.kind]
      const depleted = tool === 'pickaxe' ? n.rubble : tool === 'axe' ? n.stump : n.fished_out_pool
      sprite(depleted.canvas, x, y)
      return
    }
    if (!isMature(node)) {
      const grown = (Date.now() - node.plantedAt!) / (node.matureAt! - node.plantedAt!) >= 0.5
      const stages = node.kind === 'bamboo' ? [n.bamboo_shoot, n.bamboo_shoot_1] : [n.sapling_0, n.sapling_1]
      sprite(stages[Number(grown)].canvas, x, y)
      return
    }
    const art = {
      shore: [n.fished_out_pool, n.fished_out_pool],
      palm: [n.palm_tree_0, n.palm_tree_1],
      rock: [n.rock_boulder, n.rock_boulder],
      tide_pool: [n.tide_pool_0, n.tide_pool_1],
      bamboo: [n.bamboo_clump_0, n.bamboo_clump_1],
      berry_bush: [n.berry_bush, n.berry_bush],
      pine: [n.pine, n.pine],
      clay_bank: [n.clay_bank, n.clay_bank],
      iron_cave: [n.iron_cave, n.iron_cave],
      coral_reef: [n.coral_reef_0, n.coral_reef_1],
      obsidian_vein: [n.obsidian_vein, n.obsidian_vein],
      crystal: [n.crystal_0, n.crystal_1],
      starlight_crater: [n.starlight_crater_0, n.starlight_crater_1],
    }[node.kind][frame]
    const image = node.hitAge < FLASH_TIME ? art.flash : art.canvas

    // Squash-and-stretch shake, anchored at the base of the sprite
    const k = Math.max(0, 1 - node.hitAge / SHAKE_TIME)
    const wobble = Math.sin(node.hitAge * 45) * k
    const w = Math.round(TILE * (1 + 0.18 * wobble))
    const h = Math.round(TILE * (1 - 0.14 * wobble))
    ctx.drawImage(image, x + Math.round((TILE - w) / 2 + wobble * 1.5), y + TILE - h, w, h)
    if (FISH_NODES.includes(node.kind)) drawStock(node, x, y)
  }

  /** One small silhouette under the water for every catch left. */
  function drawStock(node: NodeState, x: number, y: number): void {
    for (let i = 0; i < node.hp; i++) {
      const fx = x + 3 + (i % 2) * 6 + (Math.floor(time * 2 + i) & 1)
      const fy = y + 4 + Math.floor(i / 2) * 3
      px(PALETTE.O, fx + 1, fy, 3, 2)
      px(PALETTE.O, fx, fy - (i & 1), 1, 1)
      px(PALETTE.O, fx, fy + 1 + (i & 1), 1, 1)
    }
  }

  /** A float bobbing where the line went in. */
  function drawBobber(at: NodeState): void {
    if (world.avatar.path.length) return
    const x = at.x * TILE + 7
    const y = at.y * TILE + 7 + (Math.floor(time * 3) & 1)
    circle(x + 1, at.y * TILE + 9, 3 + ((time * 3) % 3), PALETTE.W, false)
    px(PALETTE.K, x - 1, y - 1, 4, 4)
    px(PALETTE.C, x, y, 2, 1)
    px(PALETTE.W, x, y + 1, 2, 1)
  }

  function handleFishingEvent(ev: FishingEvent): void {
    if (ev.type === 'bite') {
      sfxBite()
      burst(ev.target.x * TILE + 8, ev.target.y * TILE + 8, [PALETTE.W, PALETTE.T, PALETTE.U], 14)
    } else if (ev.type === 'catch') {
      const bx = ev.target.x * TILE + 8
      const by = ev.target.y * TILE + 8
      if (ev.perfect) {
        burst(bx, by, GOLD, 28)
        sfxCrit()
      } else {
        burst(bx, by, [PALETTE.T, PALETTE.W, PALETTE.U], 12)
      }
    }
    onFishing?.(ev)
  }

  /** Crisp 1px pixel line + animated floating or biting bobber + bite bubble. */
  function drawFishingLine(
    avatarPos: Point & { facing: 1 | -1 },
    bobber: Point,
    biting: boolean,
    ambientFrame: number,
  ): void {
    const tipX = Math.round((avatarPos.x + 0.5) * TILE + avatarPos.facing * 8)
    const tipY = Math.round(avatarPos.y * TILE + 6)
    const bx = Math.round((bobber.x + 0.5) * TILE)
    const by = Math.round((bobber.y + 0.5) * TILE + (biting ? 1 : ambientFrame ? 1 : 0))
    const steps = Math.max(Math.abs(bx - tipX), Math.abs(by - tipY)) || 1
    for (let i = 0; i <= steps; i++) {
      const t = i / steps
      const sag = biting ? 0 : Math.sin(t * Math.PI) * 3
      px(PALETTE.W, tipX + (bx - tipX) * t, tipY + (by - tipY) * t + sag)
    }
    const bobberArt = biting
      ? atlas.fishing.bobber_bite
      : ambientFrame
        ? atlas.fishing.bobber_idle_1
        : atlas.fishing.bobber_idle_0
    sprite(bobberArt.canvas, bx - 8, by - 9)
    if (biting) {
      const bob = Math.floor(time * 6) & 1
      ctx.drawImage(
        atlas.uiIcons.emote_alert.canvas,
        Math.round(avatarPos.x * TILE) + 2,
        Math.round(avatarPos.y * TILE) - 18 - bob,
        12,
        12,
      )
    }
  }

  /** Compact thumb-friendly Pixel Reel Bar rendered right above the player. */
  function drawReelBar(): void {
    const s = fishing.state
    if (!s || s.phase !== 'reeling') return
    const barW = 40
    const barH = 7
    const x = Math.round((world.avatar.x + 0.5) * TILE - barW / 2)
    const y = Math.round(world.avatar.y * TILE - 14)
    const zones = reelZones(s.rodTier, s.nearPartner)
    px(PALETTE.K, x - 1, y - 1, barW + 2, barH + 2)
    px(PALETTE.A, x, y, barW, barH)
    px(
      PALETTE.G,
      x + Math.round(zones.greenStart * barW),
      y + 1,
      Math.max(2, Math.round((zones.greenEnd - zones.greenStart) * barW)),
      barH - 2,
    )
    px(
      PALETTE.Y,
      x + Math.round(zones.goldStart * barW),
      y + 1,
      Math.max(2, Math.round((zones.goldEnd - zones.goldStart) * barW)),
      barH - 2,
    )
    const cx = x + Math.round(s.cursor * (barW - 2))
    px(PALETTE.K, cx - 1, y - 1, 4, barH + 2)
    px(PALETTE.W, cx, y - 1, 2, barH + 2)
  }

  function drawAvatar(
    a: Point & { facing: 1 | -1; walkTime: number; swingAge: number },
    look: AvatarLook,
    walking: boolean,
    ambientFrame: number,
    actionFrame: number,
    casting = false,
  ): void {
    const frames = atlas.tintedAvatars[look.body][look.tint]
    const art =
      casting
        ? frames.avatar_cast
        : a.swingAge < SWING_POSE
          ? frames.avatar_swing
          : walking
            ? actionFrame ? frames.avatar_walk_1 : frames.avatar_walk_0
            : ambientFrame ? frames.avatar_idle_1 : frames.avatar_idle_0
    // One hop per tile walked
    const hop = walking ? Math.abs(Math.sin(a.walkTime * Math.PI * WALK_SPEED)) * 4 : 0
    const x = Math.round(a.x * TILE)
    const y = Math.round(a.y * TILE - 3)

    ctx.globalAlpha = 0.3
    px(PALETTE.K, x + 4, y + TILE, 8, 2)
    ctx.globalAlpha = 1

    ctx.save()
    ctx.translate(x + TILE / 2, y - Math.round(hop))
    ctx.scale(a.facing, 1)
    ctx.drawImage(art.canvas, -TILE / 2, 0)
    if (look.hat !== 'none') ctx.drawImage(atlas.hats[look.hat].canvas, -TILE / 2, 0)
    ctx.restore()
  }

  function drawHelper(helper: HelperActor, ambientFrame: number, actionFrame: number): void {
    const moving = helper.path.length > 0
    const busy = moving || helper.mode === 'work'
    const art = atlas.helpers[HELPER_ART[helper.id][busy ? actionFrame : ambientFrame]]
    const hop = moving
      ? Math.abs(Math.sin(helper.walkTime * Math.PI * 2)) * 3
      : helper.mode === 'work' && actionFrame
        ? 2
        : 0
    ctx.save()
    ctx.translate(Math.round(helper.x * TILE) + TILE / 2, Math.round(helper.y * TILE - 2 - hop))
    ctx.scale(helper.facing, 1)
    ctx.drawImage(art.canvas, -TILE / 2, 0)
    ctx.restore()
    if (helper.id === 'fisher_cat' && helper.mode === 'work' && helper.spot) {
      const tipX = Math.round((helper.x + 0.5) * TILE + helper.facing * 7)
      const tipY = Math.round(helper.y * TILE + 5)
      const bx = Math.round((helper.spot.x + 0.5) * TILE)
      const by = Math.round((helper.spot.y + 0.5) * TILE)
      const steps = Math.max(Math.abs(bx - tipX), Math.abs(by - tipY)) || 1
      for (let i = 0; i <= steps; i++) px(PALETTE.W, tipX + ((bx - tipX) * i) / steps, tipY + ((by - tipY) * i) / steps)
      px(PALETTE.C, bx - 1, by - 1, 2, 2)
    }
  }

  function drawChest(x: number, y: number, rot?: Rotation): void {
    const ready = Object.keys(chestLoot(save, Date.now())).length > 0
    canvas.dataset.chest = ready ? 'ready' : 'closed'
    const phase = time % 1.6
    const bounce = ready && phase < 0.4 ? Math.sin((phase / 0.4) * Math.PI) * 3 : 0
    const art = ready ? atlas.landmarks.harvest_chest_ready : atlas.landmarks.harvest_chest_closed
    turnedSprite(atlas.structures, 'harvest_chest', art, rot, x, y - bounce)
  }

  function drawSite(): void {
    const { x, y, size } = LIGHTHOUSE_SITE
    const stage = save.lighthouse
    canvas.dataset.lighthouse = String(stage)
    if (stage) {
      const art = [
        atlas.landmarks.lighthouse_1,
        atlas.landmarks.lighthouse_2,
        atlas.landmarks.lighthouse_3,
      ][stage - 1]
      sprite(art.canvas, x * TILE, y * TILE)
      return
    }
    // empty plot: four survey stakes
    const far = size * TILE - 4
    for (const [dx, dy] of [[2, 2], [far, 2], [2, far], [far, far]]) {
      px(PALETTE.K, x * TILE + dx, y * TILE + dy, 2, 4)
      px(PALETTE.C, x * TILE + dx, y * TILE + dy, 2, 2)
    }
  }

  function poiArt(poi: Poi, frame: number): HTMLCanvasElement | null {
    const a = atlas.pois
    const fixed = save.repairedPois.includes(poi.id)
    const empty = save.lootedPois.includes(poi.id)
    switch (poi.kind) {
      case 'bridge':
        return null // drawn with the ground
      case 'watchtower':
        return (fixed ? a.watchtower_repaired : a.watchtower_ruined).canvas
      case 'old_pier':
        return (fixed ? a.old_pier_repaired : a.old_pier_ruined).canvas
      case 'waystone':
        return (fixed ? (frame ? a.waystone_repaired_1 : a.waystone_repaired_0) : a.waystone_ruined).canvas
      case 'windmill':
        return (fixed ? (frame ? a.windmill_repaired_1 : a.windmill_repaired_0) : a.windmill_ruined).canvas
      default:
        return a[empty ? `${poi.kind}_empty` as const : poi.kind].canvas
    }
  }

  function drawEntities(ambientFrame: number, actionFrame: number): void {
    const items: { depth: number; paint: () => void }[] = [
      ...(world.isOpen(LIGHTHOUSE_SITE.x, LIGHTHOUSE_SITE.y)
        ? [{ depth: LIGHTHOUSE_SITE.y + 1, paint: drawSite }]
        : []),
      {
        depth: world.avatar.y + 0.1,
        paint: () =>
          drawAvatar(
            world.avatar,
            save.avatar,
            world.avatar.path.length > 0,
            ambientFrame,
            actionFrame,
            fishing.active,
          ),
      },
    ]
    addPartner(items, ambientFrame, actionFrame)
    const geode = liveGeode()
    if (geode) {
      items.push({
        depth: geode.y,
        paint: () => {
          const art = actionFrame ? atlas.landmarks.meteor_geode_1 : atlas.landmarks.meteor_geode_0
          sprite(art.canvas, geode.x * TILE, geode.y * TILE)
        },
      })
    }
    for (const helper of helpers) {
      if (!inView(Math.round(helper.x), Math.round(helper.y))) continue
      items.push({ depth: helper.y + 0.05, paint: () => drawHelper(helper, ambientFrame, actionFrame) })
    }
    for (let y = seen.y0; y < seen.y1; y++) {
      for (let x = seen.x0; x < seen.x1; x++) {
        const node = world.nodeAt(x, y)
        // felled trees and mined boulders leave bare ground
        if (node && (node.hp > 0 || !CLEARED_NODES.includes(node.kind))) {
          items.push({ depth: node.y, paint: () => drawNode(node, ambientFrame) })
        }
      }
    }
    for (const item of placedItems(save)) {
      if ((ITEMS[item.id].walkable && item.id !== 'fence_gate') || !inView(item.x, item.y)) continue
      items.push({ depth: item.y, paint: () => (item.id === 'fence_gate' ? drawGate(item) : drawItem(item, ambientFrame)) })
    }
    const now = Date.now()
    for (const b of save.productionBuildings ?? []) {
      const def = buildingMeta(b.id)
      if (!inView(b.x, b.y) && !inView(b.x + def.w - 1, b.y + def.h - 1)) continue
      items.push({
        depth: b.y + def.h - 1,
        paint: () => drawProductionBuilding(b, now),
      })
    }
    for (const crop of save.plantedCrops) {
      if (!inView(crop.x, crop.y)) continue
      const image = atlas.farm[`crop_${crop.kind}_${cropStage(save, crop, now) as 0 | 1 | 2 | 3}`]
      items.push({ depth: crop.y - 0.2, paint: () => sprite(image.canvas, crop.x * TILE, crop.y * TILE) })
    }
    for (const t of tufts) {
      if (!inView(t.x, t.y)) continue
      items.push({ depth: t.y - 0.1, paint: () => sprite(atlas.farm.tall_grass.canvas, t.x * TILE, t.y * TILE) })
    }
    canvas.dataset.animals = world.herd.actors
      .map((a) => `${a.id}=${Math.round(a.x)},${Math.round(a.y)}${a.following ? '!' : ''}`)
      .join(';')
    for (const animal of world.herd.actors) {
      if (!inView(Math.round(animal.x), Math.round(animal.y))) continue
      items.push({ depth: animal.y + 0.06, paint: () => drawAnimal(animal, ambientFrame, actionFrame, now) })
    }
    for (const poi of POIS) {
      if (!inView(poi.x, poi.y)) continue
      const image = poiArt(poi, ambientFrame)
      if (image) {
        items.push({ depth: poi.y + poi.h - 1, paint: () => sprite(image, poi.x * TILE, poi.y * TILE) })
      }
    }
    const { cabin } = save
    canvas.dataset.cabin = cabin ? `${cabin.x},${cabin.y}` : ''
    if (cabin && world.isOpen(cabin.x, cabin.y)) {
      items.push({
        depth: cabin.y + 1,
        paint: () => {
          const x = cabin.x * TILE
          const y = cabin.y * TILE
          const mat = doorstep(cabin)
          px(PALETTE.C, mat.x * TILE + 4, mat.y * TILE + 1, 9, 3)
          sprite(atlas.landmarks.island_cabin.canvas, x, y)
          smoke(x + 23, y, PALETTE.R) // pale smoke would vanish against the sea foam
        },
      })
    }
    items.sort((a, b) => a.depth - b.depth).forEach((item) => item.paint())
  }

  function drawStationBadge(x: number, y: number, wTiles: number, uid: string, now: number): void {
    const level = stationLevelOf(save, uid)
    if (level > 1) {
      text(`L${level}`, x + wTiles * 8, y - 5, PALETTE.Y)
    }
    const queue = stationQueueOf(save, uid).filter((j): j is { recipe: string; endsAt: number } => j !== null)
    if (!queue.length) return
    const active = queue.find((j) => j.endsAt > now)
    if (!active) return
    const baseSec =
      active.recipe in RECIPES
        ? RECIPES[active.recipe as keyof typeof RECIPES].seconds
        : active.recipe in PRODUCTION_RECIPES
          ? PRODUCTION_RECIPES[active.recipe as ProductionRecipeId].seconds
          : 30
    const totalMs = (baseSec / stationLevelDef(level).speed / (save.shared?.together ? 2 : 1)) * 1000
    const pct = Math.max(0, Math.min(1, 1 - (active.endsAt - now) / totalMs))
    const bw = 14
    const bx = Math.round(x + wTiles * 8 - bw / 2)
    const by = Math.round(y + 1)
    px(PALETTE.K, bx, by, bw, 3)
    px(PALETTE.A, bx + 1, by + 1, bw - 2, 1)
    px(PALETTE.L, bx + 1, by + 1, Math.round((bw - 2) * pct), 1)
  }

  function drawProductionBuilding(b: ProductionBuilding, now: number): void {
    const def = buildingMeta(b.id)
    const x = b.x * TILE
    const y = b.y * TILE
    const art = atlas.structures[b.id]
    sprite(art.canvas, x, y)
    const isShelter = !(b.id in EXTRA_STATIONS) && (def.stationType === 'barn' || def.stationType === 'coop')
    if (isShelter) {
      const ready = shelterNearbyAnimals(save, def.stationType as 'barn' | 'coop', b).some(
        ([, a]) => produce(a, now) > 0,
      )
      if (ready) {
        const bob = Math.floor(time * 3) & 1
        ctx.drawImage(atlas.uiIcons.emote_alert.canvas, x + def.w * 8 - 6, y - 10 - bob, 12, 12)
      }
      return
    }
    const uid = b.uid ?? productionUid(b.id, b.x, b.y)
    const jobs = stationQueueOf(save, uid).filter((j): j is { recipe: string; endsAt: number } => j !== null)
    const matching = (Object.keys(PRODUCTION_RECIPES) as ProductionRecipeId[]).filter(
      (id) => PRODUCTION_RECIPES[id].station === def.stationType,
    )
    const legacyTimes = matching.flatMap((id) =>
      (save.productionJobs?.[id] ?? []).filter((t): t is number => t !== null),
    )
    const times = [...jobs.map((j) => j.endsAt), ...legacyTimes]
    if (times.some((t) => t > now)) smoke(x + def.w * 8, y + 1)
    if (times.some((t) => t <= now)) {
      const bob = Math.floor(time * 3) & 1
      ctx.drawImage(atlas.uiIcons.emote_alert.canvas, x + def.w * 8 - 6, y - 10 - bob, 12, 12)
    }
    drawStationBadge(x, y, def.w, uid, now)
  }

  function drawGate(gate: Placed): void {
    const swing = world.herd.gateSwing(gate.x, gate.y)
    // a gate turns to sit in its fence line: rails above or below, and none beside
    const links = fenceLinks(fences, gate.x, gate.y)
    const rot = links & 10 ? 0 : links & 5 ? 1 : (gate.rot ?? 0)
    const side = rot % 2 ? '_side' : ''
    const state = swing > 0.66 ? '_open' : swing > 0.2 ? '_half' : ''
    const image = atlas.structures[`fence_gate${side}${state}` as 'fence_gate']
    turnedSprite({}, 'fence_gate', image, rot, gate.x * TILE, gate.y * TILE)
  }

  function drawAnimal(a: AnimalActor, ambientFrame: number, actionFrame: number, now: number): void {
    const young = { cow: 'calf', chicken: 'chick', pig: 'piglet' } as const
    const moving = a.path.length > 0
    const frame = (moving ? actionFrame : ambientFrame && a.following ? 1 : 0) as 0 | 1
    const image = atlas.animals[`${isBaby(a.record, now) ? young[a.kind] : a.kind}_${frame}`]
    const x = Math.round(a.x * TILE)
    const y = Math.round(a.y * TILE - 2)
    ctx.globalAlpha = 0.25
    px(PALETTE.K, x + 4, y + TILE, 8, 2)
    ctx.globalAlpha = 1
    ctx.save()
    ctx.translate(x + TILE / 2, y - (!moving && ambientFrame ? 1 : 0))
    ctx.scale(a.facing, 1)
    ctx.drawImage(image.canvas, -TILE / 2, 0)
    ctx.restore()

    if (a.record.love > now) {
      for (let i = 0; i < 3; i++) {
        const phase = (time * 0.6 + i / 3) % 1
        const hx = x + 2 + i * 4
        const hy = y - phase * 12
        ctx.globalAlpha = 1 - phase
        HEART.forEach((row, dy) => [...row].forEach((bit, dx) => bit === '#' && px(PALETTE.C, hx + dx, hy + dy)))
      }
      ctx.globalAlpha = 1
      return
    }
    // what it has to give, else what it is after
    const want = produce(a.record, now)
      ? (Object.keys(ANIMALS[a.kind].drop)[0] as Resource)
      : a.following
        ? (world.held as Resource)
        : null
    const icon = want && RESOURCES.find((r) => r.key === want)?.icon
    if (!icon) return
    const top = y - 12 - (Math.floor(time * 3) & 1)
    px(PALETTE.K, x + 2, top - 1, 12, 14)
    px(PALETTE.K, x + 1, top, 14, 12)
    px(PALETTE.W, x + 2, top, 12, 12)
    ctx.drawImage(atlas.uiIcons[icon].canvas, x + 3, top + 1, 10, 10)
  }

  /** Smoke while a batch cooks, a bubble once it can be claimed, plus level badge & progress bar. */
  function drawStation(station: Placed, now: number): void {
    const recipe = RECIPE_IDS.find((id) => RECIPES[id].station === station.id)
    if (!recipe) return
    const uid = starterUid(station.id as 'sawmill' | 'kiln')
    const queue = save.jobs[recipe].filter((endsAt): endsAt is number => endsAt !== null)
    const extraJobs = stationQueueOf(save, uid).filter((j): j is { recipe: string; endsAt: number } => j !== null)
    const times = [...queue, ...extraJobs.map((j) => j.endsAt)]
    const x = station.x * TILE
    const y = station.y * TILE
    if (times.some((endsAt) => endsAt > now)) smoke(x + 9, y + 1)
    if (times.some((endsAt) => endsAt <= now)) {
      const bob = Math.floor(time * 3) & 1
      ctx.drawImage(atlas.uiIcons.emote_alert.canvas, x + 2, y - 11 - bob, 12, 12)
    }
    drawStationBadge(x, y, 1, uid, now)
  }

  function drawLight(): void {
    const phase = currentPhase()
    const lights: Light[] = []
    if (phase === 'night') {
      for (const item of placedItems(save)) {
        if (item.id !== 'lantern' && item.id !== 'campfire') continue
        // a pool reaches a few tiles past its source
        if (item.x < seen.x0 - 3 || item.x > seen.x1 + 3 || item.y < seen.y0 - 3 || item.y > seen.y1 + 3) continue
        lights.push({ x: item.x * TILE + 8, y: item.y * TILE + 7, radius: 34 })
      }
      if (save.cabin) lights.push({ x: save.cabin.x * TILE + 18, y: save.cabin.y * TILE + 24, radius: 44 })
      const { x, y, size } = LIGHTHOUSE_SITE
      if (save.lighthouse) {
        lights.push({ x: (x + size / 2) * TILE, y: (y + size / 2) * TILE - 6, radius: 68 })
      }
    }
    canvas.dataset.light = phase
    const spots: Point[] = []
    for (let y = seen.y0; phase === 'night' && y < seen.y1; y++) {
      for (let x = seen.x0; x < seen.x1; x++) {
        // a fixed scatter of homes, so fireflies stay put while the camera moves
        if ((x * 7 + y * 13) % 17 === 0 && world.isOpen(x, y)) spots.push({ x, y })
      }
    }
    canvas.dataset.lights = String(lights.length)
    lighting(phase, { view: viewport(), lights, spots, time })
  }

  /** The visible area in logical px, with a tile of margin for screen shake. */
  const viewport = () => ({
    x: Math.floor(-offX / scale) - shift() - TILE,
    y: Math.floor(-offY / scale) - TILE,
    width: Math.ceil(canvas.width / scale) + TILE * 2,
    height: Math.ceil(canvas.height / scale) + TILE * 2,
  })

  function drawInterior(ambientFrame: number, actionFrame: number): void {
    const phase = currentPhase()
    drawRoom(ctx, phase, time)
    const art = (id: keyof typeof CABIN_ITEMS) =>
      id === 'fireplace'
        ? atlas.indoor[actionFrame ? 'fireplace_1' : 'fireplace_0']
        : atlas.indoor[id]
    const items: { depth: number; paint: () => void }[] = [
      {
        depth: world.avatar.y + 0.1,
        paint: () =>
          drawAvatar(
            world.avatar,
            save.avatar,
            world.avatar.path.length > 0,
            ambientFrame,
            actionFrame,
            fishing.active,
          ),
      },
    ]
    const lights: Light[] = []
    for (const { id, x, y, rot } of save.cabinDecor) {
      const { layer } = CABIN_ITEMS[id]
      const { w, h } = cabinSize(id, rot)
      // rugs lie under everything and wall items hang behind it
      const depth = layer === 'rug' ? -2 : layer === 'wall' ? -1 : y + h - 1
      items.push({ depth, paint: () => turnedSprite(atlas.indoor, id, art(id), rot, x * TILE, y * TILE) })
      if (id === 'wooden_table') {
        const served = save.tableDishes?.[`${x},${y}`]
        const dishDef = served && DISH_BY_ID[served.dishId]
        if (dishDef) {
          const icon = atlas.uiIcons[dishDef.icon].canvas
          items.push({
            depth: y + h - 0.5,
            paint: () => ctx.drawImage(icon, Math.round(x * TILE + (w * TILE) / 2 - 6), Math.round(y * TILE + 1), 12, 12),
          })
        }
      }
      if (phase !== 'night') continue
      if (id === 'standing_lamp') lights.push({ x: x * TILE + 8, y: y * TILE + 5, radius: 48 })
      if (id === 'fireplace') lights.push({ x: (x + w / 2) * TILE, y: (y + h / 2) * TILE + 1, radius: 58 })
    }
    addPartner(items, ambientFrame, actionFrame)
    items.sort((a, b) => a.depth - b.depth).forEach((item) => item.paint())
    canvas.dataset.light = phase
    canvas.dataset.lights = String(lights.length)
    canvas.dataset.furniture = String(save.cabinDecor.length)
    lighting(phase, { view: viewport(), lights, spots: [], time })
  }

  function addPartner(
    items: { depth: number; paint: () => void }[],
    ambientFrame: number,
    actionFrame: number,
  ): void {
    const friend = partner && save.shared?.players.find((p) => p.id === live.partnerId)
    if (!partner || !friend) return
    const who = partner
    const moving = !!live.pose && Math.hypot(live.pose.x - who.x, live.pose.y - who.y) > 0.05
    items.push({
      depth: who.y + 0.08,
      paint: () => {
        drawAvatar(who, friend.look, moving, ambientFrame, actionFrame)
        drawPartnerHeld(who, live.partnerHeld)
      },
    })
  }

  /** Shows what crop or tool the partner is holding while herding or farming together. */
  function drawPartnerHeld(at: Point & { facing: 1 | -1 }, held: Held): void {
    if (!held) return
    const info = RESOURCES.find((r) => r.key === held)
    if (!info) return
    const icon = atlas.uiIcons[info.icon]?.canvas
    if (!icon) return
    const hx = Math.round(at.x * TILE + (at.facing > 0 ? 11 : -5))
    const hy = Math.round(at.y * TILE + 2)
    px(PALETTE.K, hx - 1, hy - 1, 10, 10)
    px(PALETTE.W, hx, hy, 8, 8)
    ctx.drawImage(icon, hx, hy, 8, 8)
  }

  /** Dissolves to ink and back through a doorway. */
  function drawFade(): void {
    canvas.dataset.fading = fade ? '1' : ''
    if (!fade) return
    const level = 1 - Math.min(1, Math.abs(fade.t - FADE_TIME) / FADE_TIME)
    const view = viewport()
    const x0 = Math.floor(view.x / FADE_CELL)
    const y0 = Math.floor(view.y / FADE_CELL)
    for (let y = y0; y * FADE_CELL < view.y + view.height; y++) {
      for (let x = x0; x * FADE_CELL < view.x + view.width; x++) {
        if (BAYER[(y & 3) * 4 + (x & 3)] < level * 16) px(PALETTE.K, x * FADE_CELL, y * FADE_CELL, FADE_CELL, FADE_CELL)
      }
    }
  }

  function puffSheet(
    width: number,
    height: number,
    puffs: readonly (readonly [number, number])[],
    ground?: string,
  ): HTMLCanvasElement {
    const sheet = document.createElement('canvas')
    sheet.width = width
    sheet.height = height
    const g = sheet.getContext('2d')!
    if (ground) {
      g.fillStyle = ground
      g.fillRect(0, 0, width, height)
    }
    for (const [x, y] of puffs) g.drawImage(atlas.terrain.fog_wisp.canvas, x, y)
    return sheet
  }

  /** Lays a pattern over the fogged tiles, one rectangle per run of equal depth in a row. */
  function mistPass(wisp: boolean): void {
    const x1 = Math.min(seen.x1, GRID)
    for (let y = Math.max(seen.y0, 0); y < Math.min(seen.y1, GRID); y++) {
      let start = Math.max(seen.x0, 0)
      for (let x = start + 1; x <= x1; x++) {
        const depth = fogDepth[y * GRID + start]
        if (x < x1 && fogDepth[y * GRID + x] === depth) continue
        if (depth) {
          ctx.globalAlpha = wisp ? WISP_ALPHA : FOG_ALPHA[depth]
          ctx.fillRect(start * TILE, y * TILE, (x - start) * TILE, TILE)
        }
        start = x
      }
    }
  }

  /**
   * Coastal mist over everything not yet bought, thicker further out, with a feathered bleed onto
   * the open tiles beside it. Both layers are anchored to the world and move in whole pixels.
   */
  function drawFog(): void {
    drift.e = Math.floor(time * 4) % 128
    drift.f = 0
    mist.setTransform(drift)
    ctx.fillStyle = mist
    mistPass(false)
    drift.e = Math.floor(time * 7) % 96
    drift.f = Math.floor(time * 3) % 80
    wisps.setTransform(drift)
    ctx.fillStyle = wisps
    mistPass(true)
    ctx.globalAlpha = 1

    for (let y = Math.max(seen.y0, 0); y < Math.min(seen.y1, GRID); y++) {
      for (let x = Math.max(seen.x0, 0); x < Math.min(seen.x1, GRID); x++) {
        const mask = fogEdges[y * GRID + x]
        if (!mask) continue
        ctx.drawImage(edgeMasks, (mask % 16) * TILE, Math.floor(mask / 16) * TILE, TILE, TILE, x * TILE, y * TILE, TILE, TILE)
      }
    }
  }

  /** Pulsing outline on the plot under the mouse or awaiting confirmation. */
  /** Finds an interactable structure, building, animal, sapling, or POI on tile (tx, ty). */
  function findHoverEntity(tx: number, ty: number): { x: number; y: number; w: number; h: number; label: string } | null {
    if (!world.isOpen(tx, ty)) return null
    const animal = world.herd.actors.find((a) => Math.round(a.x) === tx && Math.round(a.y) === ty)
    if (animal) {
      return {
        x: Math.round(animal.x * TILE),
        y: Math.round(animal.y * TILE),
        w: TILE,
        h: TILE,
        label: animal.record.name || animal.kind[0].toUpperCase() + animal.kind.slice(1),
      }
    }
    const b = save.productionBuildings.find((p) => {
      const m = buildingMeta(p.id)
      return tx >= p.x && tx < p.x + m.w && ty >= p.y && ty < p.y + m.h
    })
    if (b) {
      const m = buildingMeta(b.id)
      return { x: b.x * TILE, y: b.y * TILE, w: m.w * TILE, h: m.h * TILE, label: m.name }
    }
    const st = placedItems(save).find((p) => p.x === tx && p.y === ty)
    if (st) {
      return { x: st.x * TILE, y: st.y * TILE, w: TILE, h: TILE, label: ITEMS[st.id]?.name ?? st.id }
    }
    const node = world.nodeAt(tx, ty)
    if (node && node.hp > 0 && !isMature(node)) {
      return {
        x: node.x * TILE,
        y: node.y * TILE,
        w: TILE,
        h: TILE,
        label: node.kind === 'bamboo' ? 'Bamboo Shoot' : 'Palm Sapling',
      }
    }
    const poi = POIS.find((p) => tx >= p.x && tx < p.x + p.w && ty >= p.y && ty < p.y + p.h)
    if (poi) {
      return { x: poi.x * TILE, y: poi.y * TILE, w: poi.w * TILE, h: poi.h * TILE, label: poi.id.replace(/_/g, ' ') }
    }
    return null
  }

  /** Subtle pixel outline & floating desktop label for hovered interactables. */
  function drawHoverEntity(): void {
    if (!hoverEntity || inside()) return
    const { x, y, w, h, label } = hoverEntity
    px(PALETTE.Y, x, y, w, 1)
    px(PALETTE.Y, x, y + h - 1, w, 1)
    px(PALETTE.Y, x, y, 1, h)
    px(PALETTE.Y, x + w - 1, y, 1, h)
    const dpr = Number(canvas.dataset.dpr) || 1
    const size = Math.round(9 * dpr)
    const sx = Math.round(offX + (x + w / 2 + shift()) * scale)
    const sy = Math.round(offY + y * scale - size - 8)
    ctx.save()
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.font = `${size}px Silkscreen, monospace`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'top'
    const pad = Math.round(4 * dpr)
    const tw = ctx.measureText(label).width + pad * 2
    ctx.fillStyle = PALETTE.K
    ctx.fillRect(Math.round(sx - tw / 2), sy, Math.round(tw), size + 6)
    ctx.fillStyle = PALETTE.W
    ctx.fillText(label, sx, sy + 3)
    ctx.restore()
  }

  function drawSelection(tick: number): void {
    canvas.dataset.selected = selected ?? ''
    canvas.dataset.hovered = hovered ?? ''
    for (const plot of [selected, hovered]) {
      if (!plot || !buyable.has(plot)) continue
      const { x, y } = plotOrigin(plot)
      ctx.globalAlpha = plot === selected ? 0.25 : 0.12
      px(PALETTE.Y, x, y, PLOT_PX, PLOT_PX)
      ctx.globalAlpha = 1
      outline(tick & 1 ? PALETTE.Y : PALETTE.O, x, y, PLOT_PX)
      outline(PALETTE.Y, x + 1, y + 1, PLOT_PX - 2)
    }
  }

  /** Every tile some valid position of the item would cover. */
  function coveredTiles({ valid, w = 1, h = 1 }: Placement): Point[] {
    const anchors = inside()
      ? Array.from({ length: ROOM_W * ROOM_H }, (_, i) => ({ x: i % ROOM_W, y: Math.floor(i / ROOM_W) }))
      : tiles.filter((t) => world.isOpen(t.x, t.y))
    const covered = new Map<string, Point>()
    for (const at of anchors) {
      if (!valid(at.x, at.y)) continue
      for (let i = 0; i < w * h; i++) {
        const t = { x: at.x + (i % w), y: at.y + Math.floor(i / w) }
        covered.set(`${t.x},${t.y}`, t)
      }
    }
    return [...covered.values()]
  }

  function drawPlacement(): void {
    canvas.dataset.placing = placement ? '1' : '0'
    if (!placement) return
    placeable ??= coveredTiles(placement)
    for (const tile of placeable) {
      if (!inside() && !inView(tile.x, tile.y)) continue
      ctx.globalAlpha = 0.3
      px(PALETTE.W, tile.x * TILE, tile.y * TILE, TILE, TILE)
      ctx.globalAlpha = 0.8
      outline(PALETTE.L, tile.x * TILE + 1, tile.y * TILE + 1, TILE - 2)
    }
    ctx.globalAlpha = 1
    const at = placement.highlight
    if (at) outline(PALETTE.Y, at.x * TILE, at.y * TILE, (at.w ?? 1) * TILE, (at.h ?? 1) * TILE)
  }

  function circle(cx: number, cy: number, radius: number, color: string, ink: boolean): void {
    const steps = Math.ceil(radius * 6.5)
    const points = Array.from({ length: steps }, (_, i) => {
      const angle = (i / steps) * Math.PI * 2
      return [cx + Math.cos(angle) * radius - 0.5, cy + Math.sin(angle) * radius - 0.5] as const
    })
    if (ink) for (const [x, y] of points) px(PALETTE.K, x, y + 1)
    for (const [x, y] of points) px(color, x, y)
  }

  function drawRing(): void {
    if (!world.ring) return
    const { x, y } = centre(world.ring.node)
    const { age } = world.ring
    const aligned = ringAligned(age, world.ringWide || (save.buffs?.crit ?? 0) > Date.now())
    circle(x, y, RING.target, PALETTE.Y, true)
    circle(x, y, ringRadius(age), aligned ? PALETTE.Y : PALETTE.W, true)
    if (aligned) circle(x, y, ringRadius(age) - 1, PALETTE.W, false)
  }

  function text(value: string, cx: number, y: number, color: string): void {
    const left = cx - (value.length * 4 - 1) / 2
    const paint = (dx: number, dy: number, fill: string) => {
      ;[...value].forEach((char, i) => {
        const bits = GLYPHS[char]
        for (let p = 0; p < bits.length; p++) {
          if (bits[p] === '1') px(fill, left + i * 4 + (p % 3) + dx, y + Math.floor(p / 3) + dy)
        }
      })
    }
    for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1], [1, 1]]) paint(dx, dy, PALETTE.K)
    paint(0, 0, color)
  }

  /** Fill and countdown above the player while a node is being harvested. */
  function drawProgress(): void {
    const progress = world.harvestProgress()
    canvas.dataset.harvest = progress ? progress.seconds.toFixed(1) : ''
    if (!progress) return
    const x = Math.round(world.avatar.x * TILE) - 2
    const y = Math.round(world.avatar.y * TILE) - 8
    px(PALETTE.K, x, y, 20, 5)
    px(PALETTE.A, x + 1, y + 1, 18, 3)
    px(PALETTE.L, x + 1, y + 1, Math.round(18 * progress.fill), 3)
    text(`${progress.seconds.toFixed(1)}s`, x + 10, y - 7, PALETTE.W)
  }

  // ---- co-op ---------------------------------------------------------------

  /** The geode still waiting to be cracked. */
  function liveGeode() {
    const event = save.shared?.event
    return event && !event.claimed ? event : null
  }

  /** Announces a new geode and pays out the fanfare once both players have cracked it. */
  function watchEvent(): void {
    const event = save.shared?.event
    const geode = liveGeode()
    world.geode = geode
    canvas.dataset.geode = geode ? `${geode.x},${geode.y}` : ''
    if (geode && geode.id !== eventSeen) {
      eventSeen = geode.id
      shake = 0.6
      sfxCoopSpawn()
      burst(geode.x * TILE + 8, geode.y * TILE + 8, [PALETTE.P, PALETTE.T, PALETTE.W], 30)
    }
    if (event?.claimed && event.id === eventSeen && event.id !== eventClaimed) {
      eventClaimed = event.id
      const x = event.x * TILE + 8
      const y = event.y * TILE + 8
      burst(x, y, [PALETTE.P, PALETTE.Y, PALETTE.W], 40)
      ;(['icon_stone', 'icon_heart_gem'] as const).forEach((icon, i) => {
        popups.push({
          x: x + 6,
          y: y - 8 - i * 10,
          age: 0,
          text: `+${i ? GEODE_REWARD.heartGems : GEODE_REWARD.stone}`,
          color: PALETTE.Y,
          icon: atlas.uiIcons[icon].canvas,
        })
      })
      sfxCrit()
    }
  }

  function updatePartner(dt: number): void {
    // only someone in the same place is on screen
    const pose = live.partnerId && live.pose?.scene === getScene() ? live.pose : null
    if (!pose) {
      partner = null
    } else if (!partner || Math.hypot(pose.x - partner.x, pose.y - partner.y) > 3) {
      partner = { x: pose.x, y: pose.y, facing: pose.facing, walkTime: 0, swingAge: 99, swings: pose.swings }
    } else {
      const dx = pose.x - partner.x
      const dy = pose.y - partner.y
      const gap = Math.hypot(dx, dy)
      // a little faster than walking, so network jitter is caught up
      const step = Math.min(gap, WALK_SPEED * 1.3 * dt)
      if (gap > 0.01) {
        partner.x += (dx / gap) * step
        partner.y += (dy / gap) * step
        partner.walkTime += dt
      } else {
        partner.walkTime = 0
      }
      partner.facing = pose.facing
      partner.swingAge += dt
      if (pose.swings !== partner.swings) {
        partner.swings = pose.swings
        partner.swingAge = 0
        const node = pose.node && world.nodeAt(pose.node.x, pose.node.y)
        if (node && node.hp > 0) {
          node.hitAge = 0
          burst(centre(node).x, centre(node).y - 2, PARTICLES[node.kind], 4)
        }
      }
    }

    // Proximity Spark: close by, the critical window widens and hearts float up
    const near = !!partner && Math.hypot(partner.x - world.avatar.x, partner.y - world.avatar.y) <= 2
    world.ringWide = near
    canvas.dataset.near = near ? '1' : ''
    canvas.dataset.partner = partner ? `${partner.x.toFixed(1)},${partner.y.toFixed(1)}` : ''
    heartsIn -= dt
    if (near && heartsIn <= 0) {
      heartsIn = 0.7
      particles.push({
        x: ((world.avatar.x + partner!.x) / 2) * TILE + 6 + Math.random() * 4,
        y: ((world.avatar.y + partner!.y) / 2) * TILE,
        vx: (Math.random() - 0.5) * 10,
        vy: -16,
        life: 1,
        color: PALETTE.C,
        gravity: 0,
        heart: true,
      })
    }
  }

  function drawBubbles(): void {
    const now = performance.now()
    const who = [
      [world.avatar, live.emotes.me],
      [partner, live.emotes.partner],
    ] as const
    canvas.dataset.emotes = who
      .map(([at, emote]) => {
        if (!at || !emote || now - emote.at > EMOTE_MS) return ''
        const bob = Math.floor(time * 3) & 1
        sprite(atlas.uiIcons[emote.name].canvas, at.x * TILE, at.y * TILE - 20 - bob)
        return emote.name
      })
      .join()
  }

  /** A pulsing beacon on the pinged tile, drawn over fog too. */
  /** Brief pixel "X" indicator when a tapped tile has no valid A* path. */
  function drawBlocked(): void {
    if (!blockedMark) return
    const age = performance.now() - blockedMark.at
    if (age > 700) {
      blockedMark = null
      return
    }
    ctx.globalAlpha = Math.max(0, 1 - age / 700)
    const ox = blockedMark.x * TILE + 4
    const oy = blockedMark.y * TILE + 4
    for (let i = 0; i < 8; i++) {
      px(PALETTE.K, ox + i, oy + i + 1, 2, 2)
      px(PALETTE.K, ox + 6 - i, oy + i + 1, 2, 2)
      px(PALETTE.C, ox + i, oy + i, 2, 2)
      px(PALETTE.C, ox + 6 - i, oy + i, 2, 2)
    }
    ctx.globalAlpha = 1
  }

  function drawPing(): void {
    const ping = live.ping
    const age = ping ? performance.now() - ping.at : PING_MS
    canvas.dataset.ping = ping && age < PING_MS ? `${ping.x},${ping.y}` : ''
    if (!ping || age >= PING_MS) return
    const x = ping.x * TILE + 8
    const y = ping.y * TILE + 8
    for (const offset of [0, 0.5]) {
      const phase = (age / 800 + offset) % 1
      circle(x, y, 3 + phase * 14, phase < 0.5 ? PALETTE.W : PALETTE.Y, true)
    }
    px(PALETTE.K, x - 2, y - 14, 4, 12)
    px(PALETTE.Y, x - 1, y - 13, 2, 7)
    px(PALETTE.Y, x - 1, y - 5, 2, 2)
  }

  /** Name under the partner (bubbles go overhead), in device pixels so the lettering stays crisp. */
  function drawNameplate(): void {
    const name = save.shared?.players.find((p) => p.id === live.partnerId)?.name
    canvas.dataset.nameplate = partner && name ? name : ''
    if (!partner || !name) return
    const dpr = Number(canvas.dataset.dpr) || 1
    const size = Math.round(10 * dpr)
    const x = Math.round(offX + ((partner.x + 0.5) * TILE + shift()) * scale)
    const y = Math.round(offY + (partner.y + 1) * TILE * scale)
    ctx.save()
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.font = `${size}px Silkscreen, monospace`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'top'
    const width = ctx.measureText(name).width + size
    ctx.fillStyle = PALETTE.K
    ctx.fillRect(Math.round(x - width / 2), y, Math.round(width), size + 6)
    ctx.fillStyle = PALETTE.Y
    ctx.fillText(name, x, y + 3)
    ctx.restore()
  }

  function draw(): void {
    const tick = Math.floor(ambient)
    const ambientFrame = tick & 1
    const actionFrame = Math.floor(action) & 1
    // Resizing a canvas resets context state, so set it on every frame
    const jolt = shake > 0 ? Math.round(Math.sin(time * 90) * shake * 6) * scale : 0
    ctx.setTransform(scale, 0, 0, scale, offX + jolt + shift() * scale, offY)
    ctx.imageSmoothingEnabled = false

    const span = TILE * scale
    seen = {
      x0: Math.floor(-offX / span) - 1,
      y0: Math.floor(-offY / span) - 1,
      x1: Math.ceil((canvas.width - offX) / span) + 1,
      y1: Math.ceil((canvas.height - offY) / span) + 1,
    }

    if (inside()) {
      // wipe whatever the island left around a room smaller than the view
      const view = viewport()
      px(PALETTE.K, view.x, view.y, view.width, view.height)
      drawInterior(ambientFrame, actionFrame)
      drawPlacement()
    } else {
      drawGround(ambientFrame)
      drawEntities(ambientFrame, actionFrame)
      const now = Date.now()
      for (const station of save.placedStructures) drawStation(station, now)
      if (world.casting) drawBobber(world.casting)
      if (fishing.state) {
        drawFishingLine(world.avatar, fishing.state.target, fishing.state.phase === 'bite', ambientFrame)
      }
      if (partner && live.partnerFishing?.isFishing) {
        drawFishingLine(
          partner,
          { x: live.partnerFishing.bobberX, y: live.partnerFishing.bobberY },
          false,
          ambientFrame,
        )
      }
      drawFog()
      drawLight()
      drawSelection(tick)
      drawHoverEntity()
      drawPlacement()
      drawRing()
      drawReelBar()
      drawBlocked()
      drawPing()
    }
    for (const p of particles) {
      if (p.heart) {
        HEART.forEach((row, dy) =>
          [...row].forEach((bit, dx) => bit === '#' && px(p.color, p.x + dx, p.y + dy)),
        )
        continue
      }
      const size = p.life > 0.25 ? (p.size ?? 2) : 1
      px(p.color, p.x, p.y, size, size)
    }
    drawBubbles()
    drawNameplate()
    for (const p of popups) {
      const y = p.y - p.age * 16
      text(p.text, p.x, y, p.color)
      if (p.icon) ctx.drawImage(p.icon, Math.round(p.x) - 18, Math.round(y) - 2, 8, 8)
    }
    // last, so loot popups never hide the countdown
    drawProgress()
    drawFade()
    canvas.dataset.scene = getScene()
  }

  // ---- loop ----------------------------------------------------------------

  /** Picks up purchases made in the HUD. */
  function sync(force = false): void {
    const next = getState()
    if (next === save && !force) return
    save = next
    world.setProgress(save)
    placeable = null
    tufts = tiles.filter((t) => hasGrass(save, t.x, t.y))
    watered = new Set(save.farmlandTiles.filter((f) => nearWater(save, f.x, f.y)))
    fences = new Set(
      save.placedDecor.filter((p) => p.id === 'wooden_fence' || p.id === 'fence_gate').map((p) => `${p.x},${p.y}`),
    )
    if (isRadioOn() && !save.cabinDecor.some((d) => d.id === 'retro_radio')) stopRadio()
    const plots = new Set(save.plots)
    buyable = new Set(PLOT_IDS.filter((id) => canUnlockPlot(plots, id)))
    // gathering saves often; the mist only changes when land is bought or revealed
    if (save.plots !== mistedPlots) {
      mistedPlots = save.plots
      fogField(world.isOpen, fogDepth, fogEdges)
    }
    for (const id of HELPER_IDS) {
      if (save.helpers[id].level && !helpers.some((h) => h.id === id)) {
        helpers.push(createHelper(id, world))
      }
    }
    for (const id of EXTRA_HELPER_IDS) {
      if ((save.extraHelpers?.[id] ?? 0) > 0 && !helpers.some((h) => h.id === id)) {
        helpers.push(createHelper(id, world))
      }
    }
    helpers = helpers.filter((h) =>
      h.id === 'timber' || h.id === 'crab'
        ? save.helpers[h.id].level > 0
        : (save.extraHelpers?.[h.id] ?? 0) > 0,
    )
  }

  function frame(now: number): void {
    const elapsed = Math.max(0, (now - last) / 1000)
    const dt = Math.min(elapsed, 0.1)
    last = now
    time += dt
    const hand = getHeld()
    world.held = heldNow(save.inventory)
    world.water = hand.water
    sync()
    if (fade) {
      fade.t += dt
      if (!fade.swapped && fade.t >= FADE_TIME) {
        fade.swapped = true
        swapScene(fade.to)
      }
      if (fade.t >= FADE_TIME * 2) fade = null
    }
    ambient += dt * AMBIENT_FPS
    action += dt * ACTION_FPS

    puffs = puffs.filter((p) => {
      if (p.at > time) return true
      reveal(p.plot)
      return false
    })
    shake = Math.max(0, shake - dt)
    watchEvent()
    for (const event of world.update(dt, elapsed)) react(event)
    updatePartner(dt)
    if (fishing.active && world.avatar.path.length > 0) fishing.cancel()
    const nearPartnerForFish =
      !!partner &&
      Math.hypot(partner.x - world.avatar.x, partner.y - world.avatar.y) <= FISHING_TIMING.partnerRange
    const fishEv = fishing.update(dt, nearPartnerForFish)
    if (fishEv) handleFishingEvent(fishEv)
    const a = world.avatar
    sendPose({
      x: Math.round(a.x * 100) / 100,
      y: Math.round(a.y * 100) / 100,
      facing: a.facing,
      swings,
      node: target,
      scene: getScene(),
      held: heldNow(save.inventory),
      fishing: fishing.state
        ? {
            isFishing: true,
            bobberX: fishing.state.target.x,
            bobberY: fishing.state.target.y,
            rodTier: fishing.state.rodTier,
          }
        : null,
    })
    for (const helper of helpers) {
      const node = stepHelper(helper, dt, world)
      if (helper.id === 'tinker_raccoon' && helper.justArrived) {
        onTinkerArrive?.()
      }
      if (node) {
        node.hitAge = FLASH_TIME // shakes without the white flash
        burst(centre(node).x, centre(node).y - 2, PARTICLES[node.kind], 3)
      }
    }
    for (const p of particles) {
      p.vy += p.gravity * dt
      p.x += p.vx * dt
      p.y += p.vy * dt
      p.life -= dt
    }
    particles = particles.filter((p) => p.life > 0)
    for (const p of popups) p.age += dt
    popups = popups.filter((p) => p.age < 0.9)

    draw()
    frameId = requestAnimationFrame(frame)
  }

  const observer = new ResizeObserver(resize)
  // moving between screens can change the pixel ratio without changing the CSS size
  let density: MediaQueryList | null = null
  function watchDensity(): void {
    density = window.matchMedia(`(resolution: ${window.devicePixelRatio}dppx)`)
    density.addEventListener('change', onDensity, { once: true })
  }
  function onDensity(): void {
    resize()
    watchDensity()
  }
  const listeners: [EventTarget, string, EventListener][] = [
    [canvas, 'pointerdown', onDown as EventListener],
    [canvas, 'pointermove', onMove as EventListener],
    [canvas, 'pointerup', onUp as EventListener],
    [canvas, 'pointercancel', onUp as EventListener],
    [canvas, 'lostpointercapture', onUp as EventListener],
    [canvas, 'contextmenu', noMenu],
    [canvas, 'pointerleave', onLeave],
    [canvas, 'wheel', onWheel as EventListener],
    [window, 'blur', onBlur],
  ]

  return {
    /** Starts active fishing cast at a water tile adjacent to the avatar. */
    startFishing(x: number, y: number, biome: FishingBiome, useBait: boolean): void {
      const rodTier = save.tools.fishing_rod ?? 0
      if (rodTier < 1) return
      const nearPartner =
        !!partner &&
        Math.hypot(partner.x - world.avatar.x, partner.y - world.avatar.y) <= FISHING_TIMING.partnerRange
      if (x !== world.avatar.x) world.avatar.facing = x > world.avatar.x ? 1 : -1
      fishing.cast({
        target: { x, y },
        biome,
        rodTier,
        useBait,
        isNight: currentPhase() === 'night',
        together: !!save.shared?.together,
        nearPartner,
      })
      sfxCast()
      burst(x * TILE + 8, y * TILE + 8, [PALETTE.W, PALETTE.T], 8)
    },
    cancelFishing: () => fishing.cancel(),
    reveal,
    loot,
    celebrate,
    /** Green glints over fertilized growth. */
    sparkle: (at: Point) => burst(at.x * TILE + 8, at.y * TILE + 8, [PALETTE.L, PALETTE.G, PALETTE.W], 18),
    /** The animal a tap walked up to, as it stands now. */
    animal: (id: string) => world.herd.actors.find((a) => a.id === id),
    cascade(plots: string[]): void {
      puffs.push(...plots.map((plot, i) => ({ plot, at: time + i * 0.15 })))
    },
    /** Fast travel to a repaired waystone. */
    travel(id: string): void {
      const poi = poiById(id)
      if (!poi || !world.teleport(poi)) return
      recenter()
      celebrate(poi)
    },
    recenter,
    /** The Exit to Island button. */
    leaveCabin: () => go('island'),
    /** Centres the camera on a tile, for the minimap. */
    lookAtTile: (x: number, y: number) => lookAt((x + 0.5) * TILE, (y + 0.5) * TILE),
    /** What the minimap draws over the land, all in tiles. */
    overview: () => ({
      view: {
        x: -offX / (TILE * scale),
        y: -offY / (TILE * scale),
        width: canvas.width / (TILE * scale),
        height: canvas.height / (TILE * scale),
      },
      me: { x: world.avatar.x, y: world.avatar.y },
      partner: partner && { x: partner.x, y: partner.y },
      geode: world.geode,
    }),
    clearSelection(): void {
      selected = null
    },
    setPlacement(next: Placement | null): void {
      // the HUD calls this on every save; outside placement it must not drop a selected plot
      if (!next && !placement) return
      if (next && !placement) world.cancel()
      placement = next
      placeable = null
      selected = null
      hovered = null
    },
    start(): void {
      if (frameId) return
      for (const [target, type, fn] of listeners) {
        target.addEventListener(type, fn, { passive: false })
      }
      observer.observe(canvas.parentElement!)
      watchDensity()
      sync(true)
      resize()
      last = performance.now()
      frameId = requestAnimationFrame(frame)
    },
    stop(): void {
      stopRadio()
      setScene('island') // the next engine starts outdoors
      cancelAnimationFrame(frameId)
      frameId = 0
      observer.disconnect()
      density?.removeEventListener('change', onDensity)
      for (const [target, type, fn] of listeners) target.removeEventListener(type, fn)
    },
  }
}
