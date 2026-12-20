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
import { ZoneHint } from '../sort/ZoneHint'
import { OVER_RING, shakeSx } from '../sort/zoneFeedback'
import { HANG_IN_MS, IMPACT_AT, TEST_MS, TEST_MS_REDUCED, hangPoseTop, poseTop, type InkV, type Stage } from './waterGeometry'

const WATER_TOP = 'rgba(122, 198, 240, 0.55)'
const WATER_BOTTOM = 'rgba(46, 128, 196, 0.7)'
const SAND = 'linear-gradient(180deg, #E9D29A 0%, #D2B26E 100%)'
const GLASS_EDGE = 'rgba(255,255,255,0.85)'
const WOOD = 'linear-gradient(90deg, #C99A5E 0%, #A9743C 100%)'
const LINE = '#8A6A4A'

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

/** The clothespin: two wooden prongs and a spring. Opens at the bottom when it lets go. */
const Peg: React.FC<{ open: boolean; reduce: boolean }> = ({ open, reduce }) => (
  <Box component="svg" viewBox="0 0 20 50" sx={{ width: '100%', height: '100%', display: 'block', overflow: 'visible' }}>
    {[
      { x: 1.5, turn: 11, fill: '#D9AE73' },
      { x: 10.5, turn: -11, fill: '#C79457' },
    ].map((p) => (
      <Box
        key={p.x}
        component="rect"
        x={p.x}
        y={0}
        width={8}
        height={50}
        rx={3.5}
        fill={p.fill}
        stroke="#8A5E2E"
        strokeWidth={1}
        sx={{
          transformBox: 'view-box',
          transformOrigin: '10px 18px',
          transform: open ? `rotate(${p.turn}deg)` : 'none',
          transition: reduce ? 'none' : 'transform 140ms cubic-bezier(0.2, 0.8, 0.3, 1)',
        }}
      />
    ))}
    <circle cx={10} cy={18} r={4.2} fill="#B8BEC6" stroke="#6E747C" strokeWidth={1} />
  </Box>
)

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
      {/* The clothesline: two posts standing on the tub's rim, a line slightly sagging between them. */}
      {[0, 1].map((k) => (
        <Box
          key={`post-${k}`}
          aria-hidden
          sx={{ position: 'absolute', [k ? 'right' : 'left']: '2px', top: `${g.lineY - 6}px`, width: '10px', height: `${g.glassTop - g.lineY + 10}px`, borderRadius: '5px', background: WOOD, boxShadow: '0 2px 4px rgba(80,40,0,0.25)' }}
        />
      ))}
      <Box component="svg" aria-hidden viewBox={`0 0 ${w} ${h}`} sx={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none' }}>
        <path d={`M 7 ${g.lineY} Q ${w / 2} ${g.lineY + h * 0.02} ${w - 7} ${g.lineY}`} fill="none" stroke={LINE} strokeWidth={3} strokeLinecap="round" />
      </Box>

      {/* The glass tub: back water and sand behind the objects. */}
      <Box
        sx={{
          position: 'absolute',
          left: 0,
          right: 0,
          top: `${g.glassTop}px`,
          bottom: 0,
          borderRadius: '10px 10px 28px 28px',
          border: `4px solid ${GLASS_EDGE}`,
          background: 'rgba(255,255,255,0.28)',
          boxShadow: '0 10px 24px rgba(0,0,0,0.18)',
          overflow: 'hidden',
        }}
      >
        <Box sx={{ position: 'absolute', left: 0, right: 0, top: `${g.surface - g.glassTop - 4}px`, bottom: 0, background: `linear-gradient(180deg, ${WATER_TOP} 0%, ${WATER_BOTTOM} 100%)` }} />
        <Box sx={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: `${h - g.sandTop}px`, background: SAND }} />
      </Box>

      {/* The objects. Each is its own layer, swung in about its peg on arrival (one-shot), then still. */}
      {pieces.map((p) => {
        const cx = g.lanes[p.lane]
        const restTop = poseTop(p.floats, g, p.ink, p.sunk)
        const hangTop = hangPoseTop(g, p.ink)
        const top = p.state === 'hang' ? hangTop : restTop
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
                ['--surf' as string]: `${g.surface - s * 0.55 - restTop}px`,
                ['--s' as string]: `${s}px`,
              }}
              sx={{
                position: 'absolute',
                left: `${cx - s / 2}px`,
                top: `${top}px`,
                width: `${s}px`,
                height: `${s}px`,
                // Per-segment easing, as things really move (film review 2026-12-20): the fall ACCELERATES
                // (gravity), the water BRAKES it, a floater bobs back up and settles in shrinking swings; a
                // sinker glides down slower and slower and lands softly on the sand.
                '@keyframes flyderFloat': {
                  '0%': { transform: 'translateY(var(--from))', animationTimingFunction: 'cubic-bezier(0.55, 0, 1, 0.45)' },
                  '34%': { transform: 'translateY(0)', animationTimingFunction: 'cubic-bezier(0, 0.55, 0.45, 1)' },
                  '50%': { transform: 'translateY(calc(var(--s) * 0.22))', animationTimingFunction: 'cubic-bezier(0.45, 0, 0.55, 1)' },
                  '68%': { transform: 'translateY(calc(var(--s) * -0.07))', animationTimingFunction: 'cubic-bezier(0.45, 0, 0.55, 1)' },
                  '84%': { transform: 'translateY(calc(var(--s) * 0.03))', animationTimingFunction: 'cubic-bezier(0.45, 0, 0.55, 1)' },
                  '100%': { transform: 'translateY(0)' },
                },
                '@keyframes flyderSink': {
                  '0%': { transform: 'translateY(var(--from))', animationTimingFunction: 'cubic-bezier(0.55, 0, 1, 0.45)' },
                  '34%': { transform: 'translateY(var(--surf))', animationTimingFunction: 'cubic-bezier(0.2, 0.6, 0.35, 1)' },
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
        <Box sx={{ position: 'absolute', left: `${(icon - ball) / 2}px`, top: `${ballTop}px`, width: `${ball}px`, height: `${ball}px`, borderRadius: '50%', background: 'radial-gradient(circle at 35% 30%, #FFF4DC 0%, #E3C38E 55%, #B58E57 100%)', boxShadow: '0 2px 4px rgba(0,0,0,0.2)' }} />
        <Box aria-hidden sx={{ position: 'absolute', left: 0, right: 0, top: `${surface}px`, bottom: `${sand}px`, background: 'linear-gradient(180deg, rgba(110,190,236,0.42) 0%, rgba(40,120,190,0.38) 100%)' }} />
        <Box component="svg" viewBox="0 0 100 10" preserveAspectRatio="none" sx={{ position: 'absolute', left: 0, width: '100%', top: `${surface - 4}px`, height: '8px' }}>
          <path d="M0 5 Q 6.25 0 12.5 5 T 25 5 T 37.5 5 T 50 5 T 62.5 5 T 75 5 T 87.5 5 T 100 5" fill="none" stroke="rgba(255,255,255,0.95)" strokeWidth="2.4" vectorEffect="non-scaling-stroke" />
        </Box>
      </Box>
      <ZoneHint glowing={glowing} reduce={reduce} radius="26px" />
    </Box>
  )
}
