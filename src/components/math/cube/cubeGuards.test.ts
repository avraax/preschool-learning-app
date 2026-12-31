import { redoLine, wantLine } from '../../../config/cube/cubePhrases.ts'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

// Professorterning's structural guards (cube PRD §7.7–8). They read SOURCE, so comments go first: a rule
// quoted in a comment must neither satisfy nor trip its own guard.
const HERE = path.dirname(fileURLToPath(import.meta.url))
const SRC = path.resolve(HERE, '..', '..', '..')
const strip = (code: string) =>
  code.replace(/\{\/\*[\s\S]*?\*\/\}/g, '').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`])\/\/.*$/gm, '$1')
const walk = (dir: string): string[] => readdirSync(dir).flatMap((n) => {
  const p = path.join(dir, n)
  return statSync(p).isDirectory() ? walk(p) : /\.tsx?$/.test(n) && !/\.test\.ts$/.test(n) ? [p] : []
})
const sources = (dir: string) => walk(dir).map((p) => ({ rel: path.relative(SRC, p).replace(/\\/g, '/'), code: strip(readFileSync(p, 'utf8')) }))
const read = (rel: string) => strip(readFileSync(path.join(HERE, rel), 'utf8'))
const count = (code: string, re: RegExp) => [...code.matchAll(re)].length

test('no animation loop but the one over the living picture, and it writes only what is new', () => {
  for (const s of sources(HERE)) if (!/CubeMirror\.tsx$/.test(s.rel)) assert.doesNotMatch(s.code, /requestAnimationFrame|repeat: Infinity/, s.rel)
  // The arrow has to glide with the screen.
  const view = read('CubeMirror.tsx')
  assert.equal(count(view, /requestAnimationFrame\(show\)/g), 2)
  assert.match(view, /if \(layer\.current && drawn !== painted\) layer\.current\.innerHTML = painted = drawn/)
})

test('one game, no menu and no drawn cube (PRD 02 D1, D4): nothing here loads three, and what was removed stays away', () => {
  for (const s of sources(HERE)) assert.doesNotMatch(s.code, /from 'three|import\('three|WebGLRenderer/, s.rel)
  const gone = /^(ProfessorterningGame|CubeFree|CubeLearn|CubePath|CubeThumb|CubeStage|useCubePlayer|useCubeCoach|coachLines|cubeView|lessons)\.|^engine$/
  assert.deepEqual(readdirSync(HERE).filter((n) => gone.test(n)), [])
  const app = strip(readFileSync(path.join(SRC, 'App.tsx'), 'utf8'))
  assert.match(app, /path="\/math\/terning" element=\{<CubeOwn \/>\}/)
  for (const old of ['laer', 'fri', 'egen']) assert.match(app, new RegExp(`path="/math/terning/${old}" element=\\{<Navigate to="/math/terning" replace />\\}`), old)
})

test('the solver package is asked in one file, and off the page', () => {
  const all = sources(SRC)
  assert.deepEqual(all.filter((s) => /from 'min2phase\.js'|import\('min2phase\.js'\)/.test(s.code)).map((s) => s.rel), ['components/math/cube/shortSolve.ts'])
  // Only the worker may take it in statically: its tables freeze a screen.
  const takers = all.filter((s) => /^import (?!type)(?:(?!\nimport )[\s\S])*?from '[^']*\/shortSolve(\.ts)?'/m.test(s.code)).map((s) => s.rel)
  assert.deepEqual(takers, ['components/math/cube/shortSolve.worker.ts'])
})

test('what the scan reads stays in it: no network in cube/scan, and nothing that sends imports from it', () => {
  for (const s of sources(path.join(HERE, 'scan'))) {
    assert.doesNotMatch(s.code, /\bfetch\(|XMLHttpRequest|sendBeacon|WebSocket|EventSource|localStorage|toDataURL|toBlob|MediaRecorder/, s.rel)
    for (const [, from] of s.code.matchAll(/(?:from|import\()\s*'([^']+)'/g)) assert.match(from, /^\.\/\w+(\.ts)?$|^\.\.\/(cubeModel|seededRng)(\.ts)?$|^(\.\.\/)+config\/cube\//, `${s.rel} imports ${from}`)
  }
  for (const s of sources(SRC)) {
    if (/from '[^']*\/scan\/|import\('[^']*\/scan\//.test(s.code)) assert.match(s.rel, /^components\/math\/cube\//, `${s.rel} takes something from the scan`)
  }
})

test('the camera is opened in one place, behind the adult gate, never photographed, and always closed', () => {
  const all = sources(SRC)
  assert.deepEqual(all.filter((s) => /openCubeCamera/.test(s.code)).map((s) => s.rel).sort(), ['components/math/cube/CubeMirror.tsx', 'components/math/cube/scan/cubeCamera.ts'])
  const view = read('CubeMirror.tsx')
  assert.match(view, /<Box\s+\{\.\.\.captureExcludeProps\}\s+data-cube-camera[\s\S]*<video/, 'a feedback screenshot could show the child')
  assert.match(view, /transform: 'scaleX\(-1\)' \}/, 'the preview is mirrored, in CSS only (owner, 2026-12-27: always)')
  assert.match(view, /document\.hidden \? close\(\) : open\(\)/)
  assert.match(view, /removeEventListener\('visibilitychange', onVisible\)\s+close\(\)/)
  assert.match(view, /if \(mine !== turn\) \{ c\.stop\(\); return \}/, 'opened too late: closed at once')
  const camera = read('scan/cubeCamera.ts')
  assert.match(camera, /getTracks\(\)\.forEach\(\(t\) => \{ t\.onended = t\.onmute = t\.onunmute = null; t\.stop\(\) \}\)/)
  assert.match(camera, /if \(video\.srcObject === stream\) video\.srcObject = null/, 'a cancelled opening would black out the next one')
  assert.doesNotMatch(camera, /scale\(/, 'the picture that is read is never mirrored')
  // Only one screen shows it, and it is reached through the gate.
  assert.deepEqual(all.filter((s) => /<CubeMirror /.test(s.code)).map((s) => s.rel).sort(), ['components/math/cube/CubeLive.tsx'])
  assert.deepEqual(all.filter((s) => /<CubeLive /.test(s.code)).map((s) => s.rel), ['components/math/cube/CubeOwn.tsx'])
  assert.match(read('useCameraGate.ts'), /if \(cameraAllowed\(\)\) \{ then\(\); return \}[\s\S]*requirePin\('camera', \{ force: true \}\)[\s\S]*rememberCameraAllowed\(\)/)
  const own = read('CubeOwn.tsx')
  assert.match(own, /=> \(cameraAllowed\(\) \? 'live' : 'gate'\)\)/)
  assert.equal(count(own, /setAt\('live'\)/g), 2, 'a new way to the camera: does it pass the gate?')
  assert.match(own, /onCamera=\{\(\) => setAt\('live'\)\}/)
  assert.equal(count(own, /onCamera\b(?!=)/g) - count(own, /go\.current = onCamera|useRef\(onCamera\)|onCamera: \(\)|, onCamera \}/g), 1)
  assert.match(own, /ask\.current\(\(\) => go\.current\(\)\)/)
  // The tile leads here: the code comes with the button, never by itself to a child who is only looking.
  assert.match(own, /later\(\(\) => say\(NO_CAMERA_LINE\), 200\)/)
  assert.match(own, /if \(first\) return\s+let gone = false/)
  assert.match(own, /ask\.current = gate\.withCamera/)
  assert.match(own, /press\(\(\) => gate\.withCamera\(onCamera\)\)/)
  // "Tillad ikke" in the system's own box is for good: the one button leads to the switch, past the adult gate, and
  // the camera starts by itself when it is let in.
  assert.match(own, /shut = refused && isNativeShell\(\)[\s\S]*\{shut\s*\? <CubeButton dataId="settings"[^\n]*press\(gate\.toSettings\)/)
  assert.match(own, /const again = \(\) => \{ if \(!gone\) void ask\.current\(\(\) => go\.current\(\)\) \}[\s\S]*addEventListener\('visibilitychange', onVisible\)[\s\S]*addEventListener\('change', onChange\)/)
  // Held far away it is read through the loupe and shown larger, and only the picture and what lies on it move.
  assert.match(view, /part = loupe\.next\(s, performance\.now\(\)\), px = camera\?\.grab\(s, part\)[\s\S]*spots = inWhole\(findBlobs\(px\), part\)[\s\S]*loupe\.saw\(place, now\)/)
  assert.match(view, /if \(!live\.current\.standStill\(\)\) zoom\.look\(place, s, now\)/, 'asked to come nearer, the child has to see the cube grow')
  assert.match(read('CubeLive.tsx'), /standStill=\{\(\) => nearer\.asking\}/)
  // Painted with the screen and not with the camera, or it stutters; and it ends with the camera.
  assert.match(view, /const show = \(\) => \{\s+frame = requestAnimationFrame\(show\)[\s\S]*glide\.step\(zoom, now\)[\s\S]*paint\?\.\(now,/)
  assert.match(view, /const close = [\s\S]*?cancelAnimationFrame\(frame\)\s+paint = null/)
  // Every picture once: by the clock some were read twice and others never.
  assert.match(view, /v\.requestVideoFrameCallback\(next\)\s+timer = setTimeout\(next, PAUSE_MS\.late\)/)
  assert.match(view, /ref=\{lens\}[\s\S]*<video[\s\S]*ref=\{layer\}[\s\S]*<\/Box>\s*<\/Box>\s*\{words && <Typography/, 'the words must not grow with the picture')
  // A picture that stands still is not read for ever, and nothing is read under the feedback form.
  assert.match(view, /const state = still\.look\(px, part, performance\.now\(\)\)[\s\S]*if \(state === 'wake'\) camera\?\.wake\(\)\s+if \(state === 'open'\) \{ close\(\); open\(\); return \}[\s\S]*live\.current\.onLook\(/)
  assert.match(view, /if \(live\.current\.idle\(\)\) \{[^\n]*timer = setTimeout\(look, PAUSE_MS\.idle\); return \}/)
  assert.match(view, /if \(mine !== turn\) return\s+const took/, 'two loops would look at once')
  assert.match(read('CubeLive.tsx'), /idle=\{covered\}/)
  // Cut short: once more by itself, and only then is anybody asked. Closing the screen ends the waiting too.
  assert.match(view, /const wait = openAgainIn\(err, tried\+\+\)\s+if \(wait !== null\) \{ timer = setTimeout\(open, wait\); return \}\s+live\.current\.onProblem/)
  assert.match(view, /const close = \(\) => \{\s+turn\+\+\s+if \(timer\) clearTimeout\(timer\)/)
  assert.match(view, /onProblem\(\(err as Error\)\?\.name === 'NotAllowedError'\)/)
  assert.match(read('useCameraGate.ts'), /const toSettings[\s\S]*const ok = auth \? await auth\.requirePin\('camera', \{ force: true \}\) : true[\s\S]*if \(ok\) await reminders\.openSystemSettings\(\)/)
})

test('the game is the camera and nothing else: it starts there, always mirrored, and nothing has to be tapped (owner, 2026-12-27)', () => {
  const live = read('CubeLive.tsx'), all = read('CubeOwn.tsx') + live + read('CubeMirror.tsx') + read('useLesson.ts')
  assert.doesNotMatch(all, /mirrored|asMirror|'knap'|Næste|Tilbage|Tryk selv|Vis terningen igen|onSticker/)
  // What can be pressed while it is played: Lær or Løs, hear it again, and the voice on or off (PRD 02 D3). The two buttons of a
  // step that is done are on its card, and only when it is done.
  assert.deepEqual([...live.matchAll(/<(CubeButton|HearAgain|VoiceSwitch|ModeSwitch|ButtonBase|Button|IconButton|TactilePill)\b(?![,>\w])/g)].map((m) => m[1]).sort(), ['ButtonBase', 'HearAgain', 'ModeSwitch', 'VoiceSwitch'])
  assert.match(read('LessonCard.tsx'), /\{done && rest && <CubeButton dataId="go"[^\n]* strong \/>\}/)
  // Løs is in the switch above all the time (owner, 2026-12-30).
  assert.equal(read('LessonCard.tsx').match(/<CubeButton /g)!.length, 1)
  assert.doesNotMatch(read('useLesson.ts') + read('StepCard.tsx'), /onClick|onPointer|onTouch/)
  assert.equal(count(live, /onClick=/g), 1)
  // Refused once, the system never asks again: the button alone was a dead end, and nothing said why.
  const own = read('CubeOwn.tsx')
  assert.match(own, /words=\{NO_CAMERA_LINE\}/)
  assert.match(own, /note=\{!first && <Typography data-cube-failed[^>]*>\{shut \? CAMERA_CONSENT\.refusedInApp : refused \? CAMERA_CONSENT\.refused : CAMERA_CONSENT\.failed\}/)
  // A stranger is looked at again, by itself.
  assert.match(live, /if \(e\.type === 'lost'\) \{ looks\(\[AGAIN_LINE\]\); return \}/)
  assert.match(live, /else \{ guide\.lookAgain\(\); looks\(\[AGAIN_LINE\]\) \}/)
  // One arrow is one turn is one less to go: a half turn is never asked for as one (it was then made four times).
  assert.doesNotMatch(live, /twiceLine|turnQuarters/)
  // "Den gule side" is not to be found on a mixed cube: the arrow lies on what turns, and a side is named by its middle.
  assert.doesNotMatch(live, /followLine|turnLine|definite/)
  assert.equal(wantLine('D'), 'Vis mig siden, hvor midten er gul.')
  assert.equal(redoLine('D'), 'Vis mig siden, hvor midten er gul, én gang til.')
  assert.match(live, /next\.current\.more = e\.turns\[e\.turns\.length - 1\] === turn/)
  assert.match(live, /next\.current\.more \? \{ key: 'more', line: MORE_LINE \} : \{ key: 'turn', line: ARROW_LINE, shown: true \}/)
  // A turn that was seen gets its tick before the next arrow; no cube to be seen gets a drawing of where it belongs.
  assert.match(live, /t < ticked \? seenOn\([^\n]* : arrowOn\(\{ \.\.\.held, lens, turn, side, bring, about, age: t - from \}\)/)
  assert.match(live, /if \(!asks\(\)\.at\(now\)\) return missing\(asks\(\)\.away, now, shape\)/)
  // The first drawing shows how to begin; once a cube was seen, hands get their time in the scan too.
  assert.match(live, /missing\([^\n]*, now, shape, drawn\.grid \? HERE_MS : FIRST_MS\)/)
  // "Den anden vej" beside an arrow that is right was taken for "against the arrow" (owner's iPad, 2026-12-29).
  assert.doesNotMatch(live, /WRONG_WAY_LINE/)
  // What is said is also written: the voice may be off.
  assert.match(live, /<CubeMirror words=\{lesson\.card \|\| !words \? '' : mode === 'learn' \? <ColorWords text=\{words\} \/> : words\}/)
  // One picture that cannot be read never stops the next one from being looked at.
  assert.match(read('CubeMirror.tsx'), /try \{\s+see\(\)\s+broken = 0\s+\} catch \(err\) \{[\s\S]*?\}\s+if \(mine !== turn\) return\s+const took = [^\n]*\s+again\(/)
  // Nobody touches the screen for minutes: an iPad would lock.
  assert.match(live, /const mine = \(awake\.current = new StayAwake\(performance\.now\(\)\)\)\s+return \(\) => mine\.close\(\)/)
  assert.match(live, /awake\.current\?\.tick\(now, /)
  // With the voice off the words stand to be read, and none flashes by for one picture.
  assert.match(live, /if \(quiet\.current\) later\(done, readMs\(/)
  assert.match(live, /!talking\.current && now - coming\.current\.since >= WRITE_MS\) setWords/)
  assert.match(live, /!\(asked\.what === 'gone' && asked\.quiet\) && !talking\.current && coach\.hears\(ask\.key/)
})

test('Lær is the default, and the cube stays the one it is when the mode is changed (PRD 02 D2, D3)', () => {
  const own = read('CubeOwn.tsx'), live = read('CubeLive.tsx')
  assert.match(own, /useState<CubeMode>\('learn'\)/)
  assert.match(own, /<CubeLive [^\n]*mode=\{mode\} onMode=\{setMode\}/)
  assert.doesNotMatch(own + live, /DEV \?|DEV &&(?! <span hidden)/, 'half of the game would be missing for families')
  // Changing it never asks for the sides again.
  const choose = live.match(/const choose = [\s\S]*?\n {2}\}/)![0]
  assert.match(choose, /if \(to === 'learn'\) \{ if \(known\) teach\(guide\.cube\); return \}/)
  assert.match(choose, /if \(guide\.change\(null\)\) \{ setLeft\(null\); solve\(guide\.cube\)/)
  assert.doesNotMatch(choose, /looks\(|lookAgain/)
  // A piece is paid in Lær, a whole cube in Løs, never both for the last one.
  assert.match(own, /const pays = cubeSession\.mixed\(\) && !learnt/)
  assert.match(own, /pieces = useTaskRun\(\{ tasksInRound: CUBE_TASKS, gameId: 'math\.cube' \}\)/)
})

test('the help goes by what THIS child has done, and nothing else: no level, and the last step counts too (PRD 02 D7)', () => {
  const lesson = read('useLesson.ts'), live = read('CubeLive.tsx')
  assert.match(lesson, /new StepMemory\(cubeSession\)/)
  assert.match(lesson, /new Teacher\(deps\.asks, memory\.times, memory\.tooHard\)/)
  assert.match(lesson, /const finished = [\s\S]{0,240}memory\.done\(stage\)/)
  assert.match(live, /if \(learnt\) \{ lesson\.home\(\)/)
  assert.match(live, /e\.type === 'whole'\) \{ lesson\.anew\(\)/)
  for (const f of ['useLesson.ts', 'teacher.ts', 'helpLadder.ts', 'stepMemory.ts']) assert.doesNotMatch(read(f), /config\/difficulty|useDifficulty/, f)
})

test('what once broke it stays mended (review 2026-12-26)', () => {
  const live = read('CubeLive.tsx'), own = read('CubeOwn.tsx')
  assert.match(live, /if \(e\.type === 'home'\) \{\s+over\.current = true/, 'the end could come twice')
  assert.match(live, /const onLook = [^\n]*\n\s+if \(over\.current \|\| covered\(\)\) return null/, 'it went on talking under the feedback form')
  assert.match(live, /if \(over\.current\) return\s+if \(mine !== how\.current\.plan\) return\s+guide\.take\(cube, turns\)/, 'a way found after the screen was left')
  assert.match(own, /key=\{useProfiles\(\)\.activeProfileId\}/, "one child's cube was saved over another's")
  assert.match(read('scan/cubeCamera.ts'), /t\.onmute = \(\) => \{ clearTimeout\(silent\); silent = setTimeout\(taken, MUTED_MS\) \}/, 'a call froze the picture')
})

test('nothing the cube shows or says is called Rubik', () => {
  for (const s of [...sources(HERE), ...sources(path.join(SRC, 'config', 'cube'))]) assert.doesNotMatch(s.code, /rubik/i, s.rel)
})

test('every line that is said while it is played goes through the coach or answers something that happened', () => {
  // It once talked to an empty room for 17 minutes. `CubeCoach` counts; its own test has the numbers.
  const look = read('CubeLive.tsx').match(/const onLook = [\s\S]*?\n {2}\}/)![0]
  assert.equal(count(look, /\bsay\(/g), 2)
  assert.equal(count(look, /!talking\.current && coach\.hears\(/g), 2)
})
