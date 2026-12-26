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

test('nothing the cube shows or says is called Rubik', () => {
  for (const s of [...sources(HERE), ...sources(path.join(SRC, 'config', 'cube'))]) assert.doesNotMatch(s.code, /rubik/i, s.rel)
})
