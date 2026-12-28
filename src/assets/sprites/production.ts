/**
 * Step F procedural pixel sprites: production buildings (32x32, 32x16, 16x16),
 * new resource/meal icons and buff icons. Strictly locked 20-color palette, zero emojis.
 */
import { art } from './pois.ts'

// ---- production buildings --------------------------------------------------

const deep_quarry = art(32, ({ rect, line }) => {
  // stone rim and stepped excavation pit
  rect(2, 10, 28, 20, 'R')
  rect(2, 26, 28, 4, 'A')
  rect(5, 13, 22, 14, 'A')
  rect(8, 16, 16, 10, 'V')
  rect(10, 19, 12, 6, 'K')
  // ore glints and clay ledges inside the pit
  rect(7, 15, 3, 2, 'D')
  rect(22, 16, 3, 2, 'D')
  rect(11, 21, 2, 2, 'T')
  rect(18, 22, 2, 2, 'Y')
  rect(14, 17, 3, 2, 'R')
  // timber gantry frame and crane arm
  rect(4, 3, 3, 21, 'B')
  rect(4, 3, 1, 21, 'D')
  rect(25, 3, 3, 21, 'B')
  rect(25, 3, 1, 21, 'D')
  rect(3, 2, 26, 3, 'D')
  rect(3, 4, 26, 1, 'B')
  line(7, 5, 11, 10, 'B')
  line(24, 5, 20, 10, 'B')
  // hoist rope and loaded wooden bucket
  rect(15, 5, 2, 10, 'S')
  rect(13, 13, 6, 4, 'B')
  rect(14, 12, 4, 2, 'R')
  // side minecart rails and cart
  line(2, 27, 8, 27, 'M')
  rect(2, 22, 6, 4, 'B')
  rect(3, 21, 4, 2, 'R')
  rect(4, 21, 1, 1, 'M')
  rect(3, 26, 1, 2, 'V')
  rect(6, 26, 1, 2, 'V')
})

const composter = art(16, ({ rect }) => {
  // wooden slatted bin
  rect(2, 6, 12, 8, 'D')
  rect(2, 6, 12, 1, 'S')
  for (const y of [8, 11]) rect(2, y, 12, 1, 'B')
  rect(2, 6, 2, 8, 'B')
  rect(12, 6, 2, 8, 'B')
  // iron corner strap
  rect(2, 9, 12, 1, 'A')
  // rich dark compost mound peeking out the top
  rect(3, 4, 10, 3, 'E')
  rect(5, 3, 6, 1, 'E')
  rect(4, 5, 2, 1, 'B')
  rect(9, 4, 2, 1, 'B')
  // tiny green sprout
  rect(7, 1, 2, 3, 'G')
  rect(6, 1, 1, 1, 'L')
  rect(9, 2, 1, 1, 'L')
})

const fish_hatchery = art(
  32,
  ({ rect, line }) => {
    // timber deck base
    rect(1, 12, 30, 3, 'B')
    rect(1, 12, 30, 1, 'D')
    // left water tank
    rect(2, 4, 12, 9, 'D')
    rect(2, 4, 12, 1, 'S')
    rect(3, 6, 10, 5, 'O')
    rect(3, 5, 10, 3, 'U')
    rect(4, 6, 3, 1, 'T')
    rect(8, 7, 2, 1, 'Y')
    rect(5, 8, 2, 1, 'T')
    // right water tank
    rect(18, 4, 12, 9, 'D')
    rect(18, 4, 12, 1, 'S')
    rect(19, 6, 10, 5, 'O')
    rect(19, 5, 10, 3, 'U')
    rect(21, 6, 2, 1, 'C')
    rect(25, 7, 3, 1, 'T')
    rect(22, 8, 2, 1, 'W')
    // connecting pipe and pump spout
    rect(14, 7, 4, 2, 'R')
    rect(14, 7, 4, 1, 'M')
    rect(15, 2, 2, 5, 'R')
    rect(14, 1, 4, 2, 'A')
    line(13, 3, 14, 3, 'T')
    line(18, 3, 19, 3, 'T')
  },
  true,
  16,
)

const animal_barn = art(32, ({ rect, line }) => {
  // pitched coral-red timber roof
  for (let i = 0; i < 8; i++) {
    rect(11 - i, 2 + i, 10 + i * 2, 1, 'C')
    if (i % 2 === 1) rect(11 - i, 2 + i, 10 + i * 2, 1, 'P')
  }
  rect(2, 10, 28, 3, 'W')
  rect(2, 12, 28, 1, 'R')
  // barn main walls
  rect(3, 13, 26, 17, 'C')
  rect(3, 13, 2, 17, 'W')
  rect(27, 13, 2, 17, 'W')
  rect(3, 28, 26, 2, 'A')
  // hayloft window
  rect(13, 14, 6, 4, 'E')
  rect(13, 13, 6, 1, 'W')
  rect(14, 16, 4, 2, 'Y')
  // white cross-braced double doors
  rect(10, 20, 12, 9, 'B')
  rect(10, 20, 12, 1, 'W')
  rect(10, 28, 12, 1, 'W')
  rect(15, 20, 2, 9, 'W')
  line(11, 21, 14, 27, 'W')
  line(14, 21, 11, 27, 'W')
  line(17, 21, 20, 27, 'W')
  line(20, 21, 17, 27, 'W')
  // feeding trough on the left front
  rect(5, 25, 4, 4, 'D')
  rect(6, 25, 2, 2, 'Y')
  // milk bin on the right front
  rect(23, 25, 4, 4, 'R')
  rect(24, 24, 2, 2, 'W')
})

const chicken_coop = art(32, ({ rect }) => {
  // shingled roof
  for (let i = 0; i < 6; i++) rect(6 - Math.floor(i / 2), 4 + i, 14 + i, 1, i % 2 ? 'B' : 'C')
  rect(3, 10, 16, 2, 'S')
  // wooden coop house
  rect(4, 12, 14, 17, 'D')
  rect(4, 12, 2, 17, 'B')
  rect(16, 12, 2, 17, 'B')
  rect(4, 27, 14, 2, 'B')
  // small coop door and ramp
  rect(8, 21, 6, 7, 'E')
  rect(8, 20, 6, 1, 'S')
  rect(9, 26, 4, 4, 'S')
  rect(10, 28, 2, 1, 'B')
  // window
  rect(8, 14, 6, 4, 'U')
  rect(10, 14, 1, 4, 'S')
  rect(8, 16, 6, 1, 'S')
  // mesh wire run & egg nest box on the right
  rect(18, 16, 11, 13, 'D')
  rect(19, 17, 9, 10, 'G')
  for (let x = 20; x < 28; x += 2) rect(x, 17, 1, 10, 'R')
  for (let y = 19; y < 27; y += 3) rect(19, y, 9, 1, 'R')
  // side egg box with little eggs
  rect(18, 22, 11, 6, 'D')
  rect(19, 23, 9, 4, 'E')
  rect(20, 24, 2, 2, 'W')
  rect(23, 24, 2, 2, 'S')
  rect(26, 24, 2, 2, 'W')
})

const seed_mill = art(32, ({ rect }) => {
  // tall cylindrical silo on the right
  rect(18, 4, 10, 26, 'R')
  rect(19, 4, 3, 26, 'M')
  rect(25, 4, 3, 26, 'A')
  for (let y = 9; y < 29; y += 5) rect(18, y, 10, 1, 'A')
  // conical silo dome roof
  rect(19, 2, 8, 2, 'C')
  rect(21, 1, 4, 1, 'C')
  // wooden millhouse on the left
  for (let i = 0; i < 4; i++) rect(6 - i, 12 + i, 10 + i * 2, 1, 'C')
  rect(3, 16, 15, 14, 'S')
  rect(3, 16, 2, 14, 'D')
  rect(16, 16, 2, 14, 'D')
  rect(3, 28, 15, 2, 'A')
  // wooden grain hopper and spout
  rect(6, 18, 8, 4, 'D')
  rect(7, 18, 6, 2, 'Y')
  rect(9, 22, 2, 2, 'B')
  // arched doorway
  rect(7, 24, 6, 5, 'E')
  rect(8, 25, 4, 4, 'B')
  // chute connecting silo to mill
  rect(16, 11, 4, 3, 'R')
})

const bakery = art(
  32,
  ({ rect }) => {
    // chimney
    rect(6, 0, 4, 7, 'A')
    rect(6, 0, 4, 1, 'R')
    // domed brick oven on the left
    rect(3, 5, 14, 10, 'C')
    rect(5, 3, 10, 3, 'C')
    rect(3, 8, 14, 1, 'B')
    rect(3, 11, 14, 1, 'B')
    rect(2, 13, 16, 2, 'R')
    // glowing oven arch
    rect(6, 8, 8, 6, 'E')
    rect(7, 7, 6, 2, 'E')
    rect(7, 10, 6, 3, 'Y')
    rect(8, 9, 4, 2, 'C')
    rect(9, 11, 2, 2, 'W')
    // wooden proofing table on the right
    rect(19, 8, 11, 3, 'D')
    rect(19, 8, 11, 1, 'S')
    rect(20, 11, 2, 4, 'B')
    rect(27, 11, 2, 4, 'B')
    // golden loaf and flour bowl on the table
    rect(20, 5, 5, 3, 'Y')
    rect(21, 4, 3, 1, 'S')
    rect(26, 6, 3, 2, 'W')
    rect(26, 5, 3, 1, 'M')
  },
  true,
  16,
)

export const productionBuildings = {
  deep_quarry,
  composter,
  fish_hatchery,
  animal_barn,
  chicken_coop,
  seed_mill,
  bakery,
}

// ---- resource, meal and buff icons -----------------------------------------

const icon = (paint: Parameters<typeof art>[1]) => art(16, paint)

export const productionIcons = {
  icon_clay: icon(({ rect }) => {
    rect(4, 6, 8, 6, 'D')
    rect(5, 5, 6, 2, 'D')
    rect(3, 8, 10, 4, 'B')
    rect(5, 6, 3, 2, 'S')
    rect(9, 9, 3, 2, 'E')
  }),
  icon_iron: icon(({ rect }) => {
    rect(3, 5, 10, 8, 'A')
    rect(5, 3, 6, 3, 'R')
    rect(4, 6, 3, 3, 'M')
    rect(9, 7, 3, 3, 'R')
    rect(6, 10, 4, 2, 'V')
  }),
  icon_berry: icon(({ rect }) => {
    rect(7, 2, 2, 2, 'F')
    rect(5, 3, 2, 2, 'G')
    rect(9, 3, 2, 2, 'L')
    rect(3, 6, 5, 5, 'C')
    rect(8, 6, 5, 5, 'P')
    rect(5, 9, 6, 5, 'C')
    rect(4, 7, 1, 2, 'W')
    rect(9, 7, 1, 1, 'W')
  }),
  icon_coconut: icon(({ rect }) => {
    rect(4, 4, 8, 9, 'B')
    rect(3, 6, 10, 5, 'B')
    rect(5, 5, 3, 2, 'D')
    rect(7, 9, 1, 1, 'E')
    rect(9, 8, 1, 1, 'E')
    rect(8, 10, 1, 1, 'E')
    rect(4, 10, 8, 2, 'E')
  }),
  icon_coin: icon(({ rect }) => {
    rect(4, 3, 8, 10, 'Y')
    rect(3, 5, 10, 6, 'Y')
    rect(5, 4, 3, 2, 'W')
    rect(6, 6, 4, 4, 'D')
    rect(7, 7, 2, 2, 'Y')
  }),
  icon_bread: icon(({ rect }) => {
    rect(2, 7, 12, 6, 'D')
    rect(3, 5, 10, 3, 'Y')
    rect(5, 4, 6, 2, 'Y')
    rect(5, 6, 1, 3, 'B')
    rect(8, 6, 1, 3, 'B')
    rect(11, 6, 1, 3, 'B')
    rect(3, 11, 10, 2, 'B')
  }),
  icon_scone: icon(({ rect }) => {
    rect(3, 7, 10, 6, 'Y')
    rect(5, 5, 6, 3, 'Y')
    rect(4, 6, 8, 2, 'S')
    rect(6, 4, 4, 2, 'W')
    rect(7, 3, 2, 2, 'C')
  }),
  icon_hash: icon(({ rect }) => {
    rect(2, 8, 12, 5, 'A')
    rect(3, 7, 10, 2, 'R')
    rect(4, 6, 3, 3, 'D')
    rect(8, 6, 4, 3, 'S')
    rect(6, 4, 4, 4, 'W')
    rect(7, 5, 2, 2, 'Y')
  }),
  icon_tart: icon(({ rect }) => {
    rect(2, 8, 12, 5, 'D')
    rect(3, 7, 10, 2, 'S')
    rect(3, 5, 10, 3, 'W')
    rect(5, 4, 2, 2, 'C')
    rect(9, 4, 2, 2, 'P')
    rect(7, 3, 2, 2, 'C')
  }),
  icon_flatbread: icon(({ rect }) => {
    rect(2, 6, 12, 7, 'S')
    rect(3, 5, 10, 2, 'Y')
    rect(4, 7, 3, 2, 'E')
    rect(9, 8, 3, 2, 'E')
    rect(6, 10, 2, 2, 'G')
    rect(11, 6, 2, 2, 'W')
  }),
  icon_buff_growth: icon(({ rect }) => {
    rect(7, 7, 2, 7, 'G')
    rect(4, 6, 3, 3, 'L')
    rect(9, 6, 3, 3, 'L')
    rect(6, 2, 4, 4, 'L')
  }),
  icon_buff_swing: icon(({ rect, line }) => {
    line(3, 13, 12, 3, 'Y')
    line(4, 13, 13, 4, 'W')
    rect(9, 2, 4, 4, 'C')
    rect(2, 7, 3, 1, 'T')
    rect(3, 10, 3, 1, 'T')
  }),
  icon_buff_crit: icon(({ rect }) => {
    rect(4, 3, 8, 2, 'Y')
    rect(4, 11, 8, 2, 'Y')
    rect(2, 5, 2, 6, 'Y')
    rect(12, 5, 2, 6, 'Y')
    rect(6, 6, 4, 4, 'W')
  }),
  icon_buff_drops: icon(({ rect }) => {
    rect(6, 2, 4, 4, 'Y')
    rect(4, 5, 8, 4, 'Y')
    rect(7, 9, 2, 5, 'Y')
    rect(2, 7, 2, 2, 'T')
    rect(12, 7, 2, 2, 'T')
  }),
}
