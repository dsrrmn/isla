/** The Island Cabin outside, and the indoor-only furniture and appliance catalog. */
import { art } from './pois.ts'

export const cabinExterior = {
  island_cabin: art(32, ({ rect, line }) => {
    // chimney behind the right slope
    rect(22, 2, 5, 9, 'A')
    rect(21, 1, 7, 2, 'R')
    // walls
    rect(4, 17, 24, 14, 'D')
    for (let y = 20; y < 31; y += 3) line(4, y, 27, y, 'B')
    rect(4, 30, 24, 1, 'E')
    // pitched roof
    for (let i = 0; i < 13; i++) rect(15 - i, 5 + i, 2 + i * 2, 1, i % 3 === 2 ? 'B' : 'C')
    rect(2, 17, 28, 2, 'B')
    rect(14, 10, 4, 4, 'Y')
    line(15, 10, 15, 13, 'B')
    // door over the bottom-left tile
    rect(5, 21, 8, 10, 'B')
    rect(6, 22, 6, 9, 'E')
    rect(10, 26, 1, 2, 'Y')
    // window
    rect(17, 21, 8, 7, 'S')
    rect(18, 22, 6, 5, 'T')
    line(21, 22, 21, 26, 'S')
    line(18, 24, 23, 24, 'S')
    rect(17, 28, 8, 1, 'B')
  }),
}

export const cabinIcons = {
  icon_cabin: art(16, ({ rect }) => {
    rect(10, 2, 2, 4, 'A')
    for (let i = 0; i < 6; i++) rect(7 - i, 2 + i, 2 + i * 2, 1, 'C')
    rect(3, 8, 10, 6, 'D')
    rect(5, 10, 3, 4, 'E')
    rect(10, 10, 2, 2, 'T')
  }),
}

const fireplace = (frame: 0 | 1) =>
  art(
    32,
    ({ rect }) => {
      rect(2, 1, 28, 14, 'R')
      rect(1, 1, 30, 2, 'B')
      rect(1, 14, 30, 2, 'A')
      for (const x of [4, 25]) for (const y of [4, 8, 12]) rect(x, y, 3, 1, 'A')
      rect(9, 5, 14, 9, 'K')
      const flames = frame ? [[11, 4], [14, 6], [17, 5], [20, 3]] : [[11, 3], [14, 5], [17, 7], [20, 4]]
      for (const [x, h] of flames) {
        rect(x, 13 - h, 2, h, 'C')
        rect(x, 14 - h, 2, h - 2, 'Y')
      }
      rect(10, 12, 12, 2, 'B')
    },
    true,
    16,
  )

// Side art faces west (east is its mirror); back art faces north. Two-wide items stand 16x32 when turned.
const sides = {
  double_bed_side: art(32, ({ rect }) => {
    rect(25, 2, 6, 28, 'B')
    rect(28, 3, 2, 26, 'D')
    rect(2, 3, 23, 26, 'W')
    rect(19, 5, 5, 10, 'M')
    rect(19, 17, 5, 10, 'M')
    rect(4, 3, 13, 26, 'C')
    rect(15, 3, 2, 26, 'S')
    for (let y = 6; y < 27; y += 6) rect(7, y, 5, 2, 'P')
    rect(1, 3, 3, 26, 'B')
  }),
  double_bed_back: art(32, ({ rect }) => {
    rect(3, 1, 26, 3, 'B')
    rect(3, 4, 26, 21, 'C')
    rect(3, 17, 26, 2, 'S')
    for (let x = 6; x < 27; x += 6) rect(x, 8, 2, 5, 'P')
    rect(3, 19, 26, 5, 'W')
    rect(2, 23, 28, 8, 'B')
    rect(4, 25, 24, 2, 'D')
  }),
  cozy_couch_side: art(16, ({ rect }) => {
    rect(3, 3, 8, 26, 'G')
    rect(10, 2, 5, 28, 'F')
    rect(2, 1, 10, 6, 'F')
    rect(2, 25, 10, 6, 'F')
    rect(4, 16, 5, 1, 'F')
    rect(6, 8, 4, 6, 'Y')
  }, true, 32),
  cozy_couch_back: art(32, ({ rect }) => {
    rect(3, 2, 26, 11, 'F')
    rect(4, 3, 24, 1, 'G')
    rect(1, 5, 4, 9, 'F')
    rect(27, 5, 4, 9, 'F')
    rect(16, 4, 1, 8, 'G')
    rect(3, 14, 3, 1, 'E')
    rect(26, 14, 3, 1, 'E')
  }, true, 16),
  wooden_table_side: art(16, ({ rect }) => {
    rect(3, 2, 10, 24, 'D')
    rect(3, 2, 1, 24, 'S')
    rect(3, 26, 10, 2, 'B')
    rect(3, 28, 2, 3, 'B')
    rect(11, 28, 2, 3, 'B')
    rect(6, 7, 3, 5, 'M')
    rect(7, 17, 3, 4, 'U')
    rect(8, 16, 1, 1, 'C')
  }, true, 32),
  kitchen_sink_counter_side: art(16, ({ rect }) => {
    rect(2, 2, 12, 24, 'M')
    rect(2, 26, 12, 5, 'D')
    rect(5, 6, 7, 10, 'U')
    rect(12, 10, 2, 2, 'R')
    rect(10, 10, 2, 1, 'R')
    rect(6, 20, 5, 3, 'C')
    rect(7, 28, 2, 1, 'Y')
  }, true, 32),
  fireplace_side: art(16, ({ rect }) => {
    rect(5, 2, 10, 28, 'R')
    rect(4, 1, 12, 3, 'B')
    rect(4, 28, 12, 3, 'A')
    for (const y of [6, 24]) rect(8, y, 4, 1, 'A')
    rect(2, 9, 6, 14, 'K')
    rect(3, 11, 3, 10, 'C')
    rect(4, 14, 2, 5, 'Y')
  }, true, 32),
  dining_chair_side: art(16, ({ rect }) => {
    rect(10, 1, 2, 11, 'B')
    rect(4, 8, 8, 3, 'D')
    rect(4, 11, 2, 4, 'B')
    rect(10, 11, 2, 4, 'B')
  }),
  dining_chair_back: art(16, ({ rect }) => {
    rect(3, 9, 10, 3, 'D')
    rect(3, 12, 2, 3, 'B')
    rect(11, 12, 2, 3, 'B')
    rect(4, 2, 8, 3, 'B')
    rect(4, 5, 2, 7, 'B')
    rect(10, 5, 2, 7, 'B')
    rect(7, 5, 2, 5, 'D')
  }),
  kitchen_stove_side: art(16, ({ rect }) => {
    rect(3, 4, 11, 11, 'R')
    rect(3, 4, 11, 3, 'V')
    rect(5, 5, 4, 1, 'C')
    rect(2, 8, 2, 6, 'A')
    rect(4, 9, 1, 4, 'Y')
    rect(11, 2, 3, 2, 'A')
  }),
  kitchen_stove_back: art(16, ({ rect }) => {
    rect(2, 4, 12, 11, 'R')
    rect(2, 4, 12, 3, 'V')
    for (const y of [9, 11]) rect(5, y, 6, 1, 'A')
    rect(8, 2, 4, 2, 'A')
  }),
}

export const indoorDecor = {
  ...sides,
  double_bed: art(32, ({ rect }) => {
    rect(2, 1, 28, 6, 'B')
    rect(3, 2, 26, 2, 'D')
    rect(3, 7, 26, 23, 'W')
    rect(5, 8, 10, 5, 'M')
    rect(17, 8, 10, 5, 'M')
    rect(3, 15, 26, 13, 'C')
    rect(3, 15, 26, 2, 'S')
    for (let x = 6; x < 27; x += 6) rect(x, 20, 2, 5, 'P')
    rect(3, 28, 26, 3, 'B')
  }),
  cozy_couch: art(
    32,
    ({ rect }) => {
      rect(3, 1, 26, 7, 'F')
      rect(2, 6, 28, 7, 'G')
      rect(1, 4, 5, 10, 'F')
      rect(26, 4, 5, 10, 'F')
      rect(16, 8, 1, 4, 'F')
      rect(7, 3, 6, 4, 'Y')
      rect(3, 14, 3, 1, 'E')
      rect(26, 14, 3, 1, 'E')
    },
    true,
    16,
  ),
  wooden_table: art(
    32,
    ({ rect }) => {
      rect(2, 3, 28, 6, 'D')
      rect(2, 3, 28, 1, 'S')
      rect(2, 9, 28, 2, 'B')
      rect(3, 11, 3, 4, 'B')
      rect(26, 11, 3, 4, 'B')
      rect(9, 4, 5, 3, 'M')
      rect(20, 2, 3, 4, 'U')
      rect(20, 1, 1, 1, 'C')
      rect(22, 1, 1, 1, 'Y')
    },
    true,
    16,
  ),
  dining_chair: art(16, ({ rect }) => {
    rect(4, 1, 8, 3, 'B')
    rect(4, 4, 2, 5, 'B')
    rect(10, 4, 2, 5, 'B')
    rect(7, 4, 2, 5, 'D')
    rect(3, 9, 10, 3, 'D')
    rect(3, 12, 2, 3, 'B')
    rect(11, 12, 2, 3, 'B')
  }),
  bookshelf: art(16, ({ rect }) => {
    rect(2, 1, 12, 14, 'B')
    rect(3, 2, 10, 12, 'E')
    for (const y of [2, 6, 10]) {
      ;['C', 'U', 'Y', 'G', 'P', 'S', 'T', 'C', 'M'].forEach((key, i) => {
        const short = i % 3 === 1 ? 1 : 0
        rect(3 + i, y + short, 1, 3 - short, key)
      })
      rect(3, y + 3, 10, 1, 'D')
    }
  }),
  woven_carpet: art(
    32,
    ({ rect }) => {
      rect(1, 2, 30, 28, 'U')
      rect(3, 4, 26, 24, 'S')
      rect(5, 6, 22, 20, 'C')
      rect(8, 9, 16, 14, 'S')
      for (let i = 0; i < 5; i++) rect(15 - i, 11 + i, 2 + i * 2, 10 - i * 2, 'U')
      for (let x = 2; x < 31; x += 3) {
        rect(x, 0, 1, 2, 'S')
        rect(x, 30, 1, 2, 'S')
      }
    },
    false,
  ),
  nightstand: art(16, ({ rect }) => {
    rect(3, 7, 10, 7, 'D')
    rect(3, 7, 10, 1, 'S')
    rect(4, 10, 8, 1, 'B')
    rect(7, 11, 2, 1, 'Y')
    rect(3, 14, 2, 1, 'B')
    rect(11, 14, 2, 1, 'B')
    rect(5, 2, 6, 3, 'Y')
    rect(7, 5, 2, 2, 'B')
  }),
  potted_monstera: art(16, ({ rect }) => {
    rect(5, 11, 6, 4, 'C')
    rect(4, 10, 8, 2, 'D')
    rect(7, 6, 2, 4, 'F')
    rect(2, 3, 5, 4, 'G')
    rect(9, 2, 5, 4, 'G')
    rect(5, 1, 5, 4, 'L')
    rect(3, 7, 4, 3, 'F')
    rect(10, 6, 4, 3, 'F')
    rect(4, 5, 1, 2, '.')
    rect(11, 4, 1, 2, '.')
  }),
  wall_painting: art(16, ({ rect }) => {
    rect(2, 3, 12, 10, 'B')
    rect(3, 4, 10, 8, 'T')
    rect(3, 9, 10, 3, 'U')
    rect(4, 8, 4, 2, 'S')
    rect(5, 6, 1, 2, 'B')
    rect(4, 5, 3, 2, 'G')
    rect(10, 5, 2, 2, 'Y')
  }),
  wall_window_curtain: art(32, ({ rect }) => {
    rect(1, 2, 30, 2, 'B')
    for (const x of [2, 22]) {
      rect(x, 4, 8, 24, 'C')
      rect(x + 2, 4, 1, 24, 'P')
      rect(x + 5, 4, 1, 24, 'P')
      rect(x, 17, 8, 2, 'Y')
    }
    for (let x = 10; x < 22; x += 3) rect(x, 4, 3, x % 2 ? 4 : 3, 'C')
  }),
  fireplace_0: fireplace(0),
  fireplace_1: fireplace(1),
  kitchen_stove: art(16, ({ rect }) => {
    rect(2, 4, 12, 11, 'R')
    rect(2, 4, 12, 3, 'V')
    rect(3, 5, 3, 1, 'C')
    rect(10, 5, 3, 1, 'C')
    rect(3, 8, 10, 1, 'A')
    rect(4, 9, 8, 5, 'V')
    rect(5, 10, 6, 2, 'Y')
    rect(4, 2, 4, 2, 'A')
  }),
  retro_fridge: art(16, ({ rect }) => {
    rect(3, 1, 10, 14, 'T')
    rect(4, 1, 8, 1, 'W')
    rect(11, 2, 2, 13, 'U')
    rect(3, 6, 10, 1, 'O')
    rect(5, 3, 1, 2, 'W')
    rect(5, 8, 1, 4, 'W')
    rect(8, 9, 2, 2, 'C')
  }),
  kitchen_sink_counter: art(
    32,
    ({ rect }) => {
      rect(1, 4, 30, 3, 'M')
      rect(1, 7, 30, 8, 'D')
      rect(8, 8, 1, 7, 'B')
      rect(16, 8, 1, 7, 'B')
      rect(24, 8, 1, 7, 'B')
      for (const x of [5, 12, 20, 27]) rect(x, 10, 2, 1, 'Y')
      rect(5, 4, 10, 2, 'U')
      rect(9, 1, 2, 3, 'R')
      rect(11, 1, 2, 1, 'R')
      rect(21, 2, 5, 2, 'C')
    },
    true,
    16,
  ),
  coffee_maker: art(16, ({ rect }) => {
    rect(3, 12, 10, 3, 'B')
    rect(4, 2, 8, 3, 'V')
    rect(9, 5, 3, 7, 'V')
    rect(4, 11, 8, 1, 'A')
    rect(5, 7, 4, 4, 'M')
    rect(5, 8, 4, 3, 'E')
    rect(6, 5, 2, 2, 'A')
    rect(10, 3, 1, 1, 'C')
  }),
  standing_lamp: art(16, ({ rect }) => {
    rect(5, 1, 6, 2, 'Y')
    rect(4, 3, 8, 3, 'Y')
    rect(6, 3, 2, 2, 'W')
    rect(7, 6, 2, 8, 'A')
    rect(5, 14, 6, 1, 'V')
  }),
  retro_radio: art(16, ({ rect, line }) => {
    line(10, 5, 13, 1, 'A')
    rect(2, 5, 12, 9, 'B')
    rect(3, 6, 10, 1, 'D')
    rect(3, 8, 5, 5, 'S')
    for (const y of [9, 11]) rect(4, y, 3, 1, 'E')
    rect(9, 8, 4, 2, 'T')
    rect(9, 11, 1, 2, 'Y')
    rect(12, 11, 1, 2, 'Y')
  }),
}
