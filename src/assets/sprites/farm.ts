/** Farming: soil, wild grass, crop stages, the well, the gate and the icons for farm goods. */
import { art } from './pois.ts'

type Paint = Parameters<typeof art>[1]
type Rect = Parameters<Paint>[0]['rect']
type Line = Parameters<Paint>[0]['line']

// ---- ground ----------------------------------------------------------------

const soil = (base: string, furrow: string, wet: boolean) =>
  art(
    16,
    ({ rect }) => {
      rect(0, 0, 16, 16, base)
      for (const y of [3, 7, 11, 15]) rect(0, y, 16, 1, furrow)
      for (const [x, y] of [[3, 1], [11, 5], [6, 9], [13, 13]]) rect(x, y, 2, 1, wet ? 'U' : 'D')
    },
    false,
  )

const tall_grass = art(
  16,
  ({ line, rect }) => {
    for (const [x, lean, h] of [[2, -1, 6], [4, 1, 9], [7, 0, 7], [9, -1, 10], [12, 1, 8], [13, 1, 5]]) {
      line(x, 15, x + lean, 15 - h, 'F')
      line(x + 1, 15, x + 1 + lean, 16 - h, 'G')
      rect(x + lean, 15 - h, 1, 2, 'L')
    }
  },
  false,
)

// ---- crops -----------------------------------------------------------------

const stems = (line: Line, h: number, xs = [3, 7, 11]) => {
  for (const x of xs) {
    line(x, 14, x, 14 - h, 'G')
    line(x, 13, x - 2, 14 - h, 'F')
    line(x, 13, x + 2, 14 - h, 'L')
  }
}

const sprout = art(16, ({ line }) => stems(line, 2, [4, 11]))

const wheat = [
  sprout,
  art(16, ({ line }) => stems(line, 5)),
  art(16, ({ line, rect }) => {
    stems(line, 8)
    for (const x of [3, 7, 11]) rect(x, 4, 1, 3, 'L')
  }),
  art(16, ({ line, rect }) => {
    for (const x of [2, 5, 8, 11, 13]) {
      line(x, 14, x, 7, 'D')
      rect(x - 1, 3, 2, 5, 'Y')
      rect(x, 2, 1, 1, 'S')
    }
  }),
]

const carrot = [
  sprout,
  art(16, ({ line }) => stems(line, 4, [4, 11])),
  art(16, ({ line, rect }) => {
    stems(line, 6, [4, 11])
    for (const x of [3, 10]) rect(x, 13, 3, 2, 'C')
  }),
  art(16, ({ line, rect }) => {
    stems(line, 7, [4, 11])
    for (const x of [2, 9]) {
      rect(x, 11, 5, 2, 'C')
      rect(x + 1, 13, 3, 2, 'C')
      rect(x + 1, 11, 2, 1, 'Y')
    }
  }),
]

const bush = (rect: Rect, size: number) => {
  rect(8 - size, 14 - size, size * 2, size, 'F')
  rect(9 - size, 13 - size, size * 2 - 2, size, 'G')
  rect(10 - size, 13 - size, 2, 1, 'L')
}

const potato = [
  sprout,
  art(16, ({ rect }) => bush(rect, 4)),
  art(16, ({ rect }) => {
    bush(rect, 6)
    rect(5, 6, 1, 1, 'W')
    rect(10, 7, 1, 1, 'W')
  }),
  art(16, ({ rect }) => {
    bush(rect, 6)
    for (const x of [2, 7, 11]) {
      rect(x, 12, 4, 3, 'D')
      rect(x + 1, 12, 2, 1, 'S')
    }
  }),
]

const vine = (line: Line, rect: Rect) => {
  line(1, 13, 14, 11, 'F')
  rect(2, 10, 3, 3, 'G')
  rect(11, 8, 3, 3, 'G')
  rect(12, 8, 2, 1, 'L')
}

const gourd = (skin: string, stripe: string, shine: string) => [
  sprout,
  art(16, ({ line, rect }) => vine(line, rect)),
  art(16, ({ line, rect }) => {
    vine(line, rect)
    rect(6, 10, 4, 4, skin)
    rect(7, 10, 1, 4, stripe)
  }),
  art(16, ({ line, rect }) => {
    vine(line, rect)
    rect(3, 7, 10, 8, skin)
    rect(4, 6, 8, 1, skin)
    for (const x of [5, 8, 11]) rect(x, 7, 1, 8, stripe)
    rect(4, 8, 1, 3, shine)
    rect(7, 4, 2, 2, 'F')
  }),
]

const crops = { wheat, carrot, potato, pumpkin: gourd('C', 'B', 'Y'), melon: gourd('G', 'F', 'L') }

export const farm = {
  farmland_dry: soil('B', 'E', false),
  farmland_wet: soil('E', 'K', true),
  tall_grass,
  ...(Object.fromEntries(
    Object.entries(crops).flatMap(([id, stages]) => stages.map((matrix, i) => [`crop_${id}_${i}`, matrix])),
  ) as Record<`crop_${keyof typeof crops}_${0 | 1 | 2 | 3}`, string[]>),
}

// ---- well and gate ---------------------------------------------------------

const stone_well = art(16, ({ rect }) => {
  rect(3, 3, 2, 7, 'B')
  rect(11, 3, 2, 7, 'B')
  rect(2, 1, 12, 3, 'C')
  rect(4, 0, 8, 1, 'C')
  rect(2, 3, 12, 1, 'E')
  rect(7, 4, 2, 4, 'D')
  rect(2, 9, 12, 6, 'R')
  rect(3, 9, 10, 2, 'U')
  rect(4, 9, 3, 1, 'T')
  for (const x of [5, 10]) rect(x, 12, 1, 3, 'A')
  rect(2, 12, 12, 1, 'A')
})

/** open: 0 shut, 1 half way, 2 wide */
const gate = (open: number) =>
  art(16, ({ rect }) => {
    const leaf = [6, 3, 1][open]
    for (const x of [2 + 0, 8 + (6 - leaf)]) {
      for (const y of [6, 10]) rect(x, y, leaf, 2, 'S')
      rect(x, 6, 1, 7, 'D')
      rect(x + leaf - 1, 6, 1, 7, 'D')
    }
    for (const x of [0, 14]) {
      rect(x, 3, 2, 12, 'B')
      rect(x, 3, 2, 1, 'Y')
    }
  })

const gateSide = (open: number) =>
  art(16, ({ rect }) => {
    if (open === 0) rect(7, 4, 2, 10, 'S')
    if (open === 1) for (let i = 0; i < 5; i++) rect(7 + i, 4 + i, 2, 3, 'S')
    if (open === 2) rect(8, 4, 7, 2, 'S')
    rect(6, 1, 4, 4, 'B')
    rect(6, 1, 4, 1, 'Y')
    rect(6, 11, 4, 4, 'B')
    rect(6, 11, 4, 1, 'Y')
  })

const crop_sign = art(16, ({ rect }) => {
  rect(7, 9, 2, 6, 'B')
  rect(7, 13, 2, 2, 'E')
  rect(2, 2, 12, 8, 'K')
  rect(3, 3, 10, 6, 'D')
  rect(3, 3, 10, 1, 'S')
  rect(3, 8, 10, 1, 'B')
})

export const farmStructures = {
  stone_well,
  crop_sign,
  fence_gate: gate(0),
  fence_gate_half: gate(1),
  fence_gate_open: gate(2),
  fence_gate_side: gateSide(0),
  fence_gate_side_half: gateSide(1),
  fence_gate_side_open: gateSide(2),
}

// ---- icons -----------------------------------------------------------------

const icon = (paint: Paint) => art(16, paint)

const seeds = (key: string, shine: string) =>
  icon(({ rect }) => {
    for (const [x, y] of [[3, 4], [9, 3], [6, 8], [11, 9], [3, 11]]) {
      rect(x, y, 2, 3, key)
      rect(x, y, 1, 1, shine)
    }
  })

export const farmIcons = {
  icon_hoe: icon(({ line, rect }) => {
    line(3, 14, 11, 4, 'B')
    line(4, 14, 12, 4, 'D')
    rect(7, 2, 8, 2, 'R')
    rect(7, 4, 2, 3, 'R')
    rect(7, 2, 8, 1, 'M')
  }),
  icon_watering_can: icon(({ line, rect }) => {
    rect(4, 7, 8, 7, 'U')
    rect(4, 7, 8, 1, 'T')
    line(12, 9, 14, 5, 'O')
    rect(13, 4, 2, 1, 'T')
    line(2, 9, 2, 13, 'O')
    line(2, 9, 4, 8, 'O')
    line(5, 6, 10, 4, 'O')
  }),
  icon_wheat: icon(({ line, rect }) => {
    for (const x of [4, 8, 12]) {
      line(8, 14, x, 7, 'D')
      rect(x - 1, 2, 3, 6, 'Y')
      rect(x, 2, 1, 1, 'S')
    }
    rect(6, 11, 5, 1, 'C')
  }),
  icon_wheat_seeds: seeds('G', 'L'),
  icon_carrot: icon(({ line, rect }) => {
    rect(7, 5, 6, 3, 'C')
    rect(6, 7, 5, 3, 'C')
    rect(4, 9, 4, 3, 'C')
    rect(3, 12, 2, 2, 'C')
    rect(8, 5, 3, 1, 'Y')
    line(11, 4, 13, 1, 'G')
    line(12, 5, 15, 4, 'L')
  }),
  icon_potato: icon(({ rect }) => {
    rect(4, 5, 8, 8, 'D')
    rect(2, 7, 12, 4, 'D')
    rect(5, 6, 3, 2, 'S')
    rect(9, 9, 1, 1, 'B')
    rect(5, 11, 1, 1, 'B')
  }),
  icon_pumpkin: icon(({ rect }) => {
    rect(2, 6, 12, 8, 'C')
    rect(3, 5, 10, 1, 'C')
    for (const x of [5, 8, 11]) rect(x, 5, 1, 9, 'B')
    rect(3, 7, 1, 3, 'Y')
    rect(7, 2, 2, 3, 'F')
  }),
  icon_pumpkin_seeds: seeds('S', 'W'),
  icon_melon_slice: icon(({ rect }) => {
    for (let i = 0; i < 6; i++) rect(7 - i, 3 + i, 2 + i * 2, 1, 'C')
    rect(1, 9, 14, 2, 'C')
    rect(1, 11, 14, 1, 'W')
    rect(2, 12, 12, 2, 'G')
    for (const [x, y] of [[7, 6], [5, 9], [10, 8]]) rect(x, y, 1, 2, 'K')
  }),
  icon_melon_seeds: seeds('E', 'B'),
  icon_compost: icon(({ rect }) => {
    rect(3, 9, 10, 5, 'E')
    rect(5, 7, 6, 2, 'E')
    for (const [x, y] of [[5, 10], [9, 8], [10, 12], [6, 13]]) rect(x, y, 1, 1, 'D')
    rect(7, 3, 1, 4, 'G')
    rect(5, 2, 2, 2, 'L')
    rect(8, 3, 3, 2, 'L')
  }),
  icon_milk: icon(({ rect }) => {
    rect(6, 2, 4, 2, 'R')
    rect(5, 4, 6, 2, 'M')
    rect(4, 6, 8, 8, 'W')
    rect(4, 9, 8, 2, 'U')
  }),
  icon_egg: icon(({ rect }) => {
    rect(6, 3, 4, 2, 'S')
    rect(5, 5, 6, 2, 'S')
    rect(4, 7, 8, 5, 'S')
    rect(5, 12, 6, 2, 'S')
    rect(6, 5, 2, 3, 'W')
  }),
  icon_truffle: icon(({ rect }) => {
    rect(4, 6, 8, 7, 'E')
    rect(3, 8, 10, 3, 'E')
    for (const [x, y] of [[5, 7], [9, 8], [7, 10], [10, 11]]) rect(x, y, 2, 1, 'B')
    rect(6, 5, 3, 1, 'B')
  }),
}
