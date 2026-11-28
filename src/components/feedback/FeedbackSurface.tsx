// The standalone feedback sheet's mount point: the capture, the narration stop, the draft and the lazy
// sheet — with NO trigger of its own (Feedback Door PRD-01). Mounted ONCE in `App.tsx` beside
// `AdultSurface`, which it deliberately mirrors; renders nothing until asked.
//
// The triggers (the header icon, the "Hvem spiller?" row) reach it through `feedbackSurfaceBus`.
//
// THE `authUiOpen` CHECK LIVES HERE, on the surface side of the bus, as in `AdultSurface`: while a PIN
// pad, the guest gate, the lock screen or the PIN setup is up, an open is INERT — a PIN screen must never
// be capturable into a report (accounts PRD §8.1 layer a), and keeping the check here means a future third
// trigger cannot forget it.
//
// THE SCREENSHOT is started a frame-budget after the sheet is up and never awaited in front of it: a cold
// snapdom import + a whole-document style walk took 1–2 s when it used to sit in front of the Indstillinger
// gate. The sheet carries `data-capture-exclude`, so the picture is the page the adult was on.
//
// THE DRAFT (§2.9) is a MODULE variable: it outlives a closed sheet, so a child tapping the backdrop cannot
// wipe a parent's half-written message, and it is gone on an app restart. NEVER storage — a parent's
// unsent complaint must not persist on a shared iPad. Cleared on a successful send only.
//
// NARRATION STOPS on open (§2.11): the current spoken line is cancelled through the controller. SFX and
// the music bed are separate channels and untouched — never suspend the music context here (an iOS
// `resume()` that never settled once muted the whole app).

import React, { useEffect, useRef, useState } from 'react'
import { captureScreenshot } from '../../services/screenshotService'
import { feedbackSurfaceBus, type FeedbackOrigin } from '../../services/feedbackSurfaceBus'
import { useAuthContext } from '../../contexts/AuthContext'
import { reportFeedbackStep } from '../../services/usagePing'
import { simplifiedAudioController } from '../../utils/SimplifiedAudioController'

const FeedbackSheet = React.lazy(() => import('./FeedbackSheet'))

/** MUI's dialog enter transition is 225ms; give it that plus a frame before stealing the thread. */
const CAPTURE_AFTER_OPEN_MS = 320

/** The unsent message, across opens — see the header. Module scope on purpose. */
let draft = ''

const FeedbackSurface: React.FC = () => {
  const auth = useAuthContext()
  const [open, setOpen] = useState(false)
  // Mount the lazy sheet on first open and keep it mounted, so its close transition still animates.
  const [mounted, setMounted] = useState(false)
  const [screenshot, setScreenshot] = useState<string | null>(null)
  const [note, setNote] = useState(draft)
  // Each open gets a fresh capture; a late one from an earlier open must not land on a later sheet.
  const openSeq = useRef(0)
  const isOpen = useRef(false)

  const openSheet = (origin: FeedbackOrigin) => {
    if (isOpen.current) return
    isOpen.current = true
    const seq = ++openSeq.current
    simplifiedAudioController.cancelCurrentAudio()
    setScreenshot(null)
    setNote(draft)
    setMounted(true)
    setOpen(true)
    reportFeedbackStep(origin === 'header' ? 'openHeader' : 'openSheet')
    // Started, never awaited. `captureScreenshot` resolves null on failure or timeout and never throws.
    setTimeout(() => {
      void captureScreenshot().then((shot) => {
        if (openSeq.current === seq && isOpen.current) setScreenshot(shot)
      })
    }, CAPTURE_AFTER_OPEN_MS)
  }

  const close = () => {
    isOpen.current = false
    setOpen(false)
    setScreenshot(null)
  }

  const changeNote = (next: string) => {
    draft = next
    setNote(next)
  }

  const sent = () => {
    draft = ''
    setNote('')
  }

  // `auth` is a dependency so the closure never holds a stale `authUiOpen` and lets a tap through over a
  // live PIN pad — the same reasoning as AdultSurface.
  useEffect(
    () =>
      feedbackSurfaceBus.register((origin) => {
        if (auth?.authUiOpen) return
        openSheet(origin)
      }),
    [auth],
  )

  // DEV/probe handle, so the sheet is drivable headlessly without hunting for the icon.
  useEffect(() => {
    if (!import.meta.env.DEV) return
    ;(window as unknown as { __feedback?: unknown }).__feedback = {
      open: (origin: FeedbackOrigin = 'header') => feedbackSurfaceBus.open(origin),
    }
  }, [])

  return (
    <React.Suspense fallback={null}>
      {mounted && (
        <FeedbackSheet
          open={open}
          onClose={close}
          screenshot={screenshot}
          note={note}
          onNoteChange={changeNote}
          onSent={sent}
        />
      )}
    </React.Suspense>
  )
}

export default FeedbackSurface
