/**
 * The method a child can learn: any cube → the eight stages and their turns (PRD §2.2). Not the short
 * route — ~157 turns, but only four small tricks to remember, and ELEVATOREN alone carries three stages.
 *
 * White is made on the cross via the daisy round the YELLOW centre (yellow up), so white is DOWN from
 * stage 2 until stage 8 turns the whole cube over.
 *
 * A solve is a list of steps, each with the hold it is done in. Turns are of COLOURS (`cubeModel`), so a
 * step can be spoken and drawn whatever way the cube is being looked at.
 */
import type { Face } from '../../../config/cube/cubeColors.ts'
import {
  CORNER_SLOTS, EDGE_SLOTS, SOLVED, cubeProblem, findPiece, heldFaces,
  holdsWithUp, isHome, isPlaced, isSolved, makeTurn, slotFacelet, turnAll, turnQuarters, turnsInHold,
  type CubeState, type Hold, type Turn,
} from './cubeModel.ts'

export type Stage = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8
export const STAGES: readonly Stage[] = [1, 2, 3, 4, 5, 6, 7, 8]

/** Written as the hands feel them: R is the right side, U the top, F the side facing the child. */
export const TRICKS = {
  elevator: ['R', 'U', "R'", "U'"],
  dropRight: ['U', 'R', "U'", "R'", "U'", "F'", 'U', 'F'],
  dropLeft: ["U'", "L'", 'U', 'L', 'U', 'F', "U'", "F'"],
  door: ['F', 'R', 'U', "R'", "U'", "F'"],
  fish: ['R', 'U', "R'", 'U', 'R', 'U2', "R'"],
  carousel: ['U', 'R', "U'", "L'", 'U', "R'", "U'", 'L'],
} as const satisfies Record<string, readonly Turn[]>
export type TrickId = keyof typeof TRICKS

export interface MethodStep {
  stage: Stage
  hold: Hold
  /** Absent for a free turn (the daisy, lining something up, a petal's two clicks). */
  trick?: TrickId
  /** How many times in a row the trick is done. */
  reps: number
  turns: Turn[]
}

const WHITE: Face = 'U'
const YELLOW: Face = 'D'
const SIDES: readonly Face[] = ['F', 'R', 'B', 'L']

const WHITE_EDGES = EDGE_SLOTS.filter((s) => s.includes(WHITE))
const WHITE_CORNERS = CORNER_SLOTS.filter((s) => s.includes(WHITE))
const MIDDLE_EDGES = EDGE_SLOTS.filter((s) => !s.includes(WHITE) && !s.includes(YELLOW))
const YELLOW_EDGES = EDGE_SLOTS.filter((s) => s.includes(YELLOW))
const YELLOW_CORNERS = CORNER_SLOTS.filter((s) => s.includes(YELLOW))

// ── Goals ───────────────────────────────────────────────────────────────────────────────────────────

/** Petals: white edge stickers looking out on the yellow side. Any order, any place counts. */
export const petalCount = (state: CubeState): number =>
  YELLOW_EDGES.filter((s) => state[slotFacelet(s, YELLOW)] === WHITE).length

const allHome = (state: CubeState, slots: readonly (readonly Face[])[]) => slots.every((s) => isHome(state, s))

const GOAL: Readonly<Record<Stage, (s: CubeState) => boolean>> = {
  1: (s) => petalCount(s) === 4 || allHome(s, WHITE_EDGES),
  2: (s) => allHome(s, WHITE_EDGES),
  3: (s) => allHome(s, WHITE_CORNERS),
  4: (s) => allHome(s, MIDDLE_EDGES),
  5: (s) => YELLOW_EDGES.every((e) => state5(s, e)),
  6: (s) => allHome(s, YELLOW_EDGES),
  7: (s) => YELLOW_CORNERS.every((c) => isPlaced(s, c)),
  8: isSolved,
}
const state5 = (s: CubeState, edge: readonly Face[]) => s[slotFacelet(edge, YELLOW)] === YELLOW

/** This stage's goal AND every earlier one: a stage that wrecks the last is not done. */
export const stageDone = (state: CubeState, stage: Stage): boolean =>
  STAGES.every((s) => s > stage || GOAL[s](state))

/** Every white edge is a petal or already home: the cross can be made (or finished) from here. */
export const crossReady = (state: CubeState): boolean =>
  petalCount(state) + WHITE_EDGES.filter((e) => isHome(state, e)).length === 4

/** The stage to work on now, or null when the cube is solved. A cross half made is stage 2, not a new daisy. */
export function currentStage(state: CubeState): Stage | null {
  const stage = STAGES.find((s) => !stageDone(state, s)) ?? null
  return stage === 1 && crossReady(state) ? 2 : stage
}

// ── Small helpers ───────────────────────────────────────────────────────────────────────────────────

const QUARTERS = [0, 1, 2, 3] as const
const topTurn = (q: 0 | 1 | 2 | 3): Turn[] => (q === 0 ? [] : [makeTurn(YELLOW, q)])
const HOLDS = holdsWithUp(YELLOW)
const holdWhere = (test: (held: Record<Face, Face>) => boolean): Hold => HOLDS.find((h) => test(heldFaces(h)))!

function trickStep(stage: Stage, trick: TrickId, hold: Hold, reps = 1): MethodStep {
  const once = turnsInHold(TRICKS[trick], hold)
  return { stage, hold, trick, reps, turns: Array.from({ length: reps }, () => once).flat() }
}
const freeStep = (stage: Stage, hold: Hold, turns: Turn[]): MethodStep => ({ stage, hold, reps: 1, turns })
const stepsLength = (steps: readonly MethodStep[]) => steps.reduce((n, s) => n + s.turns.length, 0)
const play = (state: CubeState, steps: readonly MethodStep[]) => steps.reduce((s, step) => turnAll(s, step.turns), state)
const shortest = (options: readonly MethodStep[][]): MethodStep[] =>
  options.reduce((best, o) => (stepsLength(o) < stepsLength(best) ? o : best))

// ── Stage 1: the daisy ──────────────────────────────────────────────────────────────────────────────

/**
 * One white edge at a time, as a person teaches it: it was the fewest turns to four petals, and they went to and fro between the four of them, so half
 * of the turns had nothing to do with the white edge that was asked for, and the white was not in sight (owner's iPad, PA6AF, 2027-01-01).
 *
 * The white is on a SIDE: that side is held in front, and the one beside it takes the edge up. At the top or the bottom of that side it is first brought to the middle of it.
 * The white is UNDER: the side it belongs to goes round twice. Before all of them the top is turned until nothing is in the way there.
 */
const petalWay = (state: CubeState, piece: readonly Face[]): Turn[] => {
  const petal = (s: CubeState, side: Face) => s[slotFacelet([YELLOW, side], YELLOW)] === WHITE
  /** The top goes round until this side has room. */
  const room = (s: CubeState, side: Face): Turn[] => topTurn(([0, 1, 3, 2] as const).find((q) => !petal(turnAll(s, topTurn(q)), side))!)
  const up = (s: CubeState): Turn[] => {
    const at = findPiece(s, piece), white = at.find((f) => s[slotFacelet(at, f)] === WHITE)!, other = at.find((f) => f !== white)!
    if (white === YELLOW) return []
    const first = other === YELLOW ? [] : room(s, white === WHITE || other !== WHITE ? other : white), there = turnAll(s, first)
    if (white === WHITE) return [...first, makeTurn(other, 2)]
    const ways = ([1, 3] as const).map((q): Turn[] => {
      const turn = makeTurn(other === YELLOW || other === WHITE ? white : other, q), next = turnAll(there, [turn])
      if (other !== YELLOW && other !== WHITE) return petalCount(next) > petalCount(there) ? [...first, turn] : []
      return [...first, turn, ...up(next)]
    }).filter((w) => w.length)
    return ways.reduce((a, b) => (quarters(b) < quarters(a) ? b : a))
  }
  return up(state)
}
const quarters = (turns: readonly Turn[]) => turns.reduce((n, t) => n + (turnQuarters(t) === 2 ? 2 : 1), 0)

/** `other`: another flower, as good. What comes after it is much longer from one than from another. */
function daisySteps(state: CubeState, other = 0): MethodStep[] {
  const steps: MethodStep[] = [], hold = holdWhere((h) => h.F === 'F')
  // Petals and edges that are home already, four in all, will do: the cross can be made.
  while (!crossReady(state)) {
    const left = WHITE_EDGES.filter((p) => !isHome(state, p)).map((p) => ({ turns: petalWay(state, p), under: state[slotFacelet(findPiece(state, p), WHITE)] === WHITE })).filter((w) => w.turns.length)
    // The nearest first, and of two as near the one whose white is to be seen; one that is home already is left there when it can be.
    const homes = (s: CubeState) => WHITE_EDGES.filter((p) => isHome(s, p)).length, cost = (w: (typeof left)[number]) => quarters(w.turns) + (w.under ? 0.5 : 0) + 2 * Math.max(0, homes(state) - homes(turnAll(state, w.turns))), ranked = left.sort((a, b) => cost(a) - cost(b)), near = ranked.filter((w) => cost(w) <= cost(ranked[0]) + 1)
    const { turns } = near[other % near.length]
    other = Math.floor(other / near.length)
    steps.push(...turns.map((t) => freeStep(1, hold, [t])))
    state = turnAll(state, turns)
  }
  return steps
}

// ── Stage 2: the white cross ────────────────────────────────────────────────────────────────────────

/** Turn the yellow top until a petal's other colour meets its centre, then that side twice. */
function crossSteps(state: CubeState): MethodStep[] {
  const ready = (s: CubeState, side: Face) =>
    s[slotFacelet([YELLOW, side], YELLOW)] === WHITE && s[slotFacelet([YELLOW, side], side)] === side
  const search = (s: CubeState): MethodStep[] => {
    if (petalCount(s) === 0) return []
    const options: MethodStep[][] = []
    for (const q of QUARTERS) {
      const lined = turnAll(s, topTurn(q))
      for (const side of SIDES.filter((x) => ready(lined, x))) {
        const hold = holdWhere((h) => h.F === side)
        const steps = [...(q ? [freeStep(2, hold, topTurn(q))] : []), freeStep(2, hold, [makeTurn(side, 2)])]
        options.push([...steps, ...search(play(s, steps))])
      }
    }
    return shortest(options)
  }
  return search(state)
}

// ── Stage 3: the white corners ──────────────────────────────────────────────────────────────────────

const isCornerHold = (h: Record<Face, Face>, slot: readonly Face[]) => slot.includes(h.F) && slot.includes(h.R)

/** Elevatoren until the corner is in: 1–5 times (six would be all the way round). */
function elevatorUntilHome(state: CubeState, slot: readonly Face[], hold: Hold): MethodStep {
  for (let reps = 1; reps <= 5; reps++) {
    const step = trickStep(3, 'elevator', hold, reps)
    if (isHome(turnAll(state, step.turns), slot)) return step
  }
  throw new Error(`corner ${slot.join('')} is not above its place`)
}

/** One way home for each corner that is not there yet. */
const cornerOptions = (state: CubeState): MethodStep[][] => WHITE_CORNERS.filter((slot) => !isHome(state, slot)).map((slot): MethodStep[] => {
  const hold = holdWhere((h) => isCornerHold(h, slot))
  const at = findPiece(state, slot)
  if (at === slot) return [elevatorUntilHome(state, slot, hold)]
  // Sitting in another white corner: one ride up brings it to the top.
  const lift = at.includes(YELLOW) ? [] : [trickStep(3, 'elevator', holdWhere((h) => isCornerHold(h, at)))]
  const lifted = play(state, lift)
  const held = heldFaces(hold)
  const q = QUARTERS.find((k) => {
    const above = findPiece(turnAll(lifted, topTurn(k)), slot)
    return above.includes(YELLOW) && isCornerHold(held, above)
  })!
  const line = q ? [freeStep(3, hold, topTurn(q))] : []
  return [...lift, ...line, elevatorUntilHome(play(lifted, line), slot, hold)]
})

function cornerSteps(state: CubeState): MethodStep[] {
  const steps: MethodStep[] = []
  while (!allHome(state, WHITE_CORNERS)) {
    const best = shortest(cornerOptions(state))
    steps.push(...best)
    state = play(state, best)
  }
  return steps
}

// ── Stage 4: the middle row ─────────────────────────────────────────────────────────────────────────

/** The ways to bring one edge into the middle row from here. */
function middleOptions(state: CubeState): MethodStep[][] {
  const options: MethodStep[][] = []
  for (const edge of MIDDLE_EDGES.filter((e) => findPiece(state, e).includes(YELLOW))) {
    for (const q of QUARTERS) {
      const lined = turnAll(state, topTurn(q))
      const at = findPiece(lined, edge)
      const side = at.find((f) => f !== YELLOW)!
      // Lined up = the colour looking outwards meets its own centre.
      if (lined[slotFacelet(at, side)] !== side) continue
      const hold = holdWhere((h) => h.F === side)
      const trick = edge.includes(heldFaces(hold).R) ? 'dropRight' : 'dropLeft'
      options.push([...(q ? [freeStep(4, hold, topTurn(q))] : []), trickStep(4, trick, hold)])
    }
  }
  if (options.length === 0) {
    // Every edge left is stuck in the row, in the wrong place or flipped: drop anything in to push it out.
    const stuck = MIDDLE_EDGES.find((e) => !isHome(state, e))!
    options.push([trickStep(4, 'dropRight', holdWhere((h) => stuck.includes(h.F) && stuck.includes(h.R)))])
  }
  return options
}

function middleSteps(state: CubeState): MethodStep[] {
  const steps: MethodStep[] = []
  while (!allHome(state, MIDDLE_EDGES)) {
    const best = shortest(middleOptions(state))
    steps.push(...best)
    state = play(state, best)
  }
  return steps
}

// ── Stages 5–7: one trick, the right hold, a few times ──────────────────────────────────────────────

/** Fewest repeats of `trick`, choosing the hold afresh each time, until `done`. */
function repeatTrick(stage: Stage, trick: TrickId, state: CubeState, done: (s: CubeState) => boolean): MethodStep[] {
  let frontier: { state: CubeState; steps: MethodStep[] }[] = [{ state, steps: [] }]
  for (let reps = 0; reps <= 4; reps++) {
    const hit = frontier.find((n) => done(n.state))
    if (hit) return hit.steps
    frontier = frontier.flatMap((n) => HOLDS.map((hold) => {
      const step = trickStep(stage, trick, hold)
      return { state: turnAll(n.state, step.turns), steps: [...n.steps, step] }
    }))
  }
  throw new Error(`stage ${stage}: ${trick} did not reach its goal`)
}

/** The top turn that brings every yellow edge to its centre, or null when their order is wrong. */
const topFix = (state: CubeState): Turn[] | null => {
  const q = QUARTERS.find((k) => allHome(turnAll(state, topTurn(k)), YELLOW_EDGES))
  return q === undefined ? null : topTurn(q)
}

/**
 * First the top is turned until two edges meet their centres, for only then can it be SEEN how to hold it for the fish: the
 * child is asked exactly that (PRD 02 §3.2). One turn more than the shortest, now and then.
 */
const fishOptions = (state: CubeState): MethodStep[][] => {
  const ways = QUARTERS.map((q) => ({ line: topTurn(q), lined: turnAll(state, topTurn(q)) }))
  const home = (s: CubeState) => YELLOW_EDGES.filter((e) => isHome(s, e)).length
  const most = Math.max(...ways.map((w) => home(w.lined)))
  return ways.filter((w) => home(w.lined) === most).flatMap(({ line }) => HOLDS.map((hold) => [
    ...(line.length ? [freeStep(6, hold, line)] : []), trickStep(6, 'fish', hold)]))
}
function yellowEdgeSteps(state: CubeState): MethodStep[] {
  const steps: MethodStep[] = []
  // Once when two neighbours are right, twice when they stand opposite each other.
  while (topFix(state) === null) {
    const options = fishOptions(state), ends = options.filter((o) => topFix(play(state, o)) !== null)
    const best = shortest(ends.length ? ends : options)
    steps.push(...best)
    state = play(state, best)
  }
  const fix = topFix(state)!
  return fix.length ? [...steps, freeStep(6, steps[steps.length - 1]?.hold ?? HOLDS[0], fix)] : steps
}

// ── Stage 8: the last twist ─────────────────────────────────────────────────────────────────────────

/**
 * White up, and ONE hold all the way: between corners only the yellow bottom turns. The rest of the cube
 * looks wrecked until the last corner, which is why the voice says so beforehand.
 */
const twistOptions = (state: CubeState): MethodStep[][] => holdsWithUp(WHITE).map((hold) => {
  const held = heldFaces(hold)
  const slot = CORNER_SLOTS.find((s) => [held.D, held.F, held.R].every((f) => s.includes(f)))!
  const twisted = (s: CubeState) => s[slotFacelet(slot, YELLOW)] !== YELLOW
  const steps: MethodStep[] = []
  let s = state
  const push = (step: MethodStep) => { steps.push(step); s = turnAll(s, step.turns) }
  for (let corner = 0; corner < 4 && !isSolved(s); corner++) {
    const ahead = QUARTERS.find((q) => twisted(turnAll(s, topTurn(q))))
    if (ahead === undefined) break
    if (ahead) push(freeStep(8, hold, topTurn(ahead)))
    const reps = [2, 4].find((n) => !twisted(turnAll(s, trickStep(8, 'elevator', hold, n).turns)))!
    push(trickStep(8, 'elevator', hold, reps))
  }
  const last = QUARTERS.find((q) => isSolved(turnAll(s, topTurn(q))))
  if (last === undefined) throw new Error('stage 8 did not close')
  if (last) push(freeStep(8, hold, topTurn(last)))
  return steps
})
const twistSteps = (state: CubeState): MethodStep[] => shortest(twistOptions(state))

// ── The whole method ────────────────────────────────────────────────────────────────────────────────

const SOLVE: Readonly<Record<Stage, (s: CubeState) => MethodStep[]>> = {
  1: daisySteps,
  2: crossSteps,
  3: cornerSteps,
  4: middleSteps,
  5: (s) => repeatTrick(5, 'door', s, GOAL[5]),
  6: yellowEdgeSteps,
  7: (s) => repeatTrick(7, 'carousel', s, GOAL[7]),
  8: twistSteps,
}

/**
 * Other right ways to begin from here, each up to where it can be judged: another corner, another edge, the same trick held
 * another way. A child who takes one of them is not wrong (PRD 02 D9). Only while the earlier stages stand.
 */
export function otherWays(state: CubeState, stage: Stage): MethodStep[][] {
  switch (stage) {
    case 3: return cornerOptions(state)
    case 4: return middleOptions(state)
    case 5: return HOLDS.map((hold) => [trickStep(5, 'door', hold)])
    case 6: return topFix(state) ? [] : [...fishOptions(state), ...HOLDS.map((hold) => [trickStep(6, 'fish', hold)])]
    case 7: return HOLDS.map((hold) => [trickStep(7, 'carousel', hold)])
    case 8: return twistOptions(state)
    default: return []
  }
}

/** The steps of one stage from here. Empty when it is already done; earlier stages must be. */
export const solveStage = (state: CubeState, stage: Stage): MethodStep[] =>
  stageDone(state, stage) ? [] : SOLVE[stage](state)

/** Any solvable cube → every step left, in order. Throws on an impossible cube: check it first. */
export function solveMethod(state: CubeState, other = 0): MethodStep[] {
  const problem = cubeProblem(state)
  if (problem) throw new Error(`not a solvable cube: ${problem}`)
  const steps: MethodStep[] = []
  // A cross half made goes on: a new flower would take up again what is home.
  const from = currentStage(state) ?? 8
  for (const stage of STAGES.filter((s) => s >= from)) {
    const part = stage === 1 && !stageDone(state, 1) ? daisySteps(state, other) : solveStage(state, stage)
    steps.push(...part)
    state = play(state, part)
  }
  if (state !== SOLVED) throw new Error('the method did not solve this cube')
  return steps
}
