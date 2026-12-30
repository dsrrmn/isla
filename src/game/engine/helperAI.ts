/** Cosmetic helper roaming: chest -> matching node -> chest. Loot comes from timestamps only. */
import { HELPERS, type HelperId } from '../config/economy.ts'
import type { ExtraHelperId } from '../config/extraHelpers.ts'
import { tileAt, type Point } from '../config/mapLayout.ts'
import { isMature, type NodeState, type World } from './world.ts'

export type AnyHelperId = HelperId | ExtraHelperId

const SPEED = 1.7 // tiles per second
const WORK_TIME = 2.4
const REST_TIME = 1.2
/** Helpers stay near home, so their trips stay short on the big map. */
const RANGE = 12

const beside = (a: Point) => (p: Point) => Math.abs(p.x - a.x) + Math.abs(p.y - a.y) === 1

export interface HelperActor extends Point {
  id: AnyHelperId
  path: Point[]
  facing: 1 | -1
  mode: 'rest' | 'out' | 'work' | 'back'
  timer: number
  walkTime: number
  node: NodeState | null
  /** target tile for capybara (barn/coop/animal) or fisher_cat (pool/pier/shore) */
  spot?: Point | null
  /** live status text shown in the Helpers tab */
  status?: string
  /** set true once on the frame a helper arrives at its target to begin work */
  justArrived?: boolean
}

export function createHelper(id: AnyHelperId, world: World): HelperActor {
  const { chest } = world
  const home = [[0, 1], [-1, 0], [1, 0]]
    .map(([dx, dy]) => ({ x: chest.x + dx, y: chest.y + dy }))
    .find((p) => world.canWalk(p.x, p.y)) ?? { x: chest.x, y: chest.y + 1 }
  return {
    id,
    ...home,
    path: [],
    facing: 1,
    mode: 'rest',
    timer: 0.5,
    walkTime: 0,
    node: null,
    spot: null,
    status:
      id === 'capybara'
        ? 'Tending Animals'
        : id === 'fisher_cat'
          ? 'Fishing at Pier'
          : id === 'tinker_raccoon'
            ? 'Managing Stations'
            : id === 'sprout_frog'
              ? 'Tending Crops'
              : id === 'butcher_bear'
                ? 'Checking Pens'
                : id === 'timber'
                  ? 'Gathering Wood'
                  : 'Mining Stone',
  }
}

/** Advances one helper. Returns the node while a work swing lands, for particles. */
export function stepHelper(
  helper: HelperActor,
  dt: number,
  world: World,
  random: () => number = Math.random,
): NodeState | null {
  if (helper.path.length) {
    helper.walkTime += dt
    const next = helper.path[0]
    const gap = Math.abs(next.x - helper.x) + Math.abs(next.y - helper.y)
    const stride = Math.min(gap, SPEED * dt)
    if (next.x !== helper.x) helper.facing = next.x > helper.x ? 1 : -1
    helper.x += Math.sign(next.x - helper.x) * stride
    helper.y += Math.sign(next.y - helper.y) * stride
    if (gap - stride < 1e-6) {
      Object.assign(helper, next)
      helper.path.shift()
    }
    return null
  }

  helper.walkTime = 0
  helper.justArrived = false
  // read every time: the chest can be moved at any moment
  const { chest } = world
  if (helper.mode === 'out') {
    const target = helper.node ?? helper.spot
    if (!target || !beside(target)(helper)) {
      const retry = target && world.route(helper, beside(target))
      if (retry && retry.length) {
        helper.path = retry
        return null
      }
      helper.node = null
      helper.spot = null
      helper.mode = 'rest'
      helper.timer = REST_TIME
      return null
    }
    helper.mode = 'work'
    helper.justArrived = true
    helper.timer = WORK_TIME
    if (target.x !== helper.x) {
      helper.facing = target.x > helper.x ? 1 : -1
    }
    return null
  }
  if (helper.mode === 'back') {
    // the chest may have moved while walking back
    if (!beside(chest)(helper)) {
      const path = world.route(helper, beside(chest))
      if (path?.length) {
        helper.path = path
        return null
      }
    }
    helper.mode = 'rest'
    helper.timer = REST_TIME
  }

  const before = helper.timer
  helper.timer -= dt
  if (helper.mode === 'work') {
    const node = helper.node
    if (helper.timer > 0 && (!node || node.hp > 0)) {
      // one chip every 0.6s
      return node && Math.floor(before / 0.6) !== Math.floor(helper.timer / 0.6) ? node : null
    }
    helper.spot = null
    helper.mode = 'back'
    helper.path = world.route(helper, beside(chest)) ?? []
  } else if (helper.timer <= 0) {
    if (helper.id === 'capybara') {
      const animals = world.herd.actors.filter(
        (a) => Math.abs(a.x - chest.x) <= RANGE && Math.abs(a.y - chest.y) <= RANGE,
      )
      const pick = animals[Math.floor(random() * animals.length)]
      const target = pick ? { x: Math.round(pick.x), y: Math.round(pick.y) } : chest
      const path = world.route(helper, beside(target))
      if (path) {
        helper.node = null
        helper.spot = target
        helper.status = pick ? 'Tending Animals' : 'Checking Barn & Coop'
        helper.path = path
        helper.mode = 'out'
      } else {
        helper.timer = REST_TIME
      }
      return null
    }
    if (helper.id === 'fisher_cat') {
      const pools = world.nodes.filter(
        (n) =>
          (n.kind === 'tide_pool' || n.kind === 'coral_reef') &&
          n.hp > 0 &&
          world.isOpen(n.x, n.y),
      )
      const pick = pools[Math.floor(random() * pools.length)]
      const poolPath = pick && world.route(helper, beside(pick))
      if (pick && poolPath) {
        helper.node = pick
        helper.spot = { x: pick.x, y: pick.y }
        helper.status = pick.rich ? 'Fishing at Pier' : 'Fishing at Pool'
        helper.path = poolPath
        helper.mode = 'out'
        return null
      }
      // Fallback: walk to the nearest unlocked shoreline tile (land adjacent to water)
      const shores: Point[] = []
      for (let dy = -20; dy <= 20; dy++) {
        for (let dx = -20; dx <= 20; dx++) {
          const tx = chest.x + dx
          const ty = chest.y + dy
          const t = tileAt(tx, ty)
          if (!t || !t.terrain.startsWith('water') || !world.isOpen(tx, ty)) continue
          const hasLand = [[0, 1], [1, 0], [0, -1], [-1, 0]].some(([ox, oy]) => world.canWalk(tx + ox, ty + oy))
          if (hasLand) shores.push({ x: tx, y: ty })
        }
      }
      shores.sort(
        (a, b) => Math.hypot(a.x - chest.x, a.y - chest.y) - Math.hypot(b.x - chest.x, b.y - chest.y),
      )
      const shore = shores[0]
      const shorePath = shore && world.route(helper, beside(shore))
      if (shore && shorePath) {
        helper.node = null
        helper.spot = shore
        helper.status = 'Casting at Shore'
        helper.path = shorePath
        helper.mode = 'out'
      } else {
        helper.status = 'Waiting for Coast'
        helper.timer = REST_TIME
      }
      return null
    }
    if (helper.id === 'tinker_raccoon') {
      const stations = world.getStations().filter((p) => world.isOpen(p.x, p.y))
      const pick = stations.length ? stations[Math.floor(random() * stations.length)] : null
      const path = pick && world.route(helper, beside(pick))
      if (pick && path) {
        helper.node = null
        helper.spot = pick
        helper.status = 'Managing Stations'
        helper.path = path
        helper.mode = 'out'
      } else {
        helper.status = 'Waiting for Stations'
        helper.timer = REST_TIME
      }
      return null
    }
    if (helper.id === 'sprout_frog') {
      const crops = world.getFarmland()
      const pick = crops.length ? crops[Math.floor(random() * crops.length)] : null
      const path = pick && world.route(helper, beside(pick))
      if (pick && path) {
        helper.node = null
        helper.spot = pick
        helper.status = pick.label
        helper.path = path
        helper.mode = 'out'
      } else {
        helper.status = 'Resting at Chest'
        helper.timer = REST_TIME
      }
      return null
    }
    if (helper.id === 'butcher_bear') {
      const animals = world.herd.actors.filter(
        (a) => Math.abs(a.x - chest.x) <= RANGE && Math.abs(a.y - chest.y) <= RANGE,
      )
      const pick = animals.length ? animals[Math.floor(random() * animals.length)] : null
      const target = pick ? { x: Math.round(pick.x), y: Math.round(pick.y) } : chest
      const path = world.route(helper, beside(target))
      if (path) {
        helper.node = null
        helper.spot = target
        helper.status = pick ? 'Checking Pens' : 'Resting at Chest'
        helper.path = path
        helper.mode = 'out'
      } else {
        helper.status = 'Resting at Chest'
        helper.timer = REST_TIME
      }
      return null
    }
    const targets = world.nodes.filter(
      (n) =>
        n.hp > 0 &&
        isMature(n) &&
        Math.abs(n.x - chest.x) <= RANGE &&
        Math.abs(n.y - chest.y) <= RANGE &&
        world.isOpen(n.x, n.y) &&
        HELPERS[helper.id as HelperId].nodes.includes(n.kind),
    )
    const node = targets[Math.floor(random() * targets.length)]
    const path = node && world.route(helper, beside(node))
    if (path) {
      helper.node = node
      helper.spot = null
      helper.status = helper.id === 'timber' ? 'Gathering Wood' : 'Mining Stone'
      helper.path = path
      helper.mode = 'out'
    } else {
      helper.timer = REST_TIME
    }
  }
  return null
}
