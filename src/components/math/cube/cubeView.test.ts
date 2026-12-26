import { test } from 'node:test'
import assert from 'node:assert/strict'
import { FACES } from '../../../config/cube/cubeColors.ts'
import { ALL_HOLDS, FACELETS, NORMAL, SOLVED, faceletAt, makeTurn, turnCube, type Vec } from './cubeModel.ts'
import { HOME_VIEW, SEEN, arcPoints, dragRow, facing, slotOf, tangentsOf, viewShowing } from './cubeView.ts'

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

test('an arrow runs the way its turn goes, just outside its own side', () => {
  for (const side of FACES) {
    for (const top of tangentsOf(side)) {
      const cw = arcPoints(side, 1, top)
      const n = NORMAL[side]
      for (const p of cw) assert.ok(p[0] * n[0] + p[1] * n[1] + p[2] * n[2] > 1.5)
      // The top-middle sticker of the side goes, on a clockwise turn, to where the arrow is heading.
      const at = (v: Vec): Vec => [n[0] + v[0], n[1] + v[1], n[2] + v[2]]
      const marked = [...SOLVED].map((_, i) => (i === faceletAt(at(top), n) ? 'x' : '.')).join('')
      const to = FACELETS[turnCube(marked, side).indexOf('x')].pos
      const dist = (a: Vec, b: Vec) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])
      const ccw = arcPoints(side, 3, top)
      assert.ok(dist(cw[cw.length - 1], to) < dist(ccw[ccw.length - 1], to))
    }
  }
})
