// Synker eller flyder?'s two pictures (Natur PRD-03 §2.1, §4.4): the clear tub of water the test happens
// in, and the two shelves. Drawn by us (vector/CSS, themed by nothing but water and sand), not painted:
// a clear glass tub rendered on the green screen can't be keyed (W0 brief part 2), and the object has to
// visibly sink INSIDE it.
//
// Rules this file keeps:
//   • The water surface is STILL at rest (a looping shimmer measured 25–72 ms/s of recalc at 6× — see
//     the surface line below). The test's splash, ripple and bubbles are one-shot keyframes (§4.4).
//   • The object the child moves is a draggable; it is NEVER under a transform. Its pose in the water is
//     a left/top position; the test's fall is a SEPARATE picture (a sibling layer) that plays and then
//     hands over to the draggable at the same place (drag-and-drop.md: WebKit drifts a dragged node
//     whose ancestor carries any transform).
//   • A marker never shows the active object (§5): the shelves carry a plain round shape, not a picture.
import React from 'react'
import { Box } from '@mui/material'
import { ItemImg } from '../sort/NaturSortScreen'
import { ZoneHint } from '../sort/ZoneHint'
import { OVER_RING, shakeSx } from '../sort/zoneFeedback'
import { TEST_MS, TEST_MS_REDUCED, TUB_SAND, TUB_SURFACE, poseTop } from './waterGeometry'

const WATER_TOP = 'rgba(122, 198, 240, 0.55)'
const WATER_BOTTOM = 'rgba(46, 128, 196, 0.7)'
const SAND = 'linear-gradient(180deg, #E9D29A 0%, #D2B26E 100%)'
const GLASS_EDGE = 'rgba(255,255,255,0.85)'

export interface TestAnim {
  /** The object's picture and whether it floats — the fall is drawn from these, never from a guess. */
  src: string
  floats: boolean
  /** Bumps per test, so a second test of the same object replays. */
  n: number
}

/** The tub zone: glass, water, sand, the shimmer — the object riding in it, and the test playing. */
export const WaterTub: React.FC<{
  w: number
  h: number
  /** The object size in the water. */
  s: number
  /** The draggable riding in the water (after a test), and whether it floats. */
  riders: React.ReactNode[]
  riderFloats: boolean | null
  /** The test now playing (the draggable is hidden under it until it ends). */
  test: TestAnim | null
  over: boolean
  glowing: boolean
  shake: boolean
  reduce: boolean
}> = ({ w, h, s, riders, riderFloats, test, over, glowing, shake, reduce }) => {
  const surface = h * TUB_SURFACE
  const left = (w - s) / 2
  const finalTop = test ? poseTop(test.floats, h, s) : 0
  return (
    <Box
      data-tub
      data-glow={glowing ? 'on' : undefined}
      sx={[{ position: 'relative', width: `${w}px`, height: `${h}px`, m: 'auto' }, shakeSx(shake, reduce)]}
    >
      {/* The glass tub: rounded at the bottom, an edge of light, the air above the water faintly tinted. */}
      <Box
        sx={{
          position: 'absolute',
          inset: 0,
          borderRadius: '10px 10px 28px 28px',
          border: `4px solid ${GLASS_EDGE}`,
          background: 'rgba(255,255,255,0.28)',
          boxShadow: over ? `${OVER_RING}, 0 10px 24px rgba(0,0,0,0.18)` : '0 10px 24px rgba(0,0,0,0.18)',
          overflow: 'hidden',
        }}
      >
        {/* Back water + sand (behind the object). */}
        <Box sx={{ position: 'absolute', left: 0, right: 0, top: `${surface}px`, bottom: 0, background: `linear-gradient(180deg, ${WATER_TOP} 0%, ${WATER_BOTTOM} 100%)` }} />
        <Box sx={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: `${h * TUB_SAND}px`, background: SAND }} />
      </Box>

      {/* The object in the water (a draggable), at its pose — hidden while the test plays over it. */}
      {riders.length > 0 && riderFloats !== null && (
        <Box
          data-tub-rider={riderFloats ? 'flyder' : 'synker'}
          sx={{ position: 'absolute', left: `${left}px`, top: `${poseTop(riderFloats, h, s)}px`, width: `${s}px`, height: `${s}px`, visibility: test ? 'hidden' : 'visible', zIndex: 1 }}
        >
          {riders}
        </Box>
      )}

      {/* The test: a separate picture that falls and settles, then hands over to the draggable. */}
      {test && (
        <Box
          key={test.n}
          data-test-anim={test.floats ? 'flyder' : 'synker'}
          style={{ ['--from' as string]: `${-(finalTop + s * 1.1)}px`, ['--surf' as string]: `${surface - s * 0.55 - finalTop}px`, ['--s' as string]: `${s}px` }}
          sx={{
            position: 'absolute',
            left: `${left}px`,
            top: `${finalTop}px`,
            width: `${s}px`,
            height: `${s}px`,
            pointerEvents: 'none',
            zIndex: 1,
            '@keyframes flyderFloat': {
              '0%': { transform: 'translateY(var(--from))' },
              '48%': { transform: 'translateY(calc(var(--s) * 0.24))' },
              '66%': { transform: 'translateY(calc(var(--s) * -0.09))' },
              '82%': { transform: 'translateY(calc(var(--s) * 0.04))' },
              '100%': { transform: 'translateY(0)' },
            },
            '@keyframes flyderSink': {
              '0%': { transform: 'translateY(var(--from))' },
              '32%': { transform: 'translateY(var(--surf))' },
              '100%': { transform: 'translateY(0)' },
            },
            '@keyframes flyderFade': { from: { opacity: 0 }, to: { opacity: 1 } },
            animation: reduce
              ? `flyderFade ${TEST_MS_REDUCED}ms ease-out both`
              : `${test.floats ? 'flyderFloat' : 'flyderSink'} ${TEST_MS}ms cubic-bezier(0.33, 0, 0.67, 1) both`,
          }}
        >
          <ItemImg src={test.src} alt="" size="100%" />
        </Box>
      )}

      {/* Front water: tints whatever is under the surface, so a floating object sits half IN the water. */}
      <Box
        aria-hidden
        sx={{
          position: 'absolute',
          left: '4px',
          right: '4px',
          top: `${surface}px`,
          // Stops at the sand, so the sand keeps its own colour.
          bottom: `${h * TUB_SAND}px`,
          background: 'linear-gradient(180deg, rgba(110,190,236,0.42) 0%, rgba(40,120,190,0.38) 100%)',
          pointerEvents: 'none',
          overflow: 'hidden',
          zIndex: 2,
        }}
      >
        {/* The surface's light line — STILL, on purpose. The PRD asked for one CSS shimmer; measured with
            perf.mjs at 6× throttle (2026-12-20) a drifting translateX band cost 25–72 ms/s of style recalc
            and an opacity-only breath ~40 ms/s, against 0 with the line still. The A10X floor wins. */}
        <Box
          sx={[
            {
              position: 'absolute',
              top: 0,
              left: '8%',
              right: '8%',
              height: '5px',
              borderRadius: '3px',
              background: 'linear-gradient(90deg, rgba(255,255,255,0) 0%, rgba(255,255,255,0.9) 30%, rgba(255,255,255,0.9) 70%, rgba(255,255,255,0) 100%)',
            },
          ]}
        />
        {/* The test's one-shot splash ring and (sinking) bubbles. */}
        {test && !reduce && (
          <Box key={test.n} sx={{ position: 'absolute', inset: 0 }}>
            <Box
              sx={{
                position: 'absolute',
                left: `${w / 2 - s * 0.7}px`,
                top: `${-s * 0.12}px`,
                width: `${s * 1.4}px`,
                height: `${s * 0.24}px`,
                borderRadius: '50%',
                border: '3px solid rgba(255,255,255,0.9)',
                opacity: 0,
                '@keyframes tubRipple': { '0%': { transform: 'scale(0.3)', opacity: 0.9 }, '100%': { transform: 'scale(1.5)', opacity: 0 } },
                animation: `tubRipple 700ms ease-out ${TEST_MS * 0.28}ms both`,
              }}
            />
            {!test.floats &&
              [0, 1, 2, 3, 4].map((k) => (
                <Box
                  key={k}
                  sx={{
                    position: 'absolute',
                    left: `${w / 2 + (k - 2) * s * 0.14}px`,
                    top: `${h - h * TUB_SAND - surface - s * 0.6}px`,
                    width: `${8 + (k % 3) * 4}px`,
                    height: `${8 + (k % 3) * 4}px`,
                    borderRadius: '50%',
                    border: '2px solid rgba(255,255,255,0.9)',
                    opacity: 0,
                    '@keyframes tubBubble': {
                      '0%': { transform: 'translateY(0)', opacity: 0.9 },
                      '100%': { transform: `translateY(${-(h - h * TUB_SAND - surface - s * 0.4)}px)`, opacity: 0 },
                    },
                    animation: `tubBubble 900ms ease-out ${TEST_MS * 0.45 + k * 120}ms both`,
                  }}
                />
              ))}
          </Box>
        )}
      </Box>
      <ZoneHint glowing={glowing} reduce={reduce} radius="10px 10px 28px 28px" />
    </Box>
  )
}

/**
 * A shelf: a small picture of the result — a plain round shape riding a wave ("flyder") or resting on
 * the sand ("synker"). Pictures, not words (pre-readers). An object placed or guessed here is drawn in
 * the shelf's pose instead of the plain shape.
 */
export const ShelfCard: React.FC<{
  shelf: 'flyder' | 'synker'
  w: number
  h: number
  /** The object size on the shelf. */
  s: number
  /** What stands on the shelf: a placed object (PlacedItem) or the guessed draggable. */
  content: React.ReactNode | null
  over: boolean
  glowing: boolean
  shake: boolean
  reduce: boolean
}> = ({ shelf, w, h, s, content, over, glowing, shake, reduce }) => {
  const floats = shelf === 'flyder'
  const surface = h * (floats ? 0.56 : 0.24)
  const sand = h * 0.14
  const ball = Math.min(w, h) * 0.24
  const top = (size: number) => (floats ? surface - size * 0.55 : h - sand - size * 0.92)
  return (
    <Box
      data-shelf={shelf}
      data-glow={glowing ? 'on' : undefined}
      sx={[{ position: 'relative', width: `${w}px`, height: `${h}px`, m: 'auto' }, shakeSx(shake, reduce)]}
    >
      <Box
        sx={{
          position: 'absolute',
          inset: 0,
          borderRadius: '22px',
          background: 'rgba(255,255,255,0.9)',
          boxShadow: over ? `${OVER_RING}, 0 8px 18px rgba(0,0,0,0.16)` : '0 8px 18px rgba(0,0,0,0.16)',
          overflow: 'hidden',
        }}
      >
        <Box sx={{ position: 'absolute', left: 0, right: 0, top: `${surface}px`, bottom: 0, background: `linear-gradient(180deg, ${WATER_TOP} 0%, ${WATER_BOTTOM} 100%)` }} />
        <Box sx={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: `${sand}px`, background: SAND }} />
        {/* The wave line along the surface. */}
        <Box
          component="svg"
          viewBox="0 0 100 10"
          preserveAspectRatio="none"
          sx={{ position: 'absolute', left: 0, width: '100%', top: `${surface - 5}px`, height: '10px' }}
        >
          <path d="M0 5 Q 6.25 0 12.5 5 T 25 5 T 37.5 5 T 50 5 T 62.5 5 T 75 5 T 87.5 5 T 100 5" fill="none" stroke="rgba(255,255,255,0.95)" strokeWidth="2.4" vectorEffect="non-scaling-stroke" />
        </Box>
      </Box>
      {content ? (
        <Box data-shelf-object sx={{ position: 'absolute', left: `${(w - s) / 2}px`, top: `${top(s)}px`, width: `${s}px`, height: `${s}px`, zIndex: 1 }}>
          {content}
        </Box>
      ) : (
        // The plain marker shape — never the active object's picture.
        <Box
          data-shelf-marker
          sx={{ position: 'absolute', left: `${(w - ball) / 2}px`, top: `${top(ball)}px`, width: `${ball}px`, height: `${ball}px`, borderRadius: '50%', background: 'radial-gradient(circle at 35% 30%, #FFF4DC 0%, #E3C38E 55%, #B58E57 100%)', boxShadow: '0 3px 6px rgba(0,0,0,0.2)' }}
        />
      )}
      {/* The water's front: an object on the flyder shelf sits half IN the water. */}
      <Box aria-hidden sx={{ position: 'absolute', left: 0, right: 0, top: `${surface}px`, bottom: `${sand}px`, background: 'linear-gradient(180deg, rgba(110,190,236,0.38) 0%, rgba(40,120,190,0.34) 100%)', pointerEvents: 'none', zIndex: 2 }} />
      <ZoneHint glowing={glowing} reduce={reduce} radius="22px" />
    </Box>
  )
}
