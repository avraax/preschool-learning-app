/**
 * Holding the cube as Lær asks for it (PRD 02 D12, §4.2) — pure. The top is tipped towards the camera, so the top and the
 * front are both in sight: held straight, a sixth of the arrows had no side to lie on, and the flower could not be seen.
 */
import type { Face } from '../../../config/cube/cubeColors.ts'
import { NORMAL, cross, type Hold, type Vec } from './cubeModel.ts'
import type { Want } from './learnGuide.ts'
import { turnBy, type Pose } from './scan/cubePose.ts'

const TIP = 45, DEG = Math.PI / 180
/**
 * Asked for until it is held about so; and again only when it has been far from it for a while, or it would nag a small hand. In degrees:
 * how far the top is from where it belongs, and how far round the cube stands. Counted apart: a little of both was too much together.
 */
const HELD = { until: { top: 28, round: 26 }, off: { top: 55, round: 52 }, ms: 1500 }
/** The ring goes on about the top until it is so near, and comes back to it only from further away: it named the two in turns. */
const TOP = { good: 22, bad: 52 }
/** So nearly half round either way is as short: the way it began it goes on. */
const EITHER = 125
/** So near the front it is still mostly a carousel. */
const NEARLY = 40
/**
 * Asked for so long while the cube is in sight: it goes on as it is held, and the arrow finds its own side as in Løs. A small hand may
 * not manage it; and where a wrong cube was believed, a child who held it right was asked for ever (a drawn one, 2026-12-30).
 */
const PATIENT_MS = 20_000
/** Nobody was looking in between. */
const GAP_MS = 1000

/** The way it is to be held before the camera (x right, y down, z away). */
export function poseOf({ up, front }: Hold, tip = TIP): Pose {
  const s = Math.sin(tip * DEG), c = Math.cos(tip * DEG)
  const to: [Vec, Vec][] = [[NORMAL[up], [0, -c, -s]], [NORMAL[front], [0, s, -c]], [cross(NORMAL[up], NORMAL[front]), cross([0, -c, -s], [0, s, -c])]]
  return { r: [0, 1, 2].flatMap((i) => [0, 1, 2].map((k) => to.reduce((n, [from, at]) => n + at[i] * from[k], 0) + 0)), t: [0, 0, 10] }
}
const between = (a: Vec, b: Vec) => Math.acos(Math.max(-1, Math.min(1, dot(a, b)))) / DEG
const dot = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const unit = (v: Vec): Vec => { const l = Math.hypot(...v) || 1; return [v[0] / l, v[1] / l, v[2] / l] }
/** Where the top belongs: up, and tipped towards the camera. */
const ABOVE: Vec = [0, -Math.cos(TIP * DEG), -Math.sin(TIP * DEG)]

/** How far it is from how it is asked for: the top, and then round it to the front (with its sign; 0 when any front will do). */
export function offBy(pose: Pose, want: Want): { top: number; round: number } {
  const up = turnBy(pose.r, NORMAL[want.up]), top = between(up, ABOVE)
  if (!want.front) return { top, round: 0 }
  const eye = unit(pose.t.map((v) => -v) as unknown as Vec), k = dot(eye, up), here = unit([eye[0] - up[0] * k, eye[1] - up[1] * k, eye[2] - up[2] * k]), front = turnBy(pose.r, NORMAL[want.front])
  return { top, round: Math.atan2(dot(up, cross(front, here)), dot(front, here)) / DEG }
}
const within = (off: { top: number; round: number }, most: { top: number; round: number }) => off.top <= most.top && Math.abs(off.round) <= most.round
/** Held about as it is asked for, so what is said of a trick is what is seen. */
export const heldSo = (pose: Pose, want: Want): boolean => within(offBy(pose, want), HELD.off)

/**
 * How the whole cube is to be turned to be held so: about this axis (as the camera sees it), forwards. First the top, then round it,
 * like a carousel. The ring brought the front straight to the camera instead: that tipped the top away, the ring asked for the top, and so
 * on. Whoever did what it showed got there one time in four (owner's iPad, 2026-12-30: "flies around").
 */
export interface Way { of: 'top' | 'round'; side: Face; axis: Vec }
export function wayTo(pose: Pose, want: Want, last: Way | null = null): Way {
  const up = turnBy(pose.r, NORMAL[want.up]), off = offBy(pose, want)
  if (!want.front || off.top > (last?.of === 'round' ? TOP.bad : TOP.good)) {
    const axis = cross(up, ABOVE), long = Math.hypot(...axis)
    // Upside down: any way is as good; forwards is what a hand does.
    return { of: 'top', side: want.up, axis: long < 0.35 && off.top > 90 ? (last?.of === 'top' ? last.axis : [1, 0, 0]) : unit(axis) }
  }
  const was = last?.of === 'round' && last.side === want.front ? Math.sign(dot(last.axis, up)) : 0
  const s = (was && Math.abs(off.round) > EITHER ? was : Math.sign(off.round)) || 1
  // On the way round the top is mended a little too, or it drifts off and has to be asked for again.
  const mend = cross(up, ABOVE), round = Math.max(NEARLY, Math.abs(off.round)) * DEG * s
  return { of: 'round', side: want.front, axis: unit([0, 1, 2].map((i) => up[i] * round + mend[i]) as unknown as Vec) }
}

/** Is it to be asked for now? */
export class HoldAsk {
  private want: Want | null = null
  private held = false
  private since: number | null = null
  /** Asked for so long now; and given up, until it is held so after all or another way is wanted. */
  private asked = 0
  private last = 0
  private gone = false
  /** Which way to turn it, while it is asked for. */
  way: Way | null = null

  /** `sure`: no hands are turning it at this moment. True while it has to be held another way first. */
  look(pose: Pose | null, want: Want | null, now: number, sure: boolean): boolean {
    if (want?.up !== this.want?.up || want?.front !== this.want?.front) {
      // Any front will do now: nothing to ask for when the top is where it was.
      if (!(want && this.want && want.up === this.want.up && !want.front)) { this.held = this.gone = false; this.asked = 0; this.way = null }
      this.want = want
      this.since = null
    }
    const dt = now - this.last
    this.last = now
    if (!want || this.gone && !(pose && within(offBy(pose, want), HELD.until))) return false
    this.gone = false
    if (!pose) return !this.held
    const off = offBy(pose, want)
    if (!this.held) {
      if (dt < GAP_MS) this.asked += dt
      if (this.asked >= PATIENT_MS) { this.gone = true; this.asked = 0; return false }
      if (within(off, HELD.until)) { this.held = true; this.since = null; this.asked = 0 }
      this.way = this.held ? null : wayTo(pose, want, this.way)
      return !this.held
    }
    if (within(off, HELD.off) || !sure) { this.since = null; return false }
    this.since ??= now
    if (now - this.since >= HELD.ms) { this.held = false; this.since = null; this.way = wayTo(pose, want) }
    return !this.held
  }
}
