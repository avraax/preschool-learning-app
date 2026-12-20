// Synker eller flyder? (`natur.flyder`, Natur PRD-03 F1) — guess, then test in the water, then shelve.
//
// The game loop, the screen and the feedback are the SHARED ones every Natur game runs (`sort/useSortGame`,
// `sort/NaturSortScreen`, `sort/zoneFeedback`), extended for experiments: the steps that are NOT a verdict
// (the guess, the test) are taken through `intercept` before the one resolve; the placement after the test
// IS the sort engine's resolve (the right shelf accepts it), so the miss, the 2nd-miss why line, the glow,
// the hit, the seam and XP are the same code as in the four sort games. What is this game's own:
//   • The order of steps (`experimentModel`): Let tests first; Normal/Svær guess on a shelf first, then
//     test. A WRONG GUESS is attempt 1 — the surprise sound, no narration (§2.1) — and the next wrong
//     shelf is attempt 2 (why + glow). A RIGHT guess confirmed by the test is a first-try task.
//   • The hidden guess (§4.2): before the guess the object is dry in the tray; the shelves show a plain
//     shape; a shelved object leaves when the next arrives (a new run per object).
//   • The test runs under a lock (§4.3): the board is off while the object falls; nothing is awaited.
import React, { useEffect, useMemo, useRef, useState } from 'react'

import { NaturSortScreen, ItemImg, PlacedItem } from '../sort/NaturSortScreen'
import { useSortGame } from '../sort/useSortGame'
import { useMeasuredField } from '../sort/useMeasuredField'
import { createRun, type SortRun, type SortZone } from '../sort/sortModel'
import { guess, startExperiment, test, type ExperimentState } from '../experiment/experimentModel'
import { ShelfCard, WaterTub, type TestAnim } from './WaterTub'
import { TEST_MS, TEST_MS_REDUCED, TYPICAL_INK } from './waterGeometry'
import { INK } from '../experiment/inkBox'
import { flyderLayout } from './flyderLayout'
import { FLYDER_SOUND_CUES, FLYDER_TASKS, flyderPool, nextFlyderItem, shelfOf, type FlyderItem, type Shelf } from '../../../config/natur/flyder'
import { FORSOEG_SOUND_CUES } from '../../../config/natur/vaegt'
import {
  FLYDER_SURPRISE_LINE, SYNKER_FLYDER_GUESS_INTRO, SYNKER_FLYDER_INTRO, SYNKER_FLYDER_TITLE, flyderHomeLine, flyderQuestionLine, flyderTryLine,
  flyderWhyLine, shelfNameLine,
} from '../../../config/natur/naturPhrases'
import { naturFlyderHintLine } from '../../../config/hintLines'
import { NATUR_FLYDER } from '../../../config/difficulty'
import { naturFlyderArt } from '../../../assets/games/natur'
import { useDifficulty } from '../../../hooks/useDifficulty'
import type { SfxCue } from '../../../services/sfxClient'

/** The tub sits between the two shelves (zone order = left → right). */
export const KAR = 'kar'
const ZONES: SortZone[] = [{ id: 'flyder' }, { id: KAR }, { id: 'synker' }]
const isShelf = (id: string): id is Shelf => id === 'flyder' || id === 'synker'
/** How long the shelved object takes to leave before the next one. */
const SWAP_MS = 450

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
  // A level change restarts the deal from the new pool (skips the first render).
  const firstPool = useRef(pool)
  useEffect(() => {
    if (firstPool.current === pool) return
    firstPool.current = pool
    history.current = []
    setItem(deal())
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pool])

  // ONE object per run: the right shelf accepts it, the tub never does (so the hint lights the shelf).
  const board: SortRun<FlyderItem> = useMemo(
    () => createRun({ pool: [item], zones: ZONES, traySize: 1, window: 1, accepts: (i, z) => z.id === shelfOf(i) }),
    [item],
  )
  const [exp, setExp] = useState<ExperimentState>(() => startExperiment(shelfOf(item), tuning.guessFirst))
  /** Where the object rides before it is placed: the tray (null), a guessed shelf, or the tub. */
  const [where, setWhere] = useState<string | null>(null)
  const [testing, setTesting] = useState<TestAnim | null>(null)
  /** A right guess confirmed by the test is placed by the game itself, through the one resolve. */
  const confirming = useRef<string | null>(null)
  /** The step cue: which zones the next MOVE goes to (never which answer is right), and its replay. */
  const [cue, setCue] = useState<{ zones: string[]; n: number }>({ zones: [], n: 0 })
  const cueOn = (zones: string[]) => setCue((c) => ({ zones, n: c.n + 1 }))
  const firstObject = useRef(true)
  const expRef = useRef(exp)
  expRef.current = exp

  const game = useSortGame<FlyderItem>({
    gameId: 'natur.flyder',
    tasks: FLYDER_TASKS,
    welcome: tuning.guessFirst ? 'naturflydergaet' : 'naturflyder',
    componentId: 'SynkerFlyderGame',
    run: board,
    swapMs: SWAP_MS,
    cues: [...FLYDER_SOUND_CUES, ...FORSOEG_SOUND_CUES].map((c): SfxCue => `natur-${c}`),
    art: (i) => naturFlyderArt[i.id],
    question: flyderQuestionLine,
    hint: naturFlyderHintLine,
    // The tub, said: the question again (the tub is where you find out).
    place: (z) => (isShelf(z) ? shelfNameLine(z) : flyderQuestionLine(item)),
    // A hit names the result AND its CAUSE (UI/UX research 2026-12-20: feedback that names the specific
    // thing beats bare praise — Callaghan & Reich 2019): "Korken flyder. Kork er let og fuld af luft."
    hit: (i) => ({ cue: 'correct', say: flyderWhyLine(i) }),
    next: () => setItem(deal()),
    placeOf: () => where,
    intercept: (i, zone) => {
      if (testing) return true
      const e = expRef.current
      if (confirming.current) {
        // Only the game's own confirm reaches the resolve; a child's drop in the meantime is ignored.
        if (zone.id !== confirming.current) return true
        confirming.current = null
        return false
      }
      if (zone.id === KAR) {
        if (e.phase === 'test') runTest(i)
        else game.say(e.phase === 'guess' ? flyderQuestionLine(i) : flyderHomeLine(i))
        return true
      }
      // A shelf. Before the test it is the GUESS (Normal/Svær) — or, at Let, a shelf named (test first).
      if (e.phase === 'guess' || (e.phase === 'test' && e.guess !== null)) {
        const r = guess(e, zone.id)
        setExp(r.state)
        setWhere(zone.id)
        game.sfxPlay('pick-up')
        // The next step, ONE at a time, spoken and shown: "Prøv den i vandet." + the tub's cue.
        game.say(flyderTryLine(i))
        cueOn([KAR])
        return true
      }
      if (e.phase === 'test') {
        game.say(shelfNameLine(zone.id as Shelf))
        return true
      }
      // After the test: the placement — the sort engine's resolve decides (miss, hint, hit, seam).
      return false
    },
  })
  const { reduce } = game
  /** Where the picture's ink sits, so the object rests ON the sand / the ledge (not on its square). */
  const inkOf = (id: string) => INK[`flyder/${id}`] ?? TYPICAL_INK

  // A new object: a fresh experiment, back in the tray, and selected (one object — a tap on the tub or a
  // shelf always acts on it).
  useEffect(() => {
    setExp(startExperiment(shelfOf(item), tuning.guessFirst))
    setWhere(null)
    setTesting(null)
    confirming.current = null
    game.select(item.id)
    // The first step for this object: the question, and a cue on where it goes (the answer cards to
    // guess on, or the tub at Let). The first object's question is the arrival intro's job.
    cueOn(tuning.guessFirst ? ['flyder', 'synker'] : [KAR])
    if (firstObject.current) firstObject.current = false
    else game.say(flyderQuestionLine(item))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [item, tuning.guessFirst])

  // Warm every picture of the level, so a new object never shows an empty slot.
  useEffect(() => { for (const i of pool) new Image().src = naturFlyderArt[i.id] }, [pool])

  const runTest = (i: FlyderItem) => {
    const r = test(expRef.current)
    if (r.verdict === 'ignored') return
    setExp(r.state)
    setWhere(KAR)
    setTesting((t) => ({ src: naturFlyderArt[i.id], floats: i.floats, ink: inkOf(i.id), n: (t?.n ?? 0) + 1 }))
    // The test's own sound IS the press's sound (one press = one sound).
    game.sfxPlay(i.floats ? 'natur-flyder-plop' : 'natur-flyder-bobler')
    game.later(() => {
      setTesting(null)
      if (r.verdict === 'revealed') {
        // Let: the result, named — then the cards it can go on.
        game.say(flyderHomeLine(i))
        cueOn(['flyder', 'synker'])
      } else if (r.verdict === 'surprise') {
        // A wrong guess (attempt 1): a curious "Hov!", never an error; the why line waits for attempt 2.
        game.sfxPlay('natur-forsoeg-hov')
        game.say(FLYDER_SURPRISE_LINE)
        cueOn(['flyder', 'synker'])
        game.markMiss(i.id)
      } else if (r.verdict === 'correct') {
        // A right guess: the game places it on that shelf through the SAME resolve (a first-try task).
        confirming.current = shelfOf(i)
        game.later(() => game.moveTo(i.id, shelfOf(i)), 40)
      }
    }, reduce ? TEST_MS_REDUCED : TEST_MS)
  }

  // THE LAYOUT — sized from the room the zones really have (measured, never a tuned percentage).
  const { ref: zonesRef, field } = useMeasuredField()
  const L = flyderLayout(field.w, field.h)
  const placed = game.state.placed[0]

  return (
    <NaturSortScreen<FlyderItem>
      game={game}
      title={SYNKER_FLYDER_TITLE}
      intro={tuning.guessFirst ? SYNKER_FLYDER_GUESS_INTRO : SYNKER_FLYDER_INTRO}
      slots={1}
      art={(i) => naturFlyderArt[i.id]}
      alt={(i) => i.name}
      enabled={!testing}
      boardData={{ phase: exp.phase, where: where ?? 'tray', item: item.id }}
      zonesRef={zonesRef}
      zonesSx={{
        display: 'grid',
        gridTemplateAreas: L.areas,
        gridTemplateColumns: L.columns,
        gridTemplateRows: L.rows,
        justifyContent: 'center',
        alignContent: 'center',
        gap: `${L.gap}px`,
        '& > :nth-of-type(1)': { gridArea: 'f' },
        '& > :nth-of-type(2)': { gridArea: 'k' },
        '& > :nth-of-type(3)': { gridArea: 's' },
      }}
      ariaNames="Flyder · Vandet · Synker"
      renderZone={(zone, { over, glowing, shake, items }) => {
        if (zone.id === KAR) {
          return (
            <WaterTub
              w={L.tub.w}
              h={L.tub.h}
              s={L.tub.s}
              riders={where === KAR ? items : []}
              riderFloats={exp.revealed ? item.floats : null}
              riderInk={inkOf(item.id)}
              test={testing}
              cue={{ on: cue.zones.includes(KAR) && !testing, n: cue.n }}
              over={over}
              glowing={glowing}
              shake={shake}
              reduce={reduce}
            />
          )
        }
        const here = placed?.zoneId === zone.id
        return (
          <ShelfCard
            shelf={zone.id as Shelf}
            w={L.shelf.w}
            h={L.shelf.h}
            s={L.shelf.s}
            content={
              here ? (
                <PlacedItem id={item.id} justPlaced={game.justPlaced === item.id} reduce={reduce} onSay={() => game.sayPlaced(flyderHomeLine(item))}>
                  <ItemImg src={naturFlyderArt[item.id]} alt={item.name} size={`${L.shelf.s}px`} />
                </PlacedItem>
              ) : where === zone.id && items.length ? (
                items
              ) : null
            }
            over={over}
            glowing={glowing}
            shake={shake}
            reduce={reduce}
            cue={{ on: cue.zones.includes(zone.id) && !here && !testing, n: cue.n }}
            inkBottom={inkOf(item.id).bottom}
          />
        )
      }}
    />
  )
}

export default SynkerFlyderGame
