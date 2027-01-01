/**
 * Holding the cube as Lær asks for it (PRD 02 D12, §10) — pure. As people hold one up to a camera by themselves: one side straight to it,
 * the top up (the owner's own tries: that side 0.9–1.0, the top tipped −14 to 21 degrees, hardly ever round). It was asked for tipped 45 degrees
 * forwards; every hand let it sink back from there, and then arrow and ring came in turns for half a minute (owner's iPad, SU7K9, 2026-12-31).
 */
import type { Face } from '../../../config/cube/cubeColors.ts'
import { NORMAL, cross, type Hold, type Vec } from './cubeModel.ts'
import type { Want } from './learnGuide.ts'
import { turnBy, type Pose } from './scan/cubePose.ts'

const TIP = 12, DEG = Math.PI / 180
/**
 * Asked for until it is held about so; and again only when it has been quite otherwise for a while. In degrees. `roll`: how far the top is round
 * to one side; `fore`, `back`: how far it is tipped towards the camera or away from it; `round`: how far the front is from the camera.
 */
interface Loose { roll: number; fore: number; back: number; round: number }
const HELD: { until: Loose; off: Loose; ms: number; /** One who was told to find something turns it over and looks: that is not to be interrupted. */ searching: number } = { until: { roll: 30, fore: 52, back: 34, round: 28 }, off: { roll: 50, fore: 66, back: 50, round: 58 }, ms: 1500, searching: 6000 }
/**
 * Two middles are spoken of: turned so far towards the second one that both are plainly in sight. That is asked for once for each piece; let go
 * again it is still held with the front in front, and that is enough for every arrow. The front stays the nearer one: past the middle the hands
 * sank back to the other side, and it was asked for once more.
 */
const ASIDE = { turned: 36, until: 10 }
/** Nearly half round, either way is as short: the way it began it goes on. */
const EITHER = 125
/**
 * Asked for so long while the cube is in sight: it goes on as it is held, and the arrow finds its own side. A small hand may not manage it; and
 * where a wrong cube was believed, a child who held it right was asked for ever (a drawn one, 2026-12-30). A second side is worth less.
 */
const PATIENT_MS = 20_000, PATIENT_ASIDE_MS = 7000
/** Nobody was looking in between. */
const GAP_MS = 1000
/** What the ring shows changes only when it has been another way for so long, and so much: following every picture it turned round on whoever turned a little too far. */
const RING = { ms: 450, degrees: 40 }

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
/** Where the top belongs. */
const ABOVE: Vec = [0, -Math.cos(TIP * DEG), -Math.sin(TIP * DEG)]

/** How it stands, in degrees. `tip`: the top towards the camera (+) or away; `roll`: round to one side; `round`: from the front to the camera, with its sign (0 when any front will do), and `aside` from where two are seen. */
export interface Stand { tip: number; roll: number; round: number; aside: number }
export function standOf(pose: Pose, want: Want): Stand {
  const up = turnBy(pose.r, NORMAL[want.up]), tip = Math.asin(Math.max(-1, Math.min(1, -up[2]))) / DEG, roll = Math.atan2(up[0], -up[1]) / DEG
  if (!want.front) return { tip, roll, round: 0, aside: 0 }
  const eye = unit(pose.t.map((v) => -v) as unknown as Vec), k = dot(eye, up), here = unit([eye[0] - up[0] * k, eye[1] - up[1] * k, eye[2] - up[2] * k]), front = turnBy(pose.r, NORMAL[want.front])
  const round = Math.atan2(dot(up, cross(front, here)), dot(front, here)) / DEG
  return { tip, roll, round, aside: want.aside ? whole(round - ASIDE.turned * sideOf(want.up, want.front, want.aside)) : 0 }
}
const whole = (a: number) => (a > 180 ? a - 360 : a < -180 ? a + 360 : a)
const isUp = (s: Stand, by: Loose) => Math.abs(s.roll) <= by.roll && s.tip <= by.fore && s.tip >= -by.back
/** Held about as it is asked for, so what is said of a trick is what is seen. */
export const heldSo = (pose: Pose, want: Want): boolean => { const s = standOf(pose, want); return isUp(s, HELD.off) && Math.abs(s.round) <= HELD.off.round }
/** The top is on top, whatever is in front. */
export const topUp = (pose: Pose, up: Face): boolean => isUp(standOf(pose, { up }), HELD.off)

/**
 * How the whole cube is to be turned to be held so: about this axis (as the camera sees it), forwards. First the top, then round it, like a
 * carousel, so the top stays where it is.
 */
export interface Way { of: 'top' | 'round'; side: Face; axis: Vec }
function wayTo(pose: Pose, want: Want, last: Way | null): Way {
  const up = turnBy(pose.r, NORMAL[want.up]), s = standOf(pose, want)
  // Begun with the top it is brought right up; on the way round it may be a little off.
  if (!want.front || !isUp(s, last?.of === 'round' ? HELD.off : HELD.until)) {
    const axis = cross(up, ABOVE), long = Math.hypot(...axis)
    // Upside down: any way is as good; forwards is what a hand does.
    return { of: 'top', side: want.up, axis: long < 0.35 && between(up, ABOVE) > 90 ? [1, 0, 0] : unit(axis) }
  }
  const left = want.aside ? s.aside : s.round
  return { of: 'round', side: want.front, axis: left < 0 ? unit([-up[0], -up[1], -up[2]]) : unit(up) }
}
export { wayTo }

/** Is it to be asked for now? */
export class HoldAsk {
  private want: Want | null = null
  private held = false
  /** It was held so last. */
  private so: Want | null = null
  private since: number | null = null
  /** Asked for so long now; and given up, until it is held so after all or another way is wanted: what it was that would not come. */
  private asked = 0
  private last = 0
  gone: 'top' | 'front' | 'aside' | null = null
  /** The ring would go another way by now: since when. */
  private other = 0
  /** Which way to turn it, while it is asked for. It stands still while it is right enough. */
  way: Way | null = null

  /** Another way than until now, or it is not held as it was asked for yet. */
  isNew(want: Want | null): boolean { return !!want && (!this.held || want.up !== this.want?.up || !!want.front && (want.front !== this.want?.front || !!want.aside && want.aside !== this.want?.aside)) }

  /** `sure`: no hands are turning it at this moment. `searching`: it was asked to look for something, and does. True while it has to be held another way first. */
  look(pose: Pose | null, want: Want | null, now: number, sure: boolean, searching = false): boolean {
    if (want?.up !== this.want?.up || want?.front !== this.want?.front || want?.aside !== this.want?.aside) {
      // Any front will do now, or one of two: nothing to ask for when it is held so already.
      if (!(want && this.want && want.up === this.want.up && (!want.front || (want.front === this.want.front && !want.aside)))) {
        // A wrong turn was made good, and it goes on as it was held before: asked for again only if it is held quite otherwise by now.
        const { so } = this
        this.held = !!want && !!so && want.up === so.up && want.front === so.front && (!want.aside || want.aside === so.aside) && (!pose || heldSo(pose, want))
        // Given up already because the top will not come up: another front is not worth asking for either.
        if (this.gone !== 'top' || !want || pose && topUp(pose, want.up)) this.gone = null
        this.asked = 0; this.way = null
      }
      this.want = want
      this.since = null
    }
    const dt = now - this.last
    this.last = now
    if (!want || this.gone && !(pose && (this.right(pose, want) || this.gone === 'top' && topUp(pose, want.up)))) return false
    this.gone = null
    if (!pose) return !this.held
    if (!this.held) {
      if (dt < GAP_MS) this.asked += dt
      if (this.right(pose, want)) { this.held = true; this.so = want; this.since = null; this.asked = 0; this.way = null; return false }
      // The front is in front already, and only the second side is wanted too: that is worth less.
      const only = !!want.aside && this.right(pose, { up: want.up, front: want.front })
      if (this.asked >= (only ? PATIENT_ASIDE_MS : PATIENT_MS)) { this.gone = only ? 'aside' : topUp(pose, want.up) ? 'front' : 'top'; this.asked = 0; this.way = null; return false }
      this.lead(pose, want, now)
      return true
    }
    if (heldSo(pose, want) || !sure) { this.since = null; return false }
    this.since ??= now
    if (now - this.since >= (searching ? HELD.searching : HELD.ms)) { this.held = false; this.since = null; this.way = null; this.lead(pose, want, now) }
    return !this.held
  }

  private right(pose: Pose, want: Want): boolean {
    // Round it goes about the top as that is held, so a top that is a little too far tipped is not worth going on for: past the front, and back again.
    const s = standOf(pose, want)
    return isUp(s, this.way?.of === 'round' ? HELD.off : HELD.until) && (want.aside ? Math.abs(s.aside) <= ASIDE.until : Math.abs(s.round) <= HELD.until.round)
  }
  private lead(pose: Pose, want: Want, now: number): void {
    const next = wayTo(pose, want, this.way), was = this.way
    // Round it goes on about the top as it stands now; nearly half round, and for a moment past the end, the way it went.
    if (was && was.of === next.of && was.side === next.side) {
      const back = was.of === 'round' && dot(was.axis, turnBy(pose.r, NORMAL[want.up])) * dot(next.axis, turnBy(pose.r, NORMAL[want.up])) < 0
      if (!back && (next.of === 'round' || between(was.axis, next.axis) < RING.degrees)) { this.other = 0; if (next.of === 'round') this.way = next; return }
      this.other ||= now
      const far = back && Math.abs(standOf(pose, want).round) > EITHER
      if (far || now - this.other < RING.ms) { if (back) this.way = { ...next, axis: [-next.axis[0], -next.axis[1], -next.axis[2]] }; return }
    }
    this.other = 0
    this.way = next
  }
}
