/**
 * Animals on screen: wandering, following food and passing gates. Each device moves its own; only
 * the tile a led animal comes to rest on is saved. No DOM.
 */
import { ANIMALS, FOLLOW_RANGE, type AnimalKind } from '../config/farming.ts'
import type { Resource } from '../config/economy.ts'
import type { Point } from '../config/mapLayout.ts'
import { isBaby, type Animal, type Held } from '../state/farm.ts'
import { findPath, type CanWalk } from './world.ts'

const WANDER_SPEED = 1.1 // tiles per second
const FOLLOW_SPEED = 2.8
/** how far from home a wandering animal strays */
const STRAY = 2
/** an interested animal keeps up until the food is this far away */
const LOSE = FOLLOW_RANGE + 3
const REPATH = 0.4
/** searching stays near the animal, so an unreachable player costs little */
const SEARCH = 12
/** a gate swings shut this long after the last one has passed */
const GATE_DELAY = 2.5
const GATE_SPEED = 5 // swings per second

export interface AnimalActor extends Point {
  id: string
  kind: AnimalKind
  record: Animal
  home: Point
  /** the saved tile last seen, so only a real change moves the animal */
  saved: Point
  path: Point[]
  facing: 1 | -1
  walkTime: number
  timer: number
  following: boolean
  /** has followed food since it last came to rest */
  led: boolean
}

export interface Ground {
  /** open for an animal; only one that is following may use an open gate */
  canWalk: (x: number, y: number, following: boolean, isOpen: (x: number, y: number) => boolean) => boolean
  isGate: (x: number, y: number) => boolean
  gates: Point[]
  player: Point
}

const key = (x: number, y: number) => `${x},${y}`
const tileOf = (p: Point): Point => ({ x: Math.round(p.x), y: Math.round(p.y) })
const reach = (a: Point, b: Point) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y))
const steps = (a: Point, b: Point) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y)
const NEIGHBOURS = [[0, 1], [1, 0], [-1, 0], [0, -1]] as const

export class Herd {
  actors: AnimalActor[] = []
  /** per gate tile: seconds left open, and how far the door has swung (0..1) */
  private doors = new Map<string, { left: number; swing: number }>()
  private random: () => number

  constructor(random: () => number = Math.random) {
    this.random = random
  }

  /** Matches the actors to the save: new ones appear, gone ones leave, moved ones jump. */
  sync(records: Record<string, Animal>): void {
    const known = new Map(this.actors.map((a) => [a.id, a]))
    this.actors = Object.entries(records).map(([id, record]) => {
      const saved = { x: record.x, y: record.y }
      const actor = known.get(id)
      if (!actor) {
        const timer = this.random() * 3
        return {
          id, kind: record.kind, record, ...saved, home: saved, saved,
          path: [], facing: 1, walkTime: 0, timer, following: false, led: false,
        }
      }
      actor.record = record
      if (actor.saved.x !== saved.x || actor.saved.y !== saved.y) {
        actor.saved = saved
        if (!actor.following) {
          actor.home = saved
          if (steps(actor, saved) > STRAY) Object.assign(actor, saved, { path: [] })
        }
      }
      return actor
    })
  }

  at(x: number, y: number): AnimalActor | undefined {
    return this.actors.find((a) => Math.round(a.x) === x && Math.round(a.y) === y)
  }

  /** 0 shut, 1 wide open. */
  gateSwing(x: number, y: number): number {
    return this.doors.get(key(x, y))?.swing ?? 0
  }

  private moveDoors(dt: number, ground: Ground): void {
    for (const gate of ground.gates) {
      const id = key(gate.x, gate.y)
      const door = this.doors.get(id) ?? { left: 0, swing: 0 }
      this.doors.set(id, door)
      const passing =
        steps(ground.player, gate) <= 1.2 || this.actors.some((a) => a.following && steps(a, gate) < 0.9)
      door.left = passing ? GATE_DELAY : Math.max(0, door.left - dt)
      const target = door.left > 0 ? 1 : 0
      door.swing += Math.max(-dt * GATE_SPEED, Math.min(dt * GATE_SPEED, target - door.swing))
    }
  }

  /**
   * @param paused the animal the player is walking up to
   * @returns animals that have just come to rest somewhere new
   */
  step(dt: number, ground: Ground, held: Held, paused?: string): { id: string; x: number; y: number }[] {
    this.moveDoors(dt, ground)
    const open = (x: number, y: number) => (this.doors.get(key(x, y))?.left ?? 0) > 0
    const player = tileOf(ground.player)
    const rested: { id: string; x: number; y: number }[] = []

    for (const actor of this.actors) {
      const lured =
        !!held &&
        (ANIMALS[actor.kind].foods as Resource[]).includes(held as Resource) &&
        reach(actor, player) <= (actor.following ? LOSE : FOLLOW_RANGE)
      actor.following = lured
      actor.timer -= dt
      const canWalk: CanWalk = (x, y) => ground.canWalk(x, y, actor.following, open)

      if (actor.id === paused) {
        actor.path.length = Math.min(actor.path.length, 1)
      } else if (lured && actor.timer <= 0) {
        actor.timer = REPATH
        const from = actor.path[0] ?? tileOf(actor)
        // followers spread out round the player rather than pile onto one tile
        const taken = new Set(
          this.actors
            .filter((o) => o !== actor && o.following)
            .map((o) => {
              const end = o.path.at(-1) ?? tileOf(o)
              return key(end.x, end.y)
            }),
        )
        // never stop in a gateway: an animal left there would stray out either side
        const near = (most: number) => (p: Point) =>
          steps(p, player) >= 1 && steps(p, player) <= most && !taken.has(key(p.x, p.y)) && !ground.isGate(p.x, p.y)
        const walk: CanWalk = (x, y) => reach(from, { x, y }) <= SEARCH && canWalk(x, y)
        const path = near(1)(from) ? [] : (findPath(from, near(1), walk) ?? findPath(from, near(2), walk))
        if (path) actor.path = actor.path.length ? [from, ...path] : path
      }

      if (actor.path.length) {
        const next = actor.path[0]
        const gap = steps(actor, next)
        // a gate may have shut since the path was found
        if (gap > 0.5 && ground.isGate(next.x, next.y) && !canWalk(next.x, next.y)) {
          actor.path = []
          Object.assign(actor, tileOf(actor))
          continue
        }
        const speed = lured ? FOLLOW_SPEED : WANDER_SPEED
        const stride = Math.min(gap, speed * (isBaby(actor.record, Date.now()) ? 1.15 : 1) * dt)
        actor.walkTime += dt
        actor.led ||= lured
        if (next.x !== actor.x) actor.facing = next.x > actor.x ? 1 : -1
        actor.x += Math.sign(next.x - actor.x) * stride
        actor.y += Math.sign(next.y - actor.y) * stride
        if (gap - stride < 1e-6) {
          actor.x = next.x
          actor.y = next.y
          actor.path.shift()
        }
        continue
      }

      actor.walkTime = 0
      const here = tileOf(actor)
      if (actor.led && actor.id !== paused && (!lured || steps(here, player) <= 2)) {
        // led somewhere and now standing: that is where it lives
        actor.led = false
        if (here.x !== actor.home.x || here.y !== actor.home.y) {
          actor.home = here
          rested.push({ id: actor.id, ...here })
        }
      }
      if (!lured && actor.id !== paused && actor.timer <= 0) {
        actor.timer = 2 + this.random() * 4
        const choices = NEIGHBOURS.map(([dx, dy]) => ({ x: here.x + dx, y: here.y + dy })).filter(
          (p) => steps(p, actor.home) <= STRAY && ground.canWalk(p.x, p.y, false, open),
        )
        const next = choices[Math.floor(this.random() * choices.length)]
        if (next) actor.path = [next]
      }
    }
    return rested
  }
}
