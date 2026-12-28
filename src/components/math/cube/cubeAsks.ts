/**
 * What is asked of the child at this moment, on the way home, and where on the cube it is drawn — pure, so a drawn child
 * can play the whole game in a test: the guide's belief in, one thing to do out.
 */
import type { Face } from '../../../config/cube/cubeColors.ts'
import { facingOf, sideToBring, steadied } from './cubeArrow.ts'
import { sideToShow } from './scan/cubeBelief.ts'
import type { CubeGuide } from './scan/cubeGuide.ts'
import { turnBetween, type Pose } from './scan/cubePose.ts'

/** Out of sight: the arrow stands, then fades. A cube does not flip over between two pictures. */
const ARROW = { stands: 180, gone: 480, flip: 40, looks: 350 }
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
 */
const HIDDEN = { ms: 5000, stirred: 1300, blink: 120, facing: 0.5 }
/** Not asked anything for so long (all sides were looked at again, or a sheet was open): what was in sight before is no longer worth anything. */
const PAUSED_MS = 1000
/** The side that was asked for so short a while ago stays the one: two named in three seconds helped nobody (owner's iPad, 2026-12-28). */
const SAME_SIDE_MS = 5000

/** `bring`: turn the whole cube until this side comes. `turn`: the next turn. `nearer`: it is held too far away. `gone`: hold it up; `quiet`: only written so far. */
export type Asked = { what: 'bring'; side: Face } | { what: 'turn' } | { what: 'gone'; quiet?: boolean } | { what: 'nearer' }

export class CubeAsks {
  /** Where the arrow lies, and how much of it is there. */
  arrow: { pose: Pose; fade: number } | null = null
  /** For so many ms no cube has been seen: after a while a drawing shows where it belongs. */
  away = 0
  /** The side that has to come round first. */
  bring: Face | null = null
  private readonly guide: CubeGuide
  private held: { at: number; pose: Pose; /** Since when it reads as flipped over. */ flipped: number } | null = null
  /** A side that would tell whether the turn is made. */
  private show: Face | null = null
  private hidden = 0
  private found = 0
  private blind = 0
  private stirred = false
  private last = 0
  private brought: { side: Face; at: number } | null = null
  constructor(guide: CubeGuide) { this.guide = guide }

  /** Another turn is asked for. */
  fresh(): void {
    this.bring = this.show = this.brought = null
    this.hidden = 0
    this.stirred = false
  }
  /** A new way home. */
  begin(): void { this.fresh(); this.found = 0 }

  /** After every picture. Null while there is nothing to go by; `told`: something has been asked for already. */
  look(now: number, told: boolean): Asked | null {
    const { tracked } = this.guide.belief!
    if (now - this.last > PAUSED_MS) this.found = this.blind = this.hidden = 0
    this.last = now
    this.place(tracked?.pose ?? null, now)
    if (tracked) this.blind = 0
    else { this.blind ||= now; if (now - this.blind > HIDDEN.blink) this.stirred = true }
    if (tracked) this.bring = this.toBring(tracked.pose, now)
    if (tracked && this.bring) this.brought = { side: this.bring, at: now }
    const old = this.held ? now - this.held.at : Infinity
    this.arrow = this.held ? { pose: this.held.pose, fade: Math.max(0, Math.min(1, (ARROW.gone - old) / (ARROW.gone - ARROW.stands))) } : null
    const plain: Asked = this.bring ? { what: 'bring', side: this.bring } : { what: 'turn' }
    this.found ||= now
    this.away = tracked ? 0 : now - this.found
    if (tracked) { this.found = now; return plain }
    if (now - this.found > GONE_MS) return { what: 'gone' }
    if (told) return now - this.found > UNSEEN_MS ? { what: 'gone', quiet: true } : null
    return now - this.found > BLIND_MS ? plain : null
  }

  /** A reading that flips the cube over has to say so a few times. */
  private place(next: Pose | null, now: number): void {
    if (this.held && now - this.held.at > ARROW.gone) this.held = null
    if (!next) return
    if (this.held && turnBetween(this.held.pose, next) > ARROW.flip) {
      this.held.flipped ||= now
      if (now - this.held.flipped < ARROW.looks) return
    }
    this.held = { at: now, pose: steadied(this.held?.pose ?? null, next), flipped: 0 }
  }

  /** The side that has to come round, or null: the row that turns, and stickers that change with it, have to be in sight. */
  private toBring(at: Pose, now: number): Face | null {
    const turn = this.guide.rest[0], row = this.show ? null : sideToBring(at, turn, this.bring)
    // First the arrow has to be seen. Whether the turn is made is asked after that, or two sides are named at once.
    if (row) {
      this.hidden = 0
      const { brought } = this
      return !this.bring && brought && now - brought.at < SAME_SIDE_MS && sideToBring(at, turn, brought.side) === brought.side ? brought.side : row
    }
    // None of what is seen changes colour with this turn, or it may be made and this side does not say.
    if (!this.guide.doubt && this.guide.belief!.telling(turn)) this.hidden = 0
    else this.hidden ||= now
    if (this.hidden && now - this.hidden > (this.stirred ? HIDDEN.stirred : HIDDEN.ms)) this.show ??= sideToShow(this.guide.cube, turn)
    if (this.show && facingOf(at, this.show) > HIDDEN.facing) { this.show = null; this.hidden = 0 }
    return this.show ?? sideToBring(at, turn, this.bring)
  }
}
