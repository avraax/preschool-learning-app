/**
 * Where the cube is, for what is drawn on it, and how long nobody has held it up — pure. What `cubeAsks.ts` (Løs) and
 * `learnAsks.ts` (Lær) have in common.
 */
import { SteadyPose } from './steadyPose.ts'
import type { Pose } from './scan/cubePose.ts'

/** Out of sight: the arrow stands, then fades. Nearly always it is the child's own hands, in the middle of the very turn it shows. */
const ARROW = { stands: 900, gone: 1500 }
/**
 * Nobody is holding it up: a drawing shows where, together with the words, and later the voice says it. Not for hands that are
 * turning a side: they cover the cube for some seconds, and the drawing came in the middle of every other turn (owner, 2026-12-29).
 */
export const HERE_MS = 5000
export const GONE_MS = 9000
/** What to do is said when it is seen how the cube is held, or after this long. */
export const BLIND_MS = 1800
/** Not asked anything for so long (all sides were looked at again, or a sheet was open): what was in sight before is no longer worth anything. */
export const PAUSED_MS = 1000

/** Drawn at `now`, and how much of it is there; null when the cube is out of sight. */
export function drawnAt(held: SteadyPose, now: number): { pose: Pose; fade: number } | null {
  const old = now - held.seen, pose = held.at(now)
  return pose && old < ARROW.gone ? { pose, fade: Math.max(0, Math.min(1, (ARROW.gone - old) / (ARROW.gone - ARROW.stands))) } : null
}
