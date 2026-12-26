/**
 * THE ONLY CAMERA CALL IN THE APP (cube PRD §4.4). The policy, the App Store text and Info.plist all say
 * what happens here, so a change here is a change there:
 *
 *   - video ONLY. The microphone is never asked for.
 *   - Nothing is recorded, saved or sent. One small canvas holds the square the cube is held in and is
 *     overwritten by the next frame; no picture ever leaves this file except as numbers for the reader.
 *   - The tracks stop with the screen, and whenever the app is hidden.
 */
import type { Pixels } from './facelets.ts'

/** The part of the picture's shorter edge that the cube is held in — the frame drawn on the preview. */
export const GUIDE = 0.62
const SIZE = 96

export const cameraPossible = (): boolean =>
  typeof navigator !== 'undefined' && typeof navigator.mediaDevices?.getUserMedia === 'function'

export interface CubeCamera {
  /** The square, as the camera sees it: NOT mirrored. Null until the first picture is there. */
  grab: () => Pixels | null
  stop: () => void
}

/** Opens the camera that faces the child into `video`. Rejects when it is refused, missing or busy. */
export async function openCubeCamera(video: HTMLVideoElement, onEnded: () => void): Promise<CubeCamera> {
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: false,
    video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } },
  })
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = SIZE
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  let open = true
  const stop = () => {
    if (!open) return
    open = false
    stream.getTracks().forEach((t) => { t.onended = null; t.stop() })
    // A later opening may already own the element: never take the picture away from that one.
    if (video.srcObject === stream) video.srcObject = null
    canvas.width = canvas.height = 0
  }
  stream.getTracks().forEach((t) => { t.onended = () => { stop(); onEnded() } })
  video.srcObject = stream
  try {
    await video.play()
  } catch (err) {
    // Closed again before the first picture, or the browser refuses to play it.
    if (open) { stop(); throw err }
  }
  return {
    stop,
    grab: () => {
      const w = video.videoWidth, h = video.videoHeight
      if (!open || !ctx || !w || !h) return null
      const side = Math.min(w, h) * GUIDE
      ctx.drawImage(video, (w - side) / 2, (h - side) / 2, side, side, 0, 0, SIZE, SIZE)
      return ctx.getImageData(0, 0, SIZE, SIZE)
    },
  }
}
