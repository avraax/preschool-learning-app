// Sorter affaldet's bin geometry: the label box re-derived from the committed WebPs, and the row split.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import sharp from 'sharp'
import { BIN_LABEL, binRowStarts, binRows } from './binLayout.ts'
import { FRACTION_ORDER } from '../../../config/natur/affald.ts'

test('BIN_LABEL matches the empty white label on EVERY bin render (±2% of the canvas)', async () => {
  for (const f of FRACTION_ORDER) {
    const { data, info } = await sharp(new URL(`../../../assets/games/natur/affald/bin-${f}.webp`, import.meta.url).pathname.replace(/^\/([A-Z]:)/, '$1')).raw().toBuffer({ resolveWithObject: true })
    const { width: w, height: h, channels: c } = info
    let x0 = w, y0 = h, x1 = 0, y1 = 0
    for (let y = Math.floor(h * 0.3); y < h; y++) {
      for (let x = Math.floor(w * 0.2); x < w * 0.8; x++) {
        const i = (y * w + x) * c
        if (data[i] > 215 && data[i + 1] > 210 && data[i + 2] > 200 && data[i + 3] > 250) {
          x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y)
        }
      }
    }
    const got = { left: x0 / w, top: y0 / h, width: (x1 - x0) / w, height: (y1 - y0) / h }
    for (const k of ['left', 'top', 'width', 'height'] as const) {
      assert.ok(Math.abs(got[k] - BIN_LABEL[k]) < 0.02, `bin-${f} label ${k}: measured ${got[k].toFixed(3)} vs ${BIN_LABEL[k]}`)
    }
  }
})

test('binRows: one row on a wide short band, two (4 + 3) where height allows bigger bins, never more than asked', () => {
  assert.deepEqual(binRows(7, 1300, 260, 8).rows, [7])
  assert.deepEqual(binRows(7, 1300, 400, 8).rows, [4, 3])
  assert.deepEqual(binRows(7, 360, 420, 6, 2).rows, [4, 3])
  assert.deepEqual(binRows(7, 700, 700, 6).rows, [3, 2, 2], 'a tall field takes three rows')
  assert.deepEqual(binRows(3, 1300, 400, 8).rows, [3])
  const r = binRows(5, 700, 300, 8)
  assert.ok(r.rows.reduce((a, b) => a + b, 0) === 5 && r.rows.length <= 2)
  // The chosen split is never smaller than the alternative.
  for (const [n, w, h] of [[7, 360, 420], [7, 1300, 400], [5, 768, 500]] as const) {
    const best = binRows(n, w, h, 8)
    for (const max of [1, 2, 3]) assert.ok(best.binW >= binRows(n, w, h, 8, max).binW - 0.5)
  }
})

test('binRowStarts centres every short row: 4+3 starts the 3 at column 2, 3+2+2 starts both 2s at column 2', () => {
  assert.deepEqual(binRowStarts([4, 3]), [{ index: 5, column: 2 }])
  assert.deepEqual(binRowStarts([3, 2, 2]), [{ index: 4, column: 2 }, { index: 6, column: 2 }])
  assert.deepEqual(binRowStarts([3]), [])
})
