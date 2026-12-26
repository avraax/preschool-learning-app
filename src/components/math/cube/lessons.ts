/**
 * The lessons and their guide (cube PRD §2.1–2.2, D4–D6), pure.
 *
 * Every lesson goes Se → Sammen → Selv. A `Guide` is one cube being worked on: a plan of turns, how far
 * along it is, and a DETOUR — what the child has turned away from the plan. The hint is always worked out
 * from there: undo the child's OWN turns, then carry on. Any way of reaching the goal is right, so `done`
 * reads the cube and never counts scripted turns.
 *
 * The same guide teaches a scanned cube ("Lær den"), which is why it starts from any cube at any stage.
 */
import { OPPOSITE, type Face } from '../../../config/cube/cubeColors.ts'
import { TURN_WORDS, type LessonId } from '../../../config/cube/cubePhrases.ts'
import { MATH_CUBE, type DifficultyLevel } from '../../../config/difficulty.ts'
import {
  CORNER_SLOTS, EDGE_SLOTS, FACELETS, SOLVED, colorsIn, heldFaces, invertTurn, isHome, isSolved, makeTurn, scrambleTurns, simplifyTurns,
  turnAll, turnCube, turnFace, turnQuarters, undoPath, type CubeState, type Hold, type Turn,
} from './cubeModel.ts'
import { crossReady, currentStage, daisyDistance, petalCount, solveStage, stageDone, type MethodStep, type Stage, type TrickId } from './methodSolver.ts'
import { viewShowing, type View } from './cubeView.ts'

export type Rng = () => number
export type LessonStep = 'se' | 'sammen' | 'selv'
export const LESSON_STEPS: readonly LessonStep[] = ['se', 'sammen', 'selv']

export interface Lesson { id: LessonId; kind: 'know' | 'puzzle' | 'stage'; puzzle?: 0 | 1 | 2; stage?: Stage }

export const LESSONS: readonly Lesson[] = [
  { id: 'kend', kind: 'know' },
  { id: 'et', kind: 'puzzle', puzzle: 0 },
  { id: 'to', kind: 'puzzle', puzzle: 1 },
  { id: 'tre', kind: 'puzzle', puzzle: 2 },
  { id: 'blomst', kind: 'stage', stage: 1 },
  { id: 'kors', kind: 'stage', stage: 2 },
  { id: 'hjoerner', kind: 'stage', stage: 3 },
  { id: 'midte', kind: 'stage', stage: 4 },
  { id: 'gulkors', kind: 'stage', stage: 5 },
  { id: 'gulkanter', kind: 'stage', stage: 6 },
  { id: 'plads', kind: 'stage', stage: 7 },
  { id: 'sidste', kind: 'stage', stage: 8 },
]
export const lessonById = (id: string | null | undefined): Lesson | undefined => LESSONS.find((l) => l.id === id)
export const stageLesson = (stage: Stage): Lesson => LESSONS.find((l) => l.stage === stage)!

// ── A turn of the plan ──────────────────────────────────────────────────────────────────────────────

export interface PlanTurn {
  turn: Turn
  hold: Hold
  view: View
  /** Any turn of this side will do (Lær den at kende). */
  anyWay?: boolean
  trick?: TrickId
  /** The first turn of one run through the trick. */
  trickStart?: boolean
  /** The rhyme's word for this turn, when the trick has one. */
  word?: string
  /** A piece is in place once this turn is made (stage 8, where the cube itself cannot show it). */
  mark?: boolean
}

const W = TURN_WORDS
const TRICK_WORDS: Partial<Record<TrickId, readonly string[]>> = {
  elevator: [W.op, W.hen, W.ned, W.hjem],
  door: [W.aabn, W.op, W.hen, W.ned, W.hjem, W.luk],
  fish: [W.op, W.hen, W.ned, W.hen, W.op, W.henhen, W.ned],
}

const HOME: Hold = { up: 'U', front: 'F' }
/** The three sides on screen when the cube lies as it does at home. */
const VISIBLE: readonly Face[] = ['U', 'F', 'R']

function planOf(steps: readonly MethodStep[]): PlanTurn[] {
  return steps.flatMap((step) => {
    const per = step.turns.length / step.reps
    const whole = viewShowing(step.hold, step.turns.map(turnFace))
    return step.turns.map((turn, i): PlanTurn => {
      const side = turnFace(turn)
      // One view for the whole trick where it shows the side; only a hidden side moves the cube.
      const view = viewShowing(step.hold, [side], whole)
      if (!step.trick) return { turn, hold: step.hold, view }
      return {
        turn, hold: step.hold, view, trick: step.trick,
        trickStart: i % per === 0,
        word: TRICK_WORDS[step.trick]?.[i % per],
        mark: step.stage === 8 && i === step.turns.length - 1,
      }
    })
  })
}

// ── The guide ───────────────────────────────────────────────────────────────────────────────────────

export interface Guide {
  lesson: Lesson
  state: CubeState
  plan: PlanTurn[]
  at: number
  /** The child's own turns since the plan, simplified. */
  detour: Turn[]
  /** Pieces in place, the most so far: a trick shakes them loose for a moment and nothing is lost. */
  best: number
  done: boolean
}

/** Pieces of this stage in place — only meaningful while the earlier stages stand. */
export function piecesPlaced(state: CubeState, stage: Stage): number {
  const home = (slots: readonly (readonly Face[])[]) => slots.filter((s) => isHome(state, s)).length
  switch (stage) {
    case 1: return petalCount(state)
    case 2: return home(EDGE_SLOTS.filter((s) => s.includes('U')))
    case 3: return home(CORNER_SLOTS.filter((s) => s.includes('U')))
    case 4: return home(EDGE_SLOTS.filter((s) => !s.includes('U') && !s.includes('D')))
    default: return 0
  }
}
const counts = (stage: Stage | undefined): stage is 1 | 2 | 3 | 4 => stage !== undefined && stage <= 4
const standing = (state: CubeState, stage: Stage) =>
  stage === 1 || (stage === 2 ? crossReady(state) : stageDone(state, (stage - 1) as Stage))

/** Teach this stage from this cube. Earlier stages must be done. */
export function guideStage(state: CubeState, stage: Stage): Guide {
  return {
    lesson: stageLesson(stage), state, plan: planOf(solveStage(state, stage)), at: 0, detour: [],
    best: counts(stage) ? piecesPlaced(state, stage) : 0, done: stageDone(state, stage),
  }
}

const guidePuzzle = (lesson: Lesson, scramble: readonly Turn[]): Guide => ({
  lesson, state: turnAll(SOLVED, scramble), at: 0, detour: [], best: 0, done: false,
  plan: undoPath(scramble).map((turn) => ({ turn, hold: HOME, view: viewShowing(HOME, [turnFace(turn)]) })),
})

/** The arrow to follow now: first back from the detour, then on with the plan. */
export function hintOf(g: Guide): Turn | null {
  if (g.done || g.at >= g.plan.length) return null
  const next = g.plan[g.at]
  if (next.anyWay) return next.turn
  return simplifyTurns([...undoPath(g.detour), next.turn])[0] ?? null
}
/** Which hold and view the cube has now. A hidden side on the way back brings itself round. */
export function poseOf(g: Guide): { hold: Hold; view: View } {
  const p = g.plan[Math.min(g.at, g.plan.length - 1)]
  // White is made on the BOTTOM: when it is done, look under and see it.
  if (g.done && p && (g.lesson.stage === 2 || g.lesson.stage === 3)) return { hold: p.hold, view: viewShowing(p.hold, ['U']) }
  if (!p) return { hold: HOME, view: viewShowing(HOME, []) }
  const hint = hintOf(g)
  return { hold: p.hold, view: hint && g.detour.length ? viewShowing(p.hold, [turnFace(hint)], p.view) : p.view }
}

/** Quarter turns still to make before the plan moves on. */
const cost = (detour: readonly Turn[], next: Turn): number =>
  simplifyTurns([...undoPath(detour), next]).reduce((n, t) => n + (turnQuarters(t) === 2 ? 2 : 1), 0)

export type TakeEvent =
  /** The plan moved on. */
  | 'on'
  /** Half of a half turn, or a step nearer the way back. */
  | 'part'
  /** Away from the plan: say so kindly and show the way. */
  | 'off'

export interface Taken {
  guide: Guide
  event: TakeEvent
  /** The plan turn that was completed. */
  made?: PlanTurn
  /** Pieces that came into place with this turn: each is one task. */
  placed: number
  /** The wrong turn was of the right side. */
  sameSide?: boolean
}

export function take(g: Guide, turn: Turn): Taken {
  const state = turnCube(g.state, turn)
  const next = g.plan[g.at]
  const stage = g.lesson.stage

  if (g.lesson.kind === 'know') {
    const hit = !!next && turnFace(next.turn) === turnFace(turn)
    const at = hit ? g.at + 1 : g.at
    const done = at >= g.plan.length
    return { guide: { ...g, state, at, done }, event: hit ? 'on' : 'off', made: hit ? next : undefined, placed: done ? 1 : 0 }
  }

  const done = stage ? stageDone(state, stage) : isSolved(state)
  let best = g.best, placed = 0
  if (counts(stage)) {
    const now = done ? 4 : standing(state, stage) ? piecesPlaced(state, stage) : 0
    if (now > best) { placed = now - best; best = now }
  }

  if (stage === 1) {
    // The daisy has no script: from anywhere the shortest way on is known, so it is simply planned again.
    const before = daisyDistance(g.state), after = daisyDistance(state)
    const fresh = guideStage(state, 1)
    return { guide: { ...fresh, best, done }, event: done || after < before ? 'on' : after === before ? 'part' : 'off', made: after < before ? next : undefined, placed }
  }

  const detour = simplifyTurns([...g.detour, turn])
  const arrived = !!next && simplifyTurns([...detour, invertTurn(next.turn)]).length === 0
  if (next?.mark && arrived) placed += 1
  if (done) {
    // Stages 5–7 and the puzzles are one task; stage 8 has counted its corners unless a short cut ended it.
    if (!counts(stage) && (stage !== 8 || !g.plan.slice(0, g.at + 1).some((p) => p.mark))) placed = Math.max(1, placed)
    return { guide: { ...g, state, best, detour: [], at: g.plan.length, done }, event: 'on', made: arrived ? next : undefined, placed }
  }
  if (arrived) return { guide: { ...g, state, best, detour: [], at: g.at + 1 }, event: 'on', made: next, placed }
  // A piece put in by the child's own road: that is progress, so plan on from here, never undo it.
  if (placed > 0 && stage) return { guide: { ...guideStage(state, stage), best }, event: 'on', placed }
  const away = !!next && cost(detour, next.turn) > cost(g.detour, next.turn)
  return {
    guide: { ...g, state, best, detour }, event: away ? 'off' : 'part', placed,
    sameSide: !!next && turnFace(next.turn) === turnFace(turn),
  }
}

// ── What fades back ─────────────────────────────────────────────────────────────────────────────────

/** Stickers that do not matter yet in this stage. Centres always matter. */
export function fadedIn(state: CubeState, stage: Stage | undefined): ReadonlySet<number> | null {
  if (!stage || stage >= 7) return null
  const matters = (index: number): boolean => {
    const f = FACELETS[index]
    const on = f.pos.filter((n) => n !== 0).length
    if (on === 1) return true
    const slot = SLOT_OF.get(index)!
    const piece = colorsIn(state, slot)
    const white = piece.includes('U'), yellow = piece.includes('D')
    if (on === 2) {
      if (stage === 1) return state[index] === 'U'
      if (white) return true
      if (!yellow) return stage >= 4
      return stage >= 6 || (stage === 5 && state[index] === 'D')
    }
    return white && stage >= 3
  }
  return new Set(FACELETS.filter((f) => !matters(f.index)).map((f) => f.index))
}
const SLOT_OF = new Map<number, readonly Face[]>()
for (const slot of [...EDGE_SLOTS, ...CORNER_SLOTS]) {
  for (const f of FACELETS) {
    if (slot.includes(f.face) && slot.every((s) => f.pos[AXIS(s)] === SIGN(s)) && f.pos.filter((n) => n !== 0).length === slot.length) SLOT_OF.set(f.index, slot)
  }
}
function AXIS(side: Face): 0 | 1 | 2 { return side === 'R' || side === 'L' ? 0 : side === 'U' || side === 'D' ? 1 : 2 }
function SIGN(side: Face): 1 | -1 { return side === 'R' || side === 'U' || side === 'F' ? 1 : -1 }

// ── Dealing a cube ──────────────────────────────────────────────────────────────────────────────────

const pick = <T,>(list: readonly T[], rng: Rng): T => list[Math.floor(rng() * list.length)]
const shuffled = <T,>(list: readonly T[], rng: Rng): T[] => {
  const out = [...list]
  for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [out[i], out[j]] = [out[j], out[i]] }
  return out
}

/** A mixed cube with everything BEFORE this stage done, and this stage's own trick needed. */
export function dealStage(stage: Stage, rng: Rng): CubeState {
  // Nearly every mixed cube needs every stage; the bound only keeps a mistake from hanging the app.
  for (let tries = 0; tries < 300; tries++) {
    let state = turnAll(SOLVED, scrambleTurns(22, rng))
    for (let s = 1; s < stage; s++) state = turnAll(state, solveStage(state, s as Stage).flatMap((x) => x.turns))
    if (currentStage(state) === stage && (stage < 3 || solveStage(state, stage).some((s) => s.trick))) return state
  }
  throw new Error(`no cube found that needs stage ${stage}`)
}

/** The same, with only the LAST piece of the stage left: one thing to watch, or to do together. */
export function dealLastPiece(stage: Stage, rng: Rng, tries: number): Guide {
  let best: Guide | null = null
  for (let i = 0; i < tries || !best; i++) {
    let g = guideStage(dealStage(stage, rng), stage)
    if (counts(stage)) {
      let from = g.state
      while (!g.done) {
        const taken = take(g, g.plan[g.at].turn)
        if (taken.placed > 0 && !taken.guide.done) from = taken.guide.state
        g = taken.guide
      }
      g = guideStage(from, stage)
    }
    if (!best || g.plan.length < best.plan.length) best = g
  }
  return best!
}

/** The cube for one step of a lesson. `level` changes Selv only (PRD §2.1). */
export function deal(lesson: Lesson, step: LessonStep, level: DifficultyLevel, rng: Rng = Math.random): Guide {
  if (lesson.kind === 'know') {
    // Se and Sammen stay with the sides in sight; Selv finds all six.
    const sides = step === 'selv' ? shuffled([...VISIBLE, ...VISIBLE.map((f) => OPPOSITE[f])], rng) : VISIBLE
    const plan = sides.map((side): PlanTurn => ({ turn: side, hold: HOME, view: viewShowing(HOME, [side]), anyWay: true }))
    return { lesson, state: SOLVED, plan, at: 0, detour: [], best: 0, done: false }
  }
  if (lesson.kind === 'puzzle') {
    const n = lesson.puzzle!
    const depth = step === 'selv' ? MATH_CUBE[level].puzzleTurns[n] : n + 1
    // Quarter turns only: a half turn is two to a child's hand, and "ét drej" has to be true.
    return guidePuzzle(lesson, scrambleTurns(depth, rng, VISIBLE).map((t) => makeTurn(turnFace(t), rng() < 0.5 ? 1 : 3)))
  }
  if (step === 'selv') return guideStage(dealStage(lesson.stage!, rng), lesson.stage!)
  return dealLastPiece(lesson.stage!, rng, step === 'se' || lesson.stage === 8 ? 6 : pick([1, 2], rng))
}

/** The side a turn is of, as the child meets it: "op"/"ned" is only true of the two side faces. */
export function upOrDown(turn: Turn, hold: Hold): 'op' | 'ned' | null {
  const q = turnQuarters(turn)
  const held = heldFaces(hold)
  if (q === 2) return null
  if (turnFace(turn) === held.R) return q === 1 ? 'op' : 'ned'
  if (turnFace(turn) === held.L) return q === 1 ? 'ned' : 'op'
  return null
}
