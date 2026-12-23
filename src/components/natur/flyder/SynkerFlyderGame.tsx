// Synker eller flyder? (`natur.flyder`, Natur PRD-03 F1) — ONE TAP per object (owner, 2026-12-20: "fewer
// clicks, phases"; the guess → drag → watch → shelve flow lost a 5-year-old between its steps).
//
//   The object hangs from a peg over the tub. The child taps FLYDER or SYNKER. The peg lets go on ANY
//   answer and the water gives the result (the experiment is the lesson — a wrong guess that did nothing
//   would make it a quiz with a picture). It stays where it landed — the tub becomes the sorted result —
//   and the next object is pegged on.
//
// The game loop, the screen and the feedback are the SHARED ones every Natur game runs (`sort/useSortGame`,
// `sort/NaturSortScreen`, `sort/zoneFeedback`), extended, never copied: the answer is taken through
// `intercept` (the fall is not a verdict), and when the object lands the GAME places it on the true
// answer through the ONE resolve (`moveTo`) — so the hit, the seam, XP and the streak are the same code as
// in the four sort games. A wrong guess is `markMiss` first (attempt 1, so not a first-try task), and its
// hit says the same why line under the curious "Hov!" sound instead of the marimba, while the right
// button glows. Nothing is draggable: like a quiz, the answer is a tap on a button.
import React, { useEffect, useMemo, useRef, useState } from 'react'

import { NaturSortScreen } from '../sort/NaturSortScreen'
import { useSortGame } from '../sort/useSortGame'
import { useMeasuredField } from '../sort/useMeasuredField'
import { createRun, type SortRun, type SortZone } from '../sort/sortModel'
import { AnswerButton, WaterStage, type Drop, type Piece } from './WaterTub'
import { IMPACT_AT, TEST_MS, TEST_MS_REDUCED, TYPICAL_INK, nextLane, stageGeometry } from './waterGeometry'
import { INK } from '../experiment/inkBox'
import { flyderLayout } from './flyderLayout'
import { FLYDER_SOUND_CUES, FLYDER_TASKS, flyderPool, nextFlyderItem, shelfOf, type FlyderItem, type Shelf } from '../../../config/natur/flyder'
import { FORSOEG_SOUND_CUES } from '../../../config/natur/vaegt'
import { NATUR_EXPERIMENT_RATE, SYNKER_FLYDER_INTRO, SYNKER_FLYDER_TITLE, flyderQuestionLine, flyderWhyLine, shelfNameLine } from '../../../config/natur/naturPhrases'
import { naturFlyderHintLine } from '../../../config/hintLines'
import { NATUR_FLYDER } from '../../../config/difficulty'
import { naturFlyderArt } from '../../../assets/games/natur'
import { useDifficulty } from '../../../hooks/useDifficulty'
import type { SfxCue } from '../../../services/sfxClient'

/** The stage sits between the two answer buttons (zone order = left → right). */
export const KAR = 'kar'
const ZONES: SortZone[] = [{ id: 'flyder' }, { id: KAR }, { id: 'synker' }]
const isShelf = (id: string): id is Shelf => id === 'flyder' || id === 'synker'
/** How long the board waits after the seam before the next object is pegged on. */
const SWAP_MS = 250
/**
 * Objects kept on the stage (the hanging one and the fallen ones). Few on purpose (owner, 2026-12-20: as
 * few elements calling for attention as possible): the latest results, not a collection.
 */
const KEEP = 5

const inkOf = (id: string) => INK[`flyder/${id}`] ?? TYPICAL_INK

const SynkerFlyderGame: React.FC = () => {
  const tuning = NATUR_FLYDER[useDifficulty('natur')]
  const pool = useMemo(() => flyderPool(tuning.pool), [tuning])
  const tricks = tuning.pool === 'plain+trick'
  const history = useRef<string[]>([])
  const deal = () => {
    const next = nextFlyderItem(pool, history.current, Math.random, { tricks })
    history.current = [...history.current, next.id].slice(-12)
    return next
  }
  const [item, setItem] = useState<FlyderItem>(() => deal())
  /** What is on the stage; the last piece is the current object. */
  const [pieces, setPieces] = useState<Piece[]>([])
  const pieceKey = useRef(0)
  // A level change restarts the deal from the new pool and clears the tub (skips the first render).
  const firstPool = useRef(pool)
  useEffect(() => {
    if (firstPool.current === pool) return
    firstPool.current = pool
    history.current = []
    setPieces([])
    setItem(deal())
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pool])

  // ONE object per run; its true answer accepts it (the stage never does).
  const board: SortRun<FlyderItem> = useMemo(
    () => createRun({ pool: [item], zones: ZONES, traySize: 1, window: 1, accepts: (i, z) => z.id === shelfOf(i) }),
    [item],
  )
  /** The answer pressed for this object (null while it hangs), and the fall now playing. */
  const [choice, setChoice] = useState<Shelf | null>(null)
  const [drop, setDrop] = useState<Drop | null>(null)
  const [falling, setFalling] = useState(false)
  /** After a wrong guess: the true answer's button glows. */
  const [reveal, setReveal] = useState<Shelf | null>(null)
  /** The game's own placement through the resolve (the only one that may reach it). */
  const confirming = useRef<string | null>(null)
  const missed = useRef(false)
  const pegged = useRef<FlyderItem | null>(null)

  const game = useSortGame<FlyderItem>({
    gameId: 'natur.flyder',
    tasks: FLYDER_TASKS,
    welcome: 'naturflyder',
    // Slower than the app's default — every line this game says (owner 2026-12-23).
    rate: NATUR_EXPERIMENT_RATE,
    componentId: 'SynkerFlyderGame',
    run: board,
    swapMs: SWAP_MS,
    cues: [...FLYDER_SOUND_CUES, ...FORSOEG_SOUND_CUES].map((c): SfxCue => `natur-${c}`),
    art: (i) => naturFlyderArt[i.id],
    question: flyderQuestionLine,
    hint: naturFlyderHintLine,
    // A button with nothing hanging: its name. The stage: the question again.
    place: (z) => (isShelf(z) ? shelfNameLine(z) : flyderQuestionLine(item)),
    // The result AND its CAUSE ("Korken flyder. Kork er let og fuld af luft." — Callaghan & Reich 2019),
    // under the marimba when the guess was right, under the curious "Hov!" when the water surprised.
    hit: (i) => ({ cue: missed.current ? 'natur-forsoeg-hov' : 'correct', say: flyderWhyLine(i) }),
    next: () => setItem(deal()),
    placeOf: () => KAR,
    intercept: (i, zone) => {
      if (confirming.current) {
        // Only the game's own confirm reaches the resolve.
        if (zone.id !== confirming.current) return true
        confirming.current = null
        return false
      }
      if (falling || choice) return true
      if (!isShelf(zone.id)) { game.say(flyderQuestionLine(i)); return true }
      answer(i, zone.id)
      return true
    },
  })
  const { reduce } = game

  // A new object: pegged on over the lane used longest ago, selected (so a button tap answers it), the
  // question spoken (the first object's is the arrival intro's job). No pulse on the buttons: the hanging
  // object and the question are the call to act, and two always-there buttons need no pointing at. Once per object
  // (StrictMode runs an effect twice in DEV).
  useEffect(() => {
    if (pegged.current === item) return
    const first = pegged.current === null
    pegged.current = item
    setChoice(null)
    setReveal(null)
    setDrop(null)
    setFalling(false)
    confirming.current = null
    missed.current = false
    setPieces((ps) => {
      const kept = ps.filter((p) => p.state === 'fell').slice(-(KEEP - 1))
      pieceKey.current += 1
      return [...kept, { key: pieceKey.current, src: naturFlyderArt[item.id], floats: item.floats, ink: inkOf(item.id), sunk: item.sunk, lane: nextLane(kept.map((p) => p.lane)), state: 'hang' }]
    })
    game.select(item.id)
    if (!first) game.say(flyderQuestionLine(item))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [item])

  // Warm every picture of the level, so a new object never shows an empty slot.
  useEffect(() => { for (const i of pool) new Image().src = naturFlyderArt[i.id] }, [pool])

  /** The child's answer: said, marked, and the peg lets go — whichever button it was. */
  const answer = (i: FlyderItem, guess: Shelf) => {
    const right = guess === shelfOf(i)
    const cur = pieces[pieces.length - 1]
    if (!cur || cur.state !== 'hang') return
    setChoice(guess)
    setFalling(true)
    // The peg lets go AT ONCE. The tap's sound is the splash, and the voice comes after it (owner,
    // 2026-12-20: "first the plop, then flyder") — the result line ("Korken flyder. …") is the hit's, when
    // the fall ends. No echo of the pressed word: it sat on top of the splash (the SFX channel never
    // cancels narration).
    release(i, cur, right, reduce ? TEST_MS_REDUCED : TEST_MS)
  }

  const release = (i: FlyderItem, cur: Piece, right: boolean, fall: number) => {
    // The one it lands on (same lane, same layer) makes room as it lands.
    setPieces((ps) =>
      ps.map((p) =>
        p.key === cur.key ? { ...p, state: 'fell' } : p.state === 'fell' && p.lane === cur.lane && p.floats === cur.floats ? { ...p, state: 'gone' } : p,
      ),
    )
    setDrop((d) => ({ n: (d?.n ?? 0) + 1, lane: cur.lane, floats: i.floats }))
    // The water's own sound, when it meets the water.
    game.later(() => game.sfxPlay(i.floats ? 'natur-flyder-plop' : 'natur-flyder-bobler'), reduce ? 0 : fall * IMPACT_AT)
    game.later(() => {
      if (!right) {
        // A wrong guess is attempt 1 (no first-try task), and the true answer shows itself.
        missed.current = true
        game.markMiss(i.id)
        setReveal(shelfOf(i))
      }
      setFalling(false)
      confirming.current = shelfOf(i)
      // After the miss has rendered, so the resolve reads it: the game places it through the ONE resolve.
      game.later(() => game.moveTo(i.id, shelfOf(i)), 40)
    }, fall)
  }

  // THE LAYOUT — sized from the room the zones really have (measured, never a tuned percentage).
  const { ref: zonesRef, field } = useMeasuredField()
  const L = flyderLayout(field.w, field.h)
  const g = stageGeometry(L.stage.w, L.stage.h)
  const hanging = pieces[pieces.length - 1]?.state === 'hang' && !choice

  return (
    <NaturSortScreen<FlyderItem>
      game={game}
      title={SYNKER_FLYDER_TITLE}
      intro={SYNKER_FLYDER_INTRO}
      slots={1}
      trayItems={false}
      art={(i) => naturFlyderArt[i.id]}
      alt={(i) => i.name}
      enabled={!falling}
      boardData={{ phase: hanging ? 'hang' : falling ? 'fall' : 'result', item: item.id, choice: choice ?? undefined }}
      zonesRef={zonesRef}
      zonesSx={{
        display: 'grid',
        gridTemplateAreas: L.areas,
        gridTemplateColumns: L.columns,
        gridTemplateRows: L.rows,
        justifyContent: 'center',
        alignContent: 'center',
        gap: `${L.gap}px`,
        // The buttons sit ABOVE the stage: its garden bleeds out to the screen's edges, and the first button
        // comes before it in the DOM (film 2026-12-20: the lawn painted over "flyder" in portrait).
        '& > :nth-of-type(1)': { gridArea: 'f', zIndex: 1 },
        '& > :nth-of-type(2)': { gridArea: 'k', zIndex: 0 },
        '& > :nth-of-type(3)': { gridArea: 's', zIndex: 1 },
      }}
      ariaNames="Flyder · Vandet · Synker"
      renderZone={(zone, { over, shake }) => {
        if (zone.id === KAR) return <WaterStage g={g} pieces={pieces} drop={drop} reduce={reduce} />
        const a = zone.id as Shelf
        return (
          <AnswerButton
            answer={a}
            size={L.button}
            chosen={choice === a}
            glowing={reveal === a}
            shake={shake}
            over={over}
            reduce={reduce}
          />
        )
      }}
    />
  )
}

export default SynkerFlyderGame
