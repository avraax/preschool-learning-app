// Synker eller flyder?'s two pictures (the 2026-12-20 flow rebuild): the STAGE — a clothesline over a
// clear tub of water, where the object hangs from a peg, falls on the child's answer and stays — and the
// two ANSWER BUTTONS. Drawn by us (vector/CSS), not painted: a clear glass tub rendered on the green screen
// can't be keyed (W0 brief part 2), and the object has to visibly sink INSIDE it.
//
// Rules this file keeps:
//   • The water surface is STILL at rest (a looping shimmer measured 25–72 ms/s of recalc at 6×). The
//     entry swing, the fall, the splash, the ripple and the bubbles are ONE-SHOT keyframes.
//   • Nothing here is a draggable (this game is answered by a tap on a button, like a quiz), so the
//     object may carry its own transforms — no WebKit drift trap to keep.
//   • The hanging object gives nothing away: its pose before the fall is the same for both answers; its
//     resting pose is used only once the child has answered (`state: 'fell'`).
//   • A delayed one-shot starts INVISIBLE (fill 'both' shows the 0% frame during the delay).
import React from 'react'
import { Box } from '@mui/material'
import { ItemImg } from '../sort/NaturSortScreen'
import { GardenBackdrop } from '../experiment/GardenBackdrop'
import { ZoneHint } from '../sort/ZoneHint'
import { OVER_RING, shakeSx } from '../sort/zoneFeedback'
import { HANG_IN_MS, IMPACT_AT, TEST_MS, TEST_MS_REDUCED, hangPose, poseTop, type InkV, type Stage } from './waterGeometry'

const WATER_TOP = 'rgba(122, 198, 240, 0.55)'
const WATER_BOTTOM = 'rgba(46, 128, 196, 0.7)'
const SAND = 'linear-gradient(180deg, #E9D29A 0%, #D2B26E 100%)'
const GLASS_EDGE = 'rgba(255,255,255,0.85)'

/** One object on the stage: hanging (the current one), fallen (it stays where it landed), or leaving. */
export interface Piece {
  key: number
  src: string
  floats: boolean
  ink: InkV
  /** How much of it rides under the surface when it floats (`flyder.ts`). */
  sunk: number
  lane: number
  state: 'hang' | 'fell' | 'gone'
}

/** The fall now playing — the splash, the ripple and (sinking) the bubbles, at its lane. */
export interface Drop {
  n: number
  lane: number
  floats: boolean
}

/**
 * The clothespin, seen from the side: two shaded wooden legs that touch at the tip (the jaws — where the
 * object is held), a coiled steel spring at the waist. Opens at the tip when it lets go.
 */
const Peg: React.FC<{ open: boolean; reduce: boolean }> = ({ open, reduce }) => (
  <Box component="svg" viewBox="0 0 24 60" sx={{ width: '100%', height: '100%', display: 'block', overflow: 'visible' }}>
    <defs>
      <linearGradient id="pegWoodL" x1="0" x2="1" y1="0" y2="0">
        <stop offset="0" stopColor="#E9C28B" />
        <stop offset="0.6" stopColor="#D4A266" />
        <stop offset="1" stopColor="#B9844A" />
      </linearGradient>
      <linearGradient id="pegWoodR" x1="0" x2="1" y1="0" y2="0">
        <stop offset="0" stopColor="#C99558" />
        <stop offset="1" stopColor="#A87339" />
      </linearGradient>
    </defs>
    {[
      // A leg: wide at the top, waisted at the spring, tapering to the jaw tip; mirrored for the other.
      { d: 'M2 1 Q1 0.5 2.4 0.4 L11.6 2 L11.8 58 Q11.6 59.6 10.4 59.4 L7 57 Q4.6 40 5.6 30 L5.2 22 Q2.2 12 2 1 Z', fill: 'url(#pegWoodL)', turn: 9 },
      { d: 'M22 1 Q23 0.5 21.6 0.4 L12.4 2 L12.2 58 Q12.4 59.6 13.6 59.4 L17 57 Q19.4 40 18.4 30 L18.8 22 Q21.8 12 22 1 Z', fill: 'url(#pegWoodR)', turn: -9 },
    ].map((leg) => (
      <Box
        key={leg.turn}
        component="path"
        d={leg.d}
        fill={leg.fill}
        stroke="#7E5426"
        strokeWidth={0.9}
        strokeLinejoin="round"
        sx={{
          transformBox: 'view-box',
          transformOrigin: '12px 26px',
          transform: open ? `rotate(${leg.turn}deg)` : 'none',
          transition: reduce ? 'none' : 'transform 140ms cubic-bezier(0.2, 0.8, 0.3, 1)',
        }}
      />
    ))}
    {/* Grain lines, then the spring's coil wrapped round the waist. */}
    <path d="M4.2 6 Q5 14 6.6 22 M19.8 6 Q19 14 17.4 22" fill="none" stroke="rgba(126,84,38,0.35)" strokeWidth={0.7} />
    <rect x={3.4} y={22.6} width={17.2} height={7.4} rx={3.2} fill="#C9CED4" stroke="#6B7178" strokeWidth={0.9} />
    {[5.6, 8.6, 11.6, 14.6, 17.6].map((x) => (
      <path key={x} d={`M${x} 23 Q${x + 1.4} 26.3 ${x} 29.6`} fill="none" stroke="#868C94" strokeWidth={0.8} />
    ))}
    <rect x={4.4} y={23.4} width={15} height={1.6} rx={0.8} fill="rgba(255,255,255,0.7)" />
  </Box>
)

/** Fixed, deterministic sand speckles (fractions of the stage width / the sand's height). */
const SPECKLES: ReadonlyArray<[number, number, number]> = [
  [0.06, 0.55, 1.6], [0.13, 0.3, 1.2], [0.21, 0.7, 1.8], [0.29, 0.4, 1.3], [0.37, 0.75, 1.5], [0.44, 0.35, 1.1],
  [0.52, 0.65, 1.7], [0.6, 0.3, 1.3], [0.68, 0.72, 1.5], [0.76, 0.42, 1.2], [0.84, 0.68, 1.7], [0.92, 0.38, 1.3],
]

export const WaterStage: React.FC<{
  g: Stage
  pieces: Piece[]
  drop: Drop | null
  reduce: boolean
}> = ({ g, pieces, drop, reduce }) => {
  const { w, h, s } = g
  const impact = TEST_MS * IMPACT_AT
  return (
    <Box data-tub data-stage sx={{ position: 'relative', width: `${w}px`, height: `${h}px`, m: 'auto' }}>
      {/* The garden the tub stands in (shared with Let eller tung): the lawn meets the tub's foot. */}
      <GardenBackdrop w={w} groundY={h - Math.max(10, h * 0.04)} />
      <Box aria-hidden sx={{ position: 'absolute', left: '-2%', right: '-2%', top: `${h - 10}px`, height: '18px', borderRadius: '50%', background: 'rgba(60,90,40,0.28)', filter: 'blur(3px)' }} />
      {/* The clothesline: two wooden posts clamped to the tub's rim, a twisted rope slightly sagging
          between their knobs. All static: decoration that never moves never pulls the eye. */}
      {[0, 1].map((k) => (
        <Box key={`post-${k}`} aria-hidden sx={{ position: 'absolute', [k ? 'right' : 'left']: '1px', top: `${g.lineY - 9}px`, width: '12px', height: `${g.glassTop - g.lineY + 22}px`, zIndex: 0 }}>
          {/* The post: wood with a lit edge. */}
          <Box sx={{ position: 'absolute', left: '1px', right: '1px', top: '6px', bottom: '8px', borderRadius: '4px', background: 'linear-gradient(90deg, #D9A86A 0%, #B98143 55%, #95642E 100%)', boxShadow: '0 2px 4px rgba(80,40,0,0.25)' }} />
          {/* The knob the rope is tied to. */}
          <Box sx={{ position: 'absolute', left: '-1px', right: '-1px', top: 0, height: '12px', borderRadius: '50%', background: 'radial-gradient(circle at 35% 35%, #E8BF86 0%, #A8743A 75%)', boxShadow: '0 1px 2px rgba(80,40,0,0.3)' }} />
          {/* The clamp holding it to the glass rim. */}
          <Box sx={{ position: 'absolute', left: '-3px', right: '-3px', bottom: 0, height: '16px', borderRadius: '3px', background: 'linear-gradient(180deg, #8C5E2C 0%, #6E4720 100%)', boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.25)' }} />
        </Box>
      ))}
      <Box component="svg" aria-hidden viewBox={`0 0 ${Math.max(1, w)} ${Math.max(1, h)}`} sx={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none', overflow: 'visible', zIndex: 0 }}>
        <path d={`M 7 ${g.lineY} Q ${w / 2} ${g.lineY + h * 0.02} ${w - 7} ${g.lineY}`} fill="none" stroke="#7A5A3A" strokeWidth={3.4} strokeLinecap="round" />
        <path d={`M 7 ${g.lineY} Q ${w / 2} ${g.lineY + h * 0.02} ${w - 7} ${g.lineY}`} fill="none" stroke="#C9A77E" strokeWidth={1.4} strokeDasharray="2.2 3" strokeLinecap="round" />
      </Box>

      {/* The glass tub: back water (with still light patterns) and rippled sand, behind the objects. */}
      <Box
        sx={{
          position: 'absolute',
          left: 0,
          right: 0,
          top: `${g.glassTop}px`,
          bottom: 0,
          borderRadius: '10px 10px 28px 28px',
          border: `4px solid ${GLASS_EDGE}`,
          background: 'linear-gradient(180deg, rgba(255,255,255,0.4) 0%, rgba(235,246,255,0.3) 100%)',
          boxShadow: '0 12px 26px rgba(0,0,0,0.18), inset 0 0 0 1px rgba(120,170,210,0.35)',
          overflow: 'hidden',
        }}
      >
        <Box sx={{ position: 'absolute', left: 0, right: 0, top: `${g.surface - g.glassTop}px`, bottom: 0, background: `linear-gradient(180deg, ${WATER_TOP} 0%, ${WATER_BOTTOM} 100%)` }} />
        <Box component="svg" aria-hidden viewBox={`0 0 ${Math.max(1, w)} ${Math.max(1, h - g.glassTop)}`} preserveAspectRatio="none" sx={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}>
          {/* Still caustics: a few soft light ribbons in the water, very faint. */}
          {[0.32, 0.5, 0.68].map((k, n) => {
            const y = g.surface - g.glassTop + (g.sandTop - g.surface) * k
            return <path key={n} d={`M ${w * 0.04} ${y} q ${w * 0.08} -10 ${w * 0.16} 0 t ${w * 0.16} 0 t ${w * 0.16} 0 t ${w * 0.16} 0 t ${w * 0.16} 0 t ${w * 0.16} 0`} fill="none" stroke="rgba(255,255,255,0.16)" strokeWidth={3} strokeLinecap="round" transform={`translate(${n % 2 ? w * 0.05 : 0} 0)`} />
          })}
        </Box>
        {/* The sand: its own gradient, two ripple lines and a scatter of grains. */}
        <Box sx={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: `${h - g.sandTop}px`, background: SAND }}>
          <Box component="svg" aria-hidden viewBox={`0 0 ${Math.max(1, w)} ${Math.max(1, h - g.sandTop)}`} preserveAspectRatio="none" sx={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}>
            {[0.35, 0.7].map((k) => (
              <path key={k} d={`M 0 ${(h - g.sandTop) * k} q ${w * 0.06} -4 ${w * 0.12} 0 t ${w * 0.12} 0 t ${w * 0.12} 0 t ${w * 0.12} 0 t ${w * 0.12} 0 t ${w * 0.12} 0 t ${w * 0.12} 0 t ${w * 0.12} 0 t ${w * 0.12} 0`} fill="none" stroke="rgba(160,120,60,0.35)" strokeWidth={1.4} />
            ))}
            {SPECKLES.map(([x, y, r], n) => <circle key={n} cx={x * w} cy={y * (h - g.sandTop)} r={r} fill="rgba(140,100,50,0.4)" />)}
          </Box>
        </Box>
        {/* The glass itself: one short, faint sheen high on the left (a full-height bar read as a stick in
            the water). */}
        <Box sx={{ position: 'absolute', left: '4%', top: '5%', height: '26%', width: '3.5%', borderRadius: '999px', background: 'linear-gradient(90deg, rgba(255,255,255,0) 0%, rgba(255,255,255,0.34) 50%, rgba(255,255,255,0) 100%)', zIndex: 3 }} />
      </Box>
      {/* The rim: a lit lip along the glass's top edge. */}
      <Box aria-hidden sx={{ position: 'absolute', left: '-2px', right: '-2px', top: `${g.glassTop - 3}px`, height: '8px', borderRadius: '6px', background: 'linear-gradient(180deg, rgba(255,255,255,0.98) 0%, rgba(214,234,248,0.9) 100%)', boxShadow: '0 1px 2px rgba(60,110,150,0.25)', zIndex: 0 }} />

      {/* The objects. Each is its own layer, swung in about its peg on arrival (one-shot), then still. */}
      {pieces.map((p) => {
        const cx = g.lanes[p.lane]
        const restTop = poseTop(p.floats, g, p.ink, p.sunk)
        const hang = hangPose(g, p.ink)
        const hangTop = hang.top
        const top = p.state === 'hang' ? hangTop : restTop
        // Hanging, the grip point is under the peg; once it falls it straightens to the lane centre.
        const left = cx - s / 2 + (p.state === 'hang' ? hang.dx : 0)
        const objAnim =
          p.state === 'hang'
            ? 'none'
            : p.state === 'gone'
              ? `flyderGone 450ms ease-in ${reduce ? 0 : impact}ms both`
              : reduce
                ? `flyderFade ${TEST_MS_REDUCED}ms ease-out both`
                : `${p.floats ? 'flyderFloat' : 'flyderSink'} ${TEST_MS}ms linear both`
        return (
          <Box
            key={p.key}
            data-piece={p.state}
            data-piece-result={p.state === 'hang' ? undefined : p.floats ? 'flyder' : 'synker'}
            sx={{
              position: 'absolute',
              inset: 0,
              pointerEvents: 'none',
              zIndex: 1,
              transformOrigin: `${cx}px ${g.lineY}px`,
              // Pegged on: it drops onto the line and swings, each swing smaller, then hangs still.
              '@keyframes flyderHangIn': {
                '0%': { transform: `translateY(${-s * 0.5}px)`, opacity: 0, animationTimingFunction: 'cubic-bezier(0.3, 0, 0.6, 1)' },
                '22%': { transform: 'translateY(0) rotate(7deg)', opacity: 1, animationTimingFunction: 'cubic-bezier(0.45, 0, 0.55, 1)' },
                '48%': { transform: 'rotate(-4deg)', animationTimingFunction: 'cubic-bezier(0.45, 0, 0.55, 1)' },
                '70%': { transform: 'rotate(2deg)', animationTimingFunction: 'cubic-bezier(0.45, 0, 0.55, 1)' },
                '86%': { transform: 'rotate(-0.8deg)', animationTimingFunction: 'cubic-bezier(0.45, 0, 0.55, 1)' },
                '100%': { transform: 'none', opacity: 1 },
              },
              '@keyframes flyderFadeIn': { from: { opacity: 0 }, to: { opacity: 1 } },
              animation: reduce ? 'flyderFadeIn 300ms ease-out both' : `flyderHangIn ${HANG_IN_MS}ms linear both`,
            }}
          >
            {p.state !== 'gone' && (
              <Box
                data-peg={p.state === 'hang' ? 'closed' : 'open'}
                sx={{
                  position: 'absolute',
                  left: `${cx - g.pegW / 2}px`,
                  top: `${g.lineY - g.pegH * 0.3}px`,
                  width: `${g.pegW}px`,
                  height: `${g.pegH}px`,
                  zIndex: 2,
                  '@keyframes flyderPegAway': { '0%': { opacity: 1 }, '100%': { opacity: 0 } },
                  animation: p.state === 'fell' ? `flyderPegAway 400ms ease-in ${reduce ? 0 : 350}ms both` : 'none',
                }}
              >
                <Peg open={p.state === 'fell'} reduce={reduce} />
              </Box>
            )}
            <Box
              data-piece-object
              style={{
                ['--from' as string]: `${hangTop - restTop}px`,
                ['--fx' as string]: `${hang.dx}px`,
                ['--surf' as string]: `${g.surface - s * 0.55 - restTop}px`,
                ['--s' as string]: `${s}px`,
              }}
              sx={{
                position: 'absolute',
                left: `${left}px`,
                top: `${top}px`,
                width: `${s}px`,
                height: `${s}px`,
                // Per-segment easing, as things really move (film review 2026-12-20): the fall ACCELERATES
                // (gravity), the water BRAKES it, a floater bobs back up and settles in shrinking swings; a
                // sinker glides down slower and slower and lands softly on the sand.
                '@keyframes flyderFloat': {
                  '0%': { transform: 'translate(var(--fx), var(--from))', animationTimingFunction: 'cubic-bezier(0.55, 0, 1, 0.45)' },
                  '34%': { transform: 'translate(0, 0)', animationTimingFunction: 'cubic-bezier(0, 0.55, 0.45, 1)' },
                  '50%': { transform: 'translateY(calc(var(--s) * 0.22))', animationTimingFunction: 'cubic-bezier(0.45, 0, 0.55, 1)' },
                  '68%': { transform: 'translateY(calc(var(--s) * -0.07))', animationTimingFunction: 'cubic-bezier(0.45, 0, 0.55, 1)' },
                  '84%': { transform: 'translateY(calc(var(--s) * 0.03))', animationTimingFunction: 'cubic-bezier(0.45, 0, 0.55, 1)' },
                  '100%': { transform: 'translateY(0)' },
                },
                '@keyframes flyderSink': {
                  '0%': { transform: 'translate(var(--fx), var(--from))', animationTimingFunction: 'cubic-bezier(0.55, 0, 1, 0.45)' },
                  '34%': { transform: 'translate(0, var(--surf))', animationTimingFunction: 'cubic-bezier(0.2, 0.6, 0.35, 1)' },
                  '100%': { transform: 'translateY(0)' },
                },
                '@keyframes flyderFade': { from: { opacity: 0 }, to: { opacity: 1 } },
                '@keyframes flyderGone': { from: { opacity: 1 }, to: { opacity: 0 } },
                animation: objAnim,
              }}
            >
              <ItemImg src={p.src} alt="" size="100%" />
            </Box>
          </Box>
        )
      })}

      {/* The splash: a few drops jumping out where it hits the water (one-shot). */}
      {drop && !reduce && (
        <Box key={`drops-${drop.n}`} aria-hidden sx={{ position: 'absolute', left: `${g.lanes[drop.lane]}px`, top: `${g.surface}px`, width: 0, height: 0, zIndex: 3, pointerEvents: 'none' }}>
          {[-2, -1, 0, 1, 2].map((k) => (
            <Box
              key={k}
              style={{ ['--dx' as string]: `${k * s * 0.22}px`, ['--dy' as string]: `${-(s * (0.5 - Math.abs(k) * 0.09))}px` }}
              sx={{
                position: 'absolute',
                left: '-5px',
                top: '-5px',
                width: '10px',
                height: '12px',
                borderRadius: '50% 50% 50% 50% / 60% 60% 40% 40%',
                background: 'rgba(170, 220, 250, 0.95)',
                opacity: 0,
                '@keyframes tubDrop': {
                  '0%': { transform: 'translate(0, 0) scale(0.6)', opacity: 0 },
                  '3%': { transform: 'translate(0, 0) scale(0.6)', opacity: 1, animationTimingFunction: 'cubic-bezier(0, 0.55, 0.45, 1)' },
                  '50%': { transform: 'translate(calc(var(--dx) * 0.6), var(--dy)) scale(1)', opacity: 1, animationTimingFunction: 'cubic-bezier(0.55, 0, 1, 0.45)' },
                  '100%': { transform: 'translate(var(--dx), 4px) scale(0.7)', opacity: 0 },
                },
                animation: `tubDrop 620ms linear ${impact}ms both`,
              }}
            />
          ))}
        </Box>
      )}

      {/* Front water: tints whatever is under the surface, so a floating object sits half IN the water.
          Stops at the sand, so the sand keeps its own colour. */}
      <Box
        aria-hidden
        sx={{
          position: 'absolute',
          left: '4px',
          right: '4px',
          top: `${g.surface}px`,
          height: `${g.sandTop - g.surface}px`,
          // Light, so an object under water stays RECOGNISABLE (film 2026-12-20: at 0.4 the yellow duck turned
          // green and the gold coin grey — the child must see it is the same thing that went in).
          background: 'linear-gradient(180deg, rgba(110,190,236,0.2) 0%, rgba(60,140,205,0.24) 100%)',
          pointerEvents: 'none',
          overflow: 'hidden',
          zIndex: 2,
        }}
      >
        {/* The surface's light line — STILL, on purpose (perf.mjs at 6×: a drifting band 25–72 ms/s). */}
        <Box sx={{ position: 'absolute', top: 0, left: '4%', right: '4%', height: '5px', borderRadius: '3px', background: 'linear-gradient(90deg, rgba(255,255,255,0) 0%, rgba(255,255,255,0.9) 20%, rgba(255,255,255,0.9) 80%, rgba(255,255,255,0) 100%)' }} />
        {drop && !reduce && (
          <Box key={drop.n} sx={{ position: 'absolute', inset: 0 }}>
            {[0, 1].map((k) => (
              <Box
                key={`ring-${k}`}
                sx={{
                  position: 'absolute',
                  left: `${g.lanes[drop.lane] - 4 - s * 0.7}px`,
                  top: `${-s * 0.12}px`,
                  width: `${s * 1.4}px`,
                  height: `${s * 0.24}px`,
                  borderRadius: '50%',
                  border: '4px solid rgba(255,255,255,0.95)',
                  opacity: 0,
                  '@keyframes tubRipple': { '0%': { transform: 'scale(0.35)', opacity: 0 }, '4%': { transform: 'scale(0.4)', opacity: 1 }, '100%': { transform: 'scale(1.7)', opacity: 0 } },
                  animation: `tubRipple 800ms ease-out ${impact + k * 180}ms both`,
                }}
              />
            ))}
            {!drop.floats &&
              [0, 1, 2, 3, 4].map((k) => (
                <Box
                  key={k}
                  sx={{
                    position: 'absolute',
                    left: `${g.lanes[drop.lane] - 4 + (k - 2) * s * 0.14}px`,
                    top: `${g.sandTop - g.surface - s * 0.6}px`,
                    width: `${8 + (k % 3) * 4}px`,
                    height: `${8 + (k % 3) * 4}px`,
                    borderRadius: '50%',
                    border: '2px solid rgba(255,255,255,0.9)',
                    opacity: 0,
                    '@keyframes tubBubble': {
                      '0%': { transform: 'translateY(0)', opacity: 0 },
                      '6%': { transform: 'translateY(0)', opacity: 0.9 },
                      '100%': { transform: `translateY(${-(g.sandTop - g.surface - s * 0.4)}px)`, opacity: 0 },
                    },
                    animation: `tubBubble 900ms ease-out ${TEST_MS * 0.45 + k * 120}ms both`,
                  }}
                />
              ))}
          </Box>
        )}
      </Box>
    </Box>
  )
}

/**
 * An ANSWER BUTTON ("flyder" / "synker"): the concept as a picture — a plain round shape riding a wave, or
 * resting on the sand under water. Pictures, not words (pre-readers); never the active object. The frame
 * colour tells the two apart at a glance (light sky / deep sea). The one the child pressed stays marked
 * until the next object; after a wrong guess the right one glows (the shared hint ring).
 */
export const AnswerButton: React.FC<{
  answer: 'flyder' | 'synker'
  size: number
  chosen: boolean
  glowing: boolean
  shake: boolean
  over: boolean
  reduce: boolean
}> = ({ answer, size, chosen, glowing, shake, over, reduce }) => {
  const floats = answer === 'flyder'
  const frame = floats ? '#4FC3F7' : '#1E5AA8'
  const icon = Math.round(size * 0.8)
  const surface = icon * (floats ? 0.5 : 0.22)
  const sand = icon * 0.16
  const ball = icon * 0.32
  const ballTop = floats ? surface - ball * 0.55 : icon - sand - ball * 0.92
  return (
    <Box
      data-answer={answer}
      data-chosen={chosen ? 'on' : undefined}
      data-glow={glowing ? 'on' : undefined}
      sx={[{ position: 'relative', width: `${size}px`, height: `${size}px`, m: 'auto' }, shakeSx(shake, reduce)]}
    >
      <Box
        sx={{
          position: 'absolute',
          inset: 0,
          borderRadius: '26px',
          background: chosen ? '#EAF6FF' : 'rgba(255,255,255,0.96)',
          border: `${chosen ? 8 : 5}px solid ${frame}`,
          boxSizing: 'border-box',
          boxShadow: [over ? OVER_RING : null, '0 8px 18px rgba(0,0,0,0.16)'].filter(Boolean).join(', '),
        }}
      />
      <Box
        data-answer-icon
        sx={{ position: 'absolute', left: `${(size - icon) / 2}px`, top: `${(size - icon) / 2}px`, width: `${icon}px`, height: `${icon}px`, borderRadius: '50%', overflow: 'hidden', border: `3px solid ${frame}`, boxSizing: 'border-box', background: '#F4FAFF' }}
      >
        <Box sx={{ position: 'absolute', left: 0, right: 0, top: `${surface}px`, bottom: 0, background: `linear-gradient(180deg, ${WATER_TOP} 0%, ${WATER_BOTTOM} 100%)` }} />
        <Box sx={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: `${sand}px`, background: SAND }} />
        <Box component="svg" aria-hidden viewBox="0 0 100 100" sx={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}>
          {/* Faint still caustics and a few sand grains. */}
          <path d={`M 8 ${(surface / icon) * 100 + 18} q 7 -4 14 0 t 14 0 t 14 0 t 14 0 t 14 0 t 14 0`} fill="none" stroke="rgba(255,255,255,0.22)" strokeWidth={2} />
          {[[22, 92], [40, 95], [63, 93], [80, 96]].map(([x, y]) => <circle key={x} cx={x} cy={y} r={1.1} fill="rgba(140,100,50,0.45)" />)}
          {floats ? (
            // Rings on the surface round the floating ball.
            <ellipse cx={50} cy={(surface / icon) * 100 + 1} rx={27} ry={4} fill="none" stroke="rgba(255,255,255,0.85)" strokeWidth={1.6} />
          ) : (
            // Its soft shadow on the sand.
            <ellipse cx={50} cy={100 - (sand / icon) * 100 + 1} rx={15} ry={3} fill="rgba(90,60,20,0.3)" />
          )}
        </Box>
        <Box sx={{ position: 'absolute', left: `${(icon - ball) / 2}px`, top: `${ballTop}px`, width: `${ball}px`, height: `${ball}px`, borderRadius: '50%', background: 'radial-gradient(circle at 34% 28%, #FFFFFF 0%, #FFE9B8 18%, #F2B84B 55%, #C27C1E 100%)', boxShadow: '0 2px 4px rgba(0,0,0,0.22)' }} />
        <Box aria-hidden sx={{ position: 'absolute', left: 0, right: 0, top: `${surface}px`, bottom: `${sand}px`, background: 'linear-gradient(180deg, rgba(110,190,236,0.2) 0%, rgba(60,140,205,0.24) 100%)' }} />
        <Box component="svg" viewBox="0 0 100 10" preserveAspectRatio="none" sx={{ position: 'absolute', left: 0, width: '100%', top: `${surface - 4}px`, height: '8px' }}>
          <path d="M0 5 Q 6.25 0 12.5 5 T 25 5 T 37.5 5 T 50 5 T 62.5 5 T 75 5 T 87.5 5 T 100 5" fill="none" stroke="rgba(255,255,255,0.95)" strokeWidth="2.4" vectorEffect="non-scaling-stroke" />
        </Box>
      </Box>
      <ZoneHint glowing={glowing} reduce={reduce} radius="26px" />
    </Box>
  )
}
