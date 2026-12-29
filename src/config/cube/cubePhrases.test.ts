import { test } from 'node:test'
import assert from 'node:assert/strict'
import { CUBE_TITLE, LESSON_WORDS, NO_CAMERA_LINE, TRICK_LINES, TURN_WORDS, allCubeLines } from './cubePhrases.ts'

const LINES = allCubeLines()

test('the exact strings the child hears most', () => {
  assert.equal(CUBE_TITLE, 'Professorterning')
  assert.equal(TRICK_LINES.elevator, 'Elevatoren. Op, hen, ned, hjem.')
  assert.equal(NO_CAMERA_LINE, 'Du skal bruge en rigtig professorterning. Spørg en voksen, om vi må bruge kameraet.')
  assert.deepEqual(Object.keys(LESSON_WORDS), ['blomst', 'kors', 'hjoerner', 'midte', 'gulkors', 'gulkanter', 'plads', 'sidste'])
})

test('every cube line is enumerated and prebaked', async () => {
  const { collectNarrationClips } = await import('../../../shared-narration-clips.js')
  const { PREBAKED_TTS } = await import('../prebakedTts.ts')
  const clips = new Map((collectNarrationClips() as { text: string; key: string }[]).map((c) => [c.text, c.key]))
  for (const line of LINES) {
    const key = clips.get(line)
    assert.ok(key, `not enumerated: ${line}`)
    assert.ok(key in PREBAKED_TTS, `not prebaked (npm run tts:prebake): ${line}`)
  }
})

test('no line says left or right, grades, counts mistakes, or uses the trade mark', () => {
  for (const line of LINES) assert.doesNotMatch(line, /rubik|\b(venstre|højre|dygtig|flot|godt|rigtig svar|fejl|færdig|stjerne)\b/i, line)
  assert.ok(Object.values(TURN_WORDS).length === 6)
})
