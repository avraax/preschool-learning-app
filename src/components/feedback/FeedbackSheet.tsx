// The standalone "Send feedback" sheet — ONLY the form, never the settings area (Feedback Door PRD-01).
//
// A centred dialog in the adult skin, like Indstillinger's (owner, 2026-11-28 §2.6): small on an iPad,
// `fullScreen` on a phone with the safe-area padding every full-screen surface here needs
// (`auth/gateDialog.ts`). The game stays visible and dimmed behind it.
//
// IT OPENS UNGATED; THE GATE RUNS ON SEND (§2.1). `beforeSend` asks for the PIN — or the guest
// arithmetic gate — with `force: true` EVERY TIME: `requirePin` otherwise short-circuits inside the
// ~5-minute adult unlock window, and a parent who has just been in Indstillinger would leave five
// minutes in which a child's typing goes out with no challenge at all. Nothing is built or uploaded
// before the gate resolves (`FeedbackForm.send`).
//
// The Dialog ROOT carries `data-capture-exclude` (not the paper — MUI's backdrop is the paper's
// SIBLING, and marking only the paper leaves a grey slab over the report's picture): the screenshot is
// captured a beat AFTER this opens, and must show the screen the adult was looking at, not this sheet.

import React from 'react'
import { Button, Dialog, DialogContent } from '@mui/material'
import { useMediaQuery } from '@mui/material'
import FeedbackForm from './FeedbackForm'
import AdultBackHeader from '../adult/AdultBackHeader'
import { AdultThemeProvider, ADULT_FONT } from '../../theme/adultTheme'
import { captureExcludeProps } from '../../services/captureExclude'
import { useAuthContext } from '../../contexts/AuthContext'
import { FEEDBACK_ENTRY_LABEL } from '../../config/feedbackForm'
import { PHONE_ANY } from '../../theme/phoneMedia'

interface FeedbackSheetProps {
  open: boolean
  onClose: () => void
  screenshot: string | null
  note: string
  onNoteChange: (note: string) => void
  onSent: () => void
}

const FeedbackSheet: React.FC<FeedbackSheetProps> = ({
  open,
  onClose,
  screenshot,
  note,
  onNoteChange,
  onSent,
}) => {
  const auth = useAuthContext()
  const phone = useMediaQuery(PHONE_ANY)

  // `auth` is null only outside the provider (never in the app); the DEV bypass resolves true inside
  // `requirePin` itself, so headless recipes reach the send without a pad.
  const beforeSend = async (): Promise<boolean> =>
    auth ? auth.requirePin('sendFeedback', { force: true }) : true

  return (
    <AdultThemeProvider>
      <Dialog
        open={open}
        onClose={onClose}
        maxWidth="sm"
        fullWidth
        fullScreen={phone}
        aria-label={FEEDBACK_ENTRY_LABEL}
        {...captureExcludeProps}
        slotProps={{
          paper: {
            ...({ 'data-feedback-sheet': true } as Record<string, unknown>),
            sx: {
              fontFamily: ADULT_FONT,
              display: 'flex',
              flexDirection: 'column',
              ...(phone
                ? {
                    borderRadius: 0,
                    paddingTop: 'env(safe-area-inset-top, 0px)',
                    paddingBottom: 'env(safe-area-inset-bottom, 0px)',
                    paddingLeft: 'env(safe-area-inset-left, 0px)',
                    paddingRight: 'env(safe-area-inset-right, 0px)',
                  }
                : { maxHeight: 'calc(100vh - 64px)' }),
            },
          },
        }}
      >
        {/* The ONE "Luk", top-right — the same grammar as the settings surface. */}
        <AdultBackHeader
          title={FEEDBACK_ENTRY_LABEL}
          action={
            <Button onClick={onClose} aria-label="Luk">
              Luk
            </Button>
          }
        />
        <DialogContent sx={{ pt: 1 }}>
          <FeedbackForm
            screenshot={screenshot}
            note={note}
            onNoteChange={onNoteChange}
            beforeSend={beforeSend}
            onSent={onSent}
            onDone={onClose}
          />
        </DialogContent>
      </Dialog>
    </AdultThemeProvider>
  )
}

export default FeedbackSheet
