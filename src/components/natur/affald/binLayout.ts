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

/**
 * A bin is drawn as its whole SQUARE render (so BIN_LABEL's shares hold); the ink is ~70% of that
 * width, so neighbouring squares may sit edge to edge without the bins touching.
 */
export const BIN_ASPECT = 1

export const BIN_LABEL = { left: 0.275, top: 0.43, width: 0.232, height: 0.265 } as const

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
