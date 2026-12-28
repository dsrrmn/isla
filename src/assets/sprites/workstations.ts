/**
 * Step K procedural pixel sprites (locked 20-color palette, zero external assets, zero emojis).
 * - 6 new workstations: dairy_press (16x16), preserves_barrel (16x16),
 *   brewing_bar (32x16), loom (32x16), glassblower (32x16), foundry (32x16).
 * - 17 intermediate/drink icons + 4 gourmet dish icons (all 16x16).
 */
import type { Matrix } from '../spriteBaker.ts'
import { art } from './pois.ts'

const icon = (paint: Parameters<typeof art>[1]) => art(16, paint)

const paint32x16 = (fn: (px: (x: number, y: number, c: string) => void, rect: (x: number, y: number, w: number, h: number, c: string) => void) => void): Matrix => {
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

export const workstationBuildings = {
  dairy_press: icon(({ rect }) => {
    rect(2, 12, 12, 3, 'E')
    rect(3, 11, 10, 2, 'B')
    rect(4, 3, 2, 9, 'B')
    rect(10, 3, 2, 9, 'B')
    rect(3, 2, 10, 2, 'D')
    rect(7, 3, 2, 5, 'R')
    rect(5, 7, 6, 2, 'W')
    rect(6, 9, 4, 2, 'Y')
    rect(5, 11, 6, 1, 'S')
  }),
  preserves_barrel: icon(({ rect }) => {
    rect(3, 3, 10, 11, 'K')
    rect(4, 2, 8, 13, 'B')
    rect(5, 3, 6, 11, 'D')
    rect(3, 5, 10, 1, 'R')
    rect(3, 11, 10, 1, 'R')
    rect(6, 6, 4, 3, 'P')
    rect(7, 7, 2, 1, 'C')
    rect(5, 2, 6, 1, 'E')
  }),
  brewing_bar: paint32x16((_, rect) => {
    rect(2, 6, 28, 9, 'K')
    rect(3, 7, 26, 7, 'B')
    rect(2, 5, 28, 2, 'D')
    rect(5, 3, 4, 3, 'R')
    rect(6, 2, 2, 1, 'W')
    rect(13, 3, 5, 3, 'C')
    rect(14, 2, 3, 1, 'W')
    rect(23, 3, 4, 3, 'U')
    rect(24, 2, 2, 1, 'T')
    rect(6, 9, 20, 4, 'E')
    rect(8, 10, 4, 2, 'Y')
    rect(14, 10, 4, 2, 'T')
    rect(20, 10, 4, 2, 'C')
  }),
  loom: paint32x16((_, rect) => {
    rect(2, 2, 28, 13, 'K')
    rect(3, 3, 3, 11, 'B')
    rect(26, 3, 3, 11, 'B')
    rect(3, 3, 26, 2, 'D')
    rect(3, 12, 26, 2, 'D')
    for (let x = 7; x <= 23; x += 2) rect(x, 5, 1, 7, 'W')
    rect(6, 7, 20, 2, 'C')
    rect(8, 9, 16, 2, 'U')
    rect(12, 6, 8, 1, 'Y')
  }),
  glassblower: paint32x16((_, rect) => {
    rect(2, 5, 14, 10, 'K')
    rect(3, 6, 12, 8, 'A')
    rect(4, 3, 5, 4, 'R')
    rect(5, 8, 8, 5, 'C')
    rect(6, 9, 6, 3, 'Y')
    rect(16, 8, 6, 2, 'R')
    rect(22, 6, 7, 5, 'T')
    rect(23, 7, 5, 3, 'M')
    rect(24, 7, 2, 1, 'W')
    rect(20, 12, 10, 3, 'B')
  }),
  foundry: paint32x16((_, rect) => {
    rect(2, 4, 28, 11, 'K')
    rect(3, 5, 16, 9, 'V')
    rect(5, 2, 5, 4, 'A')
    rect(6, 7, 10, 6, 'C')
    rect(7, 9, 8, 4, 'Y')
    rect(20, 7, 9, 7, 'R')
    rect(21, 6, 7, 2, 'M')
    rect(22, 11, 5, 2, 'A')
  }),
} satisfies Record<string, Matrix>

export const workstationIcons = {
  icon_butter: icon(({ rect }) => {
    rect(3, 8, 10, 5, 'K')
    rect(4, 7, 8, 5, 'Y')
    rect(4, 7, 8, 2, 'S')
    rect(6, 9, 3, 2, 'W')
  }),
  icon_aged_cheese: icon(({ rect }) => {
    rect(3, 6, 10, 8, 'K')
    rect(4, 7, 8, 6, 'Y')
    rect(5, 5, 6, 3, 'S')
    rect(6, 9, 2, 2, 'D')
    rect(9, 8, 2, 2, 'D')
  }),
  icon_berry_jam: icon(({ rect }) => {
    rect(4, 5, 8, 9, 'K')
    rect(5, 6, 6, 7, 'P')
    rect(5, 6, 2, 6, 'C')
    rect(4, 3, 8, 2, 'W')
    rect(6, 2, 4, 1, 'R')
  }),
  icon_coconut_syrup: icon(({ rect }) => {
    rect(5, 4, 6, 10, 'K')
    rect(6, 5, 4, 8, 'D')
    rect(6, 6, 4, 4, 'S')
    rect(6, 3, 4, 2, 'B')
  }),
  icon_pickled_carrots: icon(({ rect }) => {
    rect(4, 5, 8, 9, 'K')
    rect(5, 6, 6, 7, 'M')
    rect(6, 7, 2, 5, 'C')
    rect(8, 8, 2, 4, 'Y')
    rect(4, 3, 8, 2, 'R')
  }),
  icon_salted_fish: icon(({ rect }) => {
    rect(2, 6, 11, 5, 'U')
    rect(12, 5, 2, 7, 'O')
    rect(4, 7, 2, 2, 'W')
    rect(7, 8, 2, 2, 'M')
    rect(10, 7, 2, 1, 'W')
  }),
  icon_coconut_coffee: icon(({ rect }) => {
    rect(4, 5, 8, 9, 'B')
    rect(4, 5, 8, 3, 'W')
    rect(8, 2, 1, 4, 'C')
    rect(5, 9, 6, 2, 'D')
  }),
  icon_berry_tea: icon(({ rect }) => {
    rect(3, 6, 9, 7, 'W')
    rect(4, 7, 7, 2, 'P')
    rect(12, 7, 2, 4, 'W')
    rect(6, 3, 1, 2, 'M')
    rect(8, 2, 1, 3, 'M')
  }),
  icon_melon_fizz: icon(({ rect }) => {
    rect(5, 5, 6, 9, 'C')
    rect(5, 5, 6, 2, 'W')
    rect(6, 8, 1, 1, 'W')
    rect(9, 10, 1, 1, 'W')
    rect(8, 2, 1, 4, 'G')
  }),
  icon_spiced_milk: icon(({ rect }) => {
    rect(4, 5, 8, 9, 'W')
    rect(5, 6, 6, 7, 'M')
    rect(5, 5, 6, 2, 'S')
    rect(7, 4, 2, 1, 'B')
  }),
  icon_woven_cloth: icon(({ rect }) => {
    rect(3, 4, 10, 8, 'K')
    rect(4, 5, 8, 6, 'W')
    rect(4, 7, 8, 2, 'C')
    rect(6, 5, 2, 6, 'U')
  }),
  icon_sturdy_rope: icon(({ rect }) => {
    rect(4, 4, 8, 8, 'B')
    rect(5, 5, 6, 6, 'D')
    rect(6, 6, 4, 4, 'E')
    rect(4, 11, 8, 2, 'S')
  }),
  icon_glass_pane: icon(({ rect }) => {
    rect(3, 3, 10, 10, 'R')
    rect(4, 4, 8, 8, 'T')
    rect(5, 5, 2, 4, 'W')
    rect(7, 8, 3, 2, 'M')
  }),
  icon_starlight_glass: icon(({ rect }) => {
    rect(3, 3, 10, 10, 'O')
    rect(4, 4, 8, 8, 'T')
    rect(6, 5, 4, 4, 'Y')
    rect(7, 6, 2, 2, 'W')
  }),
  icon_iron_ingot: icon(({ rect }) => {
    rect(2, 7, 12, 6, 'K')
    rect(3, 8, 10, 4, 'R')
    rect(4, 6, 8, 3, 'M')
    rect(4, 10, 8, 2, 'A')
  }),
  icon_iron_nails: icon(({ rect }) => {
    rect(4, 3, 2, 10, 'R')
    rect(3, 3, 4, 2, 'M')
    rect(10, 4, 2, 9, 'R')
    rect(9, 4, 4, 2, 'M')
  }),
  icon_forged_steel: icon(({ rect }) => {
    rect(2, 6, 12, 7, 'K')
    rect(3, 7, 10, 5, 'A')
    rect(4, 5, 8, 3, 'W')
    rect(5, 8, 6, 2, 'T')
  }),
  // 4 new gourmet dishes (strictly zero mangoes, zero ampalaya, zero string beans)
  food_cheesy_potatoes: icon(({ rect }) => {
    rect(2, 8, 12, 5, 'M')
    rect(4, 6, 8, 5, 'D')
    rect(5, 5, 6, 3, 'Y')
    rect(7, 4, 2, 2, 'S')
  }),
  food_garlic_butter_bread: icon(({ rect }) => {
    rect(2, 7, 12, 6, 'D')
    rect(3, 5, 10, 3, 'S')
    rect(5, 6, 6, 2, 'Y')
    rect(6, 7, 2, 1, 'G')
  }),
  food_truffle_cheese_tart: icon(({ rect }) => {
    rect(2, 8, 12, 5, 'D')
    rect(3, 6, 10, 3, 'Y')
    rect(5, 5, 6, 2, 'E')
    rect(7, 4, 2, 1, 'S')
  }),
  food_creamy_fish_chowder: icon(({ rect }) => {
    rect(3, 7, 10, 6, 'R')
    rect(4, 6, 8, 3, 'W')
    rect(5, 7, 2, 1, 'U')
    rect(8, 7, 2, 1, 'Y')
    rect(6, 3, 1, 2, 'M')
    rect(9, 2, 1, 3, 'M')
  }),
} satisfies Record<string, Matrix>
