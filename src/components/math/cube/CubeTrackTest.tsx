import React, { useEffect, useRef, useState } from 'react'
import { RotateCw } from 'lucide-react'
import { Box } from '@mui/material'
import { CUBE_COLORS, CUBE_LOOK, FACES, type Face } from '../../../config/cube/cubeColors'
import { captureExcludeProps } from '../../../services/captureExclude'
import { cameraPlace } from './cameraPlace'
import { CubeButton, CubeScreen } from './CubeScreen'
import { FACELETS, tangentPair, type Vec } from './cubeModel'
import { ribbon } from './cubeView'
import { WHOLE, openCubeCamera, type CubeCamera } from './scan/cubeCamera'
import { CubeMapper, MAPPED_MARGIN, type Mapped } from './scan/cubeMapper'
import { placeOf, sightsOf, toPicture, turnBy } from './scan/cubePose'
import type { Light } from './scan/facelets'

// DEV ONLY (`/math/terning/egen?sporing=1`): getting to know a real cube by turning it round, and following it, with
// what the tracker believes drawn on top. It answers one question with the owner's cube before the scan and Kamera
// are rebuilt on it (PRD §4.7).

const PAUSE_MS = 25
const READ_MS = 500

const CubeTrackTest: React.FC<{ onBack: () => void }> = ({ onBack }) => {
  const video = useRef<HTMLVideoElement>(null), layer = useRef<SVGSVGElement>(null), net = useRef<SVGSVGElement>(null), note = useRef<HTMLDivElement>(null)
  const [mapper] = useState(() => new CubeMapper())
  const cube = useRef<string | null>(null)
  useEffect(() => {
    let camera: CubeCamera | null = null, gone = false, timer: ReturnType<typeof setTimeout> | undefined, readAt = 0
    const diary: unknown[] = ((window as unknown as { __cubeTrack?: unknown[] }).__cubeTrack = [])
    const look = () => {
      const now = performance.now(), px = camera?.grabWhole()
      if (px) {
        const seen = mapper.feed(px, now), { why } = mapper
        let margin: number | undefined
        if (!cube.current && mapper.count === 54 && now - readAt > READ_MS) {
          readAt = now
          const whole = mapper.read()
          margin = whole ? Math.round(whole.margin) : -1
          if (whole && whole.margin >= MAPPED_MARGIN) {
            const drawn: string[] = []
            whole.from.forEach((place, i) => { drawn[place] = whole.cube[i] })
            cube.current = drawn.join('')
          }
        }
        layer.current!.innerHTML = seen ? overlay(seen, mapper.known, cube.current !== null) : ''
        net.current!.innerHTML = plan(mapper, cube.current)
        note.current!.textContent = `${cube.current ? 'Hele terningen er læst' : `${mapper.count} af 54`} · ${seen ? 'fulgt' : 'leder'}`
        diary.push({
          at: Math.round(now), count: mapper.count, margin, cube: cube.current ?? undefined, ...why,
          pose: seen && [...seen.pose.r, ...seen.pose.t].map((v) => Math.round(v * 1000) / 1000), m: seen?.matched, v: seen?.visible, fit: seen && Math.round(seen.fit * 100), known: seen?.known,
          list: mapper.spots.map((b) => [b.x, b.y, b.area, b.xx, b.xy, b.yy].map((v) => Math.round(v * 10) / 10).concat(b.light.map((v) => Math.round(v * 1000) / 1000))),
        })
        if (diary.length > 400) diary.shift()
      }
      timer = setTimeout(look, PAUSE_MS)
    }
    openCubeCamera(video.current!, onBack).then((c) => { if (gone) c.stop(); else { camera = c; look() } }, (err) => { if (!gone) { console.warn('[Professorterning] camera', err); onBack() } })
    return () => { gone = true; clearTimeout(timer); camera?.stop() }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  return (
    <CubeScreen
      title="Sporing (test)"
      onBack={onBack}
      above={<Box ref={note} sx={{ background: '#FFFFFF', borderRadius: '12px', px: 2, py: 0.75, fontWeight: 700 }}>…</Box>}
      controls={
        <>
          <Box component="svg" ref={net} viewBox="0 0 13 10" sx={{ width: '100%', background: '#FFFFFF', borderRadius: '12px', p: 1 }} />
          <CubeButton dataId="reset" label="Forfra" icon={<RotateCw size={24} />} onPress={() => { mapper.reset(); cube.current = null }} />
        </>
      }
    >
      <Box sx={{ position: 'absolute', inset: 0, containerType: 'size', display: 'grid', placeItems: 'center' }}>
        <Box {...captureExcludeProps} data-cube-camera sx={{ ...cameraPlace('min(100cqw - var(--cube-side), 133.3cqh)'), aspectRatio: '4 / 3', borderRadius: '20px', overflow: 'hidden', background: CUBE_LOOK.body, transform: 'scaleX(-1)' }}>
          <video ref={video} muted playsInline autoPlay style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
          <Box component="svg" ref={layer} viewBox={`0 0 ${WHOLE.width} ${WHOLE.height}`} sx={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }} />
        </Box>
      </Box>
    </CubeScreen>
  )
}

const css = (l: Light) => `rgb(${l.map((v) => Math.round(255 * Math.min(1, v) ** (1 / 2.2))).join(' ')})`

/** The cube unfolded, in the frame it got when it was first seen: grey until known. */
function plan(mapper: CubeMapper, cube: string | null): string {
  const at: Record<Face, [number, number]> = { U: [3.2, 0], L: [0, 3.2], F: [3.2, 3.2], R: [6.4, 3.2], B: [9.6, 3.2], D: [3.2, 6.4] }
  return FACELETS.map(({ index, face }) => {
    const i = index % 9, l = mapper.lightOf(index)
    const fill = cube ? CUBE_COLORS[cube[index] as Face].hex : l && mapper.known[index] ? css(l) : '#ddd'
    return `<rect x="${at[face][0] + (i % 3)}" y="${at[face][1] + Math.floor(i / 3)}" width="0.92" height="0.92" rx="0.15" fill="${fill}" stroke="#333" stroke-width="0.04"/>`
  }).join('')
}

/** Each sticker it sees, bright once it is known, and in the end an arrow lying on the side that is seen best. */
function overlay({ pose, lens }: Mapped, known: readonly boolean[], arrow: boolean): string {
  const path = (points: readonly Vec[]) => `M${points.map((p) => { const q = toPicture(lens, placeOf(pose, p)); return `${q.x.toFixed(1)} ${q.y.toFixed(1)}` }).join('L')}Z`
  const sights = sightsOf(pose, lens)
  const cells = sights.map(({ index }) => {
    const f = FACELETS[index], [a, b] = tangentPair(f.face)
    const d = path([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => [0, 1, 2].map((k) => f.pos[k] + f.normal[k] * 0.5 + a[k] * i * 0.4 + b[k] * j * 0.4) as unknown as Vec))
    return `<path d="${d}" fill="none" stroke="#fff" stroke-width="${known[index] ? 1.3 : 0.5}" ${known[index] ? '' : 'stroke-dasharray="2 2"'}/>`
  })
  if (!arrow || !sights.length) return cells.join('')
  const side = FACES[Math.floor(sights.reduce((a, s) => (s.facing > a.facing ? s : a)).index / 9)]
  const top = tangentPair(side).flatMap((v): Vec[] => [v, [-v[0], -v[1], -v[2]]]).reduce((a, v) => (turnBy(pose.r, v)[1] < turnBy(pose.r, a)[1] ? v : a))
  return `${cells.join('')}<path d="${path(ribbon(side, 1, top, 'hint').edge)}" fill="${CUBE_LOOK.arrow}" stroke="#fff" stroke-width="1.4" stroke-linejoin="round"/>`
}

export default CubeTrackTest
