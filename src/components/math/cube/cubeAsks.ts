/**
 * What is asked of the child at this moment, on the way home, and where on the cube it is drawn — pure, so a drawn child
 * can play the whole game in a test: the guide's belief in, one thing to do out.
 */
import type { Face } from '../../../config/cube/cubeColors.ts'
import { facingOf, sideToBring, wayOf, type Way } from './cubeArrow.ts'
import { sideToShow } from './scan/cubeBelief.ts'
import type { CubeGuide } from './scan/cubeGuide.ts'
import type { Pose } from './scan/cubePose.ts'
import { SteadyPose } from './steadyPose.ts'

/** Out of sight: the arrow stands, then fades. A cube does not flip over between two pictures. */
const ARROW = { stands: 180, gone: 480 }
/** Another drawing has to be the right one for so long: arrow and ring changed places several times a second (owner's iPad, 2026-12-29). `ring`: away from an arrow; `arrow`: from the ring to one; `other`: from one arrow to another. */
const SETTLED = { ring: 500, arrow: 160, other: 320 }
/** What to do is said when it is seen how the cube is held, or after this long. */
const BLIND_MS = 1800
/** Nobody is holding it up: a drawing shows where, and later the voice says it. */
export const HERE_MS = 1400
const GONE_MS = 9000
/** By then it is written: no arrow is there to follow any more. Hands cover a cube for a second or two, so not at once. */
const UNSEEN_MS = 4000
/**
 * The cube is seen, but not whether the turn is made: the ring asks for a side that shows it, until it is seen this well.
 * Soon when hands have been at it (it was out of sight for a moment); otherwise the child is still looking at the arrow.
 * `rolled`: a side that turned like a wheel looks as if the whole cube lay a quarter round, so then it is asked soon; not a quarter
 * round, it is not made yet, and a blink of the camera must not take the arrow away.
 */
const HIDDEN = { ms: 5000, stirred: 1300, rolled: 900, wheel: 9000, quarter: [50, 130], blink: 120, facing: 0.5 }
/** Not asked anything for so long (all sides were looked at again, or a sheet was open): what was in sight before is no longer worth anything. */
const PAUSED_MS = 1000
/** The side that was asked for so short a while ago stays the one: two named in three seconds helped nobody (owner's iPad, 2026-12-28). */
const SAME_SIDE_MS = 5000

/** `bring`: turn the whole cube until this side comes. `turn`: the next turn. `nearer`: it is held too far away. `gone`: hold it up; `quiet`: only written so far. */
export type Asked = { what: 'bring'; side: Face } | { what: 'turn' } | { what: 'gone'; quiet?: boolean } | { what: 'nearer' }

/** So far it lies round now, in degrees, as a picture on a wall that is not straight. */
const rollOf = ({ r: a }: Pose, { r: b }: Pose): number => {
  const m = (i: number, j: number) => b[i * 3] * a[j * 3] + b[i * 3 + 1] * a[j * 3 + 1] + b[i * 3 + 2] * a[j * 3 + 2]
  return (Math.abs(Math.atan2(m(1, 0) - m(0, 1), m(0, 0) + m(1, 1))) * 180) / Math.PI
}

export class CubeAsks {
  /** How the turn is shown; null when the whole cube has to come round first. */
  way: Way | null = null
  /** Since when what is asked is drawn like this. */
  since = 0
  /** For so many ms no cube has been seen: after a while a drawing shows where it belongs. */
  away = 0
  /** The side that has to come round first. */
  bring: Face | null = null
  private readonly guide: CubeGuide
  private readonly held = new SteadyPose()
  /** Not chosen yet for this turn; and since when another way would be the right one. */
  private open = true
  private other: { way: Way | null; since: number } | null = null
  /** A side that would tell whether the turn is made. */
  private show: Face | null = null
  private hidden = 0
  private found = 0
  private blind = 0
  private stirred = false
  /** How it was held when this turn was first shown like this. */
  private before: Pose | null = null
  private last = 0
  private brought: { side: Face; at: number } | null = null
  constructor(guide: CubeGuide) { this.guide = guide }

  /** Another turn is asked for. */
  fresh(): void {
    this.bring = this.show = this.brought = null
    this.hidden = 0
    this.stirred = false
    this.open = true
    this.other = null
  }
  /** Where to draw it now, and how much of it is there; null when the cube is out of sight. Asked for whenever the screen is painted. */
  at(now: number): { pose: Pose; fade: number } | null {
    const old = now - this.held.seen, pose = this.held.at(now)
    return pose && old < ARROW.gone ? { pose, fade: Math.max(0, Math.min(1, (ARROW.gone - old) / (ARROW.gone - ARROW.stands))) } : null
  }
  /** A new way home. */
  begin(): void { this.fresh(); this.found = 0 }

  /** After every picture. Null while there is nothing to go by; `told`: something has been asked for already. */
  look(now: number, told: boolean): Asked | null {
    const { tracked } = this.guide.belief!
    if (now - this.last > PAUSED_MS) this.found = this.blind = this.hidden = 0
    this.last = now
    this.held.saw(tracked?.pose ?? null, now)
    if (tracked) this.blind = 0
    else { this.blind ||= now; if (now - this.blind > HIDDEN.blink) this.stirred = true }
    if (tracked && this.held.pose) {
      const was = this.bring, way = this.way
      this.bring = this.toBring(this.held.pose, now)
      if (this.bring) this.brought = { side: this.bring, at: now }
      if (this.bring !== was || (!was && this.way !== way)) this.since = now
    }
    const plain: Asked = this.bring ? { what: 'bring', side: this.bring } : { what: 'turn' }
    this.found ||= now
    this.away = tracked ? 0 : now - this.found
    if (tracked) { this.found = now; return plain }
    if (now - this.found > GONE_MS) return { what: 'gone' }
    if (told) return now - this.found > UNSEEN_MS ? { what: 'gone', quiet: true } : null
    return now - this.found > BLIND_MS ? plain : null
  }

  /** How it is shown from here. The first time at once, and then only when another way has been the right one for a while. */
  private choose(at: Pose, now: number): Way | null {
    const next = wayOf(at, this.guide.rest[0], this.open ? null : this.way), same = (a: Way | null, b: Way | null) => a === b || (!!a && !!b && a.how === b.how && a.side === b.side)
    if (this.open) { this.open = false; this.before = at; this.since = now; return (this.way = next) }
    if (same(next, this.way)) { this.other = null; return this.way }
    if (!this.other || !same(this.other.way, next)) this.other = { way: next, since: now }
    if (now - this.other.since < (!next ? SETTLED.ring : !this.way ? SETTLED.arrow : SETTLED.other)) return this.way
    this.other = null
    this.before = at
    return (this.way = next)
  }

  /** The side that has to come round, or null: what turns, and stickers that change with it, have to be in sight. */
  private toBring(at: Pose, now: number): Face | null {
    const turn = this.guide.rest[0], way = this.choose(at, now)
    // First the arrow has to be seen. Whether the turn is made is asked after that, or two sides are named at once.
    if (!way && !this.show) {
      this.hidden = 0
      const { brought } = this
      return sideToBring(at, turn, this.bring ?? (brought && now - brought.at < SAME_SIDE_MS ? brought.side : null))
    }
    // None of what is seen changes colour with this turn, or it may be made and this side does not say. A side that turns
    // like a wheel looks the same as a cube that is held on its side: that says nothing until the hands have been at it.
    const wheel = way?.how === 'wheel', round = wheel && this.before ? rollOf(this.before, at) : 0, rolled = round > HIDDEN.quarter[0] && round < HIDDEN.quarter[1]
    if ((!this.guide.doubt && this.guide.belief!.telling(turn)) || (wheel && !this.stirred && !rolled)) this.hidden = 0
    else this.hidden ||= now
    if (this.hidden && now - this.hidden > (rolled ? HIDDEN.rolled : wheel ? HIDDEN.wheel : this.stirred ? HIDDEN.stirred : HIDDEN.ms)) this.show ??= sideToShow(this.guide.cube, turn)
    if (this.show && facingOf(at, this.show) > HIDDEN.facing) { this.show = null; this.hidden = 0; this.before = at }
    return this.show ?? (this.way ? null : sideToBring(at, turn, this.bring))
  }
}
