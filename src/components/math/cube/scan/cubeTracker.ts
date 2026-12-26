/**
 * Following the child's own cube, held any way (cube PRD §4.7) — pure: pictures in, a pose out.
 *
 * Nothing is remembered that the next picture cannot give again: every picture is searched from nothing, and
 * the last pose is only one more suggestion. So a cube that left and came back is found like the first time.
 * WHICH way it is held is told by its colours, which are known: 24 ways fit the shape, one fits the stickers.
 */
import { FACES, type Face } from '../../../../config/cube/cubeColors.ts'
import type { CubeState } from '../cubeModel.ts'
import { lensOf, posesOf, settle, sightsOf, turnBetween, type Lens, type Pose } from './cubePose.ts'
import { NOMINAL, labOf, type Light, type Pixels } from './facelets.ts'
import { findBlobs, findLattices } from './stickerBlobs.ts'

export interface Tracked {
  pose: Pose
  lens: Lens
  /** How well the colours fit, 0–1. */
  fit: number
  /** Stickers found where they should be, of those that can be seen. */
  matched: number
  visible: number
}

const LINEAR = Array.from({ length: 256 }, (_, v) => { const c = v / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4 })
const lumaOf = (l: Light) => 0.2126 * l[0] + 0.7152 * l[1] + 0.0722 * l[2]
/** A sticker this far from its colour says nothing more: a finger or a glint, whatever it is. */
const FAR = 45
/** Below these it is not this cube. */
const FITS = 0.5
const SEEN_PART = 0.4
/** The way it was held a moment ago is believed until another fits this much better. */
const HABIT = 0.06

export class CubeTracker {
  private cube: CubeState
  private readonly palette: Readonly<Record<Face, Light>>
  /** What the last picture held, for whoever watches a real try: spots, nine-grids, best colours, milliseconds. */
  why = { spots: 0, sides: [] as number[], fit: 0, ms: 0 }
  private last: { pose: Pose; at: number } | null = null

  constructor(cube: CubeState, palette?: Readonly<Record<Face, Light>>) {
    this.cube = cube
    this.palette = palette ?? NOMINAL
  }

  /** The cube after a turn (in colours, as the camera sees them). */
  setCube(cube: CubeState): void { this.cube = cube }

  feed(px: Pixels, now: number): Tracked | null {
    const began = performance.now(), lens = lensOf(px.width, px.height), blobs = findBlobs(px), lattices = findLattices(blobs)
    const before = this.last && now - this.last.at < 600 ? this.last.pose : null
    const guesses = lattices.flatMap((l) => posesOf(l, lens)).map((pose) => ({ pose, fit: this.fitOf(px, pose, lens, before) }))
    guesses.sort((a, b) => b.fit - a.fit)
    const tries = guesses.slice(0, 8).map((g) => g.pose)
    if (before) tries.push(before)
    let best: Tracked | null = null, top = 0
    for (const start of tries) {
      const { pose, matched, miss } = settle(start, lens, blobs)
      const visible = sightsOf(pose, lens).length
      if (!visible || matched < 5 || matched / visible < SEEN_PART || miss > 0.2 || pose.t[2] < 4) continue
      const worth = this.fitOf(px, pose, lens, before), fit = this.fitOf(px, pose, lens, null)
      // Leaning the other way fits one side nearly as well, but not the edge of the next one.
      const score = worth + 0.25 * (matched / visible) + 0.015 * matched - miss * 2
      if (fit >= FITS && score > top) { top = score; best = { pose, lens, fit, matched, visible } }
    }
    this.why = { spots: blobs.length, sides: lattices.map((l) => l.count), fit: Math.round((guesses[0]?.fit ?? 0) * 100), ms: Math.round(performance.now() - began) }
    if (best) this.last = { pose: best.pose, at: now }
    return best
  }

  /** The colours where this pose says they are; each side may stand in its own shade. */
  private fitOf(px: Pixels, pose: Pose, lens: Lens, before: Pose | null): number {
    const sides = new Map<number, { l: Light; want: Light }[]>()
    let count = 0
    for (const s of sightsOf(pose, lens, 0.3)) {
      const x = Math.round(s.x), y = Math.round(s.y), side = Math.floor(s.index / 9)
      count++
      if (x < 1 || y < 1 || x >= px.width - 1 || y >= px.height - 1) continue
      const sum = [0, 0, 0]
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const p = ((y + dy) * px.width + x + dx) * 4
        for (let c = 0; c < 3; c++) sum[c] += LINEAR[px.data[p + c] | 0]
      }
      const got = sides.get(side) ?? []
      got.push({ l: sum.map((v) => v / 9) as unknown as Light, want: this.palette[this.cube[s.index] as Face] ?? this.palette[FACES[0]] })
      sides.set(side, got)
    }
    if (!count) return 0
    let good = 0
    for (const cells of sides.values()) {
      const ratios = cells.map((c) => lumaOf(c.l) / Math.max(0.01, lumaOf(c.want))).sort((a, b) => a - b)
      const shade = Math.max(0.25, Math.min(3, ratios[ratios.length >> 1]))
      for (const { l, want } of cells) {
        const a = labOf(l.map((v) => v / shade) as unknown as Light), b = labOf(want)
        good += Math.max(0, 1 - Math.hypot((a[0] - b[0]) * 0.55, a[1] - b[1], a[2] - b[2]) / FAR)
      }
    }
    return good / count + (before && turnBetween(before, pose) < 35 ? HABIT : 0)
  }
}
