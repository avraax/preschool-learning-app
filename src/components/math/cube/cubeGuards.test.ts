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
  for (const s of sources(HERE)) if (!s.rel.endsWith('CubeScene.ts')) assert.doesNotMatch(s.code, /requestAnimationFrame|repeat: Infinity/, s.rel)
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
  assert.match(view, /transform: mirrored \? 'scaleX\(-1\)' : 'none'/, 'the preview is mirrored in CSS only')
  assert.match(view, /document\.hidden \? close\(\) : open\(\)/)
  assert.match(view, /removeEventListener\('visibilitychange', onVisible\)\s+close\(\)/)
  assert.match(view, /if \(mine !== turn\) \{ c\.stop\(\); return \}/, 'opened too late: closed at once')
  const camera = read('scan/cubeCamera.ts')
  assert.match(camera, /getTracks\(\)\.forEach\(\(t\) => \{ t\.onended = t\.onmute = t\.onunmute = null; t\.stop\(\) \}\)/)
  assert.match(camera, /if \(video\.srcObject === stream\) video\.srcObject = null/, 'a cancelled opening would black out the next one')
  assert.doesNotMatch(camera, /scale\(/, 'the picture that is read is never mirrored')
  // Only two screens show it, and each is reached through the gate.
  assert.deepEqual(all.filter((s) => /<CubeMirror /.test(s.code)).map((s) => s.rel).sort(), ['components/math/cube/CubeOwnRun.tsx', 'components/math/cube/CubeScan.tsx'])
  assert.match(read('useCameraGate.ts'), /if \(cameraAllowed\(\)\) \{ then\(\); return \}[\s\S]*requirePin\('camera', \{ force: true \}\)[\s\S]*rememberCameraAllowed\(\)/)
  assert.match(read('CubeOwnRun.tsx'), /cameraPossible\(\) && cameraAllowed\(\) \? cubeSession\.mode\(\) : 'knap'/)
  assert.match(read('CubeOwnRun.tsx'), /if \(to === 'kamera'\) void gate\.withCamera\(go\)/)
  const own = read('CubeOwn.tsx')
  assert.match(own, /gate\.withCamera\(onShow\)/)
  assert.equal(count(own, /at: 'scan'/g), 5, 'a new way to the camera: does it pass the gate?')
  // "Vis terningen igen": the colours of the lamp are only known after a scan, and that one passed the gate.
  assert.match(own, /onAgain=\{\(\) => go\(screen\.known\.palette \? \{ at: 'scan'/)
  // A scan is shown again, never mended by hand (owner, 2026-12-26).
  assert.doesNotMatch(own + read('CubeScan.tsx') + read('CubeFill.tsx'), /unsure|bestGuess/i)
})

test('what once broke it stays mended (review 2026-12-26; cube-race-probe.js plays the same sequences)', () => {
  const stage = read('CubeStage.tsx'), free = read('CubeFree.tsx'), run = read('CubeOwnRun.tsx'), fill = read('CubeFill.tsx'), own = read('CubeOwn.tsx')
  assert.match(stage, /if \(gesture\.current\?\.mode === 'row'\) gesture\.current = null/, 'a held row froze the buttons for good')
  assert.match(stage, /!cancelled && live\.current\.enabled && Math\.abs/, 'a row let go in the middle of "Løs den" spoiled it')
  assert.match(stage, /else if \(!turning\.current\) scene\.animateSwing/)
  assert.equal(count(free, /landed\(\(\) => \{/g), 2, 'Fortryd and Løs den wait for the turn still landing')
  assert.match(run, /if \(isSolved\(real\(\)\)\) onNew\(\); else onBack\(real\(\)\)/, 'a whole cube was offered a solve, and that crashed')
  assert.match(run, /onCheck\(real\(\)\)/, 'a wrong turn the camera saw was forgotten')
  assert.match(run, /lost\.current\.times < REMINDERS && now - lost\.current\.at > LOST_AGAIN_MS/, 'the line restarted several times a second, and later went on for a minute')
  assert.match(run, /if \(moving\.current\) return\s+moving\.current = true/, 'a turn seen twice before the next drawing began twice, and the end was stuck')
  assert.match(run, /if \(rest \|\| busy \|\| moving\.current\) return ''/)
  assert.match(fill, /const goTo = \(s: Face\) => \{\s+stop\(\)/, 'the hold of another side was still said')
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

test('a swipe goes to the side it brings round, and no child is shown a minus (owner, 2026-12-26)', () => {
  assert.match(read('CubeFill.tsx'), /onSwipe=\{goTo\}/)
  assert.match(read('CubeStage.tsx'), /front !== live\.current\.hold\.front\) \{ live\.current\.onSwipe\(front\); return \}/)
  assert.match(read('CubeFill.tsx'), /Math\.max\(0, EVERY - countOf\(painted, c\)\)/)
})

test('back goes one step inside "Min egen terning", and the next turn is shown before its arrow (owner, 2026-12-26)', () => {
  const own = read('CubeOwn.tsx'), stage = read('CubeStage.tsx')
  assert.equal(count(own, /onBack=\{back( \?\? blank)?\}/g), 3, 'the scan, tapping in and the found cube')
  assert.match(own, /screen\.back \?\? \(cameraPossible\(\) \? \{ at: 'start' \} : undefined\)/)
  assert.equal(count(own, /back: way/g), 2, 'a run that was left to show the cube is still there')
  for (const f of ['CubeFill.tsx', 'CubeScan.tsx']) assert.match(read(f), /onBack=\{onBack\}/, f)
  // Nothing lies on a cube that is not drawn yet: WebKit showed the arrow up to a second before it.
  assert.equal(count(stage, /!scene\?\.drawn \|\| /g), 3)
  assert.match(read('engine/CubeScene.ts'), /if \(this\.frames === 1\) this\.opts\.onSettle\(\)/)
  // A finger or a real turn ends it, and it is never a turn itself.
  assert.match(stage, /endShowing\(\)\s+const p = at\(e\)/)
  assert.match(stage, /const shownTo = showing\.current \?/)
  assert.match(stage, /if \(live\.current\.reduce\) return/)
  assert.match(read('CubeOwnRun.tsx'), /stage\.current\?\.showHow\(\)/)
  assert.match(read('useCubeCoach.ts'), /preview: mode === 'do'[\s\S]*/)
})

test('nothing the cube shows or says is called Rubik', () => {
  for (const s of [...sources(HERE), ...sources(path.join(SRC, 'config', 'cube'))]) assert.doesNotMatch(s.code, /rubik/i, s.rel)
})

test('the scan asks a few times and is then quiet: it once talked to an empty room for 17 minutes', () => {
  const scan = readFileSync(new URL('./CubeScan.tsx', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '')
  assert.match(scan, /now - q\.from > q\.wait && q\.times < REMINDERS\)/)
  assert.match(scan, /times: q\.times \+ 1 \}/)
})
