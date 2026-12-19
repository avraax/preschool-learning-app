import { test } from 'node:test'
import assert from 'node:assert/strict'
import { cardGrid } from './cardGrid.ts'

// The board area each level gets on the reference viewports (W × H of the card field, after the header,
// the tray and the padding) — the grid must give the expected shape and never an orphan row.
test('habitat cards: 3 in a row at Let, 2×2 at Normal, 3×2 at Svær on a landscape iPad; stacked on a phone', () => {
  assert.deepEqual([cardGrid(3, 976, 520, 20).cols, cardGrid(3, 976, 520, 20).rows], [3, 1])
  // 2×2 (478×250) beats four 229×520 slivers — the shortest side decides.
  assert.deepEqual([cardGrid(4, 976, 520, 20).cols, cardGrid(4, 976, 520, 20).rows], [2, 2])
  assert.deepEqual([cardGrid(6, 976, 520, 20).cols, cardGrid(6, 976, 520, 20).rows], [3, 2])
  assert.deepEqual([cardGrid(4, 720, 760, 20).cols, cardGrid(4, 720, 760, 20).rows], [2, 2]) // iPad portrait
  assert.deepEqual([cardGrid(3, 360, 560, 14).cols, cardGrid(3, 360, 560, 14).rows], [1, 3]) // phone portrait
})

test('no level ever leaves an orphan row, on any field shape', () => {
  for (const n of [3, 4, 6]) {
    for (let w = 300; w <= 1400; w += 37) {
      for (let h = 200; h <= 1200; h += 41) {
        const g = cardGrid(n, w, h, 16)
        assert.equal(g.cols * g.rows, n, `${n} cards at ${w}×${h} → ${g.cols}×${g.rows}`)
      }
    }
  }
})
