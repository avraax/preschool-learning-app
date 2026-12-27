import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { CUBE_PARTS, CUBE_TITLE, CUBE_WELCOME, FREE_WELCOME, LEARN_WELCOME, TRICK_LINES, TURN_WORDS, allCubeLines, holdLine, twiceLine } from './cubePhrases.ts'

const LINES = allCubeLines()

test('the exact strings the child hears most', () => {
  assert.equal(CUBE_TITLE, 'Professorterning')
  assert.equal(TRICK_LINES.elevator, 'Elevatoren. Op, hen, ned, hjem.')
  assert.equal(twiceLine('R'), 'Drej den røde side to gange.')
  assert.equal(holdLine('U', 'F'), 'Hold den hvide side opad. Den grønne skal vende mod dig.')
  assert.equal(LINES.filter((l) => l.endsWith(' skal vende mod dig.')).length, 24, 'every way to hold the cube')
})

test('every cube line is enumerated and prebaked', async () => {
  const { collectNarrationClips, WELCOME_TITLES } = await import('../../../shared-narration-clips.js')
  const { PREBAKED_TTS } = await import('../prebakedTts.ts')
  const clips = new Map((collectNarrationClips() as { text: string; key: string }[]).map((c) => [c.text, c.key]))
  for (const line of LINES) {
    const key = clips.get(line)
    assert.ok(key, `not enumerated: ${line}`)
    assert.ok(key in PREBAKED_TTS, `not prebaked (npm run tts:prebake): ${line}`)
  }
  for (const line of [CUBE_WELCOME, LEARN_WELCOME, FREE_WELCOME]) assert.ok((WELCOME_TITLES as string[]).includes(line))
  const ctl = readFileSync(new URL('../../utils/SimplifiedAudioController.ts', import.meta.url), 'utf8')
  for (const [key, line] of [['cube', CUBE_WELCOME], ['cubelearn', LEARN_WELCOME], ['cubefree', FREE_WELCOME]]) {
    assert.ok(ctl.includes(`${key}: '${line}'`), `GAME_WELCOME_MESSAGES.${key} drifted`)
  }
})

test('no line says left or right, grades, counts mistakes, or uses the trade mark', () => {
  for (const line of LINES) assert.doesNotMatch(line, /rubik|\b(venstre|højre|dygtig|flot|godt|rigtig svar|fejl|færdig|stjerne)\b/i, line)
  assert.ok(Object.values(TURN_WORDS).length === 7)
  for (const p of Object.values(CUBE_PARTS)) assert.ok(LINES.includes(p.title))
})
