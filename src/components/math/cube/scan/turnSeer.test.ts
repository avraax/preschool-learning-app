import { test } from 'node:test'
import assert from 'node:assert/strict'
import { ALL_TURNS, SOLVED, invertTurn, turnAll, turnCube, type CubeState, type Turn } from '../cubeModel.ts'
import { seededRng } from '../seededRng.ts'
import { lensOf, type Pose } from './cubePose.ts'
import { fakeCube, poseAt, type Room } from './fakeCube.ts'
import { BRIGHT_CUBE, FLEETING_PALETTE, FLEETING_SPOTS, REAL_CUBE, REAL_SPOTS } from './realTry.ts'
import { findBlobs } from './stickerBlobs.ts'
import { TurnSeer, sideToShow, type SeenEvent } from './turnSeer.ts'

const W = 320, H = 240, lens = lensOf(W, H)
const CUBE = turnAll(SOLVED, ['R', 'U', "F'", 'L2', 'D', 'B', "R'", 'U2', 'F', "L'", 'D2', 'B'] as Turn[])
const rng = seededRng(3)
const look = (s: TurnSeer, cube: CubeState, pose: Pose, now: number, room: Partial<Room> = {}): SeenEvent =>
  s.follow(findBlobs(fakeCube(cube, pose, lens, W, H, { random: rng, mark: true, ...room })), W, H, now)
/** Turned slowly round in the hands. */
const pose = (i: number): Pose => poseAt(24 + 10 * Math.sin(i / 9), 35 + i * 6, 6, [Math.sin(i / 8), 0.3 * Math.cos(i / 5), 10.5])
/** The first thing it says, and after how many pictures. */
const says = (s: TurnSeer, cube: CubeState, most: number, room: Partial<Room> = {}): { e: SeenEvent; n: number } => {
  for (let i = 0; i < most; i++) { const e = look(s, cube, pose(i), i * 100, room); if (e !== 'none') return { e, n: i + 1 } }
  return { e: 'none', n: most }
}

test('a turn is seen when it is made, and never before', () => {
  for (const turn of ['U', "R'", 'F2', "D'", 'L', 'B2'] as Turn[]) {
    const s = new TurnSeer()
    s.want(CUBE, turn)
    assert.equal(says(s, CUBE, 6).e, 'none', `${turn} was seen before it was made`)
    const { e, n } = says(s, turnCube(CUBE, turn), 40)
    assert.equal(e, 'done', turn)
    assert.ok(n >= 3, 'one picture is not enough')
  }
})

test('the owner\'s real cube: none of the 18 turns is seen while nothing is turned, and each one when it is made', () => {
  for (const turn of ALL_TURNS) {
    const still = new TurnSeer()
    still.want(REAL_CUBE, turn)
    REAL_SPOTS.forEach((spots, i) => assert.equal(still.follow(spots, W, H, i * 100), 'none', `${turn}, picture ${i}`))
    const made = new TurnSeer()
    made.want(turnCube(REAL_CUBE, invertTurn(turn)), turn)
    assert.ok(REAL_SPOTS.some((spots, i) => made.follow(spots, W, H, i * 100) === 'done'), `${turn} was never seen`)
  }
})

test('a moving hand, at the end a third of the side hidden: no turn is seen in that', () => {
  const s = new TurnSeer(FLEETING_PALETTE)
  s.want(BRIGHT_CUBE, 'B')
  // At the pace of that camera; a little slower and it does not happen.
  FLEETING_SPOTS.forEach((spots, i) => assert.equal(s.follow(spots, W, H, i * 90), 'none', `picture ${i}`))
})

test('one side alone, turned by itself, looks just like the whole cube rolled round: rolled slowly, that is not a turn', () => {
  const s = new TurnSeer()
  s.want(CUBE, 'F')
  for (let i = 0; i < 24; i++) assert.equal(look(s, CUBE, poseAt(0, 0, Math.min(90, i * 6), [0, 0, 10]), i * 100), 'none')
  assert.equal(s.telling, false)
  // On a whole cube the green side alone does not say whether the top was turned or the bottom.
  for (const made of ['U', 'D', "D'"] as Turn[]) {
    const t = new TurnSeer()
    t.want(SOLVED, 'U')
    for (let i = 0; i < 12; i++) assert.equal(look(t, turnCube(SOLVED, made), poseAt(0, 0, 0, [0, 0, 10]), i * 100), 'none', made)
    // It knows that a second side would tell.
    assert.equal(t.doubt, true, made)
    look(t, SOLVED, poseAt(25, 35, 0, [0, 0, 10]), 1300)
    assert.equal(t.doubt, false, made)
  }
})

test('held straight, one side to the camera: a cube that was in sight a moment ago was not turned upside down since', () => {
  const near = turnAll(SOLVED, ['R2', 'F2'] as Turn[]), straight = (i: number) => poseAt(4 * Math.sin(i), 90 + 4 * Math.cos(i), 0, [0, 0, 10])
  for (const [made, says] of [['U', 'done'], ['D', { wrong: 'D' }], ["U'", { wrong: "U'" }]] as [Turn, SeenEvent][]) for (const cube of [near, SOLVED]) {
    const s = new TurnSeer()
    s.want(cube, 'U')
    // First a corner of it, so there is no doubt how it is held, then straight.
    for (let i = 0; i < 3; i++) assert.equal(look(s, cube, poseAt(25, 65 + i * 8, 0, [0, 0, 10]), i * 100), 'none')
    let e: SeenEvent = 'none'
    for (let i = 3; i < 20 && e === 'none'; i++) e = look(s, turnCube(cube, made), straight(i), i * 100)
    assert.deepEqual(e, says, made)
  }
})

test('gone from sight and back again rolled round: that looks just like the side turned, and nobody turned it', () => {
  for (const [want, roll] of [['F', 90], ['F', -90], ["F'", 90], ["F'", -90], ['F2', 180]] as [Turn, number][]) {
    const s = new TurnSeer()
    s.want(CUBE, want)
    for (let i = 0; i < 4; i++) look(s, CUBE, poseAt(20, -25 + i * 7, 0, [0, 0, 10]), i * 100)
    for (let i = 4; i < 13; i++) s.follow([], W, H, i * 100)
    for (let i = 13; i < 25; i++) assert.equal(look(s, CUBE, poseAt(3 * Math.sin(i), 3 * Math.cos(i), roll, [0, 0, 10]), i * 100), 'none', `${want}, rolled ${roll}`)
  }
})

test('two rows of a side and the next side where the third is: the reading that leaves stickers over is not believed', () => {
  // Found with these seeds, 2026-12-27: D made, and U was seen.
  const cube = turnAll(SOLVED, ['R2', 'F2'] as Turn[])
  for (const seed of [5, 7, 11]) {
    const own = seededRng(seed), s = new TurnSeer(), heard: SeenEvent[] = []
    s.want(cube, 'U')
    for (let i = 0; i < 16; i++) {
      const at = i < 3 ? poseAt(25, 65 + i * 8, 0, [0, 0, 10]) : poseAt(4 * Math.sin(i), 90 + 4 * Math.cos(i), 0, [0, 0, 10])
      heard.push(s.follow(findBlobs(fakeCube(i < 3 ? cube : turnCube(cube, 'D'), at, lens, W, H, { random: own, mark: true })), W, H, i * 100))
    }
    assert.ok(!heard.includes('done'), `seed ${seed}`)
  }
})

test('a wrong turn is named, and so is the first half of a half turn, whichever way it went', () => {
  // The other side turned, and the whole cube tipped: nearly the same as the right one.
  for (const [want, made] of [['R', "R'"], ['R', 'L'], ['D2', 'U2'], ['U', 'L']] as Turn[][]) {
    const t = new TurnSeer()
    t.want(CUBE, want)
    assert.deepEqual(says(t, turnCube(CUBE, made), 40).e, { wrong: made }, `wanted ${want}`)
  }
  for (const first of ['R', "R'"] as Turn[]) {
    const s = new TurnSeer(), half = turnCube(CUBE, first)
    s.want(CUBE, 'R2')
    const { e, n } = says(s, half, 40)
    assert.deepEqual(e, { half: first })
    assert.ok(n >= 5, 'a hand that turns it in one go is not stopped half way')
    // Then the other half, the same way; or back again.
    s.want(half, first)
    assert.equal(says(s, turnCube(CUBE, 'R2'), 40).e, 'done')
    s.want(half, first)
    assert.deepEqual(says(s, CUBE, 40).e, { wrong: invertTurn(first) })
  }
  const whole = new TurnSeer()
  whole.want(CUBE, 'R2')
  assert.equal(says(whole, turnCube(CUBE, 'R2'), 40).e, 'done')
})

test('steps that were skipped: it finds its place on the way again; another cube is unknown, an empty room is nothing', () => {
  const turns: Turn[] = ['U', 'R2', "F'", 'L', 'D2', 'B', "R'", 'U2']
  const route = turns.reduce<CubeState[]>((all, t) => [...all, turnCube(all[all.length - 1], t)], [CUBE])
  const other = turnAll(SOLVED, ['B', 'L2', 'U', 'R', 'F2', "D'", 'R', 'B2', 'U'] as Turn[])
  for (const [is, thought] of [[1, 5], [6, 2]]) {
    const s = new TurnSeer()
    s.want(route[thought], turns[thought], undefined, route)
    assert.deepEqual(says(s, route[is], 60).e, { at: is })
  }
  const s = new TurnSeer()
  s.want(route[3], turns[3], undefined, route)
  assert.equal(says(s, other, 60).e, 'lost')
  assert.equal(says(s, route[3], 40, { empty: true }).e, 'none')
})

test('the side to show is one beside the turn, where it changes something', () => {
  for (const turn of ALL_TURNS) assert.ok(sideToShow(CUBE, turn) && sideToShow(CUBE, turn) !== turn[0], turn)
})
