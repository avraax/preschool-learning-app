import { test } from 'node:test'
import assert from 'node:assert/strict'
import { FACES, type Face } from '../../../../config/cube/cubeColors.ts'
import { ALL_HOLDS, SOLVED, cubeProblem, heldFaces, invertTurn, scrambleTurns, turnAll, turnCube, turnQuarters, type CubeState, type Hold, type Turn } from '../cubeModel.ts'
import { seededRng } from '../seededRng.ts'
import { shortSolve } from '../shortSolve.ts'
import { sideWithUp, upFor } from './assemble.ts'
import { sampleSide, turnSide } from './facelets.ts'
import { DAYLIGHT, WARM_LAMP, fakePhoto, type Lighting } from './fakePhoto.ts'
import { ScanSession, readSideAgain, type ScanEvent } from './scanSession.ts'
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
    this.scan.feed(room, this.now += 120)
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

test('a sticker that cannot be read: a best guess with that sticker marked, not a wrong cube', () => {
  let marked = 0
  for (let seed = 1; seed <= 6; seed++) {
    const t = new Table(seed, DAYLIGHT)
    const cube = turnAll(SOLVED, scrambleTurns(30, t.rng))
    // Two stickers of different colours changed places: no cube looks like this.
    const a = 9 + (seed % 4), b = 27 + (seed % 3)
    if (cube[a] === cube[b]) continue
    const s = [...cube]; [s[a], s[b]] = [s[b], s[a]]
    const spoiled = s.join('')
    assert.notEqual(cubeProblem(spoiled), null)
    const e = FACES.map((f) => t.show(cells(spoiled, f))).pop()!
    assert.equal(e.type, 'unclear')
    if (e.type !== 'unclear') continue
    marked++
    assert.equal([...e.painted].filter((c, i) => c === spoiled[i]).length, 54, 'the sides lie the right way round')
    assert.ok(e.unsure.size >= 4 && e.unsure.size <= 12)
  }
  assert.ok(marked >= 3)
})

test('one side shown again mends that side and no other; another side is not taken for it', () => {
  const rng = seededRng(5)
  const cube = turnAll(SOLVED, scrambleTurns(30, rng))
  const photo = (colors: Face[]) => sampleSide(fakePhoto(colors, WARM_LAMP, rng))
  for (const side of FACES) {
    const spoiled = cells(cube, side)
    spoiled[0] = FACES.find((f) => f !== spoiled[0])!
    const sides = FACES.map((f) => photo(f === side ? spoiled : cells(cube, f)))
    const got = readSideAgain(sides, side, photo(sideWithUp(cube, side, upFor(side))))
    assert.ok(got, `${side}: not recognised`)
    assert.deepEqual(got.places.map((p, i) => cube[p] === got.colors[i]), Array(9).fill(true))
    assert.ok(got.places.every((p) => FACES[Math.floor(p / 9)] === side))
    assert.equal(got.sides.filter((s, i) => s !== sides[i]).length, 1)
    const other = FACES[(FACES.indexOf(side) + 1) % 6]
    assert.equal(readSideAgain(sides, side, photo(cells(cube, other))), null)
  }
})

test('a side that was not wanted is forgotten, and says nothing more until it is taken away', () => {
  const rng = seededRng(9), scan = new ScanSession(), photo = () => fakePhoto(cells(turnAll(SOLVED, ['R', 'U']), 'F'), DAYLIGHT, rng)
  let now = 0
  const look = (n: number) => Array.from({ length: n }, () => scan.feed(photo(), now += 120).type).filter((t) => t !== 'none')
  assert.deepEqual(look(10), ['side'])
  scan.drop()
  assert.deepEqual(look(40), [])
  scan.feed(room, now += 120)
  assert.deepEqual(look(10), ['side'])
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
