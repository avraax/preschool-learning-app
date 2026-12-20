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
import { StepCue, ZoneHint } from '../sort/ZoneHint'
import { OVER_RING, shakeSx } from '../sort/zoneFeedback'
import { TEST_MS, TEST_MS_REDUCED, TUB_SAND, TUB_SURFACE, poseTop, type InkV } from './waterGeometry'

const WATER_TOP = 'rgba(122, 198, 240, 0.55)'
const WATER_BOTTOM = 'rgba(46, 128, 196, 0.7)'
const SAND = 'linear-gradient(180deg, #E9D29A 0%, #D2B26E 100%)'
const GLASS_EDGE = 'rgba(255,255,255,0.85)'

export interface TestAnim {
  /** The object's picture and whether it floats — the fall is drawn from these, never from a guess. */
  src: string
  floats: boolean
  /** The object's measured ink, so it rests ON the sand / sits IN the surface. */
  ink: InkV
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
  /** The riding object's measured ink. */
  riderInk: InkV
  /** The test now playing (the draggable is hidden under it until it ends). */
  test: TestAnim | null
  over: boolean
  glowing: boolean
  shake: boolean
  reduce: boolean
  /** The step cue (where the next move goes), and its replay counter. */
  cue?: { on: boolean; n: number }
}> = ({ w, h, s, riders, riderFloats, riderInk, test, over, glowing, shake, reduce, cue }) => {
  const surface = h * TUB_SURFACE
  const left = (w - s) / 2
  const finalTop = test ? poseTop(test.floats, h, s, test.ink) : 0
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
          sx={{ position: 'absolute', left: `${left}px`, top: `${poseTop(riderFloats, h, s, riderInk)}px`, width: `${s}px`, height: `${s}px`, visibility: test ? 'hidden' : 'visible', zIndex: 1 }}
        >
          {riders}
        </Box>
      )}

      {/* The splash: a few drops jumping out where it hits the water (one-shot). */}
      {test && !reduce && (
        <Box key={`drops-${test.n}`} aria-hidden sx={{ position: 'absolute', left: `${w / 2}px`, top: `${surface}px`, width: 0, height: 0, zIndex: 3, pointerEvents: 'none' }}>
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
                animation: `tubDrop 620ms linear ${TEST_MS * 0.33}ms both`,
              }}
            />
          ))}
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
            // Per-segment easing, as things really move (film review 2026-12-20): the fall ACCELERATES
            // (gravity), the water BRAKES it, a floater bobs back up and settles in shrinking swings; a
            // sinker glides down slower and slower and lands softly on the sand.
            '@keyframes flyderFloat': {
              '0%': { transform: 'translateY(var(--from))', animationTimingFunction: 'cubic-bezier(0.55, 0, 1, 0.45)' },
              '34%': { transform: 'translateY(0)', animationTimingFunction: 'cubic-bezier(0, 0.55, 0.45, 1)' },
              '50%': { transform: 'translateY(calc(var(--s) * 0.26))', animationTimingFunction: 'cubic-bezier(0.45, 0, 0.55, 1)' },
              '68%': { transform: 'translateY(calc(var(--s) * -0.08))', animationTimingFunction: 'cubic-bezier(0.45, 0, 0.55, 1)' },
              '84%': { transform: 'translateY(calc(var(--s) * 0.035))', animationTimingFunction: 'cubic-bezier(0.45, 0, 0.55, 1)' },
              '100%': { transform: 'translateY(0)' },
            },
            '@keyframes flyderSink': {
              '0%': { transform: 'translateY(var(--from))', animationTimingFunction: 'cubic-bezier(0.55, 0, 1, 0.45)' },
              '30%': { transform: 'translateY(var(--surf))', animationTimingFunction: 'cubic-bezier(0.2, 0.6, 0.35, 1)' },
              '100%': { transform: 'translateY(0)' },
            },
            '@keyframes flyderFade': { from: { opacity: 0 }, to: { opacity: 1 } },
            animation: reduce
              ? `flyderFade ${TEST_MS_REDUCED}ms ease-out both`
              : `${test.floats ? 'flyderFloat' : 'flyderSink'} ${TEST_MS}ms linear both`,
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
            {/* Two rings spreading from where it hit, a moment apart. */}
            {[0, 1].map((k) => (
              <Box
                key={`ring-${k}`}
                sx={{
                  position: 'absolute',
                  left: `${w / 2 - s * 0.7}px`,
                  top: `${-s * 0.12}px`,
                  width: `${s * 1.4}px`,
                  height: `${s * 0.24}px`,
                  borderRadius: '50%',
                  border: '4px solid rgba(255,255,255,0.95)',
                  opacity: 0,
                  // Every delayed one-shot starts INVISIBLE (fill 'both' shows the 0% frame during the delay — the
                  // film showed bubbles and drops waiting in the water before the object hit it).
                  '@keyframes tubRipple': { '0%': { transform: 'scale(0.35)', opacity: 0 }, '4%': { transform: 'scale(0.4)', opacity: 1 }, '100%': { transform: 'scale(1.7)', opacity: 0 } },
                  animation: `tubRipple 800ms ease-out ${TEST_MS * 0.33 + k * 180}ms both`,
                }}
              />
            ))}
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
                      '0%': { transform: 'translateY(0)', opacity: 0 },
                      '6%': { transform: 'translateY(0)', opacity: 0.9 },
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
      {cue && <StepCue on={cue.on} n={cue.n} reduce={reduce} radius="14px 14px 32px 32px" />}
    </Box>
  )
}

/**
 * An ANSWER CARD ("flyder" / "synker") — redesigned after the UI/UX research (2026-12-20): the place you
 * PREDICT must look nothing like the place you TEST (the shelves used to be little water tanks, so three
 * tanks sat side by side and a guessed object half-under the "flyder" water looked like a result).
 *   • a picture badge on top: the concept as an icon — a plain round shape riding a wave, or resting on
 *     the sand under water. Pictures, not words (pre-readers); never the active object (§5).
 *   • a DRY wooden ledge below: a guessed or shelved object stands on it, out of the water.
 * The card's frame colour tells the two apart at a glance (light sky / deep sea).
 */
export const ShelfCard: React.FC<{
  shelf: 'flyder' | 'synker'
  w: number
  h: number
  /** The object size on the ledge. */
  s: number
  /** What stands on the ledge: a placed object (PlacedItem) or the guessed draggable. */
  content: React.ReactNode | null
  over: boolean
  glowing: boolean
  shake: boolean
  reduce: boolean
  /** The step cue (where the next move goes), and its replay counter. */
  cue?: { on: boolean; n: number }
  /** The standing object's measured ink bottom, so it stands ON the ledge. */
  inkBottom?: number
}> = ({ shelf, w, h, s, content, over, glowing, shake, reduce, cue, inkBottom = 0.94 }) => {
  const floats = shelf === 'flyder'
  const frame = floats ? '#4FC3F7' : '#1E5AA8'
  const ledgeH = Math.max(10, h * 0.05)
  const ledgeTop = h - ledgeH - h * 0.06
  const pad = Math.max(8, h * 0.05)
  const icon = Math.max(40, Math.min(w * 0.7, ledgeTop - s - pad * 2.2))
  // The badge's own little scene, in its square.
  const surface = icon * (floats ? 0.5 : 0.22)
  const sand = icon * 0.16
  const ball = icon * 0.3
  const ballTop = floats ? surface - ball * 0.55 : icon - sand - ball * 0.92
  return (
    <Box data-shelf={shelf} data-glow={glowing ? 'on' : undefined} sx={[{ position: 'relative', width: `${w}px`, height: `${h}px`, m: 'auto' }, shakeSx(shake, reduce)]}>
      <Box
        sx={{
          position: 'absolute',
          inset: 0,
          borderRadius: '22px',
          background: 'rgba(255,255,255,0.94)',
          border: `5px solid ${frame}`,
          boxSizing: 'border-box',
          boxShadow: over ? `${OVER_RING}, 0 8px 18px rgba(0,0,0,0.16)` : '0 8px 18px rgba(0,0,0,0.16)',
        }}
      />
      {/* The picture badge: the concept, as an icon. */}
      <Box
        data-shelf-marker
        sx={{ position: 'absolute', left: `${(w - icon) / 2}px`, top: `${pad}px`, width: `${icon}px`, height: `${icon}px`, borderRadius: '50%', overflow: 'hidden', border: `3px solid ${frame}`, boxSizing: 'border-box', background: '#F4FAFF' }}
      >
        <Box sx={{ position: 'absolute', left: 0, right: 0, top: `${surface}px`, bottom: 0, background: `linear-gradient(180deg, ${WATER_TOP} 0%, ${WATER_BOTTOM} 100%)` }} />
        <Box sx={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: `${sand}px`, background: SAND }} />
        <Box sx={{ position: 'absolute', left: `${(icon - ball) / 2}px`, top: `${ballTop}px`, width: `${ball}px`, height: `${ball}px`, borderRadius: '50%', background: 'radial-gradient(circle at 35% 30%, #FFF4DC 0%, #E3C38E 55%, #B58E57 100%)', boxShadow: '0 2px 4px rgba(0,0,0,0.2)' }} />
        <Box aria-hidden sx={{ position: 'absolute', left: 0, right: 0, top: `${surface}px`, bottom: `${sand}px`, background: 'linear-gradient(180deg, rgba(110,190,236,0.42) 0%, rgba(40,120,190,0.38) 100%)' }} />
        <Box component="svg" viewBox="0 0 100 10" preserveAspectRatio="none" sx={{ position: 'absolute', left: 0, width: '100%', top: `${surface - 4}px`, height: '8px' }}>
          <path d="M0 5 Q 6.25 0 12.5 5 T 25 5 T 37.5 5 T 50 5 T 62.5 5 T 75 5 T 87.5 5 T 100 5" fill="none" stroke="rgba(255,255,255,0.95)" strokeWidth="2.4" vectorEffect="non-scaling-stroke" />
        </Box>
      </Box>
      {/* The dry wooden ledge the object stands on. */}
      <Box sx={{ position: 'absolute', left: `${w * 0.1}px`, right: `${w * 0.1}px`, top: `${ledgeTop}px`, height: `${ledgeH}px`, borderRadius: `${ledgeH / 2}px`, background: 'linear-gradient(180deg, #D7A86E 0%, #A9743C 100%)', boxShadow: '0 3px 5px rgba(80,40,0,0.3)' }} />
      {content && (
        <Box data-shelf-object sx={{ position: 'absolute', left: `${(w - s) / 2}px`, top: `${ledgeTop - s * inkBottom + 2}px`, width: `${s}px`, height: `${s}px`, zIndex: 1 }}>
          {content}
        </Box>
      )}
      <ZoneHint glowing={glowing} reduce={reduce} radius="22px" />
      {cue && <StepCue on={cue.on} n={cue.n} reduce={reduce} radius="26px" />}
    </Box>
  )
}
