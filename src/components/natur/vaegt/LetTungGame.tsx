// Let eller tung (`natur.vaegt`, Natur PRD-03 F2/F3) — weigh things on a seesaw.
//
//   Let:    seat two things (drag onto the seesaw, or tap each), watch which side goes down, then pick the
//           heavy one (drag it to the "tung" plinth, or tap it).
//   Normal: GUESS the heavy one first (drag it to the plinth, or tap it); both then hop onto the seesaw.
//   Svær:   three things in order on three steps; weigh any two on the seesaw as often as you like —
//           comparing is FREE and never scored (§4.2); each right step is one task.
//
// The game loop, the screen and the feedback are the SHARED ones every Natur game runs, extended for
// experiments exactly as Synker eller flyder? does: seating, guessing and comparing are steps taken through
// `intercept`/`itemTap` BEFORE the one resolve; the pick and the order placement ARE the resolve (the tung
// plinth accepts the heavy one; step k accepts the k-th lightest), so the miss, the why line, the glow, the
// hit, the seam and XP are the same code everywhere. A pair is ONE task (`done`, `firstTry` across both).
import React, { useEffect, useMemo, useRef, useState } from 'react'
import { NaturSortScreen, ItemImg, PlacedItem } from '../sort/NaturSortScreen'
import { useSortGame } from '../sort/useSortGame'
import { useMeasuredField } from '../sort/useMeasuredField'
import { createRun, type SortRun, type SortState, type SortZone } from '../sort/sortModel'
import { compare, guess, startExperiment, startOrder, test, type ExperimentState } from '../experiment/experimentModel'
import { LAND_MS, OrderStepZone, SeesawZone, TILT_MS, TungPlinthZone, type Rider } from './Seesaw'
import { INK } from '../experiment/inkBox'
import { seesawGeometry, sizeScale, vaegtLayout } from './vaegtLayout'
import {
  FORSOEG_SOUND_CUES, VAEGT_SOUND_CUES, VAEGT_TASKS, dealablePairs, dealableTrios, nextVaegtSet, seesawTilt, vaegtSetKey, type VaegtItem,
} from '../../../config/natur/vaegt'
import {
  LET_TUNG_GUESS_INTRO, LET_TUNG_INTRO, LET_TUNG_ORDER_INTRO, LET_TUNG_TITLE, ORDER_PLINTH_LINES, TUNG_PLINTH_LINE, VAEGT_GUESS_LINE, VAEGT_PICK_LINE,
  VAEGT_SEAT_LINE, VAEGT_SURPRISE_LINE, vaegtNameLine, vaegtPairLine, vaegtSlotLine,
} from '../../../config/natur/naturPhrases'
import { naturVaegtHintLine } from '../../../config/hintLines'
import { NATUR_VAEGT } from '../../../config/difficulty'
import { naturVaegtArt } from '../../../assets/games/natur'
import { useDifficulty } from '../../../hooks/useDifficulty'
import type { SfxCue } from '../../../services/sfxClient'

export const VIPPE = 'vippe'
export const TUNG = 'tung'
const slotOf = (zoneId: string): number => (/^slot-(\d)$/.exec(zoneId) ? Number(zoneId.slice(5)) : -1)
/** How long the pair/trio takes to leave before the next one. */
const SWAP_MS = 500
/** A beat between both objects landing on their seats and the test starting. */
const HOP_MS = 350

interface Seats { left: string | null; right: string | null }

const LetTungGame: React.FC = () => {
  const tuning = NATUR_VAEGT[useDifficulty('natur')]
  const trio = tuning.mode === 'trio'
  const guessFirst = tuning.mode === 'pair-guess'
  const sets = useMemo(() => (trio ? dealableTrios(tuning.minRatio) : dealablePairs(tuning.minRatio)), [trio, tuning.minRatio])
  const history = useRef<string[]>([])
  const deal = () => {
    const next = nextVaegtSet<VaegtItem[]>(sets as VaegtItem[][], history.current, Math.random, { tricks: tuning.tricks })
    history.current = [...history.current, vaegtSetKey(next)].slice(-6)
    return next
  }
  /** The set, LIGHTEST first (the order the steps want). The tray deals it in its own shuffled order. */
  const [set, setSet] = useState<VaegtItem[]>(() => deal())
  const firstSets = useRef(sets)
  useEffect(() => {
    if (firstSets.current === sets) return
    firstSets.current = sets
    history.current = []
    setSet(deal())
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sets])
  const heavy = set[set.length - 1]
  const rank = (id: string) => set.findIndex((i) => i.id === id)
  const zones: SortZone[] = useMemo(() => (trio ? [{ id: VIPPE }, { id: 'slot-0' }, { id: 'slot-1' }, { id: 'slot-2' }] : [{ id: VIPPE }, { id: TUNG }]), [trio])
  const board: SortRun<VaegtItem> = useMemo(
    () =>
      createRun({
        pool: set,
        zones,
        traySize: set.length,
        window: set.length,
        // A pair's light object has no home (it is the distractor), and must still be dealt.
        dealAll: true,
        // The tung plinth accepts the heavy one; step k the k-th lightest; the seesaw accepts nothing (so
        // the hint never lights it — weighing is a tool, not an answer).
        accepts: trio ? (i, z) => slotOf(z.id) === set.indexOf(i) : (i, z) => z.id === TUNG && i.id === set[set.length - 1].id,
      }),
    [set, zones, trio],
  )

  const [seats, setSeats] = useState<Seats>({ left: null, right: null })
  const seatsRef = useRef(seats)
  seatsRef.current = seats
  /** What the PLANK weighs: it follows the seats only once an object has LANDED (land, then tip). */
  const [tiltSeats, setTiltSeats] = useState<Seats>({ left: null, right: null })
  /** The step cue: which zone the next move goes to, and its replay. */
  const [cue, setCue] = useState<{ zones: string[]; n: number }>({ zones: [], n: 0 })
  const cueOn = (z: string[]) => setCue((c) => ({ zones: z, n: c.n + 1 }))
  const firstSet = useRef(true)
  /** Svær: which seated object came first (it is the one that hops off for a third). */
  const seatedOrder = useRef<string[]>([])
  const [exp, setExp] = useState<ExperimentState>(() => startExperiment(heavy.id, guessFirst))
  const expRef = useRef(exp)
  expRef.current = exp
  const [order, setOrder] = useState(() => startOrder(set.map((i) => i.id)))
  const [tilting, setTilting] = useState(false)
  const tiltingRef = useRef(false)
  const confirming = useRef<string | null>(null)

  const grams = (id: string | null) => (id ? set.find((i) => i.id === id)?.grams ?? 0 : 0)
  const deg = seesawTilt(grams(tiltSeats.left), grams(tiltSeats.right))

  const game = useSortGame<VaegtItem>({
    gameId: 'natur.vaegt',
    tasks: VAEGT_TASKS,
    welcome: trio ? 'naturvaegtorden' : guessFirst ? 'naturvaegtgaet' : 'naturvaegt',
    componentId: 'LetTungGame',
    run: board,
    swapMs: SWAP_MS,
    cues: [...VAEGT_SOUND_CUES, ...FORSOEG_SOUND_CUES].map((c): SfxCue => `natur-${c}`),
    art: (i) => naturVaegtArt[i.id],
    question: vaegtNameLine,
    hint: (i) => naturVaegtHintLine(set, rank(i.id)),
    place: (z) => (z === TUNG ? TUNG_PLINTH_LINE : slotOf(z) >= 0 ? ORDER_PLINTH_LINES[slotOf(z)] : trio ? LET_TUNG_ORDER_INTRO : guessFirst ? LET_TUNG_GUESS_INTRO : LET_TUNG_INTRO),
    hit: (i, z) => ({ cue: 'correct', say: trio ? vaegtSlotLine(i, slotOf(z), set.length) : vaegtPairLine(heavy, set[0]) }),
    next: () => setSet(deal()),
    placeOf: (i) => (seats.left === i.id || seats.right === i.id ? VIPPE : null),
    // A pair is ONE task: it ends at its one pick, and a miss on either object costs its first try.
    done: trio ? undefined : (st: SortState<VaegtItem>) => st.placed.length >= 1,
    firstTry: trio ? undefined : (st: SortState<VaegtItem>) => Object.values(st.misses).every((n) => n === 0),
    // The pick's hint lights the tung plinth whichever object missed (the heavy object glows on its seat too).
    hintZones: trio ? undefined : () => [TUNG],
    // Svær: an object placed on its step leaves the seesaw (it is a live tool there).
    onHit: (i) => { if (trio) unseat(i.id) },
    itemTap: (i) => {
      if (tiltingRef.current) return true
      if (trio) return false // Svær: a tap selects (and names it); a tap on the seesaw or a step acts on it
      const e = expRef.current
      if (guessFirst && e.phase === 'guess') { doGuess(i); return true }
      if (!guessFirst && e.phase === 'test') { seat(i); return true }
      if (e.phase === 'place') { game.moveTo(i.id, TUNG); return true }
      return true
    },
    intercept: (i, zone) => {
      if (tiltingRef.current) return true
      if (confirming.current) {
        if (zone.id !== confirming.current) return true
        confirming.current = null
        return false
      }
      if (trio) {
        if (zone.id === VIPPE) { seatCompare(i); return true }
        return false // a step: the resolve decides
      }
      const e = expRef.current
      if (zone.id === VIPPE) {
        if (!guessFirst && e.phase === 'test') seat(i)
        else game.say(vaegtNameLine(i))
        return true
      }
      // The tung plinth: the GUESS (Normal), a name before the test (Let), the PICK after it (the resolve).
      if (guessFirst && e.phase === 'guess') { doGuess(i); return true }
      if (e.phase === 'place') return false
      game.say(TUNG_PLINTH_LINE)
      return true
    },
  })
  const { reduce } = game

  // A new set: everything off the seesaw, a fresh experiment and order board.
  useEffect(() => {
    setSeats({ left: null, right: null })
    setTiltSeats({ left: null, right: null })
    seatedOrder.current = []
    setExp(startExperiment(set[set.length - 1].id, guessFirst))
    setOrder(startOrder(set.map((i) => i.id)))
    setTilting(false)
    tiltingRef.current = false
    confirming.current = null
    // The first step for this set, spoken and shown (the first set's is the arrival intro's job).
    if (!trio) cueOn(guessFirst ? [TUNG] : [VIPPE])
    if (firstSet.current) firstSet.current = false
    else if (!trio) game.say(guessFirst ? VAEGT_GUESS_LINE : VAEGT_SEAT_LINE)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [set, guessFirst])

  // Warm every picture of the level.
  useEffect(() => { for (const s of sets) for (const i of s) new Image().src = naturVaegtArt[i.id] }, [sets])

  /** The newest tilt — an older one that is still landing stands down (no double creak). */
  const tiltToken = useRef(0)
  /**
   * The seesaw moves: the object LANDS; then the plank answers — creak, tip, thunk — then `after`. Only a
   * TEST (`lock`) holds the board: a single seat must not block the child's next tap (film review — a
   * quick second tap was swallowed by the first object's tip).
   */
  const tilt = (after?: () => void, lock = true) => {
    const t = ++tiltToken.current
    if (lock) {
      tiltingRef.current = true
      setTilting(true)
    }
    game.later(() => {
      if (t !== tiltToken.current) return
      setTiltSeats(seatsRef.current)
      game.sfxPlay('natur-vaegt-knirk')
      game.later(() => {
        if (lock) {
          tiltingRef.current = false
          setTilting(false)
        }
        if (t !== tiltToken.current) return
        game.sfxPlay('natur-vaegt-dunk')
        after?.()
      }, reduce ? 250 : TILT_MS)
    }, reduce ? 0 : LAND_MS)
  }

  /** Let: put an object on the next free seat; the second one starts the test. */
  const seat = (i: VaegtItem) => {
    const s = seatsRef.current
    if (s.left === i.id || s.right === i.id) return
    const next = s.left === null ? { ...s, left: i.id } : s.right === null ? { ...s, right: i.id } : s
    if (next === s) return
    setSeats(next)
    seatsRef.current = next
    game.select(null)
    if (next.left && next.right) {
      game.later(() => {
        const r = test(expRef.current)
        if (r.verdict === 'ignored') return
        setExp(r.state)
        // Read the tilt aloud (children don't read it unaided), then ask — with the plinth's cue.
        tilt(() => { game.say(VAEGT_PICK_LINE); cueOn([TUNG]) })
      }, HOP_MS)
    } else tilt(undefined, false)
  }

  /** Normal: the guess — then both objects hop on together, and the seesaw answers. */
  const doGuess = (i: VaegtItem) => {
    const g = guess(expRef.current, i.id)
    if (g.verdict === 'ignored') return
    setExp(g.state)
    game.say(TUNG_PLINTH_LINE)
    const [a, b] = game.state.tray
    const both = { left: a.id, right: b.id }
    game.later(() => {
      setSeats(both)
      seatsRef.current = both
      const r = test(g.state)
      setExp(r.state)
      tilt(() => {
        if (r.verdict === 'surprise') {
          // A wrong guess (attempt 1): the seesaw answers, no narration. The guessed (light) one carries it,
          // so a second wrong pick — it can only be the light one again — is attempt 2.
          game.sfxPlay('natur-forsoeg-hov')
          game.say(VAEGT_SURPRISE_LINE)
          cueOn([TUNG])
          game.markMiss(i.id)
        } else if (r.verdict === 'correct') {
          confirming.current = TUNG
          game.later(() => game.moveTo(heavy.id, TUNG), 40)
        }
      })
    }, HOP_MS)
  }

  /** Svær: weigh — up to two on the seesaw; a third takes the place of the one that sat longest. */
  const seatCompare = (i: VaegtItem) => {
    const s = seatsRef.current
    if (s.left === i.id || s.right === i.id) return
    let next: Seats
    if (s.left === null) next = { ...s, left: i.id }
    else if (s.right === null) next = { ...s, right: i.id }
    else {
      const oldest = seatedOrder.current[0]
      next = s.left === oldest ? { ...s, left: i.id } : { ...s, right: i.id }
      seatedOrder.current = seatedOrder.current.filter((x) => x !== oldest)
    }
    seatedOrder.current = [...seatedOrder.current, i.id]
    setSeats(next)
    seatsRef.current = next
    game.select(null)
    const pair = next.left && next.right ? [set.find((x) => x.id === next.left)!, set.find((x) => x.id === next.right)!] : null
    if (pair) setOrder((o) => compare(o))
    // A comparison holds the board while the seesaw answers; a single object on it does not.
    tilt(() => {
      if (!pair) return
      const [h, l] = pair[0].grams > pair[1].grams ? pair : [pair[1], pair[0]]
      game.say(vaegtPairLine(h, l)) // comparing is the tool: the seesaw's answer, said
    }, !!pair)
  }

  const unseat = (id: string) => {
    const s = seatsRef.current
    const next = { left: s.left === id ? null : s.left, right: s.right === id ? null : s.right }
    seatedOrder.current = seatedOrder.current.filter((x) => x !== id)
    setSeats(next)
    setTiltSeats(next)
    seatsRef.current = next
  }

  // THE LAYOUT — measured, never a tuned percentage.
  const { ref: zonesRef, field } = useMeasuredField()
  const L = vaegtLayout(field.w, field.h, trio ? 'trio' : 'pair')
  const g = seesawGeometry(L.seesaw.w, L.seesaw.h)
  const sizeOf = (i: VaegtItem) => g.base * sizeScale(i.sizeRank)
  const objMax = g.base * sizeScale(5)
  const placedOn = (zoneId: string) => {
    const p = game.state.placed.find((x) => x.zoneId === zoneId)
    return p ? set.find((i) => i.id === p.itemId) ?? null : null
  }
  const placedNode = (i: VaegtItem, say: string) => (
    <PlacedItem id={i.id} justPlaced={game.justPlaced === i.id} reduce={reduce} onSay={() => game.sayPlaced(say)}>
      <ItemImg src={naturVaegtArt[i.id]} alt={i.name} size={`${sizeOf(i)}px`} />
    </PlacedItem>
  )
  const lit = game.litZones ?? []

  return (
    <NaturSortScreen<VaegtItem>
      game={game}
      title={LET_TUNG_TITLE}
      intro={trio ? LET_TUNG_ORDER_INTRO : guessFirst ? LET_TUNG_GUESS_INTRO : LET_TUNG_INTRO}
      slots={set.length}
      art={(i) => naturVaegtArt[i.id]}
      alt={(i) => i.name}
      enabled={!tilting}
      boardData={{ phase: trio ? `order:${order.compares}` : exp.phase, seats: `${seats.left ?? '-'}|${seats.right ?? '-'}`, set: set.map((i) => i.id).join(',') }}
      zonesRef={zonesRef}
      zonesSx={{
        display: 'grid',
        gridTemplateAreas: L.areas,
        gridTemplateColumns: L.columns,
        gridTemplateRows: L.rows,
        justifyContent: 'center',
        alignContent: 'center',
        gap: `${L.gap}px`,
        '& > :nth-of-type(1)': { gridArea: 'v' },
        '& > :nth-of-type(2)': { gridArea: 'p0' },
        '& > :nth-of-type(3)': { gridArea: 'p1' },
        '& > :nth-of-type(4)': { gridArea: 'p2' },
      }}
      ariaNames={trio ? 'Vippen · Lettest · I midten · Tungest' : 'Vippen · Tung'}
      renderZone={(zone, { over, glowing, shake, items }) => {
        if (zone.id === VIPPE) {
          // The riders come in tray order (SortBoard's `ridersOf`); match each to its seat.
          // For one render after a new set the seats still name the old objects — skip what is not in this set.
          const ridingIds = game.state.tray.filter((t) => !game.state.placed.some((p) => p.itemId === t.id) && (seats.left === t.id || seats.right === t.id)).map((t) => t.id)
          const riders: Rider[] = ridingIds.flatMap((id, k) => {
            const it = set.find((i) => i.id === id)
            return it ? [{
            id,
            node: items[k],
            side: seats.left === id ? -1 : 1,
            rank: it.sizeRank,
            // The pick's hint lights the heavy OBJECT too — the plinth alone can't say which one.
            glowing: !trio && lit.includes(TUNG) && id === heavy.id,
            inkBottom: (INK[`vaegt/${id}`] ?? { bottom: 0.94 }).bottom,
          } as Rider] : []
          })
          return <SeesawZone g={g} deg={deg} riders={riders} over={over} shake={shake} reduce={reduce} cue={{ on: cue.zones.includes(VIPPE) && !tilting, n: cue.n }} />
        }
        const on = placedOn(zone.id)
        if (zone.id === TUNG) {
          return (
            <TungPlinthZone w={L.plinth.w} h={L.plinth.h} objMax={objMax} content={on ? placedNode(on, vaegtPairLine(heavy, set[0])) : null} contentSize={on ? sizeOf(on) : 0}
              over={over} glowing={glowing} shake={shake} reduce={reduce} inkBottom={on ? INK[`vaegt/${on.id}`]?.bottom : undefined}
              cue={{ on: cue.zones.includes(TUNG) && !on && !tilting, n: cue.n }} />
          )
        }
        const k = slotOf(zone.id) as 0 | 1 | 2
        return (
          <OrderStepZone k={k} w={L.plinth.w} h={L.plinth.h} objMax={objMax} content={on ? placedNode(on, vaegtSlotLine(on, k, set.length)) : null} contentSize={on ? sizeOf(on) : 0}
            over={over} glowing={glowing} shake={shake} reduce={reduce} inkBottom={on ? INK[`vaegt/${on.id}`]?.bottom : undefined} />
        )
      }}
    />
  )
}

export default LetTungGame
