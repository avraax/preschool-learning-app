import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { parseView, serialiseView, type BlockView } from './viewState.ts'
import { CAMERA } from './cameraRig.ts'

// Owner 2026-11-28: a build you worked on reopens where you left it (camera, tab, piece) — only then.
const view: BlockView = { level: 'normal', pose: { azimuth: 1.2, tilt: 0.4, zoom: 0.8, tx: 10, tz: -6 }, tab: 'dyr', held: { kind: 'cow', color: 'gul' } }

test('a saved view round-trips for its own level, and is refused for another level or when broken', () => {
  assert.deepEqual(parseView(serialiseView(view), 'normal', 64), view)
  assert.equal(parseView(serialiseView(view), 'let', 7), null, 'a plate pose means nothing in the open world')
  assert.equal(parseView(null, 'normal', 64), null)
  assert.equal(parseView('not json', 'normal', 64), null)
  assert.equal(parseView(JSON.stringify({ ...view, tab: 'biler' }), 'normal', 64), null)
  assert.equal(parseView(JSON.stringify({ ...view, held: { kind: 'wheel', color: 'gul' } }), 'normal', 64), null)
  assert.equal(parseView(JSON.stringify({ ...view, pose: { ...view.pose, zoom: 'far' } }), 'normal', 64), null)
})

test('a saved pose is clamped to the camera\'s limits and the build area', () => {
  const wild = parseView(JSON.stringify({ ...view, pose: { azimuth: 0, tilt: 9, zoom: 99, tx: 500, tz: -500 } }), 'normal', 64)!
  assert.equal(wild.pose.tilt, CAMERA.tiltMax)
  assert.ok(wild.pose.zoom <= CAMERA.worldZoomMax)
  assert.deepEqual([wild.pose.tx, wild.pose.tz], [64, -64])
})

test('the game saves the view only while the build has actions, on leaving and when the page hides', () => {
  const game = readFileSync(new URL('../ByggeklodserGame.tsx', import.meta.url), 'utf8').replace(/\/\/.*$/gm, '')
  assert.match(game, /if \(!worldRef\.current\.actions\.length\) return kreaSession\.clearItem\(GAME_ID, VIEW_ID\)/, 'an untouched game must open on the default view')
  assert.match(game, /addEventListener\('pagehide', hide\)/)
  assert.match(game, /if \(v\) stage\.current\?\.setPose\(v\.pose\)/, 'the saved pose is not restored when the scene is ready')
})
