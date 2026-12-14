/**
 * The empty cabin: floor zones, the north wall with its windows, the thick side walls and the
 * doormat. Drawn in logical px with room tile 0,0 at the origin; furniture goes on top.
 */
import { PALETTE } from '../../assets/palette.ts'
import { ROOM, ROOM_H, ROOM_W, WINDOWS } from '../config/cabinLayout.ts'
import type { Phase } from './lighting.ts'
import { TILE } from './world.ts'

/** The walls reach one tile past the sides and the bottom of the tiled room. */
export const SHELL = { x: -TILE, y: 0, width: (ROOM_W + 2) * TILE, height: (ROOM_H + 1) * TILE }

const SKY: Record<Phase, [string, string]> = {
  day: [PALETTE.T, PALETTE.U],
  golden: [PALETTE.Y, PALETTE.C],
  night: [PALETTE.O, PALETTE.K],
}

export function drawRoom(ctx: CanvasRenderingContext2D, phase: Phase, time: number): void {
  const px = (color: string, x: number, y: number, w = 1, h = 1) => {
    ctx.fillStyle = color
    ctx.fillRect(x, y, w, h)
  }
  px(PALETTE.E, SHELL.x, SHELL.y, SHELL.width, SHELL.height)
  px(PALETTE.B, SHELL.x + 3, 0, SHELL.width - 6, SHELL.height - 3)
  px(PALETTE.E, -3, 0, ROOM_W * TILE + 6, ROOM_H * TILE + 3)

  ROOM.forEach((row, ty) => {
    ;[...row].forEach((key, tx) => {
      const x = tx * TILE
      const y = ty * TILE
      if (key === 'w' || key === 'o') {
        // cream wallpaper with a thin stripe
        px(PALETTE.S, x, y, TILE, TILE)
        px(PALETTE.D, x + 3, y, 1, TILE)
        px(PALETTE.D, x + 11, y, 1, TILE)
      } else if (key === 'k') {
        for (let i = 0; i < 4; i++) {
          px((i + (i >> 1)) % 2 ? PALETTE.M : PALETTE.R, x + (i % 2) * 8, y + (i >> 1) * 8, 8, 8)
        }
      } else if (key === '#') {
        px(PALETTE.S, x + 4, y, 8, TILE)
        px(PALETTE.B, x + 4, y, 1, TILE)
        px(PALETTE.B, x + 11, y, 1, TILE)
      } else {
        // planks; the bedroom wood is darker, and the mat sits on the living floor
        const dark = key === 'b'
        px(dark ? PALETTE.B : PALETTE.D, x, y, TILE, TILE)
        const seam = dark ? PALETTE.E : PALETTE.B
        px(seam, x, y + 7, TILE, 1)
        px(seam, x, y + 15, TILE, 1)
        px(seam, x + ((tx * 5 + ty * 3) % 14), y, 1, 7)
        px(seam, x + ((tx * 11 + ty * 7) % 14), y + 8, 1, 7)
      }
    })
  })
  // the partition's post, and the trim where the wall meets the floor
  px(PALETTE.B, 4 * TILE + 3, 4 * TILE - 2, 10, 4)
  px(PALETTE.B, 0, 0, ROOM_W * TILE, 3)
  px(PALETTE.B, 0, 2 * TILE - 4, ROOM_W * TILE, 4)
  px(PALETTE.E, 0, 2 * TILE - 1, ROOM_W * TILE, 1)

  const [sky, low] = SKY[phase]
  for (const tx of WINDOWS) {
    const x = tx * TILE
    px(PALETTE.B, x + 2, 4, 28, 22)
    px(sky, x + 4, 6, 24, 18)
    px(low, x + 4, 17, 24, 7)
    if (phase === 'night') {
      const twinkle = Math.floor(time * 2) & 1
      for (const [dx, dy] of [[8, 9], [23, 8], [18, 13]]) px(PALETTE.Y, x + dx, dy + twinkle, 1, 1)
    }
    px(PALETTE.B, x + 15, 6, 2, 18)
    px(PALETTE.B, x + 4, 14, 24, 2)
    px(PALETTE.D, x, 25, 32, 3)
  }

  // doormat, over the two exit tiles
  const y = (ROOM_H - 1) * TILE
  px(PALETTE.E, 6 * TILE + 1, y + 3, 30, 12)
  px(PALETTE.C, 6 * TILE + 3, y + 5, 26, 8)
  for (let x = 6 * TILE + 5; x < 8 * TILE - 4; x += 4) px(PALETTE.S, x, y + 8, 2, 2)
}
