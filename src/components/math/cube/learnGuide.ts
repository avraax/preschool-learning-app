/**
 * Lær: the way home as a teacher sees it (PRD 02 §3.1, §4.3) — pure: a cube and the turns that were made in; what is to be
 * found now, what came into place and which step is done out.
 *
 * The way is the method's, solved in the mirror (`mirrorMethod.ts`), cut into TASKS: one thing to find and bring home. While
 * the child is on it nothing is planned again, or the number would jump and the dot would move to another piece. Another turn
 * than planned is followed: undo it and go on, begin with another piece, or a new plan, whichever is the shortest to the end
 * of THIS step. In the flower that nearly always follows the child; from the white corners on a turn in the wrong place is
 * dear to repair, so there it is the way back by itself. One rule, not two.
 */
import { FACES, OPPOSITE, type Face } from '../../../config/cube/cubeColors.ts'
import { TURN_WORDS } from '../../../config/cube/cubePhrases.ts'
import {
  CORNER_SLOTS, EDGE_SLOTS, SOLVED, colorsIn, findPiece, invertTurn, isHome, isPlaced, quartersOf, simplifyTurns, slotFacelet, turnCube, turnFace,
  type CubeState, type Turn,
} from './cubeModel.ts'
import { crossReady, currentStage, otherWays, petalCount, solveMethod, stageDone, type MethodStep, type Stage, type TrickId } from './methodSolver.ts'
import { mirrorCube, mirrorHold, mirrorTurn } from './mirrorMethod.ts'

/** How the cube is to be held, in the picture: what is on top, and what faces the camera when that matters. */
export interface Want { up: Face; front?: Face; /** Beside the front, and also to be seen: a corner goes between two middles, and both are named. */ aside?: Face }
/**
 * What the child is asked to find. `deep`: the piece sits in the wrong place further down and has to come up first. `bottom`: only
 * the last side is to be turned right.
 */
export type TaskKind = 'petal' | 'cross' | 'corner' | 'deepcorner' | 'edge' | 'deepedge' | 'yellow' | 'match' | 'line' | 'placed' | 'first' | 'twist' | 'bottom'
export interface Task {
  stage: Stage
  kind: TaskKind
  /** The colours of the piece it is about; null when it is about how the whole top looks. */
  piece: readonly Face[] | null
  /** The stickers of the place where it belongs. */
  place: readonly number[]
}
/** One quarter turn of the way. */
export interface LearnTurn {
  turn: Turn
  stage: Stage
  want: Want
  task: Task
  trick?: TrickId
  /** The first turn of a trick: its name is said before it. `again`: the same trick once more, at once. */
  first?: boolean
  again?: boolean
  /** The rhyme's word for this turn. */
  word?: string
  /** A corner is right once this turn is made (step 8, where the cube itself does not show it). */
  mark?: boolean
  /** Back to where the way was left. */
  undo?: boolean
}

const W = TURN_WORDS
/** A word for every quarter turn. The two drops have none: the front goes both ways in them. */
const WORDS: Partial<Record<TrickId, readonly string[]>> = {
  elevator: [W.op, W.hen, W.ned, W.hjem],
  door: [W.aabn, W.op, W.hen, W.ned, W.hjem, W.luk],
  fish: [W.op, W.hen, W.ned, W.hen, W.op, W.hen, W.hen, W.ned],
  carousel: [W.hen, W.op, W.hjem, W.op, W.hen, W.ned, W.hjem, W.ned],
}
const WHITE: Face = 'U', YELLOW: Face = 'D'
const centre = (f: Face) => FACES.indexOf(f) * 9 + 4
const WHITE_EDGES = EDGE_SLOTS.filter((s) => s.includes(WHITE)), WHITE_CORNERS = CORNER_SLOTS.filter((s) => s.includes(WHITE))
const MIDDLE_EDGES = EDGE_SLOTS.filter((s) => !s.includes(WHITE) && !s.includes(YELLOW))
const YELLOW_EDGES = EDGE_SLOTS.filter((s) => s.includes(YELLOW)), YELLOW_CORNERS = CORNER_SLOTS.filter((s) => s.includes(YELLOW))

// ── What is in place ────────────────────────────────────────────────────────────────────────────────

const homes = (cube: CubeState, slots: readonly (readonly Face[])[]) => slots.filter((s) => isHome(cube, s)).length
/** Everything before this step is as it was left. In the middle of a trick it is not. */
export const standing = (cube: CubeState, stage: Stage): boolean => stage === 1 || (stage === 2 ? crossReady(cube) : stageDone(cube, (stage - 1) as Stage))
/** Pieces of this step in place; a trick shakes them loose for a moment, so only the most there have been counts. */
export function piecesPlaced(cube: CubeState, stage: Stage): number {
  if (stage > 4) return stage < 8 && stageDone(cube, stage) ? 1 : 0
  if (stage === 1) return crossReady(cube) ? 4 : petalCount(cube)
  if (stageDone(cube, stage)) return 4
  return standing(cube, stage) ? homes(cube, stage === 2 ? WHITE_EDGES : stage === 3 ? WHITE_CORNERS : MIDDLE_EDGES) : 0
}
/** The side on which the white of this piece is to be seen now. */
export const whiteOf = (cube: CubeState, piece: readonly Face[]): Face => { const at = findPiece(cube, piece); return at.find((f) => cube[slotFacelet(at, f)] === WHITE)! }
const FULL = (stage: Stage) => (stage <= 4 ? 4 : 1)

// ── The way as tasks ────────────────────────────────────────────────────────────────────────────────

type Raw = Omit<LearnTurn, 'task'>
/** Quarter by quarter, for the real cube. `steps` are those of the cube in the mirror. */
function quarters(steps: readonly MethodStep[]): Raw[] {
  return steps.flatMap((step, n): Raw[] => {
    const turns = quartersOf(step.turns).map(mirrorTurn), per = turns.length / step.reps, held = mirrorHold(step.hold), hold: Want = step.stage === 3 && step.trick ? { ...held, aside: turnFace(turns[0]) } : held
    // Any front will do while the top is looked at and lined up. In step 8 the cube stays as it is held all the way.
    const free: Want = step.stage === 8 ? hold : { up: hold.up }
    const last = steps[n - 1], again = !!step.trick && last?.trick === step.trick && last.stage === step.stage && step.stage !== 3
    return turns.map((turn, i): Raw => (!step.trick ? { turn, stage: step.stage, want: free } : {
      turn, stage: step.stage, want: hold, trick: step.trick,
      ...(i % per === 0 ? { first: true, ...(i > 0 || (again && step.stage < 8) ? { again: true } : {}) } : {}),
      ...(WORDS[step.trick] ? { word: WORDS[step.trick]![i % per] } : {}),
      ...(step.stage === 8 && i === turns.length - 1 ? { mark: true } : {}),
    }))
  })
}

/** Which piece this stretch of the way is about, seen from the cube before and after it. */
function taskOf(stage: Stage, from: CubeState, to: CubeState, part: readonly Raw[], begins: boolean): Task {
  const newly = (slots: readonly (readonly Face[])[]) => slots.find((s) => isHome(to, s) && !isHome(from, s)) ?? null
  const plain = (kind: TaskKind): Task => ({ stage, kind, piece: null, place: [] })
  switch (stage) {
    case 1: {
      const petal = (cube: CubeState, slot: readonly Face[]) => cube[slotFacelet(slot, YELLOW)] === WHITE
      const before = YELLOW_EDGES.filter((s) => petal(from, s)).map((s) => colorsIn(from, s).find((c) => c !== WHITE))
      const slot = YELLOW_EDGES.find((s) => petal(to, s) && !before.includes(colorsIn(to, s).find((c) => c !== WHITE)!))
      if (slot) return { stage, kind: 'petal', piece: colorsIn(to, slot), place: [slotFacelet(slot, YELLOW)] }
      // It went straight home, past the flower: as good.
      const s = newly(WHITE_EDGES)
      return s ? { stage, kind: 'petal', piece: s, place: s.map((f) => slotFacelet(s, f)) } : plain('petal')
    }
    case 2: { const s = newly(WHITE_EDGES); return s ? { stage, kind: 'cross', piece: s, place: [centre(s.find((f) => f !== WHITE)!)] } : plain('cross') }
    case 3: case 4: {
      const s = newly(stage === 3 ? WHITE_CORNERS : MIDDLE_EDGES), up = !!s && findPiece(from, s).includes(YELLOW)
      return { stage, kind: stage === 3 ? (up ? 'corner' : 'deepcorner') : up ? 'edge' : 'deepedge', piece: s, place: s ? s.map((f) => slotFacelet(s, f)) : [] }
    }
    case 5: return plain('yellow')
    case 6: return plain(part.some((t) => t.trick) ? 'match' : 'line')
    case 7: return plain('placed')
    case 8: {
      if (!part.some((t) => t.mark)) return plain('bottom')
      // The corner in front, on the side that goes up and down. It is about the place: another piece comes there each time.
      const work = part.find((t) => t.trick)!, side = turnFace(work.turn), slot = CORNER_SLOTS.find((s) => s.includes(YELLOW) && s.includes(work.want.front!) && s.includes(side))!
      const lined = part.slice(0, part.indexOf(work)).reduce((c, t) => turnCube(c, t.turn), from)
      return { stage, kind: begins ? 'first' : 'twist', piece: colorsIn(lined, slot), place: slot.map((f) => slotFacelet(slot, f)) }
    }
  }
}

/**
 * The middle that a piece belongs to is in front from the beginning, while the top is turned too: "lige over den orange midte" was said
 * with green in front, and there was no orange to be seen (owner's iPad, WJ47S and B83FS, 2026-12-30).
 */
const frontOf = (task: Task, part: readonly Raw[], from: CubeState): Omit<Want, 'up'> | undefined => {
  // The side with the white on it, all the way up; under the cube it is not to be seen, and then it is the side the edge belongs to (PA6AF, 2027-01-01).
  if (task.kind === 'petal' && task.piece) { const at = findPiece(from, task.piece), white = whiteOf(from, task.piece); return { front: white === WHITE || white === YELLOW ? at.find((f) => f !== white)! : white } }
  if (task.stage === 2) { const front = task.piece?.find((f) => f !== WHITE); return front && { front } }
  return task.stage === 3 || task.stage === 4 ? part.find((t) => t.trick)?.want : undefined
}

/**
 * Cut where a piece comes into place, where a trick is done, and where a step ends. A piece that sits deep is two things to do: it is brought up,
 * and then it is one like any other: "Elevatoren kan hente det op" was said, and all the rest was arrows without a word.
 */
function tasks(cube: CubeState, raw: readonly Raw[]): LearnTurn[] {
  const out: LearnTurn[] = []
  let from = cube, now = cube, part: Raw[] = [], up: { from: CubeState; part: Raw[] } | null = null, best = raw.length ? piecesPlaced(cube, raw[0].stage) : 0, twists = 0, came = false
  raw.forEach((t, i) => {
    now = turnCube(now, t.turn)
    part.push(t)
    const next = raw[i + 1], ends = !next || next.stage !== t.stage, placed = t.stage <= 4 ? piecesPlaced(now, t.stage) : 0
    // Never in the middle of a trick: a corner is home before "hjem".
    if (t.trick && next && !next.first && next.trick === t.trick && next.stage === t.stage) { came ||= placed > best; return }
    const run = t.stage >= 5 && t.stage <= 7 && !!t.trick
    if (!ends && !run && !t.mark && placed <= best && !came) {
      // A trick that put nothing into place brought something up.
      if (t.trick && (t.stage === 3 || t.stage === 4) && next && !next.again && !up) { up = { from, part }; part = []; from = now }
      return
    }
    came = false
    let first = up && taskOf(t.stage, up.from, now, up.part, false), task = taskOf(t.stage, from, now, part, !twists)
    // Not up after all: one thing to do, as it was.
    if (up && first && (first.kind === task.kind || first.piece?.join() !== task.piece?.join())) { part = [...up.part, ...part]; task = first; first = null }
    if (t.mark) twists++
    const add = (task: Task, part: readonly Raw[], from: CubeState) => {
      // What is said names the middle it is about, and that one has to be in sight (`frontOf`).
      const front = frontOf(task, part, from)
      out.push(...part.map((p): LearnTurn => ({ ...p, ...(front && !p.trick ? { want: { ...front, up: p.want.up } } : {}), task })))
    }
    if (up && first) add(first, up.part, up.from)
    add(task, part, from)
    up = null
    part = []
    from = now
    best = ends && next ? piecesPlaced(now, next.stage) : Math.max(best, placed)
  })
  return out
}

/** The method's way for this cube, in the picture's right hand. */
export const planOf = (cube: CubeState, other = 0): LearnTurn[] => tasks(cube, quarters(solveMethod(mirrorCube(cube), other)))

// ── Dots and rings ──────────────────────────────────────────────────────────────────────────────────

/**
 * The stickers to point at: the piece where it is NOW, and what the words name as where it goes: the middles, not its place under them. "Find
 * kanten med grønt og orange" had its rings on another edge, that lies there now. `over`: it is right above its place, and the words say so.
 */
export function pointsOf(task: Task, cube: CubeState, over = false): { piece: number[]; place: readonly number[] } {
  const on = (slots: readonly (readonly Face[])[], side: (s: readonly Face[]) => readonly Face[]) => slots.flatMap((s) => side(s).map((f) => slotFacelet(s, f)))
  switch (task.kind) {
    case 'yellow': return { piece: [centre(YELLOW), ...on(YELLOW_EDGES.filter((s) => cube[slotFacelet(s, YELLOW)] === YELLOW), () => [YELLOW])], place: [] }
    case 'match': case 'line': {
      // Those that will meet their centres together, wherever the top stands now.
      const ways = [0, 1, 2, 3].map((q) => Array.from({ length: q }).reduce<CubeState>((c) => turnCube(c, YELLOW), cube))
      const best = ways.reduce((a, b) => (homes(b, YELLOW_EDGES) > homes(a, YELLOW_EDGES) ? b : a)), fits = YELLOW_EDGES.filter((s) => isHome(best, s))
      return { piece: fits.flatMap((s) => { const at = findPiece(cube, s); return at.filter((f) => f !== YELLOW).map((f) => slotFacelet(at, f)) }), place: fits.map((s) => centre(s.find((f) => f !== YELLOW)!)) }
    }
    case 'placed': return { piece: on(YELLOW_CORNERS.filter((s) => isPlaced(cube, s)), (s) => s), place: [] }
    case 'bottom': return { piece: [], place: [] }
    default: {
      if (!task.piece) return { piece: [], place: task.place }
      const at = findPiece(cube, task.piece)
      if (task.kind === 'deepcorner' || task.kind === 'deepedge') return { piece: at.map((f) => slotFacelet(at, f)), place: [] }
      if (task.kind === 'edge') { const side = at.find((f) => f !== YELLOW)!; return { piece: at.map((f) => slotFacelet(at, f)), place: [centre(cube[slotFacelet(at, side)] as Face)] } }
      if (task.kind === 'corner' && !over) return { piece: at.map((f) => slotFacelet(at, f)), place: task.piece.filter((f) => f !== WHITE).map(centre) }
      return { piece: at.map((f) => slotFacelet(at, f)), place: task.place }
    }
  }
}

/** The piece that is to come to its place in front is not in sight there; of a white corner it is the white that has to be. */
export function outOfSight({ task: { kind, piece }, want }: LearnTurn, cube: CubeState): boolean {
  if (!piece || !want.front || (kind !== 'cross' && kind !== 'corner' && kind !== 'edge')) return false
  const near = (f: Face) => f === want.front || f === want.aside
  return kind === 'corner' ? ![want.up, want.front, want.aside].includes(whiteOf(cube, piece)) || !findPiece(cube, piece).some(near) : !findPiece(cube, piece).some(near)
}

// ── Off the way ─────────────────────────────────────────────────────────────────────────────────────

/** Back over the child's own turns and on: what cancels is cancelled, and three quarters are one the other way. The rest keeps its words. */
export function wayBack(made: readonly Turn[], plan: readonly LearnTurn[]): LearnTurn[] {
  const undo = quartersOf(simplifyTurns([...made.map(invertTurn).reverse()])), rest = [...plan]
  if (!plan.length) return []
  // A half turn back goes the way it came, or arrow and voice disagree.
  const back = undo.map((t): Turn => (undo.filter((u) => u === t).length === 2 && made.includes(t) ? invertTurn(t) : t))
  for (;;) {
    const last = back[back.length - 1]
    if (!last) break
    const side = turnFace(last)
    /** The next turns of this side, past turns of the side opposite: those do not mind. */
    const heads: number[] = []
    for (let i = 0; i < rest.length && heads.length < 2; i++) { const f = turnFace(rest[i].turn); if (f === side) heads.push(i); else if (f !== OPPOSITE[side]) break }
    const [a, b] = heads
    if (a === undefined) break
    const twice = back[back.length - 2] === last
    if (rest[a].turn === invertTurn(last)) { back.pop(); rest.splice(a, 1); continue }
    if (twice) { back.splice(-2); rest[a] = { ...rest[a], turn: invertTurn(last) }; break }
    if (b !== undefined && rest[b].turn === last) { back.pop(); rest[b] = { ...rest[b], turn: invertTurn(last) }; rest.splice(a, 1); break }
    break
  }
  const { stage, want, task } = plan[0]
  return [...back.map((turn): LearnTurn => ({ turn, stage, want: { up: want.up }, task, undo: true })), ...rest]
}

/** A new plan that begins with an earlier step again is only for one who is so far away: a turn that broke something is turned back. */
const FAR = 8
/** So many turns more than going back a child's own right way of beginning may cost: two more runs of a trick. */
const OWN_WAY = 16, TRAIL = 5
/** The number may go up by so much after a turn that did no harm; else some other flowers are looked at, as short as this one. */
const JUMP = { by: 3, looks: 4 }
/** Turns until this step is done. */
const until = (plan: readonly LearnTurn[], stage: Stage) => plan.filter((t) => t.stage <= stage).length

export interface Moved {
  /** Nearer the end of this step, whether it was the turn we had in mind or not. */
  helps: boolean
  /** It was a turn of the way. */
  on: boolean
  /** Pieces that came into place: each is one task paid. */
  placed: number
  /** This step is done now, the first time with this cube. */
  done: Stage | null
  /** A finished part broke, and not by a trick of the way. */
  broke: boolean
  /** The way goes back first. */
  back: boolean
  /** Further from the end than before: a child who tries things is no stranger, one who only gets further away may be. */
  away: boolean
}

export class LearnGuide {
  cube: CubeState = SOLVED
  plan: readonly LearnTurn[] = []
  private way: CubeState[] = []
  private readonly best = new Map<Stage, number>()
  /** Corners to twist in step 8, when it began. */
  private twists: number | null = null
  /** Done, or not needed: no picture and no count for it again. */
  private readonly over = new Set<Stage>()
  private broken = false
  /** The cubes of the last turns. */
  private trail: CubeState[] = []

  get now(): LearnTurn | null { return this.plan[0] ?? null }
  /** Something finished is broken, or a trick left in the middle: the way goes back first. */
  get mends(): boolean { return this.broken && !!this.now?.undo }
  get stage(): Stage | null { return this.plan[0]?.stage ?? null }
  get rest(): readonly Turn[] { return this.plan.map((t) => t.turn) }

  /** A cube that was looked at, or went on in Løs meanwhile. What is in place already is not paid, nor counted as learnt. */
  begin(cube: CubeState): readonly Turn[] {
    // From the corners back to the flower: it was mixed again, so everything is to be done again.
    if ((this.stage ?? 0) >= 3 && currentStage(cube) === 1) { this.best.clear(); this.over.clear(); this.twists = null }
    this.go(cube, planOf(cube))
    this.broken = false
    this.trail = [cube]
    this.skip(1, this.stage)
    this.score()
    return this.rest
  }

  /** So the cube is now, by these turns. */
  moved(cube: CubeState, made: readonly Turn[]): Moved {
    const stage = this.stage!, was = this.cube, before = until(this.plan, stage)
    // The FIRST time the way comes by here: a trick's last turn and the next one often undo each other, and the rhyme would be cut.
    const at = this.way.indexOf(cube, 1), stood = standing(was, stage)
    let back = false, right = at > 0
    if (at > 0) this.go(cube, this.plan.slice(at))
    else {
      const home = wayBack(made, this.plan), own = this.ownWay(cube, stage), fresh = planOf(cube)
      // A piece the child put in is never taken out again.
      const pays = this.gain(cube, fresh) > 0, long = until(home, stage)
      const anew = (fresh[0]?.stage ?? 9) >= stage || home.filter((t) => t.undo).length > FAR
      const plan = own && until(own, stage) <= long + OWN_WAY ? own : pays || (anew && until(fresh, stage) < long) ? fresh : home
      back = plan === home
      right = plan === own
      this.go(cube, plan === fresh ? this.shorter(cube, fresh) : plan)
    }
    this.trail = [...this.trail, cube].slice(-TRAIL)
    const broke = back && stood && !this.broken && !standing(cube, stage)
    if (back && !standing(cube, stage)) this.broken = true
    else if (!this.now?.undo) this.broken = false
    const placed = this.score(), next = this.stage, left = until(this.plan, stage)
    let done: Stage | null = null
    if (next === null || next > stage) {
      if (!this.over.has(stage)) done = stage
      this.over.add(stage)
      this.skip((stage + 1) as Stage, next)
    }
    return { helps: right || placed > 0 || done !== null || left < before, on: at > 0, placed, done, broke, back, away: !right && left > before }
  }

  private go(cube: CubeState, plan: readonly LearnTurn[]): void {
    this.cube = cube
    this.plan = plan
    this.way = plan.reduce<CubeState[]>((all, t) => [...all, turnCube(all[all.length - 1], t.turn)], [cube])
  }
  /** As good for the child now, and not so far to the end. */
  private shorter(cube: CubeState, plan: readonly LearnTurn[]): readonly LearnTurn[] {
    let best = plan
    for (let k = 1; plan[0]?.stage === 1 && k < JUMP.looks && best.length > this.plan.length + JUMP.by; k++) {
      const other = planOf(cube, k)
      if (other.length < best.length) best = other
    }
    return best
  }
  /** Steps that were done already when their turn came. */
  private skip(from: Stage, next: Stage | null): void {
    for (let s = from; s < (next ?? 9); s++) { this.over.add(s as Stage); this.best.set(s as Stage, FULL(s as Stage)) }
  }

  /**
   * The child is on another right way: another corner, another edge, the trick held another way. Several begin with the same turn of
   * the top, so it is looked for from a few turns back too.
   */
  private ownWay(cube: CubeState, stage: Stage): LearnTurn[] | null {
    if (stage < 3) return null
    for (let back = this.trail.length - 1; back >= 0; back--) {
      const was = this.trail[back], since = this.trail.slice(back + 1)
      if (!standing(was, stage)) continue
      const ways = otherWays(mirrorCube(was), stage).flatMap((steps) => {
        const raw = quarters(steps), path = raw.reduce<CubeState[]>((all, t) => [...all, turnCube(all[all.length - 1], t.turn)], [was])
        let k = 0
        // Two quick turns are seen as one now and then.
        for (const c of [...since, cube]) { const next = path.indexOf(c, k + 1); if (next < 0 || next > k + 3) return []; k = next }
        // Turning only the top is no beginning of anything yet.
        return raw[k - 1].trick ? [{ raw, k }] : []
      }).sort((a, b) => a.raw.length - b.raw.length)
      if (!ways.length) continue
      const { raw, k } = ways[0]
      return [...tasks(was, raw).slice(k), ...planOf(raw.reduce<CubeState>((c, t) => turnCube(c, t.turn), was))]
    }
    return null
  }

  private marks(plan: readonly LearnTurn[]): number { return plan.filter((t) => t.mark).length }
  /** What is in place, step by step. */
  private inPlace(cube: CubeState, plan: readonly LearnTurn[]): [Stage, number][] {
    return ([1, 2, 3, 4, 5, 6, 7] as const).map((s) => [s, piecesPlaced(cube, s)])
      .concat(this.twists !== null && (plan[0]?.stage ?? 8) === 8 ? [[8, this.twists - this.marks(plan)]] : []) as [Stage, number][]
  }
  private gain(cube: CubeState, plan: readonly LearnTurn[]): number {
    return this.inPlace(cube, plan).reduce((n, [s, v]) => n + (this.over.has(s) ? 0 : Math.max(0, v - (this.best.get(s) ?? 0))), 0)
  }
  /** Counts what is new, once. */
  private score(): number {
    if (this.stage === 8) this.twists ??= this.marks(this.plan)
    const n = this.gain(this.cube, this.plan)
    for (const [s, v] of this.inPlace(this.cube, this.plan)) this.best.set(s, Math.max(v, this.best.get(s) ?? 0))
    return n
  }
}
