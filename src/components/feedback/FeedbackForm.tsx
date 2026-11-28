// "Send feedback" — THE form, shared by every entrance (Feedback Door PRD-01).
//
// compose → sending → sent (a big short code) | error (retry, or save the identical message as a local
// .json file — the offline fallback).
//
// ONE FORM, THREE ENTRANCES. It renders in Indstillinger's DETAIL COLUMN (`adult/panes/FeedbackPane`,
// already behind the parental gate, so no `beforeSend`) and in the standalone `FeedbackSheet` that the
// header icon and the "Hvem spiller?" row open UNGATED — there the gate runs on Send, through
// `beforeSend`, and nothing leaves the device until it passes (PRD §2.1). A refused or cancelled gate
// leaves the adult in `compose` with every character intact.
//
// The DRAFT is owned by the caller (`note` / `onNoteChange`): the sheet keeps it in a module variable
// across opens until it is sent (§2.9), the settings pane keeps it in its own state.
//
// It was a nested task dialog until 2026-09-16, and that was a defect in the SETTINGS context (owner:
// *"the other menu items just shows its content in the right column"*); the standalone sheet is a dialog
// because there is no column to render into, not because the form became a task again.
//
// The payload is unchanged and still a `BugReportPayload` with `type: 'manual'`: crashes and failed
// sign-ins ride the same service, and `type` is what names the Blob folder (`feedback-<ID>` vs
// `crash-<ID>` / `auth-<ID>`). `/feedback` lists the manual ones.

import React, { useRef, useState } from 'react'
import {
  Box,
  Button,
  Checkbox,
  CircularProgress,
  FormControlLabel,
  Stack,
  TextField,
  Typography,
  useMediaQuery,
} from '@mui/material'
import { PHONE_LANDSCAPE } from '../../theme/phoneMedia'
import {
  buildReportPayload,
  downloadReportAsFile,
  submitBugReport,
  type BugReportPayload,
  type SubmitResult,
} from '../../services/bugReporter'
import { CircleCheck, TriangleAlert } from 'lucide-react'
import {
  canSubmitFeedback,
  FEEDBACK_ATTACHMENT_NOTE,
  FEEDBACK_INTRO,
  FEEDBACK_MAX_CHARS,
  FEEDBACK_SCREENSHOT_LABEL,
} from '../../config/feedbackForm'
import { CONTROLLER } from '../../config/legalContent'
import { reportFeedbackStep } from '../../services/usagePing'

type Phase = 'compose' | 'sending' | 'sent' | 'error'

export interface FeedbackFormProps {
  /** JPEG data URL captured before the form was shown, or null if capture failed/timed out/is pending. */
  screenshot: string | null
  /** The message being composed — owned by the caller so it can outlive this component. */
  note: string
  onNoteChange: (note: string) => void
  /**
   * The parental gate, run when Send is pressed and BEFORE anything is built or uploaded. Resolve false
   * to stay in `compose` with the text intact. Absent = the caller is already behind a gate.
   */
  beforeSend?: () => Promise<boolean>
  /** A message reached the server. The caller clears its draft here, never on a failed send. */
  onSent?: () => void
  /** Leave the form (the success screen's "Færdig"). */
  onDone: () => void
}

const FeedbackForm: React.FC<FeedbackFormProps> = ({
  screenshot,
  note,
  onNoteChange,
  beforeSend,
  onSent,
  onDone,
}) => {
  const phoneLandscape = useMediaQuery(PHONE_LANDSCAPE)
  const [phase, setPhase] = useState<Phase>('compose')
  const [includeShot, setIncludeShot] = useState(true)
  const [result, setResult] = useState<SubmitResult | null>(null)
  const [copied, setCopied] = useState(false)
  // The gate is async; a second tap on Send while it is up would raise a second gate.
  const [gating, setGating] = useState(false)
  // The exact payload that was (attempted) sent — retry/download must reuse it unchanged.
  // Always assigned in send() before any read, so it needs no reset.
  const payloadRef = useRef<BugReportPayload | null>(null)

  const upload = async (reusePayload: boolean) => {
    setPhase('sending')
    const payload =
      reusePayload && payloadRef.current
        ? payloadRef.current
        : buildReportPayload({ type: 'manual', category: 'andet', note: note.trim() })
    payloadRef.current = payload
    try {
      setResult(await submitBugReport(payload, includeShot ? screenshot : null))
      setPhase('sent')
      reportFeedbackStep('sent')
      onSent?.()
    } catch {
      setPhase('error')
    }
  }

  // Send from `compose`. THE GATE COMES FIRST and nothing is built before it resolves: a refused gate
  // must leave no payload behind for "Prøv igen" to pick up.
  const send = async () => {
    if (gating) return
    if (beforeSend) {
      setGating(true)
      let ok: boolean
      try {
        ok = await beforeSend()
      } catch {
        ok = false
      } finally {
        setGating(false)
      }
      reportFeedbackStep(ok ? 'gateOk' : 'gateFail')
      if (!ok) return
    }
    await upload(false)
  }

  const copyCode = () => {
    if (!result) return
    navigator.clipboard
      ?.writeText(result.id)
      .then(() => setCopied(true))
      .catch(() => {})
  }

  if (phase === 'sending') {
    return (
      <Box sx={{ textAlign: 'center', py: 6 }}>
        <CircularProgress sx={{ mb: 2 }} />
        <Typography>Sender…</Typography>
      </Box>
    )
  }

  if (phase === 'sent' && result) {
    return (
      <Box sx={{ textAlign: 'center', py: 3 }}>
        <Typography
          sx={{
            fontWeight: 700,
            mb: 1,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 0.75,
          }}
        >
          <Box component="span" sx={{ display: 'flex', color: 'success.main' }}>
            <CircleCheck size={20} aria-hidden />
          </Box>
          Tak! Din besked er sendt
        </Typography>
        <Typography sx={{ fontSize: '2.6rem', fontWeight: 800, letterSpacing: '0.4rem', my: 1.5 }}>
          {result.id}
        </Typography>
        <Button onClick={copyCode} variant="outlined" size="small" sx={{ mb: 1.5 }}>
          {copied ? 'Kopieret!' : 'Kopiér kode'}
        </Button>
        {/* The channel is ONE-WAY by design (owner, 2026-09-15): no e-mail field, so nothing new is
            collected and the policy can still say a message carries no name and no e-mail. The code is
            therefore the ONLY handle a parent has on their own message — hence the address here.
            And NO "Bedøm appen" here (Feedback Door PRD-01 §2.8): half of these are complaints, and the
            moment after one is the worst moment to point at a public review. */}
        <Typography sx={{ fontSize: '0.85rem', color: 'text.secondary', mb: 2 }}>
          Vil du have svar, så skriv til {CONTROLLER.email} og nævn koden.
        </Typography>
        {/* NOT "Luk" — that word belongs to the surface header alone (Settings PRD-01 §6.1). */}
        <Button onClick={onDone} variant="contained" aria-label="Færdig">
          Færdig
        </Button>
      </Box>
    )
  }

  if (phase === 'error') {
    return (
      <Box sx={{ textAlign: 'center', py: 3 }}>
        <Typography
          sx={{
            fontWeight: 700,
            mb: 1,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 0.75,
          }}
        >
          <Box component="span" sx={{ display: 'flex', color: 'warning.main' }}>
            <TriangleAlert size={20} aria-hidden />
          </Box>
          Beskeden kunne ikke sendes
        </Typography>
        <Typography sx={{ fontSize: '0.9rem', color: 'text.secondary', mb: 2 }}>
          Tjek internetforbindelsen og prøv igen — eller gem beskeden som en fil, og send den senere.
        </Typography>
        <Stack direction="row" spacing={1} sx={{ justifyContent: 'center', flexWrap: 'wrap' }}>
          {/* A retry re-sends the payload the gate already approved — no second gate. */}
          <Button onClick={() => void upload(true)} variant="contained">
            Prøv igen
          </Button>
          <Button
            onClick={() => {
              if (payloadRef.current) {
                downloadReportAsFile(payloadRef.current, includeShot ? screenshot : null)
              }
            }}
            variant="outlined"
          >
            Gem som fil
          </Button>
          {/* Back to the form with the text intact — `note` is untouched by a failed send. */}
          <Button onClick={() => setPhase('compose')}>Tilbage</Button>
        </Stack>
      </Box>
    )
  }

  return (
    <Box>
      <Typography sx={{ fontSize: '0.9rem', color: 'text.secondary', mb: 1.5 }}>
        {FEEDBACK_INTRO}
      </Typography>
      <TextField
        fullWidth
        multiline
        // A landscape phone is ~390px tall in total: four rows pushed Send below the fold (measured at
        // 844×390), and the keyboard takes half of what is left.
        minRows={phoneLandscape ? 2 : 4}
        label="Hvad vil du sige?"
        placeholder="Fx: 'Min søn elsker krokodillespillet' – eller 'Der kom ingen lyd, da jeg trykkede på bogstavet.'"
        value={note}
        onChange={(e) => onNoteChange(e.target.value.slice(0, FEEDBACK_MAX_CHARS))}
      />
      <Typography sx={{ fontSize: '0.78rem', color: 'text.secondary', mt: 1 }}>
        {FEEDBACK_ATTACHMENT_NOTE}
      </Typography>
      {screenshot && (
        <Box sx={{ mt: 1.5, display: 'flex', alignItems: 'center', gap: 1.5 }}>
          <Box
            component="img"
            src={screenshot}
            alt="Skærmbillede"
            sx={{ height: phoneLandscape ? 56 : 96, borderRadius: 1, border: '1px solid rgba(0,0,0,0.2)' }}
          />
          <FormControlLabel
            control={<Checkbox checked={includeShot} onChange={(_, v) => setIncludeShot(v)} />}
            label={FEEDBACK_SCREENSHOT_LABEL}
          />
        </Box>
      )}
      {/* The action sits at the END of the form's own flow. An empty message is unreadable as praise
          and undebuggable as a bug — the rule is pure and lives in feedbackForm.ts. */}
      <Box sx={{ mt: 2.5, display: 'flex', justifyContent: 'flex-end' }}>
        <Button
          aria-label="Send"
          data-feedback-send
          onClick={() => void send()}
          variant="contained"
          disabled={!canSubmitFeedback(note) || gating}
        >
          Send
        </Button>
      </Box>
    </Box>
  )
}

export default FeedbackForm
