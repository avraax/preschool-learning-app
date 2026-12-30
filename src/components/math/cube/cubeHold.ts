/**
 * Holding the cube as Lær asks for it (PRD 02 D12, §4.2) — pure. The top is tipped towards the camera, so the top and the
 * front are both in sight: held straight, a sixth of the arrows had no side to lie on, and the flower could not be seen.
 */
import { FACES, OPPOSITE, type Face } from '../../../config/cube/cubeColors.ts'
import { NORMAL, cross, type Hold, type Vec } from './cubeModel.ts'
import type { Want } from './learnGuide.ts'
import { turnBetween, turnBy, type Pose } from './scan/cubePose.ts'

const TIP = 45, DEG = Math.PI / 180
/** Asked for until it is held about so; and again only when it has been far from it for a while, or it would nag a small hand. */
const HELD = { until: 42, off: 55, ms: 1500 }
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
const fronts = (want: Want): Face[] => (want.front ? [want.front] : FACES.filter((f) => f !== want.up && f !== OPPOSITE[want.up]))

/** Degrees from how it is asked for; any front will do when none is named. */
export const offBy = (pose: Pose, want: Want): number => Math.min(...fronts(want).map((front) => turnBetween(pose, poseOf({ up: want.up, front }))))

const between = (a: Vec, b: Vec) => Math.acos(Math.max(-1, Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2]))) / DEG
/** The side to bring round first: the top until it is on top, then the front. `now`: the one until now, which it stays a little longer. */
export function firstSide(pose: Pose, want: Want, now: Face | null = null): Face {
  const top = poseOf({ up: want.up, front: fronts(want)[0] })
  return !want.front || between(turnBy(pose.r, NORMAL[want.up]), turnBy(top.r, NORMAL[want.up])) > HELD.until - (now === want.up ? 12 : 0) ? want.up : want.front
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

  /** `sure`: no hands are turning it at this moment. True while it has to be held another way first. */
  look(pose: Pose | null, want: Want | null, now: number, sure: boolean): boolean {
    if (want?.up !== this.want?.up || want?.front !== this.want?.front) {
      // Any front will do now: nothing to ask for when the top is where it was.
      if (!(want && this.want && want.up === this.want.up && !want.front)) { this.held = this.gone = false; this.asked = 0 }
      this.want = want
      this.since = null
    }
    const dt = now - this.last
    this.last = now
    if (!want || this.gone && !(pose && offBy(pose, want) <= HELD.until)) return false
    this.gone = false
    if (!pose) return !this.held
    const off = offBy(pose, want)
    if (!this.held) {
      if (dt < GAP_MS) this.asked += dt
      if (this.asked >= PATIENT_MS) { this.gone = true; this.asked = 0; return false }
      if (off <= HELD.until) { this.held = true; this.since = null; this.asked = 0 }
      return !this.held
    }
    if (off <= HELD.off || !sure) { this.since = null; return false }
    this.since ??= now
    if (now - this.since >= HELD.ms) { this.held = false; this.since = null }
    return !this.held
  }
}
