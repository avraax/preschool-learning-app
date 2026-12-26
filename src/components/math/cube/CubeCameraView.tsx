import React, { useEffect, useRef } from 'react'
import { Box } from '@mui/material'
import { CUBE_LOOK } from '../../../config/cube/cubeColors'
import { captureExcludeProps } from '../../../services/captureExclude'
import { GUIDE, openCubeCamera, type CubeCamera } from './scan/cubeCamera'
import type { Pixels } from './scan/facelets'

// The child and the cube, as in a mirror — only the PREVIEW is mirrored (CSS); the pictures that are read
// are not, or every side would be impossible. The square is where the cube goes.
//
// `captureExcludeProps`: a feedback report carries a screenshot, and a child's face must never be in it.

/** Eight looks a second: plenty for a hand holding still, and light on the iPad. */
const LOOK_MS = 120

export interface CubeCameraViewProps {
  /** Return whether a cube is in the square (the frame lights up). */
  onFrame: (px: Pixels, now: number) => boolean
  /** Refused, missing, or taken by another app. */
  onProblem: () => void
}

const CubeCameraView: React.FC<CubeCameraViewProps> = ({ onFrame, onProblem }) => {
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
    const look = () => {
      const px = camera?.grab()
      if (px) frame.current?.toggleAttribute('data-cube-seen', live.current.onFrame(px, performance.now()))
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
      <Box
        ref={frame}
        sx={{
          position: 'absolute', inset: `${(1 - GUIDE) * 50}%`, borderRadius: '10%',
          border: `4px dashed ${CUBE_LOOK.arrowCasing}`, boxShadow: '0 0 0 999px rgba(0,0,0,0.28)',
          '&[data-cube-seen]': { borderStyle: 'solid', borderColor: CUBE_LOOK.arrow },
        }}
      />
    </Box>
  )
}

export default CubeCameraView
