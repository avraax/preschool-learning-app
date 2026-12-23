// Let eller tung (`natur.vaegt`, Natur PRD-03 F2) — ONE TAP per pair (owner-approved rebuild 2026-12-20,
// the same principles as Synker eller flyder?).
//
//   Two things sit on a seesaw held level by a locking pin in its pivot. The child taps the side they think
//   is heavier. The pin pops out on ANY answer and the seesaw tips until its heavy end touches the ground
//   (the experiment is the lesson). Then — after the creak and the thunk — the voice: "Bowlingkuglen er
//   tungere end ballonen." The next pair arrives by itself. Levels differ only by their pairs.
//
// The game loop, the screen and the feedback are the SHARED ones every Natur game runs, extended, never
// copied: the answer is the game's own step; when the seesaw has landed the GAME places the heavy one
// through the ONE resolve (`moveTo`), so the hit, the seam, XP and the streak are the same code everywhere.
// A wrong guess is `markMiss` first (not first-try), its hit plays the curious "Hov!" instead of the marimba
// under the same line, and the heavy object glows. Nothing is draggable; nothing is spoken on the tap.
import React, { useEffect, useMemo, useRef, useState } from 'react'
import { NaturSortScreen } from '../sort/NaturSortScreen'
import { useSortGame } from '../sort/useSortGame'
import { useMeasuredField } from '../sort/useMeasuredField'
import { createRun, type SortRun, type SortState, type SortZone } from '../sort/sortModel'
import { SeesawStage, type SeesawObject } from './Seesaw'
import { INK } from '../experiment/inkBox'
import { TIP_DELAY_MS, CONTACT_AT, RESOLVE_MS, TIP_MS, seesawGeometry, vaegtLayout } from './vaegtLayout'
import { FORSOEG_SOUND_CUES, VAEGT_SOUND_CUES, VAEGT_TASKS, dealablePairs, nextVaegtSet, tiltSide, vaegtSetKey, type VaegtItem } from '../../../config/natur/vaegt'
import { NATUR_EXPERIMENT_RATE, LET_TUNG_INTRO, LET_TUNG_TITLE, VAEGT_GUESS_LINE, vaegtPairLine } from '../../../config/natur/naturPhrases'
import { naturVaegtHintLine } from '../../../config/hintLines'
import { NATUR_VAEGT } from '../../../config/difficulty'
import { naturVaegtArt } from '../../../assets/games/natur'
import { useDifficulty } from '../../../hooks/useDifficulty'
import type { SfxCue } from '../../../services/sfxClient'

export const VIPPE = 'vippe'
const ZONES: SortZone[] = [{ id: VIPPE }]
/** How long the pair takes to leave before the next one. */
const SWAP_MS = 350

/** A pair on the seesaw: lightest first, and which side the heavy one sits on. */
interface Pair { set: [VaegtItem, VaegtItem]; heavySide: -1 | 1 }

const LetTungGame: React.FC = () => {
  const tuning = NATUR_VAEGT[useDifficulty('natur')]
  const sets = useMemo(() => dealablePairs(tuning.minRatio, tuning.tricks, tuning.maxRatio), [tuning])
  const history = useRef<string[]>([])
  // Pure: the history records a pair when it is SHOWN (the effect below), not when it is dealt — StrictMode
  // runs a state initializer twice in DEV, and recording the unshown deal let the shown pair repeat
  // back-to-back (scan 2026-12-20, 844×390).
  const deal = (): Pair => ({
    set: nextVaegtSet(sets, history.current, Math.random, { tricks: tuning.tricks }),
    heavySide: Math.random() < 0.5 ? -1 : 1,
  })
  const [pair, setPair] = useState<Pair>(() => deal())
  const firstSets = useRef(sets)
  useEffect(() => {
    if (firstSets.current === sets) return
    firstSets.current = sets
    history.current = []
    setPair(deal())
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sets])
  const [light, heavy] = pair.set

  // ONE pair per run; the seesaw zone accepts the heavy one (the light one is dealt but has no home).
  const board: SortRun<VaegtItem> = useMemo(
    () => createRun({ pool: pair.set, zones: ZONES, traySize: 2, window: 2, dealAll: true, accepts: (i) => i.id === pair.set[1].id }),
    [pair],
  )
  /** Which end went down (0 while it is held level), the glow after a wrong guess. */
  const [tipped, setTipped] = useState<-1 | 0 | 1>(0)
  const [glow, setGlow] = useState<string | null>(null)
  const confirming = useRef<string | null>(null)
  const missed = useRef(false)
  const shown = useRef<Pair | null>(null)

  const game = useSortGame<VaegtItem>({
    gameId: 'natur.vaegt',
    tasks: VAEGT_TASKS,
    welcome: 'naturvaegt',
    // Slower than the app's default — every line this game says (owner 2026-12-23).
    rate: NATUR_EXPERIMENT_RATE,
    componentId: 'LetTungGame',
    run: board,
    swapMs: SWAP_MS,
    cues: [...VAEGT_SOUND_CUES, ...FORSOEG_SOUND_CUES].map((c): SfxCue => `natur-${c}`),
    art: (i) => naturVaegtArt[i.id],
    question: () => VAEGT_GUESS_LINE,
    hint: () => naturVaegtHintLine(pair.set),
    // A press off the two sides (the ground): the question again.
    place: () => VAEGT_GUESS_LINE,
    // The result AND its cause, after the thunk — under the marimba for a right guess, the curious "Hov!"
    // when the seesaw surprised.
    hit: () => ({ cue: missed.current ? 'natur-forsoeg-hov' : 'correct', say: vaegtPairLine(heavy, light) }),
    next: () => setPair(deal()),
    placeOf: () => VIPPE,
    // A pair is ONE task: it ends at its one placement; a miss on either object costs its first try.
    done: (st: SortState<VaegtItem>) => st.placed.length >= 1,
    firstTry: (st: SortState<VaegtItem>) => Object.values(st.misses).every((n) => n === 0),
    intercept: (_i, zone) => {
      // Only the game's own placement reaches the resolve.
      if (confirming.current && zone.id === confirming.current) { confirming.current = null; return false }
      return true
    },
  })
  const { reduce } = game

  // A new pair: level again, the question spoken (the first pair's is the arrival intro's job). Once per
  // pair (StrictMode runs an effect twice in DEV).
  useEffect(() => {
    if (shown.current === pair) return
    const first = shown.current === null
    shown.current = pair
    history.current = [...history.current, vaegtSetKey(pair.set)].slice(-6)
    setTipped(0)
    setGlow(null)
    confirming.current = null
    missed.current = false
    if (!first) game.say(VAEGT_GUESS_LINE)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pair])

  // Warm every picture of the level.
  useEffect(() => { for (const s of sets) for (const i of s) new Image().src = naturVaegtArt[i.id] }, [sets])

  /** The child's guess: the pin pops out on ANY answer and the seesaw tips — heavy end down. */
  const answer = (side: -1 | 1) => {
    const right = side === pair.heavySide
    game.act()
    const leftItem = pair.heavySide < 0 ? heavy : light
    const rightItem = pair.heavySide < 0 ? light : heavy
    setTipped(tiltSide(leftItem.grams, rightItem.grams) || pair.heavySide)
    // The experiment's own sounds: the creak as it starts, the thunk when the end meets the ground.
    game.later(() => game.sfxPlay('natur-vaegt-knirk'), reduce ? 0 : TIP_DELAY_MS)
    game.later(() => game.sfxPlay('natur-vaegt-dunk'), reduce ? 120 : TIP_DELAY_MS + TIP_MS * CONTACT_AT)
    game.later(() => {
      if (!right) {
        // A wrong guess is attempt 1 (not a first-try task), and the heavy one shows itself.
        missed.current = true
        game.markMiss(light.id)
        setGlow(heavy.id)
      }
      confirming.current = VIPPE
      // After the miss has rendered, so the resolve reads it: the game places the heavy one.
      game.later(() => game.moveTo(heavy.id, VIPPE), 40)
    }, reduce ? 600 : RESOLVE_MS)
  }

  // THE LAYOUT — sized from the room the zone really has (measured, never a tuned percentage).
  const { ref: zonesRef, field } = useMeasuredField()
  const L = vaegtLayout(field.w, field.h)
  const g = seesawGeometry(L.w, L.h)
  const objects: SeesawObject[] = pair.set.map((i) => ({
    id: i.id,
    src: naturVaegtArt[i.id],
    side: i.id === heavy.id ? pair.heavySide : (-pair.heavySide as -1 | 1),
    rank: i.sizeRank,
    inkBottom: INK[`vaegt/${i.id}`]?.bottom ?? 0.94,
  }))

  return (
    <NaturSortScreen<VaegtItem>
      game={game}
      title={LET_TUNG_TITLE}
      intro={LET_TUNG_INTRO}
      slots={1}
      trayItems={false}
      art={(i) => naturVaegtArt[i.id]}
      alt={(i) => i.name}
      boardData={{ phase: tipped ? 'result' : 'guess', set: pair.set.map((i) => i.id).join(','), heavy: heavy.id, 'heavy-side': String(pair.heavySide) }}
      zonesRef={zonesRef}
      zonesSx={{ display: 'grid', gridTemplateColumns: `${L.w}px`, gridTemplateRows: `${L.h}px`, justifyContent: 'center', alignContent: 'end' }}
      ariaNames="Vippen · Venstre · Højre"
      renderZone={() => (
        <SeesawStage
          g={g}
          tipped={tipped}
          objects={objects}
          pairKey={vaegtSetKey(pair.set)}
          glowId={glow}
          leaving={game.leaving}
          reduce={reduce}
          canPick={!tipped && game.gameReady && !game.leaving}
          onPick={answer}
        />
      )}
    />
  )
}

export default LetTungGame
