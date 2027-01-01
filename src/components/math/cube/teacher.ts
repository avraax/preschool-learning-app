/**
 * Lær, all of it but the screen (PRD 02 §3) — pure: the way as tasks (`learnGuide.ts`), how much help there is by now
 * (`helpLadder.ts`), and what that means for what is asked and drawn (`learnAsks.ts`). A drawn child can be taught by it in a test.
 */
import type { LearnAsks } from './learnAsks.ts'
import { HelpLadder, type Rung } from './helpLadder.ts'
import { LearnGuide, outOfSight, pointsOf, type LearnTurn, type Moved, type Task, type Want } from './learnGuide.ts'
import { FACELETS, type CubeState, type Turn } from './cubeModel.ts'
import type { Stage } from './methodSolver.ts'
import type { Route } from './scan/cubeGuide.ts'

/**
 * It is seen, but not whether the turn is made. For so long the help waits; then it goes on, for a child who has done nothing is not to
 * be left alone with it: the owner sat for 24 seconds, and once for more than a minute, with the cube in sight and nothing on it (2026-12-30).
 */
const UNSURE_MS = 1200

export class Teacher implements Route {
  readonly learn = new LearnGuide()
  readonly ladder: HelpLadder
  /** What the last turn did. */
  last: Moved | null = null
  /** A trick begins, and its line is to be said before its first arrow: `told` when it is. Only when somebody says it (`speaks`). */
  due: LearnTurn | null = null
  speaks = false
  private rhymed: Task | null = null
  /** Its arrow has been there. */
  private drawn: LearnTurn | null = null
  /** The arrow came for want of anything else that is true (`gaveUp`); it stays for this turn. */
  private only: LearnTurn | null = null
  private unsure = 0
  private readonly asks: LearnAsks

  constructor(asks: LearnAsks, times: (stage: Stage) => number = () => 0, tooHard?: (stage: Stage) => void) {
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
   * How it is to be held now. In steps 2 to 4 the middle that is spoken of is in front, or the words are about something out of sight.
   * After them a front is only asked for when a trick is about to be done or shown: before that it would give the answer away.
   */
  private wants({ want, trick, stage }: LearnTurn, rung: Rung): Want {
    // "Find en hvid kant": any way it likes, until it is pointed at.
    if (stage === 1 && rung === 'ask') return { up: want.up }
    return stage === 8 || stage <= 4 || (trick && (rung === 'arrow' || this.ladder.inTrick)) ? want : { up: want.up }
  }

  /** What is pointed at. */
  get points(): ReturnType<typeof pointsOf> {
    if (!this.next) return { piece: [], place: [] }
    const at = pointsOf(this.next.task, this.learn.cube, this.over)
    // Said to be on the other side: then no dot lies on the one sticker of it that looks round the edge.
    return outOfSight(this.next, this.learn.cube) ? { ...at, piece: [] } : at
  }
  /** The piece is over its place already: there is nothing to look for, only the trick to do. */
  get over(): boolean { const n = this.next; return !!n?.first && (n.task.kind === 'corner' || n.task.kind === 'edge') }

  /** With every picture, before `asks.look`. `clear`: the cube is in sight, nothing lies over the game. `silent`: nothing is being said. `doubt`: the turn may be made already. */
  look(now: number, clear: boolean, silent = true, doubt = false): Rung | null {
    const { next } = this
    if (!next) { this.asks.lesson = this.due = null; return null }
    if (!doubt) this.unsure = 0
    else this.unsure ||= now
    const sure = !doubt || now - this.unsure >= UNSURE_MS
    const rung = this.ladder.look(next, now, clear && sure && silent && !this.asks.tips && !this.asks.afoot && !this.due, this.learn.mends), only = this.asks.gaveUp ? (this.only = next) : this.only, bare = only === next, { piece, place } = pointsOf(next.task, this.learn.cube)
    // Which middle a petal belongs to is told by its other colour, and that one is on the side.
    const aside = next.stage === 2 || next.stage === 4 ? piece.filter((i) => FACELETS[i].face !== next.want.up) : piece
    // Not held as the words go, and it was asked for long enough: nothing is said of the top or the front, the arrow alone is true.
    this.due = !bare && this.speaks && next.trick && next.first && !next.again && this.rhymed !== next.task && (rung === 'arrow' || this.ladder.inTrick || this.over) ? next : null
    // No arrow over the rhyme: a child who sees one turns at once. Once it is there it stays: the turn's own word, "Op", took it away again.
    const arrow = (rung === 'arrow' || bare) && !this.due && (silent || !next.first || !this.speaks || this.drawn === next)
    if (arrow) this.drawn = next
    // Where it goes can be out of sight; the piece itself has to be found. When the arrow comes at once it says where to turn.
    this.asks.lesson = { searching: !arrow && !this.ladder.inTrick, want: this.wants(next, rung), arrow, points: rung === 'point' && this.ladder.row(next.stage).point > 0 ? (aside.length ? aside : place) : null }
    return bare ? 'arrow' : rung
  }
}
