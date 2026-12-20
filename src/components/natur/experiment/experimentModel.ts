// The Natur EXPERIMENT model (Natur PRD-03 §3, §2.1) — pure, no React. Synker eller flyder? and Let eller
// tung are both guess-then-test: the child decides, the world answers with a visible result, and the
// decision is scored against it. One model, so the two games can't drift (the sort games' lesson).
//
// The rules it owns, each pinned by `experimentModel.test.ts`:
//   • Let skips the guess (`guessFirst: false` starts at 'test'); Normal/Svær must guess before a test.
//   • A WRONG GUESS IS ATTEMPT 1: the test reveals the truth (a surprise sound, no narration), then the
//     child must place it right — and a wrong place there is ATTEMPT 2 → `hintNow` (the why line + glow).
//   • A correct guess is a first-try task. A wrong guess followed by the right place is a task, not
//     first-try. Misses are counted per object across guess + place.
//   • Nothing can be tested twice, and a move in the wrong phase is `ignored` (it scores nothing and
//     breaks no first-try flag) — the test animation runs under the game's advance lock anyway.
//   • Svær's ORDER board (Let eller tung): comparing on the seesaw is free and never scored; each
//     correctly filled slot is one task; a wrong slot is a miss for THAT object.
//
// PURE + Node-importable → relative imports carry `.ts`.
import { HINT_AT_MISS } from '../sort/sortModel.ts'

export { HINT_AT_MISS }

export type Phase = 'guess' | 'test' | 'place' | 'done'

export interface ExperimentState {
  /** The right answer: a shelf id (Synker eller flyder?) or the heavy object's id (Let eller tung). */
  truth: string
  phase: Phase
  /** What the child guessed (null at Let, or before the guess). */
  guess: string | null
  /** Misses on this object: a wrong guess, then each wrong place. */
  misses: number
  /** The test has run — the result is on screen. */
  revealed: boolean
}

export type ExperimentVerdict =
  /** A guess was taken; the test is next. */
  | 'guessed'
  /** Let: the test ran, no guess to score — the child places next. */
  | 'revealed'
  /** A correct guess confirmed by the test, or a correct place — the task is done. */
  | 'correct'
  /** The test contradicted the guess (attempt 1): the surprise sound, no narration, then place. */
  | 'surprise'
  /** A wrong place. */
  | 'wrong'
  /** A move in the wrong phase: nothing changes. */
  | 'ignored'

export interface ExperimentResult {
  verdict: ExperimentVerdict
  state: ExperimentState
  /** True exactly at this object's `HINT_AT_MISS`-th miss. */
  hintNow: boolean
}

export const startExperiment = (truth: string, guessFirst: boolean): ExperimentState => ({
  truth,
  phase: guessFirst ? 'guess' : 'test',
  guess: null,
  misses: 0,
  revealed: false,
})

const ignored = (state: ExperimentState): ExperimentResult => ({ verdict: 'ignored', state, hintNow: false })

/**
 * The child's guess (Normal/Svær): a shelf, or the object they think is heavy. Until the test runs the
 * child may change it (move the object to the other shelf) — a change of mind is not a miss.
 */
export function guess(state: ExperimentState, answer: string): ExperimentResult {
  const reguess = state.phase === 'test' && state.guess !== null && !state.revealed
  if (state.phase !== 'guess' && !reguess) return ignored(state)
  return { verdict: 'guessed', state: { ...state, guess: answer, phase: 'test' }, hintNow: false }
}

/** The test (the drop into the water, the seesaw loaded). Runs once. */
export function test(state: ExperimentState): ExperimentResult {
  if (state.phase !== 'test') return ignored(state)
  const revealed = { ...state, revealed: true }
  if (state.guess === null) return { verdict: 'revealed', state: { ...revealed, phase: 'place' }, hintNow: false }
  if (state.guess === state.truth) return { verdict: 'correct', state: { ...revealed, phase: 'done' }, hintNow: false }
  const misses = state.misses + 1
  return { verdict: 'surprise', state: { ...revealed, phase: 'place', misses }, hintNow: misses === HINT_AT_MISS }
}

/** Put it on the right shelf / pick the heavy one, AFTER the test. */
export function place(state: ExperimentState, answer: string): ExperimentResult {
  if (state.phase !== 'place') return ignored(state)
  if (answer === state.truth) return { verdict: 'correct', state: { ...state, phase: 'done' }, hintNow: false }
  const misses = state.misses + 1
  return { verdict: 'wrong', state: { ...state, misses }, hintNow: misses === HINT_AT_MISS }
}

/** Done with no miss — what the task's first-try XP bonus reads. */
export const firstTry = (state: ExperimentState): boolean => state.phase === 'done' && state.misses === 0

// ── Svær's order board (Let eller tung): three objects onto three plinths, lightest → heaviest ─────────

export interface OrderState {
  /** The right order, lightest first (object ids). */
  order: readonly string[]
  /** What stands on each plinth. */
  slots: readonly (string | null)[]
  misses: Readonly<Record<string, number>>
  /** How many times the child weighed two objects — free, and never read by scoring. */
  compares: number
}

export type OrderVerdict = 'correct' | 'wrong' | 'ignored'

export interface OrderResult {
  verdict: OrderVerdict
  state: OrderState
  hintNow: boolean
  /** On 'correct': this placement had no miss on the object. */
  firstTry: boolean
  /** On 'correct': every plinth is filled. */
  done: boolean
}

export const startOrder = (orderLightestFirst: readonly string[]): OrderState => ({
  order: orderLightestFirst,
  slots: orderLightestFirst.map(() => null),
  misses: {},
  compares: 0,
})

/** Put `itemId` on plinth `slot` — the one resolve a drag and a tap both reach. */
export function placeInOrder(state: OrderState, itemId: string, slot: number): OrderResult {
  const no = { verdict: 'ignored' as const, state, hintNow: false, firstTry: false, done: false }
  if (slot < 0 || slot >= state.slots.length || state.slots[slot] !== null) return no
  if (!state.order.includes(itemId) || state.slots.includes(itemId)) return no
  if (state.order[slot] !== itemId) {
    const n = (state.misses[itemId] ?? 0) + 1
    return { verdict: 'wrong', state: { ...state, misses: { ...state.misses, [itemId]: n } }, hintNow: n === HINT_AT_MISS, firstTry: false, done: false }
  }
  const slots = state.slots.map((s, i) => (i === slot ? itemId : s))
  return {
    verdict: 'correct',
    state: { ...state, slots },
    hintNow: false,
    firstTry: (state.misses[itemId] ?? 0) === 0,
    done: slots.every((s) => s !== null),
  }
}

/** Weigh two objects on the seesaw. FREE: it changes no miss and no first-try (§4.2). */
export const compare = (state: OrderState): OrderState => ({ ...state, compares: state.compares + 1 })

/** The plinth `itemId` belongs on — what the hint lights. */
export const slotOf = (state: OrderState, itemId: string): number => state.order.indexOf(itemId)
