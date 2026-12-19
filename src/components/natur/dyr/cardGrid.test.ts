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

test('cappedCardGrid: two trees stay side by side on a portrait iPad, four go 2×2 there and 4×1 on landscape', async () => {
  const { cappedCardGrid } = await import('./cardGrid.ts')
  const a = cappedCardGrid(2, 728, 640, 20, 0.8)
  assert.equal(a.cols, 2, 'portrait iPad, Let: side by side')
  assert.ok(a.cardW <= a.cardH * 0.8 + 0.01, 'the cap holds')
  assert.equal(cappedCardGrid(4, 1326, 700, 20, 0.8).cols, 4)
  assert.equal(cappedCardGrid(4, 728, 1050, 20, 0.8).cols, 2)
  // Never smaller than plain cardGrid's choice once both are capped.
  const { cardGrid } = await import('./cardGrid.ts')
  for (const [n, w, h] of [[2, 728, 640], [4, 728, 1050], [2, 350, 400], [4, 1326, 700]] as const) {
    const plain = cardGrid(n, w, h, 20)
    assert.ok(cappedCardGrid(n, w, h, 20, 0.8).cardW >= Math.min(plain.cardW, plain.cardH * 0.8) - 0.5)
  }
})
