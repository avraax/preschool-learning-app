// Fra æg til frø's slot geometry: inside the field, never overlapping, clockwise on the ring.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { slotGeometry } from './lifeLayout.ts'

const FIELDS: Array<[number, number]> = [[1326, 640], [728, 900], [800, 230], [350, 380], [1880, 820]]

for (const shape of ['line', 'ring'] as const) {
  test(`${shape}: every slot lies inside the field and no two slots overlap (3 and 4 stages, 5 fields)`, () => {
    for (const [w, h] of FIELDS) {
      for (const n of [3, 4]) {
        const g = slotGeometry(shape, n, w, h)
        assert.ok(g.size >= 44, `${shape} n=${n} ${w}×${h}: slot ${g.size.toFixed(0)}px is under a touch target`)
        for (const c of g.centres) {
          assert.ok(c.x - g.size / 2 >= -0.5 && c.x + g.size / 2 <= w + 0.5, `${shape} ${w}×${h}: slot off the side`)
          assert.ok(c.y - g.size / 2 >= -0.5 && c.y + g.size / 2 <= h + 0.5, `${shape} ${w}×${h}: slot off the top/bottom`)
        }
        for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
          const d = Math.hypot(g.centres[i].x - g.centres[j].x, g.centres[i].y - g.centres[j].y)
          assert.ok(d >= g.size - 0.5, `${shape} n=${n} ${w}×${h}: slots ${i} and ${j} overlap`)
        }
      }
    }
  })
}

test('line runs left → right; ring starts at twelve o\'clock and turns clockwise', () => {
  const l = slotGeometry('line', 4, 1200, 500)
  for (let i = 1; i < 4; i++) assert.ok(l.centres[i].x > l.centres[i - 1].x)
  const r = slotGeometry('ring', 4, 800, 800)
  assert.ok(r.centres[0].y < r.centres[2].y && Math.abs(r.centres[0].x - 400) < 1, 'slot 0 at the top')
  assert.ok(r.centres[1].x > r.centres[3].x, 'slot 1 is to the RIGHT (clockwise from the top)')
})
