import { useCallback, useEffect, useRef, useState, type RefObject } from 'react'
import type { Turn } from './cubeModel'
import type { CubeStageHandle } from './CubeStage'

// Plays a list of turns on the stage, one after another, at a FIXED step — never paced by a clip
// (`audio-system.md`: nothing awaits narration). One list at a time; `stop` and unmount end it.

export interface PlayOptions {
  /** How long one turn swings. */
  ms: number
  /** The pause before the next begins. */
  gap: number
  /** Before the first turn (a line is being said). */
  lead?: number
  /** As turn `i` is about to start. */
  before?: (i: number) => void
  done?: () => void
}

export function useCubePlayer(stage: RefObject<CubeStageHandle | null>) {
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const run = useRef(0)
  const [playing, setPlaying] = useState(false)

  const stop = useCallback(() => {
    run.current++
    if (timer.current) clearTimeout(timer.current)
    timer.current = null
    setPlaying(false)
  }, [])
  useEffect(() => () => {
    run.current++
    if (timer.current) clearTimeout(timer.current)
  }, [])

  const play = useCallback((turns: readonly Turn[], opts: PlayOptions) => {
    stop()
    const mine = ++run.current
    setPlaying(true)
    const next = (i: number) => {
      if (run.current !== mine) return
      if (i >= turns.length) {
        setPlaying(false)
        opts.done?.()
        return
      }
      const began = stage.current?.play(turns[i], opts.ms, () => {
        if (run.current === mine) timer.current = setTimeout(() => next(i + 1), opts.gap)
      })
      // The child's own last turn is still landing: try again in a moment rather than lose the list.
      if (began) opts.before?.(i)
      else timer.current = setTimeout(() => next(i), 60)
    }
    timer.current = setTimeout(() => next(0), opts.lead ?? 0)
  }, [stage, stop])

  return { play, stop, playing }
}
