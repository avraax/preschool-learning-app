import { test } from 'node:test'
import assert from 'node:assert/strict'
import { CUBE_COLORS, FACES, OPPOSITE, type Face } from '../../../config/cube/cubeColors.ts'
import { ALL_TURNS, NORMAL, SOLVED, turnFace, turnQuarters, type Turn, type Vec } from './cubeModel.ts'
import { facingOf, glassCube, glassOf, sideForArrow, steadied, wantsRound } from './glassCube.ts'
import { lensOf, placeOf, toPicture, turnBetween, type Pose } from './scan/cubePose.ts'
import { poseAt } from './scan/fakeCube.ts'

const lens = lensOf(320, 240)
const at = (i: number) => poseAt(25 * Math.sin(i), 40 * i, 10 * Math.cos(i), [0.5, 0, 10])
/** Held straight at the camera, the green side to it: the child looks at the blue one. */
const STRAIGHT = poseAt(0, 0, 0, [0, 0, 10])
const points = (d: string) => [...d.matchAll(/[ML](-?[\d.]+) (-?[\d.]+)/g)].map((m) => [+m[1], +m[2]])
const arrowOf = (svg: string) => points(/data-cube-real-arrow="" d="([^"]+)"/.exec(svg)![1])

/** `v` after a little of this turn: clockwise seen from outside. */
const moved = (v: Vec, turn: Turn, angle: number): Vec => {
  const n = NORMAL[turnFace(turn)], a = turnQuarters(turn) === 3 ? angle : -angle, c = Math.cos(a), s = Math.sin(a)
  const k = n[0] * v[0] + n[1] * v[1] + n[2] * v[2], x = [n[1] * v[2] - n[2] * v[1], n[2] * v[0] - n[0] * v[2], n[0] * v[1] - n[1] * v[0]]
  return v.map((e, i) => e * c + x[i] * s + n[i] * k * (1 - c)) as unknown as Vec
}

test('what is painted is the side in front of the CHILD, not the one the camera sees', () => {
  // Every side a colour of its own: the camera has the green one, and the child the blue.
  const svg = glassCube(STRAIGHT, lens, SOLVED, 0)
  const rgb = (f: Face) => `rgb(${[1, 3, 5].map((i) => parseInt(CUBE_COLORS[f].hex.slice(i, i + 2), 16)).join(' ')})`
  assert.equal(facingOf(STRAIGHT, 'F') > 0.99, true)
  assert.equal(svg.split(`fill="${rgb('B')}"`).length - 1, 9)
  for (const f of FACES) if (f !== 'B') assert.equal(svg.includes(rgb(f)), false, f)
  // In the same place, and as large.
  for (const f of FACES) assert.ok(facingOf(STRAIGHT, f) < 0.2 || facingOf(glassOf(STRAIGHT), OPPOSITE[f]) > 0.2)
})

test('the arrow points where that row goes on the child\'s own side: the other way than in the camera', () => {
  let drawn = 0
  for (let i = 0; i < 24; i++) for (const turn of ALL_TURNS) {
    const pose = at(i)
    if (wantsRound(pose, turn, false)) continue
    drawn++
    const side = sideForArrow(pose, turn), glass = glassOf(pose), p = arrowOf(glassCube(pose, lens, SOLVED, 900, { turn, round: false }))
    assert.ok(facingOf(glass, side) > 0.25, `${turn} lies on a side nobody sees, held ${i}`)
    const tip = p[3], tail = [(p[0][0] + p[6][0]) / 2, (p[0][1] + p[6][1]) / 2]
    const row = NORMAL[side].map((v, k) => 1.5 * v + NORMAL[turnFace(turn)][k]) as unknown as Vec
    const [a, b] = [row, moved(row, turn, 0.2)].map((v) => toPicture(lens, placeOf(glass, v)))
    const [dx, dy, ex, ey] = [tip[0] - tail[0], tip[1] - tail[1], b.x - a.x, b.y - a.y]
    assert.ok((dx * ex + dy * ey) / Math.hypot(dx, dy) / Math.hypot(ex, ey) > 0.9, `${turn} on ${side}, held ${i}`)
  }
  assert.ok(drawn > 250, `${drawn} drawn`)
  // The top turned, held straight: the camera sees its row go one way, the child the other.
  const near = arrowOf(glassCube(STRAIGHT, lens, SOLVED, 900, { turn: 'U', round: false }))
  const far = [[0, 1, 1.5] as Vec, moved([0, 1, 1.5], 'U', 0.2)].map((v) => toPicture(lens, placeOf(STRAIGHT, v)))
  assert.ok((near[3][0] - near[0][0]) * (far[1].x - far[0].x) < 0)
})

test('a side that faces the child or the camera cannot be seen turning: the whole cube comes round first', () => {
  for (const turn of ALL_TURNS) assert.equal(wantsRound(STRAIGHT, turn, false), turnFace(turn) === 'F' || turnFace(turn) === 'B', turn)
  const held = (deg: number): Pose => poseAt(0, deg, 0, [0, 0, 10])
  // Straight enough with a shaking hand; once it is asked for, a real corner has to come round.
  assert.equal(wantsRound(held(15), 'F', false), true)
  assert.equal(wantsRound(held(32), 'F', false), false)
  assert.equal(wantsRound(held(32), 'F', true), true)
  assert.equal(wantsRound(held(46), 'F', true), false)
  // The arrow goes to the child's right, which is left in the picture before it is mirrored, and that way it works.
  const p = arrowOf(glassCube(STRAIGHT, lens, SOLVED, 900, { turn: 'F', round: true }))
  const left = Math.min(...p.map(([x]) => x)), right = Math.max(...p.map(([x]) => x))
  assert.ok(left < lens.cx - 40 && right > lens.cx + 40, 'it goes round the whole cube')
  const mid = (part: number) => { const q = arrowOf(glassCube(STRAIGHT, lens, SOLVED, part, { turn: 'F', round: true })).map(([x]) => x); return (Math.min(...q) + Math.max(...q)) / 2 }
  assert.ok(mid(900) < mid(0) - 5, 'it grows towards the child\'s right')
  // Clear of the cube, or it would be read as a turn of the middle row; and inside the picture, wherever the cube is.
  for (const y of [-2.2, -1, 0, 1, 2.2]) {
    const at = poseAt(0, 0, 0, [0, y, 10]), q = arrowOf(glassCube(at, lens, SOLVED, 900, { turn: 'F', round: true })).map((v) => v[1])
    const [top, foot] = [-1.5, 1.5].map((v) => toPicture(lens, [0, y + v, 8.5]).y)
    assert.ok(Math.min(...q) > foot - 4 || Math.max(...q) < top + 4, `over the cube at ${y}`)
    assert.ok(Math.min(...q) > -2 && Math.max(...q) < 242, `outside the picture at ${y}`)
  }
  const tall = lensOf(240, 320)
  for (const x of [-2, -1, 0, 1, 2]) {
    const q = arrowOf(glassCube(poseAt(0, 0, 0, [x, 0, 10]), tall, SOLVED, 900, { turn: 'F', round: true })).map((v) => v[0])
    assert.ok(Math.min(...q) >= 0 && Math.max(...q) <= 240, `past the edge at ${x}`)
  }
})

test('a small shake is smoothed, a real move is followed at once', () => {
  const a = poseAt(20, 30, 0, [0, 0, 10]), near = poseAt(20, 36, 0, [0, 0, 10]), far = poseAt(20, 90, 0, [0, 0, 10])
  assert.ok(turnBetween(a, steadied(a, near)) < 4)
  assert.ok(turnBetween(steadied(a, near), near) < 4)
  assert.equal(steadied(a, far), far)
})
