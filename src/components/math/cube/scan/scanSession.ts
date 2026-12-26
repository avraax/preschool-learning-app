/**
 * Showing a cube to the camera, frame by frame (cube PRD §4.5) — pure: pixels in, what to say and do out.
 *
 * No button: a side is taken when it has been held still for half a second and the dark lines are where a
 * cube has them. Sides come in any order and any way up. When six are in they are read TOGETHER; if more
 * than one cube fits, one side is asked for again, white up.
 */
import { FACES, type Face } from '../../../../config/cube/cubeColors.ts'
import { CORNER_SLOTS, EDGE_SLOTS, slotFacelet, type CubeState } from '../cubeModel.ts'
import { STANDARD, assemble, assembleAnyLayout, narrow, placesWithUp, sideToAsk, upFor, type Layout } from './assemble.ts'
import {
  LINES_NEEDED, STILL, UNSURE, findSide, howUnlike, isSameSide, movedBy, readSides, turnSide,
  type Light, type Pixels, type ReadSide, type SideSample, type Square,
} from './facelets.ts'
import { readWhole } from './readWhole.ts'

export const HOLD_STILL_MS = 500
/** A side shown again counts as the same one up to here. */
const SAME = 9

export type ScanEvent =
  | { type: 'none' }
  /** A new side is in. */
  | { type: 'side'; count: number }
  /** This one was in already. */
  | { type: 'again' }
  /** More than one cube looks like this: show this side again, with that colour up. */
  | { type: 'ask'; side: Face; up: Face }
  | { type: 'known'; cube: CubeState; layout: Layout }
  /** No cube looks like this: the best guess, as places held white up, and the stickers to look at. */
  | { type: 'unclear'; painted: string; unsure: ReadonlySet<number> }

export class ScanSession {
  readonly sides: SideSample[] = []
  /** Lines are where a cube has them, right now. */
  seen = false
  private last: SideSample | null = null
  private place: Square | null = null
  private stillFrom = 0
  /** The side just taken has to leave before the next is looked for. */
  private taken: SideSample | null = null
  private asking: { cubes: CubeState[]; layout: Layout; read: ReadSide[]; side: Face } | null = null

  feed(px: Pixels, now: number): ScanEvent {
    const { sample, lines, at } = findSide(px, this.place)
    this.seen = lines >= LINES_NEEDED
    this.place = this.seen ? at : null
    const before = this.last
    this.last = this.seen ? sample : null
    if (!this.seen) { this.taken = null; return { type: 'none' } }
    if (!before || movedBy(before, sample) > STILL) { this.stillFrom = now; return { type: 'none' } }
    if (now - this.stillFrom < HOLD_STILL_MS) return { type: 'none' }
    if (this.taken && movedBy(this.taken, sample) < STILL * 1.5) return { type: 'none' }
    this.taken = sample
    return this.asking ? this.answer(sample) : this.add(sample)
  }

  private add(sample: SideSample): ScanEvent {
    const twin = this.sides.findIndex((s) => isSameSide(s, sample))
    if (twin >= 0) { this.sides[twin] = sample; return { type: 'again' } }
    this.sides.push(sample)
    return this.sides.length < 6 ? { type: 'side', count: this.sides.length } : this.judge()
  }

  /** Not the side that was wanted: forget it, and wait until it is gone before looking for the next. */
  drop(): void {
    this.sides.pop()
  }

  private judge(): ScanEvent {
    const { read, cubes, layout } = judgeSides(this.sides)
    if (cubes.length === 0) return { type: 'unclear', ...bestGuess(read) }
    return this.settle(cubes, layout, read)
  }

  private settle(cubes: CubeState[], layout: Layout, read: ReadSide[]): ScanEvent {
    if (cubes.length === 1) return { type: 'known', cube: cubes[0], layout }
    const side = sideToAsk(cubes)
    this.asking = { cubes, layout, read, side }
    return { type: 'ask', side: layout[side], up: layout[upFor(side)] }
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

/** The cubes these six sides can be. None = not sure enough; `read` is then the best there is to go on from. */
export function judgeSides(sides: readonly SideSample[]): { read: ReadSide[]; cubes: CubeState[]; layout: Layout } {
  const plain = readSides(sides)
  const got = assembleAnyLayout(plain)
  if (got) return { read: plain, ...got }
  const whole = readWhole(sides)
  if (!whole || whole.margin < 0 || whole.against >= AGAINST) return { read: plain, cubes: [], layout: STANDARD }
  return { read: whole.read, cubes: whole.margin >= SURE_MARGIN && whole.against < AGAINST ? assemble(whole.read) : [], layout: STANDARD }
}

/** When nothing fits: turn the sides so that most pieces are real, and point at the doubtful stickers. */
export function bestGuess(read: readonly ReadSide[]): { painted: string; unsure: ReadonlySet<number> } {
  const by = FACES.map((c) => read.find((r) => r.centre === c)!)
  let best = { score: -1, quarters: [0, 0, 0, 0, 0, 0] }
  for (let n = 0; n < 4096; n++) {
    const quarters = FACES.map((_, k) => (n >> (k * 2)) & 3)
    const score = realPieces(quarters.flatMap((q, k) => turnSide(by[k].colors, q)))
    if (score > best.score) best = { score, quarters }
  }
  const doubt = best.quarters.flatMap((q, k) => turnSide(by[k].doubt, q))
  const worst = doubt.map((d, i) => ({ d, i })).sort((a, b) => b.d - a.d)
  return {
    painted: best.quarters.flatMap((q, k) => turnSide(by[k].colors, q)).join(''),
    unsure: new Set(worst.filter((w, n) => w.d > UNSURE || n < 4).slice(0, 12).map((w) => w.i)),
  }
}

const SLOTS = [...EDGE_SLOTS, ...CORNER_SLOTS].map((s) => ({ at: s.map((f) => slotFacelet(s, f)), key: [...s].sort().join('') }))
const REAL = new Set(SLOTS.map((s) => s.key))
const realPieces = (p: readonly Face[]): number =>
  new Set(SLOTS.map((s) => s.at.map((i) => p[i]).sort().join('')).filter((k) => REAL.has(k))).size

/**
 * One side shown again, held as asked: read together with the five others, so the lamp is still known.
 * Null when it was some other side.
 */
export function readSideAgain(sides: readonly SideSample[], side: Face, sample: SideSample): { sides: SideSample[]; places: number[]; colors: Face[]; doubt: number[] } | null {
  const k = readSides(sides).findIndex((r) => r.centre === side)
  const far = sides.map((s) => howUnlike([s[4]], [sample[4]]))
  if (far.some((d) => d < far[k])) return null
  const next = sides.map((s, i) => (i === k ? sample : s))
  const read = readSides(next)[k]
  return read.centre === side ? { sides: next, places: placesWithUp(side, upFor(side)), colors: read.colors, doubt: read.doubt } : null
}

/** The six colours as they look today, for the watcher. */
export function paletteOf(sides: readonly SideSample[]): Record<Face, Light> {
  const read = readSides(sides)
  return Object.fromEntries(FACES.map((c) => [c, sides[read.findIndex((r) => r.centre === c)][4]])) as Record<Face, Light>
}
