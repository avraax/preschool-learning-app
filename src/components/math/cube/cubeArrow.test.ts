import { test } from 'node:test'
import assert from 'node:assert/strict'
import { ALL_TURNS, NORMAL, turnFace, turnQuarters, type Turn, type Vec } from './cubeModel.ts'
import { arrowOn, facingOf, sideForArrow, steadied, wantsRound } from './cubeArrow.ts'
import { lensOf, placeOf, toPicture, turnBetween, type Pose } from './scan/cubePose.ts'
import { poseAt } from './scan/fakeCube.ts'

const lens = lensOf(320, 240)
const at = (i: number) => poseAt(25 * Math.sin(i), 40 * i, 10 * Math.cos(i), [0.5, 0, 10])
/** Held straight, the green side to the camera. */
const STRAIGHT = poseAt(0, 0, 0, [0, 0, 10])
const FULL = 900
const pointsOf = (svg: string) => [...svg.matchAll(/[ML](-?[\d.]+) (-?[\d.]+)/g)].map((m) => [+m[1], +m[2]])
const arrow = (pose: Pose, turn: Turn, round = false, now = FULL, l = lens) => pointsOf(arrowOn(pose, l, turn, round, now))

/** `v` after a little of this turn: clockwise seen from outside. */
const moved = (v: Vec, turn: Turn, angle: number): Vec => {
  const n = NORMAL[turnFace(turn)], a = turnQuarters(turn) === 3 ? angle : -angle, c = Math.cos(a), s = Math.sin(a)
  const k = n[0] * v[0] + n[1] * v[1] + n[2] * v[2], x = [n[1] * v[2] - n[2] * v[1], n[2] * v[0] - n[0] * v[2], n[0] * v[1] - n[1] * v[0]]
  return v.map((e, i) => e * c + x[i] * s + n[i] * k * (1 - c)) as unknown as Vec
}

test('one arrow and nothing else: it lies on a row the camera sees, and goes the way that row is seen to go', () => {
  let drawn = 0
  for (let i = 0; i < 24; i++) for (const turn of ALL_TURNS) {
    const pose = at(i)
    assert.equal(arrowOn(pose, lens, turn, false, FULL).split('<').length - 1, 1)
    if (wantsRound(pose, turn, false)) continue
    drawn++
    const side = sideForArrow(pose, turn), p = arrow(pose, turn)
    assert.ok(facingOf(pose, side) > 0.25, `${turn} lies on a side nobody sees, held ${i}`)
    const tip = p[3], tail = [(p[0][0] + p[6][0]) / 2, (p[0][1] + p[6][1]) / 2]
    const row = NORMAL[side].map((v, k) => 1.5 * v + NORMAL[turnFace(turn)][k]) as unknown as Vec
    const [a, b] = [row, moved(row, turn, 0.2)].map((v) => toPicture(lens, placeOf(pose, v)))
    const [dx, dy, ex, ey] = [tip[0] - tail[0], tip[1] - tail[1], b.x - a.x, b.y - a.y]
    assert.ok((dx * ex + dy * ey) / Math.hypot(dx, dy) / Math.hypot(ex, ey) > 0.9, `${turn} on ${side}, held ${i}`)
    // On that row, not on the one beside it.
    assert.ok(Math.hypot((tip[0] + tail[0]) / 2 - a.x, (tip[1] + tail[1]) / 2 - a.y) < 0.35 * lens.f / 10, `${turn} is on another row, held ${i}`)
  }
  assert.ok(drawn > 250, `${drawn} drawn`)
})

test('a half turn is asked for one quarter at a time: the same arrow as a quarter', () => {
  for (const f of ['U', 'R', 'D'] as const) assert.deepEqual(arrow(STRAIGHT, `${f}2`), arrow(STRAIGHT, f))
  assert.notDeepEqual(arrow(STRAIGHT, 'U'), arrow(STRAIGHT, "U'"))
})

test('a side that faces the camera, or away from it, cannot be shown turning: the whole cube comes round first', () => {
  for (const turn of ALL_TURNS) assert.equal(wantsRound(STRAIGHT, turn, false), turnFace(turn) === 'F' || turnFace(turn) === 'B', turn)
  const held = (deg: number): Pose => poseAt(0, deg, 0, [0, 0, 10])
  // Straight enough with a shaking hand; once it is asked for, a real corner has to come round.
  assert.equal(wantsRound(held(15), 'F', false), true)
  assert.equal(wantsRound(held(32), 'F', false), false)
  assert.equal(wantsRound(held(32), 'F', true), true)
  assert.equal(wantsRound(held(46), 'F', true), false)
  const p = arrow(STRAIGHT, 'F', true).map(([x]) => x)
  assert.ok(Math.min(...p) < lens.cx - 40 && Math.max(...p) > lens.cx + 40, 'it goes round the whole cube')
  const mid = (now: number) => { const q = arrow(STRAIGHT, 'F', true, now).map(([x]) => x); return (Math.min(...q) + Math.max(...q)) / 2 }
  assert.ok(mid(900) < mid(0) - 5, 'it grows from its tail')
  // Clear of the cube, or it would be read as a turn of the middle row; and inside the picture, wherever the cube is.
  for (const y of [-2.2, -1, 0, 1, 2.2]) {
    const q = arrow(poseAt(0, 0, 0, [0, y, 10]), 'F', true).map((v) => v[1])
    const [top, foot] = [-1.5, 1.5].map((v) => toPicture(lens, [0, y + v, 8.5]).y)
    assert.ok(Math.min(...q) > foot - 4 || Math.max(...q) < top + 4, `over the cube at ${y}`)
    assert.ok(Math.min(...q) > -2 && Math.max(...q) < 242, `outside the picture at ${y}`)
  }
  const tall = lensOf(240, 320)
  for (const x of [-2, -1, 0, 1, 2]) {
    const q = arrow(poseAt(0, 0, 0, [x, 0, 10]), 'F', true, FULL, tall).map((v) => v[0])
    assert.ok(Math.min(...q) >= 0 && Math.max(...q) <= 240, `past the edge at ${x}`)
  }
})

test('a small shake is smoothed, a real move is followed at once', () => {
  const a = poseAt(20, 30, 0, [0, 0, 10]), near = poseAt(20, 36, 0, [0, 0, 10]), far = poseAt(20, 90, 0, [0, 0, 10])
  assert.ok(turnBetween(a, steadied(a, near)) < 4)
  assert.ok(turnBetween(steadied(a, near), near) < 4)
  assert.equal(steadied(a, far), far)
})
