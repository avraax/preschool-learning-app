// One habitat's slice of the Hvor bor dyret? panorama (Natur PRD-01 §3.1, D7).
//
// The six panels are separate 2:3 renders whose outer edges came back as flat colour bands, with
// slightly different horizons. Two things make adjacent panels read as ONE landscape instead of six
// pictures with stripes between them:
//   • the panel COVER-fills a zone that is much narrower than 2:3 at every level, so only its middle is
//     ever shown and the flat edge bands fall outside the crop;
//   • the image bleeds `BLEED` past the zone on both sides under a horizontal mask, so neighbours
//     CROSS-FADE into each other over that strip.
// The bleed is a SIBLING layer of the drop zone's content, never a transform on a drag ancestor
// (drag-and-drop.md: even an identity transform drifts the drag in WebKit). Static: no sway loop.
import React from 'react'
import { Box } from '@mui/material'
import { NATUR_GROUND_FOCUS_X, NATUR_GROUND_HORIZON, NATUR_HORIZON } from './naturLayered'

const BLEED = 9 // % of the zone width the image extends past each side
const FADE = 7 // % of the (wider) image box spent fading in/out at each side

export interface HabitatPanoramaProps {
  panel: string
  /**
   * LAYERED mode (Batch J): a keyed ground whose own horizon (NATUR_GROUND_HORIZON down the render) is
   * seated at NATUR_HORIZON of the zone — the same line for all six, under ONE shared sky the game
   * paints behind the whole row. Without it, the tall `panel` fills the zone as before.
   */
  ground?: string
  name: string
  glowing: boolean
  over: boolean
  shake: boolean
  reduce: boolean
  children?: React.ReactNode
}

const mask = `linear-gradient(to right, transparent 0%, #000 ${FADE}%, #000 ${100 - FADE}%, transparent 100%)`

// The ground box, as shares of the zone height: it fills from the horizon to the bottom, so its own
// horizon line (groundH × gh from its top) lands exactly on NATUR_HORIZON.
const groundBox = (habitat: string) => {
  const gh = NATUR_GROUND_HORIZON[habitat as keyof typeof NATUR_GROUND_HORIZON] ?? 0.33
  const h = (1 - NATUR_HORIZON) / (1 - gh)
  const fx = NATUR_GROUND_FOCUS_X[habitat as keyof typeof NATUR_GROUND_FOCUS_X] ?? 0.5
  return { gh, h, fx, top: NATUR_HORIZON - h * gh }
}

export const HabitatPanorama: React.FC<HabitatPanoramaProps> = ({ panel, ground, name, glowing, over, shake, reduce, children }) => {
  const g = groundBox(name)
  return (
  <Box
    data-habitat={name}
    sx={{
      position: 'relative',
      flex: 1,
      display: 'flex',
      flexDirection: 'column',
      justifyContent: 'flex-end',
      // Shake on a wrong drop: a CSS one-shot on the zone's CONTENT layer (the draggable is in the tray,
      // never inside a zone, so nothing here is a drag ancestor).
      '@keyframes naturShake': {
        '0%, 100%': { transform: 'translateX(0)' },
        '20%, 60%': { transform: 'translateX(-6px)' },
        '40%, 80%': { transform: 'translateX(6px)' },
      },
      animation: shake && !reduce ? 'naturShake 0.42s ease-in-out' : 'none',
    }}
  >
    <Box
      component="img"
      src={ground ?? panel}
      alt=""
      draggable={false}
      sx={{
        position: 'absolute',
        top: ground ? `${(g.top * 100).toFixed(3)}%` : 0,
        left: `-${BLEED}%`,
        width: `${100 + 2 * BLEED}%`,
        height: ground ? `${(g.h * 100).toFixed(3)}%` : '100%',
        objectFit: 'cover',
        // Cover keeps the render's own horizon on the box's: when the crop is vertical, the 30% point
        // of the image is pinned to the 30% point of the box.
        objectPosition: ground ? `${(g.fx * 100).toFixed(0)}% ${(g.gh * 100).toFixed(1)}%` : 'center 40%',
        WebkitMaskImage: mask,
        maskImage: mask,
        pointerEvents: 'none',
        userSelect: 'none',
      }}
    />
    {/* The hint glow (2nd miss) and the hover wash sit over the art, inside the zone's own box. */}
    <Box
      aria-hidden
      sx={{
        position: 'absolute',
        inset: 0,
        pointerEvents: 'none',
        transition: 'box-shadow 0.25s ease, background-color 0.2s ease',
        backgroundColor: over ? 'rgba(255,255,255,0.18)' : 'transparent',
        boxShadow: glowing ? 'inset 0 0 0 6px rgba(255, 214, 64, 0.95), inset 0 0 40px rgba(255, 214, 64, 0.55)' : 'none',
        '@keyframes naturGlow': { '0%, 100%': { opacity: 1 }, '50%': { opacity: 0.55 } },
        animation: glowing && !reduce ? 'naturGlow 1.1s ease-in-out infinite' : 'none',
      }}
    />
    {children}
  </Box>
  )
}

export default HabitatPanorama
