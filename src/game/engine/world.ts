/** Island rules: walking, auto-harvest, visiting structures, respawn and the critical ring. No DOM. */
import {
  CABIN_ITEMS,
  CLEARED_NODES,
  CROPS,
  FISH_NODES,
  isExhaustible,
  ITEMS,
  NODE_DROP,
  NODE_TOOL,
  nodeHp,
  PIER_YIELD,
  SHORE_YIELD,
  STATION_SPOTS,
  TOOL_STATS,
  type Resource,
  type StationId,
  type ToolId,
} from '../config/economy.ts'
import { ANIMALS, CAN_CHARGES } from '../config/farming.ts'
import { animalsOf, farmAction, produce, isBaby, type Held } from '../state/farm.ts'
import { Herd, type Ground } from './animalAI.ts'
import {
  GRID,
  poiAt,
  POIS,
  poiTiles,
  SPAWN,
  tileAt,
  tiles,
  type NodeKind,
  type Poi,
  type Point,
} from '../config/mapLayout.ts'
import { FOG_NEIGHBOURS } from '../../assets/spriteBaker.ts'
import { isRoomFloor, ROOM_ENTRY, roomKey } from '../config/cabinLayout.ts'
import {
  cabinItemAt,
  cabinTiles,
  doorstep,
  footprint,
  isUnlocked,
  siteTiles,
  tileKey,
  type Furnished,
  type Placed,
  type Planted,
  type SaveData,
} from '../state/rules.ts'
import type { Scene } from '../state/scene.ts'

export const TILE = 16
export const NODE_HP = 5
export const SWING_INTERVAL = 0.6
export const WALK_SPEED = 3.5 // tiles per second
export const RESPAWN_MIN = 8
export const RESPAWN_MAX = 15
export const CRIT_EVERY = 4
export const CRIT_YIELD = 3
export const RING = { duration: 1.2, start: 22, end: 3, target: 8, tolerance: 2.5, grace: 0.2 }
const RING_REACH = 24 // logical px from the node centre that still counts as tapping the ring

export interface NodeState extends Point {
  kind: NodeKind
  hp: number
  respawnIn: number
  /** seconds since the last hit, drives the flash and shake */
  hitAge: number
  /** the repaired pier's fishing spot */
  rich?: boolean
  /** set on planted crops: when they went in and when they can be harvested */
  plantedAt?: number
  matureAt?: number
}

export const isMature = (node: NodeState): boolean => !node.matureAt || Date.now() >= node.matureAt

const freshNode = (kind: NodeKind, x: number, y: number): NodeState => ({
  x,
  y,
  kind,
  hp: nodeHp(kind, x, y),
  respawnIn: 0,
  hitAge: 99,
})

export interface Avatar extends Point {
  path: Point[]
  facing: 1 | -1
  walkTime: number
  swingAge: number
  cooldown: number
}

/** Something the avatar walks up to before it does anything. */
export type Visit =
  | 'chest'
  | 'sign'
  | 'geode'
  | StationId
  | `poi:${string}`
  /** the cabin door from outside, the doormat and the radio from inside */
  | 'cabin'
  | 'doormat'
  | 'radio'
  /** a fished-out spot, with Fish Fry in hand */
  | `restock:${number},${number}`
  /** farm work on a tile with whatever is in hand */
  | `chore:${number},${number}`
  | `animal:${string}`

export type WorldEvent =
  | { type: 'hit'; node: NodeState; amount: number; crit: boolean }
  | { type: 'break' | 'ring' | 'miss' | 'respawn'; node: NodeState }
  | { type: 'arrive'; target: Visit }
  | { type: 'herded'; moves: { id: string; x: number; y: number }[] }

type Intent =
  /** total is the longest estimate seen, so the progress bar never runs backwards */
  | { kind: 'harvest'; node: NodeState; total: number }
  /** at lists every tile of the thing visited; reach is 0 to stand on it, 1 to stand beside it */
  | { kind: 'visit'; target: Visit; at: Point[]; reach: 0 | 1 }

const distance = (a: Point, b: Point) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y)

export const ringRadius = (age: number): number =>
  RING.start - ((RING.start - RING.end) * age) / RING.duration

/**
 * For every locked tile, how many tiles (Chebyshev, at most 3) to the nearest open one; open
 * tiles are 0. `edges` gets, for each open tile, a bit per locked neighbour (FOG_NEIGHBOURS).
 */
export function fogField(
  isOpen: (x: number, y: number) => boolean,
  depth: Uint8Array,
  edges: Uint8Array,
): void {
  for (let y = 0; y < GRID; y++) {
    for (let x = 0; x < GRID; x++) {
      const i = y * GRID + x
      const open = isOpen(x, y)
      depth[i] = open ? 0 : 3
      edges[i] = 0
      if (open) {
        FOG_NEIGHBOURS.forEach(([ox, oy], bit) => {
          const nx = x + ox
          const ny = y + oy
          if (nx >= 0 && ny >= 0 && nx < GRID && ny < GRID && !isOpen(nx, ny)) edges[i] |= 1 << bit
        })
        continue
      }
      for (let dy = -2; dy <= 2; dy++) {
        for (let dx = -2; dx <= 2; dx++) {
          if (isOpen(x + dx, y + dy)) depth[i] = Math.min(depth[i], Math.max(Math.abs(dx), Math.abs(dy)))
        }
      }
    }
  }
}

/** Standing near your partner widens the critical window by this much. */
export const PROXIMITY_BONUS = 1.3

export const ringAligned = (age: number, wide = false): boolean =>
  Math.abs(ringRadius(age) - RING.target) <= RING.tolerance * (wide ? PROXIMITY_BONUS : 1)

export type CanWalk = (x: number, y: number) => boolean

/** Breadth-first search over walkable tiles. Returns the steps after `from`, or null. */
export function findPath(
  from: Point,
  isGoal: (p: Point) => boolean,
  canWalk: CanWalk,
): Point[] | null {
  // each entry remembers where it was reached from; the path is only built for the winner
  const queue: (Point & { back: number })[] = [{ x: from.x, y: from.y, back: -1 }]
  const seen = new Set([`${from.x},${from.y}`])
  for (let i = 0; i < queue.length; i++) {
    const here = queue[i]
    if (isGoal(here)) {
      const path: Point[] = []
      for (let at = here; at.back >= 0; at = queue[at.back]) path.unshift({ x: at.x, y: at.y })
      return path
    }
    for (const [dx, dy] of [[0, 1], [1, 0], [-1, 0], [0, -1]]) {
      const x = here.x + dx
      const y = here.y + dy
      const key = `${x},${y}`
      if (seen.has(key) || !canWalk(x, y)) continue
      seen.add(key)
      queue.push({ x, y, back: i })
    }
  }
  return null
}

export class World {
  nodes: NodeState[] = tiles.flatMap((t) => (t.node ? [freshNode(t.node, t.x, t.y)] : []))
  readonly avatar: Avatar = {
    ...SPAWN,
    path: [],
    facing: 1,
    walkTime: 0,
    swingAge: 99,
    cooldown: 0,
  }
  private byTile = new Map(this.nodes.map((n) => [tileKey(n.x, n.y), n]))
  ring: { node: NodeState; age: number } | null = null
  /** the partner is within two tiles */
  ringWide = false
  /** tile of a live co-op geode */
  geode: Point | null = null

  scene: Scene = 'island'
  private cabin: Point | null = null
  private furniture: Furnished[] = []
  /** room tiles taken by furniture that cannot be walked over */
  private roomBlocked = new Set<string>()
  private plots = new Set<string>()
  private blocked = new Set<string>()
  /** water tiles a repaired bridge has made walkable */
  private bridged = new Set<string>()
  private looted = new Set<string>()
  private repaired = new Set<string>()
  private stations: Placed[] = []
  /** tile keys the save says are felled, mined or fished out */
  private depleted = new Set<string>()
  private fry = 0
  private tools: Record<ToolId, number> = { axe: 1, pickaxe: 1 }
  /** fractions left over from 1.5x yields, paid out on a later hit */
  private carry: Partial<Record<Resource, number>> = {}
  private intent: Intent | null = null
  private swings = 0
  private events: WorldEvent[] = []
  private random: () => number
  readonly herd: Herd
  held: Held = null
  /** charges left in the watering can */
  water = CAN_CHARGES
  private gates = new Map<string, Point>()
  /** the whole save, for farm chores; null in tests that set only part of it */
  private save: SaveData | null = null

  constructor(random: () => number = Math.random) {
    this.random = random
    this.herd = new Herd(random)
  }

  setProgress(progress: {
    plots: string[]
    tools: Record<ToolId, number>
    placedStructures?: Placed[]
    placedDecor?: Placed[]
    lootedPois?: string[]
    repairedPois?: string[]
    cabin?: Point | null
    cabinDecor?: Furnished[]
    depleted?: string[]
    planted?: Planted[]
    inventory?: { fishFry: number }
  }): void {
    this.fry = progress.inventory?.fishFry ?? 0
    this.cabin = progress.cabin ?? null
    this.furniture = progress.cabinDecor ?? []
    this.roomBlocked = new Set(
      this.furniture.flatMap(({ id, x, y, rot }) =>
        CABIN_ITEMS[id].layer === 'floor' ? footprint(id, x, y, rot).map((t) => tileKey(t.x, t.y)) : [],
      ),
    )
    this.looted = new Set(progress.lootedPois)
    this.repaired = new Set(progress.repairedPois)
    this.bridged.clear()
    for (const poi of POIS) {
      if (!this.repaired.has(poi.id)) continue
      if (poi.kind === 'bridge') for (const t of poiTiles(poi)) this.bridged.add(tileKey(t.x, t.y))
      const { spot } = poi
      if (spot && !this.nodeAt(spot.x, spot.y)) {
        this.addNode({ ...freshNode('tide_pool', spot.x, spot.y), rich: true })
      }
    }
    this.syncNodes(progress.depleted ?? [], progress.planted ?? [])
    this.plots = new Set(progress.plots)
    this.tools = progress.tools
    this.stations = progress.placedStructures ?? []
    this.blocked = new Set(
      [...this.stations, ...(progress.placedDecor ?? [])]
        .filter((item) => !ITEMS[item.id].walkable)
        .map((item) => tileKey(item.x, item.y)),
    )
    for (const t of this.cabin ? cabinTiles(this.cabin) : []) this.blocked.add(tileKey(t.x, t.y))
    this.gates = new Map(
      (progress.placedDecor ?? []).filter((p) => p.id === 'fence_gate').map((p) => [tileKey(p.x, p.y), p]),
    )
    const full = progress as SaveData
    this.save = full.farmlandTiles ? full : null
    if (this.save) this.herd.sync(animalsOf(this.save))
  }

  /** What the animals walk on. Fences and solid things stop them; gates stop all but a follower. */
  get ground(): Ground {
    return {
      canWalk: (x, y, following, isOpen) =>
        this.canWalk(x, y) && (!this.gates.has(tileKey(x, y)) || (following && isOpen(x, y))),
      isGate: (x, y) => this.gates.has(tileKey(x, y)),
      gates: [...this.gates.values()],
      player: this.avatar,
    }
  }

  /** An animal here that would take what is in hand or has something to give. */
  private animalAt(x: number, y: number) {
    if (!this.save) return undefined
    const now = Date.now()
    const food = this.held as Resource
    // followers can share a tile, so look past one that has just eaten
    return this.herd.actors.find((actor) => {
      if (Math.round(actor.x) !== x || Math.round(actor.y) !== y) return false
      const { record } = actor
      const hungry =
        (ANIMALS[actor.kind].foods as string[]).includes(food) &&
        this.save!.inventory[food] > 0 &&
        !isBaby(record, now) &&
        record.love <= now
      return hungry || produce(record, now) > 0
    })
  }

  private choreAt(x: number, y: number) {
    const chore = this.save && farmAction(this.save, this.held, x, y, Date.now())
    if (!chore) return null
    // a full can needs no water, an empty one has none to give
    if (chore.type === 'refill') return this.water >= CAN_CHARGES ? null : chore
    return chore.op === 'water' && this.water <= 0 ? null : chore
  }

  /** Farm work that wins over opening the emote wheel on your own tile. Tilling does not. */
  busyAt(x: number, y: number): boolean {
    const chore = this.choreAt(x, y)
    return !!this.animalAt(x, y) || (!!chore && !(chore.type === 'farm' && chore.op === 'till'))
  }

  private visitAnimal(x: number, y: number): boolean {
    const actor = this.animalAt(x, y)
    if (!actor) return false
    // it stops at the end of the step it is taking
    const at = actor.path[0] ?? { x: Math.round(actor.x), y: Math.round(actor.y) }
    this.visit(`animal:${actor.id}`, [{ x: at.x, y: at.y }], 1)
    return true
  }

  /** Walks up to a tile that has farm work for whatever is in hand. */
  private visitChore(x: number, y: number): boolean {
    if (!this.choreAt(x, y)) return false
    this.visit(`chore:${x},${y}`, [{ x, y }], 1)
    return true
  }

  private addNode(node: NodeState): void {
    this.removeNode(tileKey(node.x, node.y))
    this.nodes.push(node)
    this.byTile.set(tileKey(node.x, node.y), node)
  }

  private removeNode(key: string): void {
    const old = this.byTile.get(key)
    if (!old) return
    old.hp = 0
    this.nodes.splice(this.nodes.indexOf(old), 1)
    this.byTile.delete(key)
  }

  /**
   * Applies only what changed in the save: a node broken a moment ago must not come back while the
   * save that records it is still on its way.
   */
  private syncNodes(depleted: string[], planted: Planted[]): void {
    const now = new Set(depleted)
    const crops = new Map(planted.map((p) => [tileKey(p.x, p.y), p]))
    for (const node of this.nodes.filter((n) => n.plantedAt !== undefined)) {
      const key = tileKey(node.x, node.y)
      if (crops.get(key)?.at === node.plantedAt) continue
      this.removeNode(key)
      const kind = tileAt(node.x, node.y)?.node
      if (kind) this.addNode({ ...freshNode(kind, node.x, node.y), hp: now.has(key) ? 0 : nodeHp(kind, node.x, node.y) })
    }
    for (const [key, { x, y, kind, at }] of crops) {
      if (this.byTile.get(key)?.plantedAt === at) continue
      this.addNode({ ...freshNode(kind, x, y), plantedAt: at, matureAt: at + CROPS[kind].seconds * 1000 })
    }
    for (const node of this.nodes) {
      const key = tileKey(node.x, node.y)
      if (node.plantedAt !== undefined || !isExhaustible(node.kind)) continue
      if (now.has(key)) node.hp = 0
      else if (this.depleted.has(key)) node.hp = nodeHp(node.kind, node.x, node.y)
    }
    this.depleted = now
    if (this.ring && this.ring.node.hp <= 0) this.ring = null
  }

  /** A felled tree or mined boulder leaves open land; stumps, rubble and empty pools stay. */
  private standing(x: number, y: number): boolean {
    const node = this.nodeAt(x, y)
    return !!node && (node.hp > 0 || !CLEARED_NODES.includes(node.kind))
  }

  /** Where the Harvest Chest stands now. */
  get chest(): Point {
    return this.stations.find((p) => p.id === 'harvest_chest') ?? STATION_SPOTS.harvest_chest
  }

  /** The water tile being cast into, if any. */
  get casting(): NodeState | null {
    return this.intent?.kind === 'harvest' && this.intent.node.kind === 'shore' ? this.intent.node : null
  }

  /** Open water beside dry land, or a fished-out spot. */
  private canCast(x: number, y: number): boolean {
    const node = this.nodeAt(x, y)
    if (node) return FISH_NODES.includes(node.kind) && node.hp <= 0
    return (
      this.isWater(x, y) &&
      !poiAt(x, y) &&
      [[0, 1], [1, 0], [-1, 0], [0, -1]].some(([dx, dy]) => this.isLand(x + dx, y + dy))
    )
  }

  canWalkRoom: CanWalk = (x, y) => isRoomFloor(x, y) && !this.roomBlocked.has(tileKey(x, y))

  /** Steps inside. */
  enter(): void {
    this.cancel()
    this.scene = 'cabin'
    Object.assign(this.avatar, ROOM_ENTRY, { path: [] })
  }

  /** Back outside, in front of the door. */
  leave(): void {
    this.cancel()
    this.scene = 'island'
    Object.assign(this.avatar, this.cabin ? doorstep(this.cabin) : SPAWN, { path: [] })
  }

  isOpen = (x: number, y: number): boolean => isUnlocked(this.plots, x, y)

  /** Open dry land with nothing standing on it. */
  canWalk: CanWalk = (x, y) => {
    const tile = tileAt(x, y)
    return (
      !!tile &&
      this.isOpen(x, y) &&
      !this.standing(x, y) &&
      !this.isWater(x, y) &&
      // caches and structures stand in the way; a bridge is the way
      (this.bridged.has(tileKey(x, y)) || !poiAt(x, y)) &&
      !this.blocked.has(tileKey(x, y)) &&
      !siteTiles.some((p) => p.x === x && p.y === y)
    )
  }

  private isWater(x: number, y: number): boolean {
    return !!tileAt(x, y)?.terrain.startsWith('water') && !this.bridged.has(tileKey(x, y))
  }

  private isLand: CanWalk = (x, y) => !!tileAt(x, y) && this.isOpen(x, y) && !this.isWater(x, y)

  /** The cache or structure on a tile that still has something to say. */
  private visitablePoi(x: number, y: number): Poi | undefined {
    const poi = poiAt(x, y)
    if (!poi || this.looted.has(poi.id)) return undefined
    return poi.kind === 'bridge' && this.repaired.has(poi.id) ? undefined : poi
  }

  /** Jumps to a free tile beside a POI. */
  teleport(poi: Poi): boolean {
    const spot = [[0, 1], [-1, 0], [1, 0], [0, -1]]
      .map(([dx, dy]) => ({ x: poi.x + dx, y: poi.y + dy }))
      .find((p) => this.canWalk(p.x, p.y))
    if (!spot) return false
    this.cancel()
    Object.assign(this.avatar, spot, { path: [] })
    return true
  }

  /**
   * Path to a free tile matching the goal. Nodes and props can wall off whole strips of the map,
   * so when there is no clear way round, islanders squeeze past them.
   */
  route(
    from: Point,
    isGoal: (p: Point) => boolean,
    canWalk: CanWalk = this.canWalk,
    isLand: CanWalk = this.isLand,
  ): Point[] | null {
    const stand = (p: Point) => isGoal(p) && canWalk(p.x, p.y)
    return (
      findPath(from, stand, canWalk) ??
      findPath(from, stand, isLand) ??
      // last resort: perch on the neighbouring prop or node when it is the only way to reach
      findPath(from, isGoal, isLand)
    )
  }

  nodeAt(x: number, y: number): NodeState | undefined {
    return this.byTile.get(tileKey(x, y))
  }

  /** The chest, signboard, station, POI or geode on a tile. */
  visitAt(x: number, y: number): Visit | undefined {
    if (this.geode?.x === x && this.geode.y === y) return 'geode'
    if (this.cabin && cabinTiles(this.cabin).some((t) => t.x === x && t.y === y)) return 'cabin'
    const poi = this.visitablePoi(x, y)
    if (poi) return `poi:${poi.id}`
    const id = this.stations.find((p) => p.x === x && p.y === y)?.id
    if (id === 'signboard') return 'sign'
    if (id === 'harvest_chest') return 'chest'
    return id === 'sawmill' || id === 'kiln' || id === 'workbench' ? id : undefined
  }

  /** Whether a press here belongs to the open critical ring. */
  onRing(px: number, py: number): boolean {
    if (!this.ring) return false
    const { x, y } = this.ring.node
    return Math.hypot(px - (x + 0.5) * TILE, py - (y + 0.5) * TILE) <= RING_REACH
  }

  /** A tap inside the cabin, at a position in logical pixels from the room's top-left tile. */
  private pressRoom(px: number, py: number): void {
    const x = Math.floor(px / TILE)
    const y = Math.floor(py / TILE)
    this.cancel()
    if (roomKey(x, y) === undefined) return
    const item = cabinItemAt({ cabinDecor: this.furniture } as SaveData, x, y)
    if (roomKey(x, y) === 'm') {
      this.visit('doormat', [{ x, y }], 0)
    } else if (item?.id === 'retro_radio') {
      this.visit('radio', [{ x, y }], 1)
    } else {
      const open = this.canWalkRoom(x, y)
      this.walkTo((p) => (open ? p.x === x && p.y === y : distance(p, { x, y }) === 1))
    }
  }

  private visit(target: Visit, at: Point[], reach: 0 | 1): void {
    this.intent = { kind: 'visit', target, at, reach }
    this.walkTo((p) => at.some((t) => distance(p, t) === reach) && (!reach || !at.some((t) => distance(p, t) === 0)))
  }

  /** A tap at a position in logical pixels (grid origin top-left). */
  press(px: number, py: number): void {
    if (this.scene === 'cabin') return this.pressRoom(px, py)
    if (this.onRing(px, py)) return this.pressRing()

    const x = Math.floor(px / TILE)
    const y = Math.floor(py / TILE)
    const node = this.isOpen(x, y) ? this.nodeAt(x, y) : undefined
    const harvest = node && node.hp > 0 && isMature(node)
    // tapping the node already being harvested changes nothing
    if (harvest && this.intent?.kind === 'harvest' && this.intent.node === node) return
    if (this.casting?.x === x && this.casting.y === y) return

    this.cancel()
    if (!this.isOpen(x, y)) return // fog and open ocean are handled by the plot popover
    const target = this.visitAt(x, y)
    if (target !== 'geode' && (this.visitAnimal(x, y) || this.visitChore(x, y))) return
    if (harvest) {
      this.intent = { kind: 'harvest', node, total: 0 }
      this.walkTo((p) => distance(p, node) === 1)
    } else if (target === 'cabin') {
      this.visit(target, [doorstep(this.cabin!)], 0)
    } else if (node && node.hp <= 0 && FISH_NODES.includes(node.kind) && this.fry > 0) {
      this.visit(`restock:${x},${y}`, [{ x, y }], 1)
    } else if (this.canCast(x, y)) {
      const shore = freshNode('shore', x, y)
      this.intent = { kind: 'harvest', node: shore, total: 0 }
      this.walkTo((p) => distance(p, shore) === 1)
    } else if (target) {
      const poi = target.startsWith('poi:') ? poiAt(x, y) : undefined
      this.visit(target, poi ? poiTiles(poi) : [{ x, y }], 1)
    } else {
      const open = this.canWalk(x, y)
      this.walkTo((p) => (open ? p.x === x && p.y === y : distance(p, { x, y }) === 1))
    }
  }

  cancel(): void {
    this.intent = null
    this.ring = null
  }

  /** How long until the harvested node falls, assuming open rings are left to expire. */
  harvestProgress(): { fill: number; seconds: number } | null {
    const intent = this.intent
    if (intent?.kind !== 'harvest' || this.avatar.path.length || intent.node.hp <= 0) return null
    const seconds = this.timeLeft(intent.node)
    intent.total = Math.max(intent.total, seconds)
    return { seconds, fill: intent.total ? 1 - seconds / intent.total : 1 }
  }

  private statsFor(node: NodeState) {
    const tool = NODE_TOOL[node.kind]
    return TOOL_STATS[tool ? this.tools[tool] - 1 : 0]
  }

  private timeLeft(node: NodeState): number {
    const { damage } = this.statsFor(node)
    const ringLeft = this.ring ? RING.duration - this.ring.age : 0
    let seconds = Math.max(this.avatar.cooldown, ringLeft)
    let swings = this.swings
    for (let hp = node.hp - damage; hp > 0; hp -= damage) {
      swings += 1
      const ring = swings >= CRIT_EVERY
      if (ring) swings = 0
      seconds += ring ? Math.max(SWING_INTERVAL, RING.duration) : SWING_INTERVAL
    }
    return seconds
  }

  /**
   * @param dt clamped frame time for movement and animation
   * @param elapsed real frame time, so respawns keep pace after a background tab
   * @returns events since the previous update
   */
  update(dt: number, elapsed: number = dt): WorldEvent[] {
    for (const node of this.nodes) {
      node.hitAge += dt
      if (node.hp > 0 || isExhaustible(node.kind)) continue
      node.respawnIn -= elapsed
      if (node.respawnIn <= 0) {
        node.hp = nodeHp(node.kind, node.x, node.y)
        this.events.push({ type: 'respawn', node })
      }
    }

    if (this.casting) this.casting.hitAge += dt
    const avatar = this.avatar
    avatar.swingAge += dt
    avatar.cooldown = Math.max(0, avatar.cooldown - dt)
    if (this.ring) {
      this.ring.age += dt
      if (this.ring.age >= RING.duration) this.ring = null
    }

    this.move(dt)
    if (avatar.path.length === 0) this.work()
    if (this.scene === 'island') {
      const visiting = this.intent?.kind === 'visit' ? this.intent.target : ''
      const paused = visiting.startsWith('animal:') ? visiting.slice(7) : undefined
      const moves = this.herd.step(dt, this.ground, this.held, paused)
      if (moves.length) this.events.push({ type: 'herded', moves })
    }

    return this.events.splice(0)
  }

  private walkTo(isGoal: (p: Point) => boolean): void {
    const avatar = this.avatar
    // Mid-step, finish the current step first so the avatar never cuts a corner
    const next = avatar.path[0]
    const from = next ?? { x: Math.round(avatar.x), y: Math.round(avatar.y) }
    const path =
      this.scene === 'cabin'
        ? this.route(from, isGoal, this.canWalkRoom, isRoomFloor)
        : this.route(from, isGoal)
    if (path) avatar.path = next ? [next, ...path] : path
  }

  private move(dt: number): void {
    const avatar = this.avatar
    let budget = WALK_SPEED * dt
    avatar.walkTime = avatar.path.length ? avatar.walkTime + dt : 0
    while (budget > 0 && avatar.path.length) {
      const next = avatar.path[0]
      const gap = distance(avatar, next)
      if (next.x !== avatar.x) avatar.facing = next.x > avatar.x ? 1 : -1
      if (gap <= budget) {
        avatar.x = next.x
        avatar.y = next.y
        avatar.path.shift()
        budget -= gap
      } else {
        avatar.x += Math.sign(next.x - avatar.x) * budget
        avatar.y += Math.sign(next.y - avatar.y) * budget
        budget = 0
      }
    }
  }

  private work(): void {
    const intent = this.intent
    if (!intent) return
    const targets = intent.kind === 'harvest' ? [intent.node] : intent.at
    const reach = intent.kind === 'visit' ? intent.reach : 1
    const target = targets.find((t) => distance(this.avatar, t) === reach)
    // no way there, or the node is gone
    if (!target || (intent.kind === 'harvest' && intent.node.hp <= 0)) {
      this.intent = null
      return
    }
    if (target.x !== this.avatar.x) this.avatar.facing = target.x > this.avatar.x ? 1 : -1
    if (intent.kind === 'visit') {
      this.intent = null
      this.events.push({ type: 'arrive', target: intent.target })
    } else if (this.avatar.cooldown === 0 && !this.ring) {
      // auto-swing waits while a ring is open so its timing stays readable
      this.swing(intent.node, false)
    }
  }

  private pressRing(): void {
    const { node, age } = this.ring!
    if (age < RING.grace) return // swallow accidental double taps
    this.ring = null
    if (ringAligned(age, this.ringWide)) this.swing(node, true)
    else this.events.push({ type: 'miss', node })
  }

  private swing(node: NodeState, crit: boolean): void {
    this.avatar.swingAge = 0
    this.avatar.cooldown = SWING_INTERVAL
    const stats = this.statsFor(node)
    const dealt = Math.min(node.hp, stats.damage)
    const resource = NODE_DROP[node.kind]
    const bonus = (crit ? CRIT_YIELD : 1) * (node.rich ? PIER_YIELD : 1)
    const share = node.kind === 'shore' ? SHORE_YIELD : stats.yield
    const owed = (this.carry[resource] ?? 0) + dealt * share * bonus
    const amount = Math.floor(owed)
    this.carry[resource] = owed - amount
    node.hp -= dealt
    node.hitAge = 0
    this.events.push({ type: 'hit', node, crit, amount })

    if (!crit) this.swings += 1
    // the sea never runs out
    if (node.kind === 'shore' && node.hp <= 0) node.hp = NODE_HP
    if (node.hp <= 0) {
      node.respawnIn = RESPAWN_MIN + this.random() * (RESPAWN_MAX - RESPAWN_MIN)
      this.ring = null
      this.intent = null
      this.events.push({ type: 'break', node })
    } else if (this.swings >= CRIT_EVERY) {
      // If the 4th swing broke a node, the ring carries over to the next swing
      this.swings = 0
      this.ring = { node, age: 0 }
      this.events.push({ type: 'ring', node })
    }
  }
}
