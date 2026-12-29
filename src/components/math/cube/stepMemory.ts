/**
 * How often this child has done each step, so the help can step back (PRD 02 D7) — pure; `cubeSession` keeps it. It is read
 * when a cube begins and then stands still: the help must not change in the middle of a step because the last one was counted.
 */
import { stepOf } from './learnWords.ts'
import type { Stage } from './methodSolver.ts'

export interface Kept { times(step: string): number; setTimes(step: string, times: number): void }

export class StepMemory {
  private readonly kept: Kept
  private readonly before = new Map<Stage, number>()
  /** Too hard with this cube: that has the last word, also when it is noticed after the step was done. */
  private readonly hard = new Set<Stage>()
  constructor(kept: Kept) { this.kept = kept }

  /** Another cube. */
  anew(): void { this.before.clear(); this.hard.clear() }

  /** So often it was done before this cube. */
  readonly times = (stage: Stage): number => {
    if (!this.before.has(stage)) this.before.set(stage, this.kept.times(stepOf(stage)))
    return this.before.get(stage)!
  }
  /** Once for a cube, also when a step was undone and made again. */
  done(stage: Stage): void { if (!this.hard.has(stage)) this.keep(stage, this.times(stage) + 1) }
  /** It asked too much: next time a little more help, and this time does not count as one more done. */
  readonly tooHard = (stage: Stage): void => { this.hard.add(stage); this.keep(stage, this.times(stage) - 1) }

  private keep(stage: Stage, times: number): void { this.kept.setTimes(stepOf(stage), Math.max(0, times)) }
}
