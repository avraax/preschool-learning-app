import { test } from 'node:test'
import assert from 'node:assert/strict'
import { CUBE_TITLE, LESSON_WORDS, NO_CAMERA_LINE, TRICK_LINES, TURN_WORDS, allCubeLines, solveLines } from './cubePhrases.ts'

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

test('no line ends with "ned.": it is heard as "nederst", and the very thing to do is lost (2026-12-27, and again 2026-12-31)', () => {
  // The rhymes end with "ned igen", and one word alone is no line to mishear.
  for (const line of LINES) if (line !== TURN_WORDS.ned) assert.doesNotMatch(line, /[^a-zæøå]ned\.$/i, line)
})

test('no line that Løs can say gives a turn\'s direction as "op" or "ned": the cube is held any way there', async () => {
  const said = solveLines()
  for (const line of said) assert.doesNotMatch(line.replace('Hold terningen op foran kameraet', ''), /(^|[^a-zæøå])(op|ned|opad|nedad|hen|hjem)([^a-zæøå]|$)/i, line)
  // And these are all it can say: the screen takes its lines from here by name, and those of Lær come from `useLesson`.
  const { readFileSync } = await import('node:fs')
  const phrases = (await import('./cubePhrases.ts')) as unknown as Record<string, unknown>
  const live = readFileSync(new URL('../../components/math/cube/CubeLive.tsx', import.meta.url), 'utf8')
  const names = [...live.matchAll(/\b([A-Z][A-Z_]*_LINE)\b/g)].map((m) => m[1]).filter((n) => n !== 'LEARN_LINE')
  assert.ok(names.length > 12)
  for (const n of names) assert.ok(said.includes(phrases[n] as string), n)
  assert.doesNotMatch(live, /TRICK_LINES|TRICK_NAMES|TURN_WORDS|QUESTIONS|HOLD_LINES/)
})
