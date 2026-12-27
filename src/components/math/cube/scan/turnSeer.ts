/**
 * Has the turn been made? (cube PRD §4.3) — pure. The cube is followed however it is held, and the question is never
 * "what colours are these" but "which of the cubes this could be looks like this": the one from before, the one
 * after the turn, or the one after some OTHER single turn.
 *
 * Only the stickers where two of them DIFFER are asked. Where none is in sight nothing is decided, and `sideToShow`
 * says which side would tell. A side that is turned while it is the ONLY one in sight looks just like the whole cube
 * tipped over: then it is taken to be held as it was a moment ago, or, not seen for a while, nothing is decided.
 */
import { FACES, type Face } from '../../../../config/cube/cubeColors.ts'
import { ALL_TURNS, invertTurn, turnCube, turnFace, turnQuarters, type CubeState, type Turn } from '../cubeModel.ts'
import { NAMES, closeness, fitOf, named, type Look } from './cubeLook.ts'
import { turnBetween, type Pose } from './cubePose.ts'
import { CubeTracker, type Tracked } from './cubeTracker.ts'
import { NOMINAL, type Light } from './facelets.ts'
import { STANDARD, type Layout } from './assemble.ts'
import type { Blob } from './stickerBlobs.ts'

export type SeenEvent =
  /** Nothing to say yet. */
  | 'none'
  | 'done'
  /** A cube is there, and it is none of the ones it could be. */
  | 'lost'
  | { wrong: Turn }
  /** The first quarter of a half turn, whichever way it went. */
  | { half: Turn }
  /** It stands at another step of the way: turns went by unseen. */
  | { at: number }

/** Pictures in a row that have to say the same; a turn nobody asked for has to show for longer. */
const DONE = 3
/** Longer than a hand that turns it in one go is half way. */
const HALF = 5
const WRONG = 9
/** One sticker clearly of the other colour, more or less. */
const LEAD = 0.55
/** The turned cube has to look right all over, not just less wrong. */
const RIGHT = 0.6
/** A reading worth deciding on: blurred, or with a third of it missing, three in a row said a turn was made (owner's try). */
const SOUND = { miss: 0.09, part: 0.7, whole: 0.82 }
const SURE_PLACE = 0.62
const PLACE_LOOKS = 5
const LEAD_PLACE = 0.25
const LOST_MS = 3000
/** This long a stranger, it is looked for along the whole way. */
const ASTRAY_MS = 900
/**
 * So long after it was last certain, and turned no further than this, it is taken to be held as before; but not once it
 * was gone from sight (`away`): it may come back upside down.
 */
const HELD = { ms: 5000, degrees: 42, away: 700 }

export class TurnSeer {
  private readonly tracker: CubeTracker
  private layout: Layout = STANDARD
  private cube = ''
  private turn: Turn = 'U'
  private ways: { turn: Turn | null; cube: CubeState }[] = []
  private streak = { turn: null as Turn | null, n: 0 }
  private route: CubeState[] = []
  /** How well each step of the way has looked like it, added up while it is a stranger. */
  private place = { n: 0, sum: [] as number[] }
  private strangeFrom = 0
  /** How it was held when there was no doubt. */
  private sure: { pose: Pose; at: number } | null = null
  private inSight = 0
  /** The turn may well be made, and another one, or none, would look the same from here: a second side tells. */
  doubt = false
  /** Where the cube is right now. */
  tracked: Tracked | null = null

  constructor(palette: Readonly<Record<Face, Light>> = NOMINAL) { this.tracker = new CubeTracker('', palette) }

  /** The cube as it is (in places), and the turn that is waited for. */
  want(cube: CubeState, turn: Turn, layout: Layout = STANDARD, route: readonly CubeState[] = []): void {
    if (cube === this.cube && turn === this.turn && layout === this.layout) return
    Object.assign(this, { cube, turn, layout })
    const look = (c: CubeState) => [...c].map((f) => layout[f as Face]).join('')
    this.route = route.map(look)
    this.place = { n: 0, sum: [] }
    // The order is the order of belief: what looks the same is the first of them.
    const seen = new Set<string>()
    this.ways = [null, turn, invertTurn(turn), ...ALL_TURNS].map((t) => ({ turn: t, cube: look(t ? turnCube(cube, t) : cube) }))
      .filter((w) => !seen.has(w.cube) && seen.add(w.cube))
    this.tracker.setCube(...this.ways.slice(0, 2).map((w) => w.cube))
    this.streak = { turn: null, n: 0 }
    this.strangeFrom = 0
  }

  follow(spots: readonly Blob[], width: number, height: number, now: number): SeenEvent {
    const t = (this.tracked = this.tracker.follow(spots, width, height, now))
    if (now - this.inSight > HELD.away) this.sure = null
    if (t || this.tracker.unclear) this.inSight = now
    this.doubt = !t && this.tracker.unclear
    if (this.doubt) { this.strangeFrom = 0; return 'none' }
    if (t) {
      this.strangeFrom = 0
      // Suddenly held quite another way, and it was in sight all along: rather a turn that looks like it.
      const jumped = !!this.sure && now - this.sure.at < HELD.ms && turnBetween(this.sure.pose, t.pose) > HELD.degrees
      if (!jumped && this.unchanged(t, now)) { this.streak = { turn: null, n: 0 }; return 'none' }
      return this.made(t.look, now)
    }
    // A side that is clearly a side of a cube, straight at the camera, and no side of this one.
    const side = this.tracker.looks.find((l) => l.matched >= 8 && l.miss < 0.09 && l.matched / l.visible > 0.8 && [...l.at.values()].filter((s) => s.clear && Math.max(...s.light) > 2.2 * Math.min(...s.light)).length >= 4)
    if (!side) return 'none'
    this.strangeFrom ||= now
    const e = this.made(side, now)
    return e === 'none' ? this.strange(now) : e
  }

  /** Where it is held, nothing looks more like it than the cube from before. The usual case, and a quick look. */
  private unchanged(t: Tracked, now: number): boolean {
    const clear = t.stickers.filter((s) => s.clear), { palette } = this.tracker
    const all = this.ways.map((w) => closeness(clear, w.cube, palette).reduce((a, b) => a + b, 0))
    const was = this.ways[0].cube
    // Only the ones that would LOOK different from here.
    const other = Math.max(...all.filter((_, i) => clear.some((s) => this.ways[i].cube[s.index] !== was[s.index])))
    if (all[0] < other - 1e-9) return false
    if (all[0] / clear.length <= RIGHT) return true
    // How it is HELD can be certain while a turn is not: one sticker may leave that open. One side of a nearly solved cube
    // fits upside down as well, so every cube it may be is tried in every other hold.
    const own = NAMES.reduce((a, b) => (turnBetween(named(t.look.pose, b), t.pose) < turnBetween(named(t.look.pose, a), t.pose) ? b : a))
    const best = fitOf(t.look, own, was, palette), clearly = LEAD / t.look.matched, open = this.ways.filter((_, i) => all[0] - all[i] <= LEAD)
    if (NAMES.every((n) => n === own || open.every((w) => best - fitOf(t.look, n, w.cube, palette) > clearly))) this.sure = { pose: t.pose, at: now }
    if (all[0] - other > LEAD) this.tracker.learn(t, was)
    return true
  }

  /**
   * Which turn was it? Each one is tried however the cube could be held: L made, and the whole cube tipped, is so like
   * R' made that a cube held "as before" is taken for the wrong one of them.
   */
  private made(look: Look, now: number): SeenEvent {
    if (look.miss > SOUND.miss || look.matched / look.visible < SOUND.part) return 'none'
    const clearly = LEAD / look.matched
    const pick = (fits: readonly number[], least: number) => {
      const top = Math.max(...fits), at = fits.indexOf(top), { turn } = this.ways[at]
      // Asked for a quarter, and it looks like that quarter: nobody goes on to a half, so that one is easier to put aside.
      const far = (t: Turn | null) => !!t && turn === this.turn && turnQuarters(turn) !== 2 && turnFace(t) === turnFace(turn) && turnQuarters(t) === 2
      return top >= least && fits.every((v, i) => i === at || top - v >= (far(this.ways[i].turn) ? clearly / 2 : clearly)) ? this.ways[at] : null
    }
    const fits = this.ways.map((w) => this.tracker.explains(look, w.cube)), top = Math.max(...fits)
    let best = top < RIGHT ? null : pick(fits, RIGHT)
    if (!best && top >= RIGHT && this.sure && now - this.sure.at < HELD.ms) {
      // One side of a nearly solved cube: the top turned looks like the bottom turned, held upside down. Nobody did that meanwhile.
      const { pose } = this.sure, { palette } = this.tracker, as = NAMES.filter((n) => turnBetween(pose, named(look.pose, n)) < HELD.degrees)
      best = pick(this.ways.map((w) => Math.max(0, ...as.map((n) => fitOf(look, n, w.cube, palette)))), Math.max(RIGHT, top - clearly))
    }
    this.doubt = !best && top >= RIGHT && top - fits[this.ways.findIndex((w) => w.turn === this.turn)] < clearly
    if (!best) return 'none'
    // A finger over two of the nine: it counts, but only half.
    this.streak = { turn: best.turn, n: (this.streak.turn === best.turn ? this.streak.n : 0) + (look.matched / look.visible < SOUND.whole ? 0.5 : 1) }
    if (best.turn === null) return 'none'
    if (best.turn === this.turn) return this.streak.n >= DONE ? 'done' : 'none'
    // Left standing half way it was a stranger, and the child was told so for a minute (owner's try, 2026-12-27).
    if (turnQuarters(this.turn) === 2 && turnFace(best.turn) === turnFace(this.turn)) return this.streak.n >= HALF ? { half: best.turn } : 'none'
    if (this.streak.n < WRONG) return 'none'
    this.streak.n = 0
    return { wrong: best.turn }
  }

  private strange(now: number): SeenEvent {
    const at = this.astray()
    if (at >= 0 && now - this.strangeFrom > ASTRAY_MS) { this.strangeFrom = 0; this.place = { n: 0, sum: [] }; return { at } }
    if (now - this.strangeFrom < LOST_MS) return 'none'
    this.strangeFrom = 0
    return 'lost'
  }

  /** The one step of the way that looks like this picture, or -1: several do, or none. */
  private astray(): number {
    if (!this.route.length) return -1
    // One picture leans two ways, and the wrong lean fits nothing: the best of them counts.
    const { looks } = this.tracker, fits = this.route.map((c) => Math.max(...looks.map((l) => this.tracker.explains(l, c))))
    const sum = fits.map((v, i) => v + (this.place.sum[i] ?? 0)), n = this.place.n + 1
    this.place = { n, sum }
    const top = Math.max(...sum), at = sum.indexOf(top), other = Math.max(0, ...sum.filter((_, i) => i !== at))
    return n >= PLACE_LOOKS && top / n > SURE_PLACE && top - other > LEAD_PLACE ? at : -1
  }

  /** A side of a cube is in sight, and it is not this one. */
  get stranger(): boolean { return this.strangeFrom > 0 }

  /** Can the turn be told from what is in sight? */
  get telling(): boolean {
    const [was, is] = this.ways, own = FACES.indexOf(turnFace(this.turn))
    return !!this.tracked?.stickers.some((s) => s.clear && Math.floor(s.index / 9) !== own && was.cube[s.index] !== is.cube[s.index])
  }
}

/** The side beside the turning one where most stickers change, so the one to show; null when none does. */
export function sideToShow(cube: CubeState, turn: Turn): Face | null {
  const after = turnCube(cube, turn)
  const changed = FACES.map((f, k) => ({ f, n: Array.from({ length: 9 }, (_, i) => cube[k * 9 + i] !== after[k * 9 + i]).filter(Boolean).length }))
  const best = changed.filter((c) => c.f !== turnFace(turn)).reduce((a, b) => (b.n > a.n ? b : a))
  return best.n ? best.f : null
}
