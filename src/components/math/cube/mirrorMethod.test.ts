import { test } from 'node:test'
import assert from 'node:assert/strict'
import { FACES, type Face } from '../../../config/cube/cubeColors.ts'
import { ALL_TURNS, SOLVED, isValidCube, scrambleTurns, turnAll, turnCube, turnFace, turnsInHold } from './cubeModel.ts'
import { facingOf } from './cubeArrow.ts'
import { planOf } from './learnGuide.ts'
import { TRICKS, solveMethod } from './methodSolver.ts'
import { MIRRORED, mirrorCube, mirrorFace, mirrorStep, mirrorTurn } from './mirrorMethod.ts'
import { poseOf } from './cubeHold.ts'
import { sidesThatTell } from './scan/cubeBelief.ts'
import { seededRng } from './seededRng.ts'

const CUBES = Array.from({ length: 150 }, (_, seed) => turnAll(SOLVED, scrambleTurns(25, seededRng(seed + 900))))

test('a mirrored cube is a cube, and mirrored twice it is the same one; a turn made in the mirror is the turn made there', () => {
  assert.equal(mirrorCube(SOLVED), SOLVED)
  MIRRORED.forEach((i, k) => assert.equal(MIRRORED[i], k))
  for (const cube of CUBES.slice(0, 20)) {
    assert.ok(isValidCube(mirrorCube(cube)))
    assert.equal(mirrorCube(mirrorCube(cube)), cube)
    for (const t of ALL_TURNS) assert.equal(mirrorCube(turnCube(cube, t)), turnCube(mirrorCube(cube), mirrorTurn(t)))
  }
})

/**
 * What a child sees on the mirrored screen: the camera's picture with left and right changed. Where the real cube is held so, a
 * side's direction in that picture, x to the right and y up.
 */
const onScreen = (up: Face, front: Face, side: Face): [number, number] => {
  const p = poseOf({ up, front }, 0), n = FACES.indexOf(side), at = [[0, 1, 0], [1, 0, 0], [0, 0, 1], [0, -1, 0], [-1, 0, 0], [0, 0, -1]][n]
  return [-(p.r[0] * at[0] + p.r[1] * at[1] + p.r[2] * at[2]), -(p.r[3] * at[0] + p.r[4] * at[1] + p.r[5] * at[2])]
}

test('the trick seen on the screen is the right-hand one, and the real cube comes out whole', () => {
  let tricks = 0
  for (const cube of CUBES) {
    const steps = solveMethod(mirrorCube(cube)), real = steps.map(mirrorStep)
    assert.equal(turnAll(cube, real.flatMap((s) => s.turns)), SOLVED)
    steps.forEach((seen, i) => {
      if (!seen.trick) return
      tricks++
      // As the hands feel it on the cube in the picture: exactly the trick, never its mirror image.
      const once = turnsInHold(TRICKS[seen.trick], seen.hold)
      assert.deepEqual(seen.turns.slice(0, once.length), once)
      // And the first side of the elevator is on the RIGHT of the screen when the real cube is held as asked.
      const { hold, turns } = real[i]
      if (seen.trick === 'elevator') assert.ok(onScreen(hold.up, hold.front, turnFace(turns[0]))[0] > 0.9, `cube held ${hold.up}${hold.front}`)
      assert.ok(onScreen(hold.up, hold.front, hold.up)[1] > 0.9)
      assert.equal(hold.front, mirrorFace(seen.hold.front))
    })
  }
  assert.ok(tricks > 1500, String(tricks))
})

test('held as asked, every turn of the method has a side in sight to lie on', () => {
  let turns = 0, dull = 0
  for (const cube of CUBES) {
    let now = cube
    for (const t of planOf(cube)) {
      const fronts = t.want.front ? [t.want.front] : FACES.filter((f) => f !== t.want.up && f !== mirrorFace(t.want.up) && f !== (t.want.up === 'D' ? 'U' : 'D'))
      for (const front of fronts) {
        const pose = poseOf({ up: t.want.up, front }), seen = FACES.filter((f) => facingOf(pose, f) >= 0.42)
        assert.deepEqual([...seen].sort(), [t.want.up, front].sort(), 'the top and the front are both seen well')
        // A turn of the front lies on the top, any other on the front or the top.
        assert.ok(seen.some((f) => f !== turnFace(t.turn)), `${t.turn} held ${t.want.up}${front}`)
      }
      turns++
      const pose = poseOf({ up: t.want.up, front: t.want.front ?? 'F' })
      if (!sidesThatTell(now, t.turn).some((f) => facingOf(pose, f) >= 0.42)) dull++
      now = turnCube(now, t.turn)
    }
    assert.equal(now, SOLVED)
  }
  // A few change no colour that is in sight: then a side is asked for, as in Løs.
  assert.ok(dull / turns < 0.06, `${dull} of ${turns}`)
})
