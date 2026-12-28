/**
 * Step N pure rules: Crop Sign connected farmland patch flood-fill (with deterministic
 * nearest-sign tie-breaking) and Sprout Frog automated harvest/replant/water cycle.
 * No DOM or clock reads. Zero emojis, zero mangoes.
 */
import { FARM_CROPS, WATERED_MS, type FarmCrop } from '../config/farming.ts'
import type { Cost, Resource } from '../config/economy.ts'
import { cropAt, cropStage, isWet } from './farm.ts'
import { addResources, canAfford, tileKey, type SaveData } from './rules.ts'
import type { Point } from '../config/mapLayout.ts'

export type CropSignAction =
  | { type: 'setCropSign'; key: string; crop: FarmCrop | null }
  | { type: 'runSproutFrogCycle' }

const DIRS: readonly [number, number][] = [
  [0, 1],
  [1, 0],
  [-1, 0],
  [0, -1],
]

export interface CropPatchInfo {
  /** map of sign tileKey -> claimed farmland tile keys */
  patchesBySign: Map<string, string[]>
  /** map of farmland tileKey -> owning sign tileKey */
  ownerByTile: Map<string, string>
  /** sign tileKeys that share a connected farmland patch with another sign */
  contested: Set<string>
}

/**
 * Flood-fills orthogonally connected farmland tiles starting beside every placed crop_sign.
 * When two signs touch the same connected patch, each tile goes to the nearest sign
 * (Manhattan distance, tie-broken by tileKey) and both signs are flagged as contested.
 */
export function resolveCropPatches(save: SaveData): CropPatchInfo {
  const fieldSet = new Set(save.farmlandTiles.map((f) => tileKey(f.x, f.y)))
  const signs = save.placedDecor
    .filter((d) => d.id === 'crop_sign')
    .map((d) => ({ key: tileKey(d.x, d.y), x: d.x, y: d.y }))
    .sort((a, b) => a.key.localeCompare(b.key))

  const patchesBySign = new Map<string, string[]>(signs.map((s) => [s.key, []]))
  const ownerByTile = new Map<string, string>()
  const contested = new Set<string>()
  const visited = new Set<string>()

  const posOf = (k: string): Point => {
    const [x, y] = k.split(',').map(Number)
    return { x, y }
  }

  for (const fieldKey of fieldSet) {
    if (visited.has(fieldKey)) continue
    // BFS connected component of farmland
    const comp: string[] = []
    const q: string[] = [fieldKey]
    visited.add(fieldKey)
    while (q.length > 0) {
      const cur = q.shift()!
      comp.push(cur)
      const p = posOf(cur)
      for (const [dx, dy] of DIRS) {
        const nk = tileKey(p.x + dx, p.y + dy)
        if (fieldSet.has(nk) && !visited.has(nk)) {
          visited.add(nk)
          q.push(nk)
        }
      }
    }
    const compSet = new Set(comp)
    const touching = signs.filter((s) =>
      DIRS.some(([dx, dy]) => compSet.has(tileKey(s.x + dx, s.y + dy))),
    )
    if (touching.length === 0) continue
    if (touching.length > 1) {
      for (const s of touching) contested.add(s.key)
    }
    for (const tk of comp) {
      const tp = posOf(tk)
      let best = touching[0]
      let bestDist = Math.abs(tp.x - best.x) + Math.abs(tp.y - best.y)
      for (let i = 1; i < touching.length; i++) {
        const cand = touching[i]
        const d = Math.abs(tp.x - cand.x) + Math.abs(tp.y - cand.y)
        if (d < bestDist || (d === bestDist && cand.key < best.key)) {
          best = cand
          bestDist = d
        }
      }
      ownerByTile.set(tk, best.key)
      patchesBySign.get(best.key)!.push(tk)
    }
  }

  return { patchesBySign, ownerByTile, contested }
}

/** Performs one Sprout Frog tending step: harvest ripe crops, replant assigned Crop Signs, water dry tiles. */
export function runSproutFrogCycle(save: SaveData, now: number): SaveData | null {
  const lvl = save.extraHelpers?.sprout_frog ?? 0
  if (!lvl) return null
  const plantOn = save.helperPerks?.frogPlant !== false
  const waterOn = save.helperPerks?.frogWater !== false

  let cur = save
  let changed = false

  // 1. Harvest mature (stage 3) crops
  const ripe = cur.plantedCrops.filter((c) => cropStage(cur, c, now) >= 3)
  if (ripe.length > 0) {
    const ripeSet = new Set(ripe)
    let inv = cur.inventory
    for (const c of ripe) {
      const drop: Cost = {}
      for (const [k, [low]] of Object.entries(FARM_CROPS[c.kind].yields) as [Resource, [number, number]][]) {
        drop[k] = low
      }
      inv = addResources(inv, drop)
    }
    cur = {
      ...cur,
      inventory: inv,
      plantedCrops: cur.plantedCrops.filter((c) => !ripeSet.has(c)),
    }
    changed = true
  }

  // 2. Replant empty tilled farmland claimed by an assigned Crop Sign
  if (plantOn && cur.cropSigns && Object.keys(cur.cropSigns).length > 0) {
    const { ownerByTile } = resolveCropPatches(cur)
    const planted = [...cur.plantedCrops]
    let inv = cur.inventory
    let plantedAny = false
    for (const f of cur.farmlandTiles) {
      const fk = tileKey(f.x, f.y)
      if (cropAt({ ...cur, plantedCrops: planted }, f.x, f.y)) continue
      const signKey = ownerByTile.get(fk)
      const kind = signKey ? cur.cropSigns[signKey] : undefined
      if (!kind) continue
      const seedKey = FARM_CROPS[kind].seed
      if (!canAfford(inv, { [seedKey]: 1 })) continue
      inv = addResources(inv, { [seedKey]: 1 }, -1)
      planted.push({ x: f.x, y: f.y, kind, grown: 0, since: now })
      plantedAny = true
    }
    if (plantedAny) {
      cur = { ...cur, inventory: inv, plantedCrops: planted }
      changed = true
    }
  }

  // 3. Water dry farmland tiles
  if (waterOn) {
    const wetUntil = now + WATERED_MS
    let wateredAny = false
    const farmlandTiles = cur.farmlandTiles.map((f) => {
      if (isWet(cur, f, now)) return f
      wateredAny = true
      return { ...f, wetUntil }
    })
    if (wateredAny) {
      cur = { ...cur, farmlandTiles }
      changed = true
    }
  }

  return changed ? cur : null
}
