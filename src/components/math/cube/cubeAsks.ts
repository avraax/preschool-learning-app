/**
 * What is asked of the child at this moment, on the way home, and where on the cube it is drawn — pure, so a drawn child
 * can play the whole game in a test: the guide's belief in, one thing to do out.
 */
import { FACES, OPPOSITE, type Face } from '../../../config/cube/cubeColors.ts'
import { SEEN, beside, facingOf, headingOf, sideFor, sideToBring } from './cubeArrow.ts'
import { sideToShow, sidesThatTell } from './scan/cubeBelief.ts'
import { HoldAsk, heldSo, wayTo, type Way } from './cubeHold.ts'
import type { Want } from './learnGuide.ts'
import type { CubeGuide } from './scan/cubeGuide.ts'
import { FACELETS, turnCube, turnFace, type Turn, type Vec } from './cubeModel.ts'
import type { Pose } from './scan/cubePose.ts'
import { SteadyPose } from './steadyPose.ts'

/** Out of sight: the arrow stands, then fades. Nearly always it is the child's own hands, in the middle of the very turn it shows. */
const ARROW = { stands: 900, gone: 1500 }
/** Another drawing has to be the right one for so long: arrow and ring changed places several times a second (owner's iPad, 2026-12-29). `ring`: away from an arrow; `arrow`: from the ring to one; `other`: from one arrow to another. */
const SETTLED = { ring: 500, arrow: 160, other: 320 }
/**
 * A turn was just seen: for so long the hands are still on the cube, and it is read as standing a quarter round now and then. The arrow may
 * change its side freely (the tick is still there), and no ring comes and no other hold is asked for: they stood there for half a second, for
 * nothing (2026-12-30).
 */
const FRESH_MS = 500
/** Held as Lær asked, and the front a little steep: the arrow lies there all the same. At 0.4 it asked for the side that was there already. */
const ASKED_FOR = SEEN.stays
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
  /** Lær: hold it another way first; and, no arrow yet, what to look for is asked or pointed at. */
  | { what: 'hold'; want: Want } | { what: 'find' }

/** Lær: what is asked for just now (PRD 02 §3.1). */
export interface Lesson {
  /** How it is to be held; null when it does not matter now. */
  want: Want | null
  /** There is an arrow. Otherwise the child is to find out. */
  arrow: boolean
  /** Pointed at, for some time: one of these stickers has to be in sight. */
  points: readonly number[] | null
}
/** What is pointed at is out of sight for so long: the cube is asked to be turned round. */
const FIND = { ms: 1200, facing: 0.3 }
/** It has been brought round: so long it is looked at, and then the front counts again, where it is to go. Ring and hold sent the cube to and fro (2026-12-30). */
const LOOK_MS = 4000

export class CubeAsks {
  /** The side the turn is shown on; null when the whole cube has to come round first. */
  side: Face | null = null
  /** Since when what is asked is drawn like this. */
  since = 0
  /** For so many ms no cube has been seen: after a while a drawing shows where it belongs. */
  away = 0
  /** The side that has to come round first. */
  bring: Face | null = null
  /** Lær: about what the whole cube is to be turned; else null, and the ring brings `bring` the shortest way. */
  about: Vec | null = null
  /** Null in Løs: held any way, and always an arrow. */
  lesson: Lesson | null = null
  /** It is to be held another way first. */
  tips = false
  private readonly holding = new HoldAsk()
  private lost = 0
  /** What is pointed at is on the far side: -1 while it is brought round, then since when it is in sight. Once for each turn. */
  private sought = 0
  /** How it is to be held just now: any front will do while a piece is looked for. */
  private want: Want | null = null
  /** Round to what is pointed at. */
  private toward: Way | null = null
  private readonly guide: CubeGuide
  private readonly held = new SteadyPose()
  /** Not chosen yet for this turn; and since when another side would be the right one. */
  private open = true
  private openFrom = 0
  private freshFrom = 0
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
  /** … and the turning side itself, when it does. */
  private telling: readonly Face[] = []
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
    this.sought = this.lost = 0
    this.open = true
    this.openFrom = this.freshFrom = 0
    this.pending = false
    this.other = null
    this.shown = []
  }
  /** Where to draw it now, and how much of it is there; null when the cube is out of sight. Asked for whenever the screen is painted. */
  at(now: number): { pose: Pose; fade: number } | null {
    if (this.checks) return null
    const old = now - this.held.seen, pose = this.held.at(now)
    return pose && old < ARROW.gone ? { pose, fade: Math.max(0, Math.min(1, (ARROW.gone - old) / (ARROW.gone - ARROW.stands))) } : null
  }
  /** The cube is held as it is wanted for this turn, so "op" is up: a hold that did not succeed is let go, and it was said all the same (owner's iPad, 2026-12-30). */
  heldFor(want: Want): boolean { return !!this.held.pose && heldSo(this.held.pose, want) }
  /** Which way the arrow goes as it is drawn now (`headingOf`); null when there is none. */
  get heading(): number | null { return this.held.pose && this.side && !this.bring ? headingOf(this.held.pose, this.guide.rest[0], this.side) : null }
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
      const was = this.bring, side = this.side, l = this.lesson
      this.freshFrom ||= now
      const want = this.want = l?.want && !l.arrow && (this.sought < 0 || (this.sought && now - this.sought < LOOK_MS)) ? { up: l.want.up } : l?.want ?? null
      // How it is held is not judged yet either: a quarter wrong it looked as it should, and the rhyme was said before the hold was asked for.
      const fresh = !!l && now - this.freshFrom < FRESH_MS, soon = fresh && this.holding.isNew(want)
      if (fresh) this.tips = false
      else this.tips = !!l && this.holding.look(this.held.pose, want, now, !this.guide.doubt && !(was && !this.tips))
      this.about = this.tips ? this.holding.way!.axis : null
      this.bring = soon ? null : this.tips ? this.holding.way!.side : l && !l.arrow ? this.toFind(this.held.pose, l.points, now) : this.toBring(this.held.pose, now)
      // To something on the far side it goes round with the top on top; the shortest way tipped it, and "hold den gule midte øverst" came after.
      const { bring } = this
      this.toward = l?.want && !l.arrow && !this.tips && bring && bring !== l.want.up && bring !== OPPOSITE[l.want.up] ? wayTo(this.held.pose, { up: l.want.up, front: bring }, this.toward) : null
      if (this.toward) this.about = this.toward.axis
      // The arrow finds no side: then it is held another way than it was asked for, and that is what helps. A ring to the side below did not.
      if (l?.arrow && this.bring && !this.tips && !soon && !this.show && this.holding.again(this.held.pose)) { this.tips = true; this.about = this.holding.way!.axis; this.bring = this.holding.way!.side }
      if (soon) { this.side = null; this.open = this.pending = true; this.openFrom = 0 } else if (l && !l.arrow || this.tips) { this.side = null; this.open = true; this.openFrom = 0; this.pending = false }
      if (this.bring && !this.tips) this.brought = { side: this.bring, at: now }
      if (this.bring !== was || (!was && this.side !== side)) this.since = now
    }
    const plain: Asked = this.tips && !this.holding.better ? { what: 'hold', want: this.want! } : this.lesson && !this.lesson.arrow && !this.bring ? { what: 'find' } : this.bring ? { what: 'bring', side: this.bring } : { what: 'turn' }
    this.found ||= now
    this.away = tracked ? 0 : now - this.found
    if (tracked) { this.found = now; return this.checking(now) || this.pending ? null : plain }
    if (now - this.found > GONE_MS) return { what: 'gone' }
    if (told) return now - this.found > UNSEEN_MS ? { what: 'gone', quiet: true } : null
    return now - this.found > BLIND_MS ? plain : null
  }

  /** What is pointed at is on the far side: the side of the cube it is on, not the top or the bottom. */
  private toFind(at: Pose, points: readonly number[] | null, now: number): Face | null {
    if (this.sought > 0) return null
    if (!points?.length || points.some((i) => facingOf(at, FACELETS[i].face) > FIND.facing)) { this.lost = 0; if (this.sought) this.sought = now; return null }
    this.lost ||= now
    if (now - this.lost < FIND.ms) return null
    this.sought = -1
    const up = this.lesson?.want?.up, sides = points.map((i) => FACELETS[i].face), round = sides.filter((f) => f !== up && f !== (up && OPPOSITE[up]))
    return (round.length ? round : sides).reduce((a, b) => (facingOf(at, b) > facingOf(at, a) ? b : a))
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

  /**
   * The sides the arrow may lie on: those that show the turn. In Lær the top is in sight, and when that one shows it (it is itself turned, too)
   * any side will do: best the front, where "op" is up. The ring asked for another front than the voice just before. The top counts as in sight
   * from where the hold is left alone (`again`): with a gap between the two, ring and voice named two sides in turns for thirty seconds.
   */
  private ways(at: Pose, turn: Turn): readonly Face[] {
    const l = this.lesson
    if (!l || !this.telling.some((f) => facingOf(at, f) >= SEEN.stays)) return this.tell
    const all = beside(turn), front = l.want?.front
    return front && all.includes(front) && facingOf(at, front) >= ASKED_FOR ? [front] : all
  }

  /** Where it is shown. The first time at once, and then only when another side has been the right one for a while. */
  private choose(at: Pose, now: number): Face | null {
    const turn = this.guide.rest[0]
    if (!this.openFrom) {
      this.openFrom = this.since = now
      const { cube } = this.guide, after = turnCube(cube, turn), k = FACES.indexOf(turnFace(turn)) * 9
      this.tell = sidesThatTell(cube, turn)
      this.telling = Array.from({ length: 9 }, (_, i) => cube[k + i] !== after[k + i]).filter(Boolean).length > 1 ? [...this.tell, turnFace(turn)] : this.tell
    }
    const next = sideFor(at, turn, this.open ? null : this.side, this.ways(at, turn), this.lesson ? ASKED_FOR : undefined)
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
