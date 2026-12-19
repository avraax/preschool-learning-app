import { useCallback, useEffect, useRef, useState } from 'react'
import { HINT_FADE_MS } from '../config/hintTiming'

// Never-fail hint (PRD-05 / PRD-10 §P1). Every task game gives the child a scaffold once they've
// struggled: after `threshold` wrong attempts on the CURRENT question the correct thing pulses
// (reduced-motion → static glow), so they're never stuck. The two wrongs already broke first-try,
// so the hint costs a star with no extra bookkeeping.
//
// This hook owns ONLY the shared mechanism — the wrong counter + threshold trip + the "what to
// pulse" state. It deliberately does NOT decide:
//   • WHEN the counter resets — each game defines its own question boundary (per slot / per board /
//     per target / per question) and calls `reset()` there. This is intentional per-game behaviour,
//     not drift — do not "unify" the reset points.
//   • WHETHER to nudge the mascot — some games emit `mascotBus.emit('hint')` on activation, one
//     (Stav Ordet) does not. `registerWrong` returns whether it JUST activated so the caller decides.
//
// `T` is whatever identifies the thing to pulse: a tile id / colour name / boolean. `hint` holds it
// (or null when inactive); the component compares each rendered element against it.
//
// THE HINT FADES BY ITSELF after HINT_FADE_MS (owner, 2026-12-19 — app-wide, so it lives here and in no
// game): every way a hint becomes visible goes through `setHint`, and every non-null value restarts one
// timer. A further wrong attempt past the threshold lights it again.
// DEV-only trace of every hint going on/off (`window.__hintLog`), so a probe can prove the fade in any
// game without knowing how that game draws its hint. Statically absent from a production build.
const logHint = (on: boolean): void => {
  if (!import.meta.env?.DEV || typeof window === 'undefined') return
  const w = window as unknown as { __hintLog?: Array<{ on: boolean; at: number }> }
  ;(w.__hintLog ??= []).push({ on, at: Math.round(performance.now()) })
}

export function useNeverFailHint<T = boolean>(threshold = 2) {
  const wrongRef = useRef(0)
  const [hint, setHintState] = useState<T | null>(null)
  const fadeTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const setHint = useCallback((value: T | null) => {
    if (fadeTimer.current) clearTimeout(fadeTimer.current)
    fadeTimer.current = null
    setHintState(value)
    logHint(value != null)
    if (value != null) fadeTimer.current = setTimeout(() => { setHintState(null); logHint(false) }, HINT_FADE_MS)
  }, [])
  useEffect(() => () => { if (fadeTimer.current) clearTimeout(fadeTimer.current) }, [])

  // Count one wrong attempt. Once the counter reaches `threshold`, `resolve()` computes WHAT to
  // pulse (lazily — some games have to search their current state, and may find nothing → return
  // null to leave the hint inactive). Defaults to a plain boolean hint. Returns true iff the hint
  // is (re-)activated by THIS call, so the caller can fire its mascot nudge to match.
  const registerWrong = useCallback((resolve: () => T | null = (() => true as unknown as T)): boolean => {
    wrongRef.current += 1
    if (wrongRef.current < threshold) return false
    const target = resolve()
    if (target == null) return false
    setHint(target)
    return true
  }, [threshold, setHint])

  // Fresh question boundary: clear the counter and hide the hint. Called at each game's own reset
  // point(s). Stable identity so callers can safely list it in effect/callback deps.
  const reset = useCallback(() => {
    wrongRef.current = 0
    setHint(null)
  }, [setHint])

  return { hint, setHint, registerWrong, reset }
}
