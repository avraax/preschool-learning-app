import { test } from 'node:test'
import assert from 'node:assert/strict'
import { SOLVED, scrambleTurns, turnAll } from './cubeModel.ts'
import { isMixed } from './ownCube.ts'
import { seededRng } from './seededRng.ts'

test('three turns from done is not mixed, four is; a whole cube never is', () => {
  assert.equal(isMixed(SOLVED), false)
  assert.equal(isMixed(turnAll(SOLVED, ['R', 'U2', "F'"])), false)
  assert.equal(isMixed(turnAll(SOLVED, ['R', 'U2', "F'", 'L'])), true)
  assert.equal(isMixed(turnAll(SOLVED, scrambleTurns(25, seededRng(5)))), true)
})
