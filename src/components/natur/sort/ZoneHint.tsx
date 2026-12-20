// The 2nd-miss hint, drawn the same way in every Natur game (tokens: zoneFeedback.ts).
import React from 'react'
import { Box } from '@mui/material'
import { CUE_GLOW, CUE_PULSE_MS, CUE_RING, HINT_GOLD, HINT_RING, OVER_WHITE, pulseSx } from './zoneFeedback'

/** On a FRAMED zone (a card, a round slot): the gold ring + wash over its edge, pulsing on its own layer. */
export const ZoneHint: React.FC<{ glowing: boolean; reduce: boolean; radius: string }> = ({ glowing, reduce, radius }) =>
  glowing ? (
    <Box
      aria-hidden
      data-hint-ring
      sx={[{ position: 'absolute', inset: 0, borderRadius: radius, pointerEvents: 'none', boxShadow: HINT_RING, zIndex: 2 }, pulseSx(true, reduce)]}
    />
  ) : null

/**
 * On a zone that is a PICTURE with its own outline (a bin): a gold halo in the picture's own silhouette,
 * drawn BEHIND it — the picture is the mask, so the glow follows the bin, not a box around it. A static
 * blur; only opacity pulses.
 */
export const ZoneHintSilhouette: React.FC<{ glowing: boolean; over?: boolean; reduce: boolean; src: string }> = ({ glowing, over = false, reduce, src }) =>
  glowing || over ? (
    <Box
      aria-hidden
      data-hint-silhouette={glowing ? 'hint' : 'over'}
      sx={[
        {
          position: 'absolute',
          inset: 0,
          pointerEvents: 'none',
          // The hint is gold and pulses; a drag over the zone is the same halo in white, still (OVER_RING's colour).
          background: glowing ? HINT_GOLD : OVER_WHITE,
          WebkitMaskImage: `url(${src})`,
          maskImage: `url(${src})`,
          WebkitMaskSize: 'contain',
          maskSize: 'contain',
          WebkitMaskRepeat: 'no-repeat',
          maskRepeat: 'no-repeat',
          WebkitMaskPosition: 'center',
          maskPosition: 'center',
          transform: 'scale(1.1)',
          filter: 'blur(5px)',
        },
        pulseSx(glowing, reduce),
      ]}
    />
  ) : null

/**
 * THE STEP CUE (Natur PRD-03, UI/UX research 2026-12-20): every spoken step prompt ("Prøv den i vandet")
 * comes with a visual on the place(s) it means — never audio alone (Google Designing for Families; NN/g).
 * Neutral white-blue, NOT the gold hint: it marks where the next MOVE goes, never which answer is right
 * (on a choice it rings every option). ONE-SHOT — three soft pulses, then still: a looping cue at rest
 * cost ~40 ms/s of style recalc at 6× (perf.mjs). `n` replays it (a new step).
 */
export const StepCue: React.FC<{ on: boolean; n: number; reduce: boolean; radius: string }> = ({ on, n, reduce, radius }) =>
  on ? (
    <Box
      key={n}
      aria-hidden
      data-step-cue
      sx={{
        position: 'absolute',
        inset: '-6px',
        borderRadius: radius,
        pointerEvents: 'none',
        zIndex: 3,
        boxShadow: `0 0 0 4px ${CUE_RING}, 0 0 22px ${CUE_GLOW}`,
        '@keyframes naturStepCue': { '0%, 100%': { opacity: 0 }, '50%': { opacity: 1 } },
        opacity: 0,
        animation: reduce ? 'none' : `naturStepCue ${CUE_PULSE_MS}ms ease-in-out 3`,
        ...(reduce ? { opacity: 0.85 } : {}),
      }}
    />
  ) : null
