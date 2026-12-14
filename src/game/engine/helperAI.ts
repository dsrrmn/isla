/** Cosmetic helper roaming: chest -> matching node -> chest. Loot comes from timestamps only. */
import { HELPERS, type HelperId } from '../config/economy.ts'
import type { Point } from '../config/mapLayout.ts'
import { isMature, type NodeState, type World } from './world.ts'

const SPEED = 1.7 // tiles per second
const WORK_TIME = 2.4
const REST_TIME = 1.2
/** Helpers stay near home, so their trips stay short on the big map. */
const RANGE = 12

const beside = (a: Point) => (p: Point) => Math.abs(p.x - a.x) + Math.abs(p.y - a.y) === 1

export interface HelperActor extends Point {
  id: HelperId
  path: Point[]
  facing: 1 | -1
  mode: 'rest' | 'out' | 'work' | 'back'
  timer: number
  walkTime: number
  node: NodeState | null
}

export function createHelper(id: HelperId, world: World): HelperActor {
  const { chest } = world
  const home = [[0, 1], [-1, 0], [1, 0]]
    .map(([dx, dy]) => ({ x: chest.x + dx, y: chest.y + dy }))
    .find((p) => world.canWalk(p.x, p.y)) ?? { x: chest.x, y: chest.y + 1 }
  return { id, ...home, path: [], facing: 1, mode: 'rest', timer: 0.5, walkTime: 0, node: null }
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
  // read every time: the chest can be moved at any moment
  const { chest } = world
  if (helper.mode === 'out') {
    helper.mode = 'work'
    helper.timer = WORK_TIME
    if (helper.node && helper.node.x !== helper.x) {
      helper.facing = helper.node.x > helper.x ? 1 : -1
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
    const node = helper.node!
    if (helper.timer > 0 && node.hp > 0) {
      // one chip every 0.6s
      return Math.floor(before / 0.6) !== Math.floor(helper.timer / 0.6) ? node : null
    }
    helper.mode = 'back'
    helper.path = world.route(helper, beside(chest)) ?? []
  } else if (helper.timer <= 0) {
    const targets = world.nodes.filter(
      (n) =>
        n.hp > 0 &&
        isMature(n) &&
        Math.abs(n.x - chest.x) <= RANGE &&
        Math.abs(n.y - chest.y) <= RANGE &&
        world.isOpen(n.x, n.y) &&
        HELPERS[helper.id].nodes.includes(n.kind),
    )
    const node = targets[Math.floor(random() * targets.length)]
    const path = node && world.route(helper, beside(node))
    if (path) {
      helper.node = node
      helper.path = path
      helper.mode = 'out'
    } else {
      helper.timer = REST_TIME
    }
  }
  return null
}
