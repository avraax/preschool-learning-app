import React, { useEffect, useRef } from 'react'
import { Check } from 'lucide-react'
import { Box } from '@mui/material'
import { CUBE_COLORS, CUBE_LOOK, type Face } from '../../../config/cube/cubeColors'
import { captureExcludeProps } from '../../../services/captureExclude'
import { GUIDE, ROOM, openCubeCamera, type CubeCamera } from './scan/cubeCamera'
import type { Pixels } from './scan/facelets'

// The child and the cube, as in a mirror — only the PREVIEW is mirrored (CSS); the pictures that are read
// are not, or every side would be impossible. The square is where the cube goes.
//
// `captureExcludeProps`: a feedback report carries a screenshot, and a child's face must never be in it.

/** Eight looks a second: plenty for a hand holding still, and light on the iPad. */
const LOOK_MS = 120

/** In parts of the picture that was read; which stickers are certain. */
export interface SeenCube { x: number; y: number; size: number; lit: readonly boolean[]; done?: boolean }

export interface CubeCameraViewProps {
  /** Return whether a cube is in the square (it lights up), or where it is, for the square to go there. */
  onFrame: (px: Pixels, now: number) => boolean | SeenCube | null
  /** The side asked for (its middle is shown), and what must point up. Left out where any look will do. */
  wanted?: { side: Face; up?: Face } | null
  /** Refused, missing, or taken by another app. */
  onProblem: () => void
}

const CubeCameraView: React.FC<CubeCameraViewProps> = ({ onFrame, wanted, onProblem }) => {
  const video = useRef<HTMLVideoElement>(null)
  const frame = useRef<HTMLDivElement>(null)
  const live = useRef({ onFrame, onProblem })
  live.current = { onFrame, onProblem }

  useEffect(() => {
    let camera: CubeCamera | null = null
    let timer: ReturnType<typeof setTimeout> | null = null
    // Every opening has a number: one that is answered after the screen is gone closes itself.
    let turn = 0
    const close = () => {
      turn++
      if (timer) clearTimeout(timer)
      timer = null
      camera?.stop()
      camera = null
    }
    /** Eight times a second, so past React. */
    const draw = (seen: boolean | SeenCube | null) => {
      const el = frame.current
      if (!el) return
      el.toggleAttribute('data-cube-seen', !!seen)
      if (typeof seen === 'boolean') return
      el.toggleAttribute('data-cube-done', !!seen?.done)
      const part = GUIDE * ROOM, edge = (1 - part) / 2, pc = (v: number) => `${v * 100}%`
      el.style.left = seen ? pc(edge + seen.x * part) : ''
      el.style.top = seen ? pc(edge + seen.y * part) : ''
      el.style.width = seen ? pc(seen.size * part) : ''
      el.querySelectorAll('[data-cube-cell]').forEach((c, i) => c.toggleAttribute('data-cube-lit', !!seen?.lit[i]))
    }
    const look = () => {
      const px = camera?.grab()
      if (px) draw(live.current.onFrame(px, performance.now()))
      timer = setTimeout(look, LOOK_MS)
    }
    const open = () => {
      if (!video.current || document.hidden) return
      const mine = ++turn
      openCubeCamera(video.current, () => { if (mine === turn) { close(); live.current.onProblem() } }).then((c) => {
        if (mine !== turn) { c.stop(); return }
        camera = c
        look()
      }, (err) => {
        if (mine !== turn) return
        console.warn('[Professorterning] camera', (err as Error)?.name)
        live.current.onProblem()
      })
    }
    const onVisible = () => (document.hidden ? close() : open())
    open()
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      document.removeEventListener('visibilitychange', onVisible)
      close()
    }
  }, [])

  return (
    <Box
      {...captureExcludeProps}
      data-cube-camera
      sx={{ position: 'relative', width: '100%', aspectRatio: '1', borderRadius: '20px', overflow: 'hidden', background: CUBE_LOOK.body }}
    >
      <video ref={video} muted playsInline autoPlay style={{ width: '100%', height: '100%', objectFit: 'cover', transform: 'scaleX(-1)', display: 'block' }} />
      {/* Mirrored like the picture under it, so the square can be laid where the reader found the cube. */}
      <Box sx={{ position: 'absolute', inset: 0, transform: 'scaleX(-1)' }}>
        <Box
          ref={frame}
          data-cube-ask={wanted ? '' : undefined}
          sx={{
            position: 'absolute', left: `${(1 - GUIDE) * 50}%`, top: `${(1 - GUIDE) * 50}%`, width: `${GUIDE * 100}%`, aspectRatio: '1', borderRadius: '10%',
            outline: `2px dashed ${CUBE_LOOK.arrowCasing}`, boxShadow: '0 0 0 999px rgba(0,0,0,0.28)', display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)',
            '&[data-cube-seen]': { outline: `2px solid ${CUBE_LOOK.arrowCasing}`, boxShadow: `0 0 18px 3px ${CUBE_LOOK.arrow}, 0 0 0 999px rgba(0,0,0,0.28)` },
          }}
        >
          {wanted !== undefined && Array.from({ length: 9 }, (_, i) => (
            <Box
              key={i}
              data-cube-cell
              sx={{
                m: '8%', borderRadius: '20%', border: `2px solid ${CUBE_LOOK.arrowCasing}`, opacity: 0.4, transition: 'opacity 200ms ease-out',
                background: i === 4 && wanted ? CUBE_COLORS[wanted.side].hex : 'transparent',
                ...(i === 4 && { opacity: 1, '[data-cube-ask]:not([data-cube-seen]) &': { animation: 'cubeAsk 1.4s ease-in-out infinite' }, '@keyframes cubeAsk': { '50%': { transform: 'scale(1.16)' } } }),
                // On a cube the stickers speak for themselves.
                '[data-cube-seen] &': { background: 'transparent', opacity: 0.3 },
                '[data-cube-seen] &[data-cube-lit]': { boxShadow: `0 0 10px 2px ${CUBE_LOOK.arrow}, inset 0 0 8px ${CUBE_LOOK.arrow}`, opacity: 1 },
              }}
            />
          ))}
          {wanted !== undefined && (
            <Box data-cube-tick sx={{ position: 'absolute', inset: 0, display: 'none', alignItems: 'center', justifyContent: 'center', transform: 'scaleX(-1)', '[data-cube-done] &': { display: 'flex' } }}>
              <Box sx={{ width: '36%', aspectRatio: '1', borderRadius: '50%', background: CUBE_LOOK.arrow, color: CUBE_LOOK.arrowCasing, border: `2px solid ${CUBE_LOOK.arrowCasing}`, boxShadow: `0 0 18px 3px ${CUBE_LOOK.arrow}`, display: 'grid', placeItems: 'center', '& svg': { width: '66%', height: '66%' } }}>
                <Check strokeWidth={3} />
              </Box>
            </Box>
          )}
          {wanted?.up && <Box data-cube-up sx={{ position: 'absolute', left: '8%', right: '8%', bottom: '104%', height: '14%', borderRadius: '12px', background: CUBE_COLORS[wanted.up].hex, border: `3px solid ${CUBE_LOOK.body}` }} />}
        </Box>
      </Box>
    </Box>
  )
}

export default CubeCameraView
