// Writes the PWA icons from our own pixel art: node scripts/make-icons.ts
import { writeFileSync } from 'node:fs'
import { crc32, deflateSync } from 'node:zlib'
import { PALETTE, type PaletteKey } from '../src/assets/palette.ts'
import { nodes } from '../src/assets/sprites/nodes.ts'

const GRID = 32 // both sizes divide evenly, so every pixel stays crisp

/** Ocean, a small sand islet and the palm on it, kept inside the maskable safe zone. */
function keyAt(x: number, y: number): PaletteKey {
  const palm = nodes.palm_tree_0[y - 6]?.[x - 8] as PaletteKey | undefined
  if (palm && palm !== '.') return palm
  const d = ((x - 15.5) / 11) ** 2 + ((y - 21.5) / 4) ** 2
  if (d <= 0.75) return 'S'
  if (d <= 1) return 'D'
  if (d <= 1.45) return 'W'
  return d <= 2.6 ? 'U' : 'O'
}

function chunk(type: string, data: Buffer): Buffer {
  const out = Buffer.alloc(data.length + 12)
  out.writeUInt32BE(data.length, 0)
  out.write(type, 4)
  data.copy(out, 8)
  out.writeUInt32BE(crc32(out.subarray(4, data.length + 8)), data.length + 8)
  return out
}

function png(size: number): Buffer {
  const scale = size / GRID
  const rows = Buffer.alloc(size * (1 + size * 3)) // filter byte 0 leads each row
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const hex = PALETTE[keyAt(Math.floor(x / scale), Math.floor(y / scale))]
      rows.write(hex.slice(1), y * (1 + size * 3) + 1 + x * 3, 'hex')
    }
  }
  const header = Buffer.alloc(13)
  header.writeUInt32BE(size, 0)
  header.writeUInt32BE(size, 4)
  header.set([8, 2], 8) // 8-bit RGB, opaque
  return Buffer.concat([
    Buffer.from('89504e470d0a1a0a', 'hex'),
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(rows)),
    chunk('IEND', Buffer.alloc(0)),
  ])
}

for (const size of [192, 512]) {
  writeFileSync(new URL(`../public/icon-${size}.png`, import.meta.url), png(size))
}
