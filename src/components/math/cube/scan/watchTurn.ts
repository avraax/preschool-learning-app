/**
 * Has the turn been made? (cube PRD §4.3) — pure. The camera sees the side facing AWAY from the child, so
 * the question is never "what colours are these" but "which of the cubes this could be looks like this":
 * the one from before, the one after the turn, or the one after some OTHER single turn.
 *
 * It answers only when one of them clearly wins. A turn that does not change the back is not guessed at:
 * `sideToWatch` says which side has to be shown instead.
 */
import { FACES, type Face } from '../../../../config/cube/cubeColors.ts'
import { ALL_TURNS, heldFaces, invertTurn, makeTurn, turnCube, turnFace, turnQuarters, type CubeState, type Hold, type Turn } from '../cubeModel.ts'
import { STANDARD, sideWithUp, type Layout } from './assemble.ts'
import { LINES_NEEDED, NOMINAL, STILL, findSide, labOf, movedBy, type Light, type Pixels, type SideSample, type Square } from './facelets.ts'

export type WatchEvent =
  /** Nothing to say yet. */
  | 'none'
  | 'done'
  /** A cube is there, held still, and it is none of the ones it could be. */
  | 'lost'
  | { wrong: Turn }

export interface WatchFor { cube: CubeState; turn: Turn; hold: Hold; layout?: Layout }

const look = (cube: CubeState, side: Face, hold: Hold) => sideWithUp(cube, side, hold.up).join('')

/** The side that shows whether the turn was made: the back if it can, else the front, else none. */
export function sideToWatch({ cube, turn, hold }: WatchFor): { side: Face; back: boolean } | null {
  const held = heldFaces(hold), after = turnCube(cube, turn)
  for (const side of [held.B, held.F]) if (look(cube, side, hold) !== look(after, side, hold)) return { side, back: side === held.B }
  return null
}

const STILL_MS = 260
const LOST_MS = 2600
/** Mean distance up to which a look still fits, and how much better than the next look it has to be. */
const FITS = 17
const CLEARLY = 0.72

const median = (xs: number[]) => xs.sort((a, b) => a - b)[xs.length >> 1]

/** How badly these nine stickers fit these nine colours, whatever the lamp does to all of them alike. */
export function misfit(sample: SideSample, colors: readonly Face[], palette: Readonly<Record<Face, Light>>): number {
  const gain = [0, 1, 2].map((c) => median(sample.map((l, i) => l[c] / Math.max(0.004, palette[colors[i]][c]))))
  return sample.reduce((sum, l, i) => {
    const a = labOf(l.map((v, c) => Math.min(1.4, v / Math.max(0.02, gain[c]))) as unknown as Light), b = labOf(palette[colors[i]])
    return sum + Math.hypot((a[0] - b[0]) * 0.55, a[1] - b[1], a[2] - b[2])
  }, 0) / 9
}

export class TurnWatcher {
  /** A cube is in the square right now. */
  seen = false
  private last: SideSample | null = null
  private place: Square | null = null
  private stillFrom = 0
  private strangeFrom = 0
  private palette: Record<Face, Light>

  private want: WatchFor

  constructor(want: WatchFor, palette?: Readonly<Record<Face, Light>>) {
    this.want = want
    this.palette = { ...(palette ?? NOMINAL) }
  }

  /** The next turn, with the colours learnt so far. */
  next(want: WatchFor): void {
    this.want = want
    this.strangeFrom = 0
  }

  feed(px: Pixels, now: number): WatchEvent {
    const { sample, lines, at } = findSide(px, this.place, LINES_NEEDED - 1)
    this.seen = lines >= LINES_NEEDED - 1
    this.place = this.seen ? at : null
    const before = this.last
    this.last = this.seen ? sample : null
    if (!this.seen) { this.strangeFrom = 0; return 'none' }
    if (!before || movedBy(before, sample) > STILL) { this.stillFrom = now; return 'none' }
    if (now - this.stillFrom < STILL_MS) return 'none'

    const { cube, turn, hold, layout = STANDARD } = this.want
    const target = sideToWatch(this.want)
    if (!target) return 'none'
    // Every look this side could have, and the first turn that gives it. The order is the order of belief.
    const looks = new Map<string, Turn | null>([[look(cube, target.side, hold), null]])
    const could = [turn, invertTurn(turn), ...(turnQuarters(turn) === 2 ? [makeTurn(turnFace(turn), 1), makeTurn(turnFace(turn), 3)] : []), ...ALL_TURNS]
    const twice = new Set<string>()
    for (const t of could) {
      const l = look(turnCube(cube, t), target.side, hold)
      if (!looks.has(l)) looks.set(l, t)
      else if (looks.get(l) !== t && looks.get(l) !== null) twice.add(l)
    }
    const ranked = [...looks].map(([l, t]) => ({ l, t, cost: misfit(sample, [...l].map((c) => layout[c as Face]), this.palette) })).sort((a, b) => a.cost - b.cost)
    const [best, second] = ranked
    if (!target.back) {
      // The front is wanted, but the child is still holding the cube the usual way: the back is no stranger.
      const back = look(cube, heldFaces(hold).B, hold)
      if (misfit(sample, [...back].map((c) => layout[c as Face]), this.palette) <= best.cost) { this.strangeFrom = 0; return 'none' }
    }
    if (best.cost > FITS || (second && best.cost > second.cost * CLEARLY)) {
      // Close calls simply wait; only a look that fits nothing is a strange cube.
      if (best.cost <= FITS) { this.strangeFrom = 0; return 'none' }
      this.strangeFrom ||= now
      if (now - this.strangeFrom < LOST_MS) return 'none'
      this.strangeFrom = now
      return 'lost'
    }
    this.strangeFrom = 0
    if (best.t === null || best.t === turn) this.learn(sample, [...best.l].map((c) => layout[c as Face]))
    if (best.t === null) return 'none'
    if (best.t === turn) return 'done'
    // Half of a half turn is on its way; two turns that look alike are not told apart by guessing.
    if (turnQuarters(turn) === 2 && turnFace(best.t) === turnFace(turn)) return 'none'
    if (twice.has(best.l) && best.t !== invertTurn(turn)) return 'none'
    return { wrong: best.t }
  }

  /** The colours as they look here and now. */
  private learn(sample: SideSample, colors: readonly Face[]): void {
    const gain = [0, 1, 2].map((c) => median(sample.map((l, i) => l[c] / Math.max(0.004, this.palette[colors[i]][c]))))
    for (const f of FACES) {
      const mine = sample.filter((_, i) => colors[i] === f)
      if (!mine.length) continue
      const seen = [0, 1, 2].map((c) => median(mine.map((l) => l[c] / Math.max(0.02, gain[c]))))
      this.palette[f] = this.palette[f].map((v, c) => v * 0.7 + Math.min(1, seen[c]) * 0.3) as unknown as Light
    }
  }
}
