import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { SOLVED, isSolved, scrambleTurns, turnAll, type Turn } from './cubeModel.ts'
import { MAX_TURNS, awkwardTurns, chooseRoute, shortRoutes, shortSolve } from './shortSolve.ts'
import { seededRng } from './seededRng.ts'

const cubes = Array.from({ length: 10 }, (_, i) => turnAll(SOLVED, scrambleTurns(25, seededRng(i + 1))))
/** Every look at the clock takes 60 ms: 25 searches, about what an old iPad gets done in its time. Never the real clock here. */
const counted = (step = 60) => { let t = 0; return () => (t += step) }
const arrows = (r: readonly Turn[]) => r.reduce((n, t) => n + (t[1] === '2' ? 2 : 1), 0)

test('≤ 22 turns, and every route really solves the cube', () => {
  for (const cube of cubes) {
    const routes = shortRoutes(cube, counted(150))
    for (const r of routes) {
      assert.ok(r.length <= MAX_TURNS)
      assert.ok(isSolved(turnAll(cube, r)))
    }
    const best = chooseRoute(routes)
    assert.ok(best.length <= MAX_TURNS && isSolved(turnAll(cube, best)))
  }
})

test('the whole cube has to come round less often than with the first route that is found', () => {
  let plain = 0, chosen = 0
  for (const cube of cubes) {
    const routes = shortRoutes(cube, counted(150))
    plain += awkwardTurns(routes[0])
    const best = chooseRoute(routes)
    chosen += awkwardTurns(best)
    for (const r of routes) assert.ok(arrows(best) + awkwardTurns(best) <= arrows(r) + awkwardTurns(r))
  }
  assert.ok(chosen <= plain * 0.85, `${chosen} against ${plain}`)
})

test('a cube that is only mixed a little gets a short way home, also on a slow iPad', () => {
  let sum = 0
  for (let i = 0; i < 12; i++) sum += arrows(chooseRoute(shortRoutes(turnAll(SOLVED, scrambleTurns(9, seededRng(900 + i))), counted())))
  assert.ok(sum / 12 < 14, `${(sum / 12).toFixed(1)} arrows for nine turns`)
})

test('the first route is found however little time there is', () => {
  for (const cube of cubes.slice(0, 5)) assert.equal(shortRoutes(cube, counted(9999)).length, 1)
})

test('of two routes the one with fewer arrows: a half turn is two of them', () => {
  const halves: Turn[] = ['R2', 'U2', 'F2', 'R2'], quarters: Turn[] = ['R', 'U', 'F', 'R', 'U']
  assert.deepEqual(chooseRoute([halves, quarters]), quarters)
})

test('a cube one or two turns away gets a one or two turn route, and a solved one none', () => {
  for (const turns of [['R'], ["U'"], ['F2'], ['R', 'U'], ['L2', "B'"]] as Turn[][]) {
    assert.equal(shortSolve(turnAll(SOLVED, turns)).length, turns.length, turns.join(' '))
  }
  assert.deepEqual(shortSolve(SOLVED), [])
  assert.equal(awkwardTurns(['F', 'U2', 'B', 'R', 'L', 'D']), 2)
  assert.throws(() => shortSolve(SOLVED.replace('U', 'R')))
})

test('the solver is pinned, used under MIT, and its notice ships', () => {
  const root = new URL('../../../../', import.meta.url)
  const pkg = JSON.parse(readFileSync(new URL('package.json', root), 'utf8')) as { dependencies: Record<string, string> }
  assert.equal(pkg.dependencies['min2phase.js'], '0.0.4')
  const notice = new URL('public/licenses.txt', root)
  assert.ok(existsSync(notice))
  const text = readFileSync(notice, 'utf8')
  assert.match(text, /min2phase\.js[\s\S]*Copyright \(c\) 2023 Chen Shuang[\s\S]*Permission is hereby granted[\s\S]*WITHOUT WARRANTY OF ANY KIND/)
})
