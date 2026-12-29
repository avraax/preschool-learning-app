/**
 * The picture on the screen comes nearer by itself when the cube is held far away — pure. An arrow on a cube that is an
 * inch wide helps nobody (a guest on the owner's iPad, 2026-12-28). It is a mirror, so it comes nearer ONCE and then stands
 * still: it moves again only when the cube is no longer in it, or for a good while has been far too small or too large. Out
 * of sight it waits where it is: it went in and out whenever the cube was lost (owner's iPad, 2026-12-29). `ZoomGlide` is
 * how it gets there: softly off, softly there, and one move runs into the next; a CSS transition that got a new target on
 * its way began again with a jerk.
 */
import type { Place } from './scan/closeLook.ts'
import type { Shape } from './scan/cubeCamera.ts'

/** How wide a sticker should look, in the whole picture's points, and how much nearer it may come. */
const LOOKS = { size: 23, most: 2.5, least: 1.25 }
/** Small for so long before it comes nearer the first time. */
const FIRST_MS = 900
/** Once it is nearer: wrong by so much for so long before it is changed. */
const WRONG = { by: 1.8, ms: 4000 }
/** From the middle of the cube to its corners, in stickers; so long out of the picture before that goes after it. */
const OUT = { reach: 2.1, ms: 1200 }
/** So long nobody is there before all of the picture is shown again. */
const GONE_MS = 8000
/** It is there after about three times this. */
const SOFT_MS = 330

export class ViewZoom {
  scale = 1
  /** What is in the middle, in parts of the picture. */
  x = 0.5
  y = 0.5
  private size = 0
  private at = 0
  /** Since when its size is wrong, and since when it reaches out of the picture. */
  private wrong = 0
  private out = 0

  /** True when the picture has to move. */
  look(place: Place | null, { width, height }: Shape, now: number): boolean {
    if (!place) {
      this.wrong = this.out = 0
      if (this.scale === 1 || now - this.at < GONE_MS) return false
      this.scale = 1
      this.x = this.y = 0.5
      this.size = 0
      return true
    }
    this.size = this.size && now - this.at < GONE_MS ? this.size + (place.size - this.size) * 0.1 : place.size
    this.at = now
    const best = Math.min(LOOKS.most, LOOKS.size / this.size), want = best < LOOKS.least ? 1 : best, near = this.scale > 1
    if (near ? Math.max(best / this.scale, this.scale / best) < WRONG.by : want === 1) this.wrong = 0
    else this.wrong ||= now
    const px = place.x / width, py = place.y / height, reach = OUT.reach * this.size, half = 0.5 / this.scale
    if (!near || (Math.abs(px - this.x) + reach / width < half && Math.abs(py - this.y) + reach / height < half)) this.out = 0
    else this.out ||= now
    const zoom = this.wrong > 0 && now - this.wrong > (near ? WRONG.ms : FIRST_MS), move = this.out > 0 && now - this.out > OUT.ms
    if (!zoom && !move) return false
    const was = [this.x, this.y, this.scale]
    // As near as before, unless the cube has no room in that.
    if (zoom || reach > 0.45 * (height / this.scale)) this.scale = Math.min(want, zoom ? Infinity : this.scale)
    const edge = 0.5 / this.scale, inside = (v: number) => Math.max(edge, Math.min(1 - edge, v))
    this.x = inside(px)
    this.y = inside(py)
    this.wrong = this.out = 0
    // Already as far over as the picture goes: nothing to move.
    return this.scale !== was[2] || Math.abs(this.x - was[0]) + Math.abs(this.y - was[1]) > 0.01
  }
}

export class ZoomGlide {
  x = 0.5
  y = 0.5
  scale = 1
  private speed = { x: 0, y: 0, scale: 0 }
  private last = 0

  /** A little nearer to where it should be; false when it is there. */
  step(to: { x: number; y: number; scale: number }, now: number): boolean {
    const dt = Math.min(60, Math.max(0, now - (this.last || now))) / 1000, w = 1000 / SOFT_MS, fall = Math.exp(-w * dt)
    this.last = now
    let moves = false
    for (const k of ['x', 'y', 'scale'] as const) {
      const off = this[k] - to[k], v = this.speed[k]
      if (Math.abs(off) < 0.0004 && Math.abs(v) < 0.002) { moves ||= this[k] !== to[k]; this[k] = to[k]; this.speed[k] = 0; continue }
      // As a spring that never swings over.
      const pull = (v + w * off) * dt
      this[k] = to[k] + (off + pull) * fall
      this.speed[k] = (v - w * pull) * fall
      moves = true
    }
    // On its way the picture never shows its edge.
    const half = 0.5 / Math.max(1, this.scale)
    this.x = Math.max(half, Math.min(1 - half, this.x))
    this.y = Math.max(half, Math.min(1 - half, this.y))
    return moves
  }

  /** From the picture's own middle. */
  get css(): string {
    return this.scale === 1 ? 'none' : `translate(${((0.5 - this.x) * this.scale * 100).toFixed(3)}%, ${((0.5 - this.y) * this.scale * 100).toFixed(3)}%) scale(${this.scale.toFixed(4)})`
  }
}
