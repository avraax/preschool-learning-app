import { test } from 'node:test'
import assert from 'node:assert/strict'
import { LearnAsks, type Lesson } from './learnAsks.ts'
import type { Asked } from './cubeAsks.ts'
import { FACES, OPPOSITE, type Face } from '../../../config/cube/cubeColors.ts'
import { ALL_TURNS, NORMAL, SOLVED, scrambleTurns, turnAll, turnFace, type Turn } from './cubeModel.ts'
import { facingOf } from './cubeArrow.ts'
import { poseOf } from './cubeHold.ts'
import { turnedAbout } from './drawnChild.ts'
import { planOf } from './learnGuide.ts'
import { CubeBelief } from './scan/cubeBelief.ts'
import type { CubeGuide } from './scan/cubeGuide.ts'
import { turnBy, type Pose } from './scan/cubePose.ts'
import { seededRng } from './seededRng.ts'

const ROUND = ['F', 'R', 'B', 'L'] as const
/** A guide that asks for one turn, and a cube that is seen or not, every tenth of a second. */
function scene(turn: Turn = 'R', lesson: Lesson | null = null) {
  const cube = turnAll(SOLVED, ['F', 'U', "R'"] as Turn[]), stood: (Face | null)[] = []
  const guide = { cube, rest: [turn], doubt: false, belief: { tracked: null as { pose: Pose } | null, best: { cube }, telling: () => true, stand: (up: Face | null) => { stood.push(up) } } }
  const asks = new LearnAsks(guide as unknown as CubeGuide)
  asks.lesson = lesson
  const s = {
    guide, asks, stood, now: 1000, told: true, last: null as Asked | null, drawn: [] as string[],
    /** For so many ms: held like this, or out of sight. */
    see(pose: Pose | null, ms = 100): Asked | null {
      for (let t = 0; t < ms; t += 100) {
        s.now += 100; guide.belief.tracked = pose && { pose }; s.last = asks.look(s.now, s.told)
        const is = asks.at(s.now) && (asks.bring ? `ring ${asks.bring}` : `arrow ${asks.side}`)
        if (is && is !== s.drawn[s.drawn.length - 1]) s.drawn.push(is)
      }
      return s.last
    },
  }
  return s
}
/** Turned round the top by so much. */
const round = (p: Pose, up: Face, degrees: number): Pose => turnedAbout(p, turnBy(p.r, NORMAL[up]), degrees)

test('how it is to be held comes first, then the arrow; before the arrow nothing is drawn as a turn', () => {
  const want = { up: 'D', front: 'R' } as const, s = scene('F', { want, arrow: true, points: null })
  assert.deepEqual(s.see(poseOf({ up: 'U', front: 'R' }), 800), { what: 'hold', want })
  assert.equal(s.asks.bring, 'D', 'the ring brings the top first')
  assert.deepEqual(s.asks.marks, [FACES.indexOf('D') * 9 + 4], 'and that middle is marked')
  assert.deepEqual(s.see(poseOf({ up: 'D', front: 'F' }), 800), { what: 'hold', want })
  assert.equal(s.asks.bring, 'R')
  assert.deepEqual(s.asks.marks, [FACES.indexOf('R') * 9 + 4])
  assert.deepEqual(s.see(poseOf(want), 1500), { what: 'turn' })
  assert.deepEqual([s.asks.bring, s.asks.side, s.asks.marks], [null, 'R', []])
  s.asks.lesson = { want: { up: 'D' }, arrow: false, points: null }
  assert.deepEqual(s.see(poseOf(want), 1500), { what: 'find' })
  assert.equal(s.asks.bring, null)
})

test('every turn of the way lies on the side that is named: held as people hold it, there is the arrow and never a ring (owner\'s iPad, SU7K9: "the colour did not match the side", 2026-12-31)', () => {
  let turns = 0, onIt = 0
  for (let seed = 1; seed <= 3; seed++) {
    let cube = turnAll(SOLVED, scrambleTurns(25, seededRng(seed + 60)))
    for (const { turn, want } of planOf(cube)) {
      const s = scene(turn, { want, arrow: true, points: null }), front = want.front ?? 'F'
      s.guide.cube = s.guide.belief.best.cube = cube
      // Where any front will do, and the turn is just behind it, the cube has to come round.
      if (want.front || turnFace(turn) !== OPPOSITE[front]) {
        turns++
        // A second middle is spoken of: both are shown once, and after that it is held as it is.
        s.see(poseOf({ up: want.up, front, aside: want.aside }), 1200)
        for (const tip of [-10, 12, 20]) {
          s.asks.fresh()
          assert.deepEqual(s.see(poseOf({ up: want.up, front }, tip), 1200), { what: 'turn' }, `${turn} ${JSON.stringify(want)} ${tip}`)
          assert.equal(s.asks.side, front)
        }
        if (turnFace(turn) === front) onIt++
      }
      cube = turnAll(cube, [turn])
    }
  }
  assert.ok(turns > 200 && onIt > 20, `${turns}, ${onIt} on the front itself`)
})

test('arrow and ring do not take turns while the hand sinks and sways (36 seconds of it; owner\'s iPad, SU7K9, 2026-12-31)', () => {
  for (const front of ROUND) for (const turn of ['D', front, `${front}'`, ROUND[(ROUND.indexOf(front) + 1) % 4]] as Turn[]) for (let seed = 0; seed < 6; seed++) {
    const r = seededRng(seed * 31 + 7), want = { up: 'D', front } as const, s = scene(turn, { want, arrow: true, points: null })
    s.see(poseOf(want), 1500)
    s.drawn = []
    for (let i = 0, yaw = 0, tip = 12; i < 300; i++) {
      yaw = Math.max(-40, Math.min(40, yaw + (r() - 0.5) * 16)); tip = Math.max(-25, Math.min(45, tip + (r() - 0.5) * 14))
      s.see(round(poseOf(want, tip), 'D', yaw))
    }
    assert.deepEqual(s.drawn, [`arrow ${front}`], `${turn} on ${front}, ${seed}`)
  }
})

test('a front that is wanted keeps the arrow, also when the hand has let another side come nearer for a moment', () => {
  const want = { up: 'D', front: 'F' } as const, s = scene('D', { want, arrow: true, points: null }), p = poseOf(want)
  s.see(p, 1500)
  const off = [62, -62].map((a) => round(p, 'D', a)).find((o) => facingOf(o, 'R') > facingOf(o, 'F') + 0.35)!
  s.see(off, 1000)
  assert.deepEqual(s.drawn, ['arrow F'])
})

test('any front will do: the arrow stays on its side while the cube stands between two, and goes with the hand when another one is plainly in front', () => {
  const s = scene('D', { want: { up: 'D' }, arrow: true, points: null }), p = poseOf({ up: 'D', front: 'F' })
  s.see(p, 1000)
  assert.equal(s.asks.side, 'F')
  for (let i = 0; i < 40; i++) { s.see(round(p, 'D', i % 2 ? 40 : 50)); assert.equal(s.asks.side, 'F') }
  s.see(round(p, 'D', 80), 1000)
  assert.notEqual(s.asks.side, 'F')
  assert.ok(facingOf(round(p, 'D', 80), s.asks.side!) > 0.8)
  assert.equal(s.asks.bring, null)
})

test('any front will do, and the turn is on the far side: it is brought round like a carousel, and then the arrow is there', () => {
  const s = scene('B', { want: { up: 'D' }, arrow: true, points: null })
  let p = round(poseOf({ up: 'D', front: 'F' }), 'D', 8)
  assert.equal(s.see(p, 1200)?.what, 'bring')
  for (let i = 0; i < 60 && s.asks.bring; i++) { p = turnedAbout(p, s.asks.about!, 5); s.see(p); assert.ok(-turnBy(p.r, NORMAL.D)[1] > 0.9, 'yellow stays on top') }
  assert.deepEqual(s.see(p, 1000), { what: 'turn' })
  assert.notEqual(s.asks.side, 'F')
})

test('what is pointed at is on the far side: that side is brought round, not when it is in sight, and never away from a front that is wanted', () => {
  const s = scene('F'), held = poseOf({ up: 'D', front: 'F' }), back = FACES.indexOf('B') * 9 + 1, front = FACES.indexOf('F') * 9 + 1
  s.asks.lesson = { want: { up: 'D' }, arrow: false, points: [front] }
  assert.deepEqual(s.see(held, 4000), { what: 'find' })
  s.asks.lesson = { want: { up: 'D' }, arrow: false, points: [back] }
  assert.deepEqual(s.see(held, 900), { what: 'find' }, 'the child may be turning it already')
  assert.deepEqual(s.see(held, 900), { what: 'bring', side: 'B' })
  let p = held
  for (let i = 0; i < 90 && s.asks.bring; i++) { p = turnedAbout(p, s.asks.about!, 5); s.see(p); assert.ok(-turnBy(p.r, NORMAL.D)[1] > 0.9, 'yellow is on top all the way') }
  assert.equal(s.asks.bring, null)
  assert.deepEqual(s.see(poseOf({ up: 'D', front: 'B' }), 1500), { what: 'find' })
  const t = scene('F', { want: { up: 'D', front: 'F' }, arrow: false, points: [back] })
  assert.deepEqual(t.see(held, 9000), { what: 'find' })
  assert.equal(t.drawn.some((d) => d.startsWith('ring')), false)
})

test('the piece is brought round once: a hand that sinks back is not sent there again and again (2026-12-31)', () => {
  const s = scene('F', { want: { up: 'D' }, arrow: false, points: [FACES.indexOf('R') * 9 + 1] }), held = poseOf({ up: 'D', front: 'F' })
  assert.deepEqual(s.see(held, 2500), { what: 'bring', side: 'R' })
  const way = Math.sign(turnBy(round(held, 'D', 10).r, NORMAL.R)[2] - turnBy(held.r, NORMAL.R)[2]) > 0 ? -1 : 1
  // Just in sight is not enough to let go: it is to be well in front.
  s.see(round(held, 'D', way * 25), 500)
  assert.equal(s.asks.bring, 'R')
  s.see(round(held, 'D', way * 70), 500)
  assert.equal(s.asks.bring, null)
  assert.deepEqual(s.see(held, 5000), { what: 'find' }, 'let go: not at once again')
  assert.deepEqual(s.see(held, 2000), { what: 'bring', side: 'R' })
})

test('the top would not come up for so long that it goes on: the arrow lies on what is seen, and nothing goes to and fro (2026-12-31)', () => {
  const s = scene('D', { want: { up: 'D' }, arrow: true, points: null }), down = poseOf({ up: 'R', front: 'D' }, 4)
  assert.equal(s.see(down, 5000)?.what, 'hold')
  assert.equal(s.asks.gaveUp, false)
  s.see(down, 18_000)
  assert.equal(s.asks.gaveUp, true)
  s.drawn = []
  s.see(down, 5000)
  assert.deepEqual([s.asks.side, s.drawn], ['D', ['arrow D']])
  // A front is wanted now: the top is not up, so that is not asked for either. Up after all: then it is.
  s.asks.lesson = { want: { up: 'D', front: 'B' }, arrow: true, points: null }
  assert.notEqual(s.see(down, 3000)?.what, 'hold')
  assert.equal(s.see(poseOf({ up: 'D', front: 'F' }), 1000)?.what, 'hold')
  assert.equal(s.asks.gaveUp, false)
})

test('until it is known what is asked for nothing is drawn: an arrow was there for half a second, and then the ring (2026-12-31)', () => {
  const want = { up: 'D', front: 'R' } as const, s = scene('D', { want, arrow: true, points: null }), other = poseOf({ up: 'D', front: 'F' })
  assert.equal(s.see(other), null)
  assert.equal(s.asks.waits, true)
  assert.deepEqual(s.see(other, 600), { what: 'hold', want })
  assert.equal(s.asks.waits, false)
  s.see(poseOf(want), 1500)
  assert.equal(s.asks.waits, false)
})

test('just after a turn nobody is asked to hold it otherwise: it is read as standing wrong for a moment, and the wrong thing was said', () => {
  const want = { up: 'D', front: 'F' } as const, s = scene('F', { want, arrow: true, points: null })
  s.see(poseOf(want), 1500)
  s.asks.fresh()
  s.asks.lesson = { want: { up: 'D', front: 'R' }, arrow: true, points: null }
  for (let i = 0; i < 4; i++) { assert.equal(s.see(poseOf({ up: 'F', front: 'U' })), null); assert.equal(s.asks.bring, null) }
  assert.deepEqual(s.see(poseOf(want), 1000), { what: 'hold', want: { up: 'D', front: 'R' } })
  assert.equal(s.asks.bring, 'R')
})

test('hands were at it and it cannot be told whether the turn is made: another side once, round the top, and nothing is drawn until it is plain', () => {
  const want = { up: 'D', front: 'F' } as const, s = scene('D', { want, arrow: true, points: null })
  s.see(poseOf(want), 1500)
  s.guide.doubt = true
  s.see(poseOf(want), 1500)
  assert.equal(s.asks.bring, null, 'mostly it is a hand in the middle of the turn')
  assert.equal(s.see(poseOf(want), 1500)?.what, 'bring')
  let p = poseOf(want)
  for (let i = 0; i < 60 && s.asks.bring; i++) { p = turnedAbout(p, s.asks.about!, 5); s.see(p) }
  assert.equal(s.asks.at(s.now), null, 'it is looked at first')
  s.guide.doubt = false
  s.see(p, 700)
  assert.deepEqual(s.last, { what: 'turn' })
  // Once: whoever turned it back is not sent round again.
  s.guide.doubt = true
  s.see(poseOf(want), 12_000)
  assert.equal(s.asks.bring, null)
})

test('the guide knows which side is on top while it is held so, also through the turn of the front, and no longer when it has to be held otherwise', () => {
  const want = { up: 'D', front: 'F' } as const, s = scene('F', { want, arrow: true, points: null }), p = poseOf(want)
  s.see(p, 1500)
  assert.equal(s.stood[s.stood.length - 1], 'D')
  // Its front turned looks as if all of it were rolled over.
  s.see(turnedAbout(p, [0, 0, 1], 90), 600)
  assert.equal(s.stood[s.stood.length - 1], 'D')
  s.see(turnedAbout(p, [0, 0, 1], 90), 3000)
  assert.equal(s.stood[s.stood.length - 1], null, 'held so for long it IS rolled over')
  s.asks.lesson = null
  s.see(p, 500)
  assert.equal(s.stood[s.stood.length - 1], null)
})

test('the cube was looked at again, or something lay over it: which side is on top has to be seen anew (another cube was followed for five minutes, 2026-12-31)', () => {
  const want = { up: 'D', front: 'F' } as const, s = scene('F', { want, arrow: true, points: null }), head = poseOf({ up: 'U', front: 'F' })
  for (const between of [() => { s.asks.begin() }, () => { s.now += 5000 }]) {
    s.see(poseOf(want), 1500)
    assert.equal(s.stood[s.stood.length - 1], 'D')
    between()
    s.see(head)
    assert.equal(s.stood[s.stood.length - 1], null)
  }
})

test('it cannot be told from the front itself that it was turned, unless the top is known', () => {
  const cube = turnAll(SOLVED, scrambleTurns(20, seededRng(3)))
  const b = new CubeBelief(cube), stickers = Array.from({ length: 9 }, (_, i) => ({ index: FACES.indexOf('F') * 9 + i, clear: true }))
  Object.assign(b, { tracked: { stickers } })
  assert.equal(b.telling('F'), false)
  b.stand('D')
  assert.equal(b.telling('F'), true)
  assert.ok(ALL_TURNS.length === 18)
})

test('for the diary: how it is held, and which side is in front', () => {
  const s = scene('D', { want: { up: 'D', front: 'F' }, arrow: true, points: null })
  s.see(round(poseOf({ up: 'D', front: 'F' }, 5), 'D', 60), 1000)
  const { stand } = s.asks
  assert.ok(Math.abs(stand!.tip - 5) < 6 && Math.abs(Math.abs(stand!.round) - 60) < 8, JSON.stringify(stand))
  assert.notEqual(stand!.front, 'F')
})

test('"find en hvid kant": whoever looks for it turns the cube over, and that is no turn of the front (owner\'s iPad, N9WRT, 2027-01-01)', () => {
  const want = { up: 'D', front: 'F' } as const, held = poseOf(want), last = (s: ReturnType<typeof scene>) => s.stood[s.stood.length - 1]
  // Only a turn of the side in FRONT looks like the cube rolled over, and only when it is asked for.
  const front = scene('F', { want, arrow: true, points: null }); front.see(held, 2000)
  assert.equal(last(front), 'D')
  front.asks.lesson = { want: { up: 'D' }, arrow: false, points: null, searching: true }; front.see(held, 300)
  assert.equal(last(front), null, 'nothing is to be turned yet')
  const row = scene('R', { want, arrow: true, points: null }); row.see(held, 2000)
  assert.deepEqual([row.asks.side, last(row)], ['F', null], 'a row in front is seen as it is')
  // With the arrow there, too: tipped to be looked at from above or from below, and it has to stand still again first.
  for (const [name, away] of [['tipped', turnedAbout(held, [1, 0, 0], 59)], ['turned away', round(held, 'D', 68)]] as const) {
    const over = scene('F', { want, arrow: true, points: null }); over.see(held, 2000); over.see(away, 300)
    assert.equal(last(over), null, name)
    over.see(held, 300); assert.equal(last(over), null, `${name}, just back`)
    over.see(held, 1200); assert.equal(last(over), 'D', name)
  }
})

test('one who was told to look for something is left to it: the ring for the hold comes late', () => {
  const s = scene('F', { want: { up: 'D' }, arrow: false, points: null, searching: true }), held = poseOf({ up: 'D', front: 'F' }), over = turnedAbout(held, [1, 0, 0], 90)
  s.see(held, 1500)
  assert.equal(s.asks.afoot, false)
  assert.deepEqual(s.see(over, 4000), { what: 'find' })
  assert.equal(s.asks.afoot, true, 'and the next help waits meanwhile')
  assert.equal(s.see(over, 3500)?.what, 'hold')
  const t = scene('F', { want: { up: 'D' }, arrow: false, points: null }); t.see(held, 1500)
  assert.equal(t.see(over, 2500)?.what, 'hold')
})
