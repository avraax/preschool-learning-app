/**
 * Ask, point out, arrow (PRD 02 D8, §3.1) — pure, on a clock that is passed in. What is to be done now comes in with every
 * picture, and what the child did when a turn is seen; how much help there is now comes out.
 */
import { HARD_IN_A_ROW, LEARN_HELP, helpRow, type HelpRow } from '../../../config/cube/cubeHelp.ts'
import type { LearnTurn, Moved, Task } from './learnGuide.ts'
import type { Stage } from './methodSolver.ts'

export type Rung = 'ask' | 'point' | 'arrow'
const RUNGS: readonly Rung[] = ['ask', 'point', 'arrow']
/** Two pictures further apart than this: nobody was looking (another app, a sheet). */
const GAP_MS = 1000

export class HelpLadder {
  /** An arrow was shown for so many turns with this cube. */
  arrows = 0
  private readonly times: (stage: Stage) => number
  private readonly tooHard: (stage: Stage) => void
  private turn: LearnTurn | null = null
  private task: Task | null = null
  private at = 0
  /** For so long the child could have done it. */
  private clock = 0
  private last = 0
  private astray = 0
  private counted = false
  /** This thing needed the arrow. */
  private needed = false
  private hard = 0
  private more = 0
  /** Something in this trick is made: it goes on turn by turn. */
  private within = false

  /** `times`: how often this child has finished a step. `tooHard`: it is to be remembered as one less. */
  constructor(times: (stage: Stage) => number, tooHard: (stage: Stage) => void = () => {}) { this.times = times; this.tooHard = tooHard }

  get rung(): Rung { return RUNGS[this.at] }
  /** How this step is helped with. */
  row(stage: Stage): HelpRow { return LEARN_HELP[Math.max(0, helpRow(this.times(stage)) - this.more)] }
  /** The next turn belongs to a trick that is under way, or is all that is left to do for this piece. */
  get inTrick(): boolean { return !!this.turn?.trick && this.within }

  /** `clear`: the cube is in sight and nothing is in the child's way. `mend`: something is broken, and the way goes back. Returns the rung now. */
  look(next: LearnTurn, now: number, clear: boolean, mend = false): Rung {
    if (next.task !== this.task) this.begin(next.task)
    // It is over its place, and now comes the trick: that is something new to try.
    else if (next.trick && this.turn && !this.turn.trick && !this.turn.undo) this.at = 0
    this.turn = next
    const dt = now - this.last
    this.last = now
    if (clear && dt > 0 && dt < GAP_MS) this.clock += dt
    const row = this.row(next.stage)
    // With all the help it is pointed at while it is being asked for, and the arrow comes when the question is said.
    if (row.point === 0 && !this.inTrick) this.climb(1)
    // The way back from something broken is no riddle.
    if (mend) this.climb(2)
    else if (this.inTrick) { if (clear && this.clock >= row.trick) this.climb(2) } else if (clear) this.climb(this.clock >= row.arrow ? 2 : this.clock >= row.point ? 1 : 0)
    return this.rung
  }

  /** A turn was seen. */
  turned(m: Moved): void {
    this.clock = 0
    this.counted = false
    if (!m.helps) {
      // Not what was meant: the next help at once, and after two of them the arrow.
      this.at = ++this.astray > 1 ? 2 : Math.min(2, this.at + 1)
      return
    }
    this.astray = 0
    const made = this.turn
    this.within = made?.trick ? true : this.within || !!made && !made.undo
    // In a trick each turn is tried alone first; on the way to it the help that was needed stays.
    if (made?.trick) this.at = 0
  }

  /** "Hør igen": the next help now, and the arrow no later than if nobody had asked. */
  up(): void {
    this.at = Math.min(2, this.at + 1)
    if (this.turn) this.clock = Math.max(this.clock, this.row(this.turn.stage).point)
    this.count()
  }
  /** Another cube: how hard the last one was is forgotten. */
  anew(): void { this.arrows = this.hard = this.more = 0; this.task = null }

  private climb(to: number): void { if (to > this.at) this.at = to; this.count() }
  private count(): void {
    if (this.at < 2) return
    if (!this.counted) { this.counted = true; this.arrows++ }
    this.needed = true
  }
  private begin(task: Task): void {
    if (this.task) {
      const { stage } = this.task
      this.hard = this.needed && this.row(stage) !== LEARN_HELP[0] ? this.hard + 1 : 0
      if (this.hard >= HARD_IN_A_ROW) { this.hard = 0; this.more++; this.tooHard(stage) }
    }
    this.task = task
    // Tried something, and it is another piece now: the help that brought stays.
    if (!this.astray) this.at = 0
    this.clock = 0
    this.counted = this.needed = this.within = false
  }
}
