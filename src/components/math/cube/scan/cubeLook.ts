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

/**
 * What the light does to one side: every colour `k` times as bright, and a little of the lamp (`veil`) on top, for the
 * stickers shine. A camera cannot say more than 1: held near the lamp orange is read as yellow and yellow as white, so
 * the colours are not asked what they are but what THIS colour would look like there (owner's try, 2026-12-27: the
 * right cube gave 0.45, and now 0.8).
 */
export interface Lit { k: number; veil: number }
const CLIPPED = 0.93
const LIT = { least: 0.2, most: 4, veil: 0.4 }
/** Channels of a colour that carry it, and those that are as good as dark: only the lamp shows in them. */
const STRONG = 0.15, DARK = 0.12
const COLOURS = 3
export const white = (palette: Palette): Light => { const l = lumaOf(palette.U); return [palette.U[0] / l, palette.U[1] / l, palette.U[2] / l] }

// Asked some thousand times in one picture, so nothing is made anew here: numbers go into one row, sorted as they come.
const row = new Float64Array(32)
let filled = 0
const put = (v: number): void => { let i = filled++; for (; i > 0 && row[i - 1] > v; i--) row[i] = row[i - 1]; row[i] = v }
const between = (v: number, low: number, high: number) => (v < low ? low : v > high ? high : v)

export function litOf(side: readonly Sticker[], cube: CubeState, palette: Palette, lamp: Light): Lit {
  const brightness = (veil: number): number => {
    for (const all of [false, true]) {
      filled = 0
      for (const { index, light } of side) {
        const p = palette[cube[index] as Face]
        for (let c = 0; c < 3; c++) if (p[c] > STRONG && (all || light[c] < CLIPPED)) put((all ? light[c] : light[c] - veil * lamp[c]) / p[c])
      }
      if (filled >= 3 || (all && filled)) return between(row[filled >> 1], LIT.least, LIT.most)
    }
    return 1
  }
  let k = brightness(0), veil = 0
  // With the lamp's part free, a side of one colour could be nearly any other.
  if (new Set(side.map((s) => cube[s.index])).size < COLOURS) return { k, veil }
  for (let round = 0; round < 2; round++) {
    filled = 0
    for (const { index, light } of side) {
      const p = palette[cube[index] as Face]
      for (let c = 0; c < 3; c++) if (p[c] < DARK && light[c] < CLIPPED) put((light[c] - k * p[c]) / lamp[c])
    }
    const was = veil
    veil = filled >= 3 ? between(row[filled >> 1], 0, LIT.veil) : 0
    if (veil === was) break
    k = brightness(veil)
  }
  return { k, veil }
}
const sidesOf = (stickers: readonly Sticker[]): Sticker[][] => { const out: Sticker[][] = [[], [], [], [], [], []]; for (const s of stickers) out[Math.floor(s.index / 9)].push(s); return out }

const NONE: Partial<Record<Face, Lab>> = {}
/** How well each sticker has the colour this cube has there: 0–1. Each side stands in its own light. */
export function closeness(stickers: readonly Sticker[], cube: CubeState, palette: Palette): number[] {
  const lamp = white(palette), looks = sidesOf(stickers).map((side) => {
    if (!side.length) return { k: 1, veil: 0, scale: 1, would: NONE }
    const { k, veil } = litOf(side, cube, palette, lamp)
    return { k, veil, scale: Math.min(1, k), would: {} as Partial<Record<Face, Lab>> }
  })
  return stickers.map(({ index, light }) => {
    const { k, veil, scale, would } = looks[Math.floor(index / 9)], f = cube[index] as Face, p = palette[f]
    const like = (would[f] ??= labOf([Math.min(1, k * p[0] + veil * lamp[0]) / scale, Math.min(1, k * p[1] + veil * lamp[1]) / scale, Math.min(1, k * p[2] + veil * lamp[2]) / scale]))
    return Math.max(0, 1 - apart(labOf([light[0] / scale, light[1] / scale, light[2] / scale]), like) / FAR)
  })
}
/** How well this cube, named like this, has the colours that are seen: 0–1. */
export function fitOf(look: Look, name: Name, cube: CubeState, palette: Palette): number {
  const all = closeness(stickersOf(look, name), cube, palette)
  return all.length ? all.reduce((s, c) => s + c, 0) / all.length : 0
}

/** The palette moved a little towards the colours as they look in this picture, the light taken off them. */
export function learned(palette: Palette, stickers: readonly Sticker[], cube: CubeState, part: number): Palette {
  const lamp = white(palette), lit = sidesOf(stickers).map((side) => litOf(side, cube, palette, lamp)), next = { ...palette }
  for (const f of Object.keys(palette) as Face[]) {
    const mine = stickers.filter((s) => s.clear && cube[s.index] === f && s.light.every((v) => v < CLIPPED))
    if (!mine.length) continue
    next[f] = palette[f].map((v, c) => v * (1 - part) + part * middle(mine.map((s) => { const { k, veil } = lit[Math.floor(s.index / 9)]; return Math.max(0, (s.light[c] - veil * lamp[c]) / k) }))) as unknown as Light
  }
  return next
}
/** Halfway from one palette to the other. */
export const halfway = (a: Palette, b: Palette): Palette =>
  Object.fromEntries((Object.keys(a) as Face[]).map((f) => [f, a[f].map((v, c) => (v + b[f][c]) / 2)])) as unknown as Palette
/** The same palette, no colour of it further than `leash` from where it began. */
export function held(palette: Palette, first: Palette, leash: number): Palette {
  return Object.fromEntries((Object.keys(palette) as Face[]).map((f) => {
    const far = apart(labOf(palette[f]), labOf(first[f]))
    return [f, far <= leash ? palette[f] : first[f].map((v, c) => v + ((palette[f][c] - v) * leash) / far)]
  })) as unknown as Palette
}
