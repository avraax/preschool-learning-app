import { test } from 'node:test'
import assert from 'node:assert/strict'
import { FACES } from '../../../config/cube/cubeColors.ts'
import { ALL_HOLDS, FACELETS, NORMAL, SOLVED, cross, faceletAt, makeTurn, turnCube, type Vec } from './cubeModel.ts'
import { HOME_VIEW, SEEN, ribbon, dragRow, facing, slotOf, tangentsOf, viewShowing } from './cubeView.ts'

test('the taught side is on screen, whatever it is and however the cube is held', () => {
  for (const hold of ALL_HOLDS) {
    for (const side of FACES) {
      assert.ok(facing(viewShowing(hold, [side]), slotOf(hold, side)) >= SEEN, `${side} in ${hold.up}${hold.front}`)
    }
    // Home is kept whenever home already shows it: the cube does not swing about for nothing.
    assert.equal(viewShowing(hold, [hold.up, hold.front]), HOME_VIEW)
  }
})

test('pulling a sticker carries THAT sticker the way it is pulled', () => {
  let rows = 0
  for (const f of FACELETS) {
    for (const along of tangentsOf(f.face)) {
      const row = dragRow(f.pos, f.face, along)
      if (!row) continue
      rows++
      // Mark the sticker, turn, and see where it went: a quarter turn takes it onto the side ahead.
      const marked = [...SOLVED].map((_, i) => (i === f.index ? 'x' : '.')).join('')
      const after = turnCube(marked, makeTurn(row.side, row.sign === 1 ? 1 : 3)).indexOf('x')
      assert.deepEqual(FACELETS[after].normal.map((n) => n + 0), along.map((n) => n + 0), `${f.index} along ${along}`)
    }
  }
  assert.equal(rows, 54 * 4 - 6 * 3 * 4, 'the middle rows (and only those) have no side to turn')
})

test('an arrow runs the way its turn goes, and lies on its own side', () => {
  for (const side of FACES) {
    for (const top of tangentsOf(side)) {
      const n = NORMAL[side]
      const along = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
      for (const kind of ['hint', 'choice'] as const) {
        for (const q of [1, 2, 3] as const) {
          for (const p of ribbon(side, q, top, kind).edge) {
            assert.ok(along(p, n) > 1.5 && along(p, n) < 1.56, 'just above the stickers')
            assert.ok(p.every((v) => Math.abs(v) < 1.56), 'over no edge of the side')
          }
        }
      }
      // The one to follow is centred: it reaches as far to the left as to the right.
      const right = cross(n, top)
      for (const q of [1, 2, 3] as const) {
        const reach = ribbon(side, q, top, 'hint').line.map((p) => along(p, right))
        assert.ok(Math.abs(Math.max(...reach) + Math.min(...reach)) < 0.05)
      }
      // The two to choose from keep to a half each.
      const half = (q: 1 | 3) => ribbon(side, q, top, 'choice').edge.map((p) => Math.sign(along(p, right)))
      assert.deepEqual([new Set(half(1)).size, new Set(half(3)).size], [1, 1])
      assert.notEqual(half(1)[0], half(3)[0])
      const cw = ribbon(side, 1, top, 'hint').line
      // The top-middle sticker of the side goes, on a clockwise turn, to where the arrow is heading.
      const at = (v: Vec): Vec => [n[0] + v[0], n[1] + v[1], n[2] + v[2]]
      const marked = [...SOLVED].map((_, i) => (i === faceletAt(at(top), n) ? 'x' : '.')).join('')
      const to = FACELETS[turnCube(marked, side).indexOf('x')].pos
      const dist = (a: Vec, b: Vec) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])
      const ccw = ribbon(side, 3, top, 'hint').line
      assert.ok(dist(cw[cw.length - 1], to) < dist(ccw[ccw.length - 1], to))
    }
  }
})
