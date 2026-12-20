// Sorter affaldet's bin row — pure, so it is unit-tested without a DOM.
//
// BIN_LABEL: where the EMPTY white label sits on every bin render, as a share of the 512² WebP. The
// seven bins are one render in seven colours, so one box fits all; `binLayout.test.ts` re-derives it
// from the committed WebPs, so a re-key at another crop fails a test instead of sliding the pictogram
// off its label (scene-assets.md: measure the ink, never guess).
//
// binRows: how the bins split into rows. Unlike the habitat cards, an uneven split is fine here (4 + 3
// reads as a balanced row of bins, not an orphan), so it picks the row count that makes each bin
// biggest — one row on a wide short band, two or three where the height allows bigger bins.
//
// binRowStarts: the grid placement that CENTRES every short row (the bins sit on a grid of half-width
// columns, so a row one bin short starts half a bin in).

import type { Fraction } from '../../../config/natur/affald.ts'

/**
 * A bin is drawn as its whole SQUARE render (so BIN_LABEL's shares hold); the ink is ~70% of that
 * width, so neighbouring squares may sit edge to edge without the bins touching.
 */
export const BIN_ASPECT = 1

export const BIN_LABEL = { left: 0.275, top: 0.43, width: 0.232, height: 0.265 } as const

/** A label plate's corners as shares of the 512² render: top-left, top-right, bottom-right, bottom-left. */
export type Quad = readonly [readonly [number, number], readonly [number, number], readonly [number, number], readonly [number, number]]

/**
 * THE PLATE EACH PICTOGRAM IS PRINTED ON, per bin, measured from the committed WebPs (edge lines fitted
 * through the plate's straight middle, intersected; `binLayout.test.ts` re-measures them ±1.5%). The bins
 * are seen from the front-left, so the plate's top edge falls ~9° to the right and its right edge stands a
 * little taller: a flat square pictogram read as a sticker on the screen, not print on the bin (owner,
 * 2026-12-20). `plateTransform` maps the pictogram square onto this quad.
 */
export const BIN_PLATES: Record<Fraction, Quad> = {
  mad: [[0.2647, 0.4334], [0.5176, 0.4706], [0.5176, 0.7326], [0.2751, 0.6894]],
  papir: [[0.2689, 0.4173], [0.5069, 0.4545], [0.5072, 0.6987], [0.2802, 0.6525]],
  plast: [[0.2754, 0.4208], [0.5028, 0.466], [0.5056, 0.7103], [0.2855, 0.6607]],
  glas: [[0.2828, 0.4198], [0.5105, 0.4567], [0.5147, 0.7002], [0.2923, 0.6588]],
  metal: [[0.2689, 0.4175], [0.5072, 0.4542], [0.5079, 0.6993], [0.2805, 0.6536]],
  rest: [[0.2685, 0.4173], [0.5055, 0.4541], [0.5085, 0.6995], [0.2811, 0.6533]],
  farligt: [[0.271, 0.4184], [0.5074, 0.4551], [0.5076, 0.6977], [0.2818, 0.6511]],
}

/**
 * The projective map of the unit square onto `q` (Heckbert's square-to-quad): returns [a, b, c, d, e,
 * f, g, h] with x' = (a·u + b·v + c) / (g·u + h·v + 1), y' = (d·u + e·v + f) / (g·u + h·v + 1).
 */
export function squareToQuad(q: Quad): number[] {
  const [[x0, y0], [x1, y1], [x2, y2], [x3, y3]] = q
  const sx = x0 - x1 + x2 - x3
  const sy = y0 - y1 + y2 - y3
  const dx1 = x1 - x2, dx2 = x3 - x2, dy1 = y1 - y2, dy2 = y3 - y2
  const den = dx1 * dy2 - dx2 * dy1
  const g = (sx * dy2 - dx2 * sy) / den
  const h = (dx1 * sy - sx * dy1) / den
  return [x1 - x0 + g * x1, x3 - x0 + h * x3, x0, y1 - y0 + g * y1, y3 - y0 + h * y3, y0, g, h]
}

/**
 * The CSS transform that lays a `size`×`size` px element (transform-origin 0 0) onto plate `q` of a
 * `size`-px bin box. A projective map is not scale-free, so it is built for the bin's real px size.
 */
export function plateTransform(q: Quad, size: number): string {
  if (!(size > 0)) return 'none'
  const [a, b, c, d, e, f, g, h] = squareToQuad(q)
  // Element px (u·size, v·size) → box px: c, f scale up by size; g, h scale down by it; a, b, d, e stay.
  const m = [a, d, 0, g / size, b, e, 0, h / size, 0, 0, 1, 0, c * size, f * size, 0, 1]
  // Significant digits, not decimals: g/size is ~1e-4, and toFixed(6) moved the far corner ~0.4px.
  return `matrix3d(${m.map((n) => +n.toPrecision(9)).join(', ')})`
}

/** A bin name's printed lines: one per word, and a compound "…affald" breaks after its first part
 * ("Mad-" / "affald"), so the long names print as large as "Farligt affald" does (owner, 2026-12-20). */
export const nameLines = (name: string): string[] =>
  name.split(' ').flatMap((w) => (/^.{3,}affald$/i.test(w) ? [`${w.slice(0, -6)}-`, w.slice(-6)] : [w]))

export interface BinRows {
  /** Bins per row, top first (the top row holds the extra one). */
  rows: number[]
  /** The bin's drawn box (width × height) in px. */
  binW: number
  binH: number
}

export function binRows(n: number, width: number, height: number, gap: number, maxRows = 3): BinRows {
  let best: BinRows | null = null
  for (let r = 1; r <= Math.min(maxRows, n); r++) {
    const perRow = Math.ceil(n / r)
    const cellW = (width - gap * (perRow - 1)) / perRow
    const cellH = (height - gap * (r - 1)) / r
    if (cellW <= 0 || cellH <= 0) continue
    // The bin keeps its own aspect inside the cell.
    const binW = Math.min(cellW, cellH * BIN_ASPECT)
    const rows = Array.from({ length: r }, (_, i) => Math.ceil((n - i) / r))
    const g = { rows, binW, binH: binW / BIN_ASPECT }
    if (!best || g.binW > best.binW + 0.5) best = g
  }
  return best ?? { rows: [n], binW: 0, binH: 0 }
}

/** For each row that is shorter than the first, the 1-based index of its first bin and its grid column. */
export function binRowStarts(rows: readonly number[]): Array<{ index: number; column: number }> {
  const out: Array<{ index: number; column: number }> = []
  let index = 1
  for (const count of rows) {
    if (count < rows[0]) out.push({ index, column: rows[0] - count + 1 })
    index += count
  }
  return out
}
