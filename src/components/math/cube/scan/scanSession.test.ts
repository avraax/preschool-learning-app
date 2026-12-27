import { test } from 'node:test'
import assert from 'node:assert/strict'
import { FACES, type Face } from '../../../../config/cube/cubeColors.ts'
import { SOLVED, cubeProblem, scrambleTurns, turnAll, type CubeState } from '../cubeModel.ts'
import { seededRng } from '../seededRng.ts'
import { lensOf } from './cubePose.ts'
import type { Light } from './facelets.ts'
import { fakeCube, poseAt, type Room } from './fakeCube.ts'
import { BRIGHT_CUBE, LAMP_SPOTS, LAMP_TIMES, REAL_CUBE, REAL_SPOTS } from './realTry.ts'
import { ASK_ORDER, ScanSession, type ScanEvent } from './scanSession.ts'
import { findBlobs, type Blob } from './stickerBlobs.ts'

const W = 320, H = 240, lens = lensOf(W, H)
const LAMPS: Light[] = [[1, 0.95, 0.85], [1, 0.8, 0.55]]
/** How the cube is turned to show a side. */
const SHOW: Record<Face, readonly [number, number]> = { F: [0, 0], R: [0, 90], B: [0, 180], L: [0, -90], U: [90, 0], D: [-90, 0] }

class Table {
  now = 0
  readonly scan = new ScanSession()
  readonly said: ScanEvent[] = []
  readonly rng: () => number
  readonly lamp: Light
  constructor(seed: number, lamp: Light) { this.rng = seededRng(seed); this.lamp = lamp }
  /** A side straight at the camera (nearly), turned any way up, for so many pictures. What it said, if anything. */
  show(cube: CubeState, side: Face, looks = 5, room: Partial<Room> = {}, up = this.rng() * 360): ScanEvent {
    const [ax, ay] = SHOW[side], tip = () => (this.rng() - 0.5) * 12
    return this.look(cube, () => {
      const p = poseAt(ax + tip(), ay + tip(), 0, [0, 0, 0]), a = ((up + tip()) * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a), r = p.r
      return { r: [...[0, 1, 2].map((k) => c * r[k] - s * r[3 + k]), ...[0, 1, 2].map((k) => s * r[k] + c * r[3 + k]), r[6], r[7], r[8]], t: [(this.rng() - 0.5) * 2, (this.rng() - 0.5) * 1.5, 10] }
    }, looks, room)
  }
  look(cube: CubeState, pose: () => ReturnType<typeof poseAt>, looks: number, room: Partial<Room> = {}): ScanEvent {
    let last: ScanEvent = { type: 'none' }
    // Four pictures are drawn, and then seen again: drawing is what takes the time.
    const drawn: Blob[][] = []
    for (let i = 0; i < looks; i++) {
      if (i < 4) drawn.push(findBlobs(fakeCube(cube, pose(), lens, W, H, { random: this.rng, lamp: this.lamp, ...room })))
      const e = this.scan.follow(drawn[i % 4], W, H, this.now += 90)
      if (e.type !== 'none') { this.said.push(e); last = e }
    }
    return last
  }
}

test("the owner's own cube, turned as he liked, beside his keyboard: every side is taken once, and it is that cube", () => {
  // Any order: also the sides the other way round.
  const other = [...Array(6).keys()].reverse().flatMap((k) => REAL_SPOTS.slice(k * 6, k * 6 + 6))
  for (const pictures of [REAL_SPOTS, other]) {
    const scan = new ScanSession(), said: ScanEvent[] = []
    for (const [i, spots] of pictures.entries()) {
      const e = scan.follow(spots, W, H, i * 90)
      if (e.type !== 'none') said.push(e)
      if (e.type === 'known') break
    }
    assert.deepEqual(said.map((e) => e.type), ['side', 'side', 'side', 'side', 'side', 'known'])
    const end = said[5]
    assert.ok(end.type === 'known' && end.cube === REAL_CUBE)
    assert.deepEqual([...scan.names].sort(), [...FACES].sort())
  }
})

test('a lamp across half of each side: none is taken twice, none is thrown away, and it is the right cube', () => {
  const scan = new ScanSession(), said: ScanEvent[] = []
  for (const [i, spots] of LAMP_SPOTS.entries()) {
    const e = scan.follow(spots, W, H, LAMP_TIMES[i])
    if (e.type !== 'none') said.push(e)
    if (e.type === 'known') break
  }
  assert.deepEqual(said.map((e) => e.type), ['side', 'side', 'side', 'side', 'side', 'known'])
  const end = said[5]
  assert.ok(end.type === 'known' && end.cube === BRIGHT_CUBE)
})

test('the lamp creeps in over one side: every look is like the one before it, so it stays one side', () => {
  const scan = new ScanSession(), clear = LAMP_SPOTS.filter((spots) => spots.length === 9), side = clear[clear.length >> 1], left = Math.min(...side.map((b) => b.x)), wide = Math.max(...side.map((b) => b.x)) - left
  let now = 0
  for (let step = 0; step <= 20; step++) for (let look = 0; look < 5; look++) {
    // More of it at one edge than at the other, as a lamp does.
    const lit = side.map((b) => { const shine = (step / 20) * 0.92 * ((b.x - left) / wide); return { ...b, light: b.light.map((v) => Math.min(1, v * 0.5 * (1 - shine) + shine)) as unknown as Light } })
    scan.follow(lit, W, H, now += 90)
  }
  assert.equal(scan.count, 1)
})

test('any order, any way up, and nothing between the sides: the cube is known with the sixth', () => {
  LAMPS.forEach((lamp, n) => {
    for (let seed = 1; seed <= 3; seed++) {
      const t = new Table(seed + n * 10, lamp), cube = turnAll(SOLVED, scrambleTurns(30, t.rng))
      const order = [...FACES].sort(() => t.rng() - 0.5)
      for (const [i, f] of order.entries()) {
        const e = t.show(cube, f, 8, { mark: true })
        if (i === 5) { assert.ok(e.type === 'known' && e.cube === cube, `seed ${seed}: ${e.type}`); continue }
        assert.deepEqual(e, { type: 'side', count: i + 1 }, `seed ${seed} ${f}`)
        assert.equal(t.scan.wanted, ASK_ORDER.find((x) => !t.scan.names.includes(x)))
      }
    }
  })
})

test('other colours opposite each other: believed when two sides at once look like it too, or else a side was misread', () => {
  // On this cube blue is under white and yellow is behind.
  const ODD: Record<Face, Face> = { U: 'U', R: 'R', F: 'F', D: 'B', L: 'L', B: 'D' }
  for (const [seed, seen, says] of [[1, true, true], [2, true, true], [1, false, false], [2, false, false]] as const) {
    const t = new Table(seed, LAMPS[0]), cube = turnAll(SOLVED, scrambleTurns(30, t.rng)), odd = [...cube].map((f) => ODD[f as Face]).join('')
    // Before that two sides at a time, never long enough to be read: of this cube, or of another.
    const other = turnAll(SOLVED, scrambleTurns(30, t.rng))
    for (let i = 0; i < 14; i++) { t.look(seen ? odd : other, () => poseAt(i % 2 ? 35 : -35, i * 50 + 30, 0, [0, 0, 10]), 1); t.now += 1600 }
    assert.equal(t.scan.count, 0)
    const e = FACES.map((f) => t.show(odd, f, 8, { mark: true })).pop()!
    assert.equal(e.type === 'known', says, `seed ${seed}: ${e.type}`)
    if (e.type !== 'known') continue
    assert.equal(e.layout.D, 'B')
    // Which side is called the front is free: side by side the same colours.
    const sidesOf = (s: string): string[] => FACES.map((_, k) => s[k * 9 + 4] + [...s.slice(k * 9, k * 9 + 9)].sort().join('')).sort()
    assert.deepEqual(sidesOf([...e.cube].map((f) => e.layout[f as Face]).join('')), sidesOf(odd))
  }
})

test('with the white side in, each side is named as it comes', () => {
  LAMPS.forEach((lamp, n) => {
    const t = new Table(40 + n, lamp), cube = turnAll(SOLVED, scrambleTurns(30, t.rng))
    for (const [i, f] of ASK_ORDER.slice(0, 5).entries()) {
      t.show(cube, f, 7)
      assert.deepEqual(t.scan.names, ASK_ORDER.slice(0, i + 1))
    }
  })
})

test('an empty room, a keyboard and a side shown for a blink teach it nothing; a side shown twice counts once', () => {
  const t = new Table(5, LAMPS[0]), cube = turnAll(SOLVED, scrambleTurns(30, t.rng))
  t.look(cube, () => poseAt(0, 0, 0, [0, 0, 10]), 10, { empty: true })
  const keys: Blob[] = Array.from({ length: 40 }, (_, i) => ({ x: 20 + (i % 10) * 14, y: 180 + Math.floor(i / 10) * 14, area: 110, xx: 9, xy: 0, yy: 9, light: [0.05, 0.05, 0.05] }))
  for (let i = 0; i < 30; i++) assert.equal(t.scan.follow(keys, W, H, t.now += 90).type, 'none')
  for (const f of FACES) assert.equal(t.show(cube, f, 2).type, 'none')
  assert.equal(t.scan.count, 0)
  assert.equal(t.show(cube, 'R', 8).type, 'side')
  assert.ok(t.scan.grid?.done)
  assert.equal(t.show(cube, 'R', 20).type, 'none')
  assert.equal(t.scan.count, 1)
})

test('a finger half over a sticker: that one stays dark, help is offered once, and the side is in when it has moved on', () => {
  const t = new Table(12, LAMPS[0]), cube = turnAll(SOLVED, scrambleTurns(20, t.rng))
  const p = poseAt(0, 0, 0, [0, 0, 10]), u = lens.f / 10
  const finger = [{ x: lens.cx + u * 1.5, y: lens.cy + u * 1.4, rx: u * 0.6, ry: u * 0.6 }]
  t.look(cube, () => p, 60, { fingers: finger })
  assert.deepEqual(t.said.map((e) => e.type), ['tilt'])
  assert.equal(t.scan.grid!.lit.filter((x) => !x).length, 2, 'the hidden one, and the middle waits for it')
  assert.equal(t.look(cube, () => p, 6).type, 'side')
})

test('a nearly solved cube fits several: straight sides alone never settle it, two sides at once do', () => {
  let asked = 0
  for (let seed = 1; seed <= 5; seed++) {
    const t = new Table(seed, LAMPS[0]), cube = turnAll(SOLVED, scrambleTurns(1 + (seed % 3), t.rng))
    for (const f of FACES) t.show(cube, f, 8)
    let e = t.said[t.said.length - 1]
    if (e.type === 'ask') {
      asked++
      for (let i = 0; i < 48 && e.type !== 'known'; i++) e = t.look(cube, () => poseAt(i < 24 ? 35 : -35, i * 15, 0, [0, 0, 10]), 1)
    }
    assert.ok(e.type === 'known' && e.cube === cube, `seed ${seed}: ${e.type}`)
  }
  assert.ok(asked >= 3, `${asked}`)
})

test('two stickers swapped by hand: two sides are wanted again, then all of it; never some other cube', () => {
  const t = new Table(2, LAMPS[0]), s = [...turnAll(SOLVED, scrambleTurns(30, t.rng))]
  const a = 11, b = [27, 28, 29, 30].find((i) => s[i] !== s[a])!
  ;[s[a], s[b]] = [s[b], s[a]]
  const spoiled = s.join('')
  assert.notEqual(cubeProblem(spoiled), null)
  for (let round = 0; round < 3; round++) for (const f of FACES) if (t.said[t.said.length - 1]?.type !== 'restart') t.show(spoiled, f, 34)
  const said = t.said.map((e) => e.type)
  assert.ok(!said.includes('known'))
  assert.equal(said.filter((x) => x === 'redo').length, 2)
  assert.equal(said[said.length - 1], 'restart')
  assert.equal(t.scan.count, 0)
})

test('the cube was turned between two sides: the older look at that side gives way', () => {
  const t = new Table(7, LAMPS[0]), before = turnAll(SOLVED, scrambleTurns(30, t.rng)), after = turnAll(before, ['R', 'U'])
  t.show(before, 'F', 8)
  let e: ScanEvent = { type: 'none' }
  for (const f of ['R', 'U', 'B', 'D', 'L', 'F'] as Face[]) e = t.show(after, f, 8)
  assert.ok(e.type === 'known' && e.cube === after, e.type)
})
