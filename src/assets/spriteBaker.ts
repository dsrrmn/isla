import { PALETTE, type PaletteKey } from './palette.ts'

export type Matrix = readonly string[]
export type TintMap = Partial<Record<PaletteKey, PaletteKey>>

export interface BakedSprite {
  size: number
  canvas: HTMLCanvasElement
  flash: HTMLCanvasElement
  url: string
}

// ---- fog edges ----------------------------------------------------------------

/** Neighbour bits for the fog edge masks, clockwise from north. */
export const FOG_NEIGHBOURS = [[0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1]] as const
const EDGE = 16

/** How strongly mist bleeds onto pixel x,y of an open tile whose fogged neighbours are in `mask`. */
export function fogEdgeAlpha(mask: number, x: number, y: number): number {
  let nearest = EDGE
  for (let bit = 0; bit < 8; bit++) {
    if (!(mask & (1 << bit))) continue
    const [ox, oy] = FOG_NEIGHBOURS[bit]
    const dx = ox < 0 ? x : ox > 0 ? EDGE - 1 - x : 0
    const dy = oy < 0 ? y : oy > 0 ? EDGE - 1 - y : 0
    nearest = Math.min(nearest, Math.max(dx, dy))
  }
  return nearest < 2 ? 0.28 : nearest < 4 ? 0.14 : nearest < 6 ? 0.06 : 0
}

/**
 * All 256 neighbour combinations on one 16x16-cell canvas, so an edge is a single drawImage and
 * corners never stack their alpha. Cell (mask % 16, mask / 16).
 */
export function bakeFogEdges(): HTMLCanvasElement {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = EDGE * 16
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('2D canvas is not available')
  ctx.fillStyle = PALETTE.M
  for (let mask = 1; mask < 256; mask++) {
    for (let y = 0; y < EDGE; y++) {
      for (let x = 0; x < EDGE; x++) {
        const alpha = fogEdgeAlpha(mask, x, y)
        if (!alpha) continue
        ctx.globalAlpha = alpha
        ctx.fillRect((mask % 16) * EDGE + x, Math.floor(mask / 16) * EDGE + y, 1, 1)
      }
    }
  }
  return canvas
}

/** Throws on a malformed matrix so a typo fails loudly at boot instead of drawing skewed art. */
export function assertMatrix(name: string, matrix: Matrix): void {
  const height = matrix.length
  if (height !== 16 && height !== 32) {
    throw new Error(`Sprite ${name}: ${height} rows, expected 16 or 32`)
  }
  const width = matrix[0].length
  if (width !== 16 && width !== 32) {
    throw new Error(`Sprite ${name}: ${width} columns, expected 16 or 32`)
  }
  matrix.forEach((row, y) => {
    if (row.length !== width) {
      throw new Error(`Sprite ${name} row ${y}: ${row.length} chars, expected ${width}`)
    }
    for (const key of row) {
      if (!(key in PALETTE)) throw new Error(`Sprite ${name} row ${y}: unknown key "${key}"`)
    }
  })
}

export function bakeMatrix(matrix: Matrix, tintMap: TintMap = {}): HTMLCanvasElement {
  const canvas = document.createElement('canvas')
  canvas.width = matrix[0].length
  canvas.height = matrix.length
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('2D canvas is not available')

  matrix.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      const key = row[x] as PaletteKey
      if (key === '.') continue
      ctx.fillStyle = PALETTE[tintMap[key] ?? key]
      ctx.fillRect(x, y, 1, 1)
    }
  })
  return canvas
}

/** Pure-white silhouette used for hit flashes. */
export function bakeFlashVariant(matrix: Matrix): HTMLCanvasElement {
  return bakeMatrix(
    matrix.map((row) => row.replace(/[^.]/g, 'W')),
  )
}

export function bakeSprite(name: string, matrix: Matrix, tintMap?: TintMap): BakedSprite {
  assertMatrix(name, matrix)
  const canvas = bakeMatrix(matrix, tintMap)
  return {
    size: matrix.length,
    canvas,
    flash: bakeFlashVariant(matrix),
    url: canvas.toDataURL('image/png'),
  }
}

export function bakeSheet<K extends string>(sheet: Record<K, Matrix>): Record<K, BakedSprite> {
  const entries = Object.entries<Matrix>(sheet).map(
    ([name, matrix]) => [name, bakeSprite(name, matrix)] as const,
  )
  return Object.fromEntries(entries) as Record<K, BakedSprite>
}
