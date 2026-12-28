/**
 * Step L procedural 16x16 intermediate item icons (locked 20-color palette, zero emojis).
 */
import type { Matrix } from '../spriteBaker.ts'
import { art } from './pois.ts'

const icon = (paint: Parameters<typeof art>[1]) => art(16, paint)

export const expandedRecipeIcons = {
  icon_wood_chips: icon(({ rect }) => {
    rect(2, 9, 4, 3, 'B')
    rect(3, 9, 2, 1, 'D')
    rect(7, 10, 5, 3, 'D')
    rect(8, 10, 3, 1, 'S')
    rect(5, 5, 4, 3, 'B')
    rect(6, 5, 2, 1, 'S')
    rect(10, 6, 4, 2, 'E')
  }),
  icon_bamboo_slats: icon(({ rect }) => {
    rect(2, 3, 3, 10, 'G')
    rect(3, 4, 1, 8, 'L')
    rect(6, 3, 3, 10, 'F')
    rect(7, 4, 1, 8, 'G')
    rect(10, 3, 3, 10, 'G')
    rect(11, 4, 1, 8, 'L')
  }),
  icon_wooden_stakes: icon(({ rect }) => {
    rect(3, 4, 3, 9, 'B')
    rect(4, 2, 1, 2, 'D')
    rect(7, 5, 3, 8, 'D')
    rect(8, 3, 1, 2, 'S')
    rect(11, 4, 3, 9, 'B')
    rect(12, 2, 1, 2, 'S')
  }),
  icon_shipping_crate: icon(({ rect }) => {
    rect(2, 3, 12, 11, 'K')
    rect(3, 4, 10, 9, 'D')
    rect(3, 4, 10, 2, 'S')
    rect(3, 7, 10, 2, 'B')
    rect(7, 4, 2, 9, 'B')
    rect(4, 11, 8, 2, 'E')
  }),
  icon_charcoal: icon(({ rect }) => {
    rect(4, 5, 8, 8, 'K')
    rect(5, 6, 6, 6, 'V')
    rect(6, 6, 3, 2, 'A')
    rect(4, 10, 3, 2, 'C')
    rect(9, 9, 2, 2, 'Y')
  }),
  icon_fired_bricks: icon(({ rect }) => {
    rect(2, 8, 6, 4, 'C')
    rect(3, 8, 4, 1, 'S')
    rect(8, 8, 6, 4, 'B')
    rect(5, 4, 6, 4, 'C')
    rect(6, 4, 4, 1, 'S')
  }),
  icon_ceramic_pot: icon(({ rect }) => {
    rect(5, 3, 6, 2, 'D')
    rect(4, 5, 8, 7, 'C')
    rect(5, 6, 3, 4, 'S')
    rect(5, 12, 6, 2, 'B')
  }),
  icon_smooth_cobble: icon(({ rect }) => {
    rect(2, 6, 12, 7, 'A')
    rect(3, 5, 10, 6, 'R')
    rect(4, 6, 4, 2, 'M')
    rect(9, 7, 3, 2, 'M')
    rect(5, 9, 6, 2, 'W')
  }),
  icon_rich_mulch: icon(({ rect }) => {
    rect(3, 7, 10, 6, 'E')
    rect(4, 5, 8, 4, 'B')
    rect(5, 6, 2, 2, 'G')
    rect(9, 7, 2, 2, 'L')
    rect(6, 9, 3, 2, 'D')
  }),
  icon_super_fertilizer: icon(({ rect }) => {
    rect(4, 4, 8, 10, 'K')
    rect(5, 5, 6, 8, 'G')
    rect(5, 5, 6, 2, 'L')
    rect(7, 7, 2, 4, 'Y')
    rect(6, 8, 4, 2, 'Y')
  }),
  icon_lagoon_fry: icon(({ rect }) => {
    rect(3, 6, 9, 5, 'U')
    rect(11, 5, 2, 7, 'T')
    rect(4, 7, 2, 2, 'W')
    rect(6, 8, 4, 2, 'T')
  }),
  icon_golden_fry: icon(({ rect }) => {
    rect(3, 6, 9, 5, 'Y')
    rect(11, 5, 2, 7, 'S')
    rect(4, 7, 2, 2, 'W')
    rect(6, 8, 4, 2, 'C')
  }),
  icon_flour: icon(({ rect }) => {
    rect(4, 4, 8, 10, 'K')
    rect(5, 5, 6, 8, 'W')
    rect(5, 6, 6, 2, 'M')
    rect(6, 9, 4, 2, 'S')
    rect(6, 3, 4, 1, 'D')
  }),
  icon_animal_feed: icon(({ rect }) => {
    rect(3, 5, 10, 9, 'K')
    rect(4, 6, 8, 7, 'D')
    rect(5, 7, 6, 3, 'Y')
    rect(5, 10, 3, 2, 'C')
    rect(8, 10, 3, 2, 'G')
  }),
  icon_wildflower_seeds: icon(({ rect }) => {
    rect(4, 5, 8, 9, 'S')
    rect(5, 6, 6, 7, 'W')
    rect(6, 7, 2, 2, 'P')
    rect(9, 8, 2, 2, 'Y')
    rect(7, 10, 2, 2, 'C')
  }),
  icon_obsidian: icon(({ rect }) => {
    rect(4, 3, 8, 10, 'K')
    rect(5, 4, 6, 8, 'V')
    rect(6, 5, 2, 4, 'P')
    rect(8, 7, 2, 3, 'A')
  }),
  icon_crystal: icon(({ rect }) => {
    rect(6, 2, 4, 12, 'T')
    rect(3, 6, 3, 7, 'U')
    rect(10, 5, 3, 8, 'U')
    rect(7, 3, 2, 5, 'W')
  }),
} satisfies Record<string, Matrix>
