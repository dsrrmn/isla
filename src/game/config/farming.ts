/** Crops, farm tools, tall grass and animals. `npm test` compares these with 004_farming.sql. */
import type { Cost, Resource } from './economy.ts'
import { PLOT_IDS, plotRing, poiAt, tileAt, tiles, type Point } from './mapLayout.ts'

/** yields are [fewest, most] per harvest */
export interface CropDef {
  name: string
  seed: Resource
  /** at full speed */
  seconds: number
  yields: Partial<Record<Resource, [number, number]>>
}
export const FARM_CROPS = {
  wheat: { name: 'Wheat', seed: 'wheatSeeds', seconds: 240, yields: { wheat: [1, 1], wheatSeeds: [1, 2] } },
  carrot: { name: 'Carrot', seed: 'carrot', seconds: 300, yields: { carrot: [2, 3] } },
  potato: { name: 'Potato', seed: 'potato', seconds: 360, yields: { potato: [2, 3] } },
  pumpkin: { name: 'Pumpkin', seed: 'pumpkinSeeds', seconds: 600, yields: { pumpkin: [1, 1] } },
  melon: { name: 'Melon', seed: 'melonSeeds', seconds: 600, yields: { melonSlice: [3, 5] } },
} satisfies Record<string, CropDef>
export type FarmCrop = keyof typeof FARM_CROPS
export const FARM_CROP_IDS = Object.keys(FARM_CROPS) as FarmCrop[]
export const CROP_STAGES = 4

export const DRY_SPEED = 0.35
export const TOGETHER_SPEED = 2
export const WATERED_MS = 10 * 60_000
/** tiles in any direction, diagonals included, from water or a Stone Well */
export const WATER_RANGE = 4
export const CAN_CHARGES = 10

/** Made at the Workbench. `once` outputs are tools an island owns one of. */
export const FARM_RECIPES = {
  hoe: { name: 'Hoe', cost: { wood: 15 } as Cost, output: { hoe: 1 } as Cost, once: true },
  wateringCan: { name: 'Watering Can', cost: { planks: 4 } as Cost, output: { wateringCan: 1 } as Cost, once: true },
  pumpkinSeeds: { name: 'Pumpkin Seeds', cost: { pumpkin: 1 } as Cost, output: { pumpkinSeeds: 4 } as Cost, once: false },
  melonSeeds: { name: 'Melon Seeds', cost: { melonSlice: 1 } as Cost, output: { melonSeeds: 1 } as Cost, once: false },
  compost: { name: 'Rich Compost', cost: { wheat: 4 } as Cost, output: { compost: 1 } as Cost, once: false },
}
export type FarmRecipeId = keyof typeof FARM_RECIPES

// ---- wild tall grass -------------------------------------------------------

/** Where tall grass grows until it is cut: patches on open meadow, fixed by the map. */
export function isGrassTile(x: number, y: number): boolean {
  const tile = tileAt(x, y)
  return (
    !!tile &&
    tile.terrain === 'grass' &&
    !tile.node &&
    !poiAt(x, y) &&
    ((x >> 1) * 7 + (y >> 1) * 13) % 5 < 2 &&
    (x + y) % 3 !== 0
  )
}

/**
 * What cutting a tuft turns up, fixed by its tile. Mostly wheat seeds; the rest keeps every crop
 * reachable on islands whose caches are long empty.
 */
export function grassDrop(x: number, y: number, wheatSeeds: number): Cost {
  const roll = (x * 37 + y * 91) % 100
  // never leave a farmer with none
  if (roll < 50 || wheatSeeds === 0) return { wheatSeeds: 1 }
  if (roll < 56) return { carrot: 1 }
  if (roll < 62) return { potato: 1 }
  if (roll < 66) return { pumpkinSeeds: 1 }
  return roll < 70 ? { melonSeeds: 1 } : {}
}

// ---- animals ---------------------------------------------------------------

export interface AnimalDef {
  name: string
  baby: string
  foods: Resource[]
  /** one round of produce */
  drop: Cost
}
export const ANIMALS = {
  cow: { name: 'Cow', baby: 'Calf', foods: ['wheat'], drop: { milk: 1 } },
  chicken: { name: 'Chicken', baby: 'Chick', foods: ['wheatSeeds', 'pumpkinSeeds', 'melonSeeds'], drop: { egg: 1 } },
  pig: { name: 'Pig', baby: 'Piglet', foods: ['carrot', 'potato'], drop: { truffle: 1, compost: 1 } },
} satisfies Record<string, AnimalDef>
export type AnimalKind = keyof typeof ANIMALS
export const ANIMAL_KINDS = Object.keys(ANIMALS) as AnimalKind[]

export const LOVE_MS = 30_000
/** how long one meal keeps an animal producing */
export const HAPPY_MS = 30 * 60_000
export const PRODUCE_MS = 5 * 60_000
export const PRODUCE_MAX = 3
export const GROW_UP_MS = 10 * 60_000
export const BREED_COOLDOWN_MS = 10 * 60_000
export const BREED_RANGE = 3
export const FOLLOW_RANGE = 5
export const MAX_ANIMALS = 60

export interface WildAnimal extends Point {
  id: string
  kind: AnimalKind
}

const meadow = (plot: string): Point[] =>
  tiles.filter((t) => t.plot === plot && t.terrain === 'grass' && !t.node && !poiAt(t.x, t.y))

const herd = (plot: string, kind: AnimalKind): WildAnimal[] => {
  const open = meadow(plot)
  return [open[1], open[open.length - 2]].map((t, i) => ({ id: `w${plot}:${i}`, kind, x: t.x, y: t.y }))
}

/** A starter pair of each beside the cove, then strays further out. */
export const WILD: WildAnimal[] = [
  ...herd('6,7', 'chicken'),
  ...herd('8,6', 'cow'),
  ...herd('7,10', 'pig'),
  ...PLOT_IDS.filter((id) => plotRing(id) > 2 && meadow(id).length > 8).flatMap((id) => {
    const [px, py] = id.split(',').map(Number)
    const roll = (px * 5 + py * 11) % 9
    return roll < 3 ? herd(id, ANIMAL_KINDS[roll]) : []
  }),
]
