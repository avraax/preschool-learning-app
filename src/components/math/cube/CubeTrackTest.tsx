import React, { useEffect, useRef, useState } from 'react'
import { Box } from '@mui/material'
import { CUBE_LOOK, FACES, type Face } from '../../../config/cube/cubeColors'
import { captureExcludeProps } from '../../../services/captureExclude'
import { CubeScreen } from './CubeScreen'
import { FACELETS, NORMAL, tangentPair, type CubeState, type Vec } from './cubeModel'
import { ribbon } from './cubeView'
import { WHOLE, openCubeCamera, type CubeCamera } from './scan/cubeCamera'
import { placeOf, sightsOf, toPicture, turnBy } from './scan/cubePose'
import { CubeTracker, type Tracked } from './scan/cubeTracker'
import type { Light } from './scan/facelets'

// DEV ONLY (`/math/terning/egen?sporing=1`, after a scan): the tracker on a real cube, with what it believes drawn
// on top. It exists to answer one question with the owner's cube before Kamera is rebuilt on it (PRD §4.7).

const PAUSE_MS = 30

const CubeTrackTest: React.FC<{ cube: CubeState; palette?: Readonly<Record<Face, Light>>; onBack: () => void }> = ({ cube, palette, onBack }) => {
  const video = useRef<HTMLVideoElement>(null), layer = useRef<SVGSVGElement>(null), note = useRef<HTMLDivElement>(null)
  const [tracker] = useState(() => new CubeTracker(cube, palette))
  useEffect(() => {
    let camera: CubeCamera | null = null, gone = false, timer: ReturnType<typeof setTimeout> | undefined
    const look = () => {
      const began = performance.now(), px = camera?.grabWhole()
      if (px) {
        const seen = tracker.feed(px, began)
        layer.current!.innerHTML = seen ? drawn(seen) : ''
        const { why } = tracker
        note.current!.textContent = seen ? `Fundet: ${seen.matched} af ${seen.visible}` : 'Leder…'
        note.current!.dataset.cubeTrack = JSON.stringify({ found: seen && { fit: Math.round(seen.fit * 100), m: seen.matched, v: seen.visible, z: Math.round(seen.pose.t[2] * 10) / 10, r: seen.pose.r.map((v) => Math.round(v * 100) / 100) }, ...why })
      }
      timer = setTimeout(look, PAUSE_MS)
    }
    openCubeCamera(video.current!, onBack).then((c) => { if (gone) c.stop(); else { camera = c; look() } }, (err) => { if (!gone) { console.warn('[Professorterning] camera', err); onBack() } })
    return () => { gone = true; clearTimeout(timer); camera?.stop() }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  return (
    <CubeScreen title="Sporing (test)" onBack={onBack} controls={<Box ref={note} sx={{ background: '#FFFFFF', borderRadius: '12px', p: 1.5, fontWeight: 700 }}>Leder…</Box>}>
      <Box sx={{ position: 'absolute', inset: 0, containerType: 'size', display: 'grid', placeItems: 'center' }}>
        <Box {...captureExcludeProps} data-cube-camera sx={{ position: 'relative', width: 'min(100cqw, 133.3cqh)', aspectRatio: '4 / 3', borderRadius: '20px', overflow: 'hidden', background: CUBE_LOOK.body, transform: 'scaleX(-1)' }}>
          <video ref={video} muted playsInline autoPlay style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
          <Box component="svg" ref={layer} viewBox={`0 0 ${WHOLE.width} ${WHOLE.height}`} sx={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }} />
        </Box>
      </Box>
    </CubeScreen>
  )
}

/** Each sticker it sees, and one arrow lying on the side that is seen best. */
function drawn({ pose, lens }: Tracked): string {
  const path = (points: readonly Vec[]) => `M${points.map((p) => { const q = toPicture(lens, placeOf(pose, p)); return `${q.x.toFixed(1)} ${q.y.toFixed(1)}` }).join('L')}Z`
  const sights = sightsOf(pose, lens)
  const cells = sights.map(({ index }) => {
    const f = FACELETS[index], [a, b] = tangentPair(f.face)
    return `<path d="${path([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => [0, 1, 2].map((d) => f.pos[d] + f.normal[d] * 0.5 + a[d] * i * 0.4 + b[d] * j * 0.4) as unknown as Vec))}" fill="none" stroke="#fff" stroke-width="0.9"/>`
  })
  const best = sights.reduce((a, s) => (s.facing > a.facing ? s : a)), side = FACES[Math.floor(best.index / 9)]
  const top = tangentPair(side).flatMap((v): Vec[] => [v, [-v[0], -v[1], -v[2]]]).reduce((a, v) => (turnBy(pose.r, v)[1] < turnBy(pose.r, a)[1] ? v : a), tangentPair(side)[0])
  return `${cells.join('')}<path data-side="${side}${NORMAL[side].join('')}" d="${path(ribbon(side, 1, top, 'hint').edge)}" fill="${CUBE_LOOK.arrow}" stroke="#fff" stroke-width="1.4" stroke-linejoin="round"/>`
}

export default CubeTrackTest
