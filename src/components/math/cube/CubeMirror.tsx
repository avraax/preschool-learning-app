import React, { useEffect, useRef } from 'react'
import { Box, useMediaQuery } from '@mui/material'
import { CUBE_LOOK } from '../../../config/cube/cubeColors'
import { captureExcludeProps } from '../../../services/captureExclude'
import { cameraPlace } from './cameraPlace'
import { TALL, WIDE, openCubeCamera, type CubeCamera, type Shape } from './scan/cubeCamera'
import { findBlobs, type Blob } from './scan/stickerBlobs'

// The child and the cube, as in a mirror, as large as the screen allows. Only the PREVIEW is mirrored (CSS), and
// what is drawn on it with it; the picture that is read is not, or every side would be impossible.
//
// `captureExcludeProps`: a feedback report carries a screenshot, and a child's face must never be in it.

/** Between two looks. A look itself takes a few milliseconds here and more on the iPad, so this is a pause, not a beat. */
const PAUSE_MS = 45

export interface CubeMirrorProps {
  /** The sticker-shaped spots of one picture; returns what to draw on it, as SVG in the picture's own measure. */
  onLook: (spots: readonly Blob[], now: number, shape: Shape) => string
  /** Refused, missing, or taken by another app. */
  onProblem: () => void
  children?: React.ReactNode
}

const CubeMirror: React.FC<CubeMirrorProps> = ({ onLook, onProblem, children }) => {
  const video = useRef<HTMLVideoElement>(null)
  const layer = useRef<SVGSVGElement>(null)
  // A phone held upright has little room beside the picture and much above it.
  const shape = useMediaQuery('(orientation: portrait)', { noSsr: true }) ? TALL : WIDE
  const live = useRef({ onLook, onProblem, shape })
  live.current = { onLook, onProblem, shape }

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
    const look = () => {
      const { shape: s } = live.current, px = camera?.grabWhole(s)
      if (px) {
        const now = performance.now(), spots = findBlobs(px)
        if (import.meta.env.DEV) note(spots, now)
        // Many times a second, so past React.
        const drawn = live.current.onLook(spots, now, s)
        if (layer.current && layer.current.innerHTML !== drawn) layer.current.innerHTML = drawn
        layer.current?.toggleAttribute('data-cube-seen', drawn !== '')
      }
      timer = setTimeout(look, PAUSE_MS)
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
    <Box sx={{ position: 'absolute', inset: 0, containerType: 'size', display: 'grid', placeItems: 'center' }}>
      <Box sx={{ ...cameraPlace(`min(100cqw - var(--cube-side), ${(100 * shape.width) / shape.height}cqh)`), aspectRatio: `${shape.width} / ${shape.height}` }}>
        <Box
          {...captureExcludeProps}
          data-cube-camera
          sx={{ position: 'absolute', inset: 0, borderRadius: '20px', overflow: 'hidden', background: CUBE_LOOK.body, transform: 'scaleX(-1)' }}
        >
          <video ref={video} muted playsInline autoPlay style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
          <Box component="svg" ref={layer} data-cube-layer viewBox={`0 0 ${shape.width} ${shape.height}`} sx={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }} />
        </Box>
        {children}
      </Box>
    </Box>
  )
}

/** DEV: for `cube-live-monitor.mjs`, which writes a real try down as numbers. Never a picture. */
function note(spots: readonly Blob[], now: number): void {
  const diary = (window as unknown as { __cubeTrack?: unknown[] }).__cubeTrack
  if (!diary) return
  diary.push({ at: Math.round(now), list: spots.map((b) => [b.x, b.y, b.area, b.xx, b.xy, b.yy].map((v) => Math.round(v * 10) / 10).concat(b.light.map((v) => Math.round(v * 1000) / 1000))) })
  if (diary.length > 400) diary.shift()
}

export default CubeMirror
