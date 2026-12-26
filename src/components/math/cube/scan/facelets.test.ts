import { test } from 'node:test'
import assert from 'node:assert/strict'
import { CUBE_COLORS, FACES, type Face } from '../../../../config/cube/cubeColors.ts'
import { SOLVED, scrambleTurns, turnAll } from '../cubeModel.ts'
import { seededRng } from '../seededRng.ts'
import { assemble } from './assemble.ts'
import {
  LINES_NEEDED, STILL, assignCheapest, findSide, isSameSide, labOf, linesFound, movedBy, readSides, sampleSide, turnSide, type Light, type SideSample,
} from './facelets.ts'
import { DAYLIGHT, OLD_BULB, WARM_LAMP, fakePhoto, type Lighting } from './fakePhoto.ts'

const scan = (seed: number, light: Lighting) => {
  const rng = seededRng(seed)
  const cube = turnAll(SOLVED, scrambleTurns(30, rng))
  const shown = FACES.map((_, f) => turnSide([...cube.slice(f * 9, f * 9 + 9)] as Face[], Math.floor(rng() * 4)))
  // Each side is held a little differently from the lamp.
  const photos = shown.map((s) => fakePhoto(s, { ...light, tint: light.tint.map((t) => t * (0.75 + rng() * 0.25)) as unknown as Light, tilt: (rng() - 0.5) * 8 }, rng))
  return { cube, shown, photos, samples: photos.map((p) => sampleSide(p)) }
}
/** One sticker at a time against the printed colours: what a simple scanner does. */
const alone = (l: Light): Face => {
  const lab = labOf(l)
  const lin = (hex: string) => [1, 3, 5].map((i) => (parseInt(hex.slice(i, i + 2), 16) / 255) ** 2.2) as unknown as Light
  return FACES.reduce((b, c) => (Math.hypot(...labOf(lin(CUBE_COLORS[c].hex)).map((v, i) => v - lab[i])) < Math.hypot(...labOf(lin(CUBE_COLORS[b].hex)).map((v, i) => v - lab[i])) ? c : b))
}

test('daylight, a warm lamp and an old bulb: every sticker right, and the cube comes back', () => {
  for (const light of [DAYLIGHT, WARM_LAMP, OLD_BULB]) for (let seed = 1; seed <= 15; seed++) {
    const { cube, shown, samples } = scan(seed, light)
    const read = readSides(samples)
    assert.deepEqual(read.map((r) => r.colors.join('')), shown.map((s) => s.join('')), `seed ${seed}`)
    assert.deepEqual(assemble(read), [cube])
  }
})

test('nine of each beats one at a time, on red and orange under a lamp', () => {
  let together = 0, single = 0, of = 0
  for (let seed = 1; seed <= 10; seed++) {
    const { shown, samples } = scan(seed, OLD_BULB)
    const read = readSides(samples)
    shown.forEach((side, s) => side.forEach((c, i) => {
      if (c !== 'R' && c !== 'L') return
      of++
      if (read[s].colors[i] === c) together++
      if (alone(samples[s][i]) === c) single++
    }))
  }
  assert.equal(together, of)
  assert.ok(single < of * 0.8, `one at a time already gets ${single} of ${of}: the lamp is too kind to prove anything`)
})

test('exactly nine of each, whatever comes in; and a close call is a doubt', () => {
  const { samples } = scan(3, DAYLIGHT)
  // A glare halfway between red and orange.
  const spoiled = samples.map((s) => [...s]) as Light[][]
  const read = readSides(samples)
  const s = read.findIndex((r) => r.colors.some((c, i) => i !== 4 && c === 'R')), i = read[s].colors.findIndex((c, k) => k !== 4 && c === 'R')
  const orange = samples[read.findIndex((r) => r.centre === 'L')][4], red = samples[read.findIndex((r) => r.centre === 'R')][4]
  spoiled[s][i] = red.map((v, c) => (v + orange[c]) / 2) as unknown as Light
  const again = readSides(spoiled as SideSample[])
  const all = again.flatMap((r) => r.colors)
  for (const c of FACES) assert.equal(all.filter((x) => x === c).length, 9)
  assert.ok(again[s].doubt[i] > read[s].doubt[i] + 0.3, `${read[s].doubt[i]} → ${again[s].doubt[i]}`)
  assert.equal(again[s].doubt[4], 0, 'a centre is never in doubt')
})

test('a cube is told from a wall or a face by its lines', () => {
  const rng = seededRng(2)
  for (const light of [DAYLIGHT, WARM_LAMP]) for (let seed = 1; seed <= 10; seed++) {
    for (const photo of scan(seed, light).photos) assert.ok(linesFound(photo) >= LINES_NEEDED, `${linesFound(photo)} lines`)
  }
  const plain = { width: 90, height: 90, data: Uint8ClampedArray.from({ length: 90 * 90 * 4 }, () => 150 + rng() * 14) }
  const slope = { width: 90, height: 90, data: Uint8ClampedArray.from({ length: 90 * 90 * 4 }, (_, k) => 90 + ((k >> 2) % 90)) }
  assert.ok(linesFound(plain) < 3)
  assert.ok(linesFound(slope) < 3)
})

/** A side held off the square: `size` of it, moved by parts of it, on a grey wall. */
const heldOff = (side: Face[], size: number, dx: number, dy: number, rng: () => number) => {
  const W = 124, whole = W / 1.3, n = Math.round(whole * size), photo = fakePhoto(side, WARM_LAMP, rng, n)
  const data = Uint8ClampedArray.from({ length: W * W * 4 }, () => 150 + rng() * 14)
  const x0 = Math.round((W - n) / 2 + dx * whole), y0 = Math.round((W - n) / 2 + dy * whole)
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) for (let c = 0; c < 4; c++) {
    if (y + y0 >= 0 && y + y0 < W && x + x0 >= 0 && x + x0 < W) data[((y + y0) * W + x + x0) * 4 + c] = photo.data[(y * n + x) * 4 + c]
  }
  return { data, width: W, height: W, guide: 1 / 1.3 }
}
test('a side held beside the square, too far off or too close is found where it is, with the right stickers', () => {
  const rng = seededRng(6)
  let missed = 0
  for (const size of [0.8, 0.9, 1, 1.1]) for (const [dx, dy] of [[0, 0], [0.09, 0], [-0.08, 0.08], [0.05, -0.1]]) for (let seed = 1; seed <= 3; seed++) {
    const { shown } = scan(seed, WARM_LAMP)
    const px = heldOff(shown[seed], size, dx, dy, rng), got = findSide(px)
    assert.ok(got.lines >= LINES_NEEDED, `${size} ${dx} ${dy}: ${got.lines} lines`)
    assert.ok(movedBy(got.sample, sampleSide(fakePhoto(shown[seed], WARM_LAMP, rng))) < 25, `${size} ${dx} ${dy}: another sticker`)
    if (linesFound(px) < LINES_NEEDED) missed++
  }
  assert.ok(missed > 8, 'the square alone already finds them: nothing is proved')
  const wall = { width: 124, height: 124, guide: 1 / 1.3, data: Uint8ClampedArray.from({ length: 124 * 124 * 4 }, () => 150 + rng() * 14) }
  assert.ok(findSide(wall).lines < 3)
})

test('held still, shown twice, shown another way up', () => {
  const rng = seededRng(4)
  const { shown } = scan(4, DAYLIGHT)
  const at = (side: Face[], q = 0) => sampleSide(fakePhoto(turnSide(side, q), DAYLIGHT, rng))
  assert.ok(movedBy(at(shown[0]), at(shown[0])) < STILL)
  assert.ok(movedBy(at(shown[0]), at(shown[1])) > STILL)
  assert.ok(isSameSide(at(shown[0]), at(shown[0], 1)))
  assert.ok(!isSameSide(at(shown[0]), at(shown[1])))
})

test('the sharing out is the cheapest there is', () => {
  const rng = seededRng(8)
  for (let k = 0; k < 20; k++) {
    const cost = Array.from({ length: 5 }, () => Array.from({ length: 5 }, () => rng()))
    const all = (left: number[], row = 0): number => (left.length ? Math.min(...left.map((j) => cost[row][j] + all(left.filter((x) => x !== j), row + 1))) : 0)
    const got = assignCheapest(cost)
    assert.equal(new Set(got).size, 5)
    assert.ok(Math.abs(got.reduce((s, j, i) => s + cost[i][j], 0) - all([0, 1, 2, 3, 4])) < 1e-9)
  }
})
