import { test } from 'node:test'
import assert from 'node:assert/strict'
import { seededRng } from './seededRng.ts'
import { turnBetween, type Pose } from './scan/cubePose.ts'
import { poseAt } from './scan/fakeCube.ts'
import { SteadyPose } from './steadyPose.ts'

const LOOK = 35, off = (a: Pose, b: Pose) => Math.hypot(a.t[0] - b.t[0], a.t[1] - b.t[1])
/** The hand as it is, what is read of it, and what is painted: sixty times a second. */
function follow(hand: (t: number) => [number, number], shake: number, ms: number, wrong: (t: number) => boolean = () => false) {
  const r = seededRng(7), s = new SteadyPose(), one = () => (r() + r() + r() - 1.5) * 1.33 * shake
  let last: Pose | null = null, next = 0
  const steps: number[] = [], late: number[] = [], raw: number[] = []
  let was: Pose | null = null
  for (let t = 0; t < ms; t += 16) {
    const [deg, x] = hand(t), real = poseAt(18, deg, 3, [x, 0, 18])
    if (t >= next) { next += LOOK; const read = poseAt(18 + one(), deg + one() + (wrong(t) ? 38 : 0), 3 + one(), [x + one() * 0.03, one() * 0.03, 18]); if (was) raw.push(turnBetween(was, read)); was = read; s.saw(read, t) }
    const p = s.at(t)!
    if (t > 1000) { steps.push(last ? turnBetween(last, p) : 0); late.push(turnBetween(p, real) + 20 * off(p, real)) }
    last = p
  }
  const at = (v: number[], q: number) => [...v].sort((a, b) => a - b)[Math.floor(q * (v.length - 1))]
  return { steps: at(steps, 0.95), most: at(steps, 1), late: at(late, 0.95), raw: at(raw, 0.95) }
}

test('a still hand gives a still arrow, however the reading shakes', () => {
  const f = follow(() => [30, 0], 2.5, 8000)
  assert.ok(f.raw > 4, `it did not shake: ${f.raw}`)
  assert.ok(f.steps < 0.4, `${f.steps.toFixed(2)} degrees from one painting to the next`)
})

test('a hand that moves is followed: never far behind, and never in a jump', () => {
  const f = follow((t) => [30 + 45 * Math.sin(t / 700), 1.5 * Math.sin(t / 900)], 2, 8000)
  assert.ok(f.late < 14, `${f.late.toFixed(1)} behind`)
  assert.ok(f.most < 4, `a jump of ${f.most.toFixed(1)} degrees`)
})

test('a reading that throws the cube over is not believed for a blink; when it goes on saying so it glides there', () => {
  const blink = follow(() => [30, 0], 1, 6000, (t) => t % 1000 < 100)
  assert.ok(blink.late < 4 && blink.most < 1, JSON.stringify(blink))
  const s = new SteadyPose(), a = poseAt(20, 30, 0, [0, 0, 10]), b = poseAt(20, 75, 0, [0, 0, 10])
  for (let t = 0; t < 700; t += 35) { s.saw(a, t); s.at(t) }
  let worst = 0, last = s.at(700)!
  for (let t = 700, n = 0; t < 1500; t += 16, n++) { if (n % 2 === 0) s.saw(b, t); const p = s.at(t)!; worst = Math.max(worst, turnBetween(last, p)); last = p }
  assert.ok(turnBetween(last, b) < 2)
  assert.ok(worst < 20, `${worst}`)
})

test('out of sight it stays where it was seen, for the hands that turn it; back soon it glides there, and after a long time it is new', () => {
  const s = new SteadyPose(), a = poseAt(20, 30, 0, [0, 0, 10]), b = poseAt(20, 60, 0, [3, 0, 10])
  s.saw(a, 0)
  s.saw(null, 300)
  assert.ok(s.at(300))
  s.saw(null, 1300)
  assert.ok(turnBetween(s.at(1300)!, a) < 0.1)
  s.saw(b, 1320)
  const soon = s.at(1336)!
  assert.ok(soon.t[0] > 0 && soon.t[0] < 2.6, `in a jump: ${soon.t[0]}`)
  assert.ok(Math.abs(s.at(1800)!.t[0] - 3) < 0.05)
  s.saw(null, 3400)
  assert.equal(s.at(3400), null)
  s.saw(a, 3500)
  assert.equal(s.at(3500), a)
})
