/**
 * The sides that happen to face the camera in one picture (cube PRD §4.5) — pure.
 *
 * A side is read ON ITS OWN: in any order, any way up, however fast the cube was turned in between (the owner's try,
 * 2026-12-27: every side was clear, but only two were taken while the others had to be reached without a break).
 */
import { apart, labOf, lumaOf, turnSide, type Light } from './facelets.ts'
import { findLattices, type Blob, type Lattice } from './stickerBlobs.ts'

/** Nine stickers in reading order; null under a finger or a glint, and where the middle carries the maker's mark. */
export type Cells = readonly (Light | null)[]
export interface FlatSide { cells: Cells; facing: number; lattice: Lattice; /** One sticker to the right, one down, in the picture. */ along: readonly number[]; down: readonly number[] }

/** Straight enough that no row of the next side can pass for one of this side's own. */
const FACING = 0.82
/** A sticker this much smaller or larger than the middling one is half hidden, or is none. */
const EVEN = 1.35
/** So many of the nine; with fewer it is not certain which nine places they are. */
const ENOUGH = 7
/** Nine without a colour are a side only when they are bright and near: the keys of a keyboard are neither. */
const GREY = { light: 0.2, size: 18 }

const middle = (xs: number[]) => xs.sort((a, b) => a - b)[xs.length >> 1]

export function flatSides(blobs: readonly Blob[], lattices: readonly Lattice[] = findLattices(blobs)): FlatSide[] {
  const out: FlatSide[] = []
  for (const l of lattices) {
    if (l.count < ENOUGH) continue
    const { along, down, size, facing } = layOf(l)
    if (facing < FACING) continue
    const found = spotsOf(l, along, down).map(({ x, y }) => {
      let near: Blob | null = null, best = size * 0.3
      for (const b of blobs) { const d = Math.hypot(b.x - x, b.y - y); if (d < best) { best = d; near = b } }
      return near
    })
    const usual = middle(found.flatMap((b) => (b ? [b.area] : [])))
    const cells = found.map((b) => (b && b.area < usual * EVEN && usual < b.area * EVEN ? b.light : null))
    if (l.coloured < 2 && (size < GREY.size || middle(cells.flatMap((c) => (c ? [Math.max(...c)] : []))) < GREY.light)) continue
    if (cells.filter(Boolean).length >= ENOUGH) out.push({ cells, facing, lattice: l, along, down })
  }
  return out.sort((a, b) => b.facing - a.facing)
}

/** The grid read like a page: `along` is the way that points most to the right, and `down` follows from it. */
export function layOf(l: Lattice): { along: readonly number[]; down: readonly number[]; size: number; facing: number } {
  const back = (v: readonly number[]) => [-v[0], -v[1]]
  const p = l.a[0] ** 2 + l.a[1] ** 2, q = l.b[0] ** 2 + l.b[1] ** 2, r = l.a[0] * l.b[0] + l.a[1] * l.b[1]
  const size2 = (p + q + Math.sqrt((p - q) ** 2 + 4 * r * r)) / 2
  const [along, down] = [[l.a, l.b], [l.b, back(l.a)], [back(l.a), back(l.b)], [back(l.b), l.a]].reduce((x, y) => (y[0][0] > x[0][0] ? y : x))
  return { along, down, size: Math.sqrt(size2), facing: Math.sqrt(Math.max(0, p * q - r * r)) / size2 }
}
export const spotsOf = (l: Lattice, along: readonly number[], down: readonly number[]): { x: number; y: number }[] =>
  Array.from({ length: 9 }, (_, n) => {
    const i = (n % 3) - 1, j = Math.floor(n / 3) - 1
    return { x: l.x + along[0] * i + down[0] * j, y: l.y + along[1] * i + down[1] * j }
  })

export interface Likeness { /** `a` is like `turnSide(b, quarters)`. */ quarters: number; off: number; same: boolean; other: boolean }
/**
 * How `b` has to be turned to be most like `a`, and whether it is the same side; each may stand in its own shade.
 * In the owner's tries the same side was never further off than 11 (its middle 19, its third worst sticker 16), and
 * two middles never nearer than 31. A nearly solved cube has sides that differ in three stickers only, so those
 * count by themselves.
 */
export function likeness(a: Cells, b: Cells): Likeness {
  const ways = [0, 1, 2, 3].map((quarters) => {
    const t = turnSide(b, quarters), both = a.flatMap((x, i) => { const y = t[i]; return x && y ? [{ i, x, y }] : [] })
    if (both.length < 6) return { quarters, off: Infinity, third: 0, centre: 0 }
    const shade = middle(both.map(({ x, y }) => lumaOf(y) / Math.max(0.01, lumaOf(x))))
    const far = both.map(({ i, x, y }) => ({ i, d: Math.min(60, apart(labOf(x), labOf([y[0] / shade, y[1] / shade, y[2] / shade]))) }))
    return { quarters, off: far.reduce((s, f) => s + f.d, 0) / far.length, third: far.map((f) => f.d).sort((p, q) => q - p)[2], centre: far.find((f) => f.i === 4)?.d ?? 0 }
  })
  const { quarters, off, third, centre } = ways.reduce((x, y) => (y.off < x.off ? y : x))
  return { quarters, off, same: off < 14 && third < 18 && centre < 21, other: off >= 20 || third >= 20 || centre >= 21 }
}
