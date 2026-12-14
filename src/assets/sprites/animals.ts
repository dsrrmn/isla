/** Farm animals, drawn facing east; frame 1 is the stepping pose. */
import { art } from './pois.ts'

type Rect = Parameters<Parameters<typeof art>[1]>[0]['rect']

const legs = (rect: Rect, xs: number[], y: number, h: number, key: string, step: number) =>
  xs.forEach((x, i) => rect(x + (step ? (i % 2 ? -1 : 1) : 0), y, 1, h, key))

const cow = (step: number) =>
  art(16, ({ rect }) => {
    legs(rect, [3, 5, 8, 10], 11, 4, 'M', step)
    rect(2, 6, 10, 6, 'W')
    rect(3, 6, 3, 3, 'V')
    rect(7, 9, 3, 2, 'V')
    rect(1, 7, 1, 4, 'V')
    rect(6, 12, 2, 1, 'C')
    rect(9, 3, 5, 6, 'W')
    rect(9, 3, 2, 2, 'V')
    rect(9, 2, 1, 1, 'S')
    rect(13, 2, 1, 1, 'S')
    rect(11, 7, 4, 2, 'S')
    rect(14, 7, 1, 1, 'C')
    rect(12, 5, 1, 1, 'K')
  })

const calf = (step: number) =>
  art(16, ({ rect }) => {
    legs(rect, [4, 6, 8, 10], 12, 3, 'M', step)
    rect(4, 9, 7, 3, 'W')
    rect(5, 9, 2, 2, 'D')
    rect(3, 9, 1, 3, 'D')
    rect(8, 6, 5, 5, 'W')
    rect(8, 6, 2, 2, 'D')
    rect(10, 9, 4, 2, 'S')
    rect(11, 8, 1, 1, 'K')
  })

const chicken = (step: number) =>
  art(16, ({ rect }) => {
    legs(rect, [6, 8], 12, 3, 'Y', step)
    rect(4, 8, 7, 4, 'W')
    rect(3, 6, 2, 3, 'W')
    rect(8, 5, 4, 5, 'W')
    rect(5, 9, 4, 2, 'M')
    rect(9, 3, 2, 2, 'C')
    rect(12, 7, 2, 1, 'Y')
    rect(12, 8, 1, 1, 'C')
    rect(10, 6, 1, 1, 'K')
  })

const chick = (step: number) =>
  art(16, ({ rect }) => {
    legs(rect, [7, 9], 13, 2, 'D', step)
    rect(5, 10, 6, 3, 'Y')
    rect(7, 8, 4, 3, 'Y')
    rect(11, 10, 1, 1, 'D')
    rect(9, 9, 1, 1, 'K')
  })

const pig = (step: number) =>
  art(16, ({ rect }) => {
    legs(rect, [3, 5, 8, 10], 12, 3, 'P', step)
    rect(2, 7, 10, 6, 'C')
    rect(4, 7, 5, 1, 'S')
    rect(1, 7, 1, 2, 'P')
    rect(8, 6, 6, 6, 'C')
    rect(9, 4, 2, 2, 'P')
    rect(13, 8, 2, 3, 'P')
    rect(14, 9, 1, 1, 'K')
    rect(11, 7, 1, 1, 'K')
  })

const piglet = (step: number) =>
  art(16, ({ rect }) => {
    legs(rect, [5, 6, 9, 10], 13, 2, 'P', step)
    rect(4, 10, 7, 3, 'C')
    rect(3, 10, 1, 1, 'P')
    rect(8, 8, 5, 5, 'C')
    rect(9, 7, 2, 1, 'P')
    rect(12, 10, 2, 2, 'P')
    rect(10, 9, 1, 1, 'K')
  })

export const animals = {
  cow_0: cow(0),
  cow_1: cow(1),
  calf_0: calf(0),
  calf_1: calf(1),
  chicken_0: chicken(0),
  chicken_1: chicken(1),
  chick_0: chick(0),
  chick_1: chick(1),
  pig_0: pig(0),
  pig_1: pig(1),
  piglet_0: piglet(0),
  piglet_1: piglet(1),
}
