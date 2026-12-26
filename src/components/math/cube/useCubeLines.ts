import { useCallback, useEffect, useRef } from 'react'
import type { useSimplifiedAudioHook } from '../../../hooks/useSimplifiedAudio'
import { speechHoldMs } from '../../../theme/motion'

// Lines one after the other, without awaiting a clip: a timer leaves room for what is still being said
// (`speechHoldMs` reads the clip's measured length). Every timer dies with the screen.

export type CubeAudio = ReturnType<typeof useSimplifiedAudioHook>
export const BREATH_MS = 260

export function useCubeLines(audio: CubeAudio) {
  const live = useRef(audio)
  live.current = audio
  const timers = useRef(new Set<ReturnType<typeof setTimeout>>())

  const later = useCallback((fn: () => void, ms: number) => {
    const t = setTimeout(() => { timers.current.delete(t); fn() }, ms)
    timers.current.add(t)
    return t
  }, [])
  const stop = useCallback(() => {
    timers.current.forEach(clearTimeout)
    timers.current.clear()
  }, [])
  useEffect(() => stop, [stop])

  const say = useCallback((text: string) => { void live.current.speak(text).catch(() => {}) }, [])
  /** After `ms`, and then once more for the words still to be said. */
  const afterSpeech = useCallback((fn: () => void, ms = BREATH_MS) => {
    later(() => {
      const hold = speechHoldMs(live.current)
      if (hold) later(fn, hold)
      else fn()
    }, ms)
  }, [later])
  const sayAll = useCallback((lines: readonly (string | null | undefined)[], then: () => void = () => {}) => {
    const [first, ...rest] = lines.filter((l): l is string => !!l)
    if (!first) { then(); return }
    say(first)
    afterSpeech(() => sayAll(rest, then), 500)
  }, [say, afterSpeech])

  return { later, stop, say, afterSpeech, sayAll }
}
