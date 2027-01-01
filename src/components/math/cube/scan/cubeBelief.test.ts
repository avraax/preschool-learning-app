import { test } from 'node:test'
import assert from 'node:assert/strict'
import { ALL_TURNS, SOLVED, invertTurn, scrambleTurns, turnAll, turnCube, type CubeState, type Turn } from '../cubeModel.ts'
import { seededRng } from '../seededRng.ts'
import { CubeBelief, JUDGE_MS, rolledOver, sideToShow, type Tracked } from './cubeBelief.ts'
import { lensOf, turnBetween, type Pose } from './cubePose.ts'
import { closeness, type Palette } from './cubeLook.ts'
import { NOMINAL, type Light } from './facelets.ts'
import { fakeCube, poseAt, type Room } from './fakeCube.ts'
import { poseOf } from '../cubeHold.ts'
import { turnedAbout } from '../drawnChild.ts'
import { BRIGHT_CUBE, FLEETING_PALETTE, FLEETING_SPOTS, REAL_CUBE, REAL_SPOTS } from './realTry.ts'
import { AGAIN, AGAIN_FROM, LAMP_PALETTE, QUICK, QUICK_FROM } from './realTurns.ts'
import { findBlobs } from './stickerBlobs.ts'

const W = 320, H = 240, lens = lensOf(W, H)
const CUBE = turnAll(SOLVED, ['R', 'U', "F'", 'L2', 'D', 'B', "R'", 'U2', 'F', "L'", 'D2', 'B'] as Turn[])
/** Nearly whole: many turns look alike on it. */
const NEAR = turnAll(SOLVED, ['R2', 'F2'] as Turn[])
/** So far ahead before the game says anything. */
const SURE = 1.5
/** Turned slowly round in the hands. */
const round = (i: number): Pose => poseAt(24 + 10 * Math.sin(i / 9), 35 + i * 6, 6, [Math.sin(i / 8), 0.3 * Math.cos(i / 5), 10.5])

class Eyes {
  readonly b: CubeBelief
  now = 0
  i = 0
  private readonly rng: () => number
  constructor(cube: CubeState, seed = 3) { this.b = new CubeBelief(cube); this.rng = seededRng(seed) }
  look(cube: CubeState, pose: Pose = round(this.i++), room: Partial<Room> = {}): void {
    this.now += 100
    this.b.follow(findBlobs(fakeCube(cube, pose, lens, W, H, { random: this.rng, mark: true, ...room })), W, H, this.now)
  }
  /** Certain of this cube. */
  is(cube: CubeState): boolean { const { best } = this.b; return best.cube === cube && best.ahead >= SURE }
  /** After how many pictures it is certain of the cube; -1 = never. `not`: said meanwhile, which it may not. */
  until(cube: CubeState, most = 45, may: readonly CubeState[] = []): number {
    for (let n = 1; n <= most; n++) {
      this.look(cube)
      if (this.is(cube)) return n
      const { best } = this.b
      assert.ok(best.ahead < SURE || may.includes(best.cube), 'it was certain of a cube that never was')
    }
    return -1
  }
}

test('each of the 18 turns, on a mixed cube and on one that is nearly whole: seen when made, never before, never as another', () => {
  for (const cube of [CUBE, NEAR]) for (const turn of ALL_TURNS) {
    const e = new Eyes(cube)
    for (let i = 0; i < 6; i++) { e.look(cube); assert.ok(e.b.best.cube === cube, `${turn} before it was made`) }
    const n = e.until(turnCube(cube, turn), 45, [cube])
    assert.ok(n > 1, `${turn}: ${n}`)
  }
})

test('the top is turned twice and the cube is then shown from behind: the one that fits by far the best is asked, however dear the way to it', () => {
  // Never found before, on every third cube: a half turn and another grip cost more than anything may, and a wrong cube that
  // fitted half as well was followed for a minute.
  for (const seed of [50, 58, 62]) {
    const cube = turnAll(SOLVED, scrambleTurns(25, seededRng(seed))), made = turnCube(cube, 'U2'), e = new Eyes(cube)
    for (let i = 0; i < 10; i++) e.look(cube, poseAt(28, 30 + i, 4, [0, 0, 10.5]))
    let n = 0
    while (n < 30 && !e.is(made)) e.look(made, poseAt(28, 220 + n++, 4, [0, 0, 10.5]))
    assert.ok(n < 25, `cube ${seed}: ${n} pictures`)
  }
})

test('a picture no cube fits (a hand, a side half way round) changes nothing about which cube it is', () => {
  const e = new Eyes(CUBE), made = turnCube(CUBE, 'R')
  for (let i = 0; i < 14; i++) e.look(CUBE)
  const { ahead } = e.b.best, { looked } = e.b, usual = e.b.lately
  // The next one is another cube altogether: nothing within reach looks like it.
  for (let i = 0; i < 4; i++) e.look(turnAll(CUBE, ['F', "D'", 'L', 'B2', "U'"] as Turn[]))
  assert.equal(e.b.best.cube, CUBE)
  assert.equal(e.b.best.ahead, ahead)
  assert.ok(e.b.lately < usual, 'only that it is recognised less')
  assert.ok(e.b.looked > looked)
  assert.ok(e.until(made, 45, [CUBE]) > 0, 'and a turn is seen as ever')
})

test('two quick turns, whichever came first, and the same side four times over', () => {
  for (const [a, b] of [["F'", 'U'], ['U', "F'"], ['R', 'B'], ['B2', 'L'], ['D', "R'"]] as Turn[][]) {
    const e = new Eyes(CUBE), end = turnAll(CUBE, [a, b])
    for (let i = 0; i < 5; i++) e.look(CUBE)
    assert.ok(e.until(end, 60, [CUBE, turnCube(CUBE, a), turnCube(CUBE, b)]) > 0, `${a} ${b}`)
  }
  const e = new Eyes(CUBE)
  let cube = CUBE
  for (let i = 0; i < 5; i++) e.look(cube)
  for (let k = 0; k < 4; k++) { const was = cube; cube = turnCube(cube, 'B'); assert.ok(e.until(cube, 45, [was]) > 0, `turn ${k + 1}`) }
  assert.ok(e.is(CUBE))
})

test('the owner\'s real cube: no turn is seen while nothing is turned, and each of the 18 when it is made', () => {
  // Six pictures of each side, and a moment to turn to the next one.
  const when = (k: number, i: number): number => k * 12_000 + i * 100 + Math.floor(i / 6) * 1200
  const still = new CubeBelief(REAL_CUBE)
  for (let k = 0; k < 3; k++) REAL_SPOTS.forEach((spots, i) => { still.follow(spots, W, H, when(k, i)); assert.equal(still.best.cube, REAL_CUBE) })
  for (const turn of ALL_TURNS) {
    const was = turnCube(REAL_CUBE, invertTurn(turn)), b = new CubeBelief(was)
    REAL_SPOTS.forEach((spots, i) => { b.follow(spots, W, H, when(0, i)); assert.ok(b.best.ahead < SURE || [was, REAL_CUBE].includes(b.best.cube), `${turn}, picture ${i}: a cube that never was`) })
    assert.ok(b.best.cube === REAL_CUBE && b.best.ahead >= SURE, `${turn} was never seen`)
  }
})

test('the owner\'s long try: each of three turns the same way is seen, and two within two seconds, in the right order', () => {
  for (const [spots, from, turns] of [[AGAIN, AGAIN_FROM, ['B', 'B', 'B']], [QUICK, QUICK_FROM, ["F'", 'U']]] as [typeof AGAIN, CubeState, Turn[]][]) {
    const b = new CubeBelief(from, undefined, LAMP_PALETTE), way = turns.reduce<CubeState[]>((all, t) => [...all, turnCube(all[all.length - 1], t)], [from])
    let at = 0
    for (const { at: now, spots: seen } of spots) {
      b.follow(seen, W, H, now)
      if (b.best.ahead < SURE || b.best.cube === way[at]) continue
      const next = way.indexOf(b.best.cube, at)
      assert.ok(next > at, `${turns}, ${now} ms: a cube that never was`)
      at = next
    }
    assert.equal(at, turns.length, `${turns}: only ${at} seen`)
  }
})

test('a moving hand, at the end a third of the side hidden: no turn is seen in that', () => {
  const b = new CubeBelief(BRIGHT_CUBE, undefined, FLEETING_PALETTE)
  FLEETING_SPOTS.forEach((spots, i) => { b.follow(spots, W, H, i * 90); assert.ok(b.best.cube === BRIGHT_CUBE || b.best.ahead < SURE, `picture ${i}`) })
})

test('one side to the camera, rolled round slowly, or gone and back rolled round: that looks like the side turned, and is not', () => {
  const e = new Eyes(CUBE)
  for (let i = 0; i < 24; i++) { e.look(CUBE, poseAt(0, 0, Math.min(90, i * 6), [0, 0, 10])); assert.ok(e.b.best.cube === CUBE || e.b.best.ahead < SURE, `picture ${i}`) }
  for (const roll of [90, -90, 180]) {
    const away = new Eyes(CUBE)
    for (let i = 0; i < 4; i++) away.look(CUBE, poseAt(20, -25 + i * 7, 0, [0, 0, 10]))
    for (let i = 0; i < 9; i++) away.look(CUBE, undefined, { empty: true })
    for (let i = 0; i < 14; i++) { away.look(CUBE, poseAt(3 * Math.sin(i), 3 * Math.cos(i), roll, [0, 0, 10])); assert.ok(away.b.best.cube === CUBE || away.b.best.ahead < SURE, `rolled ${roll}`) }
  }
})

test('held straight, one side to the camera, nearly whole: it was in sight a moment ago, so it was not turned upside down since', () => {
  for (const cube of [NEAR, SOLVED]) for (const made of ['U', 'D', "U'"] as Turn[]) {
    const e = new Eyes(cube), after = turnCube(cube, made)
    for (let i = 0; i < 4; i++) e.look(cube, poseAt(25, 65 + i * 8, 0, [0, 0, 10]))
    let n = 0
    for (; n < 24 && !e.is(after); n++) { e.look(after, poseAt(4 * Math.sin(n), 90 + 4 * Math.cos(n), 0, [0, 0, 10])); assert.ok(e.b.best.ahead < SURE || [cube, after].includes(e.b.best.cube), `${made}: another one`) }
    assert.ok(n < 24, made)
  }
})

test('a hand over part of a cube that fits nothing: that does not make it another cube; all of one in sight does (owner, 2026-12-29)', () => {
  const other = turnAll(CUBE, ['F', "D'", 'L', 'B2', "U'"] as Turn[]), after = (covered: boolean) => {
    const e = new Eyes(CUBE)
    for (let i = 0; i < 14; i++) e.look(CUBE)
    const was = e.b.lately
    // Two sides in sight, and a hand round each edge of them.
    for (let i = 0; i < 24; i++) e.look(other, poseAt(4 * Math.sin(i / 3), 38 + 5 * Math.cos(i / 4), 3, [0, 0, 10]), covered ? { fingers: [{ x: 130, y: 135, rx: 16, ry: 40 }, { x: 195, y: 130, rx: 14, ry: 46 }] } : {})
    return was - e.b.lately
  }
  const hand = after(true), none = after(false)
  assert.ok(none > 0.15, `all in sight: ${none.toFixed(2)}`)
  assert.ok(hand > 0.01 && hand < 0.55 * none, `covered: ${hand.toFixed(2)} of ${none.toFixed(2)}`)
})

test('one side alone does not say whether the top was turned or the bottom of a whole cube; a second side does', () => {
  for (const made of ['U', 'D', "D'"] as Turn[]) {
    const e = new Eyes(SOLVED), after = turnCube(SOLVED, made)
    for (let i = 0; i < 12; i++) { e.look(after, poseAt(0, 0, 0, [0, 0, 10])); assert.ok(e.b.best.ahead < SURE || e.b.best.cube === SOLVED || e.is(after), made) }
    assert.ok(e.until(after, 45, [SOLVED, ...ALL_TURNS.map((t) => turnCube(SOLVED, t))]) > 0, made)
  }
})

test('of a side of one colour every way of holding it is kept, or a whole cube pays for being turned round that never was (owner, 2026-12-29)', () => {
  const e = new Eyes(SOLVED)
  for (let i = 0; i < 6; i++) e.look(SOLVED, poseAt(25, 25 - i * 4, 0, [0, 0, 10]))
  for (let i = 0; i < 40; i++) {
    e.look(SOLVED, poseAt(5 * Math.sin(i / 3), 5 * Math.cos(i / 4), 4 * Math.sin(i / 5), [0.2 * Math.sin(i / 6), 0, 10]))
    assert.equal(e.b.best.cube, SOLVED)
    assert.ok(e.b.best.ahead > SURE, `${i}: ${e.b.best.ahead.toFixed(1)}`)
  }
  // All four ways round of that side, not the three that happened to come first.
  const { judged, eyes } = e.b as unknown as { judged: (c: unknown) => { look: number; name: number }[]; eyes: { know(c: CubeState): unknown } }, ways = judged(eyes.know(SOLVED)).filter((w, _, all) => w.look === all[0].look)
  assert.ok(new Set(ways.map((w) => w.name)).size >= 4, `${ways.length}`)
})

test('the one that was asked for wins from one that looks the same from here, but never from the cube before the turn', () => {
  // Whole, held straight: with its front turned once more it would look just like this.
  const was = turnCube(SOLVED, "U'"), e = new Eyes(was), more = turnCube(SOLVED, 'F')
  for (let i = 0; i < 6; i++) e.look(was, poseAt(6, 5, 0, [0, 0, 10]))
  for (let i = 0; i < 14; i++) e.look(SOLVED, poseAt(3 * Math.sin(i), 3 * Math.cos(i), 0, [0, 0, 10]))
  const all = (e.b as unknown as { all: { cube: { state: CubeState }; score: number }[] }).all, top = Math.max(...all.map((b) => b.score))
  assert.ok(all.some((b) => b.cube.state === more), 'it is one of those believed in')
  // As if that one were ahead by a lot.
  all.find((b) => b.cube.state === more)!.score = top + 4
  all.sort((a, b) => b.score - a.score)
  assert.equal(e.b.best.cube, more)
  assert.equal(e.b.simplest(was, SOLVED).cube, SOLVED)
  // Not asked for: then it says what it believes. And one that was there before the turn is never passed over.
  assert.equal(e.b.simplest(was, undefined).cube, more)
  assert.equal(e.b.simplest(more, SOLVED).cube, more)
})

test('a glint that stays does not talk a turn into being, however long it is held still', () => {
  const e = new Eyes(CUBE), here = poseAt(24, 35, 4, [0, 0, 10])
  for (let i = 0; i < 5; i++) e.look(CUBE)
  const before = e.b.looked
  for (let i = 0; i < 90; i++) { e.look(CUBE, here, { lamp: [1.5, 1.5, 1.7] }); assert.ok(e.b.best.cube === CUBE, `picture ${i}`) }
  // Nine seconds of the same picture count as two or three.
  assert.ok(e.b.looked - before < 3000, `${e.b.looked - before}`)
})

test('turned twice while nobody looked: it is found again without a new scan', () => {
  let found = 0
  for (const seed of [1, 2, 3, 4]) {
    const e = new Eyes(CUBE, seed), after = turnAll(CUBE, scrambleTurns(2, seededRng(seed)))
    for (let i = 0; i < 6; i++) e.look(CUBE)
    for (let i = 0; i < 15; i++) e.look(CUBE, undefined, { empty: true })
    for (let i = 0; i < 80 && !e.is(after); i++) e.look(after)
    if (e.is(after)) found++
  }
  assert.ok(found >= 3, `${found} of 4`)
})

test('near the end most of a side is one colour, and it shines like any other: the right cube looks better than one turn on', () => {
  // The shine was only taken off sides of three colours: a wrong cube with one other sticker there won.
  let right = 0, all = 0
  for (const route of [['R'], ['R', 'U'], ['F2']] as Turn[][]) for (let n = 0, cube = turnAll(SOLVED, route), rng = seededRng(8); n < 30; n++) {
    const e = new Eyes(cube, 1), shine = { much: 0.15, angle: n, x: 160 + 30 * Math.cos(n), y: 120 + 25 * Math.sin(n), wide: 160 }
    e.look(cube, poseAt(18 + 20 * rng(), 360 * rng(), 5, [0, 0, 10]), { shine, lamp: [1, 1, 1], random: rng })
    const own = e.b.suits(cube)
    if (!e.b.tracked) continue
    all++
    if (ALL_TURNS.every((t) => own >= e.b.suits(turnCube(cube, t)) - 0.05)) right++
  }
  assert.ok(all >= 45 && right >= all - 2, `${right} of ${all}`)
})

test('the cube it was and the one that is asked for are never given up, whatever some bad pictures say', () => {
  const next = turnCube(CUBE, 'R' as Turn), e = new Eyes(CUBE)
  for (let i = 0; i < 4; i++) e.look(CUBE)
  e.b.keep([CUBE, next])
  // Three turns on, one after the other: both are far behind by now, but there.
  let on = CUBE
  for (const turn of ['B', 'U', "L'"] as Turn[]) { const was = on; on = turnCube(on, turn); assert.ok(e.until(on, 45, [was]) > 0, turn) }
  assert.ok(e.b.behind(CUBE) < Infinity && e.b.behind(next) < Infinity)
  assert.equal(e.b.behind(turnCube(CUBE, "D'" as Turn)), Infinity, 'one that nobody asked for is')
})

test('another cube does not fit, and an empty room says nothing', () => {
  const other = turnAll(SOLVED, ['B', 'L2', 'U', 'R', 'F2', "D'", 'R', 'B2', 'U'] as Turn[]), e = new Eyes(CUBE)
  for (let i = 0; i < 50; i++) e.look(other)
  assert.ok(e.b.lately < 0.5, `${e.b.lately}`)
  const empty = new Eyes(CUBE)
  for (let i = 0; i < 20; i++) empty.look(CUBE, undefined, { empty: true })
  assert.ok(empty.b.best.cube === CUBE && !empty.b.tracked)
})

test('held any way, anywhere: it is found at once and drawn where it is, and again after it was gone', () => {
  const random = seededRng(5)
  let right = 0, wrong = 0
  for (let i = 0; i < 40; i++) {
    const z = 8 + random() * 7, p = poseAt(random() * 100 - 50, random() * 360, random() * 60 - 30, [(random() - 0.5) * z * 0.3, (random() - 0.5) * z * 0.2, z])
    const e = new Eyes(CUBE, i + 1)
    e.look(CUBE, p)
    if (e.b.tracked && turnBetween(e.b.tracked.pose, p) < 12) right++
    else if (e.b.tracked) wrong++
  }
  assert.ok(right >= 36 && wrong <= 2, `${right} right, ${wrong} wrong`)
  const e = new Eyes(CUBE), there = poseAt(-25, 200, -15, [1.5, -0.8, 12])
  e.look(CUBE, poseAt(20, 30, 5, [0, 0, 10]))
  for (let i = 0; i < 8; i++) e.look(CUBE, undefined, { empty: true })
  assert.ok(!e.b.tracked)
  e.look(CUBE, there)
  const back = e.b.tracked as Tracked | null
  assert.ok(back && turnBetween(back.pose, there) < 8)
})

test('the side to show is one beside the turn, where it changes something', () => {
  const first = sideToShow(CUBE, 'R')!, second = sideToShow(CUBE, 'R', [first])!
  assert.ok(second && second !== first && second !== 'R' && second !== 'L')
  assert.equal(sideToShow(CUBE, 'R', ['U', 'D', 'F', 'B']), null)
  for (const turn of ALL_TURNS) assert.ok(sideToShow(CUBE, turn) && sideToShow(CUBE, turn) !== turn[0], turn)
})

test('a camera that gives fifty pictures a second is no quicker to believe: it is judged as often as any other', () => {
  // On the owner's iPad (2026-12-28) a turn nobody made was believed, and the cube was lost: how well it fits as a rule
  // was forgotten within a third of a second, and a hand over the cube then fitted "as well as ever".
  const e = new Eyes(CUBE), quick = new Eyes(CUBE), other = turnAll(CUBE, ['F', "D'", 'L', 'B2', "U'"] as Turn[])
  const see = (cube: CubeState, pictures: number, ms: number, eyes: Eyes) => {
    for (let i = 0; i < pictures; i++) { eyes.now += ms - 100; eyes.look(cube, round(eyes.now / 100)) }
  }
  see(CUBE, 14, 100, e); see(CUBE, 70, 20, quick)
  see(other, 5, 100, e); see(other, 25, 20, quick)
  assert.ok(Math.abs(e.b.lately - quick.b.lately) < 0.08, `${e.b.lately} and ${quick.b.lately}`)
  assert.equal(quick.b.best.cube, CUBE)
  assert.ok(JUDGE_MS <= 90, 'slower than the pictures it was measured with')
})

test('it forgets the cubes of an hour ago in the middle of a game, and the next picture is read all the same (it threw, 2026-12-29)', () => {
  const random = seededRng(5), was = turnAll(SOLVED, ['R', 'U']), next = turnCube(was, "U'")
  const b = new CubeBelief(was), eyes = (b as unknown as { eyes: object }).eyes
  b.keep([was, next])
  let cube = was, now = 0
  const look = (i: number) => b.follow(findBlobs(fakeCube(cube, poseAt(24, 35 + i * 6, 6, [0, 0, 10.5]), lens, W, H, { random, mark: true })), W, H, (now += 100))
  for (let i = 0; i < 6; i++) look(i)
  // So many were met: from now on it forgets after every picture. And the likeliest is one turn past the one that is asked for.
  Object.defineProperty(eyes, 'size', { get: () => 6001 })
  cube = turnCube(next, "R'")
  for (let i = 6; i < 30; i++) { look(i); assert.equal(b.simplest(was, next).cube.length, 54, `picture ${i}`) }
  assert.equal(b.best.cube, cube)
})

/** Lær: yellow on top, the side in front straight to the camera, as people hold it. */
const STRAIGHT = (i: number): Pose => poseOf({ up: 'D', front: 'F' }, 4 + 4 * Math.sin(i))
/** After so many pictures of the front turned like this it is certain of that cube; -1: never. */
const seenInFront = (up: 'D' | null, made: Turn, asked: Turn = made): number => {
  const e = new Eyes(CUBE), after = turnCube(CUBE, made)
  e.b.stand(up)
  e.b.keep([CUBE, turnCube(CUBE, asked)])
  for (let i = 0; i < 6; i++) e.look(CUBE, STRAIGHT(i))
  for (let n = 1; n <= 40; n++) { e.look(after, STRAIGHT(n)); if (e.is(after)) return n }
  return -1
}

test('the side in front is turned, straight to the camera: seen when it is known which side is on top, and it is not without (38 of 40 were missed; SU7K9, 2026-12-31)', () => {
  for (const turn of ['F', "F'"] as Turn[]) {
    const n = seenInFront('D', turn)
    assert.ok(n > 0 && n < 25, `${turn}: ${n}`)
    assert.equal(seenInFront(null, turn), -1)
  }
})

test('turned over in the hands to look below, and the side that comes into sight is upside down: the same cube, not one whose front was turned twice (2026-12-31)', () => {
  const e = new Eyes(CUBE)
  e.b.stand('D')
  for (let i = 0; i < 8; i++) e.look(CUBE, STRAIGHT(i))
  for (let a = 15; a <= 180; a += 15) e.look(CUBE, turnedAbout(STRAIGHT(a), [1, 0, 0], a))
  for (let i = 0; i < 40; i++) { e.look(CUBE, turnedAbout(STRAIGHT(i), [1, 0, 0], 180)); assert.equal(e.b.best.cube, CUBE, `picture ${i}`) }
})

test('the front turned the WRONG way is not as good as the turn that was asked for: it was praised first, and then blamed (2026-12-31)', () => {
  for (const [made, asked] of [["F'", 'F'], ['F', "F'"]] as [Turn, Turn][]) {
    const e = new Eyes(CUBE), after = turnCube(CUBE, made), want = turnCube(CUBE, asked)
    e.b.stand('D')
    e.b.keep([CUBE, want])
    for (let i = 0; i < 6; i++) e.look(CUBE, STRAIGHT(i))
    for (let n = 0; n < 30; n++) {
      e.look(after, STRAIGHT(n))
      const s = e.b.simplest(CUBE, want)
      assert.ok(s.cube !== want || s.ahead < SURE, `${asked} was believed, picture ${n}`)
    }
    assert.ok(e.is(after))
    assert.ok(e.b.suits(want) < e.b.suits(after) - 1)
    // Nobody knows what is on top: then the two look alike.
    e.b.stand(null)
    assert.ok(Math.abs(e.b.suits(want) - e.b.suits(after)) < 0.01)
  }
})

test('a white side by a warm lamp is white, not yellow in a shine: the scan saw what white looks like there (2026-12-31)', () => {
  const warm = [0.62, 0.46, 0.2] as const, side = Array.from({ length: 9 }, (_, index) => ({ index, clear: true, light: warm.map((v) => v * (0.94 + 0.012 * index)) as unknown as Light }))
  const yellow = `${'D'.repeat(9)}${SOLVED.slice(9)}`, all = (cube: string, palette: Palette) => closeness(side, cube as CubeState, palette).reduce((s, v) => s + v, 0) / 9
  assert.ok(all(SOLVED, { ...NOMINAL, white: warm }) > Math.max(0.97, all(yellow, { ...NOMINAL, white: warm }) + 0.02))
  assert.ok(all(SOLVED, NOMINAL) < all(yellow, NOMINAL) - 0.3, 'without it, it is yellow')
})

test('the asked turn is made and fits as well as anything, and "that one and the front" got ahead while the row was on its way: it is the asked one (2026-12-31)', () => {
  const e = new Eyes(NEAR), asked = turnCube(NEAR, "L'"), both = turnAll(NEAR, ["F'", "L'"] as Turn[])
  e.b.stand('D')
  e.b.keep([NEAR, asked])
  for (let i = 0; i < 4; i++) e.look(NEAR, STRAIGHT(i))
  for (let i = 0; i < 12; i++) e.look(asked, STRAIGHT(i))
  assert.ok(e.is(asked))
  type Row = { cube: { state: CubeState }; score: number; lean: number }
  const all = (e.b as unknown as { all: Row[] }).all, mine = all.find((b) => b.cube.state === asked)!, eyes = (e.b as unknown as { eyes: { know(c: CubeState): Row['cube'] } }).eyes
  for (const b of all) b.score -= 4
  all.unshift({ ...mine, cube: eyes.know(both), score: 0 })
  assert.equal(e.b.best.cube, both)
  const s = e.b.simplest(NEAR, asked)
  assert.deepEqual([s.cube, s.unsure], [asked, true])
  // Not when the asked one does not fit what is seen, and never from the cube before the turn.
  assert.notEqual(e.b.simplest(NEAR, turnCube(NEAR, 'R')).cube, turnCube(NEAR, 'R'))
  e.b.trust(asked)
  assert.ok(e.is(asked))
})

test('looked at from above or from below it is not "rolled over": which way its top is round is only noise there (owner\'s iPad, N9WRT, 2027-01-01)', () => {
  const held = poseOf({ up: 'D', front: 'F' }), rolled = (p: Pose) => turnedAbout(p, [0, 0, 1], 90)
  assert.ok(rolledOver(rolled(held), 'D') > 0.9, 'on its side it is')
  for (const tip of [70, -70, 88, -88]) assert.equal(rolledOver(rolled(turnedAbout(held, [1, 0, 0], tip)), 'D'), 0, `${tip}`)
})
