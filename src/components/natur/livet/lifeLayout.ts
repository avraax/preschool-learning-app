// Fra æg til frø's slot geometry — pure, so it is unit-tested without a DOM.
//
// LINE (Let, Normal): the slots are stepping stones in one row, left → right, with an arrow gap between —
// folded into a snake when the field is too square for one row (phones in portrait).
// RING (Svær): the slots sit on a circle, slot 0 at twelve o'clock and every next slot one step
// CLOCKWISE (`ringSlotPoint`, the same order `ringAccepts` counts in), arrows following.
// Positions are slot CENTRES in px inside the field; `size` is each slot's diameter.
import { ringSlotPoint } from '../sort/sortModel.ts'
import type { CycleShape } from '../../../config/natur/lifeCycles.ts'

export interface SlotGeometry {
  size: number
  centres: Array<{ x: number; y: number }>
}

/** The arrow gap on a line, as a share of the slot size. */
export const ARROW_GAP = 0.5
/** A snake must beat the straight path by this factor, or the path stays one row. */
export const SNAKE_GAIN = 1.25

export function slotGeometry(shape: CycleShape, n: number, w: number, h: number): SlotGeometry {
  if (n <= 0 || w <= 0 || h <= 0) return { size: 0, centres: [] }
  if (shape === 'line') {
    // One row unless FOLDING the path into a snake (row 1 left → right, down, row 2 right → left …)
    // grows the slots by more than SNAKE_GAIN: on a phone in portrait one row of 4 measured ~60px slots
    // in a square field (rung 1, 2026-12-20), while iPad landscape keeps its straight path.
    const sizeFor = (rows: number) => {
      const cols = Math.ceil(n / rows)
      return Math.min(w / (cols + ARROW_GAP * (cols - 1)), h / (rows + ARROW_GAP * (rows - 1)), rows === 1 ? h * 0.8 : Infinity, 230)
    }
    let rows = 1
    for (let r = 2; r <= n; r++) if (sizeFor(r) > sizeFor(rows) * (rows === 1 ? SNAKE_GAIN : 1)) rows = r
    const size = Math.max(0, sizeFor(rows))
    const cols = Math.ceil(n / rows)
    const step = size * (1 + ARROW_GAP)
    const x0 = (w - (cols * size + (cols - 1) * ARROW_GAP * size)) / 2 + size / 2
    const y0 = (h - (rows * size + (rows - 1) * ARROW_GAP * size)) / 2 + size / 2
    return {
      size,
      centres: Array.from({ length: n }, (_, i) => {
        const row = Math.floor(i / cols)
        const col = row % 2 === 0 ? i % cols : cols - 1 - (i % cols)
        return { x: x0 + col * step, y: y0 + row * step }
      }),
    }
  }
  const m = Math.min(w, h)
  const size = Math.max(0, Math.min(m * (n <= 3 ? 0.36 : 0.32), 210))
  const r = m / 2 - size / 2 - 4
  return {
    size,
    centres: Array.from({ length: n }, (_, i) => {
      const p = ringSlotPoint(i, n)
      return { x: w / 2 + p.x * r, y: h / 2 + p.y * r }
    }),
  }
}
