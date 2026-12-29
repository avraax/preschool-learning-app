/**
 * THE ONLY CAMERA CALL IN THE APP (cube PRD §4.4). The policy, the App Store text and Info.plist all say
 * what happens here, so a change here is a change there:
 *
 *   - video ONLY. The microphone is never asked for.
 *   - Nothing is recorded, saved or sent. One small canvas holds the picture and is
 *     overwritten by the next frame; no picture ever leaves this file except as numbers for the reader.
 *   - The tracks stop with the screen, and whenever the app is hidden.
 */
import { WHOLE, type Part } from './closeLook.ts'
import type { Pixels } from './facelets.ts'

/** The whole picture, for a cube held anywhere in it: small enough to be read many times a second. */
export interface Shape { width: number; height: number }
export const WIDE: Shape = { width: 320, height: 240 }
export const TALL: Shape = { width: 240, height: 320 }
const MUTED_MS = 4000
/** So long after it is opened there has to be a picture. */
const FIRST_MS = 9000

/** Not refused, only cut short: iPadOS did that while the sound was starting (owner's iPad, 2026-12-28), and a child was sent for an adult. */
const CUT_SHORT = ['AbortError', 'NotReadableError']
const AGAIN_MS = [300, 900, 1800]
/** So long until it is opened once more, by itself; null when that is no use. `tried`: how often it was already. */
export const openAgainIn = (err: unknown, tried: number): number | null =>
  CUT_SHORT.includes((err as Error)?.name) ? AGAIN_MS[tried] ?? null : null

/**
 * Is it still a live picture? A camera is never quite still: there is always a little noise in it, so the very same numbers
 * again and again are a picture that has stopped. iPadOS does that to a video when a sound starts, without a word (reports
 * SM2MM, H9GD3: the game went on reading one old picture and never saw a turn).
 */
const STILL = { wake: 300, open: 3000, rest: 15_000, step: 388 }
export class StillPicture {
  /** The numbers of each part as it last was: through the loupe every look may be at another. */
  private readonly was = new Map<string, number>()
  private moved = -Infinity
  private woken = -Infinity
  private opened = -Infinity
  /** How long it has stood still. */
  since = 0
  /** Started afresh: a new opening. */
  begin(now: number): void { this.was.clear(); this.moved = now; this.woken = now; this.since = 0 }
  /** 'wake': tell the video to go on. 'open': that did not help, open the camera again. */
  look(px: Pixels, part: Part, now: number): 'ok' | 'wake' | 'open' {
    let sum = 0
    for (let i = 0; i < px.data.length; i += STILL.step) sum = (Math.imul(sum, 31) + px.data[i]) | 0
    const key = `${part.x},${part.y},${part.scale}`, had = this.was.get(key)
    if (this.was.size > 40) this.was.clear()
    this.was.set(key, sum)
    // A part that was never looked at says nothing: the loupe follows the cube, and forty times in one game a living picture was
    // taken for one that stood still (owner's iPad, 2026-12-29). Stopped, the cube in it stands still too, and so does the loupe.
    if (had !== sum) this.moved = now
    this.since = now - this.moved
    if (this.since >= STILL.open && now - this.opened >= STILL.rest) { this.opened = now; return 'open' }
    if (this.since < STILL.wake || now - this.woken < STILL.wake) return 'ok'
    this.woken = now
    return 'wake'
  }
}

export interface CubeCamera {
  /** The video was stopped by the system: let it go on. */
  wake: () => void
  /** What the system says of it, for the diary. */
  state: () => string
  /** Everything the preview shows, cut to its shape, or a finer part of it as large; NOT mirrored. Null until the first picture is there. */
  grab: (shape: Shape, part?: Part) => Pixels | null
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
  /** This much of the picture, onto the one small canvas. */
  const read = (x: number, y: number, sw: number, sh: number, width: number, height: number) => {
    if (canvas.width !== width || canvas.height !== height) { canvas.width = width; canvas.height = height }
    ctx!.drawImage(video, x, y, sw, sh, 0, 0, width, height)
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
    state: () => { const t = stream.getTracks()[0]; return `video ${video.paused ? 'paused' : 'playing'}, camera ${t?.readyState}${t?.muted ? ' and muted' : ''}` },
    wake: () => { if (open) void video.play().catch(() => { /* opened again a little later */ }) },
    grab: ({ width, height }, { x, y, scale } = WHOLE) => {
      const w = video.videoWidth, h = video.videoHeight
      if (!open || !ctx || !w || !h) return null
      const one = Math.min(w / width, h / height)
      return read((w - width * one) / 2 + x * one, (h - height * one) / 2 + y * one, (width * one) / scale, (height * one) / scale, width, height)
    },
  }
}
