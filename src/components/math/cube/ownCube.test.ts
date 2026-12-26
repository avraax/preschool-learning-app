import { test } from 'node:test'
import assert from 'node:assert/strict'
import { FACES, type Face } from '../../../config/cube/cubeColors.ts'
import { allCubeLines, holdLine } from '../../../config/cube/cubePhrases.ts'
import { SOLVED, isSolved, scrambleTurns, turnAll } from './cubeModel.ts'
import { cueFor, sideLine } from './coachLines.ts'
import {
  BLANK, SIDE_ORDER, countOf, cubeAt, inColors, isMixed, learnRun, nextOpenSide, paintSticker, readPainted, resumeRun, saveOf, sideFull, solveRun,
} from './ownCube.ts'
import { STANDARD, isStandard, type Layout } from './scan/assemble.ts'
import { turnSide } from './scan/facelets.ts'
import { seededRng } from './seededRng.ts'
import { shortSolve } from './shortSolve.ts'

const mixed = (seed: number) => turnAll(SOLVED, scrambleTurns(25, seededRng(seed)))
const swap = (p: string, a: number, b: number) => paintSticker(paintSticker(p, a, p[b] as Face), b, p[a] as Face)

test('filled in sticker by sticker, side by side, it becomes the cube', () => {
  const cube = mixed(1)
  let p = BLANK, side: Face | null = 'U'
  const met: Face[] = []
  while (side) {
    met.push(side)
    const at = FACES.indexOf(side) * 9
    for (let i = at; i < at + 9; i++) p = paintSticker(p, i, cube[i] as Face)
    assert.ok(sideFull(p, side))
    side = nextOpenSide(p, side)
  }
  assert.deepEqual(met, SIDE_ORDER)
  assert.deepEqual(readPainted(p), { ok: true, cube, layout: STANDARD })
  assert.equal(paintSticker(p, 4, 'R'), p, 'a centre is never painted over')
})

test('what is wrong is told apart: a hole, not nine, an impossible piece, one taken apart, one already done', () => {
  const cube = mixed(2)
  const why = (p: string) => { const r = readPainted(p); return r.ok ? 'ok' : r.why }
  const hole = readPainted(cube.slice(0, 10) + '?' + cube.slice(11))
  assert.ok(!hole.ok && hole.why === 'missing' && hole.marks.has(10))
  const other = [...cube].findIndex((c, i) => i % 9 !== 4 && c !== cube[0])
  assert.equal(why(paintSticker(cube, 0, cube[other] as Face)), 'nine')
  assert.equal(why(SOLVED), 'solved')
  // Two stickers of different pieces swapped: nine of each, but pieces no cube has.
  const odd = readPainted(swap(SOLVED, 0, 9))
  assert.ok(!odd.ok && odd.why === 'odd' && odd.marks.has(0) && odd.marks.has(9) && odd.marks.size < 30, 'it points at the pieces')
  // One edge flipped: every piece is real.
  assert.equal(why(swap(SOLVED, 7, 19)), 'apart')
  assert.equal(countOf(SOLVED, 'U'), 9)
})

test('colours in other places are found, shown and named', () => {
  // The child is asked for "the side with green in the middle", so sides arrive by their COLOUR, any way up.
  const layouts: Layout[] = [{ U: 'U', R: 'R', F: 'D', D: 'B', L: 'L', B: 'F' }, { U: 'U', R: 'L', F: 'F', D: 'D', L: 'R', B: 'B' }]
  const cells = (p: string, k: number) => [...p.slice(k * 9, k * 9 + 9)] as Face[]
  const turned = (c: Face[]) => [0, 1, 2, 3].map((q) => turnSide(c, q).join(''))
  for (const layout of layouts) for (let seed = 3; seed < 9; seed++) {
    const held = inColors(mixed(seed), layout)
    const p = FACES.map((color, k) => turnSide(cells(held, FACES.findIndex((f) => layout[f] === color)), (seed + k) % 4).join('')).join('')
    const read = readPainted(p)
    assert.ok(read.ok && !isStandard(read.layout), `${seed}: ${read.ok || read.why}`)
    const back = inColors(read.cube, read.layout)
    for (let k = 0; k < 6; k++) assert.ok(turned(cells(p, FACES.indexOf(read.layout[FACES[k]]))).includes(cells(back, k).join('')))
  }
})

test('a side filled in the wrong way up is turned, not blamed', () => {
  const cube = mixed(4)
  const p = cube.slice(0, 9) + turnSide([...cube.slice(9, 18)] as Face[], 1).join('') + cube.slice(18)
  assert.deepEqual(readPainted(p), { ok: true, cube, layout: STANDARD })
})

test('three turns from done is not mixed, four is; a whole cube never is', () => {
  assert.equal(isMixed(SOLVED), false)
  assert.equal(isMixed(turnAll(SOLVED, ['R', 'U2', "F'"])), false)
  assert.equal(isMixed(turnAll(SOLVED, ['R', 'U2', "F'", 'L'])), true)
  assert.equal(isMixed(mixed(5)), true)
})

test('both ways home end with a whole cube, and every line they need is baked', () => {
  const lines = new Set(allCubeLines())
  for (let seed = 1; seed <= 12; seed++) {
    const cube = mixed(seed)
    const solve = solveRun(cube, shortSolve(cube), STANDARD, true)
    assert.ok(isSolved(cubeAt(solve, solve.plan.length)))
    for (const p of solve.plan) for (const line of [holdLine(p.hold.up, p.hold.front), sideLine(p.turn, p, true)]) assert.ok(lines.has(line), line)
    let run = learnRun(cube, true), stages = 0
    while (run) {
      assert.ok(++stages <= 8)
      run.plan.forEach((p, i) => {
        const line = cueFor(p, run!.plan[i - 1], true) ?? p.word
        assert.ok(line && lines.has(line), `turn ${i} of stage ${run!.stage} is silent or not baked: ${line}`)
      })
      const end = cubeAt(run, run.plan.length)
      run = learnRun(end, true)
      if (!run) assert.ok(isSolved(end))
    }
  }
})

test('kept and taken up again at the same turn; anything broken starts from nothing', () => {
  const cube = mixed(7)
  const layout: Layout = { U: 'U', R: 'R', F: 'D', D: 'B', L: 'L', B: 'F' }
  for (const run of [solveRun(cube, shortSolve(cube), layout, true), learnRun(cube, false)!]) {
    const save = JSON.parse(JSON.stringify(saveOf(run, 3))) as ReturnType<typeof saveOf>
    const back = resumeRun(save)
    assert.ok(back)
    assert.equal(back.at, 3)
    assert.deepEqual(back.run, run)
    assert.equal(resumeRun({ ...save, at: 999 }), null)
    assert.equal(resumeRun({ ...save, start: save.start.slice(1) }), null)
    assert.equal(resumeRun({ ...save, layout: 'UUUUUU' }), null)
  }
  const solve = saveOf(solveRun(cube, shortSolve(cube), STANDARD, true), 0)
  assert.equal(resumeRun({ ...solve, turns: 'R U' }), null, 'a route that does not go home')
  assert.equal(resumeRun({ ...solve, hold: 'xy' }), null)
  assert.equal(resumeRun({ ...solve, hold: 'UD' }), null, 'nobody can hold it like that')
  assert.equal(resumeRun(null), null)
})
