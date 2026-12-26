import { test } from 'node:test'
import assert from 'node:assert/strict'
import { FACES, type Face } from '../../../../config/cube/cubeColors.ts'
import { SOLVED, scrambleTurns, turnAll, type CubeState } from '../cubeModel.ts'
import { seededRng } from '../seededRng.ts'
import { assemble, assembleAnyLayout, isStandard, narrow, sideToAsk, sideWithUp, upFor, type SideColors } from './assemble.ts'
import { turnSide } from './facelets.ts'

const show = (cube: CubeState, rng: () => number): SideColors[] =>
  FACES.map((c, f) => ({ centre: c, colors: turnSide([...cube.slice(f * 9, f * 9 + 9)] as Face[], Math.floor(rng() * 4)) }))
    .sort(() => rng() - 0.5)

test('any order, any way up: a well-mixed cube comes back as exactly itself', () => {
  for (let seed = 1; seed <= 60; seed++) {
    const rng = seededRng(seed)
    const cube = turnAll(SOLVED, scrambleTurns(30, rng))
    assert.deepEqual(assemble(show(cube, rng)), [cube], `seed ${seed}`)
  }
})

test('a nearly solved cube gives SEVERAL, the right one among them, and one side more settles it', () => {
  let several = 0
  for (let seed = 1; seed <= 40; seed++) {
    const rng = seededRng(seed)
    const cube = turnAll(SOLVED, scrambleTurns(1 + (seed % 3), rng))
    let cubes = assemble(show(cube, rng))
    assert.ok(cubes.includes(cube))
    if (cubes.length > 1) several++
    for (let asked = 0; cubes.length > 1; asked++) {
      assert.ok(asked < 4, `seed ${seed}: still ${cubes.length} after ${asked} sides`)
      const side = sideToAsk(cubes)
      const left = narrow(cubes, side, sideWithUp(cube, side, upFor(side)))
      assert.ok(left.length < cubes.length, 'the side asked for told nothing')
      cubes = left
    }
    assert.deepEqual(cubes, [cube])
  }
  assert.ok(several > 20, `only ${several} were ambiguous: the test proves nothing`)
})

test('a mirrored side is no cube, and neither is a wrong count or a missing side', () => {
  const mirror = (s: readonly Face[]) => [2, 1, 0, 5, 4, 3, 8, 7, 6].map((i) => s[i])
  let rejected = 0
  for (let seed = 1; seed <= 20; seed++) {
    const rng = seededRng(seed)
    const cube = turnAll(SOLVED, scrambleTurns(30, rng))
    const sides = show(cube, rng)
    const k = seed % 6
    // A side that is its own mirror image has nothing to reject.
    if ([0, 1, 2, 3].some((q) => turnSide(mirror(sides[k].colors), q).join() === sides[k].colors.join())) continue
    rejected++
    assert.ok(!assemble(sides.map((s, i) => (i === k ? { ...s, colors: mirror(s.colors) } : s))).includes(cube))
    assert.deepEqual(assemble(sides.map((s) => ({ ...s, colors: mirror(s.colors) }))), [], 'all six mirrored')
    assert.deepEqual(assemble(sides.slice(1)), [])
  }
  assert.ok(rejected > 10)
})

test('a side seen white up is read the way the camera sees it', () => {
  assert.equal(sideWithUp(turnAll(SOLVED, ['U']), 'F', 'U').join(''), 'RRRFFFFFF')
  assert.equal(sideWithUp(turnAll(SOLVED, ['U']), 'F', 'D').join(''), 'FFFFFFRRR')
  assert.equal(sideWithUp(turnAll(SOLVED, ['F']), 'U', 'F').join(''), 'LLLUUUUUU')
})

test('another colour layout is found instead of blaming the scan', () => {
  // Blue opposite white, as on some older cubes.
  const swap: Record<Face, Face> = { U: 'U', R: 'R', F: 'D', D: 'B', L: 'L', B: 'F' }
  const rng = seededRng(5)
  const cube = turnAll(SOLVED, scrambleTurns(30, rng))
  const sides = show(cube, rng).map((s) => ({ centre: swap[s.centre], colors: s.colors.map((c) => swap[c]) }))
  assert.deepEqual(assemble(sides), [])
  const got = assembleAnyLayout(sides)
  assert.ok(got && !isStandard(got.layout))
  assert.equal(got.cubes.length, 1)
  assert.equal(got.layout.U, 'U')
  assert.equal(got.layout.D, 'B')
})
