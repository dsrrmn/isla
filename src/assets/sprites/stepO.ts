/**
 * Step O procedural pixel sprites (locked 20-color palette, zero external assets, zero emojis).
 * - Smokehouse (32x16): smokehouse (base), smokehouse_0, smokehouse_1 (active smoke frame).
 * - Raw & processed livestock icons (16x16).
 * - 5 new dish icons (16x16).
 */
import type { Matrix } from '../spriteBaker.ts'
import { art } from './pois.ts'

type Painter = Parameters<Parameters<typeof art>[1]>[0] & {
  px: (x: number, y: number, key: string) => void
}
const icon = (paint: (d: Painter) => void) =>
  art(16, ({ rect, line }) => paint({ rect, line, px: (x, y, key) => rect(x, y, 1, 1, key) }))

const paint32x16 = (
  fn: (
    px: (x: number, y: number, c: string) => void,
    rect: (x: number, y: number, w: number, h: number, c: string) => void,
  ) => void,
): Matrix => {
  const grid = Array.from({ length: 16 }, () => Array<string>(32).fill('.'))
  const px = (x: number, y: number, c: string) => {
    if (x >= 0 && x < 32 && y >= 0 && y < 16) grid[y][x] = c
  }
  const rect = (x: number, y: number, w: number, h: number, c: string) => {
    for (let dy = 0; dy < h; dy++) for (let dx = 0; dx < w; dx++) px(x + dx, y + dy, c)
  }
  fn(px, rect)
  return grid.map((r) => r.join(''))
}

const drawSmokehouse = (smokeFrame: 0 | 1) =>
  paint32x16((px, rect) => {
    // Stone foundation
    rect(2, 13, 28, 3, 'K')
    rect(3, 13, 26, 2, 'R')
    // Wooden smokehouse body
    rect(3, 6, 26, 8, 'K')
    rect(4, 7, 24, 6, 'B')
    rect(5, 7, 22, 5, 'D')
    // Vertical timber slats
    for (const sx of [7, 11, 19, 23]) rect(sx, 7, 1, 5, 'B')
    // Pitched roof
    rect(2, 4, 28, 3, 'K')
    rect(3, 5, 26, 2, 'E')
    rect(5, 3, 22, 2, 'B')
    // Left firebox door with warm glow
    rect(6, 9, 6, 5, 'K')
    rect(7, 10, 4, 4, 'E')
    rect(8, 11, 2, 2, 'O')
    px(8, 11, 'Y')
    // Right hanging rack / vent
    rect(19, 9, 7, 4, 'K')
    rect(20, 10, 5, 2, 'E')
    px(21, 10, 'C')
    px(23, 10, 'C')
    // Stone chimney
    rect(22, 1, 5, 4, 'K')
    rect(23, 2, 3, 3, 'R')
    rect(23, 1, 3, 1, 'A')
    // Gentle chimney smoke
    if (smokeFrame === 0) {
      px(24, 0, 'M')
      px(25, 0, 'W')
    } else {
      px(23, 0, 'W')
      px(26, 0, 'M')
    }
  })

export const stepOBuildings = {
  smokehouse: drawSmokehouse(0),
  smokehouse_0: drawSmokehouse(0),
  smokehouse_1: drawSmokehouse(1),
} satisfies Record<string, Matrix>

export const stepOIcons = {
  icon_raw_beef: icon(({ rect, px }) => {
    rect(3, 5, 10, 7, 'K')
    rect(4, 6, 8, 5, 'P')
    rect(5, 7, 6, 3, 'C')
    rect(5, 7, 2, 1, 'W')
    px(9, 9, 'W')
    px(10, 8, 'W')
  }),
  icon_raw_poultry: icon(({ rect, px }) => {
    rect(4, 4, 7, 6, 'K')
    rect(5, 5, 5, 4, 'S')
    rect(6, 6, 3, 2, 'C')
    rect(9, 9, 3, 2, 'K')
    rect(10, 10, 2, 2, 'W')
    px(11, 11, 'S')
  }),
  icon_raw_pork: icon(({ rect, px }) => {
    rect(3, 5, 10, 6, 'K')
    rect(4, 6, 8, 4, 'P')
    rect(4, 7, 8, 1, 'W')
    rect(4, 9, 8, 1, 'C')
    px(6, 6, 'W')
  }),
  icon_leather: icon(({ rect, px }) => {
    rect(3, 3, 10, 10, 'K')
    rect(4, 4, 8, 8, 'B')
    rect(5, 5, 6, 6, 'D')
    rect(4, 4, 2, 2, 'S')
    px(10, 10, 'E')
    px(5, 9, 'E')
  }),
  icon_feathers: icon(({ rect, px }) => {
    rect(8, 2, 3, 4, 'K')
    rect(6, 5, 5, 5, 'K')
    rect(9, 3, 1, 3, 'W')
    rect(7, 6, 3, 3, 'W')
    rect(8, 7, 1, 2, 'M')
    rect(4, 10, 3, 2, 'B')
    px(3, 12, 'E')
  }),
  icon_beef_jerky: icon(({ rect, px }) => {
    rect(3, 4, 4, 9, 'K')
    rect(4, 5, 2, 7, 'E')
    rect(4, 6, 1, 4, 'P')
    rect(8, 3, 4, 10, 'K')
    rect(9, 4, 2, 8, 'E')
    px(10, 6, 'C')
    px(9, 9, 'B')
  }),
  icon_smoked_bacon: icon(({ rect }) => {
    rect(2, 5, 12, 6, 'K')
    rect(3, 6, 10, 1, 'C')
    rect(3, 7, 10, 1, 'W')
    rect(3, 8, 10, 1, 'P')
    rect(3, 9, 10, 1, 'E')
  }),
  icon_smoked_poultry: icon(({ rect, px }) => {
    rect(3, 4, 8, 7, 'K')
    rect(4, 5, 6, 5, 'B')
    rect(5, 5, 4, 2, 'O')
    rect(10, 9, 3, 3, 'K')
    rect(11, 10, 1, 1, 'W')
    px(5, 8, 'D')
  }),
  icon_cured_leather: icon(({ rect, px }) => {
    rect(2, 3, 12, 10, 'K')
    rect(3, 4, 10, 8, 'O')
    rect(4, 5, 8, 6, 'D')
    rect(4, 5, 8, 1, 'Y')
    px(5, 7, 'E')
    px(10, 9, 'E')
  }),
  dish_adobo: icon(({ rect, px }) => {
    rect(2, 7, 12, 6, 'K')
    rect(3, 8, 10, 4, 'W')
    rect(4, 6, 8, 3, 'E')
    rect(5, 7, 3, 2, 'B')
    rect(8, 6, 3, 2, 'D')
    px(6, 5, 'G')
    px(9, 5, 'G')
  }),
  dish_sisig: icon(({ rect, px }) => {
    rect(2, 7, 12, 6, 'K')
    rect(3, 8, 10, 4, 'A')
    rect(4, 6, 8, 3, 'B')
    rect(6, 6, 3, 2, 'W')
    px(7, 7, 'Y')
    px(4, 8, 'G')
    px(10, 7, 'C')
  }),
  dish_beef_stew: icon(({ rect, px }) => {
    rect(2, 6, 12, 7, 'K')
    rect(3, 7, 10, 5, 'R')
    rect(4, 7, 8, 2, 'E')
    px(5, 7, 'O')
    px(8, 7, 'Y')
    px(10, 8, 'P')
    px(6, 4, 'W')
    px(9, 3, 'W')
  }),
  dish_bacon_eggs: icon(({ rect, px }) => {
    rect(2, 4, 12, 9, 'K')
    rect(3, 5, 10, 7, 'W')
    rect(4, 6, 4, 4, 'W')
    rect(5, 7, 2, 2, 'Y')
    rect(9, 6, 3, 5, 'C')
    rect(10, 6, 1, 5, 'S')
    px(10, 8, 'E')
  }),
  dish_fresh_coffee: icon(({ rect, px }) => {
    rect(4, 6, 7, 7, 'K')
    rect(5, 7, 5, 5, 'W')
    rect(5, 7, 5, 2, 'E')
    rect(11, 7, 2, 4, 'K')
    px(11, 8, 'W')
    px(11, 9, 'W')
    px(6, 4, 'M')
    px(8, 3, 'W')
  }),
} satisfies Record<string, Matrix>
