import { test } from 'node:test'
import assert from 'node:assert/strict'
import { FACES, type Face } from '../../../../config/cube/cubeColors.ts'
import { ALL_HOLDS, SOLVED, cubeProblem, heldFaces, invertTurn, scrambleTurns, turnAll, turnCube, turnQuarters, type CubeState, type Hold, type Turn } from '../cubeModel.ts'
import { seededRng } from '../seededRng.ts'
import { shortSolve } from '../shortSolve.ts'
import { sideWithUp } from './assemble.ts'
import { turnSide, type Pixels } from './facelets.ts'
import { DAYLIGHT, OLD_BULB, WARM_LAMP, fakePhoto, type Lighting } from './fakePhoto.ts'
import { ASK_ORDER, ScanSession, type ScanEvent } from './scanSession.ts'
import { TurnWatcher, sideToWatch, type WatchEvent } from './watchTurn.ts'

const cells = (cube: CubeState, f: Face) => [...cube.slice(FACES.indexOf(f) * 9, FACES.indexOf(f) * 9 + 9)] as Face[]
/** An empty room: no lines anywhere. */
const room = { width: 90, height: 90, data: new Uint8ClampedArray(90 * 90 * 4).fill(150) }

class Table {
  now = 0
  readonly scan = new ScanSession()
  readonly rng: () => number
  readonly light: Lighting
  constructor(seed: number, light: Lighting) { this.rng = seededRng(seed); this.light = light }
  /** Hold a side up for a second, then take it away. */
  show(colors: Face[], ms = 1000): ScanEvent {
    let said: ScanEvent = { type: 'none' }
    const light = { ...this.light, tint: this.light.tint.map((t) => t * (0.8 + this.rng() * 0.2)) as unknown as Lighting['tint'], tilt: (this.rng() - 0.5) * 6 }
    for (const end = this.now + ms; this.now < end; this.now += 120) {
      const e = this.scan.feed(fakePhoto(colors, light, this.rng), this.now)
      if (e.type !== 'none') said = e
    }
    for (let i = 0; i < 3; i++) this.scan.feed(room, this.now += 120)
    return said
  }
}

test('six sides held up in any order become the cube, in daylight and under a lamp', () => {
  for (const light of [DAYLIGHT, WARM_LAMP]) for (let seed = 1; seed <= 4; seed++) {
    const t = new Table(seed, light)
    const cube = turnAll(SOLVED, scrambleTurns(30, t.rng))
    const order = [...FACES].sort(() => t.rng() - 0.5)
    const said = order.map((f) => t.show(turnSide(cells(cube, f), Math.floor(t.rng() * 4))))
    assert.deepEqual(said.slice(0, 5).map((e) => e.type), Array(5).fill('side'), `seed ${seed}`)
    const end = said[5]
    assert.ok(end.type === 'known' && end.cube === cube, `seed ${seed}: ${end.type}`)
  }
})

test('nothing is taken from an empty room, a side in motion, or one shown for a blink; a side shown twice counts once', () => {
  const t = new Table(5, DAYLIGHT)
  const cube = turnAll(SOLVED, scrambleTurns(30, t.rng))
  for (let i = 0; i < 20; i++) assert.equal(t.scan.feed(room, t.now += 120).type, 'none')
  for (let i = 0; i < 20; i++) assert.equal(t.scan.feed(fakePhoto(cells(cube, FACES[i % 6]), DAYLIGHT, t.rng), t.now += 120).type, 'none')
  t.scan.feed(room, t.now += 120)
  assert.equal(t.show(cells(cube, 'U'), 360).type, 'none')
  assert.equal(t.show(cells(cube, 'U'), 3000).type, 'side')
  assert.equal(t.scan.sides.length, 1, 'held for three seconds: still one side')
  assert.equal(t.show(turnSide(cells(cube, 'U'), 1)).type, 'again')
  assert.equal(t.scan.sides.length, 1)
})

test('a nearly solved cube: it asks for a side the right way up until it knows, and never guesses', () => {
  let asked = 0
  for (let seed = 1; seed <= 8; seed++) {
    const t = new Table(seed, DAYLIGHT)
    const cube = turnAll(SOLVED, scrambleTurns(1 + (seed % 3), t.rng))
    let e = FACES.map((f) => t.show(turnSide(cells(cube, f), Math.floor(t.rng() * 4)))).pop()!
    for (let n = 0; e.type === 'ask'; n++) {
      assert.ok(n < 5)
      asked++
      // The wrong side first: it asks for the same one again.
      const other = FACES.find((f) => f !== (e as { side: Face }).side)!
      if (n === 0 && t.show(sideWithUp(cube, other, other === 'U' || other === 'D' ? 'F' : 'U')).type === 'known') continue
      e = t.show(sideWithUp(cube, e.side, e.up))
    }
    assert.ok(e.type === 'known' && e.cube === cube, `seed ${seed}: ${e.type}`)
  }
  assert.ok(asked > 4)
})

test('two stickers swapped by hand: two sides are asked for again, then all of it; never a wrong cube', () => {
  let tried = 0
  for (let seed = 1; seed <= 4; seed++) {
    const t = new Table(seed, DAYLIGHT)
    const cube = turnAll(SOLVED, scrambleTurns(30, t.rng))
    const a = 9 + (seed % 4), b = 27 + (seed % 3)
    if (cube[a] === cube[b]) continue
    const s = [...cube]; [s[a], s[b]] = [s[b], s[a]]
    const spoiled = s.join('')
    assert.notEqual(cubeProblem(spoiled), null)
    let e = FACES.map((f) => t.show(cells(spoiled, f))).pop()!
    let redone = 0
    for (; e.type === 'redo'; redone++) {
      assert.deepEqual(t.scan.wanted, { side: e.side })
      e = t.show(cells(spoiled, e.side))
    }
    assert.equal(redone, 2)
    assert.equal(e.type, 'restart')
    assert.equal(t.scan.sides.length, 0)
    assert.deepEqual(t.scan.wanted, { side: 'U' })
    tried++
  }
  assert.ok(tried >= 2)
})

test('three stickers read wrong: that very side is asked for again, and then the cube is known', () => {
  for (let seed = 1; seed <= 6; seed++) {
    const t = new Table(seed, seed % 2 ? DAYLIGHT : WARM_LAMP)
    const cube = turnAll(SOLVED, scrambleTurns(30, t.rng))
    const bad = FACES[seed % 6], held = cells(cube, bad)
    for (const i of [0, 1, 3]) held[i] = FACES.find((f) => f !== held[i] && f !== bad)!
    let e = FACES.map((f) => t.show(f === bad ? held : cells(cube, f))).pop()!
    if (e.type === 'redo') {
      assert.equal(e.side, bad, `seed ${seed}`)
      e = t.show(cells(cube, e.side))
    }
    assert.ok(e.type === 'known' && e.cube === cube, `seed ${seed}: ${e.type}`)
  }
})

/** The same picture with a lamp in one sticker, or a finger half over it. */
const spoil = (px: Pixels, cell: number, part: number): Pixels => {
  const data = Uint8ClampedArray.from(px.data), unit = px.width / 3
  for (let y = 0; y < unit * part; y++) for (let x = 0; x < unit * 0.7; x++) {
    const at = (Math.floor(Math.floor(cell / 3) * unit + unit * 0.15 + y) * px.width + Math.floor((cell % 3) * unit + unit * 0.15 + x)) * 4
    data[at] = data[at + 1] = data[at + 2] = 250
  }
  return { ...px, data }
}
test('a glint in a sticker: that one stays dark, help is offered, and nothing is taken until it is gone', () => {
  const rng = seededRng(12), scan = new ScanSession(), side = cells(turnAll(SOLVED, scrambleTurns(20, rng)), 'F')
  const cell = side.findIndex((c, i) => i !== 4 && c !== 'U')
  let now = 0
  const look = (n: number, part: number) => Array.from({ length: n }, () => {
    const px = fakePhoto(side, DAYLIGHT, rng)
    return scan.feed(part ? spoil(px, cell, part) : px, now += 120).type
  }).filter((t) => t !== 'none')
  assert.deepEqual(look(20, 0.35), [])
  assert.deepEqual(scan.lit.map((l, i) => l === (i !== cell)), Array(9).fill(true))
  assert.deepEqual(look(20, 0.35), ['tilt'], 'said once')
  assert.deepEqual(look(12, 0), ['side'])
  assert.ok(scan.lit.every(Boolean))
  assert.ok(scan.done, 'the screen can say that this one is in')
  for (let i = 0; i < 3; i++) scan.feed(room, now += 120)
  assert.ok(!scan.done)
})

test('the screen knows which sides it has, white first, and asks for the next one missing', () => {
  for (const light of [DAYLIGHT, WARM_LAMP, OLD_BULB]) for (let seed = 1; seed <= 4; seed++) {
    const t = new Table(seed, light), cube = turnAll(SOLVED, scrambleTurns(30, t.rng))
    const order = ['U', ...FACES.slice(1).sort(() => t.rng() - 0.5)] as Face[]
    for (let n = 0; n < 5; n++) {
      t.show(turnSide(cells(cube, order[n]), n % 4))
      assert.deepEqual(t.scan.names, order.slice(0, n + 1), `seed ${seed}`)
      assert.equal(t.scan.wanted!.side, ASK_ORDER.find((f) => !order.slice(0, n + 1).includes(f)))
    }
  }
  // Another side first, in plain daylight: not taken for the white one.
  for (const f of FACES) {
    const t = new Table(3, DAYLIGHT)
    t.show(cells(turnAll(SOLVED, scrambleTurns(30, t.rng)), f))
    assert.deepEqual(t.scan.names, [f])
  }
})

// ── Watching a turn ─────────────────────────────────────────────────────────────────────────────────

const hold: Hold = { up: 'U', front: 'F' }
function watch(cube: CubeState, turn: Turn, real: CubeState, light: Lighting, rng: () => number, ms = 900, h = hold, side?: Face): WatchEvent {
  const w = new TurnWatcher({ cube, turn, hold: h })
  const s = side ?? sideToWatch({ cube, turn, hold: h })!.side
  let said: WatchEvent = 'none'
  for (let now = 0; now < ms && said === 'none'; now += 120) said = w.feed(fakePhoto(sideWithUp(real, s, h.up), light, rng), now)
  return said
}

test('a turn is seen, the same turn the other way is told apart, and nothing is said before', () => {
  for (const light of [DAYLIGHT, WARM_LAMP]) {
    let done = 0, wrong = 0, tries = 0
    for (let seed = 1; seed <= 6; seed++) {
      const rng = seededRng(seed)
      const cube = turnAll(SOLVED, scrambleTurns(25, rng))
      for (const turn of ['R', "U'", 'L', 'D2', "B'"] as Turn[]) {
        if (!sideToWatch({ cube, turn, hold })?.back) continue
        tries++
        assert.equal(watch(cube, turn, cube, light, rng), 'none', `${turn} was not made yet`)
        const yes = watch(cube, turn, turnCube(cube, turn), light, rng)
        assert.ok(yes === 'done' || yes === 'none', `${seed} ${turn}: ${JSON.stringify(yes)}`)
        if (yes === 'done') done++
        if (turnQuarters(turn) === 2) continue
        const no = watch(cube, turn, turnCube(cube, invertTurn(turn)), light, rng)
        assert.notEqual(no, 'done', `${turn} the wrong way counted as right`)
        if (typeof no === 'object') { wrong++; assert.equal(no.wrong, invertTurn(turn)) }
      }
    }
    assert.ok(done > tries * 0.85, `seen ${done} of ${tries}`)
    assert.ok(wrong > tries * 0.5, `told apart ${wrong} of ${tries}`)
  }
})

test('a strange cube is "lost" after a while, never "done"; half of a half turn is only waited for', () => {
  const rng = seededRng(3)
  let lost = 0
  for (let seed = 1; seed <= 10; seed++) {
    const cube = turnAll(SOLVED, scrambleTurns(25, seededRng(seed))), other = turnAll(SOLVED, scrambleTurns(25, seededRng(seed + 100)))
    const e = watch(cube, 'R', other, DAYLIGHT, rng, 5000)
    assert.notEqual(e, 'done')
    if (e === 'lost') lost++
    assert.equal(watch(cube, 'R2', turnCube(cube, 'R'), DAYLIGHT, rng), 'none')
  }
  assert.ok(lost >= 8, `lost ${lost} of 10`)
})

test('the front is asked for, and the child still holds the cube the usual way: that is no strange cube', () => {
  let met = 0
  for (let seed = 1; seed <= 6; seed++) {
    const rng = seededRng(seed)
    const route = shortSolve(turnAll(SOLVED, scrambleTurns(25, rng)))
    let cube = turnAll(SOLVED, [...route.turns].reverse().map(invertTurn))
    for (const turn of route.turns) {
      const after = turnCube(cube, turn), target = sideToWatch({ cube, turn, hold: route.hold })
      if (target && !target.back) {
        met++
        const back = heldFaces(route.hold).B
        for (const real of [cube, after]) assert.equal(watch(cube, turn, real, DAYLIGHT, rng, 4000, route.hold, back), 'none')
        assert.equal(watch(cube, turn, after, DAYLIGHT, rng, 1500, route.hold), 'done')
      }
      cube = after
    }
  }
  assert.ok(met >= 3, `${met}`)
})

test('a turn the back cannot show asks for the front; with the chosen hold that is rare', () => {
  const cube = turnAll(SOLVED, scrambleTurns(25, seededRng(9)))
  assert.deepEqual(sideToWatch({ cube, turn: 'F', hold }), { side: 'F', back: false })
  assert.equal(sideToWatch({ cube, turn: 'R', hold })?.back, true)
  assert.equal(sideToWatch({ cube: SOLVED, turn: 'F', hold }), null, 'a plain side turned shows nothing')
  let front = 0, all = 0
  for (let seed = 1; seed <= 10; seed++) {
    let now = turnAll(SOLVED, scrambleTurns(25, seededRng(seed)))
    const route = shortSolve(now)
    for (const turn of route.turns) {
      all++
      if (!sideToWatch({ cube: now, turn, hold: route.hold })?.back) front++
      now = turnCube(now, turn)
    }
  }
  assert.ok(front < all * 0.25, `${front} of ${all} turns are out of the camera's sight`)
  assert.equal(ALL_HOLDS.length, 24)
})
