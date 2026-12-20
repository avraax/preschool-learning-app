// The board's feedback vocabulary, ONE look per meaning across all four Natur games (owner, 2026-12-20:
// the bins' hint was a gradient hidden behind the art, and each game had grown its own glow, shake and
// halo). Hvor bor dyret?'s look is the reference: a warm gold ring + an inner wash, pulsing on opacity.
//
//   hint   (2nd miss, the right place)  gold ring + wash, pulsing          → <ZoneHint> / <ZoneHintSilhouette>
//   over   (something is dragged over)  a white ring                       → OVER_RING
//   shake  (a miss lands)               a short sideways shake              → shakeSx
//   picked (the tray item in hand)      a soft white-gold halo behind it    → PICKED_HALO
//
// Pure tokens + sx builders; the components live in ZoneHint.tsx. Pulses animate OPACITY on their own
// layer only (animation-and-performance.md), never the zone, so the art under a hint never fades.

import { PHONE_LANDSCAPE } from '../../../theme/phoneMedia'

/** The zones' padding every game shares: clear of the floating header's controls (measured at 76px). */
export const ZONES_PAD = {
  pt: 'calc(env(safe-area-inset-top) + 96px)',
  pb: '16px',
  px: 'max(20px, env(safe-area-inset-left))',
  [PHONE_LANDSCAPE]: { pt: '58px', pb: '8px' },
} as const

export const HINT_GOLD = 'rgba(255, 200, 40, 0.95)'
export const HINT_WASH = 'rgba(255, 214, 64, 0.6)'
/** The hint on a framed zone (card, slot): a ring on its edge + a soft wash inside. */
export const HINT_RING = `0 0 0 5px ${HINT_GOLD}, inset 0 0 36px ${HINT_WASH}`
/** Something dragged over a zone. */
export const OVER_WHITE = 'rgba(255, 255, 255, 0.92)'
export const OVER_RING = `0 0 0 4px ${OVER_WHITE}`

export const HINT_PULSE_MS = 1100
/** The step cue (where the next MOVE goes — never the answer): a neutral blue-white ring, three pulses. */
export const CUE_RING = 'rgba(255, 255, 255, 0.95)'
export const CUE_GLOW = 'rgba(79, 195, 247, 0.75)'
export const CUE_PULSE_MS = 900
export const SHAKE_MS = 420

export const pulseSx = (on: boolean, reduce: boolean) => ({
  '@keyframes naturHintPulse': { '0%, 100%': { opacity: 1 }, '50%': { opacity: 0.55 } },
  animation: on && !reduce ? `naturHintPulse ${HINT_PULSE_MS}ms ease-in-out infinite` : 'none',
})

export const shakeSx = (on: boolean, reduce: boolean) => ({
  '@keyframes naturShake': {
    '0%, 100%': { transform: 'translateX(0)' },
    '20%, 60%': { transform: 'translateX(-6px)' },
    '40%, 80%': { transform: 'translateX(6px)' },
  },
  animation: on && !reduce ? `naturShake ${SHAKE_MS}ms ease-in-out` : 'none',
})

/** The halo behind the tray item in hand (an `::before`, under the picture). */
export const PICKED_HALO = {
  content: '""',
  position: 'absolute',
  inset: '-6%',
  borderRadius: '50%',
  background: 'radial-gradient(closest-side, rgba(255,255,255,0.95), rgba(255,236,170,0.55) 55%, rgba(255,236,170,0) 100%)',
  zIndex: 0,
} as const
