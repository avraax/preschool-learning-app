/**
 * THE ONLY CAMERA CALL IN THE APP (cube PRD §4.4). The policy, the App Store text and Info.plist all say
 * what happens here, so a change here is a change there:
 *
 *   - video ONLY. The microphone is never asked for.
 *   - Nothing is recorded, saved or sent. One small canvas holds the picture and is
 *     overwritten by the next frame; no picture ever leaves this file except as numbers for the reader.
 *   - The tracks stop with the screen, and whenever the app is hidden.
 */
import type { Pixels } from './facelets.ts'

/** The whole picture, for a cube held anywhere in it: small enough to be read many times a second. */
export interface Shape { width: number; height: number }
export const WIDE: Shape = { width: 320, height: 240 }
export const TALL: Shape = { width: 240, height: 320 }
const MUTED_MS = 4000
/** So long after it is opened there has to be a picture. */
const FIRST_MS = 9000

export interface CubeCamera {
  /** Everything the preview shows, cut to its shape; NOT mirrored. Null until the first picture is there. */
  grab: (shape: Shape) => Pixels | null
  stop: () => void
}

/** Opens the camera that faces the child into `video`. Rejects when it is refused, missing or busy. */
export async function openCubeCamera(video: HTMLVideoElement, onEnded: () => void): Promise<CubeCamera> {
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: false,
    video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } },
  })
  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  let open = true
  let silent: ReturnType<typeof setTimeout> | undefined
  const stop = () => {
    if (!open) return
    open = false
    clearTimeout(silent)
    stream.getTracks().forEach((t) => { t.onended = t.onmute = t.onunmute = null; t.stop() })
    // A later opening may already own the element: never take the picture away from that one.
    if (video.srcObject === stream) video.srcObject = null
    canvas.width = canvas.height = 0
  }
  /** The middle of the picture, this much of it, onto the one small canvas. */
  const read = (sw: number, sh: number, width: number, height: number) => {
    if (canvas.width !== width || canvas.height !== height) { canvas.width = width; canvas.height = height }
    ctx!.drawImage(video, (video.videoWidth - sw) / 2, (video.videoHeight - sh) / 2, sw, sh, 0, 0, width, height)
    return { data: ctx!.getImageData(0, 0, width, height).data, width, height }
  }
  const taken = () => { stop(); onEnded() }
  stream.getTracks().forEach((t) => {
    t.onended = taken
    // A call or another app can hold the camera without ending it: the picture just stands still.
    t.onmute = () => { clearTimeout(silent); silent = setTimeout(taken, MUTED_MS) }
    t.onunmute = () => clearTimeout(silent)
  })
  video.srcObject = stream
  // Opened, and nothing comes: some cameras do that, and the child would look at a black square for ever.
  silent = setTimeout(taken, FIRST_MS)
  try {
    await video.play()
    clearTimeout(silent)
  } catch (err) {
    // Closed again before the first picture, or the browser refuses to play it.
    if (open) { stop(); throw err }
  }
  return {
    stop,
    grab: (shape) => {
      const w = video.videoWidth, h = video.videoHeight
      if (!open || !ctx || !w || !h) return null
      const part = Math.min(w / shape.width, h / shape.height)
      return read(shape.width * part, shape.height * part, shape.width, shape.height)
    },
  }
}
