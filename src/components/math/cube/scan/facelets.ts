/**
 * Reading sticker colours from a picture (cube PRD §4.5) — pure: pixels in, letters out.
 *
 * The picture is ONLY the square the child holds the cube in, unmirrored. No sticker is named while the
 * scan runs: one side alone cannot tell red from orange under a lamp. When all six are in, the 54 are
 * shared out together — exactly nine of each colour, anchored on the six centres.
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

/**
 * The square moved and sized so that its lines lie ON the dark lines. Found lines alone are not enough: they
 * are still "found" a sixth of a sticker off, and then a corner of the square lies beside the cube (the
 * owner's second try: four of six sides had a piece of the room in the corner).
 */
function fitted(px: Pixels, start: Square): Square {
  let at = start
  for (let round = 0; round < 3; round++) {
    const unit = at.size / 3
    const luma = (x: number, y: number) => {
      const i = (Math.min(px.height - 1, Math.max(0, Math.round(y))) * px.width + Math.min(px.width - 1, Math.max(0, Math.round(x)))) * 4
      return lumaOf([LINEAR[px.data[i] | 0], LINEAR[px.data[i + 1] | 0], LINEAR[px.data[i + 2] | 0]])
    }
    /** How far off this line is, in parts of a sticker. */
    const off = (line: number, upright: boolean) => median([0.5, 1.5, 2.5].map((mid) => {
      const row = Array.from({ length: 27 }, (_, n) => {
        const o = (n - 13) * 0.02
        let sum = 0
        for (const s of [-0.15, -0.05, 0.05, 0.15]) {
          const across = (line + o) * unit, along = (mid + s) * unit
          sum += upright ? luma(at.x + across, at.y + along) : luma(at.x + along, at.y + across)
        }
        return { o, v: sum / 4 }
      })
      const dark = row.reduce((a, b) => (b.v < a.v ? b : a)), edge = dark.v + (Math.max(...row.map((r) => r.v)) - dark.v) * 0.25
      const same = row.filter((r) => r.v <= edge && Math.abs(r.o - dark.o) < 0.12)
      return same.reduce((s, r) => s + r.o, 0) / same.length
    }))
    const [x1, x2, y1, y2] = [off(1, true), off(2, true), off(1, false), off(2, false)]
    const size = at.size * (1 + (x2 - x1 + y2 - y1) / 2)
    at = {
      size,
      x: at.x + at.size / 2 + ((x1 + x2) / 2) * unit - size / 2,
      y: at.y + at.size / 2 + ((y1 + y2) / 2) * unit - size / 2,
    }
  }
  return at
}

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
  const inside = (at: Square, over = 0) => at.x >= -over && at.y >= -over && at.x + at.size <= px.width + over && at.y + at.size <= px.height + over
  /** Null when the square leaves the picture or loses the lines: then this was no cube, or half of one. */
  const settle = (seen: SeenSide): SeenSide | null => {
    if (seen.lines < needed) return null
    const at = fitted(px, seen.at)
    // Nothing is read nearer the edge than a third of a sticker, so a little may stick out.
    if (!inside(at, at.size * 0.08)) return null
    const fit = look(at)
    return fit.lines >= needed ? fit : null
  }
  const first = look(last ?? whole)
  const kept = settle(first)
  if (kept) return kept
  // Every other row and column is enough to find it by; the colours are read again below.
  let best = first
  for (const { size: s, dx, dy } of PLACES) {
    const size = whole.size * s
    const at = { size, x: whole.x + (whole.size - size) / 2 + dx * whole.size, y: whole.y + (whole.size - size) / 2 + dy * whole.size }
    if (!inside(at)) continue
    const seen = look(at, 2)
    if (seen.lines > best.lines) best = seen
    if (best.lines === 12) break
  }
  // Lines that no square fits do not count as a cube.
  const whole12 = look(best.at)
  return settle(whole12) ?? { ...whole12, lines: Math.min(whole12.lines, needed - 1) }
}

/** Is each sticker one even colour? Half a glint, half a finger or half a line is not. */
export function evenCells(px: Pixels, at: Square, sample: SideSample): boolean[] {
  const unit = at.size / 3
  return sample.map((l, i) => {
    const mid = labOf(l)
    let same = 0
    for (let n = 0; n < 36; n++) {
      const x = at.x + ((i % 3) + 0.26 + (n % 6) * 0.096) * unit, y = at.y + (Math.floor(i / 3) + 0.26 + Math.floor(n / 6) * 0.096) * unit
      const p = (Math.min(px.height - 1, Math.max(0, Math.round(y))) * px.width + Math.min(px.width - 1, Math.max(0, Math.round(x)))) * 4
      if (apart(labOf([LINEAR[px.data[p] | 0], LINEAR[px.data[p + 1] | 0], LINEAR[px.data[p + 2] | 0]]), mid) < 18) same++
    }
    // The middle one may carry the maker's name.
    return same >= (i === 4 ? 14 : 26)
  })
}

/** How much each sticker changed colour between two samples. */
export const moves = (a: SideSample, b: SideSample): number[] => a.map((l, i) => apart(labOf(l), labOf(b[i])))
/** The middle of several looks at the same sticker. */
export const middleOf = (looks: readonly Light[]): Light => [0, 1, 2].map((c) => median(looks.map((l) => l[c]))) as unknown as Light
/** The largest colour change of any sticker between two samples: small = held still. */
export const movedBy = (a: SideSample, b: SideSample): number => Math.max(...moves(a, b))
export const STILL = 9

const TURNED = [[0, 1, 2, 3, 4, 5, 6, 7, 8], [6, 3, 0, 7, 4, 1, 8, 5, 2], [8, 7, 6, 5, 4, 3, 2, 1, 0], [2, 5, 8, 1, 4, 7, 0, 3, 6]] as const
/** A side's nine stickers after the picture is turned `quarters` clockwise. */
export const turnSide = <T,>(side: readonly T[], quarters: number): T[] => TURNED[((quarters % 4) + 4) % 4].map((i) => side[i])

/** The mean colour change between two samples held the same way. */
export const howUnlike = (a: SideSample, b: SideSample): number => a.reduce((s, l, i) => s + apart(labOf(l), labOf(b[i])), 0) / a.length

/**
 * The same side shown again, any way up? Then it replaces the first one, never counts as a new one. No two
 * sides have the same middle, so with that alike MOST stickers are enough: a glint on one or two of them made
 * the owner's green side count twice, and the yellow one was never asked for.
 */
export const isSameSide = (a: SideSample, b: SideSample): boolean => [0, 1, 2, 3].some((q) => {
  const off = turnSide(b, q).map((l, i) => apart(labOf(a[i]), labOf(l)))
  return off[4] < 12 && off.sort((x, y) => x - y)[5] < 12
})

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
    return { centre: letters[s], colors }
  })
  loose.forEach((l, n) => { out[l.s].colors[l.i] = FACES[given[n]] })
  return out
}
