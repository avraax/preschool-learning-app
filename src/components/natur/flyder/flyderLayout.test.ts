// Synker eller flyder?'s layout over the device matrix: everything fits the measured field, nothing
// overlaps, the tub is the biggest zone and every object is at least a touch target.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { flyderLayout } from './flyderLayout.ts'
import { poseTop, TUB_SAND, TUB_SURFACE } from './waterGeometry.ts'

// Zone fields (content box under the header, above the tray) measured/derived for the matrix sizes.
const FIELDS: Array<[string, number, number]> = [
  ['iPad Pro 12.9 landscape', 1326, 700],
  ['iPad landscape 1024×768', 984, 470],
  ['iPad split view', 638, 700],
  ['iPad portrait', 728, 760],
  ['phone landscape 844×390', 804, 228],
  ['phone landscape 667×375', 627, 213],
  ['phone portrait 375×667', 335, 420],
  ['desktop 1440×900', 1400, 630],
]

for (const [name, w, h] of FIELDS) {
  test(`${name}: fits, no overlap, tub biggest, objects ≥ 44 px`, () => {
    const L = flyderLayout(w, h)
    const cols = L.columns.split(' ').map((c) => parseFloat(c))
    const rows = L.rows.split(' ').map((r) => parseFloat(r))
    const width = cols.reduce((a, b) => a + b, 0) + (cols.length - 1) * L.gap
    const height = rows.reduce((a, b) => a + b, 0) + (rows.length - 1) * L.gap
    assert.ok(width <= w + 0.5, `width ${width} > ${w}`)
    assert.ok(height <= h + 0.5, `height ${height} > ${h}`)
    assert.ok(L.tub.w * L.tub.h > L.shelf.w * L.shelf.h, 'the tub is the stage')
    assert.ok(L.tub.s >= 44 && L.shelf.s >= 44, `objects ${L.tub.s}/${L.shelf.s}`)
    assert.ok(L.shelf.s <= L.shelf.w && L.shelf.s <= L.shelf.h, 'the object fits its shelf')
    // In the tub, a floating object stays inside; a sinking one rests on the sand, under the surface.
    assert.ok(poseTop(true, L.tub.h, L.tub.s) >= 0, 'a floating object pokes out of the tub top')
    const sinkTop = poseTop(false, L.tub.h, L.tub.s)
    assert.ok(sinkTop > L.tub.h * TUB_SURFACE, 'a sunken object must be fully under the surface')
    assert.ok(sinkTop + L.tub.s <= L.tub.h * (1 - TUB_SAND) + L.tub.s * 0.1, 'a sunken object rests ON the sand')
  })
}
