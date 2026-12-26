import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { ALL_HOLDS, SOLVED, isSolved, scrambleTurns, turnAll, type Turn } from './cubeModel.ts'
import { MAX_TURNS, awkwardTurns, chooseRoute, shortRoutes, shortSolve } from './shortSolve.ts'
import { seededRng } from './seededRng.ts'

const cubes = Array.from({ length: 25 }, (_, i) => turnAll(SOLVED, scrambleTurns(25, seededRng(i + 1))))

test('≤ 22 turns, and every route really solves the cube', () => {
  for (const cube of cubes) {
    const routes = shortRoutes(cube)
    for (const r of routes) {
      assert.ok(r.length <= MAX_TURNS)
      assert.ok(isSolved(turnAll(cube, r)))
    }
    const best = shortSolve(cube)
    assert.ok(best.turns.length <= MAX_TURNS && isSolved(turnAll(cube, best.turns)))
  }
})

test('the hold saves the hands: fewer front/back turns than just holding white up, green front', () => {
  let plain = 0, chosen = 0
  for (const cube of cubes) {
    const routes = shortRoutes(cube)
    plain += awkwardTurns(routes[0], { up: 'U', front: 'F' })
    const best = chooseRoute(routes)
    chosen += awkwardTurns(best.turns, best.hold)
    for (const hold of ALL_HOLDS) assert.ok(best.turns.length + 2 * awkwardTurns(best.turns, best.hold) <= best.turns.length + 2 * awkwardTurns(best.turns, hold))
  }
  assert.ok(chosen < plain * 0.75, `${chosen} against ${plain}`)
})

test('a cube one or two turns away gets a one or two turn route, and a solved one none', () => {
  for (const turns of [['R'], ["U'"], ['F2'], ['R', 'U'], ['L2', "B'"]] as Turn[][]) {
    assert.equal(shortSolve(turnAll(SOLVED, turns)).turns.length, turns.length, turns.join(' '))
  }
  assert.deepEqual(shortSolve(SOLVED).turns, [])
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
