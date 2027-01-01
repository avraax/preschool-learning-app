import { test } from 'node:test'
import assert from 'node:assert/strict'
import { CUBE_COLORS, FACES, type Face } from '../../../config/cube/cubeColors.ts'
import { LEARN_HELP } from '../../../config/cube/cubeHelp.ts'
import { allCubeLines } from '../../../config/cube/cubePhrases.ts'
import { NORMAL, SOLVED, findPiece, scrambleTurns, slotFacelet, turnAll, turnCube, turnFace, type CubeState } from './cubeModel.ts'
import { planOf, type Task } from './learnGuide.ts'
import { canTeach, doneLine, holdLine, lineOf, questionOf, stepOf, trickLine, wordFor, wordsOf } from './learnWords.ts'
import type { Stage } from './methodSolver.ts'
import { facingOf, headingOf } from './cubeArrow.ts'
import { poseOf } from './cubeHold.ts'
import { turnedAbout } from './drawnChild.ts'
import { turnBy } from './scan/cubePose.ts'
import { QUESTIONS, TURN_WORDS } from '../../../config/cube/cubePhrases.ts'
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
  assert.equal(holdLine({ up: 'D', front: 'R' }, 'R', swapped), 'Vis mig den orange midte, og hold den gule øverst.')
  assert.equal(holdLine({ up: 'D', front: 'R' }, 'D', swapped), 'Vend hele terningen, så den gule midte kommer øverst.')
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
      if (t.word) for (const tip of [-12, 12, 25]) for (const round of [0, 25, -25, 90, -90, 180]) {
        // The arrow lies on the side in front (`learnAsks.ts`).
        const good = poseOf({ up: t.want.up, front: t.want.front! }, tip), p = turnedAbout(good, turnBy(good.r, NORMAL[t.want.up]), round), side = FACES.filter((f) => NORMAL[f].every((v, i) => !v || !NORMAL[t.want.up][i])).reduce((a, b) => (facingOf(p, b) > facingOf(p, a) ? b : a))
        if (side === turnFace(t.turn) || side === { U: 'D', D: 'U', L: 'R', R: 'L', F: 'B', B: 'F' }[turnFace(t.turn)]) continue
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

test('what is said of a white edge is there to be seen: its white in front, or under the cube and told so, and a taken place is told of (owner\'s iPad, PA6AF, 2027-01-01)', () => {
  const said = new Set<string>()
  for (const cube of cubes) {
    let now: CubeState = cube
    for (const t of planOf(cube).filter((x) => x.stage === 1)) {
      const line = questionOf(t, now, STANDARD, true), asked = questionOf(t, now, STANDARD), at = 'URFDLB'.indexOf(t.want.front!) * 9, white = now.slice(at, at + 9)
      // By eye, on the side in front: its four edges are the stickers 1, 3, 5 and 7.
      const there = [1, 3, 5, 7].some((i) => white[i] === 'U')
      if (/^Her er en hvid kant\./.test(line)) assert.ok(there, line)
      if (/^Her i bunden/.test(line)) { assert.match(asked, /^Kig under terningen\. Der sidder en hvid kant/); assert.ok([1, 3, 5, 7].some((i) => now[i] === 'U'), 'white on the bottom') } else assert.equal(asked, 'Find en hvid kant. Den skal op til den gule midte.')
      assert.equal(/Drej først toppen/.test(line), t.turn[0] === 'D', line)
      if (/Drej to gange/.test(line)) { const then = turnCube(turnCube(now, t.turn), t.turn); assert.ok([28, 30, 32, 34].filter((i) => then[i] === 'U').length > [28, 30, 32, 34].filter((i) => now[i] === 'U').length) }
      said.add(line)
      now = turnCube(now, t.turn)
    }
  }
  assert.deepEqual([...said].sort(), [QUESTIONS.petalhere, QUESTIONS.petalroom, QUESTIONS.petaldown, QUESTIONS.petaldownroom, QUESTIONS.petalmore].sort())
})

test('a piece that cannot be seen is never asked to be found while it is pointed at, and a colour that is named is in sight (2027-01-01)', () => {
  let away = 0, found = 0, under = 0, side = 0
  for (const cube of cubes) {
    let now: CubeState = cube, last: Task | null = null
    for (const t of planOf(cube)) {
      if (t.task !== last) {
        const line = questionOf(t, now, STANDARD, true), near = [t.want.front, t.want.aside].filter(Boolean) as Face[], sees = (f: Face) => near.includes(f) || f === t.want.up
        const at: readonly Face[] | null = t.task.piece && findPiece(now, t.task.piece), bright = at && (t.task.stage < 5 ? 'U' : 'D'), on: Face | undefined = at?.find((f: Face) => now[slotFacelet(at, f)] === bright)
        if (/gemmer sig/.test(line)) { assert.ok(!at!.some((f) => near.includes(f)) || !sees(on!), line); away++ }
        if (/^Find det hvide hjørne/.test(line)) { assert.ok(sees(on!) && at!.some((f) => near.includes(f)), line); found++ }
        assert.doesNotMatch(line, /^Find (det hvide blad|kanten)/, 'with its place in front it is never in sight')
        if (/hvidt hjørne sidder forkert/.test(line)) assert.equal(/på undersiden/.test(line), on === 'U')
        if (/^Nederst er der et gult hjørne/.test(line)) { assert.equal(on, t.want.front); under++ }
        if (/^Hjørnet nederst/.test(line)) { assert.notEqual(on, t.want.front); side++ }
      }
      last = t.task
      now = turnCube(now, t.turn)
    }
  }
  assert.ok(away > 50 && found > 20 && under > 5 && side > 5, `${away} ${found} ${under} ${side}`)
})

test('a petal that is over its middle is not asked to be turned there, and a piece is called by the colours it has', () => {
  let over = 0, turn = 0, edges = 0, lined = 0
  const name: Record<string, string> = { R: 'rød', F: 'grøn', L: 'orange', B: 'blå' }
  for (const cube of cubes) {
    let now: CubeState = cube, last: Task | null = null
    for (const t of planOf(cube)) {
      if (t.task !== last && t.task.kind === 'cross' && t.task.piece) {
        const other: Face = t.task.piece.find((f) => f !== 'U')!, line = questionOf(t, now, STANDARD), top = t.turn[0] === 'D'
        assert.ok(line.includes(name[other]), line)
        if (top) { turn++; assert.match(line, /Drej toppen/) } else { over++; assert.match(line, /^Nu er der \S+ lige over den \S+ midte\. Drej to gange/); assert.equal(now[{ F: 25, R: 16, B: 52, L: 43 }[other as 'F']], other, 'colour over colour, that is what is seen') }
      }
      if (t.task !== last && t.task.kind === 'edge' && t.turn[0] === 'D') {
        // By eye: the edge of the top that has these two, the first on the side.
        const line = questionOf(t, now, STANDARD), at = [[28, 25], [32, 16], [34, 52], [30, 43]] as const
        if (t.trick) {
          if (t.first && !t.again) lined++
          if (t.first && !t.again) assert.equal(line, QUESTIONS.overedge)
          if (t.first && !t.again) assert.ok(at.some(([up, side]) => now[up] !== 'D' && now[side] === now[Math.floor(side / 9) * 9 + 4]), 'one is over its own colour')
          last = t.task; now = turnCube(now, t.turn)
          continue
        }
        const m = line.match(/^Find kanten med (\S+) og (\S+)\. Drej toppen/)!
        const word: Record<string, string> = { R: 'rødt', F: 'grønt', L: 'orange', B: 'blåt' }
        assert.ok(at.some(([up, side]) => word[now[side]] === m[1] && word[now[up]] === m[2]), m[0])
        edges++
      }
      last = t.task
      now = turnCube(now, t.turn)
    }
  }
  assert.ok(over > 30 && turn > 30 && edges > 30 && lined > 10, `${over} ${turn} ${edges} ${lined}`)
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

test('what a step made is true of the cube in the hands: no "four petals" when some of them are home already (owner\'s iPad, SU7K9, 2026-12-31)', () => {
  let four = 0, fewer = 0, corners = 0
  for (const cube of cubes) {
    let now: CubeState = cube, stage = 0
    for (const t of planOf(cube)) {
      if (stage === 1 && t.stage > 1) {
        const petals = [28, 30, 32, 34].filter((i) => now[i] === 'U').length, line = doneLine(1, now)
        assert.equal(/fire hvide blade/.test(line), petals === 4, `${petals}: ${line}`)
        if (petals === 4) four++; else fewer++
      }
      stage = t.stage
      // "Et hvidt hjørne er lige over sin plads": its three colours are those of the two middles it lies between, and white.
      if (questionOf(t, now, STANDARD) === QUESTIONS.overcorner) {
        const right = [[27, 24, 44], [29, 26, 15], [35, 17, 51], [33, 53, 42]].filter((c) => c.map((i) => now[i]).sort().join() === ['U', ...c.slice(1).map((i) => now[Math.floor(i / 9) * 9 + 4])].sort().join())
        assert.ok(right.length, 'a white corner lies over its place')
        corners++
      }
      now = turnCube(now, t.turn)
    }
  }
  assert.ok(four > 5 && fewer > 0 && corners > 10, `${four} ${fewer} ${corners}`)
})
