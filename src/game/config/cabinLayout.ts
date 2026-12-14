/**
 * The cabin interior: 14x12 tiles, the top two rows being the north wall and the other ten rows
 * the floor. Side and south walls are drawn around it and have no tiles.
 * w wall, o window, f living floor, b bedroom floor, k kitchen tiles, # partition, m doormat
 */
export const ROOM = [
  'wwwoowwwwoowww',
  'wwwoowwwwoowww',
  'bbbb#ffffkkkkk',
  'bbbb#ffffkkkkk',
  'bbbbfffffkkkkk',
  'bbbbfffffkkkkk',
  'ffffffffffffff',
  'ffffffffffffff',
  'ffffffffffffff',
  'ffffffffffffff',
  'ffffffffffffff',
  'ffffffmmffffff',
] as const

export const ROOM_W = ROOM[0].length
export const ROOM_H = ROOM.length
/** Where the islander appears on entering: just inside, not on the mat that leads back out. */
export const ROOM_ENTRY = { x: 6, y: 10 }

export const roomKey = (x: number, y: number): string | undefined => ROOM[y]?.[x]

/** Floor that can be stood on when nothing is on it. */
export const isRoomFloor = (x: number, y: number): boolean => 'fbkm'.includes(roomKey(x, y) ?? ' ')

/** Left edges of the 2x2 windows in the north wall. */
export const WINDOWS = [3, 9]

for (const row of ROOM) if (row.length !== ROOM_W) throw new Error('cabinLayout: uneven rows')
