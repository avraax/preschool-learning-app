import { test } from 'node:test'
import assert from 'node:assert/strict'
import { allCubeLines } from '../../../config/cube/cubePhrases.ts'
import { ALL_TURNS } from './cubeModel.ts'
import { cueFor, nowLine } from './coachLines.ts'
import { LESSONS, LESSON_STEPS, deal, take } from './lessons.ts'
import { seededRng } from './seededRng.ts'

test('everything the coach can say is enumerated, on the plan and off it', () => {
  const lines = new Set(allCubeLines())
  const heard = new Set<string>()
  for (const lesson of LESSONS) for (const step of LESSON_STEPS) for (const seed of [1, 2, 3]) {
    const rng = seededRng(seed)
    let g = deal(lesson, step, 'svaer', rng)
    g.plan.forEach((p, i) => {
      for (const arrow of [true, false]) { const c = cueFor(p, g.plan[i - 1], arrow); if (c) heard.add(c) }
      if (p.word) heard.add(p.word)
    })
    for (let i = 0; i < 12 && !g.done; i++) {
      g = take(g, ALL_TURNS[Math.floor(rng() * 18)]).guide
      const line = nowLine(g)
      if (line) heard.add(line)
    }
  }
  assert.ok(heard.size > 30, `only ${heard.size} lines reached`)
  for (const line of heard) assert.ok(lines.has(line), `not enumerated: ${line}`)
})

test('a rhyme runs on by itself: its name first, then only its words', () => {
  const g = deal(LESSONS.find((l) => l.id === 'hjoerner')!, 'se', 'let', seededRng(1))
  const at = g.plan.findIndex((p) => p.trick === 'elevator')
  const cues = g.plan.slice(at, at + 4).map((p, i) => cueFor(p, i ? g.plan[at + i - 1] : undefined, true))
  assert.deepEqual(cues, ['Elevatoren. Op, hen, ned, hjem.', null, null, null])
  assert.deepEqual(g.plan.slice(at, at + 4).map((p) => p.word), ['Op', 'hen', 'ned', 'hjem'])
})
