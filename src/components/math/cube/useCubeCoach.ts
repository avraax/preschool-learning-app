import { useCallback, useEffect, useMemo, useRef, useState, type RefObject } from 'react'
import { TURN_BACK_LINE, WRONG_WAY_LINE } from '../../../config/cube/cubePhrases'
import { useReducedMotion } from '../../../hooks/useReducedMotion'
import type { useSimplifiedAudioHook } from '../../../hooks/useSimplifiedAudio'
import { speechHoldMs } from '../../../theme/motion'
import type { CubeStageHandle } from './CubeStage'
import { cueFor, nowLine } from './coachLines'
import { turnQuarters, type CubeState, type Turn } from './cubeModel'
import { fadedIn, hintOf, poseOf, take, type Guide, type PlanTurn } from './lessons'

// The coach: shows a plan (Se), or follows the child through one (Sammen, Selv), on one CubeStage.
//
// It never waits for a clip. A demo runs at a fixed step per turn, each word started WITH its turn; only
// between sentences does it leave room for what is still being said (`speechHoldMs`, which reads the
// clip's measured length — no awaiting).

/** A demo is slow on purpose: too fast is the top complaint about every cube app. */
const DEMO_TURN_MS = 620
const DEMO_GAP_MS = 380
const POSE_MS = 520
const BREATH_MS = 260

type Audio = ReturnType<typeof useSimplifiedAudioHook>

export interface CoachRun {
  guide: Guide
  /** The app turns; the child watches. */
  watch?: boolean
  /** How long the child may think before the arrow comes (0 = it is always there). */
  arrowAfterMs?: number
  /** Said first, one after the other. */
  intro?: readonly (string | undefined)[]
}

export interface CoachEvents {
  /** Pieces came into place by the child's own hand. `next` carries on; call it when the seam is clear. */
  onPlaced: (count: number, firstTry: boolean, next: () => void) => void
  onDone: (watched: boolean) => void
}

export function useCubeCoach(stage: RefObject<CubeStageHandle | null>, audio: Audio, events: CoachEvents) {
  const reduce = useReducedMotion()
  const [guide, setGuide] = useState<Guide | null>(null)
  const [mode, setMode] = useState<'watch' | 'do' | 'rest'>('rest')
  const [arrow, setArrow] = useState(false)
  const live = useRef({ audio, events })
  live.current = { audio, events }
  const g = useRef<Guide | null>(null)
  const run = useRef<CoachRun | null>(null)
  const missed = useRef(false)
  /** The plan turn made last: what changed since then is what needs saying. */
  const prev = useRef<PlanTurn | undefined>(undefined)
  const timers = useRef(new Set<ReturnType<typeof setTimeout>>())
  const arrowTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const cueTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const later = useCallback((fn: () => void, ms: number) => {
    const t = setTimeout(() => { timers.current.delete(t); fn() }, ms)
    timers.current.add(t)
    return t
  }, [])
  const stop = useCallback(() => {
    timers.current.forEach(clearTimeout)
    timers.current.clear()
    arrowTimer.current = null
    cueTimer.current = null
  }, [])
  useEffect(() => stop, [stop])

  const say = useCallback((text: string) => { void live.current.audio.speak(text).catch(() => {}) }, [])
  /** After `ms`, and then once more for the words still to be said. */
  const afterSpeech = useCallback((fn: () => void, ms = BREATH_MS) => {
    later(() => {
      const hold = speechHoldMs(live.current.audio)
      if (hold) later(fn, hold)
      else fn()
    }, ms)
  }, [later])
  const sayAll = useCallback((lines: readonly (string | undefined)[], then: () => void) => {
    const [first, ...rest] = lines.filter((l): l is string => !!l)
    if (!first) { then(); return }
    say(first)
    afterSpeech(() => sayAll(rest, then), 500)
  }, [say, afterSpeech])

  const put = useCallback((next: Guide) => { g.current = next; setGuide(next) }, [])

  // ----- Se -------------------------------------------------------------------------------------------
  const demo = useCallback(() => {
    const now = g.current, before = prev.current
    const p = now?.plan[now.at]
    if (!p) return
    const cue = cueFor(p, before, true)
    const moved = !!before && (before.hold.up !== p.hold.up || before.hold.front !== p.hold.front || before.view !== p.view)
    const go = () => {
      setArrow(false)
      const turned = stage.current?.play(p.turn, DEMO_TURN_MS * (turnQuarters(p.turn) === 2 ? 1.6 : 1), () => {
        const taken = take(g.current!, p.turn)
        put(taken.guide)
        prev.current = p
        if (taken.guide.done) {
          setMode('rest')
          // The last word of the rhyme is still being said.
          afterSpeech(() => live.current.events.onDone(true), DEMO_GAP_MS)
          return
        }
        later(demo, DEMO_GAP_MS)
      })
      if (!turned) { later(go, 80); return }
      if (p.word) say(p.word)
    }
    setArrow(true)
    if (cue) { say(cue); afterSpeech(go, moved ? POSE_MS : BREATH_MS * 2) }
    else later(go, moved ? POSE_MS : 0)
  }, [stage, put, later, say, afterSpeech])

  // ----- Sammen and Selv --------------------------------------------------------------------------------
  const waitForArrow = useCallback(() => {
    if (arrowTimer.current) clearTimeout(arrowTimer.current)
    const ms = run.current?.arrowAfterMs ?? 0
    if (ms === 0) { setArrow(true); return }
    setArrow(false)
    arrowTimer.current = later(() => {
      setArrow(true)
      const line = g.current && nowLine(g.current)
      if (line) say(line)
    }, ms)
  }, [later, say])

  /** The next turn is the child's: say it (or, while the arrow is held back, only how to hold the cube). */
  const cue = useCallback((ms: number) => {
    const now = g.current
    if (!now) return
    const p = now.plan[now.at], before = prev.current
    const shown = (run.current?.arrowAfterMs ?? 0) === 0
    waitForArrow()
    if (!p) return
    const held = !!before && (before.hold.up !== p.hold.up || before.hold.front !== p.hold.front)
    const line = shown || held || p.anyWay ? cueFor(p, before, shown) : null
    if (cueTimer.current) clearTimeout(cueTimer.current)
    if (line) cueTimer.current = later(() => say(line), ms)
  }, [later, say, waitForArrow])

  const start = useCallback((next: CoachRun) => {
    stop()
    run.current = next
    missed.current = false
    prev.current = undefined
    // The rhyme's words have to start WITH their turn, so they are fetched before the first one.
    new Set(next.guide.plan.map((p) => p.word)).forEach((w) => { if (w) live.current.audio.warmSpeech(w) })
    put(next.guide)
    setArrow(false)
    stage.current?.setCube(next.guide.state)
    setMode(next.watch ? 'watch' : 'rest')
    sayAll(next.intro ?? [], () => {
      if (next.watch) demo()
      else { setMode('do'); cue(0) }
    })
  }, [stop, put, stage, sayAll, demo, cue])

  // ----- what the stage tells us --------------------------------------------------------------------------
  const onStart = useCallback((turn: Turn, by: 'child' | 'demo') => {
    if (by !== 'child' || !g.current) return
    if (cueTimer.current) clearTimeout(cueTimer.current)
    if (arrowTimer.current) clearTimeout(arrowTimer.current)
    const p = g.current.plan[g.current.at]
    // The word goes with the hand, not after it.
    if (p?.word && g.current.detour.length === 0 && p.turn === turn) say(p.word)
  }, [say])

  const onTurn = useCallback((turn: Turn, _after: CubeState, by: 'child' | 'demo') => {
    if (by !== 'child' || !g.current || run.current?.watch) return
    const taken = take(g.current, turn)
    put(taken.guide)
    if (taken.made) prev.current = taken.made
    if (taken.event === 'off') {
      missed.current = true
      setArrow(true)
      if (taken.guide.lesson.kind === 'know') { const line = nowLine(taken.guide); if (line) say(line) }
      else say(taken.sameSide ? WRONG_WAY_LINE : TURN_BACK_LINE)
      return
    }
    const carryOn = () => {
      if (g.current?.done) { afterSpeech(() => live.current.events.onDone(false), 200); return }
      setMode('do')
      cue(taken.made?.word ? 420 : 60)
    }
    if (taken.placed > 0 || taken.guide.done) {
      const first = !missed.current
      missed.current = false
      setArrow(false)
      if (taken.guide.done) setMode('rest')
      live.current.events.onPlaced(taken.placed, first, carryOn)
      return
    }
    if (taken.event === 'part') { setArrow(true); return }
    carryOn()
  }, [put, say, cue, afterSpeech])

  const repeat = useCallback(() => {
    live.current.audio.updateUserInteraction()
    const line = g.current && nowLine(g.current)
    if (!line) return
    say(line)
    setArrow(true)
  }, [say])

  const pose = guide ? poseOf(guide) : null
  const taught = guide?.lesson.stage
  const dimmed = useMemo(() => (taught ? (s: CubeState) => fadedIn(s, taught) : null), [taught])
  return {
    guide, mode, start, stop, say, sayAll, afterSpeech, later, repeat, reduce,
    /** Hold the child's hands still (a sticker is being given). */
    pause: () => setMode('rest'),
    stageProps: {
      hold: pose?.hold ?? ({ up: 'U', front: 'F' } as const),
      view: pose?.view,
      hint: guide && arrow ? hintOf(guide) : null,
      dimmed,
      enabled: mode === 'do',
      onStart,
      onTurn,
    },
  }
}
