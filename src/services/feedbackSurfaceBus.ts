// The one way to open the standalone "Send feedback" sheet (Feedback Door PRD-01).
//
// Same shape as `adultSurfaceBus`, for the same reasons: `FeedbackSurface` is mounted ONCE globally in
// `App.tsx` and owns the capture, the narration stop and the lazy sheet; the triggers — the header icon
// on every page and the row in "Hvem spiller?" — live in other trees. A single registered opener, not a
// listener list (two would mean two sheets and two screenshots per tap), and an unregister that only
// clears the slot if it is still its own, so StrictMode's double-invoked effects cannot leave the icon
// dead in development.

/** Which entrance opened the sheet — for the anonymous `feedback:open_*` counters only. */
export type FeedbackOrigin = 'header' | 'sheet'

type Opener = (origin: FeedbackOrigin) => void

let opener: Opener | null = null

export const feedbackSurfaceBus = {
  /** Called by `FeedbackSurface` on mount. Returns the matching unregister. */
  register(fn: Opener): () => void {
    opener = fn
    return () => {
      if (opener === fn) opener = null
    }
  },
  /** Open the sheet. A no-op before `FeedbackSurface` has mounted. */
  open(origin: FeedbackOrigin): void {
    opener?.(origin)
  },
  /** DEV/probe only: has a surface registered itself? */
  isReady(): boolean {
    return opener !== null
  },
}
