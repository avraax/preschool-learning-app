import { test } from 'node:test'
import assert from 'node:assert/strict'
import { poseOf } from '../cubeHold.ts'
import { SOLVED, scrambleTurns, turnAll, turnCube, type CubeState } from '../cubeModel.ts'
import { LearnGuide } from '../learnGuide.ts'
import { seededRng } from '../seededRng.ts'
import { CubeBelief } from './cubeBelief.ts'
import { CubeGuide } from './cubeGuide.ts'
import { lensOf } from './cubePose.ts'
import { CubeWitness, WRONG } from './cubeWitness.ts'
import { fakeCube } from './fakeCube.ts'
import { findBlobs } from './stickerBlobs.ts'

test('a sticker is followed wherever it is turned to: the same few that are wrong each time are found, one bad look is not', () => {
  const w = new CubeWitness(), all = Array.from({ length: 54 }, (_, index) => ({ index, clear: true })), bad = new Set([0, 2, 9, 47])
  const names = Array.from({ length: 54 }, (_, i) => String.fromCharCode(256 + i)).join('')
  let who = names as CubeState
  for (const turn of scrambleTurns(12, seededRng(4))) {
    w.saw(all, [...who].map((c) => (bad.has(c.charCodeAt(0) - 256) ? 0.1 : 0.7)), 200)
    w.turned([turn]); who = turnCube(who, turn)
  }
  assert.equal(w.against, 4)
  // A right cube with a hand over it for a moment, another part of it each time.
  const right = new CubeWitness()
  for (let i = 0; i < 80; i++) right.saw(all, all.map((_, k) => ((k + i * 7) % 54 < 9 ? 0 : 0.7)), 200)
  assert.equal(right.against, 0)
  assert.ok(WRONG <= 4)
})

/** Turns whatever is asked for, held as it is asked for. The cube in the hands, and the one that is believed in. */
function play(real: CubeState, believed: CubeState, seconds: number): number | null {
  const W = 320, H = 240, lens = lensOf(W, H), g = new CubeGuide(), r = seededRng(2), route = new LearnGuide()
  g.belief = new CubeBelief(believed); g.cube = believed; g.phase = 'wait'
  g.change(route); g.take(believed, route.begin(believed))
  for (let now = 0, since = 0; now < seconds * 1000; now += 100) {
    const { want } = route.now!, p = poseOf({ ...want, front: want.front ?? (['R', 'F', 'L', 'B'] as const)[Math.floor(now / 9000) % 4] }, 45 + 6 * Math.sin(now / 900))
    const e = g.follow(findBlobs(fakeCube(real, { r: p.r, t: [0.5 * Math.sin(now / 700), 0.3 * Math.cos(now / 500), 10.5] }, lens, W, H, { random: r, mark: true })), W, H, now)
    if (e.type === 'lost') return now / 1000
    if (e.type === 'turned') since = now
    if (now - since > 2500) { since = now; real = turnCube(real, g.rest[0]) }
  }
  return null
}

test('a cube that is another one than is believed is found out within a minute; it was believed for 24, and named what was not there (a drawn child, 2026-12-30)', () => {
  // Eight stickers apart, and every turn on it is seen as asked for. How long it takes depends on which sides the way happens to show: twelve such cubes
  // took 12 to 51 s, 31 in the middle (2027-01-01), and 12 to 39, 28 in the middle, with the flower as it was before. So no single game can promise half a minute.
  const at = play('URUFUUDDFUBBRRFFLFBBRUFFBDUDLLLDUFFDBULRLRLBRLDRDBBRLD', 'URUBULDDFUFBRRBFLFBBRUFFBDUDLLLDUFFDBULULRLBRLDRRBFRDD', 60)
  assert.ok(at !== null, 'still believed after a minute')
})

test('and the right one is never thrown away', () => {
  const cube = turnAll(SOLVED, scrambleTurns(25, seededRng(8 * 31)))
  assert.equal(play(cube, cube, 30), null)
})
