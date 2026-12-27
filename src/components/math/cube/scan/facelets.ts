/**
 * Reading sticker colours from a picture (cube PRD §4.5) — pure: pixels in, letters out.
 *
 * The picture is unmirrored. No sticker is named while the scan runs: one side alone cannot tell red from orange under a lamp. When all six are in, the 54 are
 * shared out together — exactly nine of each colour, anchored on the six centres.
 */
import { CUBE_COLORS, FACES, type Face } from '../../../../config/cube/cubeColors.ts'

export interface Pixels {
  data: ArrayLike<number>; width: number; height: number
}
/** Linear light, 0–1. */
export type Light = readonly [number, number, number]
/** Nine stickers as the camera sees them, in reading order; index 4 is the centre. */
export type SideSample = readonly Light[]

const toLinear = (v: number) => { const c = v / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4 }
export const LINEAR = Array.from({ length: 256 }, (_, i) => toLinear(i))
export const lumaOf = (l: Light) => 0.2126 * l[0] + 0.7152 * l[1] + 0.0722 * l[2]

export type Lab = readonly [number, number, number]
const f = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116)
export function labOf([r, g, b]: Light): Lab {
  const x = f((0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.9505)
  const y = f(0.2126 * r + 0.7152 * g + 0.0722 * b)
  const z = f((0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.089)
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)]
}
/** Colour counts for more than brightness: one side of the cube is always further from the lamp. */
export const apart = (a: Lab, b: Lab) => Math.hypot((a[0] - b[0]) * 0.55, a[1] - b[1], a[2] - b[2])

const median = (xs: number[]) => { xs.sort((a, b) => a - b); return xs[xs.length >> 1] }

const TURNED = [[0, 1, 2, 3, 4, 5, 6, 7, 8], [6, 3, 0, 7, 4, 1, 8, 5, 2], [8, 7, 6, 5, 4, 3, 2, 1, 0], [2, 5, 8, 1, 4, 7, 0, 3, 6]] as const
/** A side's nine stickers after the picture is turned `quarters` clockwise. */
export const turnSide = <T,>(side: readonly T[], quarters: number): T[] => TURNED[((quarters % 4) + 4) % 4].map((i) => side[i])

// ── All six together ────────────────────────────────────────────────────────────────────────────────

export const NOMINAL = Object.fromEntries(FACES.map((c) => {
  const hex = CUBE_COLORS[c].hex
  return [c, [1, 3, 5].map((i) => LINEAR[parseInt(hex.slice(i, i + 2), 16)]) as unknown as Light]
})) as Record<Face, Light>

const permutations = <T,>(xs: readonly T[]): T[][] =>
  (xs.length < 2 ? [[...xs]] : xs.flatMap((x, i) => permutations([...xs.slice(0, i), ...xs.slice(i + 1)]).map((p) => [x, ...p])))
const ORDERS = permutations(FACES)

/** Which centre is which colour, and the light they stand in: the one that makes one of them white. */
function readCentres(centres: readonly Light[]): Named { return namesOf(centres, 1)[0] }
interface Named { letters: Face[]; gain: Light; cost: number }
/** The likeliest ways to name six middles, the best first: a glare on blue once made it whiter than white (his try). */
function namesOf(centres: readonly Light[], most: number): Named[] {
  const best: Named[] = []
  const goal = Object.fromEntries(FACES.map((c) => [c, labOf(NOMINAL[c])])) as Record<Face, Lab>
  for (let w = 0; w < 6; w++) {
    const gain = centres[w].map((v, c) => NOMINAL.U[c] / Math.max(v, 0.004)) as unknown as Light
    const labs = centres.map((l) => labOf(l.map((v, c) => v * gain[c]) as unknown as Light))
    const table = labs.map((lab) => FACES.map((c) => apart(lab, goal[c])))
    for (const letters of ORDERS) {
      if (letters[w] !== 'U') continue
      const cost = letters.reduce((s, c, i) => s + table[i][FACES.indexOf(c)], 0)
      if (best.length === most && cost >= best[most - 1].cost) continue
      const same = best.findIndex((b) => b.letters === letters)
      if (same >= 0) { if (best[same].cost <= cost) continue; best.splice(same, 1) }
      best.push({ cost, letters, gain })
      best.sort((a, b) => a.cost - b.cost)
      if (best.length > most) best.pop()
    }
  }
  return best
}

/** How unlike the six colours these six middles are. */
export const centresCost = (centres: readonly Light[]): number => readCentres(centres).cost

/**
 * The sides shown SO FAR, by their middles, so the screen can say which are still wanted. A white one tells
 * what the lamp does; without it the light is taken to be plain. A new side may change an older answer.
 */
export function nameCentres(centres: readonly Light[]): Face[] {
  if (centres.length === 6) return readCentres(centres).letters
  const goal = FACES.map((c) => labOf(NOMINAL[c]))
  let best = { cost: Infinity, letters: [] as Face[] }
  for (let w = -1; w < centres.length; w++) {
    const bright = 0.8 / Math.max(0.05, ...centres.flat())
    const gain = [0, 1, 2].map((c) => (w < 0 ? bright : NOMINAL.U[c] / Math.max(centres[w][c], 0.004)))
    // Yellow would pass for white under a lamp no house has.
    const logs = gain.map(Math.log), tint = Math.max(...logs) - Math.min(...logs)
    const table = centres.map((l) => { const lab = labOf(l.map((v, c) => v * gain[c]) as unknown as Light); return goal.map((g) => apart(lab, g)) })
    const deal = (i: number, used: number, cost: number, letters: Face[]): void => {
      if (cost >= best.cost) return
      if (i === centres.length) { best = { cost, letters }; return }
      for (let k = 0; k < 6; k++) if (!(used & (1 << k)) && (i !== w || k === 0)) deal(i + 1, used | (1 << k), cost + table[i][k], [...letters, FACES[k]])
    }
    deal(0, 0, w < 0 ? 0 : tint * 8 + Math.max(0, tint - 1.8) * 40, [])
  }
  return best.letters
}

/** Cheapest way to give each row its own column (Hungarian, O(n³); n is 48). */
export function assignCheapest(cost: readonly (readonly number[])[]): number[] {
  const n = cost.length
  const u = new Array<number>(n + 1).fill(0), v = new Array<number>(n + 1).fill(0)
  const match = new Array<number>(n + 1).fill(0), way = new Array<number>(n + 1).fill(0)
  for (let i = 1; i <= n; i++) {
    match[0] = i
    let j0 = 0
    const min = new Array<number>(n + 1).fill(Infinity), used = new Array<boolean>(n + 1).fill(false)
    do {
      used[j0] = true
      const i0 = match[j0]
      let delta = Infinity, j1 = 0
      for (let j = 1; j <= n; j++) {
        if (used[j]) continue
        const c = cost[i0 - 1][j - 1] - u[i0] - v[j]
        if (c < min[j]) { min[j] = c; way[j] = j0 }
        if (min[j] < delta) { delta = min[j]; j1 = j }
      }
      for (let j = 0; j <= n; j++) {
        if (used[j]) { u[match[j]] += delta; v[j] -= delta } else min[j] -= delta
      }
      j0 = j1
    } while (match[j0] !== 0)
    do { const j1 = way[j0]; match[j0] = match[j1]; j0 = j1 } while (j0)
  }
  const out = new Array<number>(n)
  for (let j = 1; j <= n; j++) out[match[j] - 1] = j - 1
  return out
}

export interface ReadSide {
  centre: Face
  /** As the camera saw it, in reading order; still unturned. */
  colors: Face[]
}

/** `nth`: with the middles named in the next likeliest way. */
export function readSides(sides: readonly SideSample[], nth = 0): ReadSide[] {
  if (sides.length !== 6) throw new Error('six sides are needed')
  const { letters, gain } = namesOf(sides.map((s) => s[4]), nth + 1)[nth]
  const labs = sides.map((s) => s.map((l) => labOf(l.map((v, c) => v * gain[c]) as unknown as Light)))
  let anchors = FACES.map((c) => labs[letters.indexOf(c)][4])
  const loose = sides.flatMap((_, s) => [0, 1, 2, 3, 5, 6, 7, 8].map((i) => ({ s, i, lab: labs[s][i] })))
  let given: number[] = []
  // Twice more with the colours AS THEY LOOK today: the mean of what was given each colour.
  for (let round = 0; round < 3; round++) {
    const cost = loose.map((l) => anchors.map((a) => apart(l.lab, a)))
    given = assignCheapest(cost.map((row) => row.flatMap((c) => Array<number>(8).fill(c * c)))).map((slot) => Math.floor(slot / 8))
    anchors = FACES.map((c, k) => {
      const mine = [labs[letters.indexOf(c)][4], ...loose.filter((_, i) => given[i] === k).map((l) => l.lab)]
      return [0, 1, 2].map((d) => median(mine.map((m) => m[d]))) as unknown as Lab
    })
  }
  const out: ReadSide[] = sides.map((_, s) => {
    const colors = Array<Face>(9).fill(letters[s])
    return { centre: letters[s], colors }
  })
  loose.forEach((l, n) => { out[l.s].colors[l.i] = FACES[given[n]] })
  return out
}
