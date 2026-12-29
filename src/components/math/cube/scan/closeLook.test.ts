import { test } from 'node:test'
import assert from 'node:assert/strict'
import { SOLVED, invertTurn, turnAll, turnCube, type Turn } from '../cubeModel.ts'
import { seededRng } from '../seededRng.ts'
import { CloseLook, Nearer, WHOLE, inWhole, whereOf, type Part, type Place } from './closeLook.ts'
import { CubeGuide } from './cubeGuide.ts'
import { lensOf, toPicture } from './cubePose.ts'
import { fakeCube, poseAt } from './fakeCube.ts'
import { findBlobs } from './stickerBlobs.ts'
import { holdHere, nearerOn } from './scanMarks.ts'

const W = 320, H = 240, SHAPE = { width: W, height: H }, lens = lensOf(W, H)
const at = (size: number, x = 160, y = 120): Place => ({ x, y, size })

test('a small cube is read through the loupe, round where it is; a near one never', () => {
  const l = new CloseLook()
  assert.deepEqual(l.next(SHAPE, 0), WHOLE)
  l.saw(at(30), 0)
  assert.deepEqual(l.next(SHAPE, 33), WHOLE)
  l.saw(at(10, 200, 100), 33)
  assert.deepEqual(l.next(SHAPE, 66), { x: 120, y: 40, scale: 2 })
  // In a corner it stays inside the picture.
  l.saw(at(10, 310, 235), 66)
  assert.deepEqual(l.next(SHAPE, 99), { x: 160, y: 120, scale: 2 })
  // It does not go back and forth at the limit.
  l.saw(at(17), 99)
  assert.equal(l.next(SHAPE, 132).scale, 2)
  l.saw(at(20), 132)
  assert.equal(l.next(SHAPE, 165).scale, 1)
  l.saw(at(17), 165)
  assert.equal(l.next(SHAPE, 198).scale, 1)
})

test('nothing seen: the whole picture every other time, and all of it through the loupe in between; a near cube behind a hand is only waited for', () => {
  const l = new CloseLook(), looks: Part[] = []
  for (let t = 0; t < 700; t += 33) { looks.push(l.next(SHAPE, t)); l.saw(null, t) }
  assert.ok(looks.filter((p) => p.scale === 1).length >= looks.length / 2)
  for (const [x, y] of [[20, 120], [300, 120], [160, 20], [160, 220], [160, 120]]) assert.ok(looks.some((p) => p.scale === 2 && x >= p.x && x <= p.x + W / 2 && y >= p.y && y <= p.y + H / 2), `never looked at ${x},${y}`)
  l.saw(at(30), 1000)
  for (let t = 1033; t < 3500; t += 33) { l.saw(null, t); assert.equal(l.next(SHAPE, t).scale, 1, `at ${t}`) }
})

test('what is found through the loupe lies where it is in the whole picture', () => {
  const cube = turnAll(SOLVED, ['R', 'U', 'F']), pose = poseAt(20, 35, 4, [1, 0.5, 20]), part: Part = { x: 90, y: 60, scale: 2 }
  const fine = { f: lens.f * 2, cx: (lens.cx - part.x) * 2, cy: (lens.cy - part.y) * 2 }
  const see = (l: typeof lens) => findBlobs(fakeCube(cube, pose, l, W, H, { random: seededRng(3), noise: 0, lamp: [1, 1, 1] })).filter((b) => b.area < 900)
  const middle = toPicture(lens, pose.t), whole = see(lens).filter((b) => Math.hypot(b.x - middle.x, b.y - middle.y) < 40), close = inWhole(see(fine), part)
  assert.ok(whole.length > 15)
  for (const b of whole) {
    const same = close.find((c) => Math.hypot(c.x - b.x, c.y - b.y) < 0.6)
    assert.ok(same, `nothing at ${b.x.toFixed(1)},${b.y.toFixed(1)}`)
    assert.ok(same.area / b.area > 0.8 && same.area / b.area < 1.7)
  }
})

test('60 cm away every turn is still seen at once (a guest on the owner’s iPad, 2026-12-28: half of them were not)', () => {
  const route: Turn[] = ['R', 'L', 'F', "U'", 'B'], start = turnAll(SOLVED, route.map(invertTurn).reverse()), z = 33
  const play = (loupe: boolean) => {
    const guide = new CubeGuide(), look = new CloseLook(), r = seededRng(5)
    let now = 0, i = 0, cube = start
    const see = (pose: ReturnType<typeof poseAt>) => {
      const part = loupe ? look.next(SHAPE, now) : WHOLE, k = part.scale
      now += 66
      const e = guide.follow(inWhole(findBlobs(fakeCube(cube, pose, { f: lens.f * k, cx: (lens.cx - part.x) * k, cy: (lens.cy - part.y) * k }, W, H, { random: r, mark: true })), part), W, H, now)
      look.saw(whereOf(guide), now)
      return e
    }
    for (const [ax, ay] of [[0, 0], [90, 0], [0, 90], [0, 180], [0, -90], [-90, 0], [30, 40]]) for (let n = 0; n < 12 && guide.phase === 'look'; n++) see(poseAt(ax + n - 5, ay + n - 5, 5, [0.3, 0, z]))
    if (guide.phase !== 'wait') return -1
    guide.take(start, route)
    let seen = 0
    for (const t of route.slice(0, 4)) {
      const hold = () => see(poseAt(24 + 10 * Math.sin(i / 9), 35 + i++ * 6, 6, [Math.sin(i / 8) * 3, 0.3, z]))
      for (let n = 0; n < 8; n++) hold()
      cube = turnCube(cube, t)
      for (let n = 0; n < 15 && guide.cube !== cube; n++) hold()
      if (guide.cube === cube) seen++
    }
    return seen
  }
  assert.equal(play(true), 4)
  assert.ok(play(false) < 4, 'then this test proves nothing')
})

const ask = (n: Nearer, place: (t: number) => Place | null, from: number, to: number): number[] => {
  const on: number[] = []
  let was = n.asking
  for (let t = from; t < to; t += 40) { const now = n.look(place(t), t); if (now && !was) on.push(t); was = now }
  return on
}
test('nearer is asked for only when it is far away and that is in the way; a few times, then no more', () => {
  assert.deepEqual(ask(new Nearer(), () => at(25), 0, 60_000), [], 'near')
  assert.deepEqual(ask(new Nearer(), (t) => (t % 1000 < 300 ? at(25) : null), 0, 60_000), [], 'near, behind hands')
  assert.deepEqual(ask(new Nearer(), () => at(11), 0, 60_000), [], 'far, and seen well')
  assert.deepEqual(ask(new Nearer(), () => null, 0, 60_000), [], 'nobody there')
  const far = ask(new Nearer(), (t) => (t % 1000 < 300 ? at(11) : null), 0, 240_000)
  assert.equal(far.length, 2)
  assert.ok(far[0] > 2000 && far[0] < 16_000, `first after ${far[0]}`)
  assert.ok(far[1] - far[0] > 60_000, String(far))
  assert.deepEqual(ask(new Nearer(), (t) => (t % 1000 < 600 ? at(9) : null), 0, 240_000), [], 'behind hands now and then: that is how a cube is turned')
  assert.ok(ask(new Nearer(), () => at(6), 0, 10_000)[0] < 4000, 'very far: soon, however well it is seen')
})
test('it stops asking when the cube has come nearer, and by itself after a while', () => {
  const n = new Nearer()
  ask(n, () => at(6), 0, 3500)
  assert.ok(n.asking)
  ask(n, () => at(20), 3500, 5000)
  assert.equal(n.asking, false)
  const m = new Nearer()
  ask(m, () => at(6), 0, 10_000)
  assert.equal(m.asking, false)
})

test('the frame to be filled stands still in the middle of what is shown, and a cube grows from the real one until it fills it', () => {
  const view = { x: 150, y: 110, scale: 2 }, from = { x: 120, y: 130, size: 7 }
  const box = (age: number) => { const all = [...nearerOn(from, view, 240, age).matchAll(/<rect x="([\d.]+)" y="([\d.]+)" width="([\d.]+)"/g)].map((m) => m.slice(1).map(Number)); return { n: all.length, x: Math.min(...all.map((r) => r[0])), to: Math.max(...all.map((r) => r[0] + r[2])) } }
  const frame = (age: number) => /<path d="([^"]*)"/.exec(nearerOn(from, view, 240, age))![1]
  assert.equal(frame(300), frame(1500))
  const xs = [...frame(300).matchAll(/[MLQ ]([\d.]+) ([\d.]+)/g)].map((m) => +m[1])
  assert.ok(Math.abs((Math.min(...xs) + Math.max(...xs)) / 2 - 150) < 1)
  assert.ok(Math.max(...xs) - Math.min(...xs) < 240 / 2, 'larger than what is shown')
  const [small, large, stands] = [box(0), box(1300), box(1800)]
  assert.equal(small.n, 9)
  assert.ok(small.to - small.x < 30 && Math.abs((small.to + small.x) / 2 - 120) < 2, 'it begins as the real one')
  assert.ok(large.to - large.x > 60 && Math.abs((large.to + large.x) / 2 - 150) < 2)
  assert.deepEqual(stands, large)
})

test('out of sight while the picture is nearer: the drawing of where the cube belongs is on the screen, as large as ever', () => {
  const at = (svg: string) => svg.match(/translate\((-?[\d.]+) (-?[\d.]+)\) scale\(([\d.]+)\)/)!.slice(1).map(Number)
  assert.deepEqual(at(holdHere(320, 240, 0, 1)), [160, 120, 1])
  assert.deepEqual(at(holdHere(320, 240, 0, 1, { x: 220, y: 80, scale: 2 })), [220, 80, 0.5])
})
