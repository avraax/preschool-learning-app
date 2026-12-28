import React, { useEffect, useRef } from 'react'
import { Box, Typography, useMediaQuery } from '@mui/material'
import { CUBE_LOOK } from '../../../config/cube/cubeColors'
import { getCategoryTheme } from '../../../config/categoryThemes'
import { captureExcludeProps } from '../../../services/captureExclude'
import { gameDiary } from '../../../services/gameDiary'
import { PHONE_LANDSCAPE } from '../../../theme/phoneMedia'
import { BESIDE, PICTURE_PLACE, UPRIGHT } from './cameraPlace'
import { Pace } from './cubeDiary'
import { CloseLook, inWhole, type Place } from './scan/closeLook'
import { StillPicture, TALL, WIDE, openAgainIn, openCubeCamera, type CubeCamera, type Shape } from './scan/cubeCamera'
import { findBlobs, type Blob } from './scan/stickerBlobs'
import { ViewZoom, ZOOM_MS } from './viewZoom'

// The child and the cube, as large as the screen allows, always as in a mirror: turning the other way round in one's head
// was too hard (owner, 2026-12-27). Only the PREVIEW is mirrored (CSS), and what is drawn on it with it; the picture that
// is read is not, or every side would be impossible.
//
// `captureExcludeProps`: a feedback report carries a screenshot, and a child's face must never be in it.

/** Between two looks. What is painted on the cube has to keep up with it, and a slow device needs its breath: half as long as the look took. The camera gives 30 a second: to look more often is to see the same picture twice. */
const PAUSE_MS = { least: 8, most: 60, part: 0.5, picture: 33, idle: 250 }
/** A picture that cannot be read is passed over; so many in a row, and it is no use any more. */
const BROKEN = 40

/** Which way it faces and how large the picture is, for the diary. */
const cameraLine = (v: HTMLVideoElement | null): string => {
  const track = (v?.srcObject as MediaStream | null)?.getVideoTracks?.()[0], s = track?.getSettings?.()
  return `camera on: ${s?.facingMode ?? 'side unknown'}, ${v?.videoWidth}x${v?.videoHeight}, ${Math.round(s?.frameRate ?? 0)} a second`
}

export interface CubeMirrorProps {
  /** What to do now, written at the foot of the picture. */
  words: string
  /** The sticker-shaped spots of one picture; returns what to draw on it, as SVG in the picture's own measure. */
  onLook: (spots: readonly Blob[], now: number, shape: Shape) => string
  /** Where the cube was in the last picture, or null: a small one is looked at closer, and shown larger. */
  where: () => Place | null
  /** Something lies over the game (the feedback form): nothing is read meanwhile. */
  idle: () => boolean
  /** `refused`: it may not be used. Otherwise it is missing, or taken by another app. */
  onProblem: (refused: boolean) => void
}

const CubeMirror: React.FC<CubeMirrorProps> = ({ words, onLook, where, idle, onProblem }) => {
  const theme = getCategoryTheme('math')
  const video = useRef<HTMLVideoElement>(null)
  const layer = useRef<SVGSVGElement>(null)
  const lens = useRef<HTMLDivElement>(null)
  const shape = useMediaQuery(UPRIGHT, { noSsr: true }) ? TALL : WIDE
  const live = useRef({ onLook, where, idle, onProblem, shape })
  live.current = { onLook, where, idle, onProblem, shape }

  useEffect(() => {
    let camera: CubeCamera | null = null
    let timer: ReturnType<typeof setTimeout> | null = null
    // Every opening has a number: one that is answered after the screen is gone closes itself.
    let turn = 0
    let broken = 0
    let tried = 0
    let pace = new Pace()
    let loupe = new CloseLook()
    let zoom = new ViewZoom()
    const still = new StillPicture()
    const close = () => {
      turn++
      if (timer) clearTimeout(timer)
      timer = null
      camera?.stop()
      camera = null
      pace = new Pace()
      loupe = new CloseLook()
      zoom = new ViewZoom()
      if (lens.current) lens.current.style.transform = 'none'
    }
    const see = () => {
      const { shape: s } = live.current, part = loupe.next(s, performance.now()), px = camera?.grab(s, part)
      if (!px) return
      const state = still.look(px, part, performance.now())
      if (state !== 'ok') gameDiary.note('cube', `the picture stands still, ${Math.round(still.since)} ms (${camera?.state()}): ${state}`)
      if (state === 'wake') camera?.wake()
      if (state === 'open') { close(); open(); return }
      const now = performance.now(), spots = inWhole(findBlobs(px), part)
      if (import.meta.env.DEV) note(spots, now)
      // Many times a second, so past React.
      const drawn = live.current.onLook(spots, now, s)
      if (layer.current && layer.current.innerHTML !== drawn) layer.current.innerHTML = drawn
      layer.current?.toggleAttribute('data-cube-seen', drawn !== '')
      const place = live.current.where()
      loupe.saw(place, now)
      if (zoom.look(place, s, now) && lens.current) lens.current.style.transform = zoom.css
      const line = gameDiary.kept && pace.look(now, performance.now() - now, place && place.size)
      if (line) gameDiary.note('cube', line)
    }
    const look = () => {
      const began = performance.now(), mine = turn
      if (live.current.idle()) { if (layer.current) layer.current.innerHTML = ''; still.begin(began); timer = setTimeout(look, PAUSE_MS.idle); return }
      // Whatever goes wrong with one picture, the next one is looked at: or the screen would stand still for ever.
      try {
        see()
        broken = 0
      } catch (err) {
        if (!broken++) console.warn('[Professorterning] picture', err)
        if (broken > BROKEN) { close(); gameDiary.note('cube', 'pictures cannot be read'); live.current.onProblem(false); return }
      }
      // It was opened again: that opening looks for itself.
      if (mine !== turn) return
      const took = performance.now() - began
      timer = setTimeout(look, Math.min(PAUSE_MS.most, Math.max(PAUSE_MS.least, took * PAUSE_MS.part, PAUSE_MS.picture - took)))
    }
    const open = () => {
      if (!video.current || document.hidden) return
      const mine = ++turn
      openCubeCamera(video.current, () => { if (mine === turn) { close(); gameDiary.note('cube', 'camera taken away, or no picture'); live.current.onProblem(false) } }).then((c) => {
        if (mine !== turn) { c.stop(); return }
        camera = c
        tried = 0
        still.begin(performance.now())
        if (gameDiary.kept) gameDiary.note('cube', cameraLine(video.current))
        look()
      }, (err) => {
        if (mine !== turn) return
        console.warn('[Professorterning] camera', (err as Error)?.name)
        gameDiary.note('cube', `no camera: ${(err as Error)?.name}`)
        const wait = openAgainIn(err, tried++)
        if (wait !== null) { timer = setTimeout(open, wait); return }
        live.current.onProblem((err as Error)?.name === 'NotAllowedError')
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
      <Box sx={PICTURE_PLACE}>
        <Box
          {...captureExcludeProps}
          data-cube-camera
          sx={{ position: 'absolute', inset: 0, borderRadius: '20px', overflow: 'hidden', background: CUBE_LOOK.body, transform: 'scaleX(-1)' }}
        >
          <Box ref={lens} data-cube-zoom sx={{ position: 'absolute', inset: 0, transition: `transform ${ZOOM_MS}ms cubic-bezier(0.22, 1, 0.36, 1)` }}>
            <video ref={video} muted playsInline autoPlay style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
            <Box component="svg" ref={layer} data-cube-layer viewBox={`0 0 ${shape.width} ${shape.height}`} sx={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }} />
          </Box>
        </Box>
        <Typography
          data-cube-words
          sx={{ position: 'absolute', left: '50%', bottom: 'clamp(6px, 2.4cqh, 20px)', transform: 'translateX(-50%)', width: 'max-content', maxWidth: '94%', px: 'clamp(12px, 2.4cqw, 24px)', py: 'clamp(4px, 1cqh, 10px)', borderRadius: '18px', background: `${theme.tileSurface}, #FFFFFF`, color: theme.onTileColor, fontWeight: 700, fontSize: 'clamp(0.9rem, 2.7cqmin, 1.4rem)', lineHeight: 1.2, textAlign: 'center', textWrap: 'balance', pointerEvents: 'none',
            // The picture is small there, and there is a lot of table beside it.
            [PHONE_LANDSCAPE]: { left: 'auto', right: 'calc(100% + 12px)', bottom: 'auto', top: '50%', transform: 'translateY(-50%)', width: BESIDE, maxWidth: 'none', px: '10px', py: '10px', fontSize: '1rem' } }}
        >
          {words}
        </Typography>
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
