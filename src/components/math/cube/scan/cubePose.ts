/**
 * Where a cube is and how it is held, in front of the camera (cube PRD §4.7) — pure geometry.
 *
 * The camera stands at 0 and looks along +z; x is right and y is DOWN, like the picture. One unit is one
 * sticker, so the cube is 3 wide, as in `cubeModel`.
 */
import { FACELETS, NORMAL, cross, type Vec } from '../cubeModel.ts'
import type { Lattice } from './stickerBlobs.ts'

/** `r` is row by row: cube directions → camera directions. */
export interface Pose { r: readonly number[]; t: Vec }
export interface Lens { f: number; cx: number; cy: number }
/** Cameras differ and none says so; a cube is small in the picture, so this only has to be near. */
export const lensOf = (width: number, height: number): Lens => ({ f: Math.max(width, height) * 0.95, cx: width / 2, cy: height / 2 })

export const turnBy = (r: readonly number[], p: Vec): Vec => [
  r[0] * p[0] + r[1] * p[1] + r[2] * p[2], r[3] * p[0] + r[4] * p[1] + r[5] * p[2], r[6] * p[0] + r[7] * p[1] + r[8] * p[2]]
export const placeOf = ({ r, t }: Pose, p: Vec): Vec => { const q = turnBy(r, p); return [q[0] + t[0], q[1] + t[1], q[2] + t[2]] }
export const toPicture = (lens: Lens, p: Vec): { x: number; y: number } => ({ x: lens.cx + (lens.f * p[0]) / p[2], y: lens.cy + (lens.f * p[1]) / p[2] })

/** Sticker middles ON the surface. */
const SPOT: Vec[] = FACELETS.map((f) => [0, 1, 2].map((i) => f.pos[i] + f.normal[i] * 0.5) as unknown as Vec)
/** 1 = a place with this outward direction is seen straight on, 0 = edge-on, less = from behind. */
export function facingFrom(pose: Pose, spot: Vec, normal: Vec): number {
  const p = placeOf(pose, spot), n = turnBy(pose.r, normal)
  return -(n[0] * p[0] + n[1] * p[1] + n[2] * p[2]) / Math.hypot(...p)
}

export interface Sight { index: number; x: number; y: number; /** 1 = seen straight on. */ facing: number }
/** The stickers that can be seen, and where. */
export function sightsOf(pose: Pose, lens: Lens, least = 0.22): Sight[] {
  const out: Sight[] = []
  for (const f of FACELETS) {
    const p = placeOf(pose, SPOT[f.index]), facing = facingFrom(pose, SPOT[f.index], f.normal)
    if (facing < least || p[2] < 1) continue
    out.push({ index: f.index, ...toPicture(lens, p), facing })
  }
  return out
}

/** Right and down on each side as seen from outside, in all four ways up. */
const FRAMES: { u: Vec; v: Vec; n: Vec }[] = Object.values(NORMAL).flatMap((n) =>
  (Object.values(NORMAL) as Vec[]).filter((u) => u[0] * n[0] + u[1] * n[1] + u[2] * n[2] === 0).map((u) => ({ u, v: cross(u, n), n })))

/** Every way a cube could be held that shows this side there: 24 ways, each leaning one way or the other. */
export function posesOf(l: Lattice, lens: Lens): Pose[] {
  const p = l.a[0] ** 2 + l.a[1] ** 2, q = l.b[0] ** 2 + l.b[1] ** 2, r = l.a[0] * l.b[0] + l.a[1] * l.b[1]
  const size2 = (p + q + Math.sqrt((p - q) ** 2 + 4 * r * r)) / 2, size = Math.sqrt(size2)
  const za = Math.sqrt(Math.max(0, size2 - p)) / size, zb = (Math.sqrt(Math.max(0, size2 - q)) / size) * (r > 0 ? -1 : 1)
  const z = lens.f / size
  const middle: Vec = [((l.x - lens.cx) / lens.f) * z, ((l.y - lens.cy) / lens.f) * z, z]
  return (za + Math.abs(zb) < 0.1 ? [1] : [1, -1]).flatMap((lean) => {
    const a: Vec = [l.a[0] / size, l.a[1] / size, za * lean], b: Vec = [l.b[0] / size, l.b[1] / size, zb * lean]
    const away = cross(a, b)
    return FRAMES.map(({ u, v, n }): Pose => ({
      r: [0, 1, 2].flatMap((i) => [0, 1, 2].map((k) => a[i] * u[k] + b[i] * v[k] - away[i] * n[k])),
      t: [0, 1, 2].map((i) => middle[i] + 1.5 * away[i]) as unknown as Vec,
    }))
  })
}

/** Rows made square and one long again, after many small turns. */
function squared(r: number[]): number[] {
  const x: Vec = [r[0], r[1], r[2]], lx = Math.hypot(...x), a = x.map((v) => v / lx) as unknown as Vec
  const d = a[0] * r[3] + a[1] * r[4] + a[2] * r[5]
  const y: Vec = [r[3] - d * a[0], r[4] - d * a[1], r[5] - d * a[2]], ly = Math.hypot(...y), b = y.map((v) => v / ly) as unknown as Vec
  return [...a, ...b, ...cross(a, b)]
}

/** Six unknowns by elimination. */
function solve6(m: number[][]): number[] | null {
  for (let i = 0; i < 6; i++) {
    let p = i
    for (let k = i + 1; k < 6; k++) if (Math.abs(m[k][i]) > Math.abs(m[p][i])) p = k
    if (Math.abs(m[p][i]) < 1e-9) return null
    ;[m[i], m[p]] = [m[p], m[i]]
    for (let k = 0; k < 6; k++) {
      if (k === i) continue
      const f = m[k][i] / m[i][i]
      for (let c = i; c < 7; c++) m[k][c] -= f * m[i][c]
    }
  }
  return m.map((row, i) => row[6] / row[i])
}

export interface Settled { pose: Pose; /** Stickers that have a spot under them. */ matched: number; /** Mean miss, in parts of a sticker. */ miss: number }

/** The pose moved until its stickers lie on the spots that were found. */
export function settle(start: Pose, lens: Lens, spots: readonly { x: number; y: number }[], rounds = 5): Settled {
  let pose = start, matched = 0, miss = 1
  for (let round = 0; round <= rounds; round++) {
    const unit = lens.f / pose.t[2], reach = unit * (round < 2 ? 0.5 : 0.32)
    const m = Array.from({ length: 6 }, () => [0, 0, 0, 0, 0, 0, 0])
    matched = 0
    let sum = 0
    for (const s of sightsOf(pose, lens)) {
      let near: { x: number; y: number } | null = null, best = reach
      for (const o of spots) { const d = Math.hypot(o.x - s.x, o.y - s.y); if (d < best) { best = d; near = o } }
      if (!near) continue
      matched++
      sum += best / unit
      const q = turnBy(pose.r, SPOT[s.index]), z = q[2] + pose.t[2], k = lens.f / z
      const X = (q[0] + pose.t[0]) / z, Y = (q[1] + pose.t[1]) / z
      // How the spot moves with a small turn about x, y, z and a small step along them.
      const jx = [-k * X * q[1], k * (q[2] + X * q[0]), -k * q[1], k, 0, -k * X]
      const jy = [-k * (q[2] + Y * q[1]), k * Y * q[0], k * q[0], 0, k, -k * Y]
      const weight = (s.facing + 0.2) / (1 + (best / (unit * 0.12)) ** 2)
      for (const [j, e] of [[jx, near.x - s.x], [jy, near.y - s.y]] as const) {
        for (let a = 0; a < 6; a++) { for (let b = 0; b < 6; b++) m[a][b] += weight * j[a] * j[b]; m[a][6] += weight * j[a] * e }
      }
    }
    miss = matched ? sum / matched : 1
    if (round === rounds || matched < 4) break
    for (let a = 0; a < 6; a++) m[a][a] *= 1.002
    const d = solve6(m)
    if (!d || Math.hypot(d[0], d[1], d[2]) > 1) break
    const [wx, wy, wz] = d, r = pose.r
    const turned = [0, 1, 2].flatMap((c) => [[r[c], r[3 + c], r[6 + c]]]).map(([x, y, z]) => [x + wy * z - wz * y, y + wz * x - wx * z, z + wx * y - wy * x])
    pose = { r: squared([0, 1, 2].flatMap((i) => turned.map((c) => c[i]))), t: [pose.t[0] + d[3], pose.t[1] + d[4], pose.t[2] + d[5]] }
  }
  return { pose, matched, miss }
}

/** Degrees between two ways of holding it. */
export const turnBetween = (a: Pose, b: Pose): number => {
  const trace = a.r.reduce((s, v, i) => s + v * b.r[i], 0)
  return (Math.acos(Math.max(-1, Math.min(1, (trace - 1) / 2))) * 180) / Math.PI
}
