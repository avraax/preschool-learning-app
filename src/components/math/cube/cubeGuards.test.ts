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

test('one applyTurn: the drag, the arrow, the remembered turn and the demo — and nothing else turns the cube', () => {
  const stage = read('CubeStage.tsx')
  assert.equal(count(stage, /applyTurn\(/g), 4)
  assert.equal(count(stage, /applyTurn\(turn, 'child', \{ from: g\.angle \}\)/g), 1, 'the drag')
  assert.equal(count(stage, /applyTurn\(turn, 'child'\)/g), 1, 'an arrow, chosen or hinted')
  assert.equal(count(stage, /applyTurn\(turn, 'demo'/g), 1, 'a demo')
  assert.equal(count(stage, /turnCube\(/g), 1, 'the cube changes in one place')
  assert.equal(count(stage, /queued\.current = turn/g), 1, 'at most ONE turn is remembered')
})

test('no animation loop: one frame on request, and a tick that stops when nothing moves', () => {
  const scene = read('engine/CubeScene.ts')
  assert.doesNotMatch(scene, /setAnimationLoop/)
  assert.equal(count(scene, /requestAnimationFrame\(/g), 2)
  assert.match(scene, /this\.ticking = this\.anims\.size > 0 \? requestAnimationFrame\(this\.tick\) : 0/)
  const rr = scene.match(/requestRender\(\): void \{([\s\S]*?)\n {2}\}/)
  assert.ok(rr)
  assert.match(rr[1], /if \(this\.pending \|\| this\.disposed \|\| this\.lost\) return/)
  for (const s of sources(HERE)) if (!/(CubeScene\.ts|CubeMirror\.tsx)$/.test(s.rel)) assert.doesNotMatch(s.code, /requestAnimationFrame|repeat: Infinity/, s.rel)
  // Over a living picture the arrow has to glide with the screen. One loop, and it writes only what is new.
  const view = read('CubeMirror.tsx')
  assert.equal(count(view, /requestAnimationFrame\(show\)/g), 2)
  assert.match(view, /if \(layer\.current && drawn !== painted\) layer\.current\.innerHTML = painted = drawn/)
})

test('the scene lets go of everything, and a feedback picture is not blank', () => {
  const scene = read('engine/CubeScene.ts')
  assert.match(scene, /dfgLUT\?\.value\?\.dispose\(\)/)
  assert.match(scene, /canvas\.width = 0/)
  const stage = read('CubeStage.tsx')
  assert.match(stage, /addEventListener\(BEFORE_CAPTURE_EVENT/)
  assert.match(stage, /document\.createElement\('canvas'\)/, 'a fresh canvas per mount')
})

test('Fri terning earns nothing', () => {
  assert.doesNotMatch(read('CubeFree.tsx'), /useTaskRun|completeTask|thenContinue|grantTaskXp/)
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
  assert.match(own, /ask\.current = gate\.withCamera/)
  assert.match(own, /void gate\.withCamera\(onCamera\)/)
  // "Tillad ikke" in the system's own box is for good: the one button leads to the switch, past the adult gate, and
  // the camera starts by itself when it is let in.
  assert.match(own, /shut = refused && isNativeShell\(\)[\s\S]*controls=\{shut\s*\? <CubeButton dataId="settings"[^\n]*void gate\.toSettings\(\)/)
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
  assert.match(view, /ref=\{lens\}[\s\S]*<video[\s\S]*ref=\{layer\}[\s\S]*<\/Box>\s*<\/Box>\s*<Typography/, 'the words must not grow with the picture')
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

test('Min egen terning is the camera and nothing else: it starts there, always mirrored, and nothing has to be tapped (owner, 2026-12-27)', () => {
  const live = read('CubeLive.tsx'), all = read('CubeOwn.tsx') + live + read('CubeMirror.tsx')
  assert.doesNotMatch(all, /mirrored|asMirror|'knap'|Næste|Tilbage|Tryk selv|Vis terningen igen|onSticker/)
  // What can be pressed while it is played: hear it again, and the voice on or off.
  assert.deepEqual([...live.matchAll(/<(CubeButton|HearAgain|VoiceSwitch|ButtonBase) /g)].map((m) => m[1]).sort(), ['HearAgain', 'VoiceSwitch'])
  assert.equal(count(live, /onClick=/g), 1)
  // Refused once, the system never asks again: the button alone was a dead end, and nothing said why.
  const own = read('CubeOwn.tsx')
  assert.match(own, /<Typography[^>]*>\{NO_CAMERA_LINE\}/)
  assert.match(own, /\{!first && <Typography data-cube-failed[^>]*>\{shut \? CAMERA_CONSENT\.refusedInApp : refused \? CAMERA_CONSENT\.refused : CAMERA_CONSENT\.failed\}/)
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
  assert.match(live, /t < ticked \? seenOn\([^\n]* : arrowOn\(\{ \.\.\.held, lens, turn, side, bring, age: t - from \}\)/)
  assert.match(live, /if \(!asks\.at\(now\)\) return missing\(asks\.away, now, shape\)/)
  // The first drawing shows how to begin; once a cube was seen, hands get their time in the scan too.
  assert.match(live, /missing\([^\n]*, now, shape, drawn\.grid \? HERE_MS : FIRST_MS\)/)
  // "Den anden vej" beside an arrow that is right was taken for "against the arrow" (owner's iPad, 2026-12-29).
  assert.doesNotMatch(live, /WRONG_WAY_LINE/)
  // What is said is also written: the voice may be off.
  assert.match(live, /<CubeMirror words=\{words\}/)
  // One picture that cannot be read never stops the next one from being looked at.
  assert.match(read('CubeMirror.tsx'), /try \{\s+see\(\)\s+broken = 0\s+\} catch \(err\) \{[\s\S]*?\}\s+if \(mine !== turn\) return\s+const took = [^\n]*\s+again\(/)
  // Nobody touches the screen for minutes: an iPad would lock.
  assert.match(live, /const mine = \(awake\.current = new StayAwake\(performance\.now\(\)\)\)\s+return \(\) => mine\.close\(\)/)
  assert.match(live, /awake\.current\?\.tick\(now, /)
  // With the voice off the words stand to be read, and none flashes by for one picture.
  assert.match(live, /if \(quiet\.current\) later\(done, READ_MS\)/)
  assert.match(live, /now - coming\.current\.since >= WRITE_MS\) setWords/)
  assert.match(live, /!\(asked\.what === 'gone' && asked\.quiet\) && !talking\.current && coach\.hears\(ask\.key/)
})

test('what once broke it stays mended (review 2026-12-26; cube-race-probe.js plays the same sequences)', () => {
  const stage = read('CubeStage.tsx'), free = read('CubeFree.tsx'), live = read('CubeLive.tsx'), own = read('CubeOwn.tsx')
  assert.match(stage, /if \(gesture\.current\?\.mode === 'row'\) gesture\.current = null/, 'a held row froze the buttons for good')
  assert.match(stage, /!cancelled && live\.current\.enabled && Math\.abs/, 'a row let go in the middle of "Løs den" spoiled it')
  assert.match(stage, /else if \(!turning\.current\) scene\.animateSwing/)
  assert.equal(count(free, /landed\(\(\) => \{/g), 2, 'Fortryd and Løs den wait for the turn still landing')
  assert.match(live, /if \(e\.type === 'home'\) \{ over\.current = true;/, 'the end could come twice')
  assert.match(live, /const onLook = [^\n]*\n\s+if \(over\.current \|\| covered\(\)\) return null/, 'it went on talking under the feedback form')
  assert.match(live, /if \(over\.current\) return\s+guide\.take\(cube, turns\)/, 'a way found after the screen was left')
  assert.match(own, /key=\{useProfiles\(\)\.activeProfileId\}/, "one child's cube was saved over another's")
  assert.match(read('CubeLearn.tsx'), /key=\{useProfiles\(\)\.activeProfileId\}/)
  assert.match(read('scan/cubeCamera.ts'), /t\.onmute = \(\) => \{ clearTimeout\(silent\); silent = setTimeout\(taken, MUTED_MS\) \}/, 'a call froze the picture')
})

test('the cube is held over the table, in the middle of the screen: its shadow lies on the plane of its own bottom, seen by the same camera', () => {
  const scene = read('engine/CubeScene.ts'), floor = read('engine/floorShadow.ts')
  assert.match(scene, /this\.scene\.add\(key, this\.floor\.group, this\.root\)/)
  assert.match(scene, /this\.floor\.place\(this\.view\)/)
  assert.match(scene, /this\.floor\.dispose\(\)/)
  assert.match(scene, /this\.opts\.toMiddle\(\)/)
  // It is held clear of the table: a turning corner reaches 1.5 × √2 − 1.5 below.
  assert.ok(+/const HELD = ([\d.]+)/.exec(floor)![1] > 1.5 * Math.SQRT2 - 1.5)
  assert.match(floor, /floor\.position\.y = -1\.5/)
  const n = (name: string) => +new RegExp(`const ${name} = ([\\d.]+)`).exec(floor)![1]
  assert.ok(n('SIZE') / Math.SQRT2 < n('LAMP_SEES'), 'the edge of the lamp drew a line across the table')
  // Cast by the pieces, so it turns as they do.
  assert.match(scene, /block\.castShadow = true/)
  assert.match(floor, /floor\.receiveShadow = true/)
  assert.match(read('CubeScreen.tsx'), /<CubeRoom near=\{!whole\} \/>/)
})

test('a cube tipped to show its underside keeps its shadow, on a table that stays where it is', async () => {
  const { FloorShadow } = await import('./engine/floorShadow.ts'), { HOME_VIEW, VIEWS } = await import('./cubeView.ts')
  const floor = new FloorShadow()
  floor.place(HOME_VIEW)
  const table = floor.group.rotation.x, held = floor.group.position.length()
  for (const view of VIEWS) {
    floor.place(view)
    assert.ok(floor.group.visible)
    assert.equal(floor.group.rotation.x, table)
    assert.ok(view.el > 0 ? floor.group.position.length() === held : floor.group.position.length() > held + 0.3)
  }
  floor.dispose()
})

test('the next turn is shown before its arrow (owner, 2026-12-26)', () => {
  const stage = read('CubeStage.tsx')
  // Nothing lies on a cube that is not drawn yet: WebKit showed the arrow up to a second before it.
  assert.equal(count(stage, /!scene\?\.drawn \|\| /g), 2)
  assert.match(read('engine/CubeScene.ts'), /if \(this\.frames === 1\) this\.opts\.onSettle\(\)/)
  // A finger or a real turn ends it, and it is never a turn itself.
  assert.match(stage, /endShowing\(\)\s+const p = at\(e\)/)
  assert.match(stage, /const shownTo = showing\.current \?/)
  assert.match(stage, /if \(live\.current\.reduce\) return/)
  assert.match(read('useCubeCoach.ts'), /preview: mode === 'do'[\s\S]*/)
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
