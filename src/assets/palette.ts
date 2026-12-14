/** Locked tropical palette from SPRITES.md: 19 colors plus "." for transparent. */
export const PALETTE = {
  '.': 'transparent',
  K: '#1A1C2C', // deep ink outline / shadows
  W: '#F4F4F4', // white highlights / seafoam / clouds
  M: '#D7E8F0', // soft mist
  S: '#F4D29C', // warm sand / parchment
  D: '#C28D5E', // dark sand / light plank
  B: '#7A442A', // bark / dark timber
  E: '#472D23', // deep wood shadow / soil
  L: '#A8E05F', // sunlit leaf
  G: '#63AB3F', // mid grass
  F: '#3B7D4F', // deep foliage
  T: '#73EFE8', // water sparkle / crystal
  U: '#4FA4B8', // lagoon teal
  O: '#2E6F95', // deep ocean
  R: '#8B93AF', // stone mid
  A: '#5A607A', // stone shadow
  V: '#333941', // basalt / dark iron
  C: '#E86A73', // coral / crab / heart / roof
  Y: '#FFD541', // gold / lantern / starlight
  P: '#B55088', // hibiscus / amethyst
} as const

export type PaletteKey = keyof typeof PALETTE
