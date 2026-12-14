/**
 * Map POIs and blueprint decor. Shapes are painted onto a grid and inked automatically, which keeps
 * the 32x32 matrices consistent. Keys are from the locked palette.
 */
type Paint = (p: {
  rect(x: number, y: number, w: number, h: number, key: string): void
  line(x0: number, y0: number, x1: number, y1: number, key: string): void
}) => void

export function art(width: 16 | 32, paint: Paint, ink = true, height: 16 | 32 = width): string[] {
  const grid = Array.from({ length: height }, () => Array<string>(width).fill('.'))
  const rect = (x: number, y: number, w: number, h: number, key: string) => {
    for (let j = y; j < y + h; j++) {
      for (let i = x; i < x + w; i++) if (grid[j]?.[i] !== undefined) grid[j][i] = key
    }
  }
  const line = (x0: number, y0: number, x1: number, y1: number, key: string) => {
    const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) || 1
    for (let i = 0; i <= steps; i++) {
      rect(Math.round(x0 + ((x1 - x0) * i) / steps), Math.round(y0 + ((y1 - y0) * i) / steps), 1, 1, key)
    }
  }
  paint({ rect, line })
  const filled = (x: number, y: number) => ![undefined, '.', 'K'].includes(grid[y]?.[x])
  return grid.map((row, y) =>
    row
      .map((key, x) =>
        ink && key === '.' && (filled(x - 1, y) || filled(x + 1, y) || filled(x, y - 1) || filled(x, y + 1))
          ? 'K'
          : key,
      )
      .join(''),
  )
}

// ---- lootables -------------------------------------------------------------

const crate = (open: boolean) =>
  art(16, ({ rect, line }) => {
    rect(2, 6, 12, 8, 'D')
    rect(2, 6, 12, 1, 'S')
    rect(2, 13, 12, 1, 'B')
    line(3, 7, 12, 12, 'B')
    rect(2, 7, 1, 6, 'B')
    rect(13, 7, 1, 6, 'B')
    if (open) {
      rect(4, 6, 8, 3, 'E')
      line(1, 3, 6, 1, 'D')
      line(1, 4, 6, 2, 'B')
    } else {
      rect(1, 4, 14, 2, 'B')
      rect(2, 4, 12, 1, 'S')
      line(11, 2, 14, 4, 'G')
    }
  })

const chest = (open: boolean) =>
  art(16, ({ rect }) => {
    rect(2, 8, 12, 6, 'B')
    rect(2, 13, 12, 1, 'E')
    rect(3, 8, 1, 6, 'Y')
    rect(12, 8, 1, 6, 'Y')
    if (open) {
      rect(3, 2, 10, 3, 'B')
      rect(3, 4, 10, 1, 'E')
      rect(3, 7, 10, 2, 'E')
    } else {
      rect(3, 4, 10, 2, 'R')
      rect(2, 5, 12, 3, 'B')
      rect(2, 7, 12, 1, 'Y')
      rect(3, 5, 1, 2, 'Y')
      rect(12, 5, 1, 2, 'Y')
      rect(7, 7, 2, 3, 'Y')
      rect(7, 9, 2, 1, 'E')
    }
  })

const barrel = (open: boolean) =>
  art(16, ({ rect }) => {
    rect(4, 4, 8, 10, 'D')
    rect(3, 6, 10, 6, 'D')
    rect(5, 5, 1, 8, 'S')
    rect(10, 5, 1, 8, 'B')
    rect(3, 6, 10, 1, 'A')
    rect(3, 11, 10, 1, 'A')
    rect(4, 3, 8, 2, open ? 'E' : 'B')
    if (!open) rect(5, 3, 6, 1, 'S')
  })

const pedestal = (empty: boolean) =>
  art(16, ({ rect, line }) => {
    rect(3, 13, 10, 2, 'A')
    rect(5, 9, 6, 4, 'R')
    rect(4, 8, 8, 2, 'M')
    line(6, 10, 6, 12, 'A')
    if (!empty) {
      rect(7, 2, 2, 5, 'T')
      rect(6, 3, 4, 3, 'T')
      rect(7, 3, 1, 2, 'W')
      rect(9, 4, 1, 2, 'U')
    }
  })

// ---- structures ------------------------------------------------------------

const watchtower = (repaired: boolean) =>
  art(32, ({ rect, line }) => {
    rect(8, repaired ? 14 : 20, 16, repaired ? 16 : 10, 'R')
    rect(20, repaired ? 14 : 20, 4, repaired ? 16 : 10, 'A')
    rect(6, 28, 20, 3, 'A')
    for (let y = repaired ? 17 : 23; y < 28; y += 4) line(9, y, 22, y, 'A')
    rect(13, 24, 5, 6, 'E')
    if (repaired) {
      rect(6, 11, 20, 3, 'D')
      rect(8, 6, 2, 5, 'B')
      rect(22, 6, 2, 5, 'B')
      rect(12, 8, 8, 3, 'Y')
      for (let i = 0; i < 5; i++) rect(15 - i * 2, 2 + i, 2 + i * 4, 1, 'C')
      rect(6, 6, 20, 1, 'C')
      line(16, 0, 16, 2, 'B')
      rect(14, 17, 3, 4, 'E')
    } else {
      rect(8, 16, 3, 4, 'R')
      rect(14, 18, 3, 2, 'R')
      rect(21, 14, 3, 6, 'A')
      line(9, 8, 14, 19, 'B')
      line(10, 8, 15, 19, 'E')
      rect(1, 27, 4, 3, 'R')
      rect(26, 29, 4, 2, 'R')
      rect(9, 22, 2, 2, 'F')
    }
  })

/** `glint` moves between the two frames; the crystal itself stays teal. */
const waystone = (glint: number | null) =>
  art(16, ({ rect, line }) => {
    rect(4, 13, 8, 2, 'A')
    const whole = glint !== null
    rect(5, whole ? 4 : 8, 6, whole ? 9 : 5, 'R')
    rect(9, whole ? 4 : 8, 2, whole ? 9 : 5, 'A')
    if (glint !== null) {
      rect(6, 2, 4, 2, 'R')
      rect(7, 5, 2, 5, 'T')
      rect(6, 6, 4, 3, 'T')
      rect(7, glint, 1, 1, 'W')
    } else {
      line(6, 8, 8, 12, 'V')
      rect(1, 12, 3, 2, 'R')
      rect(12, 13, 3, 2, 'A')
      rect(5, 8, 2, 1, 'F')
    }
  })

/** `turn` picks the sail angle; null is the seized, torn mill. */
const windmill = (turn: 0 | 1 | null) =>
  art(32, ({ rect, line }) => {
    for (let y = 12; y < 30; y++) {
      const half = 5 + Math.floor((y - 12) / 4)
      rect(16 - half, y, half * 2, 1, turn === null ? 'D' : 'S')
      rect(16 + half - 3, y, 3, 1, turn === null ? 'B' : 'D')
    }
    rect(13, 24, 5, 6, 'E')
    rect(6, 30, 20, 1, 'A')
    for (let i = 0; i < 6; i++) rect(14 - i, 7 + i, 4 + i * 2, 1, turn === null ? (i % 2 ? 'E' : 'B') : 'C')
    const sail = (dx: number, dy: number) => {
      // a spar with cloth along one side
      line(16, 12, 16 + dx, 12 + dy, 'B')
      if (turn === null) return
      const side = [-Math.sign(dy), Math.sign(dx)]
      for (const off of [1, 2]) {
        line(
          16 + Math.round(dx * 0.35) + side[0] * off,
          12 + Math.round(dy * 0.35) + side[1] * off,
          16 + dx + side[0] * off,
          12 + dy + side[1] * off,
          'W',
        )
      }
    }
    if (turn === 0) for (const [dx, dy] of [[0, -11], [12, 0], [0, 12], [-12, 0]]) sail(dx, dy)
    else if (turn === 1) for (const [dx, dy] of [[9, -9], [9, 9], [-9, 9], [-9, -9]]) sail(dx, dy)
    else for (const [dx, dy] of [[5, -5], [-9, 9]]) sail(dx, dy)
    rect(15, 11, 3, 3, 'E')
  })

const pier = (repaired: boolean) =>
  art(32, ({ rect, line }) => {
    for (const x of [4, 14, 26]) rect(x, repaired ? 8 : 12, 2, repaired ? 20 : 16, 'E')
    if (repaired) {
      rect(2, 12, 28, 10, 'D')
      rect(2, 12, 28, 1, 'S')
      for (let x = 6; x < 30; x += 5) line(x, 13, x, 21, 'B')
      rect(2, 22, 28, 1, 'B')
      rect(3, 6, 4, 6, 'B')
      rect(4, 7, 2, 2, 'Y')
      rect(22, 15, 5, 4, 'R')
      rect(23, 16, 3, 2, 'T')
      line(25, 14, 31, 6, 'B')
    } else {
      rect(2, 14, 7, 8, 'B')
      rect(16, 16, 6, 7, 'B')
      line(10, 18, 14, 27, 'D')
      line(11, 18, 15, 27, 'B')
      line(21, 25, 29, 22, 'D')
      line(2, 14, 8, 14, 'D')
      rect(7, 25, 4, 2, 'F')
    }
  })

const bridge = (repaired: boolean) =>
  art(
    16,
    ({ rect, line }) => {
      if (repaired) {
        rect(1, 0, 2, 16, 'B')
        rect(13, 0, 2, 16, 'B')
        for (let y = 0; y < 16; y += 4) {
          rect(3, y, 10, 3, 'D')
          rect(3, y, 10, 1, 'S')
          rect(3, y + 3, 10, 1, 'E')
        }
      } else {
        for (const x of [2, 12]) {
          rect(x, 3, 2, 6, 'B')
          rect(x, 3, 2, 1, 'D')
          rect(x - 1, 9, 4, 1, 'T')
        }
        line(4, 5, 8, 7, 'B')
        rect(8, 12, 4, 2, 'E')
      }
    },
    false,
  )

export const poiSprites = {
  shipwreck_crate: crate(false),
  shipwreck_crate_empty: crate(true),
  ancient_chest: chest(false),
  ancient_chest_empty: chest(true),
  supply_barrel: barrel(false),
  supply_barrel_empty: barrel(true),
  relic_pedestal: pedestal(false),
  relic_pedestal_empty: pedestal(true),
  watchtower_ruined: watchtower(false),
  watchtower_repaired: watchtower(true),
  waystone_ruined: waystone(null),
  waystone_repaired_0: waystone(6),
  waystone_repaired_1: waystone(8),
  windmill_ruined: windmill(null),
  windmill_repaired_0: windmill(0),
  windmill_repaired_1: windmill(1),
  old_pier_ruined: pier(false),
  old_pier_repaired: pier(true),
  broken_bridge: bridge(false),
  repaired_bridge: bridge(true),
}

/** Exclusive cabin decor, merged into the structures sheet so it places like any other item. */
export const blueprintSprites = {
  captains_wheel: art(16, ({ rect, line }) => {
    line(8, 1, 8, 13, 'B')
    line(2, 7, 14, 7, 'B')
    line(4, 3, 12, 11, 'B')
    line(12, 3, 4, 11, 'B')
    rect(5, 4, 7, 1, 'D')
    rect(5, 10, 7, 1, 'D')
    rect(5, 4, 1, 7, 'D')
    rect(11, 4, 1, 7, 'D')
    rect(7, 6, 3, 3, 'Y')
    rect(7, 13, 3, 2, 'E')
  }),
  amphora: art(16, ({ rect }) => {
    rect(6, 2, 4, 3, 'D')
    rect(5, 2, 6, 1, 'S')
    rect(4, 5, 8, 7, 'D')
    rect(5, 12, 6, 2, 'B')
    rect(4, 7, 8, 2, 'U')
    rect(5, 7, 1, 2, 'T')
    rect(2, 4, 2, 4, 'B')
    rect(12, 4, 2, 4, 'B')
  }),
  relic_idol: art(16, ({ rect }) => {
    rect(3, 13, 10, 2, 'A')
    // a carved stone tiki
    rect(5, 2, 6, 11, 'R')
    rect(9, 2, 2, 11, 'A')
    rect(3, 3, 2, 4, 'A')
    rect(11, 3, 2, 4, 'A')
    rect(5, 4, 6, 1, 'V')
    rect(6, 5, 1, 1, 'T')
    rect(9, 5, 1, 1, 'T')
    rect(7, 6, 2, 2, 'A')
    rect(6, 9, 4, 2, 'V')
    rect(7, 9, 1, 1, 'M')
    rect(5, 12, 6, 1, 'Y')
  }),
}
