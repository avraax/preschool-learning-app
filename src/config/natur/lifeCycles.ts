// Fra æg til frø (`natur.livet`) — the life cycles and their stages (Natur PRD-02 §3.3, §4.3).
//
// PURE DATA, Node-importable.
//
// Two traps this file owns:
//   • "FRØ" MEANS TWO THINGS in Danish (frog / seed). The sunflower's stage is "et solsikkefrø" in every
//     spoken line, never bare "frø", and the frog's egg is "frøæg". `lifeCycles.test.ts` pins that no
//     solsikke line contains the bare word (Unicode word boundaries — JS `\b` is ASCII-only and would
//     never see the edge of "frø").
//     NB the PRD's own §3.3 closing line "Solsikken laver nye frø, …" broke that rule; it says
//     "solsikkefrø" here.
//   • A stage list is per LEVEL: the frog is 3 stages at Let and 4 above, and the why line names the
//     neighbours IN THAT LEVEL'S LIST ("Haletudsen kommer efter frøæggene og før frøen" at Let, "… og
//     før haletudsen med ben" at Normal), so every level's lines are enumerated separately.
import { makePromptBag, type PromptBag } from '../promptBag.ts'

export type CycleId = 'froe' | 'sommerfugl' | 'hoene' | 'solsikke' | 'mariehoene'

export interface Stage {
  /** Unique across all cycles (`<cycle>-<stage>`): the sort engine keys items by id. */
  id: string
  /** As spoken, with its article where Danish uses one ("en haletudse", "frøæg"). */
  name: string
  /** Definite, capitalised ("Haletudsen", "Frøæggene"). */
  definite: string
  /** A render that already exists (copied and re-trimmed, never re-keyed). */
  reuse?: string
}

export interface LifeCycle {
  id: CycleId
  /** The full cycle, in order — Normal and Svær use it. */
  stages: readonly Stage[]
  /** The Let line: indices into `stages` (3 of them), or null when the cycle has no honest 3-stage form. */
  letStages: readonly number[] | null
  /** Said when the ring CLOSES at Svær: the grown thing makes the first stage again. */
  closing: string
  /** At Svær only. */
  svaerOnly?: boolean
}

const st = (id: string, name: string, definite: string, reuse?: string): Stage => ({ id, name, definite, ...(reuse ? { reuse } : {}) })

export const LIFE_CYCLES: readonly LifeCycle[] = [
  {
    id: 'froe',
    stages: [
      st('froe-aeg', 'frøæg', 'Frøæggene'),
      st('froe-haletudse', 'en haletudse', 'Haletudsen', 'natur/haletudse'),
      st('froe-ben', 'en haletudse med ben', 'Haletudsen med ben'),
      st('froe-froe', 'en frø', 'Frøen', 'natur/froe'),
    ],
    letStages: [0, 1, 3],
    closing: 'Frøen lægger nye æg, og så begynder det forfra.',
  },
  {
    // 4 stages is its minimum: egg, larva, pupa and butterfly don't shorten honestly (§3.3).
    id: 'sommerfugl',
    stages: [
      st('sommerfugl-aeg', 'sommerfugleæg', 'Sommerfugleæggene'),
      st('sommerfugl-larve', 'en larve', 'Larven'),
      st('sommerfugl-puppe', 'en puppe', 'Puppen'),
      st('sommerfugl-sommerfugl', 'en sommerfugl', 'Sommerfuglen', 'sk-sommerfugl'),
    ],
    letStages: null,
    closing: 'Sommerfuglen lægger nye æg, og så begynder det forfra.',
  },
  {
    // 3 stages at every level.
    id: 'hoene',
    stages: [
      st('hoene-aeg', 'et æg', 'Ægget', 'english/egg'),
      st('hoene-kylling', 'en kylling', 'Kyllingen', 'natur/kylling'),
      st('hoene-hoene', 'en høne', 'Hønen', 'natur/hoene'),
    ],
    letStages: [0, 1, 2],
    closing: 'Hønen lægger nye æg, og så begynder det forfra.',
  },
  {
    id: 'solsikke',
    stages: [
      st('solsikke-froe', 'et solsikkefrø', 'Solsikkefrøet'),
      st('solsikke-spire', 'en spire', 'Spiren'),
      st('solsikke-knop', 'en knop', 'Knoppen'),
      st('solsikke-solsikke', 'en solsikke', 'Solsikken'),
    ],
    letStages: [0, 1, 3],
    closing: 'Solsikken laver nye solsikkefrø, og så begynder det forfra.',
  },
  {
    id: 'mariehoene',
    stages: [
      st('mariehoene-aeg', 'mariehøneæg', 'Mariehøneæggene'),
      st('mariehoene-larve', 'en mariehønelarve', 'Mariehønelarven'),
      st('mariehoene-puppe', 'en mariehønepuppe', 'Mariehønepuppen'),
      st('mariehoene-mariehoene', 'en mariehøne', 'Mariehønen', 'sk-mariehoene'),
    ],
    letStages: null,
    closing: 'Mariehønen lægger nye æg, og så begynder det forfra.',
    svaerOnly: true,
  },
]

export type CycleShape = 'line' | 'ring'

/** How a level deals (mirrors `NATUR_LIVET` in difficulty.ts; that table is the source of truth). */
export interface LivetLevel {
  shape: CycleShape
  /** Let: the first stage is already on the path and not droppable. */
  prePlaced: number
  /** true = the 3-stage Let list. */
  short: boolean
  cycles: readonly CycleId[]
}

export const cycleById = (id: CycleId): LifeCycle => {
  const c = LIFE_CYCLES.find((x) => x.id === id)
  if (!c) throw new Error(`lifeCycles: unknown cycle ${id}`)
  return c
}

/** The stage list a level shows for a cycle, in order. */
export const stagesFor = (c: LifeCycle, short: boolean): readonly Stage[] => {
  if (!short) return c.stages
  if (!c.letStages) throw new Error(`lifeCycles: ${c.id} has no 3-stage form`)
  return c.letStages.map((i) => c.stages[i])
}

/**
 * Deals cycles. W1's decision on §3.3's open question (Let is 3 cycles × 2 decisions = 6 tasks per pass,
 * below the round constant 8): a pass is a shuffled BAG OF CYCLES, and the pass simply repeats — the
 * round constant normalises XP, it is not a length (PRD-01 §2.5), so a short pass costs nothing. What a
 * child would notice is the same cycle twice in a row, and the bag's seam rule rules that out at every
 * level (`lifeCycles.test.ts` samples it). Window = all but one cycle, so even 3 cycles never adjoin.
 */
export const makeCycleDealer = (cycles: readonly CycleId[], rnd?: () => number): PromptBag<CycleId> =>
  makePromptBag(cycles, { window: Math.max(1, cycles.length - 1), rnd })

/** Every stage id across every cycle — the art-coverage guard reads the directory against this. */
export const ALL_STAGES: readonly Stage[] = LIFE_CYCLES.flatMap((c) => c.stages)

/** The life animation's chime, after the last correct placement (§2.1). */
export const LIVET_SOUND_CUES: readonly string[] = ['livet-chime']

/**
 * XP pace (PRD-01 §2.5): one stage placed = one task, one constant at every level. A pre-placed stage
 * is not a task. MEASURED 2026-12-20 (rung 1, Chrome with audio, Normal unless named, 2.5 s think before every child
 * move, all first-try, sticker ceremonies excluded): Plus Opgaver 4.87 s/task = 73.9 XP/min. Equal XP per
 * minute needs tasksInRound = 8 × t_quiz / t_task (PRD-01 §2.5 prints it inverted).
 * A stage takes 6.1 s (the life animation closes each cycle) → 7: 7 XP per stage, 69 XP/min, −7%.
 * (dyr / affald / årstid: 5.0 s at 8 → 72 XP/min, −3% — they stay at 8.)
 */
export const FRA_AEG_TIL_FROE_TASKS = 7
