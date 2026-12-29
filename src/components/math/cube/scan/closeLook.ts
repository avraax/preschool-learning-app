/**
 * A cube held far away — pure. The picture that is read is small, so it can be read many times a second; at arm's length
 * from the screen a sticker was seven points wide in it, and half the turns were never seen (a guest on the owner's iPad,
 * 2026-12-28: in sight 10–50 % of the time). So a cube that is small is read through a loupe: half the picture each way,
 * twice as fine, just as quick. Everything after this goes on counting in the whole picture's points.
 */
import type { CubeGuide } from './cubeGuide.ts'
import type { Shape } from './cubeCamera.ts'
import { toPicture } from './cubePose.ts'
import type { Blob } from './stickerBlobs.ts'

/** Where the cube is in the whole picture, and how wide one sticker is there. */
export interface Place { x: number; y: number; size: number }
/** The part of the picture that is read: its corner, and how much finer than the whole. */
export interface Part { x: number; y: number; scale: 1 | 2 }
export const WHOLE: Part = { x: 0, y: 0, scale: 1 }

/** Smaller than this it is read through the loupe, until it is this much larger: near by, the lines between stickers get too wide for that. */
const SMALL = { from: 16, back: 19 }
/** A cube that was near a moment ago is behind a hand, not far away. */
const RECENT_MS = 3000
/** Where to look with the loupe when nothing is known: in parts of the room there is. */
const PLACES = [[0.5, 0.5], [0, 0.5], [1, 0.5], [0.5, 1], [0.5, 0]] as const

export class CloseLook {
  private last: Place | null = null
  private at = -Infinity
  private small = false
  private missed = 1

  /** What came of the last look. */
  saw(place: Place | null, now: number): void {
    if (!place) { this.missed++; return }
    this.missed = 0
    this.small = place.size < (this.small ? SMALL.back : SMALL.from)
    this.last = place
    this.at = now
  }

  /** What to look at next. */
  next({ width, height }: Shape, now: number): Part {
    const recent = this.last && now - this.at < RECENT_MS ? this.last : null
    const loupe = (x: number, y: number): Part => ({ x: Math.round(Math.max(0, Math.min(width / 2, x))), y: Math.round(Math.max(0, Math.min(height / 2, y))), scale: 2 })
    const round = (p: Place) => loupe(p.x - width / 4, p.y - height / 4)
    if (!this.missed) return this.small ? round(this.last!) : WHOLE
    // Every other look is at the whole picture: it may be anywhere, and near.
    if (this.missed % 2 || (recent && !this.small)) return WHOLE
    const turn = this.missed / 2 - 1
    if (recent && turn % 2 === 0) return round(recent)
    const [px, py] = PLACES[(recent ? (turn - 1) / 2 : turn) % PLACES.length]
    return loupe((px * width) / 2, (py * height) / 2)
  }
}

/** Spots found in a part of the picture, in the whole picture's points. */
export const inWhole = (spots: readonly Blob[], { x, y, scale }: Part): readonly Blob[] => (scale === 1 ? spots : spots.map((b) => ({
  ...b, x: x + (b.x + 0.5) / scale - 0.5, y: y + (b.y + 0.5) / scale - 0.5, area: b.area / scale ** 2, xx: b.xx / scale ** 2, xy: b.xy / scale ** 2, yy: b.yy / scale ** 2,
})))

/** Where the game sees the cube now, or null. */
export function whereOf(guide: CubeGuide): Place | null {
  if (guide.phase === 'look') {
    const g = guide.scan.grid
    return g && { ...g.spots[4], size: Math.max(Math.hypot(g.along[0], g.along[1]), Math.hypot(g.down[0], g.down[1])) }
  }
  const t = guide.belief?.tracked
  return t ? { ...toPicture(t.lens, t.pose.t), size: t.lens.f / t.pose.t[2] } : null
}

/**
 * When to ask for the cube to be held nearer: only when it is far away AND that is in the way. Now and then, for a moment,
 * and not without end; in between the game goes on as if nothing was the matter.
 */
const FAR = { always: 6.5, trouble: 12, near: 14, seen: 0.45, over: 6000, ms: 3000, asks: 6000, rest: 60_000, most: 2 }
export class Nearer {
  /** Asked for just now. */
  asking = false
  /** Where the cube is, without the shaking. */
  place: Place | null = null
  /** Since when it is asked for. */
  from = 0
  private size = Infinity
  private seen = 1
  private last = 0
  private since = 0
  private till = 0
  private times = 0

  look(place: Place | null, now: number): boolean {
    const dt = Math.min(300, now - (this.last || now))
    this.last = now
    this.seen += ((place ? 1 : 0) - this.seen) * Math.min(1, dt / FAR.over)
    if (place) {
      const k = Math.min(1, dt / 500), was = this.place ?? place
      this.size = this.size === Infinity ? place.size : this.size + (place.size - this.size) * k
      this.place = { x: was.x + (place.x - was.x) * k, y: was.y + (place.y - was.y) * k, size: this.size }
    }
    const far = this.size < FAR.always || (this.size < FAR.trouble && this.seen < FAR.seen)
    if (!far) this.since = 0
    else this.since ||= now
    if (this.asking) { if (now > this.till || this.size > FAR.near) this.asking = false }
    else if (far && now - this.since > FAR.ms && now > this.till + (this.times ? FAR.rest : 0) && this.times < FAR.most) {
      this.asking = true
      this.from = now
      this.times++
      this.till = now + FAR.asks
    }
    return this.asking
  }
}
