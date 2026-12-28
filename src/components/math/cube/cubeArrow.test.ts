import { test } from 'node:test'
import assert from 'node:assert/strict'
import { ALL_TURNS, FACELETS, NORMAL, turnFace, turnQuarters, type Turn, type Vec } from './cubeModel.ts'
import type { Face } from '../../../config/cube/cubeColors.ts'
import { arrowOn, facingOf, sideForArrow, sideToBring, steadied } from './cubeArrow.ts'
import { lensOf, placeOf, toPicture, turnBetween, turnBy, type Lens, type Pose } from './scan/cubePose.ts'
import { poseAt } from './scan/fakeCube.ts'

const lens = lensOf(320, 240)
const at = (i: number) => poseAt(25 * Math.sin(i), 40 * i, 10 * Math.cos(i), [0.5, 0, 10])
/** Held straight, the green side to the camera. */
const STRAIGHT = poseAt(0, 0, 0, [0, 0, 10])
const FULL = 900
type Dot = readonly [number, number]
const draw = (pose: Pose, turn: Turn, bring: Face | null = null, now = FULL, l: Lens = lens) => arrowOn({ pose, lens: l, turn, now, bring, color: '#FF8A1C' })
/** The arrow itself: not its shade. */
const inkOf = (svg: string): Dot[] => [...svg.match(/data-cube-real-arrow="" d="([^"]*)"/)![1].matchAll(/[ML](-?[\d.]+) (-?[\d.]+)/g)].map((m) => [+m[1], +m[2]])
const middleOf = (p: readonly Dot[]): Dot => [0, 1].map((k) => p.reduce((s, q) => s + q[k], 0) / p.length) as unknown as Dot
/** `arrowShape` gives six points a corner: the tip is the fourth corner, the tail the first and the last. */
const tipOf = (p: readonly Dot[]) => p[20], tailOf = (p: readonly Dot[]) => middleOf([p[0], p[p.length - 1]])

/** `v` after a little of this turn: clockwise seen from outside. */
const moved = (v: Vec, turn: Turn, angle: number): Vec => {
  const n = NORMAL[turnFace(turn)], a = turnQuarters(turn) === 3 ? angle : -angle, c = Math.cos(a), s = Math.sin(a)
  const k = n[0] * v[0] + n[1] * v[1] + n[2] * v[2], x = [n[1] * v[2] - n[2] * v[1], n[2] * v[0] - n[0] * v[2], n[0] * v[1] - n[1] * v[0]]
  return v.map((e, i) => e * c + x[i] * s + n[i] * k * (1 - c)) as unknown as Vec
}

test('one arrow: it lies on a row the camera sees, and goes the way that row is seen to go', () => {
  let drawn = 0
  for (let i = 0; i < 24; i++) for (const turn of ALL_TURNS) {
    const pose = at(i), svg = draw(pose, turn)
    assert.equal(svg.split('data-cube-real-arrow').length - 1, 1)
    if (sideToBring(pose, turn, null)) continue
    drawn++
    const side = sideForArrow(pose, turn), p = inkOf(svg)
    assert.ok(facingOf(pose, side) > 0.25, `${turn} lies on a side nobody sees, held ${i}`)
    const tip = tipOf(p), tail = tailOf(p)
    const row = NORMAL[side].map((v, k) => 1.5 * v + NORMAL[turnFace(turn)][k]) as unknown as Vec
    const [a, b] = [row, moved(row, turn, 0.2)].map((v) => toPicture(lens, placeOf(pose, v)))
    const [dx, dy, ex, ey] = [tip[0] - tail[0], tip[1] - tail[1], b.x - a.x, b.y - a.y]
    assert.ok((dx * ex + dy * ey) / Math.hypot(dx, dy) / Math.hypot(ex, ey) > 0.9, `${turn} on ${side}, held ${i}`)
    // On that row, not on the one beside it, and no longer than the cube is wide.
    assert.ok(Math.hypot((tip[0] + tail[0]) / 2 - a.x, (tip[1] + tail[1]) / 2 - a.y) < 0.35 * lens.f / 10, `${turn} is on another row, held ${i}`)
    assert.ok(Math.hypot(dx, dy) < 3.1 * lens.f / 8.2, `${turn} sticks out, held ${i}`)
  }
  assert.ok(drawn > 250, `${drawn} drawn`)
})

test('on a side that leans away it is made broader, so it is an arrow and not a needle; before that gets too thin a better look is asked for', () => {
  const wide = (deg: number) => {
    const pose = poseAt(12, deg, 4, [0, 0, 10]), p = inkOf(draw(pose, 'F')), [a, b] = [tailOf(p), tipOf(p)], l = Math.hypot(b[0] - a[0], b[1] - a[1])
    const off = p.map((q) => ((q[0] - a[0]) * (b[1] - a[1]) - (q[1] - a[1]) * (b[0] - a[0])) / l)
    return { asks: sideToBring(pose, 'F', null), wide: (Math.max(...off) - Math.min(...off)) / (lens.f / 10) }
  }
  for (let deg = 20; deg <= 70; deg += 2) { const w = wide(deg); assert.ok(w.asks || w.wide > 0.5, `${deg}: ${w.wide.toFixed(2)} of a sticker`) }
  assert.ok(wide(20).asks, 'a side that is hardly seen')
  assert.equal(wide(32).asks, null)
})

test('its shade lies on the stickers under it, a little lower, and it fades when the cube is out of sight', () => {
  const svg = draw(STRAIGHT, 'U'), shade = [...svg.matchAll(/<g transform="translate\(0 ([\d.]+)\)">/g)]
  assert.equal(shade.length, 1)
  // Four layers, each a little wider than the next: a soft edge without a filter.
  assert.match(svg, /<g transform=[^>]*>(<path [^>]*fill-opacity[^>]*>){4}<\/g><path data-cube-real-arrow/)
  assert.ok(+shade[0][1] > 0.5 && +shade[0][1] < 5)
  assert.ok(svg.indexOf('<g transform') < svg.indexOf('data-cube-real-arrow'), 'the shade is over the arrow')
  assert.doesNotMatch(svg, /opacity="0\.50"|filter/)
  assert.match(arrowOn({ pose: STRAIGHT, lens, turn: 'U', now: FULL, fade: 0.5 }), /^<g [^>]*opacity="0\.50"/)
})

test('a half turn is asked for one quarter at a time: the same arrow as a quarter', () => {
  for (const f of ['U', 'R', 'D'] as const) assert.equal(draw(STRAIGHT, `${f}2`), draw(STRAIGHT, f))
  assert.notEqual(draw(STRAIGHT, 'U'), draw(STRAIGHT, "U'"))
})

test('turned the other way than was asked, a row that is seen as well gets its arrow; the asked one still has to come all the way', () => {
  const held = (deg: number) => poseAt(16, deg, 3, [0.2, 0, 10.5])
  // The blue side turns; red was asked for, and orange came round.
  assert.ok(facingOf(held(220), 'L') > 0.45 && facingOf(held(220), 'R') < 0)
  assert.equal(sideToBring(held(220), "B'", 'R'), null)
  // The asked one itself: a shaking hand must not switch between the ring and the arrow.
  assert.ok(facingOf(held(220), 'L') < 0.55)
  assert.equal(sideToBring(held(220), "B'", 'L'), 'L')
  // Hardly seen, the ring stays, and stays the same one.
  assert.equal(sideToBring(held(207), "B'", 'R'), 'R')
})

test('a side that faces the camera, or away from it, cannot be shown turning: one beside it is brought round first', () => {
  for (const turn of ALL_TURNS) {
    const f = turnFace(turn), side = sideToBring(STRAIGHT, turn, null)
    assert.equal(side !== null, f === 'F' || f === 'B', turn)
    // Turning it round is easier for two hands than tipping it.
    if (side) assert.ok(side === 'R' || side === 'L', `${turn}: ${side}`)
  }
  const held = (deg: number): Pose => poseAt(0, deg, 0, [0, 0, 10])
  // Straight enough with a shaking hand; once it is asked for, a real corner has to come round.
  const near = sideToBring(held(15), 'F', null)
  assert.ok(near && facingOf(held(15), near) > 0, 'not the way that is shorter')
  assert.equal(sideToBring(held(32), 'F', null), null)
  assert.equal(sideToBring(held(32), 'F', near), near)
  assert.equal(sideToBring(held(46), 'F', near), null)
  // A shaking hand does not change which one is asked for.
  for (const deg of [-6, -3, 3, 6]) assert.equal(sideToBring(held(deg), 'F', 'R'), 'R')
  // And nothing else does either, while one is wanted: three sides were named in five seconds (owner's try, 2026-12-27).
  for (const asked of ['R', 'L', 'U', 'D'] as const) for (const [ax, ay] of [[18, 0], [-18, 0], [0, 18], [0, -18]]) assert.equal(sideToBring(poseAt(ax, ay, 0, [0, 0, 10]), 'F', asked), asked)
})

test('the ring goes round the whole cube, from the side that is wanted and past the front; that colour stands where it comes from', () => {
  for (const [bring, turn] of [['R', 'F'], ['L', 'F'], ['U', 'F'], ['D', 'B']] as [Face, Turn][]) for (const roll of [0, 20, 90, 200]) {
    const pose = poseAt(0, 0, roll, [0, 0, 11]), svg = draw(pose, turn, bring), p = inkOf(svg), mid = toPicture(lens, pose.t)
    const n = turnBy(pose.r, NORMAL[bring]), along = (q: Dot) => ((q[0] - mid.x) * n[0] + (q[1] - mid.y) * n[1]) / (lens.f / 11)
    const reach = p.map(along)
    // Out on the one side of the cube, over to the other: no row does that.
    assert.ok(Math.max(...reach) > 2.4 && Math.min(...reach) < -2, `${bring} ${roll}: ${Math.max(...reach).toFixed(1)} to ${Math.min(...reach).toFixed(1)}`)
    const chip = svg.match(/data-cube-chip="" transform="translate\(([\d.]+) ([\d.]+)\)"/)!
    assert.ok(along([+chip[1], +chip[2]]) > 1.6, `${bring} ${roll}: the colour is on the wrong side`)
    assert.match(svg, /fill="#FF8A1C"/)
    // It never covers the middle of the cube, where a row would be read into it.
    assert.ok(p.every((q) => Math.hypot(q[0] - mid.x, q[1] - mid.y) > (0.95 * lens.f) / 11), `${bring} ${roll}: across the middle`)
  }
})

test('the far half of the ring is hidden by the cube, the near half never', () => {
  const svg = draw(STRAIGHT, 'F', 'R'), hole = [...svg.match(/clip-rule="evenodd" d="M-999-999H1999V1999H-999Z([^"]*)"/)![1].matchAll(/[ML](-?[\d.]+) (-?[\d.]+)/g)].map((m): Dot => [+m[1], +m[2]])
  const mid = toPicture(lens, STRAIGHT.t), ys = hole.map((q) => q[1]), corner = FACELETS.map(({ pos }) => toPicture(lens, placeOf(STRAIGHT, pos)).y)
  // Held straight the ring is tipped, so its near half is all on one side of the middle.
  const below = inkOf(svg).filter((q) => Math.abs(q[0] - mid.x) < 20)
  assert.ok(hole.length >= 4)
  const near = below[0][1] > mid.y
  assert.ok(near ? Math.max(...ys) <= mid.y + 0.2 : Math.min(...ys) >= mid.y - 0.2, 'the near half is cut')
  assert.ok(near ? Math.min(...ys) < Math.min(...corner) : Math.max(...ys) > Math.max(...corner), 'the far half shows through the cube')
})

test('wherever the cube is held, the front of the ring is in the picture', () => {
  for (const l of [lens, lensOf(240, 320)]) for (const y of [-2, -1, 0, 1, 2]) for (const x of [-1, 0, 1]) {
    const p = inkOf(draw(poseAt(0, 0, 0, [x, y, 11]), 'F', 'R', FULL, l)), tip = tipOfRing(p, l, x < 0)
    // Low in the picture it goes over the cube instead of under it.
    assert.ok(p.every((q) => q[1] > 0 && q[1] < l.cy * 2), `outside at ${x} ${y}`)
    assert.ok(tip > -14 && tip < l.cx * 2 + 14, `the tip is gone at ${x} ${y}: ${tip}`)
  }
  const grows = (now: number) => inkOf(draw(STRAIGHT, 'F', 'R', now)).length
  assert.ok(grows(900) > grows(0), 'it grows from its tail')
})
const tipOfRing = (p: readonly Dot[], _l: Lens, _left: boolean) => { const n = turnBy(STRAIGHT.r, NORMAL.R)[0]; return n > 0 ? Math.min(...p.map((q) => q[0])) : Math.max(...p.map((q) => q[0])) }

test('a small shake is smoothed, a real move is followed at once', () => {
  const a = poseAt(20, 30, 0, [0, 0, 10]), shake = poseAt(20, 31, 0, [0, 0, 10]), some = poseAt(20, 35, 0, [0, 0, 10]), far = poseAt(20, 40, 0, [0, 0, 10])
  assert.ok(turnBetween(a, steadied(a, shake)) < 0.5)
  assert.ok(turnBetween(steadied(a, some), some) < 1.5)
  assert.equal(steadied(a, far), far)
  assert.equal(steadied(null, a), a)
})
