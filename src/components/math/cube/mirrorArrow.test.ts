import { test } from 'node:test'
import assert from 'node:assert/strict'
import { ALL_TURNS, NORMAL, turnFace, turnQuarters, type Vec } from './cubeModel.ts'
import { arrowOn, facingOf, sideForArrow, steadied } from './mirrorArrow.ts'
import { lensOf, placeOf, toPicture, turnBetween } from './scan/cubePose.ts'
import { poseAt } from './scan/fakeCube.ts'

const lens = lensOf(320, 240)
const at = (i: number) => poseAt(25 * Math.sin(i), 40 * i, 10 * Math.cos(i), [0.5, 0, 10])

/** `v` after a little of this turn: clockwise seen from outside. */
const moved = (v: Vec, turn: (typeof ALL_TURNS)[number], angle: number): Vec => {
  const n = NORMAL[turnFace(turn)], a = turnQuarters(turn) === 3 ? angle : -angle, c = Math.cos(a), s = Math.sin(a)
  const k = n[0] * v[0] + n[1] * v[1] + n[2] * v[2], x = [n[1] * v[2] - n[2] * v[1], n[2] * v[0] - n[0] * v[2], n[0] * v[1] - n[1] * v[0]]
  return v.map((e, i) => e * c + x[i] * s + n[i] * k * (1 - c)) as unknown as Vec
}

test('the arrow lies on a side in sight, and points where the row on that side goes', () => {
  let drawn = 0
  for (let i = 0; i < 24; i++) for (const turn of ALL_TURNS) {
    const pose = at(i), side = sideForArrow(pose, turn), own = turnFace(turn), svg = arrowOn(pose, lens, turn, 850)
    if (!side) { assert.equal(svg, ''); continue }
    assert.ok(facingOf(pose, side) > 0.25)
    if (side === own) continue
    drawn++
    const p = [...svg.matchAll(/[ML](-?[\d.]+) (-?[\d.]+)/g)].map((m) => [+m[1], +m[2]])
    const tip = p[3], tail = [(p[0][0] + p[6][0]) / 2, (p[0][1] + p[6][1]) / 2]
    const row = NORMAL[side].map((v, k) => 1.5 * v + NORMAL[own][k]) as unknown as Vec
    const [a, b] = [row, moved(row, turn, 0.2)].map((v) => toPicture(lens, placeOf(pose, v)))
    const [dx, dy, ex, ey] = [tip[0] - tail[0], tip[1] - tail[1], b.x - a.x, b.y - a.y]
    assert.ok((dx * ex + dy * ey) / Math.hypot(dx, dy) / Math.hypot(ex, ey) > 0.9, `${turn} on ${side}, held ${i}`)
  }
  assert.ok(drawn > 100, `${drawn} drawn`)
})

test('a small shake is smoothed, a real move is followed at once', () => {
  const a = poseAt(20, 30, 0, [0, 0, 10]), near = poseAt(20, 36, 0, [0, 0, 10]), far = poseAt(20, 90, 0, [0, 0, 10])
  assert.ok(turnBetween(a, steadied(a, near)) < 4)
  assert.ok(turnBetween(steadied(a, near), near) < 4)
  assert.equal(steadied(a, far), far)
})
