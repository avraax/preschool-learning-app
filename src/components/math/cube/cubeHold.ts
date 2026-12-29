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

  /** `sure`: no hands are turning it at this moment. True while it has to be held another way first. */
  look(pose: Pose | null, want: Want | null, now: number, sure: boolean): boolean {
    if (want?.up !== this.want?.up || want?.front !== this.want?.front) {
      // Any front will do now: nothing to ask for when the top is where it was.
      if (!(want && this.want && want.up === this.want.up && !want.front)) this.held = false
      this.want = want
      this.since = null
    }
    if (!want) return false
    if (!pose) return !this.held
    const off = offBy(pose, want)
    if (!this.held) { if (off <= HELD.until) { this.held = true; this.since = null } return !this.held }
    if (off <= HELD.off || !sure) { this.since = null; return false }
    this.since ??= now
    if (now - this.since >= HELD.ms) { this.held = false; this.since = null }
    return !this.held
  }
  /** Held well enough: the child went on as it is. */
  fine(): void { this.held = true; this.since = null }
}
