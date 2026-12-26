/**
 * Showing a cube to the camera, frame by frame (cube PRD §4.5) — pure: pixels in, what to say and do out.
 *
 * No button: every STICKER is read on its own, over several looks, and lights up when it is certain; the side
 * is taken when all nine are. A glint or a finger only makes that one wait. The screen asks for one side at a
 * time, but any side is welcome, any way up. Six are read TOGETHER; a side that does not fit the other five
 * is asked for again (owner, 2026-12-26: never let the child mend a reading, just show it again).
 */
import { FACES, type Face } from '../../../../config/cube/cubeColors.ts'
import type { CubeState } from '../cubeModel.ts'
import { STANDARD, assemble, assembleAnyLayout, narrow, sideToAsk, upFor, type Layout } from './assemble.ts'
import {
  LINES_NEEDED, STILL, evenCells, findSide, howUnlike, isSameSide, middleOf, moves, nameCentres, readSides, turnSide,
  type Light, type Pixels, type ReadSide, type SideSample, type Square,
} from './facelets.ts'
import { oddestSides, readWhole } from './readWhole.ts'

/** So many looks alike, one after the other, and a sticker is certain (eight looks a second). */
export const LOOKS_NEEDED = 4
/** One line hidden by a finger: only good enough when it stays like that. */
const MOST_LINES_MS = 2500
/** Something will not light up: say how to help it … */
const TILT_MS = 4000
/** … and at last take it as it is; the other five sides will tell. */
const GIVE_IN_MS = 9000
/** So many looks without a cube, and it is gone. */
const GONE = 3
/** A side that does not fit is asked for again this often; then all of it from the start. */
const REDOS = 2
/** A side shown again counts as the same one up to here. */
const SAME = 9
const NONE_LIT: readonly boolean[] = Array<boolean>(9).fill(false)
const ALL_LIT: readonly boolean[] = Array<boolean>(9).fill(true)

/** In the order they are asked for. White first: it tells what the lamp does to the others. */
export const ASK_ORDER: readonly Face[] = ['U', 'F', 'R', 'B', 'L', 'D']

export type ScanEvent =
  | { type: 'none' }
  /** A new side is in. */
  | { type: 'side'; count: number }
  /** This one was in already. */
  | { type: 'again' }
  /** Some stickers stay dark: the lamp shines in them, or a finger is in the way. */
  | { type: 'tilt' }
  /** More than one cube looks like this: show this side again, with that colour up. */
  | { type: 'ask'; side: Face; up: Face }
  /** This side does not fit the others: it is forgotten, and wanted once more. */
  | { type: 'redo'; side: Face }
  /** It still does not fit: all of it is forgotten. */
  | { type: 'restart' }
  | { type: 'known'; cube: CubeState; layout: Layout }

export class ScanSession {
  readonly sides: SideSample[] = []
  /** Which side each of `sides` is, as far as one can tell by now. */
  names: Face[] = []
  /** Where the cube is right now, and which of its stickers are certain. */
  place: Square | null = null
  lit: readonly boolean[] = NONE_LIT
  private last: SideSample | null = null
  private looks: Light[][] = []
  private from = 0
  private missed = 0
  private tilted = false
  /** The side just taken has to leave before the next is looked for. */
  private taken: SideSample | null = null
  private readonly redone = new Set<Face>()
  private asking: { cubes: CubeState[]; layout: Layout; read: ReadSide[]; side: Face; up: Face } | null = null

  get seen(): boolean { return this.place !== null }
  /** The side in the square is in already: it is time for another. */
  get done(): boolean { return this.taken !== null }

  /** The side to show next, and for `ask` what must point up. */
  get wanted(): { side: Face; up?: Face } | null {
    if (this.asking) return { side: this.asking.layout[this.asking.side], up: this.asking.up }
    const side = ASK_ORDER.find((f) => !this.names.includes(f))
    return side ? { side } : null
  }

  feed(px: Pixels, now: number): ScanEvent {
    const { sample, lines, at } = findSide(px, this.place)
    if (lines < LINES_NEEDED) {
      this.place = null
      if (++this.missed >= GONE) { this.taken = null; this.forget(now) }
      return { type: 'none' }
    }
    this.missed = 0
    this.place = at
    const before = this.last
    this.last = sample
    const off = before ? moves(before, sample) : null
    // Another side, or the same one turned: begin again. One sticker that flickers only starts itself again.
    if (!off || off[4] > STILL * 1.5 || off.filter((d) => d > STILL).length > 3) { this.forget(now); this.last = sample; return { type: 'none' } }
    if (this.taken) {
      if (moves(this.taken, sample).filter((d) => d > STILL * 1.5).length <= 3) { this.lit = ALL_LIT; return { type: 'none' } }
      this.taken = null
      this.forget(now)
      this.last = sample
    }
    const even = evenCells(px, at, sample)
    this.looks = this.looks.map((l, i) => (even[i] && off[i] <= STILL ? [...l.slice(-7), sample[i]] : []))
    this.lit = this.looks.map((l) => l.length >= LOOKS_NEEDED)
    const waited = now - this.from
    if (!(this.lit.every(Boolean) && (lines === 12 || waited > MOST_LINES_MS)) && waited < GIVE_IN_MS) {
      if (waited < TILT_MS || this.tilted) return { type: 'none' }
      this.tilted = true
      return { type: 'tilt' }
    }
    const side = this.looks.map((l, i) => (l.length ? middleOf(l) : sample[i]))
    this.taken = sample
    this.lit = ALL_LIT
    return this.asking ? this.answer(side) : this.add(side)
  }

  private forget(now: number): void {
    this.last = null
    this.looks = Array.from({ length: 9 }, () => [])
    this.lit = NONE_LIT
    this.from = now
    this.tilted = false
  }

  private add(sample: SideSample): ScanEvent {
    const twin = this.sides.findIndex((s) => isSameSide(s, sample))
    if (twin >= 0) this.sides[twin] = sample
    else this.sides.push(sample)
    this.names = nameCentres(this.sides.map((s) => s[4]))
    if (twin >= 0) return { type: 'again' }
    return this.sides.length < 6 ? { type: 'side', count: this.sides.length } : this.judge()
  }

  private judge(): ScanEvent {
    const { read, cubes, layout } = judgeSides(this.sides)
    if (cubes.length > 0) return this.settle(cubes, layout, read)
    if (this.redone.size === REDOS) {
      this.sides.length = 0
      this.names = []
      this.redone.clear()
      return { type: 'restart' }
    }
    const side = oddestSides(this.sides).find((f) => !this.redone.has(f))!
    this.redone.add(side)
    this.sides.splice(read.findIndex((r) => r.centre === side), 1)
    this.names = read.map((r) => r.centre).filter((f) => f !== side)
    return { type: 'redo', side }
  }

  private settle(cubes: CubeState[], layout: Layout, read: ReadSide[]): ScanEvent {
    if (cubes.length === 1) return { type: 'known', cube: cubes[0], layout }
    const side = sideToAsk(cubes)
    this.asking = { cubes, layout, read, side, up: layout[upFor(side)] }
    return { type: 'ask', side: layout[side], up: this.asking.up }
  }

  /** The asked side, now the right way up: which way was it turned the first time? */
  private answer(sample: SideSample): ScanEvent {
    const { cubes, layout, read, side } = this.asking!
    const ask: ScanEvent = { type: 'ask', side: layout[side], up: layout[upFor(side)] }
    const k = read.findIndex((r) => r.centre === layout[side])
    const fit = [0, 1, 2, 3].map((q) => ({ q, d: howUnlike(turnSide(this.sides[k], q), sample) })).reduce((a, b) => (b.d < a.d ? b : a))
    if (fit.d > SAME) return ask
    const place = Object.fromEntries(FACES.map((f) => [layout[f], f])) as Record<Face, Face>
    const left = narrow(cubes, side, turnSide(read[k].colors, fit.q).map((c) => place[c]))
    return left.length === 0 ? ask : this.settle(left, layout, read)
  }
}

/** From here on the whole-cube reading is trusted: in 540 spoiled scans no wrong one came above 14. */
export const SURE_MARGIN = 22
/** One sticker that is this clearly another colour is no glare: the pieces must not talk it away. */
const AGAINST = 20

/** The cubes these six sides can be. None = not sure enough. */
export function judgeSides(sides: readonly SideSample[]): { read: ReadSide[]; cubes: CubeState[]; layout: Layout } {
  const plain = readSides(sides)
  const got = assembleAnyLayout(plain)
  if (got) return { read: plain, ...got }
  const whole = readWhole(sides)
  if (!whole || whole.margin < 0 || whole.against >= AGAINST) return { read: plain, cubes: [], layout: STANDARD }
  return { read: whole.read, cubes: whole.margin >= SURE_MARGIN && whole.against < AGAINST ? assemble(whole.read) : [], layout: STANDARD }
}

/** The six colours as they look today, for the watcher. */
export function paletteOf(sides: readonly SideSample[]): Record<Face, Light> {
  const read = readSides(sides)
  return Object.fromEntries(FACES.map((c) => [c, sides[read.findIndex((r) => r.centre === c)][4]])) as Record<Face, Light>
}
