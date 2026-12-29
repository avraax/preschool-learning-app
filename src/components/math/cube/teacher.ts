/**
 * Lær, all of it but the screen (PRD 02 §3) — pure: the way as tasks (`learnGuide.ts`), how much help there is by now
 * (`helpLadder.ts`), and what that means for what is asked and drawn (`cubeAsks.ts`). A drawn child can be taught by it in a test.
 */
import type { CubeAsks } from './cubeAsks.ts'
import { HelpLadder, type Rung } from './helpLadder.ts'
import { LearnGuide, pointsOf, type LearnTurn, type Moved, type Task, type Want } from './learnGuide.ts'
import { FACELETS, type CubeState, type Turn } from './cubeModel.ts'
import type { Stage } from './methodSolver.ts'
import type { Route } from './scan/cubeGuide.ts'

export class Teacher implements Route {
  readonly learn = new LearnGuide()
  readonly ladder: HelpLadder
  /** What the last turn did. */
  last: Moved | null = null
  /** A trick begins, and its line is to be said before its first arrow: `told` when it is. Only when somebody says it (`speaks`). */
  due: LearnTurn | null = null
  speaks = false
  private rhymed: Task | null = null
  private readonly asks: CubeAsks

  constructor(asks: CubeAsks, times: (stage: Stage) => number = () => 0, tooHard?: (stage: Stage) => void) {
    this.asks = asks
    this.ladder = new HelpLadder(times, tooHard)
  }

  get rest(): readonly Turn[] { return this.learn.rest }
  get next(): LearnTurn | null { return this.learn.now }
  /** This cube is known, or it went on without us. */
  begin(cube: CubeState): readonly Turn[] { this.rhymed = this.due = null; return this.learn.begin(cube) }
  /** This trick has been said: it stands in writing until it is made. */
  get underWay(): boolean { return !!this.next?.trick && (this.ladder.inTrick || this.rhymed === this.next.task) }
  /** "Hør igen": the next help at once; before a trick its rhyme all the same, and then the arrow. */
  up(): Rung { this.ladder.up(); return this.ladder.rung }
  /** The trick's line is being said. */
  told(): void { this.rhymed = this.due?.task ?? null; this.due = null }
  moved(cube: CubeState, made: readonly Turn[]): Moved {
    const m = this.last = this.learn.moved(cube, made)
    this.ladder.turned(m)
    return m
  }

  /**
   * How it is to be held now. A front is only asked for when a trick is about to be done or shown: before that it would give the
   * answer away, and while the top is looked at any front will do.
   */
  private wants({ want, trick, stage }: LearnTurn, rung: Rung): Want {
    return stage === 8 || (trick && (rung === 'arrow' || this.ladder.inTrick)) ? want : { up: want.up }
  }

  /** What is pointed at. */
  get points(): ReturnType<typeof pointsOf> { return this.next ? pointsOf(this.next.task, this.learn.cube) : { piece: [], place: [] } }
  /** The piece is over its place already: there is nothing to look for, only the trick to do. */
  get over(): boolean { const n = this.next; return !!n?.first && (n.task.kind === 'corner' || n.task.kind === 'edge') }

  /** With every picture, before `asks.look`. `clear`: the cube is in sight, nothing lies over the game. `silent`: nothing is being said. */
  look(now: number, clear: boolean, silent = true): Rung | null {
    const { next } = this
    if (!next) { this.asks.lesson = this.due = null; return null }
    const rung = this.ladder.look(next, now, clear && silent && !this.asks.tips && !this.due, this.learn.mends), { piece, place } = pointsOf(next.task, this.learn.cube)
    // Which middle a petal belongs to is told by its other colour, and that one is on the side.
    const aside = next.stage === 2 || next.stage === 4 ? piece.filter((i) => FACELETS[i].face !== next.want.up) : piece
    this.due = this.speaks && next.trick && next.first && !next.again && this.rhymed !== next.task && (rung === 'arrow' || this.ladder.inTrick || this.over) ? next : null
    // No arrow over the rhyme: a child who sees one turns at once.
    const arrow = rung === 'arrow' && !this.due && (silent || !next.first || !this.speaks)
    // Where it goes can be out of sight; the piece itself has to be found. When the arrow comes at once it says where to turn.
    this.asks.lesson = { want: this.wants(next, rung), arrow, points: rung === 'point' && this.ladder.row(next.stage).point > 0 ? (aside.length ? aside : place) : null }
    return rung
  }
}
