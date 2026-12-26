/**
 * Reading sticker colours from a picture (cube PRD §4.5) — pure: pixels in, letters and doubt out.
 *
 * The picture is ONLY the square the child holds the cube in, unmirrored. No sticker is named while the
 * scan runs: one side alone cannot tell red from orange under a lamp. When all six are in, the 54 are
 * shared out together — exactly nine of each colour, anchored on the six centres — and the ones that were
 * close calls are marked, for the child to point at.
 */
import { CUBE_COLORS, FACES, type Face } from '../../../../config/cube/cubeColors.ts'

export interface Pixels {
  data: ArrayLike<number>; width: number; height: number
  /** How much of the picture the drawn square is, about the middle; the rest is room for a cube held off it. */
  guide?: number
}
/** Where in the picture a side is, in pixels. */
export interface Square { x: number; y: number; size: number }
export const guideOf = (px: Pixels): Square => {
  const size = px.width * (px.guide ?? 1)
  return { x: (px.width - size) / 2, y: (px.height - size) / 2, size }
}
/** Linear light, 0–1. */
export type Light = readonly [number, number, number]
/** Nine stickers as the camera sees them, in reading order; index 4 is the centre. */
export type SideSample = readonly Light[]

const toLinear = (v: number) => { const c = v / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4 }
const LINEAR = Array.from({ length: 256 }, (_, i) => toLinear(i))
const lumaOf = (l: Light) => 0.2126 * l[0] + 0.7152 * l[1] + 0.0722 * l[2]

type Lab = readonly [number, number, number]
const f = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116)
export function labOf([r, g, b]: Light): Lab {
  const x = f((0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.9505)
  const y = f(0.2126 * r + 0.7152 * g + 0.0722 * b)
  const z = f((0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.089)
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)]
}
/** Colour counts for more than brightness: one side of the cube is always further from the lamp. */
const apart = (a: Lab, b: Lab) => Math.hypot((a[0] - b[0]) * 0.55, a[1] - b[1], a[2] - b[2])

const median = (xs: number[]) => { xs.sort((a, b) => a - b); return xs[xs.length >> 1] }

// ── One picture ─────────────────────────────────────────────────────────────────────────────────────

/** The middle of each sticker: small enough that a cube held a little crooked still hits the right one. */
const PATCH = 0.34

export function sampleSide(px: Pixels, at: Square = guideOf(px), every = 1): SideSample {
  const cw = at.size / 3, ch = cw
  return Array.from({ length: 9 }, (_, i): Light => {
    const cx = at.x + ((i % 3) + 0.5) * cw, cy = at.y + (Math.floor(i / 3) + 0.5) * ch
    const channels: [number[], number[], number[]] = [[], [], []]
    for (let y = Math.round(cy - (ch * PATCH) / 2); y < cy + (ch * PATCH) / 2; y += every) {
      for (let x = Math.round(cx - (cw * PATCH) / 2); x < cx + (cw * PATCH) / 2; x += every) {
        const p = (y * px.width + x) * 4
        for (const c of [0, 1, 2] as const) channels[c].push(LINEAR[px.data[p + c] | 0])
      }
    }
    // The median shrugs off a glint or a logo.
    return [median(channels[0]), median(channels[1]), median(channels[2])]
  })
}

/** How many of the 12 dark lines between stickers are where they should be. A face or a wall has none. */
export function linesFound(px: Pixels, side: SideSample = sampleSide(px), square: Square = guideOf(px)): number {
  const W = square.size, H = W
  const luma = (x: number, y: number) => {
    const at = (Math.round(square.y + y) * px.width + Math.round(square.x + x)) * 4
    return lumaOf([LINEAR[px.data[at] | 0], LINEAR[px.data[at + 1] | 0], LINEAR[px.data[at + 2] | 0]])
  }
  /** The darkest short stretch across a line, a little either way of where it belongs. */
  const darkest = (across: (o: number, along: number) => number, unit: number) => {
    let best = Infinity
    for (let o = -0.17; o <= 0.17; o += 0.02) {
      let sum = 0
      for (const along of [-0.15, -0.05, 0.05, 0.15]) sum += across(o * unit, along * unit)
      best = Math.min(best, sum / 4)
    }
    return best
  }
  const isLine = (dark: number, a: Light, b: Light) => dark < Math.min(lumaOf(a), lumaOf(b)) * 0.55
  let found = 0
  for (const line of [1, 2]) for (let k = 0; k < 3; k++) {
    const mid = k + 0.5
    if (isLine(darkest((o, s) => luma((line * W) / 3 + o, (mid * H) / 3 + s), W / 3), side[k * 3 + line - 1], side[k * 3 + line])) found++
    if (isLine(darkest((o, s) => luma((mid * W) / 3 + s, (line * H) / 3 + o), H / 3), side[(line - 1) * 3 + k], side[line * 3 + k])) found++
  }
  return found
}
export const LINES_NEEDED = 11

/** Sizes and places to look in, as parts of the drawn square, the likeliest first. Never half a sticker off. */
const PLACES = [1, 0.88, 1.12, 0.77].flatMap((size) => [0, -0.1, 0.1].flatMap((dy) => [0, -0.1, 0.1].map((dx) => ({ size, dx, dy }))))
  .sort((a, b) => Math.abs(a.size - 1) + Math.abs(a.dx) + Math.abs(a.dy) - (Math.abs(b.size - 1) + Math.abs(b.dx) + Math.abs(b.dy)))

export interface SeenSide { sample: SideSample; lines: number; at: Square }
/**
 * The side somewhere near the drawn square: a hand does not fit it to the pixel (the owner's first side took
 * a minute). `last` is tried first, so a cube held still keeps its place and its colours do not jump.
 */
export function findSide(px: Pixels, last: Square | null = null, needed = LINES_NEEDED): SeenSide {
  const whole = guideOf(px)
  const look = (at: Square, every = 1): SeenSide => { const sample = sampleSide(px, at, every); return { sample, at, lines: linesFound(px, sample, at) } }
  const first = look(last ?? whole)
  if (first.lines >= needed) return first
  // Every other row and column is enough to find it by; the colours are read again below.
  let best = first
  for (const { size: s, dx, dy } of PLACES) {
    const size = whole.size * s
    const at = { size, x: whole.x + (whole.size - size) / 2 + dx * whole.size, y: whole.y + (whole.size - size) / 2 + dy * whole.size }
    if (at.x < 0 || at.y < 0 || at.x + size > px.width || at.y + size > px.height) continue
    const seen = look(at, 2)
    if (seen.lines > best.lines) best = seen
    if (best.lines === 12) break
  }
  return best === first ? first : look(best.at)
}

/** The largest colour change of any sticker between two samples: small = held still. */
export const movedBy = (a: SideSample, b: SideSample): number =>
  Math.max(...a.map((l, i) => apart(labOf(l), labOf(b[i]))))
export const STILL = 9

const TURNED = [[0, 1, 2, 3, 4, 5, 6, 7, 8], [6, 3, 0, 7, 4, 1, 8, 5, 2], [8, 7, 6, 5, 4, 3, 2, 1, 0], [2, 5, 8, 1, 4, 7, 0, 3, 6]] as const
/** A side's nine stickers after the picture is turned `quarters` clockwise. */
export const turnSide = <T,>(side: readonly T[], quarters: number): T[] => TURNED[((quarters % 4) + 4) % 4].map((i) => side[i])

/** The mean colour change between two samples held the same way. */
export const howUnlike = (a: SideSample, b: SideSample): number => a.reduce((s, l, i) => s + apart(labOf(l), labOf(b[i])), 0) / a.length

/** The same side shown again, any way up? Then it replaces the first one, never counts as a new one. */
export const isSameSide = (a: SideSample, b: SideSample): boolean =>
  [0, 1, 2, 3].some((q) => howUnlike(a, turnSide(b, q)) < 7)

// ── All six together ────────────────────────────────────────────────────────────────────────────────

export const NOMINAL = Object.fromEntries(FACES.map((c) => {
  const hex = CUBE_COLORS[c].hex
  return [c, [1, 3, 5].map((i) => LINEAR[parseInt(hex.slice(i, i + 2), 16)]) as unknown as Light]
})) as Record<Face, Light>

const permutations = <T,>(xs: readonly T[]): T[][] =>
  (xs.length < 2 ? [[...xs]] : xs.flatMap((x, i) => permutations([...xs.slice(0, i), ...xs.slice(i + 1)]).map((p) => [x, ...p])))
const ORDERS = permutations(FACES)

/** Which centre is which colour, and the light they stand in: the one that makes one of them white. */
function readCentres(centres: readonly Light[]): { letters: Face[]; gain: Light } {
  let best = { cost: Infinity, letters: ORDERS[0], gain: [1, 1, 1] as Light }
  const goal = Object.fromEntries(FACES.map((c) => [c, labOf(NOMINAL[c])])) as Record<Face, Lab>
  for (let w = 0; w < 6; w++) {
    const gain = centres[w].map((v, c) => NOMINAL.U[c] / Math.max(v, 0.004)) as unknown as Light
    const labs = centres.map((l) => labOf(l.map((v, c) => v * gain[c]) as unknown as Light))
    const table = labs.map((lab) => FACES.map((c) => apart(lab, goal[c])))
    for (const letters of ORDERS) {
      if (letters[w] !== 'U') continue
      const cost = letters.reduce((s, c, i) => s + table[i][FACES.indexOf(c)], 0)
      if (cost < best.cost) best = { cost, letters, gain }
    }
  }
  return best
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
  /** 0 = sure … 1 = a coin toss. */
  doubt: number[]
}
/** Above this a sticker blinks. */
export const UNSURE = 0.62

export function readSides(sides: readonly SideSample[]): ReadSide[] {
  if (sides.length !== 6) throw new Error('six sides are needed')
  const { letters, gain } = readCentres(sides.map((s) => s[4]))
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
    return { centre: letters[s], colors, doubt: Array<number>(9).fill(0) }
  })
  loose.forEach((l, n) => {
    const d = anchors.map((a) => apart(l.lab, a))
    const mine = d[given[n]], other = Math.min(...d.filter((_, k) => k !== given[n]))
    out[l.s].colors[l.i] = FACES[given[n]]
    out[l.s].doubt[l.i] = Math.min(1, mine / Math.max(other, 0.001))
  })
  return out
}
