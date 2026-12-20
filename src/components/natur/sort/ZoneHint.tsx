// The 2nd-miss hint, drawn the same way in every Natur game (tokens: zoneFeedback.ts).
import React from 'react'
import { Box } from '@mui/material'
import { HINT_GOLD, HINT_RING, OVER_WHITE, pulseSx } from './zoneFeedback'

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
