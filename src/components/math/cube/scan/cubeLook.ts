/**
 * One picture of a cube held any way (cube PRD §4.7) — pure: sticker-shaped spots in, ways it could be held out.
 *
 * The shape alone leaves 24 ways to name the sides of the same cube; the colours pick one (`fitOf`).
 */
import type { Face } from '../../../../config/cube/cubeColors.ts'
import { FACELETS, NORMAL, cross, faceletAt, type CubeState, type Vec } from '../cubeModel.ts'
import { posesOf, settle, sightsOf, type Lens, type Pose, type Settled } from './cubePose.ts'
import { LINEAR, apart, labOf, lumaOf, type Lab, type Light, type Pixels } from './facelets.ts'
import { findLattices, type Blob, type Lattice } from './stickerBlobs.ts'

/** `s`: the named cube's directions → the drawn one's; `from[i]` is the drawn sticker that is called `i`. */
export interface Name { s: readonly number[]; from: readonly number[] }
export const NAMES: readonly Name[] = (Object.values(NORMAL) as Vec[]).flatMap((z) =>
  (Object.values(NORMAL) as Vec[]).filter((y) => y[0] * z[0] + y[1] * z[1] + y[2] * z[2] === 0).map((y): Name => {
    const x = cross(y, z), s = [0, 1, 2].flatMap((i) => [x[i], y[i], z[i]])
    const turn = (v: Vec): Vec => [0, 1, 2].map((i) => s[i * 3] * v[0] + s[i * 3 + 1] * v[1] + s[i * 3 + 2] * v[2]) as unknown as Vec
    return { s, from: FACELETS.map((f) => faceletAt(turn(f.pos), turn(f.normal))) }
  }))
export const named = (p: Pose, { s }: Name): Pose => ({ r: [0, 1, 2].flatMap((i) => [0, 1, 2].map((k) => p.r[i * 3] * s[k] + p.r[i * 3 + 1] * s[3 + k] + p.r[i * 3 + 2] * s[6 + k])), t: p.t })

export interface Seen { light: Light; facing: number; /** An even spot lies there: no finger, no glint. */ clear: boolean }
export interface Look extends Settled { visible: number; shape: number; at: ReadonlyMap<number, Seen> }

/** A pose needs this many stickers in place, this part of those it says can be seen, and no larger miss. */
const LEAST = { matched: 5, part: 0.45, miss: 0.17 }

/** The ways a cube could be held in this picture, the likeliest first. `before`: how it was held a moment ago. */
export function looksIn(px: Pixels | null, lens: Lens, blobs: readonly Blob[], lattices: readonly Lattice[] = findLattices(blobs), before: Pose | null = null): Look[] {
  // Only the two ways a side can lean: which side it is, is asked of the colours.
  const starts = lattices.flatMap((l) => { const all = posesOf(l, lens); return all.length > 24 ? [all[0], all[24]] : [all[0]] })
  if (before) starts.push(before)
  const out: Look[] = []
  for (const start of starts) {
    const s = settle(start, lens, blobs)
    if (s.matched < LEAST.matched || s.miss > LEAST.miss || s.pose.t[2] < 4 || s.pose.t[2] > 60) continue
    const sights = sightsOf(s.pose, lens), part = s.matched / sights.length
    if (part < LEAST.part) continue
    const unit = lens.f / s.pose.t[2], at = new Map<number, Seen>()
    for (const { index, x, y, facing } of sights) {
      let near: Blob | null = null, best = unit * 0.28
      for (const b of blobs) { const d = Math.hypot(b.x - x, b.y - y); if (d < best) { best = d; near = b } }
      const light = near ? near.light : px && spotAt(px, x, y)
      if (light) at.set(index, { light, facing, clear: !!near })
    }
    out.push({ ...s, visible: sights.length, shape: 0.25 * part + 0.015 * s.matched - 2 * s.miss, at })
  }
  // Two of a side's three rows, with the next side where the third is, can have all the right colours: a way that leaves
  // stickers over loses to the one in the same place that has them all.
  return out.filter((o) => !out.some((p) => p.matched >= o.matched + 2 && p.miss < LEFT_OVER.miss && p.miss < o.miss + 0.02 && Math.hypot(p.pose.t[0] / p.pose.t[2] - o.pose.t[0] / o.pose.t[2], p.pose.t[1] / p.pose.t[2] - o.pose.t[1] / o.pose.t[2]) * o.pose.t[2] < LEFT_OVER.near))
    .sort((a, b) => b.shape - a.shape).slice(0, 6)
}
/** `near`: in stickers, between the middles of the two cubes. */
const LEFT_OVER = { miss: 0.05, near: 2.5 }

function spotAt(px: Pixels, x: number, y: number): Light | null {
  const X = Math.round(x), Y = Math.round(y)
  if (X < 1 || Y < 1 || X >= px.width - 1 || Y >= px.height - 1) return null
  const sum = [0, 0, 0]
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) for (let c = 0; c < 3; c++) sum[c] += LINEAR[px.data[((Y + dy) * px.width + X + dx) * 4 + c] | 0]
  return [sum[0] / 9, sum[1] / 9, sum[2] / 9]
}

/** This far from its colour a sticker says nothing more: a finger or a glint. */
const FAR = 45
const middle = (xs: number[]) => xs.sort((a, b) => a - b)[xs.length >> 1]
export type Palette = Readonly<Record<Face, Light>>

/** The stickers of a look that can be judged, by their place on the named cube. */
export interface Sticker { index: number; light: Light; clear: boolean }
export function stickersOf(look: Look, { from }: Name): Sticker[] {
  const out: Sticker[] = []
  for (let i = 0; i < 54; i++) {
    const got = look.at.get(from[i])
    // A middle that is no even patch is the maker's mark, not a colour.
    if (got && (i % 9 !== 4 || got.clear)) out.push({ index: i, light: got.light, clear: got.clear })
  }
  return out
}

/** How the light of each side compares with the palette, were this the cube. */
function shadesOf(stickers: readonly Sticker[], cube: CubeState, palette: Palette): number[] {
  const ratios: number[][] = [[], [], [], [], [], []]
  for (const { index, light } of stickers) ratios[Math.floor(index / 9)].push(lumaOf(light) / Math.max(0.01, lumaOf(palette[cube[index] as Face])))
  return ratios.map((r) => (r.length ? Math.max(0.25, Math.min(3, middle(r))) : 1))
}

/** How well each sticker has the colour this cube has there: 0–1. Each side may stand in its own shade. */
export function closeness(stickers: readonly Sticker[], cube: CubeState, palette: Palette, labs: Readonly<Record<Face, Lab>>): number[] {
  const shades = shadesOf(stickers, cube, palette)
  return stickers.map(({ index, light }) => {
    const g = shades[Math.floor(index / 9)]
    return Math.max(0, 1 - apart(labOf([light[0] / g, light[1] / g, light[2] / g]), labs[cube[index] as Face]) / FAR)
  })
}
/** How well this cube, named like this, has the colours that are seen: 0–1. */
export function fitOf(look: Look, name: Name, cube: CubeState, palette: Palette, labs: Readonly<Record<Face, Lab>>): number {
  const all = closeness(stickersOf(look, name), cube, palette, labs)
  return all.length ? all.reduce((s, c) => s + c, 0) / all.length : 0
}

export const labsOf = (p: Palette): Record<Face, Lab> => Object.fromEntries(Object.entries(p).map(([f, l]) => [f, labOf(l)])) as Record<Face, Lab>

/** The palette moved a little towards the colours as they look in this picture. */
export function learned(palette: Palette, stickers: readonly Sticker[], cube: CubeState, part: number): Palette {
  const shades = shadesOf(stickers, cube, palette), next = { ...palette }
  for (const f of Object.keys(palette) as Face[]) {
    const mine = stickers.filter((s) => s.clear && cube[s.index] === f && s.light.filter((v) => v > 0.93).length < 2)
    if (!mine.length) continue
    next[f] = palette[f].map((v, c) => v * (1 - part) + part * middle(mine.map((s) => s.light[c] / shades[Math.floor(s.index / 9)]))) as unknown as Light
  }
  return next
}
