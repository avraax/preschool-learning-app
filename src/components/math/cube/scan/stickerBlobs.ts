/**
 * The first half of finding a cube held ANY way (cube PRD §4.7) — pure: a picture in, sticker-shaped spots out.
 *
 * What is true of every sticker, however it is tilted and whatever the lamp does: it is one even patch with
 * something DARKER all round it (the black of the cube), and it is a parallelogram.
 */
import { LINEAR, type Light, type Pixels } from './facelets.ts'

export interface Blob {
  x: number; y: number
  area: number
  /** Second moments: its size and lean. */
  xx: number; xy: number; yy: number
  light: Light
}

/** A dark line is at most this many pixels wide, each way from its middle. */
const REACH = 5
/** Darker than both its neighbours by this much is a line. */
const VALLEY = 0.7
/** Two pixels side by side in one sticker are never further apart than this. */
const STEP = 20
const LEAST = 30
/** How well a parallelogram's area and spread agree: 1 exactly; an ellipse is 1.05, an L or a hand far less. */
const SHAPE = [0.84, 1.1] as const

let room = 0
let bright = new Uint8Array(0), group = new Int32Array(0)
const find = (i: number): number => {
  while (group[i] !== i) { group[i] = group[group[i]]; i = group[i] }
  return i
}

export function findBlobs(px: Pixels): Blob[] {
  const { data, width: w, height: h } = px, n = w * h
  if (n > room) { room = n; bright = new Uint8Array(n); group = new Int32Array(n) }
  // The strongest channel: a blue sticker is dark to the eye, but not in blue. Black is dark in all three.
  for (let i = 0, p = 0; i < n; i++, p += 4) bright[i] = Math.max(data[p], data[p + 1], data[p + 2])
  const valley = (i: number, step: number): boolean => {
    const v = bright[i]
    let before = 0, after = 0
    for (let k = 1; k <= REACH; k++) {
      const a = bright[i - k * step], b = bright[i + k * step]
      if (a > before) before = a
      if (b > after) after = b
    }
    return v < VALLEY * Math.min(before, after)
  }
  const alike = (i: number, j: number): boolean => {
    const p = i * 4, q = j * 4
    return Math.abs(data[p] - data[q]) < STEP && Math.abs(data[p + 1] - data[q + 1]) < STEP && Math.abs(data[p + 2] - data[q + 2]) < STEP
  }
  group.fill(-1, 0, n)
  for (let y = REACH; y < h - REACH; y++) {
    for (let x = REACH; x < w - REACH; x++) {
      const i = y * w + x
      if (bright[i] < 28 || valley(i, 1) || valley(i, w)) continue
      group[i] = i
      const left = group[i - 1] >= 0 && alike(i, i - 1), up = group[i - w] >= 0 && alike(i, i - w)
      if (left) group[i] = find(i - 1)
      if (up) {
        const a = find(i - w), b = group[i]
        if (a < b) { group[b] = a; group[i] = a } else if (b < a) group[a] = b
      }
    }
  }
  const sums = new Map<number, Float64Array>()
  for (let y = REACH; y < h - REACH; y++) {
    for (let x = REACH; x < w - REACH; x++) {
      const i = y * w + x
      if (group[i] < 0) continue
      const root = find(i)
      let s = sums.get(root)
      if (!s) sums.set(root, s = new Float64Array(9))
      s[0]++; s[1] += x; s[2] += y; s[3] += x * x; s[4] += x * y; s[5] += y * y
      const p = i * 4
      s[6] += LINEAR[data[p]]; s[7] += LINEAR[data[p + 1]]; s[8] += LINEAR[data[p + 2]]
    }
  }
  const most = (Math.min(w, h) / 3) ** 2
  const out: Blob[] = []
  for (const [a, sx, sy, sxx, sxy, syy, r, g, b] of sums.values()) {
    if (a < LEAST || a > most) continue
    const x = sx / a, y = sy / a, xx = sxx / a - x * x, xy = sxy / a - x * y, yy = syy / a - y * y
    const shape = a / (12 * Math.sqrt(Math.max(1e-6, xx * yy - xy * xy)))
    if (shape < SHAPE[0] || shape > SHAPE[1]) continue
    out.push({ x, y, area: a, xx, xy, yy, light: [r / a, g / a, b / a] })
  }
  return out
}

/** Nine spots in three rows: one side of a cube, as it lies in the picture. */
export interface Lattice {
  x: number; y: number
  /** One sticker along, and one across; `a` → `b` runs clockwise on screen. */
  a: readonly [number, number]; b: readonly [number, number]
  count: number
  /** How many of them have a colour of their own. */
  coloured: number
}
const ENOUGH = 5
const hasColour = ({ light }: Blob) => Math.max(...light) > 2.2 * Math.min(...light)
/** A keyboard on the table is full of nine-grids too (the owner's try, 2026-12-27: they crowded the cube out): the cube has colours, and is nearer. */
const worth = (l: Lattice) => l.count + l.coloured * 0.7 + Math.log2(Math.abs(l.a[0] * l.b[1] - l.a[1] * l.b[0]))

/** The sides in the picture, the surest first. Some of the nine may be under a finger. */
export function findLattices(blobs: readonly Blob[]): Lattice[] {
  const found: Lattice[] = []
  for (const s of blobs) {
    const near = blobs.filter((o) => o !== s && o.area < s.area * 1.8 && s.area < o.area * 1.8)
      .map((o) => ({ dx: o.x - s.x, dy: o.y - s.y, d: Math.hypot(o.x - s.x, o.y - s.y) }))
      .filter((o) => o.d * o.d < s.area * 14).sort((p, q) => p.d - q.d).slice(0, 8)
    for (let i = 0; i < near.length; i++) for (let j = 0; j < i; j++) {
      let a = near[i], b = near[j]
      const cell = a.dx * b.dy - a.dy * b.dx
      if (cell < 0) [a, b] = [b, a]
      const size = Math.abs(cell), part = s.area / size
      if (part < 0.36 || part > 1) continue
      // The sticker itself has to lean like the grid does: that tells a side's rows from its diagonals.
      const k = part / 12, spread = s.xx + s.yy
      const off = Math.abs(s.xx - k * (a.dx * a.dx + b.dx * b.dx)) + Math.abs(s.yy - k * (a.dy * a.dy + b.dy * b.dy)) + 2 * Math.abs(s.xy - k * (a.dx * a.dy + b.dx * b.dy))
      if (off > spread * 0.45) continue
      const lattice = lay(blobs, s, [a.dx, a.dy], [b.dx, b.dy])
      if (lattice) found.push(lattice)
    }
  }
  found.sort((p, q) => worth(q) - worth(p))
  // The same side is found from each of its stickers.
  const out: Lattice[] = []
  for (const l of found) {
    const reach = Math.sqrt(Math.abs(l.a[0] * l.b[1] - l.a[1] * l.b[0])) * 0.6
    if (!out.some((o) => Math.hypot(o.x - l.x, o.y - l.y) < reach)) out.push(l)
    if (out.length === 5) break
  }
  return out
}

/** Which spots stand where this grid says, and the three by three that holds most of them. */
function lay(blobs: readonly Blob[], s: Blob, a: [number, number], b: [number, number]): Lattice | null {
  const hits: { i: number; j: number; x: number; y: number; own: boolean }[] = []
  const det = a[0] * b[1] - a[1] * b[0]
  for (const o of blobs) {
    if (o.area > s.area * 2 || s.area > o.area * 2) continue
    const dx = o.x - s.x, dy = o.y - s.y
    const u = (dx * b[1] - dy * b[0]) / det, v = (dy * a[0] - dx * a[1]) / det
    const i = Math.round(u), j = Math.round(v)
    if (Math.abs(i) > 2 || Math.abs(j) > 2) continue
    if (Math.hypot(u - i, v - j) < 0.16 + 0.07 * Math.hypot(i, j)) hits.push({ i, j, x: o.x, y: o.y, own: hasColour(o) })
  }
  let best: typeof hits = [], bi = 0, bj = 0
  for (let i0 = -2; i0 <= 0; i0++) for (let j0 = -2; j0 <= 0; j0++) {
    const inside = hits.filter((h) => h.i >= i0 && h.i <= i0 + 2 && h.j >= j0 && h.j <= j0 + 2)
    if (inside.length > best.length) { best = inside; bi = i0 + 1; bj = j0 + 1 }
  }
  if (best.length < ENOUGH) return null
  // Three numbers a coordinate by least squares: the middle, one along, one across.
  const m = [0, 0, 0, 0, 0, 0], rx = [0, 0, 0], ry = [0, 0, 0]
  for (const h of best) {
    const i = h.i - bi, j = h.j - bj
    m[0]++; m[1] += i; m[2] += j; m[3] += i * i; m[4] += i * j; m[5] += j * j
    rx[0] += h.x; rx[1] += h.x * i; rx[2] += h.x * j; ry[0] += h.y; ry[1] += h.y * i; ry[2] += h.y * j
  }
  const [A, B, C, D, E, F] = m, d = A * (D * F - E * E) - B * (B * F - E * C) + C * (B * E - D * C)
  if (Math.abs(d) < 1e-6) return null
  const solve = (r: number[]) => [
    (r[0] * (D * F - E * E) - B * (r[1] * F - E * r[2]) + C * (r[1] * E - D * r[2])) / d,
    (A * (r[1] * F - E * r[2]) - r[0] * (B * F - E * C) + C * (B * r[2] - r[1] * C)) / d,
    (A * (D * r[2] - r[1] * E) - B * (B * r[2] - r[1] * C) + r[0] * (B * E - D * C)) / d,
  ]
  const x = solve(rx), y = solve(ry)
  if (x[1] * y[2] - y[1] * x[2] <= 0) return null
  return { x: x[0], y: y[0], a: [x[1], y[1]], b: [x[2], y[2]], count: best.length, coloured: best.filter((h) => h.own).length }
}
