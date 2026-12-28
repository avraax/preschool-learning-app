import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { PRODUCTION_API_ORIGIN, STAGING_API_ORIGIN } from '../config/backendTarget.ts'
import { DIARY_MAX, GameDiary, diaryKept } from './gameDiary.ts'

const read = (rel: string) => readFileSync(new URL(rel, import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '')

test('a diary is kept on staging and while developing, never for a family', () => {
  assert.equal(diaryKept(STAGING_API_ORIGIN, false), true)
  assert.equal(diaryKept('http://localhost:5173', true), true)
  // The fallback host answers from production too, though it has a badge.
  for (const o of [PRODUCTION_API_ORIGIN, 'https://preschool-learning-app.vercel.app', 'capacitor://localhost', '']) assert.equal(diaryKept(o, false), false, o)
})

test('where none is kept nothing is written, and the report has no such field', () => {
  const none = new GameDiary(false)
  none.note('task', 'x')
  assert.equal(none.read(), undefined)
  assert.equal('diary' in JSON.parse(JSON.stringify({ diary: none.read() })), false)
})

test('the last lines are kept, in order, and none is long', () => {
  let t = 0
  const d = new GameDiary(true, () => ++t)
  for (let i = 0; i < DIARY_MAX + 5; i++) d.note('says', `${i} ${'x'.repeat(400)}`)
  const lines = d.read()!
  assert.equal(lines.length, DIARY_MAX)
  assert.match(lines[0].text, /^5 /)
  assert.match(lines[DIARY_MAX - 1].text, new RegExp(`^${DIARY_MAX + 4} `))
  assert.ok(lines.every((l, i) => l.text.length <= 200 && (!i || l.t > lines[i - 1].t)))
  // With the console and a screenshot it still has to fit in one report.
  assert.ok(JSON.stringify(lines).length < 200_000)
})

test('every game writes in it: it is filled where all of them pass, and sent with the report', () => {
  assert.match(read('./sfxClient.ts'), /play\(cue: SfxCue[^]*?gameDiary\.note\('sound', /)
  assert.match(read('./ttsClient.ts'), /async synthesizeAndPlay\([^]*?gameDiary\.note\('says', prebakedFile \? /)
  assert.match(read('../hooks/useTaskRun.ts'), /reportTaskResult\(gameId, firstTry\)\s*gameDiary\.note\('task', /)
  assert.match(read('./bugReporter.ts'), /diary: safe\(\(\) => gameDiary\.read\(\), undefined\)/)
})
