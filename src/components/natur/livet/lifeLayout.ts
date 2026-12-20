// Fra æg til frø's slot geometry — pure, so it is unit-tested without a DOM.
//
// LINE (Let, Normal): the slots are stepping stones in one row, left → right, with an arrow gap between.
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

export function slotGeometry(shape: CycleShape, n: number, w: number, h: number): SlotGeometry {
  if (n <= 0 || w <= 0 || h <= 0) return { size: 0, centres: [] }
  if (shape === 'line') {
    const size = Math.max(0, Math.min(w / (n + ARROW_GAP * (n - 1)), h * 0.8, 230))
    const total = n * size + (n - 1) * ARROW_GAP * size
    const x0 = (w - total) / 2 + size / 2
    return { size, centres: Array.from({ length: n }, (_, i) => ({ x: x0 + i * size * (1 + ARROW_GAP), y: h / 2 })) }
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
