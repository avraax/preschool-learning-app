import { test } from 'node:test'
import assert from 'node:assert/strict'
import { ALL_TURNS, FACELETS, NORMAL, turnFace, turnQuarters, type Turn, type Vec } from './cubeModel.ts'
import type { Face } from '../../../config/cube/cubeColors.ts'
import { arrowOn, facingOf, headingOf, sideFor, sideToBring } from './cubeArrow.ts'
import { poseOf } from './cubeHold.ts'
import { turnedAbout } from './drawnChild.ts'
import { lensOf, placeOf, toPicture, turnBy, type Lens, type Pose } from './scan/cubePose.ts'
import { poseAt } from './scan/fakeCube.ts'

const lens = lensOf(320, 240)
const at = (i: number) => poseAt(25 * Math.sin(i), 40 * i, 10 * Math.cos(i), [0.5, 0, 10])
/** Held straight, the green side to the camera. */
const STRAIGHT = poseAt(0, 0, 0, [0, 0, 10])
const FULL = 900
type Dot = readonly [number, number]
const draw = (pose: Pose, turn: Turn, bring: Face | null = null, age = FULL, l: Lens = lens, side: Face | null = sideFor(pose, turn, null)) => arrowOn({ pose, lens: l, turn, side, age, bring })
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
    const pose = at(i), side = sideFor(pose, turn, null)
    if (!side) continue
    const svg = draw(pose, turn), p = inkOf(svg)
    assert.equal(svg.split('data-cube-real-arrow').length - 1, 1)
    drawn++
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
  assert.ok(drawn > 150, `${drawn} drawn`)
})

test('on a side that leans away it is made broader, so it is an arrow and not a needle', () => {
  const wide = (deg: number) => {
    const pose = poseAt(12, deg, 4, [0, 0, 10]), side = facingOf(pose, 'R') > facingOf(pose, 'L') ? 'R' as const : 'L' as const, p = inkOf(draw(pose, 'F', null, FULL, lens, side)), [a, b] = [tailOf(p), tipOf(p)], l = Math.hypot(b[0] - a[0], b[1] - a[1])
    const off = p.map((q) => ((q[0] - a[0]) * (b[1] - a[1]) - (q[1] - a[1]) * (b[0] - a[0])) / l)
    return { seen: facingOf(pose, side), wide: (Math.max(...off) - Math.min(...off)) / (lens.f / 10) }
  }
  for (let deg = 20; deg <= 70; deg += 2) { const w = wide(deg); assert.ok(w.seen < 0.4 || w.wide > 0.5, `${deg}: ${w.wide.toFixed(2)} of a sticker`) }
})

test('its shade lies on the stickers under it, a little lower, and it fades when the cube is out of sight', () => {
  const svg = draw(STRAIGHT, 'U'), shade = [...svg.matchAll(/<g transform="translate\(0 ([\d.]+)\)">/g)]
  assert.equal(shade.length, 1)
  // Four layers, each a little wider than the next: a soft edge without a filter.
  assert.match(svg, /<g transform=[^>]*>(<path [^>]*fill-opacity[^>]*>){4}<\/g><path data-cube-real-arrow/)
  assert.ok(+shade[0][1] > 0.5 && +shade[0][1] < 5)
  assert.ok(svg.indexOf('<g transform') < svg.indexOf('data-cube-real-arrow'), 'the shade is over the arrow')
  assert.doesNotMatch(svg, /opacity="0\.50"|filter/)
  assert.match(arrowOn({ pose: STRAIGHT, lens, turn: 'U', side: sideFor(STRAIGHT, 'U', null), age: FULL, fade: 0.5 }), /^<g [^>]*opacity="0\.50"/)
})

test('a half turn is asked for one quarter at a time: the same arrow as a quarter', () => {
  for (const f of ['U', 'R', 'D'] as const) assert.equal(draw(STRAIGHT, `${f}2`), draw(STRAIGHT, f))
  assert.notEqual(draw(STRAIGHT, 'U'), draw(STRAIGHT, "U'"))
})

test('a turn of the side that faces the camera has no arrow: made there it cannot be told from a cube held a quarter round', () => {
  for (const turn of ALL_TURNS) assert.equal(!!sideFor(STRAIGHT, turn, null), !'FB'.includes(turnFace(turn)), turn)
  // Turned a little to one side it has.
  assert.ok(sideFor(poseAt(0, 35, 0, [0, 0, 10]), 'F', null))
  assert.equal(draw(STRAIGHT, 'F').includes('data-cube-real-arrow'), false)
})

test('nothing but the arrow is painted for a turn: no edge round the part that turns (owner, 2026-12-29)', () => {
  const svg = draw(STRAIGHT, 'U', null, 400)
  // Four layers of shade, and the arrow.
  assert.equal(svg.match(/<path /g)!.length, 5)
  assert.doesNotMatch(svg, /layer-lit/)
})

test('the side it is shown on stays, until another is clearly better or it cannot be seen any more', () => {
  const held = (deg: number) => poseAt(4, deg, 0, [0, 0, 10.5]), one = sideFor(held(0), 'U', null)!, at = (deg: number, now: Face | null) => sideFor(held(deg), 'U', now)
  const other = at(80, null)!
  assert.notEqual(one, other)
  for (const deg of [41, 44, 46, 49]) { assert.equal(at(deg, one), one, `${deg}`); assert.equal(at(deg, other), other, `${deg}`) }
  assert.equal(at(70, one), other)
})

test('the side that is asked for is the easiest one to turn to, and stays the one', () => {
  // Turning it round is easier for two hands than tipping it.
  for (const turn of ['B', "B'"] as const) { const s = sideToBring(STRAIGHT, turn, null); assert.ok(s === 'R' || s === 'L', s) }
  const near = sideToBring(poseAt(0, 15, 0, [0, 0, 10]), 'B', null)
  assert.ok(facingOf(poseAt(0, 15, 0, [0, 0, 10]), near) > 0, 'not the way that is shorter')
  for (const asked of ['R', 'L', 'U', 'D'] as const) for (const [ax, ay] of [[18, 0], [-18, 0], [0, 18], [0, -18]]) assert.equal(sideToBring(poseAt(ax, ay, 0, [0, 0, 10]), 'B', asked), asked)
  assert.notEqual(sideToBring(STRAIGHT, 'B', 'F'), 'F', 'that one shows nothing of it')
})

test('the ring goes round the whole cube, from the side that is wanted and past the front', () => {
  for (const [bring, turn] of [['R', 'F'], ['L', 'F'], ['U', 'F'], ['D', 'B']] as [Face, Turn][]) for (const roll of [0, 20, 90, 200]) {
    const pose = poseAt(0, 0, roll, [0, 0, 11]), svg = draw(pose, turn, bring), p = inkOf(svg), mid = toPicture(lens, pose.t)
    const n = turnBy(pose.r, NORMAL[bring]), along = (q: Dot) => ((q[0] - mid.x) * n[0] + (q[1] - mid.y) * n[1]) / (lens.f / 11)
    const reach = p.map(along)
    // Out on the one side of the cube, over to the other: no row does that.
    assert.ok(Math.max(...reach) > 2.4 && Math.min(...reach) < -2, `${bring} ${roll}: ${Math.max(...reach).toFixed(1)} to ${Math.min(...reach).toFixed(1)}`)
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
    const p = inkOf(draw(poseAt(0, 0, 0, [x, y, 11]), 'B', 'R', FULL, l)), tip = tipOfRing(p, l, x < 0)
    // Low in the picture it goes over the cube instead of under it.
    assert.ok(p.every((q) => q[1] > 0 && q[1] < l.cy * 2), `outside at ${x} ${y}`)
    assert.ok(tip > -14 && tip < l.cx * 2 + 14, `the tip is gone at ${x} ${y}: ${tip}`)
  }
})
const tipOfRing = (p: readonly Dot[], _l: Lens, _left: boolean) => { const n = turnBy(STRAIGHT.r, NORMAL.R)[0]; return n > 0 ? Math.min(...p.map((q) => q[0])) : Math.max(...p.map((q) => q[0])) }

test('it grows once from its tail and then lies still, with a light running along it: growing over and over it jumped (owner, 2026-12-29)', () => {
  for (const bring of [null, 'R'] as const) {
    const long = (age: number) => { const p = inkOf(draw(STRAIGHT, bring ? 'B' : 'U', bring, age)); return Math.hypot(...[0, 1].map((k) => Math.max(...p.map((q) => q[k])) - Math.min(...p.map((q) => q[k])))) }
    assert.ok(long(520) > long(0) + 5, 'it grows from its tail')
    const lit = new Set<string>()
    for (let age = 520; age < 6000; age += 40) { assert.equal(long(age), long(520), `${age}`); lit.add(/data-cube-light[^>]*>(.*?)<\/g>/.exec(draw(STRAIGHT, 'U', null, age))?.[1] ?? '') }
    assert.ok(lit.size > 20, 'nothing moves')
  }
  assert.match(draw(STRAIGHT, 'U', null, 40), /^<g [^>]*opacity="0\.25"/, 'it comes softly')
})

test('the side in front is the one that turns: the arrow lies round on it, and goes the way it is seen to go (Lær, 2026-12-31)', () => {
  for (const front of ['F', 'R', 'B', 'L', 'U', 'D'] as Face[]) for (const back of ['', "'"]) for (const [tip, yaw] of [[0, 0], [14, 12], [-16, -20]]) {
    const turn = `${front}${back}` as Turn, up = front === 'U' || front === 'D' ? 'F' : 'D'
    const pose = turnedAbout(poseOf({ up, front }, tip), turnBy(poseOf({ up, front }, tip).r, NORMAL[up]), yaw), svg = draw(pose, turn, null, FULL, lens, front), p = inkOf(svg)
    assert.match(svg, /data-cube-ask="round"/)
    const middle = toPicture(lens, placeOf(pose, NORMAL[front].map((v) => v * 1.5) as unknown as Vec)), size = lens.f / 10
    assert.ok(p.every((q) => Math.hypot(q[0] - middle.x, q[1] - middle.y) < 1.9 * lens.f / 8.2), 'on the side, not beside the cube')
    const over = p.filter((q) => q[1] < middle.y - 0.3 * size)
    assert.ok(over.length > p.length / 3, 'it goes over the middle, never hidden under the hand')
    // A sticker of the top row, a little later: it goes the way the arrow grows.
    const early = inkOf(draw(pose, turn, null, 20, lens, front)), dx = middleOf(p)[0] - middleOf(early)[0]
    const top = FACELETS.filter((f) => f.face === front).map((f) => ({ f, at: toPicture(lens, placeOf(pose, f.pos)) })).reduce((a, b) => (b.at.y < a.at.y ? b : a))
    const after = toPicture(lens, placeOf(pose, moved(top.f.pos, turn, 0.3)))
    assert.ok(dx * (after.x - top.at.x) > 0, `${turn} ${tip}: grows to ${dx.toFixed(1)}, the top row goes to ${(after.x - top.at.x).toFixed(1)}`)
    assert.equal(headingOf(pose, turn, front), 0)
  }
})
