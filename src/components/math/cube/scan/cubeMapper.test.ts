import { test } from 'node:test'
import assert from 'node:assert/strict'
import { SOLVED, turnAll, type Turn } from '../cubeModel.ts'
import { seededRng } from '../seededRng.ts'
import { CubeMapper, MAPPED_MARGIN } from './cubeMapper.ts'
import { lensOf } from './cubePose.ts'
import { fakeCube, poseAt } from './fakeCube.ts'

const W = 320, H = 240, lens = lensOf(W, H)
/** Round once, then tipped so the top and the bottom are seen; a thumb on each side, and out of the picture for a while. */
function turnedRound(turns: readonly Turn[], seed: number, lamp: readonly [number, number, number]) {
  const random = seededRng(seed), cube = turnAll(SOLVED, turns), mapper = new CubeMapper()
  let back = 0
  for (let i = 0; i < 118; i++) {
    const x = i < 45 ? 18 * Math.sin(i / 6) : i < 70 ? 18 + (i - 45) * 2 : 60 - (i - 70) * 4.5
    const p = poseAt(Math.max(-60, x), i * 7.5, 10, [1.4 * Math.sin(i / 8), 0, 10]), u = lens.f / 10, cx = lens.cx + p.t[0] * u
    const fingers = [{ x: cx - u * 2, y: lens.cy + u * 0.4, rx: u, ry: u * 0.45 }, { x: cx + u * 2, y: lens.cy, rx: u, ry: u * 0.45 }]
    const seen = mapper.feed(fakeCube(cube, p, lens, W, H, { random, lamp, fingers, empty: i > 30 && i < 38 }), i * 90)
    if (i >= 38 && i < 45 && seen) back++
  }
  return { cube, mapper, back }
}

test('a cube turned round once is known, whatever it came in, and is found again when it comes back', () => {
  for (const [turns, seed, lamp] of [
    [['R', 'U', "F'", 'L2', 'D', 'B', "R'", 'U2', 'F', "L'"], 3, [1, 0.95, 0.85]],
    [['F', 'R2', "U'"], 4, [1, 0.8, 0.55]],
  ] as [Turn[], number, [number, number, number]][]) {
    const { cube, mapper, back } = turnedRound(turns, seed, lamp)
    assert.ok(back > 0, 'it came back')
    assert.equal(mapper.count, 54)
    const read = mapper.read()
    assert.equal(read?.cube, cube)
    assert.ok(read.margin >= MAPPED_MARGIN, `margin ${read.margin}`)
  }
})

test('an empty room teaches it nothing', () => {
  const random = seededRng(8), mapper = new CubeMapper()
  for (let i = 0; i < 20; i++) mapper.feed(fakeCube(SOLVED, poseAt(0, 0, 0, [0, 0, 10]), lens, W, H, { random, empty: true }), i * 90)
  assert.equal(mapper.count, 0)
})
