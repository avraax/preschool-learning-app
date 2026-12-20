// Let eller tung's stage (the one-tap rebuild, owner 2026-12-20): the clay seesaw standing on the ground,
// level, in a sandbox on the garden lawn. The child taps the side they think is heavier, and the plank tips
// until its heavy end TOUCHES the ground (a real seesaw doesn't stop halfway).
//
// Rules this file keeps:
//   • Nothing here is a draggable (the answer is a tap on a side, like flyder's buttons), so the plank AND
//     the objects on it turn together as one group about the pin — an object sits tilted on a tilted plank,
//     as a real one does.
//   • The tip is ONE-SHOT keyframes: it accelerates (gravity), meets the ground, rebounds once, rests. The
//     angle is the CONTACT angle (`seesawGeometry`), its sign the data's (`tiltSide`: heavy side down).
//   • A delayed one-shot starts INVISIBLE (the objects' landing waits for the plank to level).
//   • Static decoration only (the ground, its grains, two tufts): nothing moves at rest.
//   • Every object is drawn at its SIZE (sizeRank), so "big ≠ heavy" can be seen.
import React, { useRef } from 'react'
import { Box } from '@mui/material'
import { ZoneHint } from '../sort/ZoneHint'
import { ItemImg } from '../sort/NaturSortScreen'
import { GardenBackdrop } from '../experiment/GardenBackdrop'
import { TIP_DELAY_MS, CONTACT_AT, LAND_MS, PIVOT_Y, RESET_MS, SEAT_X, SEAT_Y, TIP_MS, sizeScale, type SeesawGeometry } from './vaegtLayout'
import { naturForsoegArt } from '../../../assets/games/natur'

export interface SeesawObject {
  id: string
  src: string
  side: -1 | 1
  rank: number
  /** The picture's measured ink bottom, so the object rests ON the seat. */
  inkBottom: number
}

const SAND = 'radial-gradient(ellipse at 50% 40%, #EAD39E 0%, #DDBF82 70%, rgba(221,191,130,0) 100%)'

export const SeesawStage: React.FC<{
  g: SeesawGeometry
  /** Which end goes down once the child has answered (0 = still held level). */
  tipped: -1 | 0 | 1
  /** The pair now on the seesaw; `pairKey` changes per pair (it replays the landing). */
  objects: SeesawObject[]
  pairKey: string
  /** After a wrong guess: the heavy object glows. */
  glowId: string | null
  /** The pair leaving before the next one. */
  leaving: boolean
  reduce: boolean
  /** A tap on a side (the guess) — only while the seesaw is held level. */
  onPick: (side: -1 | 1) => void
  canPick: boolean
}> = ({ g, tipped, objects, pairKey, glowId, leaving, reduce, onPick, canPick }) => {
  const deg = tipped * g.contactDeg
  const back = tipped * Math.min(2, g.contactDeg * 0.1)
  // Where it swings back FROM for a new pair. A CSS transition after the tip's animation never ran in WebKit
  // (film 2026-12-20: the plank snapped level in one frame), so the return is its own one-shot animation —
  // its name differs from the tip's, so each one replays exactly once per change.
  const lastTip = useRef<number>(0)
  if (tipped) lastTip.current = tipped
  const levelFrom = lastTip.current * g.contactDeg
  const seatUp = (PIVOT_Y - SEAT_Y) * g.plankH
  return (
    <Box data-seesaw data-tilt={deg.toFixed(1)} data-tipped={tipped} sx={{ position: 'relative', width: `${g.w}px`, height: `${g.h}px`, m: 'auto' }}>
      {/* The garden (lawn, hills) and the sandbox the seesaw stands in. */}
      <GardenBackdrop w={g.w} groundY={g.groundY} />
      <Box aria-hidden data-sandbox sx={{ position: 'absolute', left: `${g.pivotX - g.plankW * 0.6}px`, top: `${g.groundY - 4}px`, width: `${g.plankW * 1.2}px`, height: `${Math.max(18, (g.h - g.groundY) * 0.7)}px`, borderRadius: '50%', background: SAND }} />
      {/* A soft contact shadow under the stand. */}
      <Box aria-hidden sx={{ position: 'absolute', left: `${g.pivotX - g.standW * 0.55}px`, top: `${g.groundY - 5}px`, width: `${g.standW * 1.1}px`, height: '10px', borderRadius: '50%', background: 'rgba(90,60,20,0.22)', filter: 'blur(2px)' }} />

      {/* The stand. */}
      <Box component="img" src={naturForsoegArt['vippe-stativ']} alt="" draggable={false}
        sx={{ position: 'absolute', left: `${g.pivotX - g.standW / 2}px`, top: `${g.groundY - g.standH}px`, width: `${g.standW}px`, height: `${g.standH}px`, pointerEvents: 'none', userSelect: 'none', filter: 'saturate(0.55) brightness(1.06) drop-shadow(0 4px 5px rgba(0,0,0,0.18))' }} />

      {/* The plank and the objects on it, turning together about the pin. */}
      <Box
        data-plank-group
        style={{ ['--deg' as string]: String(deg), ['--back' as string]: String(back), ['--from' as string]: String(levelFrom) }}
        sx={{
          position: 'absolute',
          inset: 0,
          pointerEvents: 'none',
          transformOrigin: `${g.pivotX}px ${g.pivotY}px`,
          transform: `rotate(${deg}deg)`,
          '@keyframes vippeTip': {
            '0%': { transform: 'rotate(0deg)', animationTimingFunction: 'cubic-bezier(0.5, 0, 0.9, 0.55)' },
            [`${CONTACT_AT * 100}%`]: { transform: 'rotate(calc(var(--deg) * 1deg))', animationTimingFunction: 'cubic-bezier(0.2, 0.6, 0.4, 1)' },
            [`${CONTACT_AT * 100 + 12}%`]: { transform: 'rotate(calc((var(--deg) - var(--back)) * 1deg))', animationTimingFunction: 'cubic-bezier(0.5, 0, 0.8, 0.5)' },
            '100%': { transform: 'rotate(calc(var(--deg) * 1deg))' },
          },
          '@keyframes vippeLevel': {
            '0%': { transform: 'rotate(calc(var(--from) * 1deg))' },
            '100%': { transform: 'rotate(0deg)' },
          },
          animation: reduce
            ? 'none'
            : tipped
              ? `vippeTip ${TIP_MS}ms linear ${TIP_DELAY_MS}ms both`
              : `vippeLevel ${RESET_MS}ms cubic-bezier(0.45, 0, 0.55, 1) both`,
        }}
      >
        <Box component="img" src={naturForsoegArt['vippe-planke']} alt="" draggable={false} data-plank
          sx={{ position: 'absolute', left: `${g.pivotX - g.plankW / 2}px`, top: `${g.pivotY - PIVOT_Y * g.plankH}px`, width: `${g.plankW}px`, height: `${g.plankH}px`, userSelect: 'none', filter: 'drop-shadow(0 5px 6px rgba(0,0,0,0.18))' }} />
        {objects.map((o) => {
          const size = g.base * sizeScale(o.rank)
          const x = g.pivotX + o.side * SEAT_X * g.plankW
          const y = g.pivotY - seatUp
          return (
            <Box key={`${pairKey}-${o.id}`} data-rider={o.id} data-side={o.side}
              sx={{
                position: 'absolute',
                left: `${x - size / 2}px`,
                top: `${y - size * o.inkBottom}px`,
                width: `${size}px`,
                height: `${size}px`,
                '@keyframes riderLand': {
                  '0%': { transform: `translateY(${-size * 0.45}px)`, opacity: 0, animationTimingFunction: 'cubic-bezier(0.55, 0, 1, 0.45)' },
                  '62%': { transform: `translateY(${size * 0.04}px)`, opacity: 1, animationTimingFunction: 'cubic-bezier(0, 0.55, 0.45, 1)' },
                  '100%': { transform: 'translateY(0)', opacity: 1 },
                },
                '@keyframes riderFade': { from: { opacity: 0 }, to: { opacity: 1 } },
                animation: reduce ? 'riderFade 250ms ease-out both' : `riderLand ${LAND_MS}ms linear ${RESET_MS}ms both`,
              }}>
              {/* The leaving fade on its OWN layer: the landing animation's fill holds this box's opacity, so a
                  fade here never ran (trace 2026-12-20: the pair vanished in one frame). */}
              <Box data-rider-fade sx={{ width: '100%', height: '100%', opacity: leaving ? 0 : 1, transition: reduce ? 'none' : 'opacity 300ms ease-in' }}>
                <ZoneHint glowing={glowId === o.id} reduce={reduce} radius="50%" />
                <ItemImg src={o.src} alt="" size="100%" />
              </Box>
            </Box>
          )
        })}
      </Box>

      {/* The two answers: each HALF of the stage is one big target (a feather is as easy to pick as a
          melon). Consumed here, so a press never also reaches the zone under it. */}
      {([-1, 1] as const).map((side) => (
        <Box
          key={side}
          data-pick={side < 0 ? 'left' : 'right'}
          role="button"
          aria-label={side < 0 ? 'Venstre' : 'Højre'}
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => { e.stopPropagation(); if (canPick) onPick(side) }}
          sx={{ position: 'absolute', top: 0, bottom: `${g.h - g.groundY}px`, [side < 0 ? 'left' : 'right']: 0, width: '50%', cursor: canPick ? 'pointer' : 'default', zIndex: 2, WebkitTapHighlightColor: 'transparent' }}
        />
      ))}
    </Box>
  )
}
