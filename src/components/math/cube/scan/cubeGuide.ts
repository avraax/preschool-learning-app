/**
 * From a cube nobody knows to a whole one, always from what the camera sees NOW (cube PRD §4.3) — pure: pictures in,
 * what happened out.
 *
 * LOOK: the six sides are read. WAIT: a way home is being found. TURN: the next turn is asked for, and every turn that
 * IS made counts, the right one or not: the way home is always "undo it, then the rest" with everything joined that can
 * be. When the cube is a stranger (many turns out of sight, taken apart, another cube) it simply looks again. So nobody
 * has to tell it anything, and nothing has to be tapped (owner, 2026-12-27).
 */
import type { Face } from '../../../../config/cube/cubeColors.ts'
import { invertTurn, isSolved, simplifyTurns, turnCube, type CubeState, type Turn } from '../cubeModel.ts'
import { STANDARD, type Layout } from './assemble.ts'
import { halfway } from './cubeLook.ts'
import { NOMINAL } from './facelets.ts'
import { ScanSession, type ScanEvent } from './scanSession.ts'
import type { Blob } from './stickerBlobs.ts'
import { TurnSeer } from './turnSeer.ts'

export type GuideEvent =
  | Exclude<ScanEvent, { type: 'known' }>
  /** It knows the cube: find a way home and give it to `take`. */
  | { type: 'solve'; cube: CubeState }
  /** A cube with nothing to do on it. */
  | { type: 'whole' }
  /** `done` = one step nearer, `more` = half of a half turn, `other` = a turn that has to be made good. */
  | { type: 'turned'; how: 'done' | 'more' | 'other'; turn: Turn | null }
  /** The last turn is made. */
  | { type: 'home' }
  /** It is not the cube it was: all sides are looked at again. */
  | { type: 'lost' }
  /** While looking: it is the same cube after all. */
  | { type: 'again' }

/** Longer than any cube is from home: the way is found afresh. */
const TOO_LONG = 24
/** So many sides, each so clearly and so often, before a stranger is the old friend again: two wrong turns can leave two sides as they were. */
const FRIEND = { sides: 3, looks: 4, fit: 0.7, stickers: 7 }
const NOTHING: GuideEvent = { type: 'none' }

export class CubeGuide {
  phase: 'look' | 'wait' | 'turn' | 'home' = 'look'
  scan = new ScanSession()
  seer: TurnSeer | null = null
  /** The cube in the child's hands, in places. */
  cube: CubeState = ''
  layout: Layout = STANDARD
  /** The turns that are left. */
  rest: readonly Turn[] = []
  /** The cube now, and after each turn that is left. */
  private way: CubeState[] = []
  private friend = new Map<Face, number>()

  follow(spots: readonly Blob[], width: number, height: number, now: number): GuideEvent {
    if (this.phase === 'look') return this.look(spots, width, height, now)
    return this.phase === 'turn' ? this.watch(spots, width, height, now) : NOTHING
  }

  /** The way home for `cube`; too late if it is another one by now. */
  take(cube: CubeState, turns: readonly Turn[]): void {
    if (this.phase !== 'wait' || cube !== this.cube) return
    this.go(cube, turns)
    this.phase = turns.length ? 'turn' : 'home'
  }

  /** Nobody could find a way: look once more. */
  lookAgain(): void {
    this.phase = 'look'
    this.scan = new ScanSession()
    this.friend.clear()
  }

  private go(cube: CubeState, turns: readonly Turn[]): void {
    this.cube = cube
    this.rest = turns
    this.way = turns.reduce<CubeState[]>((all, t) => [...all, turnCube(all[all.length - 1], t)], [cube])
  }

  private look(spots: readonly Blob[], width: number, height: number, now: number): GuideEvent {
    const e = this.scan.follow(spots, width, height, now)
    if (e.type !== 'known') {
      if (!this.seer || !this.rest.length || !this.isFriend(spots, width, height, now)) return e
      this.phase = 'turn'
      return { type: 'again' }
    }
    // The six sides stood each in its own light, and pale ones make every colour paler: halfway to the plain colours fits
    // what is seen next better than either (both of the owner's long tries).
    this.seer = new TurnSeer(halfway(e.palette, NOMINAL))
    this.layout = e.layout
    if (isSolved(e.cube)) {
      if (this.rest.length) { this.go(e.cube, []); this.phase = 'home'; return { type: 'home' } }
      this.lookAgain()
      return { type: 'whole' }
    }
    const at = this.way.indexOf(e.cube)
    if (at >= 0) { this.go(e.cube, this.rest.slice(at)); this.phase = 'turn'; return { type: 'again' } }
    return this.ask(e.cube)
  }

  private ask(cube: CubeState): GuideEvent {
    this.go(cube, [])
    this.phase = 'wait'
    return { type: 'solve', cube }
  }

  private isFriend(spots: readonly Blob[], width: number, height: number, now: number): boolean {
    const seer = this.seer!
    seer.want(this.cube, this.rest[0], this.layout, this.way)
    const e = seer.follow(spots, width, height, now), t = seer.tracked
    if (e !== 'none' || seer.stranger) { this.friend.clear(); return false }
    if (!t || t.fit < FRIEND.fit) return false
    const clear = new Map<Face, number>()
    for (const s of t.stickers) if (s.clear) { const f = 'URFDLB'[Math.floor(s.index / 9)] as Face; clear.set(f, (clear.get(f) ?? 0) + 1) }
    clear.forEach((n, f) => { if (n >= FRIEND.stickers) this.friend.set(f, (this.friend.get(f) ?? 0) + 1) })
    return [...this.friend.values()].filter((n) => n >= FRIEND.looks).length >= FRIEND.sides
  }

  private watch(spots: readonly Blob[], width: number, height: number, now: number): GuideEvent {
    const seer = this.seer!, next = this.rest[0]
    seer.want(this.cube, next, this.layout, this.way)
    const e = seer.follow(spots, width, height, now)
    if (e === 'none') return NOTHING
    if (e === 'lost') { this.lookAgain(); return { type: 'lost' } }
    if (e !== 'done' && 'at' in e) {
      this.go(this.way[e.at], this.rest.slice(e.at))
      return this.arrived('done', null)
    }
    const turn = e === 'done' ? next : 'half' in e ? e.half : e.wrong, before = this.rest.length
    this.go(turnCube(this.cube, turn), simplifyTurns([invertTurn(turn), ...this.rest]))
    if (this.rest.length > TOO_LONG) return this.ask(this.cube)
    // The turn after the next one, made first: opposite sides do not mind.
    return this.arrived(e !== 'done' && 'half' in e ? 'more' : this.rest.length < before ? 'done' : 'other', turn)
  }

  private arrived(how: 'done' | 'more' | 'other', turn: Turn | null): GuideEvent {
    if (this.rest.length) return { type: 'turned', how, turn }
    this.phase = 'home'
    return { type: 'home' }
  }
}
