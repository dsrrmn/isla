/**
 * Strict 4-directional A* grid pathfinder (DOM-free).
 * Uses a binary min-heap, packed integer keys, and an expansion cap so
 * unreachable taps on the 64x64 Island never stall mobile frame rates.
 */
import type { Point } from '../config/mapLayout.ts'

export type CanWalk = (x: number, y: number) => boolean

const DIRS: readonly [number, number][] = [
  [0, 1],
  [1, 0],
  [-1, 0],
  [0, -1],
]

/** Default cap covers the entire 64x64 grid (4096 tiles) with small headroom. */
export const DEFAULT_MAX_EXPANSIONS = 4200

const pack = (x: number, y: number) => ((x + 128) << 9) | (y + 128)

/**
 * Finds a shortest 4-directional path from `from` to any tile matching `isGoal`.
 * Never clips through impassable tiles: returns null when unreachable or over cap.
 */
export function findPathAStar(
  from: Point,
  isGoal: (p: Point) => boolean,
  canWalk: CanWalk,
  hint?: Point,
  maxExpansions = DEFAULT_MAX_EXPANSIONS,
): Point[] | null {
  const h = (x: number, y: number) =>
    hint ? Math.abs(x - hint.x) + Math.abs(y - hint.y) : 0

  interface Node {
    x: number
    y: number
    g: number
    f: number
    back: number
  }
  const nodes: Node[] = [{ x: from.x, y: from.y, g: 0, f: h(from.x, from.y), back: -1 }]
  const heap: number[] = [0]
  const bestG = new Map<number, number>([[pack(from.x, from.y), 0]])
  const closed = new Set<number>()

  const less = (aIdx: number, bIdx: number) => {
    const a = nodes[aIdx]
    const b = nodes[bIdx]
    return a.f < b.f || (a.f === b.f && a.g > b.g)
  }

  const push = (idx: number) => {
    let i = heap.length
    heap.push(idx)
    while (i > 0) {
      const p = (i - 1) >> 1
      if (!less(heap[i], heap[p])) break
      const tmp = heap[i]
      heap[i] = heap[p]
      heap[p] = tmp
      i = p
    }
  }

  const pop = (): number => {
    const top = heap[0]
    const last = heap.pop()!
    if (heap.length > 0) {
      heap[0] = last
      let i = 0
      const n = heap.length
      while (true) {
        const l = (i << 1) + 1
        const r = l + 1
        let s = i
        if (l < n && less(heap[l], heap[s])) s = l
        if (r < n && less(heap[r], heap[s])) s = r
        if (s === i) break
        const tmp = heap[i]
        heap[i] = heap[s]
        heap[s] = tmp
        i = s
      }
    }
    return top
  }

  let expanded = 0
  while (heap.length > 0) {
    const curIdx = pop()
    const cur = nodes[curIdx]
    const curKey = pack(cur.x, cur.y)
    if (closed.has(curKey)) continue
    closed.add(curKey)

    if (isGoal(cur)) {
      const path: Point[] = []
      for (let idx = curIdx; nodes[idx].back >= 0; idx = nodes[idx].back) {
        path.unshift({ x: nodes[idx].x, y: nodes[idx].y })
      }
      return path
    }

    if (++expanded > maxExpansions) return null

    for (const [dx, dy] of DIRS) {
      const nx = cur.x + dx
      const ny = cur.y + dy
      const nKey = pack(nx, ny)
      if (closed.has(nKey) || !canWalk(nx, ny)) continue
      const g = cur.g + 1
      const prev = bestG.get(nKey)
      if (prev !== undefined && g >= prev) continue
      bestG.set(nKey, g)
      const nodeIdx = nodes.length
      nodes.push({ x: nx, y: ny, g, f: g + h(nx, ny), back: curIdx })
      push(nodeIdx)
    }
  }
  return null
}
