import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { Pace, askLine, eventLine } from './cubeDiary.ts'
import type { CubeGuide, GuideEvent } from './scan/cubeGuide.ts'

const guide = { rest: ['F', "U'"], scan: { names: ['U', 'F'] } } as unknown as CubeGuide
const read = (rel: string) => readFileSync(new URL(rel, import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '')

test('everything the guide can say has a line, and nothing happening has none', () => {
  const all: GuideEvent[] = [
    { type: 'side', count: 2 }, { type: 'tilt' }, { type: 'ask' }, { type: 'redo', side: 'D' }, { type: 'restart' }, { type: 'solve', cube: 'x' }, { type: 'whole' },
    { type: 'turned', how: 'done', turns: ['L'] }, { type: 'turned', how: 'other', turns: ['R', 'U'] }, { type: 'home' }, { type: 'lost' }, { type: 'again' },
  ]
  const lines = all.map((e) => eventLine(e, guide))
  assert.ok(lines.every((l) => l))
  assert.equal(new Set(lines).size, lines.length)
  assert.equal(lines[7], "turned L, as asked, to go 2 (F U')")
  assert.equal(lines[3], 'side D again')
  assert.match(lines[8]!, /R U, NOT as asked/)
  assert.equal(eventLine({ type: 'none' }, guide), null)
})

test('lost, or a turn nobody asked for: it says how well the cube fitted, or the next report cannot tell why', () => {
  const known = { ...guide, usual: 0.8, belief: { best: { cube: 'x', ahead: 2.61, fit: 0.41 }, lately: 0.5 } } as unknown as CubeGuide
  assert.equal(eventLine({ type: 'lost' }, known), 'lost, fits 0.41, lately 0.50 of 0.80, ahead 2.6')
  assert.match(eventLine({ type: 'turned', how: 'other', turns: ['R'] }, known)!, /NOT as asked.*lately 0\.50 of 0\.80/)
  assert.doesNotMatch(eventLine({ type: 'turned', how: 'done', turns: ['R'] }, known)!, /fits/)
})

test('what is asked is told apart: arrow, ring, out of sight', () => {
  assert.equal(askLine({ what: 'turn' }, guide), 'arrow: F')
  assert.equal(askLine({ what: 'bring', side: 'L' }, guide), 'ring: bring L, for F')
  assert.equal(askLine({ what: 'gone' }, guide), 'out of sight')
})

test('the pace is one line in ten seconds, and starts afresh after it', () => {
  const p = new Pace(), lines: string[] = []
  for (let t = 100; t <= 20_300; t += 100) { const l = p.look(t, t === 5000 ? 90 : 12, t % 200 === 0 ? 7 + t / 5000 : null); if (l) lines.push(l) }
  assert.equal(lines.length, 2)
  assert.match(lines[0], /^10\.1 pictures a second, 12 ms each \(slowest 90\), cube seen in 50%, a sticker 8 wide$/)
  assert.match(lines[1], /slowest 12/)
  const none = new Pace()
  assert.match([...Array(102)].map((_, i) => none.look(1 + i * 100, 5, null)).find(Boolean)!, /cube seen in 0%$/)
})

test('the diary gets the way home, every event, every new thing asked, and why there is no camera', () => {
  const live = read('CubeLive.tsx'), view = read('CubeMirror.tsx')
  assert.match(live, /if \(e\.type === 'none'\) return\s*gameDiary\.note\('cube', eventLine\(e, guide\)!\)/)
  assert.match(live, /if \(noted\.current !== line\) \{ noted\.current = line; gameDiary\.note\('cube', line \+ \(learning \? heldLine\(taught\) : ''\)\) \}/)
  assert.match(live, /gameDiary\.note\('cube', `way home/)
  assert.match(view, /gameDiary\.note\('cube', `no camera: \$\{\(err as Error\)\?\.name\}`\)/)
  assert.match(view, /gameDiary\.kept && pace\.look\(/)
  // Words only: neither the spots of a picture nor the picture may follow a report.
  assert.doesNotMatch(live + view, /gameDiary\.note\([^\n]*\b(spots|px|stream|grab)\b/)
  assert.doesNotMatch(read('cubeDiary.ts'), /Blob|Pixels|palette|light/)
})
