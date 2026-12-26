import { test } from 'node:test'
import assert from 'node:assert/strict'
import { CUBE_COLORS, FACES, OPPOSITE, type Face } from '../../../config/cube/cubeColors.ts'
import {
  ALL_HOLDS, ALL_TURNS, CORNER_SLOTS, EDGE_SLOTS, FACELETS, SOLVED, cubeProblem, faceletAt, heldFaces, invertTurn, isSolved,
  scrambleTurns, simplifyTurns, slotFacelet, turnAll, turnCube, turnFace, turnsInHold, undoPath, type CubeState, type Turn,
} from './cubeModel.ts'
import { TRICKS } from './methodSolver.ts'
import { seededRng } from './seededRng.ts'

const mixed = (seed: number, n = 25) => turnAll(SOLVED, scrambleTurns(n, seededRng(seed)))
const swapAt = (state: CubeState, a: number, b: number) => {
  const s = [...state]; [s[a], s[b]] = [s[b], s[a]]; return s.join('')
}

test('the sticker map is a bijection with nine stickers a side', () => {
  assert.equal(FACELETS.length, 54)
  FACELETS.forEach((f) => assert.equal(faceletAt(f.pos, f.normal), f.index))
})

test('a turn goes the way the world calls clockwise (literal, from the standard notation)', () => {
  assert.equal(turnCube(SOLVED, 'R'), 'UUFUUFUUFRRRRRRRRRFFDFFDFFDDDBDDBDDBLLLLLLLLLUBBUBBUBB')
  assert.equal(turnCube(SOLVED, 'U'), 'UUUUUUUUUBBBRRRRRRRRRFFFFFFDDDDDDDDDFFFLLLLLLLLLBBBBBB')
})

test('every turn four times is identity, and undone by its inverse', () => {
  const start = mixed(1)
  for (const t of ALL_TURNS) {
    assert.notEqual(turnCube(start, t), start)
    assert.equal(turnAll(start, [t, t, t, t]), start, t)
    assert.equal(turnAll(start, [t, invertTurn(t)]), start, t)
  }
})

test('Elevatoren six times is identity, and no fewer', () => {
  const start = mixed(2)
  let s = start
  for (let rep = 1; rep <= 6; rep++) {
    s = turnAll(s, TRICKS.elevator)
    assert.equal(s === start, rep === 6, `after ${rep}`)
  }
})

test('the way back undoes any history, never longer than it', () => {
  for (let seed = 0; seed < 100; seed++) {
    const rng = seededRng(seed)
    const history = Array.from({ length: 1 + (seed % 12) }, () => ALL_TURNS[Math.floor(rng() * ALL_TURNS.length)])
    const back = undoPath(history)
    assert.ok(back.length <= history.length)
    assert.ok(isSolved(turnAll(SOLVED, [...history, ...back])))
  }
  assert.deepEqual(simplifyTurns(['R', 'L', "R'"]), ['L'])
  assert.deepEqual(simplifyTurns(['U', 'U']), ['U2'])
  assert.deepEqual(undoPath(['F']), ["F'"])
})

test('a scramble never wastes a turn', () => {
  for (let seed = 0; seed < 200; seed++) {
    const turns = scrambleTurns(20, seededRng(seed))
    assert.equal(simplifyTurns(turns).length, 20)
  }
  assert.ok(scrambleTurns(50, seededRng(3), ['U', 'R', 'F']).every((t) => 'URF'.includes(turnFace(t))))
})

test('every scrambled cube is valid', () => {
  assert.equal(cubeProblem(SOLVED), null)
  for (let seed = 0; seed < 300; seed++) assert.equal(cubeProblem(mixed(seed)), null)
})

test('impossible cubes are rejected, each for its own reason', () => {
  const s = mixed(7)
  const twistCorner = (state: CubeState) => {
    const at = CORNER_SLOTS[0].map((f) => slotFacelet(CORNER_SLOTS[0], f))
    const out = [...state]
    at.forEach((i, k) => { out[i] = state[at[(k + 1) % 3]] })
    return out.join('')
  }
  const flipEdge = (state: CubeState) =>
    swapAt(state, slotFacelet(EDGE_SLOTS[0], EDGE_SLOTS[0][0]), slotFacelet(EDGE_SLOTS[0], EDGE_SLOTS[0][1]))
  const swapEdges = (state: CubeState) => {
    const [a, b] = [EDGE_SLOTS[0], EDGE_SLOTS[1]]
    return swapAt(swapAt(state, slotFacelet(a, a[0]), slotFacelet(b, b[0])), slotFacelet(a, a[1]), slotFacelet(b, b[1]))
  }
  const mirrorCorner = (state: CubeState) =>
    swapAt(state, slotFacelet(CORNER_SLOTS[0], CORNER_SLOTS[0][0]), slotFacelet(CORNER_SLOTS[0], CORNER_SLOTS[0][1]))
  assert.equal(cubeProblem(twistCorner(s)), 'twist')
  assert.equal(cubeProblem(flipEdge(s)), 'flip')
  assert.equal(cubeProblem(swapEdges(s)), 'parity')
  assert.equal(cubeProblem(mirrorCorner(s)), 'pieces')
  assert.equal(cubeProblem(swapAt(s, 4, 13)), 'centres')
  assert.equal(cubeProblem(s.slice(1)), 'shape')
  assert.equal(cubeProblem((s[0] === 'U' ? 'R' : 'U') + s.slice(1)), 'count')
})

test('a hold names real sides: the standard one is the identity, and red is never where orange is', () => {
  assert.equal(ALL_HOLDS.length, 24)
  assert.deepEqual(heldFaces({ up: 'U', front: 'F' }), { U: 'U', R: 'R', F: 'F', D: 'D', L: 'L', B: 'B' })
  assert.deepEqual(heldFaces({ up: 'D', front: 'F' }), { U: 'D', R: 'L', F: 'F', D: 'U', L: 'R', B: 'B' })
  assert.throws(() => heldFaces({ up: 'U', front: 'D' }))
  for (const hold of ALL_HOLDS) {
    // A trick keeps its ORDER in every hold — a mirrored hold would break this.
    const el = turnsInHold(TRICKS.elevator, hold)
    let s = SOLVED
    for (let i = 0; i < 6; i++) s = turnAll(s, el)
    assert.equal(s, SOLVED)
    assert.equal(new Set(Object.values(heldFaces(hold))).size, 6)
  }
})

test('the colour layout is the standard one', () => {
  const pair = (f: Face) => [CUBE_COLORS[f].name, CUBE_COLORS[OPPOSITE[f]].name].join('-')
  assert.deepEqual((['U', 'F', 'R'] as Face[]).map(pair), ['hvid-gul', 'grøn-blå', 'rød-orange'])
  assert.equal(new Set(FACES.map((f) => CUBE_COLORS[f].hex)).size, 6)
})

test('turn strings stay typed', () => {
  const t: Turn = "R'"
  assert.equal(invertTurn(t), 'R')
})
