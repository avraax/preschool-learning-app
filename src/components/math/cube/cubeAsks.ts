/**
 * What is asked of the child at this moment, on the way home, and where on the cube it is drawn — pure, so a drawn child
 * can play the whole game in a test: the guide's belief in, one thing to do out.
 */
import { FACES, type Face } from '../../../config/cube/cubeColors.ts'
import { facingOf, sideFor, sideToBring } from './cubeArrow.ts'
import { sideToShow, sidesThatTell } from './scan/cubeBelief.ts'
import type { CubeGuide } from './scan/cubeGuide.ts'
import type { Pose } from './scan/cubePose.ts'
import { SteadyPose } from './steadyPose.ts'

/** Out of sight: the arrow stands, then fades. Nearly always it is the child's own hands, in the middle of the very turn it shows. */
const ARROW = { stands: 900, gone: 1500 }
/** Another drawing has to be the right one for so long: arrow and ring changed places several times a second (owner's iPad, 2026-12-29). `ring`: away from an arrow; `arrow`: from the ring to one; `other`: from one arrow to another. */
const SETTLED = { ring: 500, arrow: 160, other: 320 }
/** What to do is said when it is seen how the cube is held, or after this long. */
const BLIND_MS = 1800
/**
 * Nobody is holding it up: a drawing shows where, together with the words, and later the voice says it. Not for hands that are
 * turning a side: they cover the cube for some seconds, and the drawing came in the middle of every other turn (owner, 2026-12-29).
 */
export const HERE_MS = 5000
const GONE_MS = 9000
const UNSEEN_MS = HERE_MS
/**
 * The cube is seen, but not whether the turn is made: the ring asks for a side that shows it, until it is seen this well.
 * Soon when hands have been at it (it was out of sight for a moment); otherwise the child is still looking at the arrow.
 * `sides`: when so many did not say it, the arrow stands: more of that is only a nuisance.
 */
const HIDDEN = { ms: 5000, stirred: 1300, blink: 120, facing: 0.5, sides: 2 }
/**
 * The side that was asked for is here, and what it says has not sunk in yet: nothing is drawn or said until it is plain that
 * the turn is not made. The arrow came at once, so a cube that was whole was turned on, four times (owner's iPad, 2026-12-29).
 */
const CHECK = { sure: 450, most: 3000 }
/** Not asked anything for so long (all sides were looked at again, or a sheet was open): what was in sight before is no longer worth anything. */
const PAUSED_MS = 1000
/** The side that was asked for so short a while ago stays the one: two named in three seconds helped nobody (owner's iPad, 2026-12-28). */
const SAME_SIDE_MS = 5000

/** `bring`: turn the whole cube until this side comes. `turn`: the next turn. `nearer`: it is held too far away. `gone`: hold it up; `quiet`: only written so far. */
export type Asked = { what: 'bring'; side: Face } | { what: 'turn' } | { what: 'gone'; quiet?: boolean } | { what: 'nearer' }

export class CubeAsks {
  /** The side the turn is shown on; null when the whole cube has to come round first. */
  side: Face | null = null
  /** Since when what is asked is drawn like this. */
  since = 0
  /** For so many ms no cube has been seen: after a while a drawing shows where it belongs. */
  away = 0
  /** The side that has to come round first. */
  bring: Face | null = null
  private readonly guide: CubeGuide
  private readonly held = new SteadyPose()
  /** Not chosen yet for this turn; and since when another side would be the right one. */
  private open = true
  private other: { side: Face | null; since: number } | null = null
  /** A side that would tell whether the turn is made. */
  private show: Face | null = null
  /** Those that were shown and did not. */
  private shown: Face[] = []
  private hidden = 0
  private found = 0
  private blind = 0
  private stirred = false
  /** It was plain that this turn is not made. */
  private sure = false
  /** The sides on which it is seen that it is. */
  private tell: readonly Face[] = []
  /** Looking whether the turn is made: until when at most, and since when it is plain that it is not. */
  private checks = 0
  private plain = 0
  private last = 0
  private brought: { side: Face; at: number } | null = null
  constructor(guide: CubeGuide) { this.guide = guide }

  /** Another turn is asked for. */
  fresh(): void {
    this.bring = this.show = this.brought = null
    this.hidden = this.checks = this.plain = 0
    this.stirred = this.sure = false
    this.open = true
    this.other = null
    this.shown = []
  }
  /** Where to draw it now, and how much of it is there; null when the cube is out of sight. Asked for whenever the screen is painted. */
  at(now: number): { pose: Pose; fade: number } | null {
    if (this.checks) return null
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
      const was = this.bring, side = this.side
      this.bring = this.toBring(this.held.pose, now)
      if (this.bring) this.brought = { side: this.bring, at: now }
      if (this.bring !== was || (!was && this.side !== side)) this.since = now
    }
    const plain: Asked = this.bring ? { what: 'bring', side: this.bring } : { what: 'turn' }
    this.found ||= now
    this.away = tracked ? 0 : now - this.found
    if (tracked) { this.found = now; return this.checking(now) ? null : plain }
    if (now - this.found > GONE_MS) return { what: 'gone' }
    if (told) return now - this.found > UNSEEN_MS ? { what: 'gone', quiet: true } : null
    return now - this.found > BLIND_MS ? plain : null
  }

  private checking(now: number): boolean {
    if (!this.checks) return false
    if (this.guide.doubt || !this.guide.belief!.telling(this.guide.rest[0])) this.plain = 0
    else this.plain ||= now
    if (now < this.checks && !(this.plain && now - this.plain >= CHECK.sure)) return true
    this.checks = this.plain = 0
    this.since = now
    return false
  }

  /** Where it is shown. The first time at once, and then only when another side has been the right one for a while. */
  private choose(at: Pose, now: number): Face | null {
    if (this.open) this.tell = sidesThatTell(this.guide.cube, this.guide.rest[0])
    const next = sideFor(at, this.guide.rest[0], this.open ? null : this.side, this.tell)
    if (this.open) { this.open = false; this.since = now; return (this.side = next) }
    if (next === this.side) { this.other = null; return next }
    if (this.other?.side !== next) this.other = { side: next, since: now }
    if (now - this.other!.since < (!next ? SETTLED.ring : !this.side ? SETTLED.arrow : SETTLED.other)) return this.side
    this.other = null
    return (this.side = next)
  }

  /** The side that has to come round, or null: what turns, and stickers that change with it, have to be in sight. */
  private toBring(at: Pose, now: number): Face | null {
    const turn = this.guide.rest[0], side = this.choose(at, now)
    // First the arrow has to be seen. Whether the turn is made is asked after that, or two sides are named at once.
    if (!side && !this.show) {
      this.hidden = 0
      const { brought } = this
      return sideToBring(at, turn, this.bring ?? (brought && now - brought.at < SAME_SIDE_MS ? brought.side : null), this.tell)
    }
    // None of what is seen changes colour with this turn, or it may be made and this side does not say.
    const plain = !this.guide.doubt && this.guide.belief!.telling(turn)
    if (plain) this.sure = true
    // It was plain, and now it is not: something was done to it.
    else if (this.sure) this.stirred = true
    if (this.checks || plain) this.hidden = 0
    else this.hidden ||= now
    if (!this.show && this.shown.length < HIDDEN.sides && this.hidden && now - this.hidden > (this.stirred ? HIDDEN.stirred : HIDDEN.ms)) {
      // One that is in sight already has said what it can.
      this.show = sideToShow(this.guide.cube, turn, [...this.shown, ...FACES.filter((f) => facingOf(at, f) > HIDDEN.facing)])
    }
    if (this.show && facingOf(at, this.show) > HIDDEN.facing) { this.shown.push(this.show); this.show = null; this.hidden = 0; this.checks = now + CHECK.most }
    return this.show ?? (this.side ? null : sideToBring(at, turn, this.bring, this.tell))
  }
}
