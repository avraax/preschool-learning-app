import { test } from 'node:test'
import assert from 'node:assert/strict'
import { SOLVED, heldFaces, isSolved, scrambleTurns, turnAll, turnFace } from './cubeModel.ts'
import { STAGES, TRICKS, crossReady, currentStage, petalCount, solveMethod, stageDone, type MethodStep, type Stage } from './methodSolver.ts'
import { seededRng } from './seededRng.ts'

const CUBES = Array.from({ length: 1000 }, (_, seed) => turnAll(SOLVED, scrambleTurns(30, seededRng(seed))))
// Lazy, so a method that breaks fails the test that measures it rather than the whole file.
let solved: MethodStep[][] | null = null
const solutions = () => (solved ??= CUBES.map(solveMethod))

test('1,000 scrambled cubes are solved, stage by stage, and no stage wrecks an earlier one', () => {
  CUBES.forEach((cube, i) => {
    let state = cube
    for (const stage of STAGES) {
      for (const step of solutions()[i].filter((s) => s.stage === stage)) state = turnAll(state, step.turns)
      // Petals and edges already home, four in all: the cross can be made, so no new flower is.
      assert.ok(stageDone(state, stage) || (stage === 1 && crossReady(state)), `cube ${i}: stage ${stage} left something undone`)
    }
    assert.ok(isSolved(state), `cube ${i}`)
  })
})

test('stages come in order, and each step is what its trick says', () => {
  for (const steps of solutions()) {
    steps.forEach((s, i) => assert.ok(i === 0 || steps[i - 1].stage <= s.stage))
    for (const s of steps) if (s.trick) assert.equal(s.turns.length, TRICKS[s.trick].length * s.reps)
  }
})

test('the numbers the lessons promise: elevator ≤ 5 on corners, 2 or 4 at the end, the door 1–3 times', () => {
  for (const steps of solutions()) {
    for (const s of steps) {
      if (s.stage === 3 && s.trick) assert.ok(s.reps >= 1 && s.reps <= 5)
      if (s.stage === 8 && s.trick) assert.ok(s.reps === 2 || s.reps === 4)
    }
    assert.ok(steps.filter((s) => s.stage === 5).length <= 3)
  }
})

test('white is down from stage 2 to 7; stage 8 has ONE hold, white up, and only the bottom turns between corners', () => {
  for (const steps of solutions()) {
    for (const s of steps) assert.equal(s.hold.up, s.stage === 8 ? 'U' : 'D')
    const last = steps.filter((s) => s.stage === 8)
    assert.ok(last.every((s) => s.hold.front === last[0].hold.front))
    assert.ok(last.filter((s) => !s.trick).every((s) => s.turns.length === 1 && turnFace(s.turns[0]) === heldFaces(s.hold).D))
  }
})

test('the length is the one the PRD measured (median ~157 turns)', () => {
  const lengths = solutions().map((s) => s.reduce((n, x) => n + x.turns.length, 0)).sort((a, b) => a - b)
  assert.ok(lengths[500] >= 130 && lengths[500] <= 165, `median ${lengths[500]}`)
  assert.ok(lengths[999] <= 240, `longest ${lengths[999]}`)
})

test('the daisy hint is right from anywhere, and petals count in any order and place', () => {
  const daisies = CUBES.map((cube, i) => turnAll(cube, solutions()[i].filter((s) => s.stage === 1).flatMap((s) => s.turns)))
  daisies.forEach((s) => assert.ok(crossReady(s)))
  // A petal anywhere on top still counts after the top is turned round.
  assert.equal(petalCount(turnAll(daisies.find((s) => petalCount(s) === 4)!, ['D'])), 4)
  // One edge at a time costs a few turns more than all four at once (six or seven), and can be followed.
  const long = CUBES.map((_, i) => solutions()[i].filter((s) => s.stage === 1).length)
  assert.ok(long.reduce((a, b) => a + b, 0) / long.length < 9 && Math.max(...long) <= 16, `${long.reduce((a, b) => a + b, 0) / long.length}, ${Math.max(...long)}`)
})

test('it starts from wherever the cube stands, and refuses an impossible one', () => {
  assert.deepEqual(solveMethod(SOLVED), [])
  assert.equal(currentStage(SOLVED), null)
  const i = solutions().findIndex((steps) => steps.some((s) => s.stage === 5))
  let state = CUBES[i]
  for (const step of solutions()[i]) {
    if (step.stage === 5) break
    state = turnAll(state, step.turns)
  }
  assert.equal(currentStage(state), 5 satisfies Stage)
  assert.ok(solveMethod(state).every((s) => s.stage >= 5))
  assert.throws(() => solveMethod(SOLVED.replace('U', 'R')))
})

test('a cross half made goes on: no edge that is home is taken up again', () => {
  let tried = 0
  CUBES.slice(0, 200).forEach((cube, i) => {
    let state = cube
    for (const step of solutions()[i].filter((s) => s.stage <= 2)) {
      state = turnAll(state, step.turns)
      if (!crossReady(state) || petalCount(state) === 4) continue
      tried++
      assert.ok(solveMethod(state).every((s) => s.stage >= 2), `cube ${i}`)
    }
  })
  assert.ok(tried > 300, String(tried))
})
