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
/** Two middles are spoken of: the cube stands so far round towards the second one, and may be so far from there. So near the
 * camera and with the top tipped, a side is hidden until it is turned 15 degrees. */
const ASIDE = { turned: 30, until: 12, off: 36 }
/**
 * The ring goes on about the top until it is so near. From further round it begins with the top only when that is far off, and mends the rest
 * on the way: "hold den gule midte øverst" was cut short after half a second by "den blå midte", with yellow on top all the time (2026-12-30).
 * At 45 the top looks straight into the camera, and there is no way round to count.
 */
const TOP = { good: 22, begins: 35, bad: 52 }
/** So nearly half round either way is as short: the way it began it goes on. */
const EITHER = 125
/** So near the front it is still mostly a carousel. */
const NEARLY = 40
/**
 * Asked for so long while the cube is in sight: it goes on as it is held, and the arrow finds its own side as in Løs. A small hand may
 * not manage it; and where a wrong cube was believed, a child who held it right was asked for ever (a drawn one, 2026-12-30).
 */
const PATIENT_MS = 20_000
/** The arrow found no side though it is held about as asked: the top a little better, so much of what is let go otherwise. */
const BETTER = 0.5
/** So much better the top; how far round it stands is as good as it was, or "følg pilen" was cut off by "den orange midte" after a second. */
const nearer = (off: { top: number; round: number }, want: Want) => off.top <= HELD.until.top * BETTER && within(off, 'off', want)
/** Nobody was looking in between. */
const GAP_MS = 1000

/** The way it is to be held before the camera (x right, y down, z away). */
export function poseOf({ up, front, aside }: Hold & { aside?: Face }, tip = TIP): Pose {
  if (aside) { const at = poseOf({ up, front }, tip), way = turnBy(at.r, NORMAL[up]), k = -ASIDE.turned * DEG * sideOf(up, front, aside); return { r: turnedRound(at.r, way, k), t: at.t } }
  const s = Math.sin(tip * DEG), c = Math.cos(tip * DEG)
  const to: [Vec, Vec][] = [[NORMAL[up], [0, -c, -s]], [NORMAL[front], [0, s, -c]], [cross(NORMAL[up], NORMAL[front]), cross([0, -c, -s], [0, s, -c])]]
  return { r: [0, 1, 2].flatMap((i) => [0, 1, 2].map((k) => to.reduce((n, [from, at]) => n + at[i] * from[k], 0) + 0)), t: [0, 0, 10] }
}
/** On which side of the front it is, counted as `round` is. */
const sideOf = (up: Face, front: Face, aside: Face): number => Math.sign(dot(cross(NORMAL[up], NORMAL[front]), NORMAL[aside]))
/** Turned about `n`, as the camera sees it. */
function turnedRound(r: readonly number[], n: Vec, a: number): number[] {
  const cols = [0, 1, 2].map((k): Vec => { const v: Vec = [r[k], r[3 + k], r[6 + k]], c = cross(n, v), d = dot(n, v) * (1 - Math.cos(a)); return [0, 1, 2].map((i) => v[i] * Math.cos(a) + c[i] * Math.sin(a) + n[i] * d) as unknown as Vec })
  return [0, 1, 2].flatMap((i) => cols.map((c) => c[i]))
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
  const round = Math.atan2(dot(up, cross(front, here)), dot(front, here)) / DEG - (want.aside ? ASIDE.turned * sideOf(want.up, want.front, want.aside) : 0)
  return { top, round: round > 180 ? round - 360 : round < -180 ? round + 360 : round }
}
const within = (off: { top: number; round: number }, how: 'until' | 'off', want: Want) => off.top <= HELD[how].top && Math.abs(off.round) <= (want.aside ? ASIDE : { until: HELD.until.round, off: HELD.off.round })[how]
/** Held about as it is asked for, so what is said of a trick is what is seen. */
export const heldSo = (pose: Pose, want: Want): boolean => within(offBy(pose, want), 'off', want)

/**
 * How the whole cube is to be turned to be held so: about this axis (as the camera sees it), forwards. First the top, then round it,
 * like a carousel. The ring brought the front straight to the camera instead: that tipped the top away, the ring asked for the top, and so
 * on. Whoever did what it showed got there one time in four (owner's iPad, 2026-12-30: "flies around").
 */
export interface Way { of: 'top' | 'round'; side: Face; axis: Vec }
export function wayTo(pose: Pose, want: Want, last: Way | null = null): Way {
  const up = turnBy(pose.r, NORMAL[want.up]), off = offBy(pose, want)
  if (!want.front || off.top > (last?.of === 'round' ? TOP.bad : last || within({ top: 0, round: off.round }, 'until', want) ? TOP.good : TOP.begins)) {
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
  /** It was held so last. */
  private so: Want | null = null
  private since: number | null = null
  /** Asked for so long now; and given up, until it is held so after all or another way is wanted. */
  private asked = 0
  private last = 0
  private gone = false
  /** Only a little better, for the arrow: "yellow on top" is true already, and says nothing. */
  better = false
  /** Which way to turn it, while it is asked for. */
  way: Way | null = null

  /** Another way than until now, or it is not held as it was asked for yet. */
  isNew(want: Want | null): boolean { return !!want && (!this.held || want.up !== this.want?.up || !!want.front && want.front !== this.want?.front) }

  /** The arrow cannot be drawn as it is held now: asked for again, and a little better. False when that is no help, or nobody could. */
  again(pose: Pose): boolean {
    if (!this.want || this.gone || nearer(offBy(pose, this.want), this.want)) return false
    this.held = false
    this.better = true
    this.since = null
    this.way = wayTo(pose, { up: this.want.up }, this.way)
    return true
  }

  /** `sure`: no hands are turning it at this moment. True while it has to be held another way first. */
  look(pose: Pose | null, want: Want | null, now: number, sure: boolean): boolean {
    if (want?.up !== this.want?.up || want?.front !== this.want?.front) {
      // Any front will do now: nothing to ask for when the top is where it was.
      if (!(want && this.want && want.up === this.want.up && !want.front)) {
        // A wrong turn was made good, and it goes on as it was held before: asked for again only if it is held quite otherwise by now.
        this.held = !!want && !!this.so && want.up === this.so.up && want.front === this.so.front && (!pose || within(offBy(pose, want), 'off', want))
        this.gone = this.better = false; this.asked = 0; this.way = null
      }
      this.want = want
      this.since = null
    }
    const dt = now - this.last
    this.last = now
    if (!want || this.gone && !(pose && within(offBy(pose, want), 'until', want))) return false
    this.gone = false
    if (!pose) return !this.held
    const off = offBy(pose, want)
    if (!this.held) {
      if (dt < GAP_MS) this.asked += dt
      if (this.asked >= PATIENT_MS) { this.gone = true; this.better = false; this.asked = 0; return false }
      if (this.better ? nearer(off, want) : within(off, 'until', want)) { this.held = true; this.so = want; this.better = false; this.since = null; this.asked = 0 }
      this.way = this.held ? null : wayTo(pose, this.better ? { up: want.up } : want, this.way)
      return !this.held
    }
    if (within(off, 'off', want) || !sure) { this.since = null; return false }
    this.since ??= now
    if (now - this.since >= HELD.ms) { this.held = false; this.since = null; this.way = wayTo(pose, want) }
    return !this.held
  }
}
