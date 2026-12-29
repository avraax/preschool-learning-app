import { test } from 'node:test'
import assert from 'node:assert/strict'
import { ALL_TURNS, FACELETS, NORMAL, turnFace, turnQuarters, type Turn, type Vec } from './cubeModel.ts'
import type { Face } from '../../../config/cube/cubeColors.ts'
import { arrowOn, facingOf, litEdge, sideToBring, wayOf, type Way } from './cubeArrow.ts'
import { lensOf, placeOf, sightsOf, toPicture, turnBy, type Lens, type Pose } from './scan/cubePose.ts'
import { poseAt } from './scan/fakeCube.ts'

const lens = lensOf(320, 240)
const at = (i: number) => poseAt(25 * Math.sin(i), 40 * i, 10 * Math.cos(i), [0.5, 0, 10])
/** Held straight, the green side to the camera. */
const STRAIGHT = poseAt(0, 0, 0, [0, 0, 10])
const FULL = 900
type Dot = readonly [number, number]
const draw = (pose: Pose, turn: Turn, bring: Face | null = null, age = FULL, l: Lens = lens, way: Way | null = wayOf(pose, turn, null)) => arrowOn({ pose, lens: l, turn, way, age, bring })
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
    const pose = at(i), way = wayOf(pose, turn, null)
    if (way?.how !== 'row') continue
    const svg = draw(pose, turn), { side } = way, p = inkOf(svg)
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
    const pose = poseAt(12, deg, 4, [0, 0, 10]), side = facingOf(pose, 'R') > facingOf(pose, 'L') ? 'R' as const : 'L' as const, p = inkOf(draw(pose, 'F', null, FULL, lens, { how: 'row', side })), [a, b] = [tailOf(p), tipOf(p)], l = Math.hypot(b[0] - a[0], b[1] - a[1])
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
  assert.match(arrowOn({ pose: STRAIGHT, lens, turn: 'U', way: wayOf(STRAIGHT, 'U', null), age: FULL, fade: 0.5 }), /^<g [^>]*opacity="0\.50"/)
})

test('a half turn is asked for one quarter at a time: the same arrow as a quarter', () => {
  for (const f of ['U', 'R', 'D'] as const) assert.equal(draw(STRAIGHT, `${f}2`), draw(STRAIGHT, f))
  assert.notEqual(draw(STRAIGHT, 'U'), draw(STRAIGHT, "U'"))
})

test('a turning side that faces the camera gets a round arrow on it, going the way it is seen to go; only one on the far side has to be brought round', () => {
  let wheels = 0
  for (let i = 0; i < 24; i++) for (const turn of ALL_TURNS) {
    const pose = at(i), way = wayOf(pose, turn, null), own = facingOf(pose, turnFace(turn))
    if (!way) { assert.ok(own < 0.55, `${turn} is in plain view, held ${i}`); continue }
    if (way.how !== 'wheel') continue
    wheels++
    assert.equal(way.side, turnFace(turn))
    assert.ok(own > 0.5, `${turn} lies on a side nobody sees, held ${i}`)
    const p = inkOf(draw(pose, turn)), n = NORMAL[turnFace(turn)], mid = toPicture(lens, placeOf(pose, n.map((v) => 1.5 * v) as unknown as Vec))
    const round = (a: Dot, b: Dot) => Math.sign((a[0] - mid.x) * (b[1] - mid.y) - (a[1] - mid.y) * (b[0] - mid.x)), spot = (v: Vec): Dot => { const q = toPicture(lens, placeOf(pose, v)); return [q.x, q.y] }
    const v = n.map((x, k) => 1.5 * x + NORMAL[turnFace(turn) === 'U' || turnFace(turn) === 'D' ? 'F' : 'U'][k]) as unknown as Vec
    // From its tail to its tip, along one edge.
    const edge = p.slice(6, Math.floor(p.length * 0.35)), with_ = round(spot(v), spot(moved(v, turn, 0.3)))
    assert.ok(edge.length > 8 && edge.slice(1).every((q, k) => round(edge[k], q) === with_), `${turn} goes the wrong way round, held ${i}`)
    for (const q of p) assert.ok(Math.hypot(q[0] - mid.x, q[1] - mid.y) < (1.9 * lens.f) / 8.4, `${turn} sticks out, held ${i}`)
  }
  assert.ok(wheels > 40, `${wheels} drawn`)
  // Held straight, five of the six sides can be shown as they are.
  for (const turn of ALL_TURNS) assert.equal(wayOf(STRAIGHT, turn, null)?.how, turnFace(turn) === 'F' ? 'wheel' : turnFace(turn) === 'B' ? undefined : 'row', turn)
})

test('what turns is lit up: every sticker of it that is seen, and none that stays', () => {
  let lit = 0
  for (let i = 0; i < 24; i++) for (const turn of ALL_TURNS) {
    const pose = at(i), edge = litEdge(pose, lens, turn), n = NORMAL[turnFace(turn)]
    const inside = (q: { x: number; y: number }) => edge.reduce((is, a, k) => { const b = edge[(k + 1) % edge.length]; return (a.y > q.y) !== (b.y > q.y) && q.x < a.x + ((q.y - a.y) * (b.x - a.x)) / (b.y - a.y) ? !is : is }, false)
    for (const s of sightsOf(pose, lens, 0.12)) {
      const turns = FACELETS[s.index].pos.reduce((d, v, k) => d + v * n[k], 0) > 0.5
      assert.equal(inside(s), turns, `${turn}, held ${i}: sticker ${s.index} ${turns ? 'is not lit' : 'does not turn'}`)
      if (turns) lit++
    }
  }
  assert.ok(lit > 1000)
  assert.match(draw(STRAIGHT, 'U'), /data-cube-layer-lit/)
  assert.doesNotMatch(draw(STRAIGHT, 'B', 'R'), /data-cube-layer-lit/, 'the whole cube is to be turned, not a part')
})

test('the way it is shown stays, until another is clearly better or it cannot be seen any more', () => {
  const held = (deg: number) => poseAt(4, deg, 0, [0, 0, 10.5]), says = (deg: number, now: Way | null) => wayOf(held(deg), 'F', now)?.how
  const [side] = (['R', 'L'] as const).filter((f) => facingOf(held(40), f) > 0), row: Way = { how: 'row', side }, wheel: Way = { how: 'wheel', side: 'F' }
  assert.equal(says(10, null), 'wheel')
  assert.equal(says(65, null), 'row')
  for (const deg of [37, 39, 41, 43]) { assert.equal(says(deg, row), 'row', `${deg}`); assert.equal(says(deg, wheel), 'wheel', `${deg}`) }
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
