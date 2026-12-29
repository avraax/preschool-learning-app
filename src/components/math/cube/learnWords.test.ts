import { test } from 'node:test'
import assert from 'node:assert/strict'
import { LEARN_HELP } from '../../../config/cube/cubeHelp.ts'
import { allCubeLines } from '../../../config/cube/cubePhrases.ts'
import { SOLVED, scrambleTurns, turnAll, turnCube, type CubeState } from './cubeModel.ts'
import { planOf, type Task } from './learnGuide.ts'
import { canTeach, holdLine, questionOf, stepOf, trickLine, wordsOf } from './learnWords.ts'
import type { Stage } from './methodSolver.ts'
import { STANDARD } from './scan/assemble.ts'
import { seededRng } from './seededRng.ts'

const LINES = new Set(allCubeLines())
const cubes = Array.from({ length: 60 }, (_, i) => turnAll(SOLVED, scrambleTurns(25, seededRng(i + 700))))

test('every line a whole lesson can say is one that is baked', () => {
  const said = new Set<string>()
  for (const cube of cubes) {
    let now: CubeState = cube
    for (const t of planOf(cube)) {
      said.add(questionOf(t.task, now)).add(holdLine(t.want, t.want.up, STANDARD))
      if (t.want.front) said.add(holdLine(t.want, t.want.front, STANDARD))
      for (const row of LEARN_HELP) { const line = trickLine(t, row); if (line) said.add(line) }
      if (t.word) said.add(t.word)
      now = turnCube(now, t.turn)
    }
  }
  for (const s of [1, 2, 3, 4, 5, 6, 7, 8] as Stage[]) { const w = wordsOf(s); for (const line of [w.goal, w.done, w.warn]) if (line) said.add(line) }
  for (const line of said) assert.ok(LINES.has(line), line)
  assert.ok(said.size > 45, String(said.size))
  assert.deepEqual([stepOf(1), stepOf(8)], ['blomst', 'sidste'])
})

test('what is asked is true: nobody is asked to find a corner in its place when there is none, nor to line up what is lined up', () => {
  let none = 0, some = 0
  for (const cube of cubes) {
    let now: CubeState = cube, last: Task | null = null
    for (const t of planOf(cube)) {
      if (t.task !== last && t.task.kind === 'placed') {
        // By eye: a corner of the top is in its place when its three colours are those of the three middles it touches.
        const right = [[27, 24, 44], [29, 26, 15], [35, 17, 51], [33, 53, 42]].filter((c) => c.map((i) => now[i]).sort().join() === c.map((i) => now[Math.floor(i / 9) * 9 + 4]).sort().join())
        const line = questionOf(t.task, now)
        if (right.length) { some++; assert.match(line, /^Find et hjørne/) } else { none++; assert.match(line, /^Ingen af hjørnerne/) }
      }
      last = t.task
      now = turnCube(now, t.turn)
    }
  }
  assert.ok(none > 5 && some > 5, `${none}, ${some}`)
})

test('a middle is called by the colour it HAS, and a cube with yellow somewhere else is not taught', () => {
  const swapped = { ...STANDARD, R: 'L', L: 'R' } as const
  assert.equal(holdLine({ up: 'D', front: 'R' }, 'R', swapped), 'Den orange midte skal være forrest.')
  assert.equal(holdLine({ up: 'D', front: 'R' }, 'D', swapped), 'Den gule midte skal være øverst. Vip terningen lidt frem mod skærmen.')
  assert.ok(canTeach(STANDARD) && canTeach(swapped))
  assert.ok(!canTeach({ ...STANDARD, D: 'B', B: 'D' }))
})
