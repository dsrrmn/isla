import { bamboo_shoot, sapling_0 } from './nodes.ts'
import { art } from './pois.ts'
import type { Matrix } from '../spriteBaker.ts'

/** Wraps a 12x8 glyph in the shared speech-bubble frame. */
const bubble = (glyph: Matrix): Matrix => [
  '................',
  '..KKKKKKKKKKKK..',
  '.KWWWWWWWWWWWWK.',
  ...glyph.map((row) => `.K${row}K.`),
  '.KWWWWWWWWWWWWK.',
  '..KKKKKKKKKKKK..',
  '.....KWWK.......',
  '.....KWK........',
  '.....KK.........',
]

/** 9-slice frame with 4px corners: ink, two rim colours, ink, fill. */
const frame = (rim: string, face: string, fill: string): Matrix => {
  const top = [
    `.${'K'.repeat(14)}.`,
    `K${rim.repeat(14)}K`,
    `K${rim}${face.repeat(12)}${rim}K`,
    `K${rim}${face}${'K'.repeat(10)}${face}${rim}K`,
  ]
  const middle = `K${rim}${face}K${fill.repeat(8)}K${face}${rim}K`
  return [...top, ...Array<string>(8).fill(middle), ...[...top].reverse()]
}

/** Stretchable HUD frames, used as CSS border-image. */
export const uiFrames = {
  frame_panel: frame('D', 'B', 'S'),
  frame_button: frame('S', 'D', 'D'),
  frame_active: frame('W', 'Y', 'Y'),
  frame_slot: frame('D', 'B', 'V'),
} satisfies Record<string, Matrix>

const icon_rotate = art(16, ({ rect }) => {
  // three quarters of a ring with an arrow head
  rect(5, 3, 6, 2, 'O')
  rect(3, 5, 2, 6, 'O')
  rect(5, 11, 6, 2, 'O')
  rect(11, 8, 2, 3, 'O')
  rect(9, 6, 6, 1, 'O')
  rect(10, 5, 4, 1, 'O')
  rect(11, 3, 2, 2, 'O')
  rect(10, 7, 4, 1, 'O')
})
const fish_fry = art(16, ({ rect }) => {
  for (const [x, y, key] of [[2, 3, 'T'], [8, 7, 'Y'], [3, 11, 'C']] as const) {
    rect(x + 1, y, 4, 3, key)
    rect(x + 5, y + 1, 1, 1, key)
    rect(x, y - 1, 1, 2, key)
    rect(x, y + 2, 1, 2, key)
    rect(x + 4, y + 1, 1, 1, 'K')
  }
})

// Step H custom 16x16 Build category tab icons (zero emojis)
const icon_tab_production = art(16, ({ rect }) => {
  rect(4, 3, 8, 3, 'R')
  rect(5, 3, 6, 1, 'M')
  rect(7, 6, 2, 4, 'B')
  rect(2, 10, 12, 3, 'D')
  rect(3, 12, 10, 2, 'B')
  rect(11, 2, 2, 2, 'Y')
})

const icon_tab_ranch = art(16, ({ rect }) => {
  for (let i = 0; i < 4; i++) rect(6 - i, 2 + i, 4 + i * 2, 1, 'C')
  rect(3, 6, 10, 8, 'C')
  rect(3, 6, 1, 8, 'W')
  rect(12, 6, 1, 8, 'W')
  rect(6, 9, 4, 5, 'B')
  rect(7, 10, 2, 4, 'E')
  rect(6, 8, 4, 1, 'W')
})

const icon_tab_landmarks = art(16, ({ rect }) => {
  rect(6, 1, 4, 2, 'Y')
  rect(5, 3, 6, 2, 'C')
  rect(5, 5, 6, 9, 'W')
  rect(5, 7, 6, 2, 'C')
  rect(5, 11, 6, 2, 'C')
  rect(3, 13, 10, 2, 'R')
  rect(7, 2, 2, 1, 'W')
})

const icon_tab_decor = art(16, ({ rect }) => {
  rect(7, 8, 2, 6, 'G')
  rect(4, 9, 3, 2, 'L')
  rect(9, 10, 3, 2, 'G')
  rect(6, 3, 4, 4, 'P')
  rect(4, 4, 8, 2, 'C')
  rect(7, 4, 2, 2, 'Y')
})

export const uiIcons = {
  icon_rotate,
  fish_fry,
  icon_tab_production,
  icon_tab_ranch,
  icon_tab_landmarks,
  icon_tab_decor,
  icon_sapling: sapling_0,
  icon_bamboo_shoot: bamboo_shoot,
  icon_wood: [
    '................',
    '................',
    '................',
    '....KKKKKKKKKK..',
    '...KDDDDDDDDBBK.',
    '..KSSDDDDDDBDDBK',
    '.KSBBSKBBBBKSSBK',
    '.KSBSSKBBEBKDDBK',
    '.KSSSSKBBBBKBBK.',
    '..KSSKBBEEBBBK..',
    '...KKKKKKKKKK...',
    '................',
    '................',
    '................',
    '................',
    '................',
  ],
  icon_stone: [
    '................',
    '................',
    '................',
    '......KKKK......',
    '....KKMMRRKK....',
    '...KMMMRRRRRK...',
    '..KMMRRRRRARAK..',
    '..KMRRRRRARRAK..',
    '.KMRRRRRRRRRAAK.',
    '.KRRARRRRRRAAAK.',
    '.KARRRRRRAAAAVK.',
    '..KAAAAAAAVVVK..',
    '...KKKKKKKKKK...',
    '................',
    '................',
    '................',
  ],
  icon_fish: [
    '................',
    '................',
    '................',
    '................',
    '......KKKK......',
    '....KKTTTTKK..KK',
    '...KTTUUUUUUKKUK',
    '..KTKUUUUUUUUUUK',
    '.KUUUUUOOUUUUUK.',
    '..KWWWWUUUUUKKUK',
    '...KWWWWWWUK..KK',
    '....KKKKKKKK....',
    '................',
    '................',
    '................',
    '................',
  ],
  icon_plank: [
    '................',
    '................',
    '..........KKKK..',
    '........KKSSSSK.',
    '......KKSSSDSBK.',
    '....KKSSDSSSBBK.',
    '..KKSSSSSSKKBK..',
    '.KSSSSSDKKDDKKK.',
    '.KDDSSKKSSSSSSK.',
    '.KBDKKSSSDSSSBK.',
    '..KKSSDSSSSKKBK.',
    '..KSSSSSKKKDDK..',
    '..KDDKKKDDKKK...',
    '..KBDDDKKK......',
    '...KKKK.........',
    '................',
  ],
  icon_cut_stone: [
    '................',
    '................',
    '.....KKKKKKKKK..',
    '....KMMMMMMMMRK.',
    '...KMMMMMMMMRAK.',
    '..KKKKKKKKKKAAK.',
    '..KRRRRRRRRKAAK.',
    '..KRMMRRRRRKAAK.',
    '..KRRRRRRRRKAAK.',
    '..KRRRRRRARKAAK.',
    '..KRRRRRAARKAK..',
    '..KAAAAAAAAKK...',
    '..KKKKKKKKKK....',
    '................',
    '................',
    '................',
  ],
  icon_heart_gem: [
    '................',
    '................',
    '...KKK....KKK...',
    '..KWWCKKKKCCCK..',
    '.KWCCCCKKCCCCCK.',
    '.KWCCCCCCCCCCPK.',
    '.KCCCCCCCCCCPPK.',
    '.KCCCCCCCCCPPPK.',
    '..KCCCCCCCPPPK..',
    '...KCCCCCPPPK...',
    '....KCCCPPPK....',
    '.....KCPPPK.....',
    '......KPPK......',
    '.......KK.......',
    '................',
    '................',
  ],
  icon_map: [
    '................',
    '.KKKK......KKKK.',
    '.KSSSKKKKKKSSSK.',
    '.KSSSSKSSSSSSGK.',
    '.KSGGSKSSSSSGGK.',
    '.KGGGSKSSCSSSSK.',
    '.KGGSSKSCCCSSSK.',
    '.KSSSSKSSCSSSSK.',
    '.KSSSSKSSSSSUUK.',
    '.KSSUSKSSSSUUUK.',
    '.KUUUSKSSSSSUSK.',
    '.KUUSSKSSSSSSSK.',
    '.KSSSKKKKKKSSSK.',
    '.KKKK......KKKK.',
    '................',
    '................',
  ],
  icon_island: [
    '................',
    '....KKK.KKK.....',
    '...KLLGKGLLK....',
    '..KGGGLLLGGGK...',
    '..KFKKKBKKKFK...',
    '...K...BK..K....',
    '.......BK.......',
    '......KBK.......',
    '....KKKBKKKK....',
    '..KKSSSSSSSSKK..',
    '.KSSSSSSSDDSSSK.',
    'KDDSSDDSSSSDDDDK',
    'UTTKKKKKKKKKKTTU',
    'UUUTTUUUUUTTUUUU',
    'OOUUUUOOUUUUUOOO',
    '................',
  ],
  icon_helper: [
    '................',
    '..KK.......KK...',
    '.KCCK.....KCCK..',
    '.KCCCK...KCCCK..',
    '..KCKKKKKKKCK...',
    '...KCCCCCCCK....',
    '..KCWKCCCWKCK...',
    '..KCKKCCCKKCK...',
    '..KCCCCCCCCCK...',
    '..KCCCWWWCCCK...',
    '...KCCCCCCCK....',
    '..KKKKKKKKKKK...',
    '.KCK.KCKCK.KCK..',
    '.KK..KK.KK..KK..',
    '................',
    '................',
  ],
  icon_axe: [
    '................',
    '.........KK.....',
    '........KMRK....',
    '.......KMRRRKK..',
    '......KMRRRBBRK.',
    '......KRRRKBDKK.',
    '.......KRKBDK...',
    '........KBDKK...',
    '.......KBDK.....',
    '......KBDK......',
    '.....KBDK.......',
    '....KBDK........',
    '...KBDK.........',
    '..KBDK..........',
    '..KKK...........',
    '................',
  ],
  icon_pickaxe: [
    '................',
    '....KKKKKK......',
    '..KKMMRRRRKK....',
    '.KMRKKKKKRRRK...',
    '.KKK.....KBRRK..',
    '........KBDKRK..',
    '.......KBDK.KRK.',
    '......KBDK..KRK.',
    '.....KBDK...KRK.',
    '....KBDK....KAK.',
    '...KBDK......K..',
    '..KBDK..........',
    '.KBDK...........',
    '.KKK............',
    '................',
    '................',
  ],
  icon_settings: [
    '................',
    '......KKKK......',
    '......KMRK......',
    '..KK..KMRK..KK..',
    '.KMRKKMRRRKKRRK.',
    '.KRRMMRRRRRRRAK.',
    '..KRRRKKKKRRAK..',
    'KKKMRK....KRRKKK',
    'KMRRRK....KRRRAK',
    'KKKRRK....KRAKKK',
    '..KRRRKKKKRRAK..',
    '.KRRRRRRRRRAAAK.',
    '.KRAKKRRRAKKAAK.',
    '..KK..KRAK..KK..',
    '......KAAK......',
    '......KKKK......',
  ],
  icon_help: [
    '................',
    '.....KKKKKK.....',
    '....KYYYYYYK....',
    '...KYYKKKKYYK...',
    '...KYYK..KYYK...',
    '....KK...KYYK...',
    '........KYYK....',
    '.......KYYK.....',
    '......KYYK......',
    '......KYYK......',
    '......KKKK......',
    '................',
    '......KKKK......',
    '......KYYK......',
    '......KKKK......',
    '................',
  ],
  icon_recenter: [
    '................',
    '.......KK.......',
    '.......YY.......',
    '....KKKYYKKK....',
    '...KYYYYYYYYK...',
    '..KYK......KYK..',
    '..KYK..KK..KYK..',
    '.YYYK.KCCK.KYYY.',
    '.YYYK.KCCK.KYYY.',
    '..KYK..KK..KYK..',
    '..KYK......KYK..',
    '...KYYYYYYYYK...',
    '....KKKYYKKK....',
    '.......YY.......',
    '.......KK.......',
    '................',
  ],
  icon_craft: [
    '................',
    '.....KKKKKK.....',
    '....KMRRRRAK....',
    '...KMRRRRRRAK...',
    '...KAAKBDKAAK...',
    '....KK.BDKKK....',
    '......KBDK......',
    '......KBDK......',
    '......KBDK......',
    '..KKKKKBDKKKKK..',
    '..KDDDDDDDDDDK..',
    '..KBBBBBBBBBBK..',
    '...KEK....KEK...',
    '...KEK....KEK...',
    '...KKK....KKK...',
    '................',
  ],
  icon_build: [
    '................',
    '.......KK.......',
    '......KCCK......',
    '.....KCCCCK.....',
    '....KCCCCCCK....',
    '...KCCCCCCCCK...',
    '..KCCCCCCCCCCK..',
    '.KPPPPPPPPPPPPK.',
    '.KKKKKKKKKKKKKK.',
    '..KSSSSSSSSSSK..',
    '..KSTTSSBBBSSK..',
    '..KSTOSSBDBSSK..',
    '..KSSSSSBDYSSK..',
    '..KDDDDDBDBDDK..',
    '..KKKKKKKKKKKK..',
    '................',
  ],
  icon_sound_on: [
    '................',
    '................',
    '.......KK.......',
    '......KWK...K...',
    '.....KWWK....K..',
    '.KKKKWWWK.K...K.',
    '.KWWWWWWK..K..K.',
    '.KWWWWWWK..K..K.',
    '.KWWWWWWK..K..K.',
    '.KMMMWWWK.K...K.',
    '.KKKKMWWK....K..',
    '.....KMWK...K...',
    '......KMK.......',
    '.......KK.......',
    '................',
    '................',
  ],
  icon_sound_off: [
    '................',
    '................',
    '.......KK.......',
    '......KWK.......',
    '.....KWWK.......',
    '.KKKKWWWK.C...C.',
    '.KWWWWWWK..C.C..',
    '.KWWWWWWK...C...',
    '.KWWWWWWK..C.C..',
    '.KMMMWWWK.C...C.',
    '.KKKKMWWK.......',
    '.....KMWK.......',
    '......KMK.......',
    '.......KK.......',
    '................',
    '................',
  ],
  emote_heart: bubble([
    'WWCCWWWWCCWW',
    'WCCCCWWCCCCW',
    'WCCCCCCCCCCW',
    'WCCCCCCCCCCW',
    'WWCCCCCCCCWW',
    'WWWCCCCCCWWW',
    'WWWWCCCCWWWW',
    'WWWWWCCWWWWW',
  ]),
  emote_wave: bubble([
    'WWWWKWKWWWWW',
    'WWKWDKDKWWWW',
    'WKDKDKDKWKWW',
    'WKDKDKDKKDKW',
    'WKDDDDDDKDKW',
    'WWKDDDDDDDKW',
    'WWKDDDDDDKWW',
    'WWWKKKKKKWWW',
  ]),
  emote_alert: bubble([
    'WWWWWCCWWWWW',
    'WWWWCCCCWWWW',
    'WWWWCCCCWWWW',
    'WWWWWCCWWWWW',
    'WWWWWCCWWWWW',
    'WWWWWWWWWWWW',
    'WWWWWCCWWWWW',
    'WWWWWCCWWWWW',
  ]),
  emote_fish: bubble([
    'WWWWWWWWWWWW',
    'WWWUUUUWWWUW',
    'WWUUUUUUWUUW',
    'WUKUUUUUUUUW',
    'WUUUUUUUUUUW',
    'WWTTTTUUWUUW',
    'WWWTTTTWWWUW',
    'WWWWWWWWWWWW',
  ]),
  icon_chat: bubble([
    'WWWWWWWWWWWW',
    'WWWWWWWWWWWW',
    'WWWWWWWWWWWW',
    'WWKKWKKWKKWW',
    'WWKKWKKWKKWW',
    'WWWWWWWWWWWW',
    'WWWWWWWWWWWW',
    'WWWWWWWWWWWW',
  ]),
  icon_bag: [
    '................',
    '.....KKKKKK.....',
    '....KBBKKBBK....',
    '....KBKKKKBK....',
    '...KKDDDDDDKK...',
    '..KDDDDDDDDDDK..',
    '..KDBBBBBBBBDK..',
    '..KDDKYYYYKDDK..',
    '..KDDKYYYYKDDK..',
    '..KDDDDDDDDDDK..',
    '..KDDDDDDDDDDK..',
    '..KDBDDDDDDBDK..',
    '..KEBBBBBBBBEK..',
    '...KKKKKKKKKK...',
    '................',
    '................',
  ],
} satisfies Record<string, Matrix>
