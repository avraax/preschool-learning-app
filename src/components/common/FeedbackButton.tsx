import React from 'react'
import { Box } from '@mui/material'
import { useTheme } from '@mui/material/styles'
import { MessageSquareText } from 'lucide-react'
import { onTileColor } from '../../theme/tokens/helpers'
import { FEEDBACK_ENTRY_LABEL } from '../../config/feedbackForm'
import { feedbackSurfaceBus } from '../../services/feedbackSurfaceBus'
import { warmScreenshot } from '../../services/screenshotService'

// "Send feedback" — a quiet speech bubble in the header of EVERY view (Feedback Door PRD-01).
//
// OUTERMOST in the right cluster, past the name pill: `(ring) [Ida] [bubble]` (owner, 2026-11-28 §2.3),
// on home, the section menus, Min Bog and every game. It opens ONLY the feedback form, UNGATED; the
// parental gate runs on Send (`FeedbackSheet`). So nothing a child taps here can leave the device.
//
// WHAT IT MUST NEVER BE:
//   • A CIRCLE. The reward ring is the only circle in the chrome — shape alone tells a child who can read
//     neither label that these are different kinds of thing (`profileChip.test.ts`). So no disc, no
//     `borderRadius: '50%'`, and no MUI `IconButton`, whose hover/ripple is a disc.
//   • LOUD. No animation, badge, "new" twinkle, sound or label — it is an adult control on a child's
//     screen, and "no prompt, ever" (adult-surface.md) is why visibility is the only lever we pull.
//
// Lucide, because the child chrome already is (`BackButton` = ArrowLeft, `RepeatButton` = Volume2) —
// owner: baked art only if the other icons are. ICON ONLY, with the Danish accessible name every
// icon-only control here carries. Probes select it by `data-feedback-door="header"`, NEVER by label:
// `[aria-label="Send feedback"]` also matches the "Hvem spiller?" row and the Indstillinger rail row.
//
// The ink matches the name pill's: white + glow on a dark world, the readable-on-white ring accent with a
// light halo on a light one (`filter: drop-shadow`, since an SVG stroke takes no text-shadow).

interface FeedbackButtonProps {
  /** Glyph size in px. The hit area is ≥44px regardless. */
  size?: number
}

const FeedbackButton: React.FC<FeedbackButtonProps> = ({ size = 26 }) => {
  const theme = useTheme()
  const accent = theme.scene?.progressionCompanion?.ringColor ?? theme.palette.primary.main
  const dark = theme.scene?.dark
  const ink = dark ? '#FFFFFF' : onTileColor(accent)

  const open = () => feedbackSurfaceBus.open('header')

  return (
    <Box
      data-feedback-door="header"
      role="button"
      tabIndex={0}
      aria-label={FEEDBACK_ENTRY_LABEL}
      // `click`, never a down-event, opens it (the tap-through rule): a sheet raised on pointerdown hands
      // the rest of the gesture to whatever it lands on. pointerdown only WARMS the snapdom chunk.
      onPointerDown={warmScreenshot}
      onClick={open}
      onKeyDown={(e: React.KeyboardEvent) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          open()
        }
      }}
      sx={{
        // A 44px target around a smaller glyph, the padding cancelled by a matching negative margin so
        // the cluster's spacing is set by the glyph, not by the slop (layout-contract.md).
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        boxSizing: 'content-box',
        width: size,
        height: size,
        p: `${Math.max(0, (44 - size) / 2)}px`,
        m: `-${Math.max(0, (44 - size) / 2)}px`,
        flex: '0 0 auto',
        color: ink,
        filter: dark
          ? 'drop-shadow(0 0 6px rgba(120,170,255,0.55)) drop-shadow(0 1px 3px rgba(0,0,0,0.6))'
          : 'drop-shadow(0 0 4px rgba(255,255,255,0.9))',
        cursor: 'pointer',
        userSelect: 'none',
        touchAction: 'manipulation',
        WebkitTapHighlightColor: 'transparent',
        '&:focus-visible': { outline: `2px solid ${ink}`, outlineOffset: 2, borderRadius: '6px' },
      }}
    >
      <MessageSquareText size={size} strokeWidth={2.25} aria-hidden />
    </Box>
  )
}

export default FeedbackButton
