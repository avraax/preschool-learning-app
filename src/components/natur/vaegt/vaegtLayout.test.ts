// Let eller tung's layout + seesaw physics over the device matrix: zones fit and never overlap; the heavy
// side goes DOWN on screen; a raised object (18°, the biggest size) stays inside the seesaw zone; objects
// on the plinths fit; every object is at least a touch target.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { orderStep, seatPoint, seesawGeometry, sizeScale, tungPlinth, vaegtLayout } from './vaegtLayout.ts'
import { TILT_MAX_DEG, seesawTilt } from '../../../config/natur/vaegt.ts'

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

for (const mode of ['pair', 'trio'] as const) {
  for (const [name, w, h] of FIELDS) {
    test(`${mode} · ${name}: fits, the seesaw holds its objects, plinths hold theirs, ≥ 44 px`, () => {
      const L = vaegtLayout(w, h, mode)
      const cols = L.columns.split(' ').map(parseFloat)
      const rows = L.rows.split(' ').map(parseFloat)
      const width = L.wide ? cols.reduce((a, b) => a + b, 0) + (cols.length - 1) * L.gap : Math.max(L.seesaw.w, cols.reduce((a, b) => a + b, 0) + (cols.length - 1) * L.gap)
      assert.ok(width <= w + 0.5, `width ${width} > ${w}`)
      assert.ok(rows.reduce((a, b) => a + b, 0) + (rows.length - 1) * L.gap <= h + 0.5, 'height')
      const g = seesawGeometry(L.seesaw.w, L.seesaw.h)
      const big = g.base * sizeScale(5)
      assert.ok(g.base * sizeScale(1) >= 44, `smallest object ${g.base * sizeScale(1)}`)
      for (const deg of [-TILT_MAX_DEG, 0, TILT_MAX_DEG]) {
        for (const side of [-1, 1] as const) {
          const p = seatPoint(g, side, deg)
          assert.ok(p.y - big >= 0, `a raised rank-5 object leaves the zone at ${deg}° (${p.y - big})`)
          assert.ok(p.x - big / 2 >= -1 && p.x + big / 2 <= g.w + 1, `an object pokes out sideways at ${deg}°`)
        }
      }
      if (mode === 'pair') {
        const t = tungPlinth(L.plinth.w, L.plinth.h, big)
        assert.ok(t.standY - big >= 0 && t.w <= L.plinth.w, 'the tung plinth holds a rank-5 object')
      } else {
        for (const k of [0, 1, 2] as const) {
          const s = orderStep(k, L.plinth.w, L.plinth.h, big)
          assert.ok(s.standY - big >= -0.5 && s.w <= L.plinth.w + 0.5, `step ${k} holds a rank-5 object`)
        }
        // The tallest step stays under ~2/3 of its zone, so the objects on it read as big as on the seesaw.
        assert.ok(orderStep(2, L.plinth.w, L.plinth.h, big).h <= L.plinth.h * 0.67, 'the steps dwarf the objects')
        const tops = ([0, 1, 2] as const).map((k) => orderStep(k, L.plinth.w, L.plinth.h, big).standY)
        assert.ok(tops[0] > tops[1] && tops[1] > tops[2], 'the steps rise left → right (lettest → tungest)')
      }
    })
  }
}

test('the heavy side goes DOWN on screen, for every tilt the data can produce', () => {
  const g = seesawGeometry(800, 400)
  for (const [l, r] of [[1, 6000], [6000, 1], [100, 300], [600, 150]]) {
    const deg = seesawTilt(l, r)
    const left = seatPoint(g, -1, deg), right = seatPoint(g, 1, deg)
    if (r > l) assert.ok(right.y > left.y, `${l} vs ${r}: the right (heavier) seat must be lower`)
    else assert.ok(left.y > right.y, `${l} vs ${r}: the left (heavier) seat must be lower`)
  }
  const level = [seatPoint(g, -1, 0), seatPoint(g, 1, 0)]
  assert.ok(Math.abs(level[0].y - level[1].y) < 0.01, 'level when empty')
})
