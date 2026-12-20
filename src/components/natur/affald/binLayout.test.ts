// Sorter affaldet's bin geometry: the label box re-derived from the committed WebPs, and the row split.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import sharp from 'sharp'
import { BIN_LABEL, BIN_PLATES, binRowStarts, binRows, nameLines, plateTransform, squareToQuad, type Quad } from './binLayout.ts'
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

test('nameLines: a bin name prints one word per line, and "…affald" breaks as Mad- / affald', () => {
  assert.deepEqual(nameLines('Madaffald'), ['Mad-', 'affald'])
  assert.deepEqual(nameLines('Restaffald'), ['Rest-', 'affald'])
  assert.deepEqual(nameLines('Farligt affald'), ['Farligt', 'affald'])
  assert.deepEqual(nameLines('Plast'), ['Plast'])
})

test('binRowStarts centres every short row: 4+3 starts the 3 at column 2, 3+2+2 starts both 2s at column 2', () => {
  assert.deepEqual(binRowStarts([4, 3]), [{ index: 5, column: 2 }])
  assert.deepEqual(binRowStarts([3, 2, 2]), [{ index: 4, column: 2 }, { index: 6, column: 2 }])
  assert.deepEqual(binRowStarts([3]), [])
})

// The plate each pictogram is printed on: edge lines fitted through the plate's straight middle (the
// rounded corners would pull a bounding box in), intersected into four corners.
async function measurePlate(f: string): Promise<Quad> {
  const { data, info } = await sharp(new URL(`../../../assets/games/natur/affald/bin-${f}.webp`, import.meta.url).pathname.replace(/^\/([A-Z]:)/, '$1')).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  const W = info.width, H = info.height
  const light = (x: number, y: number) => { const i = (y * W + x) * 4; const r = data[i], g = data[i + 1], b = data[i + 2]; return data[i + 3] > 200 && Math.min(r, g, b) > 185 && Math.max(r, g, b) - Math.min(r, g, b) < 45 }
  const X0 = Math.round(0.22 * W), X1 = Math.round(0.56 * W), Y0 = Math.round(0.38 * H), Y1 = Math.round(0.75 * H)
  const rows: number[][] = [], cols: number[][] = []
  for (let y = Y0; y < Y1; y++) { let l = -1, r = -1; for (let x = X0; x < X1; x++) if (light(x, y)) { if (l < 0) l = x; r = x } if (l >= 0 && r - l > 20) rows.push([y, l, r]) }
  for (let x = X0; x < X1; x++) { let t = -1, b = -1; for (let y = Y0; y < Y1; y++) if (light(x, y)) { if (t < 0) t = y; b = y } if (t >= 0 && b - t > 20) cols.push([x, t, b]) }
  const mid = (a: number[][]) => a.slice(Math.floor(a.length * 0.25), Math.ceil(a.length * 0.75))
  const fit = (pts: number[][]) => {
    const n = pts.length, su = pts.reduce((s, p) => s + p[0], 0), sv = pts.reduce((s, p) => s + p[1], 0)
    const suu = pts.reduce((s, p) => s + p[0] * p[0], 0), suv = pts.reduce((s, p) => s + p[0] * p[1], 0)
    const b = (n * suv - su * sv) / (n * suu - su * su); return { a: (sv - b * su) / n, b }
  }
  const L = fit(mid(rows).map(([y, l]) => [y, l])), R = fit(mid(rows).map(([y, , r]) => [y, r]))
  const T = fit(mid(cols).map(([x, t]) => [x, t])), B = fit(mid(cols).map(([x, , b]) => [x, b]))
  const meet = (V: { a: number; b: number }, Hh: { a: number; b: number }): [number, number] => { const y = (Hh.a + Hh.b * V.a) / (1 - Hh.b * V.b); return [(V.a + V.b * y) / W, y / H] }
  return [meet(L, T), meet(R, T), meet(R, B), meet(L, B)]
}

test('BIN_PLATES match the label plate on EVERY bin render (±1.5% per corner), and it is seen in perspective', async () => {
  for (const f of FRACTION_ORDER) {
    const got = await measurePlate(f)
    got.forEach(([x, y], k) => {
      const [ex, ey] = BIN_PLATES[f][k]
      assert.ok(Math.abs(x - ex) < 0.015 && Math.abs(y - ey) < 0.015, `bin-${f} corner ${k}: measured ${x.toFixed(3)},${y.toFixed(3)} vs ${ex},${ey}`)
    })
    const [tl, tr] = BIN_PLATES[f]
    assert.ok(tr[1] - tl[1] > 0.02, `bin-${f}: the plate's top edge must fall to the right (a flat square reads as a sticker)`)
  }
})

test('squareToQuad / plateTransform put the pictogram square exactly on the plate corners', () => {
  const q = BIN_PLATES.plast
  const [a, b, c, d, e, f, g, h] = squareToQuad(q)
  ;[[0, 0], [1, 0], [1, 1], [0, 1]].forEach(([u, v], k) => {
    const w = g * u + h * v + 1
    assert.ok(Math.abs((a * u + b * v + c) / w - q[k][0]) < 1e-9 && Math.abs((d * u + e * v + f) / w - q[k][1]) < 1e-9, `corner ${k}`)
  })
  // In px: the far corner of a 200px element lands on the plate's bottom-right in a 200px box.
  const m = plateTransform(q, 200).slice(9, -1).split(',').map(Number)
  const X = m[0] * 200 + m[4] * 200 + m[12], Y = m[1] * 200 + m[5] * 200 + m[13], Wh = m[3] * 200 + m[7] * 200 + m[15]
  assert.ok(Math.abs(X / Wh - q[2][0] * 200) < 0.01 && Math.abs(Y / Wh - q[2][1] * 200) < 0.01)
  assert.equal(plateTransform(q, 0), 'none')
})
