/** Placeable stations and decor, one tile each. */
import { art } from './pois.ts'

// facing west ("_side", east is its mirror) and north ("_back")
const wooden_fence_side = art(16, ({ rect }) => {
  rect(6, 2, 2, 12, 'B')
  rect(9, 2, 1, 12, 'D')
  for (const y of [1, 11]) {
    rect(5, y, 6, 4, 'D')
    rect(5, y, 6, 1, 'S')
    rect(5, y + 3, 6, 1, 'B')
  }
})
const wooden_fence_back = art(16, ({ rect }) => {
  for (const x of [2, 11]) {
    rect(x, 4, 3, 11, 'B')
    rect(x, 4, 3, 1, 'D')
  }
  for (const y of [6, 10]) {
    rect(0, y, 16, 2, 'D')
    rect(0, y + 1, 16, 1, 'B')
  }
})
// a fence that meets others: a centre post with rails towards each neighbour (north 1, east 2, south 4, west 8)
const linkedFence = (links: number) =>
  art(16, ({ rect }) => {
    const upright = (y: number, h: number) => {
      rect(7, y, 1, h, 'D')
      rect(8, y, 1, h, 'B')
    }
    if (links & 1) upright(0, 6)
    for (const y of [6, 10]) {
      for (const [bit, x] of [[2, 9], [8, 0]]) {
        if (!(links & bit)) continue
        rect(x, y, 7, 2, 'D')
        rect(x, y + 1, 7, 1, 'B')
      }
    }
    rect(6, 3, 4, 10, 'B')
    rect(6, 3, 2, 10, 'D')
    rect(6, 3, 4, 1, 'S')
    if (links & 4) upright(13, 3)
  })

type Links = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14 | 15
const linkedFences = Object.fromEntries(
  Array.from({ length: 15 }, (_, i) => [`wooden_fence_${i + 1}`, linkedFence(i + 1)]),
) as Record<`wooden_fence_${Links}`, string[]>

const wood_bench_side = art(16, ({ rect }) => {
  rect(11, 2, 3, 11, 'B')
  rect(11, 2, 1, 11, 'D')
  rect(3, 8, 9, 3, 'D')
  rect(3, 8, 9, 1, 'S')
  rect(3, 11, 2, 4, 'E')
  rect(11, 13, 2, 2, 'E')
})
const wood_bench_back = art(16, ({ rect }) => {
  rect(2, 4, 12, 3, 'S')
  rect(1, 7, 14, 3, 'D')
  rect(1, 9, 14, 1, 'B')
  rect(2, 10, 12, 2, 'B')
  rect(2, 12, 2, 3, 'E')
  rect(12, 12, 2, 3, 'E')
})

export const structures = {
  ...linkedFences,
  wooden_fence_side,
  wooden_fence_back,
  wood_bench_side,
  wood_bench_back,
  sawmill: [
    '................',
    '................',
    '.....KKKKKK.....',
    '...KKCCCCCCKK...',
    '..KCCCCCCCCCCK..',
    '.KKKKKKKKKKKKKK.',
    '..KBDDDDDDDDBK..',
    '..KBDDKMMKDDBK..',
    '..KBDKMRRMKDBK..',
    '..KBKMRKKRMKBK..',
    '..KBKMRKKRMKBK..',
    'KKKKKKMRRMKKKKKK',
    'KDSDDDKMMKDDSDDK',
    'KBBBBBBKKBBBBBBK',
    '.KEK........KEK.',
    '.KKK........KKK.',
  ],
  kiln: [
    '................',
    '.........KKK....',
    '.........KAK....',
    '.....KKKKKAK....',
    '...KKCCCBKAKK...',
    '..KCBCCCBCCCBK..',
    '..KBBBBBBBBBBK..',
    '.KCCBCCCBCCCBCK.',
    '.KCCBCKKKKCCBCK.',
    '.KBBBKEEEEKBBBK.',
    '.KCBKEEEEEEKCCK.',
    '.KCBKECYYCEKCCK.',
    '.KBBKCYYYYCKBBK.',
    'KAAAKKKKKKKKAAAK',
    'KRRRRRRRRRRRRRRK',
    '.KKKKKKKKKKKKKK.',
  ],
  workbench: [
    '................',
    '................',
    '................',
    '..........KK....',
    '....KKK..KMMK...',
    '...KMMRK.KRRK...',
    '...KKBKK..KBK...',
    '.....BK...KBK...',
    'KKKKKKKKKKKKKKKK',
    'KSSSSSSSSSSSSSSK',
    'KDDDDDDDDDDDDDDK',
    'KKKKKKKKKKKKKKKK',
    '.KBEK......KBEK.',
    '.KBEKKKKKKKKBEK.',
    '.KBEKDDDDDDKBEK.',
    '.KKKK......KKKK.',
  ],
  wood_path: [
    'EDDDDDDEDDDDDDDE',
    'EDSSDDDEDDDSSDDE',
    'EBBBBBBEBBBBBBBE',
    'EEEEEEEEEEEEEEEE',
    'EDDDEDDDDDDEDDDE',
    'EDDDEDSSDDDEDSDE',
    'EBBBEBBBBBBEBBBE',
    'EEEEEEEEEEEEEEEE',
    'EDDDDDDEDDDDDDDE',
    'EDDDSSDEDSSDDDDE',
    'EBBBBBBEBBBBBBBE',
    'EEEEEEEEEEEEEEEE',
    'EDDDEDDDDDDEDDDE',
    'EDSDEDDDSSDEDDDE',
    'EBBBEBBBBBBEBBBE',
    'EEEEEEEEEEEEEEEE',
  ],
  stone_path: [
    '................',
    '..AAAA....AAAA..',
    '.AMMRRA..AMRRRA.',
    '.AMRRRA..ARRRRA.',
    '.ARRRVA..AVRRVA.',
    '..AAAA....AAAA..',
    '................',
    '......AAAAA.....',
    '.....AMMRRRA....',
    '.....AMRRRRA....',
    '......AAAAA.....',
    '................',
    '..AAAA....AAAA..',
    '.AMRRRA..AMRRRA.',
    '.AVRRVA..AVRRVA.',
    '..AAAA....AAAA..',
  ],
  woven_rug: [
    '................',
    '.S.S.S.S.S.S.S..',
    'KKKKKKKKKKKKKKKK',
    'KCCCCCCCCCCCCCCK',
    'KCYYYYYYYYYYYYCK',
    'KCYUUUUUUUUUUYCK',
    'KCYUTTUSSUTTUYCK',
    'KCYUTUSCCSUTUYCK',
    'KCYUTUSCCSUTUYCK',
    'KCYUTTUSSUTTUYCK',
    'KCYUUUUUUUUUUYCK',
    'KCYYYYYYYYYYYYCK',
    'KCCCCCCCCCCCCCCK',
    'KKKKKKKKKKKKKKKK',
    '.S.S.S.S.S.S.S..',
    '................',
  ],
  wooden_fence: [
    '................',
    '................',
    '................',
    '..KK........KK..',
    '.KSDK......KSDK.',
    '.KDBKKKKKKKKDBK.',
    'KKDBDDDDDDDDDBKK',
    'DDDBBBBBBBBBDBDD',
    'KKDBKKKKKKKKDBKK',
    '.KDBKKKKKKKKDBK.',
    'KKDBDDDDDDDDDBKK',
    'DDDBBBBBBBBBDBDD',
    'KKDBKKKKKKKKDBKK',
    '.KDBK......KDBK.',
    '.KBEK......KBEK.',
    '.KKKK......KKKK.',
  ],
  flower_bed: [
    '................',
    '................',
    '....C......Y....',
    '...CYC....YPY...',
    '....C..W...Y....',
    '....G.WYW..G....',
    '..P.GL.W...GL.C.',
    '.PYPG..G..LG.CYC',
    '..P.G..GL..G..C.',
    '..GLGLGGGLGGLGG.',
    'KKKKKKKKKKKKKKKK',
    'KDEEEEEEEEEEEEDK',
    'KDDDDDDDDDDDDDDK',
    'KBBBBBBBBBBBBBBK',
    'KKKKKKKKKKKKKKKK',
    '................',
  ],
  wood_bench: [
    '................',
    '................',
    '................',
    '..KKKKKKKKKKKK..',
    '.KSSSSSSSSSSSSK.',
    '.KBBBBBBBBBBBBK.',
    '..KBK......KBK..',
    '.KDDDDDDDDDDDDK.',
    '.KBBBBBBBBBBBBK.',
    '..KBK......KBK..',
    'KKKKKKKKKKKKKKKK',
    'KSSSSSSSSSSSSSSK',
    'KBBBBBBBBBBBBBBK',
    '.KEK........KEK.',
    '.KEK........KEK.',
    '.KKK........KKK.',
  ],
  campfire_0: [
    '................',
    '................',
    '................',
    '.......C........',
    '......CC........',
    '......CYC..C....',
    '.....CCYC.CC....',
    '....CCYYYCCC....',
    '....CYYWYYYC....',
    '...CCYWWWYCC....',
    '...CYYWWYYYC....',
    '.KKKCYYYYCKKK...',
    'KBDDBKKKKBDDBK..',
    '.KKBDDBBDDBKK...',
    '.RAKKBDDBKKARR..',
    '..AA.KKKK..AA...',
  ],
  campfire_1: [
    '................',
    '................',
    '................',
    '................',
    '........C.......',
    '....C...CC......',
    '....CC.CYC......',
    '....CCCYYYC.....',
    '....CYYYWYC.....',
    '...CCYWWWYCC....',
    '...CYYYWWYYC....',
    '.KKKCYYYYCKKK...',
    'KBDDBKKKKBDDBK..',
    '.KKBDDBBDDBKK...',
    '.RAKKBDDBKKARR..',
    '..AA.KKKK..AA...',
  ],
}
