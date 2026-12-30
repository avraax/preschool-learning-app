import { test } from 'node:test'
import assert from 'node:assert/strict'
import { CUBE_COLORS, FACES, type Face } from '../../../config/cube/cubeColors.ts'
import { LEARN_HELP } from '../../../config/cube/cubeHelp.ts'
import { allCubeLines } from '../../../config/cube/cubePhrases.ts'
import { SOLVED, scrambleTurns, turnAll, turnCube, type CubeState } from './cubeModel.ts'
import { planOf, type Task } from './learnGuide.ts'
import { canTeach, holdLine, lineOf, questionOf, stepOf, trickLine, wordFor, wordsOf } from './learnWords.ts'
import type { Stage } from './methodSolver.ts'
import { headingOf, sideFor } from './cubeArrow.ts'
import { poseOf } from './cubeHold.ts'
import { turnedAbout } from './drawnChild.ts'
import { sidesThatTell } from './scan/cubeBelief.ts'
import { TURN_WORDS } from '../../../config/cube/cubePhrases.ts'
import { STANDARD } from './scan/assemble.ts'
import { seededRng } from './seededRng.ts'

const LINES = new Set(allCubeLines())
const cubes = Array.from({ length: 60 }, (_, i) => turnAll(SOLVED, scrambleTurns(25, seededRng(i + 700))))

test('every line a whole lesson can say is one that is baked', () => {
  const said = new Set<string>()
  for (const cube of cubes) {
    let now: CubeState = cube
    for (const t of planOf(cube)) {
      said.add(questionOf(t, now, STANDARD)).add(holdLine(t.want, t.want.up, STANDARD))
      if (t.want.front) said.add(holdLine(t.want, t.want.front, STANDARD))
      for (const row of LEARN_HELP) { const line = trickLine(t, row); if (line) said.add(line) }
      if (t.word) said.add(t.word)
      now = turnCube(now, t.turn)
    }
  }
  for (const s of [1, 2, 3, 4, 5, 6, 7, 8] as Stage[]) { const w = wordsOf(s); for (const line of [w.goal, w.done, w.warn, lineOf({ stage: s, done: false, plan: true })]) if (line) said.add(line) }
  for (const line of said) assert.ok(LINES.has(line), line)
  assert.ok(said.size > 45, String(said.size))
  assert.deepEqual([stepOf(1), stepOf(8)], ['blomst', 'sidste'])
})

test('what is asked is true: nobody is asked to find a corner in its place when there is none, nor to line up what is lined up', () => {
  let none = 0, some = 0
  for (const cube of cubes) {
    let now: CubeState = cube, last: Task | null = null
    for (const t of planOf(cube)) {
      if (t.task !== last && t.task.kind === 'placed') {
        // By eye: a corner of the top is in its place when its three colours are those of the three middles it touches.
        const right = [[27, 24, 44], [29, 26, 15], [35, 17, 51], [33, 53, 42]].filter((c) => c.map((i) => now[i]).sort().join() === c.map((i) => now[Math.floor(i / 9) * 9 + 4]).sort().join())
        const line = questionOf(t, now, STANDARD)
        if (right.length) { some++; assert.match(line, /^Find et hjørne/) } else { none++; assert.match(line, /^Ingen af hjørnerne/) }
      }
      last = t.task
      now = turnCube(now, t.turn)
    }
  }
  assert.ok(none > 5 && some > 5, `${none}, ${some}`)
})

test('a middle is called by the colour it HAS, and a cube with yellow somewhere else is not taught', () => {
  const swapped = { ...STANDARD, R: 'L', L: 'R' } as const
  assert.equal(holdLine({ up: 'D', front: 'R' }, 'R', swapped), 'Den orange midte skal pege mod skærmen. Vend hele terningen.')
  assert.equal(holdLine({ up: 'D', front: 'R' }, 'D', swapped), 'Hold den gule midte øverst. Vip terningen frem, så du kan se den gule midte på skærmen.')
  assert.ok(canTeach(STANDARD) && canTeach(swapped))
  assert.ok(!canTeach({ ...STANDARD, D: 'B', B: 'D' }))
})

test('"op" is up, "ned" is down, "hen" and "hjem" are to the sides, as the child sees the arrow; held another way none of it is said (owner\'s iPad, 2026-12-30)', () => {
  const way = (deg: number) => (Math.abs(deg - 90) < 60 ? 'up' : Math.abs(deg + 90) < 60 ? 'down' : Math.abs(deg) < 60 ? 'home' : 'away')
  const means: Record<string, string> = { [TURN_WORDS.op]: 'up', [TURN_WORDS.ned]: 'down', [TURN_WORDS.hen]: 'away', [TURN_WORDS.hjem]: 'home' }
  let said = 0, kept = 0
  for (const cube of cubes.slice(0, 25)) {
    let now: CubeState = cube
    for (const t of planOf(cube)) {
      if (t.word) for (const round of [0, 20, -20, 90, -90, 180]) {
        const good = poseOf({ up: t.want.up, front: t.want.front! }), p = round ? turnedAbout(good, [0, -0.707, -0.707], round) : good, side = sideFor(p, t.turn, null, sidesThatTell(now, t.turn))
        if (!side) continue
        const deg = headingOf(p, t.turn, side), word = wordFor(t.word, deg)
        if (Math.abs(round) < 45) assert.equal(word, t.word, `${t.trick} ${t.word} held as asked: ${deg.toFixed()}`)
        if (word === null) { kept++; continue }
        if (means[word]) { said++; assert.equal(way(deg), means[word], `${word}: ${deg.toFixed()}`) }
      }
      now = turnCube(now, t.turn)
    }
  }
  assert.ok(said > 1000 && kept > 300, `${said}, ${kept}`)
  assert.equal(wordFor('Op', null), null)
  const trick = planOf(cubes[0]).find((t) => t.trick === 'elevator' && t.first && !t.again)!
  assert.equal(trickLine(trick, LEARN_HELP[0], false), 'Elevatoren.', 'the rhyme goes another way too')
})

test('a petal that is over its middle is not asked to be turned there, and a piece is called by the colours it has', () => {
  let over = 0, turn = 0, edges = 0
  const name: Record<string, string> = { R: 'rød', F: 'grøn', L: 'orange', B: 'blå' }
  for (const cube of cubes) {
    let now: CubeState = cube, last: Task | null = null
    for (const t of planOf(cube)) {
      if (t.task !== last && t.task.kind === 'cross' && t.task.piece) {
        const other = t.task.piece.find((f) => f !== 'U')!, line = questionOf(t, now, STANDARD), top = t.turn[0] === 'D'
        assert.ok(line.includes(name[other]), line)
        if (top) { turn++; assert.match(line, /Drej toppen/) } else { over++; assert.match(line, /^Et hvidt blad er lige over .* Drej den side to gange\.$/) }
      }
      if (t.task !== last && t.task.kind === 'edge' && t.turn[0] === 'D') {
        // By eye: the edge of the top that has these two, the first on the side.
        const m = questionOf(t, now, STANDARD).match(/^Find kanten med (\S+) og (\S+)\. Drej toppen/)!
        const word: Record<string, string> = { R: 'rødt', F: 'grønt', L: 'orange', B: 'blåt' }
        assert.ok([[28, 25], [32, 16], [34, 52], [30, 43]].some(([up, side]) => word[now[side]] === m[1] && word[now[up]] === m[2]), m[0])
        edges++
      }
      last = t.task
      now = turnCube(now, t.turn)
    }
  }
  assert.ok(over > 30 && turn > 30 && edges > 30, `${over} ${turn} ${edges}`)
})

test('a middle that is named is the one in front, so it is on the screen when it is said ("there was no orange there"; owner\'s iPad, WJ47S, 2026-12-30)', () => {
  const seen = new Set<string>()
  for (let seed = 0; seed < 60; seed++) {
    let cube = turnAll(SOLVED, scrambleTurns(25, seededRng(seed + 900)))
    for (const next of planOf(cube)) {
      const line = questionOf(next, cube, STANDARD), named = FACES.filter((f) => line.includes(`den ${CUBE_COLORS[f].definite} midte`) || line.includes(`og den ${CUBE_COLORS[f].definite} midte`) || line.includes(`mellem den ${CUBE_COLORS[f].definite} og`)).filter((f) => f !== 'D')
      if (named.length) { const { front, aside } = next.want; assert.ok(named.every((f: Face) => f === front || f === aside), `${line} with ${front} in front and ${aside} beside it`); seen.add(next.task.kind) }
      cube = turnCube(cube, next.turn)
    }
  }
  assert.deepEqual([...seen].sort(), ['corner', 'cross', 'edge'])
})
