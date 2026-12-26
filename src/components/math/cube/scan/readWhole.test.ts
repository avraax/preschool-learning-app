import { test } from 'node:test'
import assert from 'node:assert/strict'
import { FACES, type Face } from '../../../../config/cube/cubeColors.ts'
import { CORNER_SLOTS, EDGE_SLOTS, SOLVED, cubeProblem, scrambleTurns, slotFacelet, turnAll } from '../cubeModel.ts'
import { seededRng } from '../seededRng.ts'
import { assemble } from './assemble.ts'
import { readSides, sampleSide, turnSide, type Light, type SideSample } from './facelets.ts'
import { DAYLIGHT, WARM_LAMP, fakePhoto, type Lighting } from './fakePhoto.ts'
import { readWhole } from './readWhole.ts'
import { SURE_MARGIN, judgeSides } from './scanSession.ts'

/** A REAL cube before a laptop camera in a warm room (2026-12-26): nine linear colours a side, no picture. */
const REAL: SideSample[] = [[[0.604,0.434,0.386],[0.413,0.065,0.082],[0.072,0.13,0.27],[0.112,0.332,0.109],[0.672,0.631,0.034],[0.644,0.604,0.048],[0.558,0.319,0.376],[0.847,0.896,0.497],[0.578,0.397,0.539]],
  [[0.12,0.212,0.063],[0.485,0.122,0.004],[0.056,0.212,0.03],[0.515,0.191,0.053],[0.105,0.235,0.503],[0.68,0.708,0.644],[0.361,0.181,0.06],[0.708,0.723,0.61],[0.067,0.242,0.042]],
  [[0.045,0.095,0.275],[0.044,0.184,0.033],[0.429,0.332,0.003],[0.413,0.105,0.13],[0.479,0.521,0.565],[0.578,0.597,0.527],[0.386,0.056,0.078],[0.533,0.238,0.051],[0.591,0.604,0.479]],
  [[0.651,0.386,0.003],[0.038,0.076,0.262],[0.445,0.024,0.033],[0.109,0.227,0.04],[0.095,0.223,0.045],[0.651,0.445,0.001],[0.105,0.184,0.366],[0.723,0.296,0.041],[0.815,0.791,0.68]],
  [[0.591,0.127,0.06],[0.591,0.309,0.016],[0.638,0.168,0.361],[0.672,0.527,0.407],[0.584,0.138,0.002],[0.423,0.018,0.019],[0.68,0.287,0.042],[0.565,0.235,0.22],[0.784,0.723,0.521]],
  [[0.597,0.445,0.044],[0.04,0.093,0.402],[0.209,0.266,0.283],[0.034,0.107,0.319],[0.451,0.051,0.054],[0.07,0.22,0.047],[0.753,0.701,0.093],[0.242,0.423,0.716],[0.175,0.342,0.597]]]

test('the first real cube: colour alone gets no cube, the pieces get the right one, and surely', () => {
  assert.deepEqual(assemble(readSides(REAL)), [])
  const got = judgeSides(REAL)
  assert.deepEqual(got.cubes, ['DUUFULBRRFFBBRBDBDRDUBFLDFBBDRRDDUFRLRUDLRLULLLFUBLFUF'])
  assert.ok(readWhole(REAL)!.margin > SURE_MARGIN * 1.4)
})

/** Glare: some of a pink lamp on top of a sticker. */
function spoiled(seed: number, light: Lighting, spots: number) {
  const rng = seededRng(seed)
  const cube = turnAll(SOLVED, scrambleTurns(30, rng))
  const sides = FACES.map((_, f) => sampleSide(fakePhoto(turnSide([...cube.slice(f * 9, f * 9 + 9)] as Face[], Math.floor(rng() * 4)),
    { ...light, tint: light.tint.map((t) => t * (0.7 + rng() * 0.3)) as unknown as Light, tilt: (rng() - 0.5) * 8 }, rng)).map((l) => [...l]))
  for (let i = 0; i < spots; i++) {
    const a = 0.15 + rng() * 0.5, side = sides[Math.floor(rng() * 6)], j = Math.floor(rng() * 9)
    const glare = [0.7 + rng() * 0.2, 0.3 + rng() * 0.4, 0.3 + rng() * 0.4]
    if (j !== 4) side[j] = side[j].map((v, c) => v * (1 - a) + glare[c] * a)
  }
  return { cube, sides: sides as unknown as SideSample[] }
}

test('a corner twisted by hand, or an edge flipped, is never mended into some other cube', () => {
  for (const [slots, name] of [[CORNER_SLOTS, 'corner'], [EDGE_SLOTS, 'edge']] as const) for (let seed = 1; seed <= 8; seed++) {
    const rng = seededRng(seed * 31), slot = slots[seed % slots.length]
    const cube = [...turnAll(SOLVED, scrambleTurns(30, rng))] as Face[]
    const at = slot.map((f) => slotFacelet(slot, f)), was = at.map((i) => cube[i])
    at.forEach((i, j) => { cube[i] = was[(j + 1) % at.length] })
    const sides = FACES.map((_, f) => sampleSide(fakePhoto(turnSide(cube.slice(f * 9, f * 9 + 9), Math.floor(rng() * 4)), DAYLIGHT, rng)))
    assert.deepEqual(judgeSides(sides).cubes, [], `${name} ${seed}`)
  }
})

test('with glare on ten stickers most cubes are still found, and what it is sure of is NEVER another cube', () => {
  let alone = 0, right = 0, n = 0
  for (const light of [DAYLIGHT, WARM_LAMP]) for (let seed = 1; seed <= 14; seed++) {
    const { cube, sides } = spoiled(seed * 13, light, 10)
    n++
    if (assemble(readSides(sides)).includes(cube)) alone++
    const whole = readWhole(sides)
    if (whole?.cube) assert.equal(cubeProblem(whole.cube), null)
    if (whole && assemble(whole.read).includes(cube)) right++
    const { cubes } = judgeSides(sides)
    assert.ok(cubes.length === 0 || cubes.includes(cube), `seed ${seed}: sure of the wrong cube`)
  }
  assert.ok(right >= n * 0.7 && alone < n * 0.5, `${alone} alone, ${right} together, of ${n}`)
})
