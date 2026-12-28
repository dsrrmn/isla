/**
 * Step G procedural pixel sprites (16x16, locked 20-color palette, zero emojis):
 * fishing rods, bobbers, bait, treasure chest, and fish species icons.
 */
import { art } from './pois.ts'

const rod = (shaft: string, hi: string, reel: string, tip: string) =>
  art(16, ({ rect, line }) => {
    line(2, 13, 12, 3, shaft)
    line(3, 13, 12, 4, hi)
    rect(12, 2, 2, 2, tip)
    // reel spool near handle
    rect(4, 10, 3, 3, reel)
    rect(5, 11, 1, 1, 'W')
    // hanging fishing line
    line(13, 4, 13, 10, 'M')
    rect(12, 10, 2, 2, tip)
  })

export const fishingRods = {
  rod_driftwood: rod('B', 'D', 'A', 'S'),
  rod_bamboo: rod('F', 'L', 'D', 'Y'),
  rod_iron: rod('A', 'R', 'M', 'T'),
  rod_starlight: rod('P', 'T', 'Y', 'W'),
}

const bobber_idle_0 = art(16, ({ rect }) => {
  // subtle water ring
  rect(2, 10, 12, 2, 'T')
  rect(4, 12, 8, 1, 'U')
  // red/white cork bobber
  rect(6, 5, 4, 4, 'C')
  rect(6, 8, 4, 2, 'W')
  rect(7, 5, 1, 2, 'W')
  rect(7, 3, 2, 2, 'S')
  rect(7, 1, 1, 2, 'M')
})

const bobber_idle_1 = art(16, ({ rect }) => {
  // expanded ripple, bobber dipped 1px
  rect(1, 10, 14, 2, 'W')
  rect(3, 12, 10, 1, 'T')
  rect(6, 6, 4, 4, 'C')
  rect(6, 9, 4, 2, 'W')
  rect(7, 6, 1, 2, 'W')
  rect(7, 4, 2, 2, 'S')
  rect(7, 2, 1, 2, 'M')
})

const bobber_bite = art(16, ({ rect, line }) => {
  // submerged splash ring + flying droplets
  rect(2, 9, 12, 3, 'W')
  rect(4, 11, 8, 2, 'T')
  rect(6, 8, 4, 3, 'C')
  line(3, 6, 1, 3, 'W')
  line(12, 6, 14, 3, 'W')
  rect(7, 2, 2, 3, 'T')
  rect(4, 4, 2, 2, 'T')
  rect(10, 4, 2, 2, 'T')
})

const icon_bait = art(16, ({ rect }) => {
  // plump fishing bait worm on a hook
  rect(3, 8, 3, 4, 'C')
  rect(5, 6, 4, 3, 'C')
  rect(8, 8, 4, 3, 'P')
  rect(4, 8, 1, 2, 'W')
  rect(6, 6, 2, 1, 'W')
  // little metal hook above
  rect(11, 2, 1, 5, 'M')
  rect(10, 6, 3, 1, 'R')
  rect(9, 5, 1, 2, 'R')
})

const icon_treasure_chest = art(16, ({ rect }) => {
  rect(2, 6, 12, 8, 'B')
  rect(2, 4, 12, 3, 'D')
  rect(2, 7, 12, 1, 'Y')
  rect(4, 4, 1, 10, 'Y')
  rect(11, 4, 1, 10, 'Y')
  rect(7, 6, 2, 3, 'Y')
  rect(7, 8, 2, 1, 'W')
  // peeking gems and coins
  rect(5, 3, 2, 1, 'T')
  rect(9, 3, 2, 1, 'Y')
})

const fishIcon = (body: string, belly: string, fin: string, shine: string, big = false) =>
  art(16, ({ rect }) => {
    if (big) {
      rect(3, 5, 9, 6, body)
      rect(4, 4, 7, 1, fin)
      rect(4, 11, 7, 1, belly)
      rect(5, 8, 6, 2, belly)
      rect(12, 4, 2, 3, fin)
      rect(12, 9, 2, 3, fin)
      rect(11, 6, 2, 4, body)
      rect(5, 6, 2, 1, shine)
      rect(4, 6, 1, 1, 'K')
    } else {
      rect(4, 5, 7, 5, body)
      rect(5, 4, 5, 1, fin)
      rect(5, 8, 5, 2, belly)
      rect(11, 4, 2, 2, fin)
      rect(11, 9, 2, 2, fin)
      rect(10, 6, 2, 3, body)
      rect(6, 6, 2, 1, shine)
      rect(5, 6, 1, 1, 'K')
    }
  })

export const fishingProps = {
  bobber_idle_0,
  bobber_idle_1,
  bobber_bite,
  icon_bait,
  icon_treasure_chest,
}

export const fishIcons = {
  fish_tide: fishIcon('U', 'W', 'T', 'T'),
  fish_snapper: fishIcon('C', 'S', 'Y', 'W'),
  fish_lagoon_carp: fishIcon('P', 'M', 'T', 'W'),
  fish_deep_tuna: fishIcon('O', 'M', 'U', 'T', true),
  fish_lantern: art(16, ({ rect }) => {
    rect(4, 6, 7, 5, 'O')
    rect(5, 5, 5, 1, 'A')
    rect(5, 9, 5, 2, 'U')
    rect(11, 5, 2, 2, 'U')
    rect(11, 10, 2, 2, 'U')
    rect(5, 7, 1, 1, 'K')
    // glowing bioluminescent lure
    rect(2, 4, 2, 2, 'Y')
    rect(3, 3, 2, 1, 'W')
    rect(4, 4, 1, 2, 'M')
    rect(7, 7, 1, 1, 'T')
    rect(9, 8, 1, 1, 'Y')
  }),
  fish_golden_koi: art(16, ({ rect }) => {
    rect(3, 5, 9, 6, 'Y')
    rect(5, 4, 5, 1, 'W')
    rect(6, 6, 3, 2, 'C')
    rect(5, 9, 5, 2, 'W')
    rect(12, 4, 2, 3, 'C')
    rect(12, 9, 2, 3, 'W')
    rect(11, 6, 2, 4, 'Y')
    rect(4, 6, 1, 1, 'K')
    rect(6, 5, 1, 1, 'W')
  }),
}

export const fishingIcons = {
  ...fishingRods,
  ...fishingProps,
  ...fishIcons,
}
