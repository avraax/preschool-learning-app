// Let eller tung's pictures (Natur PRD-03 §2.1, §4.4): the clay seesaw in two parts and the plinths.
//
// Rules this file keeps:
//   • The tilt is a transform on the PLANK ART only — never on a drag ancestor (the WebKit drift trap,
//     drag-and-drop.md). The objects riding the seats are separate positioned layers whose left/top follow
//     the COMPUTED seat points (`seatPoint`), transitioning with the plank on the same curve.
//   • The angle comes from the data (`seesawTilt`), settling with one small overshoot (a cubic-bezier that
//     overshoots, never a spring). Reduced motion: it snaps.
//   • Every object is drawn at its SIZE (sizeRank), so "big ≠ heavy" can be seen.
import React from 'react'
import { Box } from '@mui/material'
import { StepCue, ZoneHint } from '../sort/ZoneHint'
import { OVER_RING, shakeSx } from '../sort/zoneFeedback'
import { PIVOT_Y, STEP_SPANS, orderStep, seatPoint, sizeScale, tungPlinth, type SeesawGeometry } from './vaegtLayout'
import { naturForsoegArt } from '../../../assets/games/natur'

/** The tilt's duration (§4.3: ~1.2 s, under the lock) and its curve: one small overshoot, then rest. */
export const TILT_MS = 1200
/**
 * An object LANDS on its seat before the plank answers (film review 2026-12-20: it used to appear on the
 * seat and the plank tipped in the same frame). A short drop with a soft bounce — animated on margin-top,
 * never a transform (the rider box holds the draggable: WebKit drifts a drag under a transformed ancestor).
 */
export const LAND_MS = 380
const TILT_EASE = 'cubic-bezier(0.34, 1.36, 0.64, 1)'

export interface Rider {
  id: string
  node: React.ReactNode
  side: -1 | 1
  rank: number
  /** The 2nd-miss hint on THIS object (the heavy one, when the pick is the question). */
  glowing: boolean
  /** The picture's measured ink bottom, so the object rests ON the seat. */
  inkBottom: number
}

export const SeesawZone: React.FC<{
  g: SeesawGeometry
  deg: number
  riders: Rider[]
  over: boolean
  shake: boolean
  reduce: boolean
  /** The step cue (where the next move goes). */
  cue?: { on: boolean; n: number }
}> = ({ g, deg, riders, over, shake, reduce, cue }) => {
  const motion = reduce ? 'none' : `transform ${TILT_MS}ms ${TILT_EASE}`
  const follow = reduce ? 'none' : `left ${TILT_MS}ms ${TILT_EASE}, top ${TILT_MS}ms ${TILT_EASE}`
  return (
    <Box data-seesaw data-tilt={deg.toFixed(1)} sx={[{ position: 'relative', width: `${g.w}px`, height: `${g.h}px`, m: 'auto', borderRadius: '22px', boxShadow: over ? OVER_RING : 'none' }, shakeSx(shake, reduce)]}>
      {/* The stand, then the plank turning on its pin (a transform on the ART, a sibling of every rider). */}
      <Box component="img" src={naturForsoegArt['vippe-stativ']} alt="" draggable={false}
        sx={{ position: 'absolute', left: `${g.pivotX - g.standW / 2}px`, top: `${g.h - g.standH}px`, width: `${g.standW}px`, height: `${g.standH}px`, pointerEvents: 'none', userSelect: 'none', filter: 'drop-shadow(0 6px 8px rgba(0,0,0,0.2))' }} />
      <Box component="img" src={naturForsoegArt['vippe-planke']} alt="" draggable={false} data-plank
        sx={{
          position: 'absolute',
          left: `${g.pivotX - g.plankW / 2}px`,
          top: `${g.pivotY - PIVOT_Y * g.plankH}px`,
          width: `${g.plankW}px`,
          height: `${g.plankH}px`,
          transformOrigin: `50% ${PIVOT_Y * 100}%`,
          transform: `rotate(${deg}deg)`,
          transition: motion,
          pointerEvents: 'none',
          userSelect: 'none',
          filter: 'drop-shadow(0 6px 8px rgba(0,0,0,0.2))',
        }} />
      {riders.map((r) => {
        const size = g.base * sizeScale(r.rank)
        const p = seatPoint(g, r.side, deg)
        return (
          <Box key={r.id} data-rider={r.id} data-side={r.side}
            sx={{
              position: 'absolute',
              left: `${p.x - size / 2}px`,
              top: `${p.y - size * r.inkBottom}px`,
              width: `${size}px`,
              height: `${size}px`,
              transition: follow,
              zIndex: 1,
              '@keyframes riderLand': {
                '0%': { marginTop: `${-size * 0.45}px`, opacity: 0.2, animationTimingFunction: 'cubic-bezier(0.55, 0, 1, 0.45)' },
                '62%': { marginTop: `${size * 0.04}px`, opacity: 1, animationTimingFunction: 'cubic-bezier(0, 0.55, 0.45, 1)' },
                '100%': { marginTop: '0px', opacity: 1 },
              },
              animation: reduce ? 'none' : `riderLand ${LAND_MS}ms linear both`,
            }}>
            <ZoneHint glowing={r.glowing} reduce={reduce} radius="50%" />
            {r.node}
          </Box>
        )
      })}
      {cue && <StepCue on={cue.on} n={cue.n} reduce={reduce} radius="26px" />}
    </Box>
  )
}

/** A down arrow printed on the tung plinth's front (our vector, like the waste pictograms). */
const DownArrow: React.FC = () => (
  <Box component="svg" viewBox="0 0 40 40" sx={{ width: '100%', height: '100%' }} aria-hidden>
    <path d="M20 4 V28 M9 19 L20 32 L31 19" fill="none" stroke="rgba(255,255,255,0.95)" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
  </Box>
)

/** The "tung" plinth (Let/Normal): a sturdy block with a downward arrow; the picked object stands on it. */
export const TungPlinthZone: React.FC<{
  w: number
  h: number
  objMax: number
  content: React.ReactNode | null
  contentSize: number
  over: boolean
  glowing: boolean
  shake: boolean
  reduce: boolean
  inkBottom?: number
  cue?: { on: boolean; n: number }
}> = ({ w, h, objMax, content, contentSize, over, glowing, shake, reduce, inkBottom = 0.94, cue }) => {
  const t = tungPlinth(w, h, objMax)
  return (
    <Box data-plinth="tung" data-glow={glowing ? 'on' : undefined} sx={[{ position: 'relative', width: `${w}px`, height: `${h}px`, m: 'auto' }, shakeSx(shake, reduce)]}>
      <Box sx={{ position: 'absolute', left: `${t.left}px`, top: `${t.top}px`, width: `${t.w}px`, height: `${t.h}px`, borderRadius: '12px', boxShadow: over ? OVER_RING : 'none' }}>
        <Box component="img" src={naturForsoegArt['plinth-tung']} alt="" draggable={false} sx={{ width: '100%', height: '100%', display: 'block', pointerEvents: 'none', userSelect: 'none', filter: 'drop-shadow(0 6px 8px rgba(0,0,0,0.2))' }} />
        <Box sx={{ position: 'absolute', left: '50%', top: '28%', width: `${t.h * 0.56}px`, height: `${t.h * 0.56}px`, transform: 'translateX(-50%)', filter: 'drop-shadow(0 2px 3px rgba(80,40,0,0.45))', pointerEvents: 'none' }}>
          <DownArrow />
        </Box>
        <ZoneHint glowing={glowing} reduce={reduce} radius="12px" />
        {cue && <StepCue on={cue.on} n={cue.n} reduce={reduce} radius="16px" />}
      </Box>
      {content && (
        <Box data-plinth-object sx={{ position: 'absolute', left: `${(w - contentSize) / 2}px`, top: `${t.standY - contentSize * inkBottom}px`, width: `${contentSize}px`, height: `${contentSize}px`, zIndex: 1 }}>
          {content}
        </Box>
      )}
    </Box>
  )
}

/** One of Svær's three order steps (lettest · i midten · tungest), cropped from the one plinth render. */
export const OrderStepZone: React.FC<{
  k: 0 | 1 | 2
  w: number
  h: number
  objMax: number
  content: React.ReactNode | null
  contentSize: number
  over: boolean
  glowing: boolean
  shake: boolean
  reduce: boolean
  inkBottom?: number
}> = ({ k, w, h, objMax, content, contentSize, over, glowing, shake, reduce, inkBottom = 0.94 }) => {
  const s = orderStep(k, w, h, objMax)
  const full = s.h * (738 / 415)
  const span = STEP_SPANS[k]
  return (
    <Box data-plinth={`slot-${k}`} data-glow={glowing ? 'on' : undefined} sx={[{ position: 'relative', width: `${w}px`, height: `${h}px`, m: 'auto' }, shakeSx(shake, reduce)]}>
      <Box sx={{ position: 'absolute', left: `${s.left}px`, top: `${s.top}px`, width: `${s.w}px`, height: `${s.h}px`, overflow: 'hidden', borderRadius: '10px', boxShadow: over ? OVER_RING : 'none' }}>
        <Box component="img" src={naturForsoegArt['plinth-orden']} alt="" draggable={false}
          sx={{ position: 'absolute', top: 0, left: `${-(span[0] / 738) * full}px`, width: `${full}px`, height: `${s.h}px`, maxWidth: 'none', pointerEvents: 'none', userSelect: 'none' }} />
        <ZoneHint glowing={glowing} reduce={reduce} radius="10px" />
      </Box>
      {content && (
        <Box data-plinth-object sx={{ position: 'absolute', left: `${(w - contentSize) / 2}px`, top: `${s.standY - contentSize * inkBottom}px`, width: `${contentSize}px`, height: `${contentSize}px`, zIndex: 1 }}>
          {content}
        </Box>
      )}
    </Box>
  )
}

