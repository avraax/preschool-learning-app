import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { PRODUCTION_API_ORIGIN, STAGING_API_ORIGIN } from '../config/backendTarget.ts'
import { DIARY_MAX, GameDiary, Smooth, diaryKept, endedLine } from './gameDiary.ts'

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

test('how well the device keeps up: at once when it struggles, once a minute when all is well', () => {
  const run = (gap: (t: number) => number, till: number) => { const s = new Smooth(), out: string[] = []; for (let t = 1; t < till; t += gap(t)) { const l = s.frame(t); if (l) out.push(l) } return out }
  const well = run(() => 16.7, 130_000)
  assert.equal(well.length, 2, well.join('\n'))
  assert.match(well[0], /^fine: the screen 60 a second, stood still 0\.0 of 10 s/)
  // Two taps in ten seconds, each holding everything up for 800 ms.
  let n = 0
  const bad = run(() => (++n % 200 === 0 ? 800 : 16.7), 31_000)
  assert.ok(bad.length >= 2 && bad.every((l) => l.startsWith('STRUGGLES')), bad.join('\n'))
  assert.match(bad[0], /stood still 1\.6 of 10 s, longest 800 ms/)
  // Slow all the time, though never still.
  assert.match(run(() => 50, 11_000)[0], /^STRUGGLES: the screen 20 a second/)
})

test('out of sight is not standing still', () => {
  const s = new Smooth()
  s.frame(1); s.frame(17); s.pause()
  assert.equal(s.frame(60_000), null)
  for (let t = 60_016; t < 69_990; t += 16) assert.equal(s.frame(t), null)
  assert.match(s.frame(70_010)!, /^fine/)
})

test('a page that was ended by the system says so the next time; one that was closed does not', () => {
  assert.equal(endedLine(null, 5000), null)
  assert.equal(endedLine('what', 5000), null)
  assert.match(endedLine('2000', 5000)!, /started over: .*last seen 3 s ago/)
  const code = read('./gameDiary.ts')
  assert.match(code, /addEventListener\('pagehide', \(\) => mark\(false\)\)/)
  assert.match(code, /mark\(!document\.hidden\); smooth\.pause\(\)/)
  assert.match(code, /if \(gameDiary\.kept && typeof document !== 'undefined'\) \{ watchPage\(gameDiary\); watchLoad\(gameDiary\) \}/, 'a family is never measured')
})

test('every game writes in it: it is filled where all of them pass, and sent with the report', () => {
  assert.match(read('./sfxClient.ts'), /play\(cue: SfxCue[^]*?gameDiary\.note\('sound', /)
  assert.match(read('./ttsClient.ts'), /async synthesizeAndPlay\([^]*?gameDiary\.note\('says', prebakedFile \? /)
  assert.match(read('../hooks/useTaskRun.ts'), /reportTaskResult\(gameId, firstTry\)\s*gameDiary\.note\('task', /)
  assert.match(read('./bugReporter.ts'), /diary: safe\(\(\) => gameDiary\.read\(\), undefined\)/)
})
