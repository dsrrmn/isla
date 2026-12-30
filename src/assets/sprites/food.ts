/**
 * Step I procedural 16x16 food sprites (locked 20-color palette, zero emojis).
 * Strictly zero mangoes, zero ampalaya, and zero string beans.
 */
import { art } from './pois.ts'

type Painter = Parameters<Parameters<typeof art>[1]>[0] & {
  px: (x: number, y: number, key: string) => void
}
const icon = (paint: (d: Painter) => void) =>
  art(16, ({ rect, line }) => paint({ rect, line, px: (x, y, key) => rect(x, y, 1, 1, key) }))

export const foodIcons = {
  // Skewers & Mains
  food_tide_skewers: icon(({ rect, line }) => {
    line(2, 13, 13, 2, 'B')
    rect(4, 9, 3, 3, 'U')
    rect(5, 9, 1, 1, 'T')
    rect(7, 6, 3, 3, 'C')
    rect(8, 6, 1, 1, 'Y')
    rect(10, 3, 3, 3, 'U')
    rect(11, 3, 1, 1, 'W')
  }),
  food_garlic_fish: icon(({ rect }) => {
    rect(2, 8, 12, 5, 'M')
    rect(3, 12, 10, 1, 'R')
    rect(4, 6, 8, 4, 'U')
    rect(5, 6, 6, 2, 'T')
    rect(6, 5, 2, 1, 'Y')
    rect(9, 5, 2, 1, 'W')
    rect(11, 7, 2, 2, 'O')
  }),
  food_truffle_pasta: icon(({ rect }) => {
    rect(2, 8, 12, 5, 'W')
    rect(3, 12, 10, 2, 'R')
    rect(3, 6, 10, 3, 'Y')
    rect(4, 7, 8, 2, 'S')
    rect(5, 5, 2, 2, 'E')
    rect(9, 6, 2, 2, 'E')
    rect(7, 4, 2, 2, 'G')
  }),
  food_egg_omelette: icon(({ rect }) => {
    rect(2, 8, 12, 5, 'M')
    rect(3, 6, 10, 5, 'Y')
    rect(4, 5, 8, 2, 'S')
    rect(6, 7, 2, 1, 'C')
    rect(9, 6, 2, 1, 'G')
    rect(5, 9, 3, 1, 'D')
  }),
  // Soups & Stews
  food_potato_stew: icon(({ rect }) => {
    rect(3, 7, 10, 6, 'B')
    rect(2, 8, 12, 3, 'A')
    rect(4, 6, 8, 3, 'D')
    rect(5, 6, 2, 2, 'S')
    rect(8, 6, 2, 2, 'C')
    rect(10, 7, 1, 1, 'W')
    rect(6, 3, 1, 2, 'M')
    rect(9, 2, 1, 3, 'M')
  }),
  food_pumpkin_pie: icon(({ rect }) => {
    rect(2, 9, 12, 4, 'D')
    rect(3, 7, 10, 3, 'C')
    rect(4, 6, 8, 2, 'Y')
    rect(7, 4, 2, 2, 'W')
    rect(3, 11, 10, 2, 'B')
  }),
  food_berry_broth: icon(({ rect }) => {
    rect(3, 7, 10, 6, 'R')
    rect(4, 6, 8, 3, 'P')
    rect(5, 6, 2, 2, 'C')
    rect(8, 7, 2, 1, 'W')
    rect(7, 3, 1, 2, 'M')
    rect(9, 4, 1, 2, 'M')
  }),
  // Baked Goods
  food_country_loaf: icon(({ rect }) => {
    rect(2, 7, 12, 6, 'D')
    rect(3, 5, 10, 3, 'Y')
    rect(5, 4, 6, 2, 'S')
    rect(5, 6, 1, 3, 'B')
    rect(8, 6, 1, 3, 'B')
    rect(11, 6, 1, 3, 'B')
  }),
  food_berry_tart: icon(({ rect }) => {
    rect(2, 8, 12, 5, 'D')
    rect(3, 7, 10, 2, 'S')
    rect(4, 5, 8, 3, 'W')
    rect(5, 4, 2, 2, 'C')
    rect(9, 4, 2, 2, 'P')
    rect(7, 3, 2, 2, 'C')
  }),
  food_coconut_pie: icon(({ rect }) => {
    rect(2, 9, 12, 4, 'D')
    rect(3, 6, 10, 4, 'W')
    rect(4, 5, 8, 2, 'M')
    rect(5, 7, 2, 1, 'S')
    rect(9, 7, 2, 1, 'S')
    rect(7, 4, 2, 1, 'Y')
  }),
  food_herb_flatbread: icon(({ rect }) => {
    rect(2, 7, 12, 6, 'S')
    rect(3, 6, 10, 2, 'Y')
    rect(4, 8, 2, 2, 'G')
    rect(8, 9, 2, 2, 'L')
    rect(11, 7, 2, 2, 'G')
    rect(6, 10, 2, 1, 'D')
  }),
  // Drinks & Sweets (strictly zero mangoes)
  food_melon_cooler: icon(({ rect }) => {
    rect(5, 5, 6, 9, 'C')
    rect(5, 5, 6, 2, 'W')
    rect(6, 7, 2, 2, 'W')
    rect(8, 2, 1, 4, 'G')
    rect(9, 2, 2, 1, 'L')
    rect(5, 13, 6, 1, 'P')
  }),
  food_coconut_coffee: icon(({ rect }) => {
    rect(4, 5, 8, 9, 'B')
    rect(4, 5, 8, 3, 'W')
    rect(5, 6, 2, 2, 'M')
    rect(8, 2, 1, 4, 'C')
    rect(5, 9, 6, 2, 'D')
    rect(4, 13, 8, 1, 'E')
  }),
  food_halo_halo: icon(({ rect }) => {
    rect(4, 7, 8, 6, 'W')
    rect(5, 13, 6, 2, 'R')
    rect(5, 9, 6, 2, 'P')
    rect(5, 11, 6, 2, 'C')
    rect(5, 4, 6, 4, 'M')
    rect(6, 3, 4, 2, 'C')
    rect(9, 5, 2, 2, 'L')
    rect(7, 2, 2, 1, 'Y')
  }),
  // Step O+ chicken dishes (16x16, locked 20-color palette)
  dish_chicken_pastil: icon(({ rect, px }) => {
    rect(2, 6, 12, 7, 'K')
    rect(3, 7, 10, 5, 'F')
    rect(4, 6, 8, 3, 'G')
    rect(5, 7, 6, 3, 'S')
    rect(6, 8, 4, 2, 'D')
    px(6, 7, 'B')
    px(9, 8, 'B')
    px(4, 9, 'L')
  }),
  dish_fried_chicken: icon(({ rect, px }) => {
    rect(2, 8, 12, 5, 'K')
    rect(3, 9, 10, 3, 'W')
    rect(4, 5, 5, 5, 'K')
    rect(5, 6, 3, 3, 'O')
    px(6, 6, 'Y')
    rect(8, 6, 5, 4, 'K')
    rect(9, 7, 3, 2, 'D')
    px(10, 7, 'O')
    px(11, 10, 'W')
  }),
  dish_coconut_chicken: icon(({ rect, px }) => {
    rect(2, 7, 12, 6, 'K')
    rect(3, 8, 10, 4, 'R')
    rect(3, 6, 10, 3, 'W')
    rect(4, 7, 8, 2, 'S')
    rect(5, 7, 3, 2, 'D')
    rect(9, 7, 2, 2, 'Y')
    px(6, 5, 'G')
    px(9, 4, 'M')
  }),
  dish_cheesy_chicken: icon(({ rect, px }) => {
    rect(2, 6, 12, 7, 'K')
    rect(3, 7, 10, 5, 'A')
    rect(4, 7, 8, 4, 'Y')
    rect(5, 8, 3, 2, 'O')
    rect(8, 7, 3, 2, 'B')
    px(6, 7, 'W')
    px(10, 9, 'D')
    px(7, 4, 'M')
  }),
  dish_truffle_roast: icon(({ rect, px }) => {
    rect(1, 9, 14, 4, 'K')
    rect(2, 10, 12, 2, 'W')
    rect(3, 5, 10, 5, 'K')
    rect(4, 6, 8, 4, 'B')
    rect(5, 6, 6, 2, 'O')
    px(6, 6, 'Y')
    px(8, 8, 'E')
    px(3, 8, 'W')
    px(12, 8, 'W')
    px(5, 9, 'G')
    px(10, 9, 'L')
  }),
  // Coffee Maker drinks (16x16, locked 20-color palette)
  dish_americano: icon(({ rect, px }) => {
    rect(4, 6, 7, 7, 'K')
    rect(5, 7, 5, 5, 'R')
    rect(5, 7, 5, 2, 'K')
    rect(5, 8, 5, 1, 'E')
    rect(11, 7, 2, 4, 'K')
    px(11, 8, 'R')
    px(11, 9, 'R')
    px(6, 4, 'M')
    px(8, 3, 'W')
    px(7, 2, 'M')
  }),
  dish_caramel_macchiato: icon(({ rect, px }) => {
    rect(4, 4, 8, 10, 'K')
    rect(5, 5, 6, 8, 'W')
    rect(5, 5, 6, 2, 'Y')
    rect(5, 7, 6, 2, 'S')
    rect(5, 9, 6, 2, 'B')
    rect(5, 11, 6, 2, 'E')
    px(6, 5, 'O')
    px(9, 5, 'O')
    px(7, 6, 'D')
    px(8, 2, 'C')
    px(9, 3, 'W')
  }),
}
