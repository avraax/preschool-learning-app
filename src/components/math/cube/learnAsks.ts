/**
 * What is asked of the child at this moment in Lær, and where on the cube it is drawn — pure. The cube is held as in Løs, one side straight to
 * the camera, only with the right side on top, so the turn can ALWAYS lie on the side in front: as a row, or round on that side when it is the one
 * that turns. A ring round the whole cube is only for holding it otherwise.
 *
 * Until 2026-12-31 it shared the way of Løs, where the arrow looks for a side that shows the turn. In Lær the words name what is in front, so
 * the arrow went to the side beside it, the ring turned what was named away, and the hand brought it back: four times for one turn (SU7K9).
 */
import { FACES, OPPOSITE, type Face } from '../../../config/cube/cubeColors.ts'
import { facingOf, headingOf } from './cubeArrow.ts'
import type { Asked, Asks } from './cubeAsks.ts'
import { HoldAsk, heldSo, standOf, topUp, wayTo, type Stand } from './cubeHold.ts'
import { BLIND_MS, GONE_MS, HERE_MS, PAUSED_MS, drawnAt } from './cubeInSight.ts'
import type { Want } from './learnGuide.ts'
import { FACELETS, turnCube, turnFace, type Vec } from './cubeModel.ts'
import type { CubeGuide } from './scan/cubeGuide.ts'
import type { Pose } from './scan/cubePose.ts'
import { SteadyPose } from './steadyPose.ts'

/** What is asked for just now (PRD 02 §3.1). */
export interface Lesson {
  /** How it is to be held; null when it does not matter now. */
  want: Want | null
  /** There is an arrow. Otherwise the child is to find out. */
  arrow: boolean
  /** Pointed at, for some time: one of these stickers has to be in sight. */
  points: readonly number[] | null
  /** Asked to find something, and so the whole cube is turned over and about in the hands. */
  searching?: boolean
}

const NOTHING: Lesson = { want: null, arrow: true, points: null }

/** A turn was just seen: for so long the hands are still on the cube, and it is read as standing a quarter round now and then. Nothing else is asked for. */
const FRESH_MS = 500
/** Any front will do: another side is the one in front when it is so much nearer the camera for so long. */
const FRONT = { more: 0.35, ms: 600 }
/**
 * The piece that is pointed at: this much of it is seen, or its side is brought round, `until` it is well in front. It let go as soon as the side
 * was just to be seen, the hands sank back a little, and the ring came again and again. Once brought it is only fetched again after `again`.
 */
const FIND = { ms: 1200, facing: 0.3, until: 0.7, again: 6000 }
/**
 * The hands were at it, and what is in sight does not say whether the turn is made (a row that looks the same afterwards: one turn in two hundred):
 * another side is asked for, once, round the top. `still`: nothing was done yet.
 */
const HIDDEN = { stirred: 1800, still: 9000, blink: 120, facing: 0.45 }
/** The whole cube is on its way round in the hands: the side that was in front is tipped or turned so far away. With one in front for so long it stands again. */
const AFOOT = { facing: 0.5, ms: 500 }
/** That side is here: nothing is drawn until it is plain that the turn is not made. */
const CHECK = { sure: 450, most: 3000 }

export class LearnAsks implements Asks {
  /** The side in front, where the arrow lies. */
  side: Face | null = null
  since = 0
  away = 0
  /** The side the whole cube is turned to first, and about what it is turned. */
  bring: Face | null = null
  about: Vec | null = null
  lesson: Lesson | null = null
  /** It is to be held another way first. */
  tips = false
  /** A moment yet: something is to be asked for, and not known what. An arrow drawn until then went away again for the ring. */
  waits = false
  private readonly holding = new HoldAsk()
  private readonly held = new SteadyPose()
  private readonly guide: CubeGuide
  private found = 0
  private blind = 0
  private last = 0
  private freshFrom = 0
  /** Another side is nearer the camera: which, and since when. */
  private other: { side: Face; since: number } | null = null
  /** The turn is on the far side: the one that is brought round, so it can be shown. */
  private round: Face | null = null
  /** This side is on top. */
  private stands: Face | null = null
  /** Since when it has been held so, with this side in front. */
  private upright = 0
  private stood: Face | null = null
  private lost = 0
  /** The side of the piece was brought round for this turn already. */
  private fetched = false
  private stirred = false
  private sure = false
  private hidden = 0
  private show: Face | null = null
  private shown = false
  private checks = 0
  private plain = 0
  constructor(guide: CubeGuide) { this.guide = guide }

  /** Another turn is asked for. */
  fresh(): void {
    this.bring = this.show = this.other = this.about = this.round = null
    this.freshFrom = this.lost = this.hidden = this.checks = this.plain = 0
    this.stirred = this.sure = this.shown = this.fetched = false
  }
  /** A new way home. */
  begin(): void { this.fresh(); this.found = 0; this.stands = null }

  at(now: number): { pose: Pose; fade: number } | null { return this.checks ? null : drawnAt(this.held, now) }
  /** Held as it is wanted for this turn, so "op" is up. */
  heldFor(want: Want): boolean { return !!this.held.pose && heldSo(this.held.pose, want) }
  /** It is being looked for: turned over in the hands just now, so the next help waits. Left so, it is asked to be held up again. */
  get afoot(): boolean { const { pose } = this.held; return !!this.lesson?.searching && !!pose && !topUp(pose, this.up) }
  /** It was asked for in vain for so long that it goes on as it is held: what is said of the top or the front is not to be seen then. */
  get gaveUp(): boolean { return !!this.holding.gone && this.holding.gone !== 'aside' }
  /** Which way the arrow goes as it is drawn now (`headingOf`); null when there is none. */
  get heading(): number | null { return this.held.pose && this.side && !this.bring ? headingOf(this.held.pose, this.guide.rest[0], this.side) : null }
  /** For the diary: how it is held, so words can be held against what was in sight. */
  get stand(): (Stand & { front: Face }) | null { const { pose } = this.held, up = this.lesson?.want?.up; return pose && up ? { ...standOf(pose, { up, front: this.lesson!.want!.front }), front: nearest(pose, up) } : null }
  /** The middles the words name while it is being held otherwise: marked on the cube as soon as they are in sight. */
  get marks(): number[] {
    const w = this.lesson?.want
    if (!this.tips || !w) return []
    return (this.holding.way?.of === 'top' ? [w.up] : [w.front, w.aside]).flatMap((f) => (f ? [FACES.indexOf(f) * 9 + 4] : []))
  }
  look(now: number, told: boolean): Asked | null {
    const { tracked } = this.guide.belief!, l = this.lesson ?? NOTHING
    // All sides were shown meanwhile, or something lay over it: which one is on top is not known any more. It was taken to be the same, the cube was
    // upside down in the hands, and another cube was followed for five minutes (a drawn child, 2026-12-31).
    if (now - this.last > PAUSED_MS) { this.found = this.blind = this.hidden = 0; this.stands = null }
    this.last = now
    this.held.saw(tracked?.pose ?? null, now)
    // Something was turned, only it cannot be told from here what.
    if (this.guide.belief!.best.cube !== this.guide.cube) this.stirred = true
    if (tracked) this.blind = 0
    else { this.blind ||= now; if (now - this.blind > HIDDEN.blink) this.stirred = true }
    let soon = false
    const { pose } = this.held
    if (tracked && pose) {
      this.freshFrom ||= now
      const was = this.bring, side = this.side, fresh = now - this.freshFrom < FRESH_MS
      soon = fresh && (this.holding.isNew(l.want) || l.arrow && !!this.side && this.side === OPPOSITE[turnFace(this.guide.rest[0])])
      this.tips = !fresh && this.holding.look(pose, l.want, now, !this.guide.doubt && !this.show && !(was && !this.tips), l.searching)
      this.choose(pose, now)
      const way = this.tips ? this.holding.way! : null, bring = way || soon ? null : l.arrow ? this.toShow(pose, now) : this.toFind(pose, l.points, now)
      this.bring = way?.side ?? bring
      this.about = way ? way.axis : bring ? wayTo(pose, { up: this.up, front: bring }, null).axis : null
      if (this.bring !== was || (!was && this.side !== side)) this.since = now
    }
    // So the guide can read a turn of the side in front. It stays so in the middle of one, when the cube looks as if it were rolled over; until it is
    // held so long otherwise that it is asked for again.
    // Tipped over or turned away, though, it is on its way round in the hands, and a turn of the front never looks like that: then it has to stand still first.
    const front = l.want && tracked && topUp(tracked.pose, l.want.up) ? nearest(tracked.pose, l.want.up) : null, away = tracked && this.stood && facingOf(tracked.pose, this.stood) < AFOOT.facing
    if (away) this.stands = null
    if (away || !this.stands && front !== this.stood) { this.upright = now; this.stood = front }
    if (!l.want || this.tips && this.holding.way!.of === 'top') this.stands = null
    else if (pose && topUp(pose, l.want.up) && (this.stands || front && now - this.upright >= AFOOT.ms)) { this.stands = l.want.up; if (front) this.stood = front }
    else if (this.stands !== l.want.up) this.stands = null
    // Only while a turn of the side in FRONT is asked for, or made in a rhyme. "Find en hvid kant", and whoever looks for it turns the cube over and on
    // its side: every second look was taken for a turn, and the flower was "done" on another cube than his (owner's iPad, N9WRT, 2027-01-01).
    this.guide.belief!.stand(!l.searching && this.side === turnFace(this.guide.rest[0]) ? this.stands : null)
    this.waits = soon
    const plain: Asked = this.tips ? { what: 'hold', want: l.want! } : this.bring ? { what: 'bring', side: this.bring } : { what: l.arrow ? 'turn' : 'find' }
    this.found ||= now
    this.away = tracked ? 0 : now - this.found
    if (tracked) { this.found = now; return this.checking(now) || soon ? null : plain }
    if (now - this.found > GONE_MS) return { what: 'gone' }
    if (told) return now - this.found > HERE_MS ? { what: 'gone', quiet: true } : null
    return now - this.found > BLIND_MS ? plain : null
  }

  private get up(): Face { return this.lesson?.want?.up ?? 'D' }

  /** The side the arrow lies on: the front that is wanted, else the one nearest the camera; it stays the one while the hands shake. */
  private choose(pose: Pose, now: number): void {
    // Held quite otherwise after all: the arrow lies on what is seen.
    if (this.gaveUp && !topUp(pose, this.up)) { const best = FACES.reduce((a, b) => (facingOf(pose, b) > facingOf(pose, a) ? b : a)); if (!this.side || facingOf(pose, best) > facingOf(pose, this.side) + FRONT.more) this.side = best; this.other = null; return }
    const front = this.lesson?.want?.front, best = nearest(pose, this.up)
    if (front && facingOf(pose, front) > 0.25) { this.side = front; this.other = null; return }
    if (!this.side || this.side === this.up || this.side === OPPOSITE[this.up]) { this.side = best; return }
    if (best === this.side || facingOf(pose, best) < facingOf(pose, this.side) + FRONT.more) { this.other = null; return }
    if (this.other?.side !== best) this.other = { side: best, since: now }
    if (now - this.other.since >= FRONT.ms) { this.side = best; this.other = null }
  }

  /** What is pointed at is on the far side, and any front will do: that side is brought round. Where a front is wanted it stays there, or the cube is sent to and fro. */
  private toFind(pose: Pose, points: readonly number[] | null, now: number): Face | null {
    const round = (points ?? []).map((i) => FACELETS[i].face).filter((f) => f !== this.up && f !== OPPOSITE[this.up])
    if (this.lesson?.want?.front || !round.length || round.some((f) => facingOf(pose, f) > (this.bring && round.includes(this.bring) ? FIND.until : FIND.facing))) { this.lost = 0; return null }
    this.lost ||= now
    if (this.bring && round.includes(this.bring)) return this.bring
    if (now - this.lost < (this.fetched ? FIND.again : FIND.ms)) return null
    this.fetched = true
    return round.reduce((a, b) => (facingOf(pose, b) > facingOf(pose, a) ? b : a))
  }

  /** The turn is on the far side, or it cannot be told from here whether it is made: the side that has to come round, or null. */
  private toShow(pose: Pose, now: number): Face | null {
    const turn = this.guide.rest[0], f = turnFace(turn)
    if (this.side === OPPOSITE[f]) {
      return (this.round ??= rounds(this.up).filter((s) => s !== f && s !== this.side).reduce((a, b) => (facingOf(pose, b) > facingOf(pose, a) ? b : a)))
    }
    this.round = null
    const plain = !this.guide.doubt && this.guide.belief!.telling(turn)
    if (plain) this.sure = true
    else if (this.sure) this.stirred = true
    if (this.checks || plain) this.hidden = 0
    else this.hidden ||= now
    if (!this.show && !this.shown && this.hidden && now - this.hidden > (this.stirred ? HIDDEN.stirred : HIDDEN.still)) {
      const { cube } = this.guide, after = turnCube(cube, turn), n = (s: Face) => { const k = FACES.indexOf(s) * 9; return Array.from({ length: 9 }, (_, i) => cube[k + i] !== after[k + i]).filter(Boolean).length }
      const best = rounds(this.up).filter((s) => s !== this.side && s !== OPPOSITE[this.side!]).reduce((a, b) => (n(b) > n(a) ? b : a))
      this.shown = true
      if (n(best) && facingOf(pose, best) < HIDDEN.facing) this.show = best
    }
    if (this.show && facingOf(pose, this.show) > HIDDEN.facing) { this.show = null; this.hidden = 0; this.checks = now + CHECK.most }
    return this.show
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
}

const rounds = (up: Face): Face[] => FACES.filter((f) => f !== up && f !== OPPOSITE[up])
/** Of the four sides round the top the one nearest the camera. */
const nearest = (pose: Pose, up: Face): Face => rounds(up).reduce((a, b) => (facingOf(pose, b) > facingOf(pose, a) ? b : a))
