// The garden both experiments stand in (owner, 2026-12-20: "the scene floats in nothing"; research: a
// familiar real setting — PBS Kids' sink-or-float pool, PEEP's playground seesaw — with the richness spent on
// the BACKGROUND and none on the things the child judges: Fisher, Godwin & Seltman 2014; Kaminski & Sloutsky
// 2013). A lawn that runs to the screen's edges, soft distant hills, a few tufts — flat, low-contrast and
// STILL (Imuta & Scarf 2014: a static scene's novelty fades; motion doesn't). Drawn inside the stage, bleeding
// out sideways and down under the Hør igen band (the board clips it), so it needs no knowledge of where the
// stage sits on the screen: it spans the viewport's width centred on the stage (the stage is centred).
import React from 'react'
import { Box } from '@mui/material'

const GRASS = 'linear-gradient(180deg, #B5D39A 0%, #A3C786 40%, #98BE7C 100%)'
const HILLS_FAR = 'rgba(176, 206, 160, 0.55)'
const HILLS_NEAR = 'rgba(160, 196, 140, 0.6)'

/** Tufts along the lawn's edge, as fractions of the stage width (some outside it, toward the screen edges). */
const TUFTS: readonly number[] = [-0.42, -0.2, 0.06, 0.31, 0.58, 0.84, 1.12, 1.36]

export const GardenBackdrop: React.FC<{ w: number; groundY: number }> = ({ w, groundY }) => (
  <Box aria-hidden data-garden sx={{ position: 'absolute', inset: 0, pointerEvents: 'none', zIndex: 0 }}>
    {/* Distant hills: two soft bands, far paler than anything the child judges. */}
    <Box component="svg" viewBox="0 0 1000 100" preserveAspectRatio="none"
      sx={{ position: 'absolute', left: 'calc(50% - 50vw)', width: '100vw', top: `${groundY - Math.max(40, w * 0.12)}px`, height: `${Math.max(40, w * 0.12) + 2}px` }}>
      <path d="M0 100 L0 62 Q 60 30 130 52 T 270 46 T 410 56 T 560 40 T 700 54 T 840 44 T 1000 58 L1000 100 Z" fill={HILLS_FAR} />
      <path d="M0 100 L0 80 Q 90 58 200 74 T 420 72 T 640 78 T 860 70 T 1000 78 L1000 100 Z" fill={HILLS_NEAR} />
    </Box>
    {/* The lawn, to the screen's edges and on under the band. */}
    <Box sx={{ position: 'absolute', left: 'calc(50% - 50vw)', width: '100vw', top: `${groundY}px`, height: '100vh', background: GRASS, boxShadow: 'inset 0 3px 0 rgba(255,255,255,0.28)' }} />
    {TUFTS.map((x) => (
      <Box key={x} component="svg" viewBox="0 0 30 18" sx={{ position: 'absolute', left: `${x * w}px`, top: `${groundY - 9}px`, width: '26px', height: '16px' }}>
        <path d="M5 18 Q6 9 3 3 M11 18 Q12 7 15 1 M18 18 Q19 9 23 5 M25 18 Q25 12 28 9" fill="none" stroke="#7FA960" strokeWidth={2} strokeLinecap="round" />
      </Box>
    ))}
  </Box>
)
