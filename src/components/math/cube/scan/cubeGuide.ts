/**
 * From a cube nobody knows to a whole one, always from what the camera sees NOW (cube PRD §4.3) — pure: pictures in,
 * what happened out.
 *
 * LOOK: the six sides are read. WAIT: a way home is being found. TURN: the next turn is asked for, and every turn that
 * IS made counts, the right one or not: the way home is always "undo it, then the rest" with everything joined that can
 * be. When the cube is a stranger (many turns out of sight, taken apart, another cube) it looks at the sides again. So
 * nobody has to tell it anything, and nothing has to be tapped (owner, 2026-12-27).
 *
 * One turn is always one QUARTER: one arrow, one less to go. A half turn that counted as one had two arrows, and the
 * number stood still after the first (owner, 2026-12-27).
 */
import { ALL_TURNS, invertTurn, isSolved, quartersOf, simplifyTurns, turnCube, turnFace, turnQuarters, type CubeState, type Turn } from '../cubeModel.ts'
import { STANDARD, type Layout } from './assemble.ts'
import { ALIKE, CubeBelief } from './cubeBelief.ts'
import { halfway } from './cubeLook.ts'
import { NOMINAL } from './facelets.ts'
import { CubeWitness, WRONG } from './cubeWitness.ts'
import { ScanSession, type ScanEvent } from './scanSession.ts'
import type { Blob } from './stickerBlobs.ts'

export type GuideEvent =
  | Exclude<ScanEvent, { type: 'known' }>
  /** It knows the cube: find a way home and give it to `take`. */
  | { type: 'solve'; cube: CubeState }
  /** A cube with nothing to do on it. */
  | { type: 'whole' }
  /** `done` = nearer home, `other` = a turn that has to be made good. `turns`: what was made. */
  | { type: 'turned'; how: 'done' | 'other'; turns: readonly Turn[] }
  /** The last turn is made. */
  | { type: 'home' }
  /** It is not the cube it was: all sides are looked at again. */
  | { type: 'lost' }
  /** While looking: it is known again, the same or a few turns on. */
  | { type: 'again' }

/** So many turns more than the way had when it was found: it is found afresh. */
const MORE = 6
/** So far ahead of every other cube (in stickers) before it is said: on the way home, and anywhere else. */
const AHEAD = { way: 1.5, other: 2.4, again: 2.6 }
/**
 * And it has to look like it too: now, and lately when it is more than one turn from where it was, so well and not much
 * under how it fits as a rule. A cube with only three pieces wrong was believed for a minute, for every turn on it is seen.
 */
const FITS = { now: 0.55, far: 0.6, farUnder: 0.1, again: 0.66, againUnder: 0.07 }
/** Known again after so many different sides of it: two wrong turns can leave two sides as they were. */
const SIDES = 3
/** It has looked like none of them for so long (of new pictures): badly, or only half well. */
const LOST = [{ fit: 0.48, ms: 4500 }, { fit: 0.56, ms: 10000 }]
/**
 * Or it fits so much worse than this cube has done in this light. A wrong cube a few turns from the right one can fit 0.6,
 * as good as the right one by a bad lamp; but that one was 0.6 all along (his: 0.13 under at most; a wrong one: 0.2).
 */
const WORSE = { by: 0.165, first: 2500, now: 5000, usual: 30_000, slow: 90_000 }
/**
 * So many turns more that nobody asked for than were made good again: it explains a strange cube step by step, each step
 * fitting the two sides in sight, and it never was that cube (a drawn child followed one for four minutes). One who does
 * make them all is known again by the new look, in seconds.
 */
const ASTRAY = 4
/**
 * With a teacher the child is asked to find out for themselves, and tries things: only a turn after which it is FURTHER to the end of
 * the step counts, and there may be more of them.
 */
const ASTRAY_TAUGHT = 6
/**
 * Whole is said once and ends the game, so it has to stay so for a moment (of new pictures), further ahead, and no
 * other cube may fit this picture better: a wrong turn, with fingers over it, was once taken for the last one.
 */
const WHOLE = { ms: 400, ahead: 2.4, outdone: 0.2 }
/**
 * With a teacher a turn nobody asked for is told of ("Drej den tilbage"), so it has to stay so for a moment (of new pictures): with the asked
 * one half made it looked like another, was blamed, and was right again half a second later (story of step 5, 2026-12-31).
 */
const OTHER_MS = 700
/** Known again, and lost once more so soon: then what is believed is wrong, and it came back with it for two minutes (a drawn child, 2026-12-30). */
const TWICE_MS = 90_000
const NOTHING: GuideEvent = { type: 'none' }

/**
 * Another way home than the shortest: Lær (PRD 02 §4.3). It knows what becomes of the way when something else is turned, so the
 * turns are never shortened or planned anew here.
 */
export interface Route {
  /** The turns that are left, in quarters. */
  readonly rest: readonly Turn[]
  /** The cube is this one now, by these turns. */
  moved(cube: CubeState, made: readonly Turn[]): { helps: boolean; away: boolean }
}

export class CubeGuide {
  /** Null: the short way (Løs). */
  private route: Route | null = null
  phase: 'look' | 'wait' | 'turn' | 'home' = 'look'
  scan = new ScanSession()
  belief: CubeBelief | null = null
  /** The cube in the child's hands, in places. */
  cube: CubeState = ''
  layout: Layout = STANDARD
  /** The turns that are left, in quarters. */
  rest: readonly Turn[] = []
  /** The cube now, and after each turn that is left. */
  private way: CubeState[] = []
  /** How many turns the way had when it was found. */
  private long = 0
  /** Known again by what was believed before, not by six new sides: when. */
  private returned: number | null = null
  /** Turns nobody asked for, less those made good. */
  private astray = 0
  /** Sticker by sticker: is it this cube at all? */
  witness = new CubeWitness()
  /** Since when it has looked whole. */
  private whole: number | null = null
  /** A cube nobody asked for: since when it is the likeliest. */
  private other = { cube: '' as CubeState, since: 0 }
  /** Since when it has fitted worse than each of `LOST`. */
  private strange: (number | null)[] = []
  /** How well it fits as a rule, and these last seconds; after how long a look. */
  private fits = { usual: 0, now: 0, looked: 0, since: 0 }
  /** While looking: the sides that fitted the likeliest cube. */
  private seen = { cube: '' as CubeState, sides: new Set<number>() }

  follow(spots: readonly Blob[], width: number, height: number, now: number): GuideEvent {
    if (this.phase === 'home') return NOTHING
    this.belief?.follow(spots, width, height, now)
    if (this.phase === 'look') return this.look(spots, width, height, now)
    return this.phase === 'turn' ? this.watch() : NOTHING
  }

  /** The way home for `cube`; too late if it is another one by now. */
  take(cube: CubeState, turns: readonly Turn[]): void {
    if (this.phase !== 'wait' || cube !== this.cube) return
    this.go(cube, quartersOf(turns))
    this.long = this.rest.length
    this.phase = turns.length ? 'turn' : 'home'
  }

  /**
   * Another mode, and the same cube: nothing is shown to the camera again (PRD 02 D3). True when it is known, and a way for it is to be
   * given to `take`.
   */
  change(route: Route | null): boolean {
    this.route = route
    if (!route) this.belief?.stand(null)
    if (this.phase !== 'turn' && this.phase !== 'wait') return false
    this.go(this.cube, [])
    this.astray = 0
    this.phase = 'wait'
    return true
  }

  /** Nobody could find a way, or it is a stranger: look at all of it once more. */
  lookAgain(): void {
    this.phase = 'look'
    this.astray = 0
    // All sides are shown now: none of them is on top all the time.
    this.belief?.stand(null)
    this.scan = new ScanSession()
    this.strange = []
    this.whole = null
    this.fits.now = this.fits.usual
    this.seen = { cube: '', sides: new Set() }
  }

  /** How well this cube fits as a rule, 0–1. */
  get usual(): number { return this.fits.usual }
  /** The turn that is asked for, or another one, may well be made: another cube is as likely as the one before it, or the one after it looks as good right now. */
  get doubt(): boolean {
    const b = this.belief, [was, next] = this.way
    return !!b && !!next && (b.best.cube !== was || b.behind(next) < AHEAD.way || b.suits(next) > b.suits(was) - ALIKE)
  }

  private go(cube: CubeState, turns: readonly Turn[]): void {
    this.cube = cube
    this.rest = turns
    this.way = turns.reduce<CubeState[]>((all, t) => [...all, turnCube(all[all.length - 1], t)], [cube])
    this.belief?.keep(this.way.slice(0, 2))
  }

  private look(spots: readonly Blob[], width: number, height: number, now: number): GuideEvent {
    const e = this.scan.follow(spots, width, height, now)
    if (e.type !== 'known') {
      if (!this.belief || !this.rest.length) return e
      const { best: { cube, ahead }, tracked, lately } = this.belief
      if (cube !== this.seen.cube) this.seen = { cube, sides: new Set() }
      if (!tracked || tracked.fit < FITS.again) return e
      for (const s of tracked.stickers) this.seen.sides.add(Math.floor(s.index / 9))
      if (this.seen.sides.size < SIDES || ahead < AHEAD.again || lately < Math.max(FITS.again, this.fits.usual - FITS.againUnder)) return e
      if (cube !== this.cube) { const way = this.madeFor(cube); if (!way) return e; this.returned = this.belief.looked; return this.moved(cube, way, 'again') }
      this.returned = this.belief.looked
      this.fits.looked = this.belief.looked
      this.phase = 'turn'
      return { type: 'again' }
    }
    // The six sides stood each in its own light, and pale ones make every colour paler: halfway to the plain colours fits
    // what is seen next better than either (both of the owner's long tries). White is the exception: it has the lamp's colour.
    this.belief = new CubeBelief(e.cube, e.layout, { ...halfway(e.palette, NOMINAL), white: e.palette.U })
    this.returned = null
    this.witness = new CubeWitness()
    this.fits = { usual: 0, now: 0, looked: 0, since: 0 }
    this.layout = e.layout
    if (isSolved(e.cube)) {
      if (this.rest.length) {
        this.route?.moved(e.cube, this.rest)
        this.go(e.cube, []); this.phase = 'home'; return { type: 'home' } }
      this.lookAgain()
      this.belief = null
      return { type: 'whole' }
    }
    const at = this.way.indexOf(e.cube)
    if (at > 0 && this.route) return this.moved(e.cube, this.rest.slice(0, at), 'again')
    if (at >= 0) { this.go(e.cube, this.rest.slice(at)); this.phase = 'turn'; return { type: 'again' } }
    return this.ask(e.cube)
  }

  private ask(cube: CubeState): GuideEvent {
    this.go(cube, [])
    this.phase = 'wait'
    return { type: 'solve', cube }
  }

  private watch(): GuideEvent {
    const { lately, looked } = this.belief!, { cube, ahead, fit, unsure } = this.belief!.simplest(this.cube, this.way[1])
    this.strange = LOST.map((l, i) => (lately >= l.fit ? null : this.strange[i] ?? looked))
    if (LOST.some((l, i) => looked - (this.strange[i] ?? looked) > l.ms) || this.worse(lately, looked)) {
      if (this.returned !== null && looked - this.returned < TWICE_MS) return this.stranger()
      this.lookAgain()
      return { type: 'lost' }
    }
    const { told, best } = this.belief!
    // While a turn is being made its stickers are on their way: nothing is asked of them.
    if (told && best.cube === this.cube && !this.doubt) { this.witness.saw(told.stickers, told.close, told.ms); if (this.witness.against >= WRONG) return this.stranger() }
    if (!isSolved(cube) || this.belief!.outdone > WHOLE.outdone) this.whole = null
    else this.whole ??= looked
    if (cube !== this.other.cube) this.other = { cube, since: looked }
    if (cube === this.cube || fit < FITS.now || ahead < AHEAD.way) return NOTHING
    if (this.route && (unsure || !this.way.includes(cube)) && looked - this.other.since < OTHER_MS) return NOTHING
    if (isSolved(cube) && (this.whole === null || looked - this.whole < WHOLE.ms || ahead < WHOLE.ahead)) return NOTHING
    const near = this.way[1] === cube || ALL_TURNS.some((t) => turnCube(this.cube, t) === cube)
    if (!near && lately < Math.max(FITS.far, this.fits.usual - FITS.farUnder)) return NOTHING
    if (!this.way.includes(cube) && ahead < AHEAD.other) return NOTHING
    const made = this.madeFor(cube)
    if (made && unsure) this.belief!.trust(cube)
    if (made) return this.moved(cube, made, 'turned')
    // Further than anybody turns it between two looks. It got there step by step, on what two sides looked like: that is
    // no knowledge of the other four, however well it fits.
    return ahead >= AHEAD.other ? this.stranger() : NOTHING
  }

  /** Nothing that was believed is worth anything now. */
  private stranger(): GuideEvent {
    this.lookAgain()
    this.belief = null
    return { type: 'lost' }
  }

  private worse(lately: number, looked: number): boolean {
    const f = this.fits, dt = looked - f.looked
    f.looked = looked
    f.since += dt
    if (f.since < WORSE.first) { f.usual = f.now = lately; return false }
    f.now += ((lately - f.now) * dt) / WORSE.now
    f.usual += ((lately - f.usual) * dt) / (lately < f.usual - WORSE.by / 2 ? WORSE.slow : WORSE.usual)
    return f.now < f.usual - WORSE.by
  }

  /** How it got from the cube it was to this one; null = too far. */
  private madeFor(cube: CubeState): readonly Turn[] | null {
    const at = this.route ? this.way.indexOf(cube, 1) : this.way.lastIndexOf(cube)
    return at > 0 ? this.rest.slice(0, at) : turnsBetween(this.cube, cube)
  }
  /** It is another cube now: what is left? */
  private moved(cube: CubeState, made: readonly Turn[], as: 'turned' | 'again'): GuideEvent {
    this.phase = 'turn'
    this.fits.looked = this.belief!.looked
    this.witness.turned(made)
    if (this.route) return this.taught(this.route, cube, made, as)
    const at = this.way.lastIndexOf(cube), before = this.rest.length
    const rest = at > 0 ? this.rest.slice(at) : simplifyTurns([...made.map(invertTurn).reverse(), ...this.rest])
    const left = backAgain(quartersOf(rest), made)
    if (as === 'turned') this.astray = Math.max(0, this.astray + (left.length < before ? -made.length : made.length))
    if (this.astray > ASTRAY) return this.stranger()
    if (left.length > this.long + MORE) return this.ask(cube)
    this.go(cube, left)
    if (!this.rest.length) { this.phase = 'home'; return { type: 'home' } }
    return as === 'again' ? { type: 'again' } : { type: 'turned', how: this.rest.length < before ? 'done' : 'other', turns: made }
  }
  private taught(route: Route, cube: CubeState, made: readonly Turn[], as: 'turned' | 'again'): GuideEvent {
    const { helps, away } = route.moved(cube, made)
    if (as === 'turned') this.astray = Math.max(0, this.astray + (away ? made.length : helps ? -made.length : 0))
    if (this.astray > ASTRAY_TAUGHT) return this.stranger()
    this.go(cube, route.rest)
    if (!this.rest.length) { this.phase = 'home'; return { type: 'home' } }
    return as === 'again' ? { type: 'again' } : { type: 'turned', how: helps ? 'done' : 'other', turns: made }
  }
}

/**
 * Turned the wrong way, and now a half turn from right: that is as far either way, and the arrow lay further on in the
 * wrong one, while the voice said "back" (owner's iPad, 2026-12-28). So it is asked for back, past where it was.
 */
function backAgain(left: readonly Turn[], made: readonly Turn[]): readonly Turn[] {
  const last = made[made.length - 1]
  if (!last || turnQuarters(last) === 2 || left[0] !== last || left[1] !== last) return left
  return [invertTurn(last), invertTurn(last), ...left.slice(2)]
}

/** The fewest turns from one cube to the other, up to three; null when it is further. */
export function turnsBetween(from: CubeState, to: CubeState): Turn[] | null {
  let ways: { cube: CubeState; turns: Turn[] }[] = [{ cube: from, turns: [] }]
  for (let far = 0; far < 3; far++) {
    const next: typeof ways = []
    for (const w of ways) for (const t of ALL_TURNS) {
      if (w.turns.length && turnFace(w.turns[w.turns.length - 1]) === turnFace(t)) continue
      const cube = turnCube(w.cube, t), turns = [...w.turns, t]
      if (cube === to) return turns
      if (far < 2) next.push({ cube, turns })
    }
    ways = next
  }
  return null
}
