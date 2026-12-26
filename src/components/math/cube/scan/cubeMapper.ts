/**
 * Getting to know a cube while it is turned round in front of the camera (cube PRD §4.7) — pure.
 *
 * The first look gives the cube a frame of its own; every later one is laid against it by the shape, by how it was
 * held a moment ago, and by the stickers known so far. So a new side joins the ones it is attached to, a sticker
 * under a finger is seen the next time round, and nothing has to be shown in any order or any way up.
 *
 * The same map then FOLLOWS the cube: known stickers are how it is recognised when it comes back.
 */
import { FACES, type Face } from '../../../../config/cube/cubeColors.ts'
import { FACELETS, NORMAL, cross, cubeProblem, faceletAt, type CubeState, type Vec } from '../cubeModel.ts'
import { lensOf, posesOf, settle, sightsOf, turnBetween, type Lens, type Pose, type Settled } from './cubePose.ts'
import { LINEAR, NOMINAL, apart, labOf, lumaOf, type Lab, type Light, type Pixels, type SideSample } from './facelets.ts'
import { readWhole, type WholeRead } from './readWhole.ts'
import { findBlobs, findLattices, type Blob } from './stickerBlobs.ts'

export interface Mapped {
  pose: Pose
  lens: Lens
  matched: number
  visible: number
  /** How well the stickers known before fit, 0–1; and how many of them were in sight. */
  fit: number
  known: number
}

// ── The 24 ways to name the same cube ───────────────────────────────────────────────────────────────

/** `s`: the named cube's directions → the drawn one's; `from[i]` is the drawn sticker that is called `i`. */
interface Name { s: readonly number[]; from: readonly number[] }
const NAMES: Name[] = (Object.values(NORMAL) as Vec[]).flatMap((z) =>
  (Object.values(NORMAL) as Vec[]).filter((y) => y[0] * z[0] + y[1] * z[1] + y[2] * z[2] === 0).map((y): Name => {
    const x = cross(y, z), s = [0, 1, 2].flatMap((i) => [x[i], y[i], z[i]])
    const turn = (v: Vec): Vec => [0, 1, 2].map((i) => s[i * 3] * v[0] + s[i * 3 + 1] * v[1] + s[i * 3 + 2] * v[2]) as unknown as Vec
    return { s, from: FACELETS.map((f) => faceletAt(turn(f.pos), turn(f.normal))) }
  }))
const named = (p: Pose, { s }: Name): Pose => ({ r: [0, 1, 2].flatMap((i) => [0, 1, 2].map((k) => p.r[i * 3] * s[k] + p.r[i * 3 + 1] * s[3 + k] + p.r[i * 3 + 2] * s[6 + k])), t: p.t })

// ── What one picture says ───────────────────────────────────────────────────────────────────────────

interface Seen { light: Light; facing: number; /** An even spot lies there: no finger, no glint. */ clear: boolean }
interface Look extends Settled { visible: number; shape: number; at: Map<number, Seen> }

/** A pose needs this many stickers in place, this part of those it says can be seen, and no larger miss. */
const LEAST = { matched: 5, part: 0.45, miss: 0.17 }

function looksIn(px: Pixels | null, lens: Lens, blobs: readonly Blob[], before: Pose | null): Look[] {
  // Only the two ways a side can lean: which side it is, is asked of the colours.
  const starts = findLattices(blobs).flatMap((l) => { const all = posesOf(l, lens); return all.length > 24 ? [all[0], all[24]] : [all[0]] })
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
      const light = near ? near.light  : px && spotAt(px, x, y)
      if (light) at.set(index, { light, facing, clear: !!near })
    }
    out.push({ ...s, visible: sights.length, shape: 0.25 * part + 0.015 * s.matched - 2 * s.miss, at })
  }
  return out.sort((a, b) => b.shape - a.shape).slice(0, 6)
}

function spotAt(px: Pixels, x: number, y: number): Light | null {
  const X = Math.round(x), Y = Math.round(y)
  if (X < 1 || Y < 1 || X >= px.width - 1 || Y >= px.height - 1) return null
  const sum = [0, 0, 0]
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) for (let c = 0; c < 3; c++) sum[c] += LINEAR[px.data[((Y + dy) * px.width + X + dx) * 4 + c] | 0]
  return [sum[0] / 9, sum[1] / 9, sum[2] / 9]
}

const middle = (xs: number[]) => xs.sort((a, b) => a - b)[xs.length >> 1]
/** This far from its colour a sticker says nothing more: a finger or a glint. */
const FAR = 45

// ── The map ─────────────────────────────────────────────────────────────────────────────────────────

interface Note { light: Light; worth: number }
const NOTES = 24
/** A sticker is known when it was seen this often. */
export const SURE_NOTES = 4
/** A reading with this margin is acted on. The sides are not turned freely here, so less is needed than after a side-by-side scan. */
export const MAPPED_MARGIN = 15
/** Held a moment ago: until then a small turn from there is believed. */
const MOMENT_MS = 500
/** Less than half of the 90° between two ways of naming it. */
const SMALL_TURN = 42

export class CubeMapper {
  why = { spots: 0, looks: 0, shape: 0, ms: 0, state: 'none' as 'none' | 'first' | 'follow' | 'found' | 'unsure' | 'odd' }
  spots: readonly Blob[] = []
  private notes: Note[][] = FACELETS.map(() => [])
  private lights: (Light | null)[] = FACELETS.map(() => null)
  private labs: (Lab | null)[] = FACELETS.map(() => null)
  private last: { pose: Pose; at: number } | null = null
  private streak = 0
  private odd = 0

  get known(): readonly boolean[] { return this.notes.map((n) => n.length >= SURE_NOTES) }
  get count(): number { return this.notes.reduce((s, n) => s + (n.length >= SURE_NOTES ? 1 : 0), 0) }
  lightOf(index: number): Light | null { return this.lights[index] }

  reset(): void {
    this.notes = FACELETS.map(() => [])
    this.lights = FACELETS.map(() => null)
    this.labs = FACELETS.map(() => null)
    this.last = null
    this.streak = this.odd = 0
  }

  feed(px: Pixels, now: number): Mapped | null {
    this.spots = findBlobs(px)
    return this.follow(this.spots, px.width, px.height, now, px)
  }

  /** The same from the spots alone: a real try is written down as numbers and played again. */
  follow(blobs: readonly Blob[], width: number, height: number, now: number, px: Pixels | null = null): Mapped | null {
    const began = performance.now(), lens = lensOf(width, height)
    const before = this.last && now - this.last.at < MOMENT_MS ? this.last.pose : null
    const looks = looksIn(px, lens, blobs, before)
    const got = this.count === 0 ? this.first(looks, before) : this.place(looks, before)
    this.why = { ...this.why, spots: blobs.length, looks: looks.length, shape: Math.round((looks[0]?.shape ?? 0) * 100), ms: Math.round(performance.now() - began) }
    if (!got) { if (!before) this.streak = 0; return null }
    const { look, name, fit, known } = got, pose = named(look.pose, name)
    const unit = lens.f / pose.t[2]
    const step = before ? (Math.hypot(pose.t[0] - before.t[0], pose.t[1] - before.t[1]) * unit) / unit + turnBetween(before, pose) / 25 : Infinity
    this.last = { pose, at: now }
    this.streak++
    // A blurred picture, or one that hardly fits, is good enough to follow by and not to learn from.
    if (this.streak > 2 && step < 0.6 && look.miss < 0.11 && look.matched / look.visible > 0.6) this.learn(look, name)
    return { pose, lens, matched: look.matched, visible: look.visible, fit, known }
  }

  /** Nothing known yet: it has to be a cube by its shape alone, and gets its names from how it is held now. */
  private first(looks: readonly Look[], before: Pose | null): { look: Look; name: Name; fit: number; known: number } | null {
    const look = looks.find((l) => l.matched >= 8 && l.miss < 0.1 && l.matched / l.visible > 0.7)
    if (!look) { this.why.state = 'none'; return null }
    const upright: Pose = before ?? { r: [1, 0, 0, 0, -1, 0, 0, 0, -1], t: [0, 0, 1] }
    const name = NAMES.reduce((a, n) => (turnBetween(named(look.pose, n), upright) < turnBetween(named(look.pose, a), upright) ? n : a))
    if (before && turnBetween(named(look.pose, name), before) > SMALL_TURN) this.streak = 0
    this.why.state = 'first'
    return { look, name, fit: 1, known: 0 }
  }

  private place(looks: readonly Look[], before: Pose | null): { look: Look; name: Name; fit: number; known: number } | null {
    const all = looks.flatMap((look) => NAMES.map((name) => {
      const { fit, known } = this.fitOf(look, name), turn = before ? turnBetween(named(look.pose, name), before) : 180
      const score = look.shape + fit * Math.min(1, known / 9) + (turn < SMALL_TURN ? 0.4 * (1 - turn / 90) : 0)
      return { look, name, fit, known, turn, score }
    })).sort((a, b) => b.score - a.score)
    const [best] = all
    if (!best) { this.why.state = 'none'; return null }
    if (best.turn < SMALL_TURN) {
      if (best.known < 4 || best.fit > 0.5) { this.odd = 0; this.why.state = 'follow'; return best }
      // Followed onto something else, or a side was turned: say so soon instead of learning it.
      if (++this.odd < 6) { this.why.state = 'odd'; return null }
    }
    // Come back, or moved too fast: only the colours can tell, and they have to tell clearly.
    const byColour = all.filter((a) => a.known >= 7).sort((a, b) => b.fit + b.look.shape * 0.5 - a.fit - a.look.shape * 0.5), top = byColour[0]
    const here = top && named(top.look.pose, top.name)
    const next = top && byColour.find((a) => turnBetween(named(a.look.pose, a.name), here) > 30)
    this.streak = 0
    if (!top || top.fit < 0.62 || (next && top.fit - next.fit < 0.1)) { this.why.state = 'unsure'; return null }
    this.odd = 0
    this.why.state = 'found'
    return top
  }

  /** The stickers known before, where this look and this name put them; each side may stand in its own shade. */
  private fitOf(look: Look, name: Name): { fit: number; known: number } {
    const ratios = new Map<number, number[]>()
    const cells: { side: number; light: Light; lab: Lab }[] = []
    for (let i = 0; i < 54; i++) {
      const want = this.lights[i], got = want && look.at.get(name.from[i])
      if (!got) continue
      const side = Math.floor(i / 9), list = ratios.get(side) ?? []
      list.push(lumaOf(got.light) / Math.max(0.01, lumaOf(want)))
      ratios.set(side, list)
      cells.push({ side, light: got.light, lab: this.labs[i]! })
    }
    if (!cells.length) return { fit: 0, known: 0 }
    const shade = new Map([...ratios].map(([s, r]) => [s, Math.max(0.3, Math.min(3, middle(r)))]))
    let good = 0
    for (const { side, light, lab } of cells) {
      const g = shade.get(side)!
      good += Math.max(0, 1 - apart(labOf([light[0] / g, light[1] / g, light[2] / g]), lab) / FAR)
    }
    return { fit: good / cells.length, known: cells.length }
  }

  private learn(look: Look, name: Name): void {
    for (let i = 0; i < 54; i++) {
      const got = look.at.get(name.from[i])
      if (!got?.clear || got.facing < 0.42) continue
      // Blown out by a lamp: it is noted, and gives way to any better look.
      const blown = got.light.filter((v) => v > 0.93).length >= 2
      const notes = this.notes[i]
      notes.push({ light: got.light, worth: got.facing - (blown ? 1 : 0) })
      if (notes.length > NOTES) notes.shift()
      const best = [...notes].sort((a, b) => b.worth - a.worth).slice(0, Math.max(3, Math.ceil(notes.length / 2)))
      const light = [0, 1, 2].map((c) => middle(best.map((n) => n.light[c]))) as unknown as Light
      this.lights[i] = light
      this.labs[i] = labOf(light)
    }
  }

  /** Every sticker known: which cube is it? `name` takes the map's own frame to the usual one. Null = go on looking. */
  read(): (WholeRead & { from: readonly number[] }) | null {
    if (this.count < 54) return null
    // Of the 24 ways round, the one where the six middles are most nearly the usual colours in the usual places.
    const goal = FACES.map((c) => labOf(NOMINAL[c]))
    const cost = (n: Name) => {
      const mids = FACES.map((_, f) => this.lights[n.from[f * 9 + 4]]!)
      const gain = mids[0].map((v, c) => NOMINAL.U[c] / Math.max(v, 0.004))
      return mids.reduce((s, l, f) => s + apart(labOf(l.map((v, c) => v * gain[c]) as unknown as Light), goal[f]), 0)
    }
    const name = NAMES.map((n) => ({ n, c: cost(n) })).reduce((a, b) => (b.c < a.c ? b : a)).n
    const sides = FACES.map((_, f): SideSample => Array.from({ length: 9 }, (_x, i) => this.lights[name.from[f * 9 + i]]!))
    const whole = readWhole(sides, true)
    return whole && cubeProblem(whole.cube) === null ? { ...whole, from: name.from } : null
  }

  /** The six colours as they look here and now. */
  palette(cube: CubeState, from: readonly number[]): Record<Face, Light> {
    return Object.fromEntries(FACES.map((c) => {
      const mine = [...cube].flatMap((x, i) => (x === c ? [this.lights[from[i]]!] : []))
      return [c, [0, 1, 2].map((k) => middle(mine.map((l) => l[k]))) as unknown as Light]
    })) as Record<Face, Light>
  }
}
