import { test } from 'node:test'
import assert from 'node:assert/strict'
import { SOLVED, turnAll, type Turn } from '../cubeModel.ts'
import { seededRng } from '../seededRng.ts'
import { lensOf, turnBetween, type Pose } from './cubePose.ts'
import { CubeTracker } from './cubeTracker.ts'
import { fakeCube, poseAt, type Room } from './fakeCube.ts'
import { apart, labOf } from './facelets.ts'
import { BRIGHT_CUBE, BRIGHT_PALETTE, BRIGHT_SPOTS } from './realTry.ts'

const W = 320, H = 240, lens = lensOf(W, H)
const CUBE = turnAll(SOLVED, ['R', 'U', "F'", 'L2', 'D', 'B', "R'", 'U2', 'F', "L'", 'D2', 'B'] as Turn[])
const OTHER = turnAll(SOLVED, ['B', 'L2', 'U', 'R', 'F2', "D'", 'R', 'B2', 'U'] as Turn[])
/** A thumb on each side of it. */
const held = (p: Pose): Room['fingers'] => {
  const u = lens.f / p.t[2], x = lens.cx + p.t[0] * u, y = lens.cy + p.t[1] * u
  return [{ x: x - u * 1.9, y: y + u * 0.4, rx: u, ry: u * 0.45 }, { x: x + u * 1.9, y, rx: u, ry: u * 0.45 }]
}

test('a cube held any way, anywhere, is found in one picture, also between two thumbs', () => {
  const random = seededRng(5)
  let right = 0, wrong = 0
  for (let i = 0; i < 60; i++) {
    const z = 8 + random() * 8
    const p = poseAt(random() * 100 - 50, random() * 360, random() * 60 - 30, [(random() - 0.5) * z * 0.35, (random() - 0.5) * z * 0.2, z])
    const seen = new CubeTracker(CUBE).feed(fakeCube(CUBE, p, lens, W, H, { random, fingers: i % 2 ? held(p) : [] }), 0)
    if (seen && turnBetween(seen.pose, p) < 12) right++
    else if (seen) wrong++
  }
  assert.ok(right >= 56, `${right} of 60 right`)
  assert.ok(wrong <= 3, `${wrong} wrong`)
})

test('it comes back after it was gone, and neither another cube nor an empty room is taken for it', () => {
  const random = seededRng(9), t = new CubeTracker(CUBE)
  const here = poseAt(20, 30, 5, [0, 0, 10]), there = poseAt(-25, 200, -15, [1.5, -0.8, 13])
  assert.ok(t.feed(fakeCube(CUBE, here, lens, W, H, { random }), 0))
  assert.equal(t.feed(fakeCube(CUBE, here, lens, W, H, { random, empty: true }), 100), null)
  const back = t.feed(fakeCube(CUBE, there, lens, W, H, { random }), 200)
  assert.ok(back && turnBetween(back.pose, there) < 6)
  for (let i = 0; i < 12; i++) assert.equal(new CubeTracker(CUBE).feed(fakeCube(OTHER, poseAt(random() * 80 - 40, random() * 360, 10, [0, 0, 10]), lens, W, H, { random }), 0), null)
})

test('the owner\'s cube close to the lamp, orange seen as yellow and yellow as white: it is still this cube', () => {
  for (const [i, spots] of BRIGHT_SPOTS.entries()) {
    const seen = new CubeTracker(BRIGHT_CUBE, BRIGHT_PALETTE).follow(spots, W, H, 0)
    assert.ok(seen && seen.fit > 0.66, `picture ${i}: ${seen?.fit.toFixed(2)}`)
    assert.equal(new CubeTracker(OTHER, BRIGHT_PALETTE).follow(spots, W, H, 0), null, `picture ${i}`)
  }
})

test('the colours are learnt on a leash: a long while in a bad light does not make the cube a stranger', () => {
  const t = new CubeTracker(BRIGHT_CUBE, BRIGHT_PALETTE), seen = t.follow(BRIGHT_SPOTS[5], W, H, 0)!
  // Every colour with a good part of blue in it, as his were after ten seconds.
  const stickers = seen.stickers.map((s) => ({ ...s, light: [s.light[0] * 0.8, s.light[1] * 0.8, Math.min(0.9, s.light[2] * 0.8 + 0.3)] as const }))
  for (let i = 0; i < 200; i++) t.learn({ ...seen, fit: 1, stickers }, BRIGHT_CUBE)
  const moved = (Object.keys(BRIGHT_PALETTE) as (keyof typeof BRIGHT_PALETTE)[]).map((f) => apart(labOf(t.palette[f]), labOf(BRIGHT_PALETTE[f])))
  assert.ok(Math.max(...moved) > 2, 'nothing was learnt')
  // The way there is a little bent in these measures.
  assert.ok(Math.max(...moved) < 14, `moved ${moved.map(Math.round)}`)
  assert.ok(t.follow(BRIGHT_SPOTS[5], W, H, 5000), 'a stranger')
})
