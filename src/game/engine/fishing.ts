/**
 * Pure active fishing engine: casting, randomized bite wait, bite alert window,
 * sweeping Pixel Reel Bar (green Catch / centered gold Perfect Catch), and weighted
 * fish catch selection by biome, rod tier, time of day, and bait. No DOM reads.
 */
import {
  BAIT_RARE_MULT,
  BAIT_WAIT_MULT,
  FISH_SPECIES,
  FISHING_TIMING,
  rodDef,
  type FishDef,
  type FishingBiome,
} from '../config/fishing.ts'
import type { Point } from '../config/mapLayout.ts'

export type FishingPhase = 'idle' | 'waiting' | 'bite' | 'reeling'

export interface ActiveFishing {
  phase: Exclude<FishingPhase, 'idle'>
  /** water tile being fished */
  target: Point
  biome: FishingBiome
  rodTier: number
  useBait: boolean
  isNight: boolean
  nearPartner: boolean
  /** countdown until bite (waiting) or window end (bite) */
  timer: number
  /** reel cursor position 0..1 */
  cursor: number
  /** 1 = moving right, -1 = moving left */
  dir: 1 | -1
  /** elapsed time in current phase (drives bobber ripple & bite bounce) */
  age: number
}

export type FishingEvent =
  | { type: 'bite'; target: Point }
  | { type: 'miss'; reason: 'timeout' | 'reel' }
  | {
      type: 'catch'
      target: Point
      biome: FishingBiome
      fish: FishDef
      perfect: boolean
      useBait: boolean
      nearPartner: boolean
      treasure: boolean
    }

export interface ReelZones {
  greenStart: number
  greenEnd: number
  goldStart: number
  goldEnd: number
}

/** Green Catch and centered gold Perfect Catch ranges (0..1) scaled by rod tier & Proximity Spark. */
export function reelZones(rodTier: number, nearPartner: boolean): ReelZones {
  const rod = rodDef(rodTier)
  const wMult = rod?.windowMult ?? 1
  const greenW = Math.min(0.7, FISHING_TIMING.greenWidth * wMult)
  const goldW = Math.min(
    greenW * 0.65,
    FISHING_TIMING.goldWidth * wMult * (nearPartner ? FISHING_TIMING.partnerGoldMult : 1),
  )
  return {
    greenStart: 0.5 - greenW / 2,
    greenEnd: 0.5 + greenW / 2,
    goldStart: 0.5 - goldW / 2,
    goldEnd: 0.5 + goldW / 2,
  }
}

export function biteWaitSeconds(
  rodTier: number,
  biome: FishingBiome,
  useBait: boolean,
  together: boolean,
  rng: () => number = Math.random,
): number {
  const base = FISHING_TIMING.waitMin + rng() * (FISHING_TIMING.waitMax - FISHING_TIMING.waitMin)
  const rodMult = rodDef(rodTier)?.waitMult ?? 1
  const biomeMult = biome === 'pool' || biome === 'pier' ? FISHING_TIMING.poolMult : FISHING_TIMING.openWaterMult
  const baitMult = useBait ? BAIT_WAIT_MULT : 1
  const coopMult = together ? FISHING_TIMING.togetherMult : 1
  return Math.max(0.8, base * rodMult * biomeMult * baitMult * coopMult)
}

export function pickFishCatch(
  biome: FishingBiome,
  rodTier: number,
  isNight: boolean,
  useBait: boolean,
  rng: () => number = Math.random,
): FishDef {
  const rod = rodDef(rodTier)
  const rareMult = (rod?.rareMult ?? 1) * (useBait ? BAIT_RARE_MULT : 1)
  const eligible = FISH_SPECIES.filter(
    (f) => f.biomes.includes(biome) && rodTier >= f.minTier && (!f.nightOnly || isNight),
  )
  const list = eligible.length ? eligible : [FISH_SPECIES[0]]
  const weighted = list.map((f) => ({
    fish: f,
    w: f.weight * (f.rare ? rareMult : 1) * (biome === 'pier' && f.rare ? 1.25 : 1),
  }))
  const total = weighted.reduce((sum, entry) => sum + entry.w, 0)
  let roll = rng() * total
  for (const entry of weighted) {
    roll -= entry.w
    if (roll <= 0) return entry.fish
  }
  return weighted[weighted.length - 1].fish
}

export class FishingController {
  state: ActiveFishing | null = null
  private rng: () => number

  constructor(rng: () => number = Math.random) {
    this.rng = rng
  }

  get active(): boolean {
    return this.state !== null
  }

  cast(params: {
    target: Point
    biome: FishingBiome
    rodTier: number
    useBait: boolean
    isNight: boolean
    together: boolean
    nearPartner: boolean
  }): void {
    this.state = {
      phase: 'waiting',
      target: { ...params.target },
      biome: params.biome,
      rodTier: params.rodTier,
      useBait: params.useBait,
      isNight: params.isNight,
      nearPartner: params.nearPartner,
      timer: biteWaitSeconds(params.rodTier, params.biome, params.useBait, params.together, this.rng),
      cursor: 0,
      dir: 1,
      age: 0,
    }
  }

  cancel(): void {
    this.state = null
  }

  /** Advance timers & reel cursor. */
  update(dt: number, nearPartner: boolean): FishingEvent | null {
    const s = this.state
    if (!s) return null
    s.age += dt
    s.nearPartner = nearPartner

    if (s.phase === 'waiting') {
      s.timer -= dt
      if (s.timer <= 0) {
        s.phase = 'bite'
        s.timer = FISHING_TIMING.biteWindow
        s.age = 0
        return { type: 'bite', target: s.target }
      }
      return null
    }
    if (s.phase === 'bite') {
      s.timer -= dt
      if (s.timer <= 0) {
        this.state = null
        return { type: 'miss', reason: 'timeout' }
      }
      return null
    }
    if (s.phase === 'reeling') {
      s.cursor += s.dir * FISHING_TIMING.cursorSpeed * dt
      if (s.cursor >= 1) {
        s.cursor = 1
        s.dir = -1
      } else if (s.cursor <= 0) {
        s.cursor = 0
        s.dir = 1
      }
    }
    return null
  }

  /** Handle a thumb tap during `bite` (starts reel bar) or `reeling` (attempts catch). */
  tap(): FishingEvent | null {
    const s = this.state
    if (!s) return null
    if (s.phase === 'bite') {
      s.phase = 'reeling'
      s.cursor = 0.05
      s.dir = 1
      s.age = 0
      return null
    }
    if (s.phase === 'reeling') {
      const zones = reelZones(s.rodTier, s.nearPartner)
      const inGold = s.cursor >= zones.goldStart && s.cursor <= zones.goldEnd
      const inGreen = s.cursor >= zones.greenStart && s.cursor <= zones.greenEnd
      const done = { ...s }
      this.state = null
      if (!inGreen) return { type: 'miss', reason: 'reel' }
      const fish = pickFishCatch(done.biome, done.rodTier, done.isNight, done.useBait, this.rng)
      const rod = rodDef(done.rodTier)
      const chance = Math.min(
        0.9,
        (rod?.treasureChance ?? 0.15) + (done.nearPartner ? FISHING_TIMING.partnerTreasureBonus : 0),
      )
      const treasure = inGold && this.rng() < chance
      return {
        type: 'catch',
        target: done.target,
        biome: done.biome,
        fish,
        perfect: inGold,
        useBait: done.useBait,
        nearPartner: done.nearPartner,
        treasure,
      }
    }
    return null
  }
}
