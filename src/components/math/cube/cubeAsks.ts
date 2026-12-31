/**
 * What is asked of the child at this moment in Løs, on the way home, and where on the cube it is drawn — pure, so a drawn child
 * can play the whole game in a test: the guide's belief in, one thing to do out. Lær has its own (`learnAsks.ts`).
 */
import { FACES, type Face } from '../../../config/cube/cubeColors.ts'
import { facingOf, sideFor, sideToBring } from './cubeArrow.ts'
import { sideToShow, sidesThatTell } from './scan/cubeBelief.ts'
import { BLIND_MS, GONE_MS, HERE_MS, PAUSED_MS, drawnAt } from './cubeInSight.ts'
import type { Want } from './learnGuide.ts'
import type { CubeGuide } from './scan/cubeGuide.ts'
import type { Vec } from './cubeModel.ts'
import type { Pose } from './scan/cubePose.ts'
import { SteadyPose } from './steadyPose.ts'

/** Another drawing has to be the right one for so long: arrow and ring changed places several times a second (owner's iPad, 2026-12-29). `ring`: away from an arrow; `arrow`: from the ring to one; `other`: from one arrow to another. */
const SETTLED = { ring: 500, arrow: 160, other: 320 }
/**
 * A turn was just seen: for so long the hands are still on the cube, and it is read as standing a quarter round now and then. The arrow may
 * change its side freely (the tick is still there), and no ring comes and no other hold is asked for: they stood there for half a second, for
 * nothing (2026-12-30).
 */
const FRESH_MS = 500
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
/** The side that was asked for so short a while ago stays the one: two named in three seconds helped nobody (owner's iPad, 2026-12-28). */
const SAME_SIDE_MS = 5000

/** `bring`: turn the whole cube until this side comes. `turn`: the next turn. `nearer`: it is held too far away. `gone`: hold it up; `quiet`: only written so far. */
export type Asked = { what: 'bring'; side: Face } | { what: 'turn' } | { what: 'gone'; quiet?: boolean } | { what: 'nearer' }
  /** Lær: hold it another way first; and, no arrow yet, what to look for is asked or pointed at. */
  | { what: 'hold'; want: Want } | { what: 'find' }

/** What the screen needs to know of either, to draw it. */
export interface Asks {
  readonly side: Face | null
  readonly since: number
  readonly away: number
  readonly bring: Face | null
  readonly about: Vec | null
  fresh(): void
  begin(): void
  at(now: number): { pose: Pose; fade: number } | null
  look(now: number, told: boolean): Asked | null
}

export class CubeAsks implements Asks {
  /** The side the turn is shown on; null when the whole cube has to come round first. */
  side: Face | null = null
  /** Since when what is asked is drawn like this. */
  since = 0
  /** For so many ms no cube has been seen: after a while a drawing shows where it belongs. */
  away = 0
  /** The side that has to come round first. */
  bring: Face | null = null
  /** The ring brings `bring` the shortest way. */
  readonly about = null
  private readonly guide: CubeGuide
  private readonly held = new SteadyPose()
  /** Not chosen yet for this turn; and since when another side would be the right one. */
  private open = true
  private openFrom = 0
  /** No side for the arrow yet, and too soon to ask for one. */
  private pending = false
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
    this.openFrom = 0
    this.pending = false
    this.other = null
    this.shown = []
  }
  /** Where to draw it now, and how much of it is there; null when the cube is out of sight. Asked for whenever the screen is painted. */
  at(now: number): { pose: Pose; fade: number } | null {
    if (this.checks) return null
    return drawnAt(this.held, now)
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
    if (tracked) { this.found = now; return this.checking(now) || this.pending ? null : plain }
    if (now - this.found > GONE_MS) return { what: 'gone' }
    if (told) return now - this.found > HERE_MS ? { what: 'gone', quiet: true } : null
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
    const turn = this.guide.rest[0]
    if (!this.openFrom) {
      this.openFrom = this.since = now
      this.tell = sidesThatTell(this.guide.cube, turn)
    }
    const next = sideFor(at, turn, this.open ? null : this.side, this.tell)
    if (this.open) {
      this.open = now - this.openFrom < FRESH_MS
      this.pending = this.open && !next
      if (next !== this.side || !this.open) this.other = null
      return (this.side = next)
    }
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
    if (this.pending && !this.show) return null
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
