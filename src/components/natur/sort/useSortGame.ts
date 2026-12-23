// THE ONE GAME LOOP every Natur sort game runs (owner, 2026-12-20: "all games reuse the same logic … a red
// line in all of them"). The engine (sortModel.ts) decides right/wrong; this hook is everything a game used
// to copy around it — and so used to drift: the welcome (and its late-welcome skip), selection, touch
// pulses, the guide's reactions, the miss (spring-back, shake, the place named, the 2nd-miss why line +
// the shared hint glow), the hit (verdict cue, the place named, the come-alive dwell, the speech hold,
// ONE task through the seam, the streak), and the tray swap. A game supplies only what is its own: its
// board, its lines, its sounds and its pictures (`SortGameSpec`); the screen around it is NaturSortScreen.
//
// Rules that live here, not in the games:
//   • What is pressed is always SAID (owner, 2026-12-20): a zone tap with nothing held and a first miss
//     name the place; a hit names what it landed as; the 2nd miss speaks the why line instead.
//   • Never `await` narration in a handler: verdict → come-alive → `void speak` → a tracked fixed dwell →
//     hold once for `speechHoldMs` → the seam.
//   • Skip the late welcome once the child has acted (audio unlocks on the first gesture, so the intro
//     would start AFTER a correct drop and hold its advance — PRD-02 ring probe, 2026-12-20).
import { useEffect, useRef, useState, type MutableRefObject } from 'react'
import type { GuideReaction } from '../../common/ThemeMascot'
import { useCelebration } from '../../common/CelebrationEffect'
import { acceptingZones, dealTray, firstTry, type ResolveResult, type SortItem, type SortRun, type SortState, type SortZone } from './sortModel'
import { useTaskRun } from '../../../hooks/useTaskRun'
import { useNeverFailHint } from '../../../hooks/useNeverFailHint'
import { useReducedMotion } from '../../../hooks/useReducedMotion'
import { useSimplifiedAudioHook } from '../../../hooks/useSimplifiedAudio'
import { sfx, type SfxCue } from '../../../services/sfxClient'
import { mascotBus } from '../../../services/mascotBus'
import { DWELL_CORRECT, speechHoldMs } from '../../../theme/motion'

/** A spoken line: a prebaked sentence, or a number (a Livet slot) through `speakNumber`. */
export type Spoken = string | { number: number }

/** How long a miss shakes its zone, and how long the guide holds a reaction. */
const SHAKE_HOLD_MS = 450
const GUIDE_HOLD_MS = 1100

export interface SortGameSpec<T extends SortItem> {
  gameId: string
  /** The `*_TASKS` constant: XP normaliser + the bag's window, identical at every level. */
  tasks: number
  /** `GAME_WELCOME_MESSAGES` key — the arrival line. */
  welcome: string
  /** A game's own speaking rate for EVERY line it says (Synker eller flyder?: slower); default the app's. */
  rate?: number
  componentId: string
  /** The current board. A NEW run (a level change, Livet's next cycle) deals a fresh tray from it. */
  run: SortRun<T>
  /** How long the placed items take to leave before the next tray. */
  swapMs: number
  /** The game's lazy `natur-*` cues, warmed on mount. */
  cues: readonly SfxCue[]
  /** Each item's picture, warmed for the whole board so a new tray never shows an empty slot. */
  art: (item: T) => string
  /** A tray item tapped: the question ("Hvor bor grisen?") — it names the item, never the place. */
  question: (item: T) => string
  /** The 2nd miss on one item: why it belongs where it does. */
  hint: (item: T) => string
  /** A zone, said: on a tap with nothing held and on a first miss. */
  place: (zoneId: string) => Spoken
  /** A hit: the verdict sound (one cue) and what is said. */
  hit: (item: T, zoneId: string) => { cue: SfxCue; say: Spoken }
  /** A game's own come-alive on a hit, beyond the shared one (a bin's drop, a tree's puff). */
  onHit?: (item: T, zoneId: string) => void
  /** Before the seam on the LAST item of a tray (Livet's life animation); call `go` when done. */
  beforeLastSeam?: (go: () => void) => void
  /** Replace "deal a new tray from the same run" (Livet deals its next cycle → a new `run`). */
  next?: () => void

  // ── Natur PRD-03, the experiments: the SAME loop with the steps that are not verdicts ──────────────
  /** A step taken BEFORE the one resolve (a guess, a test, a seat on the seesaw). True = the game took it. */
  intercept?: (item: T, zone: SortZone) => boolean
  /** A tray item tapped — true when the game took the tap (seat it, guess it) instead of selecting it. */
  itemTap?: (item: T) => boolean
  /** The tray ends before every item is placed (Let eller tung's pair ends at its one pick). */
  done?: (state: SortState<T>) => boolean
  /** Where an unplaced item rides when not in the tray (the water after a test, a seat). */
  placeOf?: (item: T) => string | null
  /**
   * First-try for a hit, when it is not the moved item's own (Let eller tung's PAIR is one task: a miss on
   * either object costs it — a wrong guess names the light one, the pick moves the heavy one).
   */
  firstTry?: (state: SortState<T>, itemId: string) => boolean
  /** The zones the 2nd-miss hint lights when it is not the moved item's own home (the pair's pick plinth). */
  hintZones?: (item: T) => string[]
}

export function useSortGame<T extends SortItem>(spec: SortGameSpec<T>) {
  const { run: board } = spec
  const reduce = useReducedMotion()
  const audio = useSimplifiedAudioHook({ componentId: spec.componentId, autoInitialize: false })
  const run = useTaskRun({ tasksInRound: spec.tasks, gameId: spec.gameId })
  const celebration = useCelebration()
  const { hint: litZones, setHint: setLitZones, reset: resetHint } = useNeverFailHint<string[]>()

  const [state, setState] = useState<SortState<T>>(() => dealTray(board))
  const [gameReady, setGameReady] = useState(false)
  const [leaving, setLeaving] = useState(false)
  const [shakeZone, setShakeZone] = useState<string | null>(null)
  const [justPlaced, setJustPlaced] = useState<string | null>(null)
  const [guideReaction, setGuideReaction] = useState<GuideReaction>(null)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [tapPulse, setTapPulse] = useState<{ id: string; n: number }>({ id: '', n: 0 })

  const isAdvancing = useRef(false)
  const timers = useRef<Array<ReturnType<typeof setTimeout>>>([])
  const mounted = useRef(true)
  const welcomeDone = useRef(false)
  const interacted = useRef(false)
  /** SortBoard's own move — a game routes a tapped item through the SAME resolve (PRD-03). */
  const moveRef: MutableRefObject<((itemId: string, zoneId: string) => void) | null> = useRef(null)
  /** Which item the hint glow belongs to (the one that just missed twice). */
  const litFor = useRef<string | null>(null)

  const later = (fn: () => void, ms: number) => { timers.current.push(setTimeout(() => { if (mounted.current) fn() }, ms)) }
  const clearTimers = () => { timers.current.forEach(clearTimeout); timers.current = [] }

  useEffect(() => {
    mounted.current = true
    return () => { mounted.current = false; clearTimers() }
  }, [])

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { sfx.warm([...spec.cues]) }, [])
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { for (const i of board.dealable) new Image().src = spec.art(i) }, [board])

  // A NEW run (a level change, or Livet's next cycle) deals a fresh tray from it (skips the first render).
  const firstRun = useRef(board)
  useEffect(() => {
    if (firstRun.current === board) return
    firstRun.current = board
    clearTimers()
    isAdvancing.current = false
    resetHint()
    litFor.current = null
    setSelectedId(null)
    setJustPlaced(null)
    setShakeZone(null)
    setGuideReaction(null)
    setLeaving(false)
    setState(dealTray(board))
  }, [board, resetHint])

  // The board is answerable at once; the welcome is not awaited by anything the child does.
  useEffect(() => {
    setGameReady(true)
    if (!audio.isAudioReady || welcomeDone.current) return
    welcomeDone.current = true
    if (interacted.current) return
    void (async () => {
      try { await audio.playGameWelcome(spec.welcome, 'primary', spec.rate) } catch { /* ignore */ }
    })()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [audio.isAudioReady])

  /** Mark that the child acted, and refresh the iOS interaction stamp. */
  const touch = () => { interacted.current = true; audio.updateUserInteraction() }
  const say = (line: Spoken) => {
    if (typeof line === 'string') void (spec.rate ? audio.speak(line, 'primary', true, spec.rate) : audio.speak(line)).catch(() => {})
    else void audio.speakNumber(line.number).catch(() => {})
  }
  const pulse = (id: string) => setTapPulse((p) => ({ id, n: p.n + 1 }))
  const pulseOf = (id: string) => (tapPulse.id === id ? tapPulse.n : 0)
  const reactGuide = (r: GuideReaction) => { setGuideReaction(r); later(() => setGuideReaction(null), GUIDE_HOLD_MS) }

  const nextTray = () => {
    setLeaving(true)
    later(() => {
      if (spec.next) { spec.next(); return } // a new run → the effect above deals and resets
      setLeaving(false)
      setJustPlaced(null)
      resetHint()
      setState(dealTray(board))
      setSelectedId(null)
      isAdvancing.current = false
    }, reduce ? 200 : spec.swapMs)
  }

  const onResolved = (result: ResolveResult<T>, item: T, zone: SortZone) => {
    if (isAdvancing.current) return
    touch()
    if (result.verdict === 'wrong') {
      // The spring-back cue is the verdict; the place pressed is named; the 2nd miss says WHY and lights home.
      sfx.play('spring-back')
      setState(result.state)
      setShakeZone(zone.id)
      later(() => setShakeZone(null), SHAKE_HOLD_MS)
      reactGuide('think')
      if (result.hintNow) {
        setLitZones(spec.hintZones?.(item) ?? acceptingZones(board, result.state, item.id).map((z) => z.id))
        litFor.current = item.id
        mascotBus.emit('hint')
        say(spec.hint(item))
      } else {
        say(spec.place(zone.id))
      }
      return
    }
    // Hit: the verdict, then the come-alive, then the line — synchronously; nothing awaited.
    isAdvancing.current = true
    const trayDone = spec.done ? spec.done(result.state) : result.state.trayDone
    const wasFirstTry = spec.firstTry ? spec.firstTry(result.state, item.id) : firstTry(result.state, item.id)
    setState(result.state)
    setLitZones(null)
    setSelectedId(null)
    setJustPlaced(item.id)
    spec.onHit?.(item, zone.id)
    audio.cancelCurrentAudio()
    const h = spec.hit(item, zone.id)
    sfx.play(h.cue)
    say(h.say)
    reactGuide('cheer')
    const advance = (held: boolean) => {
      const hold = held ? 0 : speechHoldMs(audio)
      if (hold) { later(() => advance(true), hold); return }
      celebration.stopCelebration()
      // THE SEAM: one item = one task; a crossing plays the ceremony before the board moves on.
      const r = run.completeTask(wasFirstTry)
      // (Not on a tray's last item when a game plays its own finale there — Livet's life animation.)
      if (r.streak > 0 && r.streak % 3 === 0 && !r.crossedLevel && !(trayDone && spec.beforeLastSeam)) {
        celebration.celebrateTier('streak')
        mascotBus.emit('streak')
      }
      const go = () => run.thenContinue(() => {
        if (!mounted.current) return
        resetHint()
        if (trayDone) nextTray()
        else isAdvancing.current = false
      })
      if (trayDone && spec.beforeLastSeam) spec.beforeLastSeam(go)
      else go()
    }
    later(() => advance(false), DWELL_CORRECT())
  }

  // The SortBoard wiring every game shares.
  const boardProps = {
    run: board,
    state,
    selectedId,
    onResolved,
    onPickUp: (item: T) => {
      interacted.current = true
      audio.cancelCurrentAudio()
      sfx.play('pick-up')
      // A different item picked up: the previous one's hint glow no longer applies.
      if (litFor.current && litFor.current !== item.id) { setLitZones(null); litFor.current = null }
    },
    onItemTap: (item: T) => {
      touch()
      pulse(`item:${item.id}`)
      if (spec.itemTap?.(item)) return
      setSelectedId(item.id)
      say(spec.question(item))
    },
    onZonePress: (z: SortZone) => pulse(`zone:${z.id}`),
    onZoneTap: (z: SortZone) => { touch(); say(spec.place(z.id)) },
    placeOf: spec.placeOf,
    // An experiment step is a press like any other: it marks the child as acting, and nothing moves while
    // a hit is advancing.
    intercept: spec.intercept
      ? (item: T, zone: SortZone) => {
          if (isAdvancing.current) return true
          const took = spec.intercept!(item, zone)
          if (took) touch()
          return took
        }
      : undefined,
    moveRef,
  }

  return {
    reduce,
    audio,
    state,
    gameReady,
    leaving,
    shakeZone,
    justPlaced,
    guideReaction,
    litZones,
    selectedId,
    pulseOf,
    later,
    /** A placed item / pre-placed stage tapped: say its line (it never also places). */
    sayPlaced: (line: Spoken) => { touch(); say(line) },
    /** PRD-03: a press the game resolves itself counts as a miss here (a wrong guess = attempt 1). */
    markMiss: (itemId: string) => setState((st) => ({ ...st, misses: { ...st.misses, [itemId]: (st.misses[itemId] ?? 0) + 1 } })),
    /** PRD-03: select / clear the item a zone tap acts on. */
    select: (id: string | null) => setSelectedId(id),
    /**
     * PRD-03: a press the game takes on its OWN surface (Let eller tung's two sides): the child acted (so no
     * late welcome lands over the experiment), and the line still speaking stops — its sounds come next.
     */
    act: () => { touch(); audio.cancelCurrentAudio() },
    /** PRD-03: send an item through the board's one resolve (a tap that means "this one goes there"). */
    moveTo: (itemId: string, zoneId: string) => moveRef.current?.(itemId, zoneId),
    say,
    sfxPlay: (cue: SfxCue) => sfx.play(cue),
    /** Hør igen: the game's intro, the same line the arrival speaks. */
    sayIntro: (intro: string) => { touch(); say(intro) },
    celebration,
    boardProps,
  }
}
