import { test } from 'node:test'
import assert from 'node:assert/strict'
import { CUBE_COLORS, FACES } from '../../../config/cube/cubeColors.ts'
import { allCubeLines, cornerLine, crossLine, edgeLine, frontLine, overLine, pairLine } from '../../../config/cube/cubePhrases.ts'
import { colorParts } from './colorParts.ts'

const colorsOf = (line: string) => colorParts(line).flatMap((p) => p.color ?? []).join('')

test('a line keeps every letter, and every colour it names gets its sticker', () => {
  for (const line of allCubeLines()) {
    assert.equal(colorParts(line).map((p) => p.word).join(''), line)
    // A form of a colour that is not known here would be written without its sticker.
    for (const p of colorParts(line)) if (!p.color) assert.doesNotMatch(p.word, /hvid|rød|grøn|blå|orange|\bgul/i, line)
  }
  assert.equal(colorsOf(frontLine('R', 'D')), 'RD')
  assert.equal(colorsOf(pairLine('F', 'L')), 'FL')
  assert.equal(colorsOf(crossLine('B')), 'UBBB')
  assert.equal(colorsOf(overLine('F')), 'FFU')
  assert.equal(colorsOf(cornerLine('R', 'B')), 'URBRB')
  assert.equal(colorsOf(edgeLine('L', 'F')), 'LFLL')
  for (const f of FACES) assert.deepEqual(colorParts(CUBE_COLORS[f].definite), [{ word: CUBE_COLORS[f].definite, color: f }])
})
