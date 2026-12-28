/**
 * The picture on the screen comes nearer by itself when the cube is held far away — pure. An arrow on a cube that is an
 * inch wide helps nobody (a guest on the owner's iPad, 2026-12-28). It is a mirror, so it moves seldom and slowly: only
 * when the cube has been small for a while, or gets near the edge of what is shown; and with no cube to be seen it goes
 * back to all of it, so the child finds itself again.
 */
import type { Place } from './scan/closeLook.ts'
import type { Shape } from './scan/cubeCamera.ts'

/** How wide a sticker should look, in the whole picture's points, and how much nearer it may come. */
const LOOKS = { size: 18, most: 1.9, least: 1.2 }
/** Wrong by so much for so long before it moves; back sooner, for a cube that comes near fills the picture. */
const OFF = { by: 1.25, ms: 900, back: 250 }
/** So far from the middle, in parts of the way to the edge. */
const ASIDE = { by: 0.42, ms: 350 }
const GONE_MS = 2200
/** How long it takes to get there. */
export const ZOOM_MS = 900

export class ViewZoom {
  scale = 1
  /** What is in the middle, in parts of the picture. */
  x = 0.5
  y = 0.5
  private size = 0
  private at = 0
  private off = 0
  private aside = 0

  /** True when the picture has to move. */
  look(place: Place | null, { width, height }: Shape, now: number): boolean {
    if (!place) {
      if (this.scale === 1 || now - this.at < GONE_MS) return false
      this.scale = 1
      this.x = this.y = 0.5
      this.off = this.aside = this.size = 0
      return true
    }
    this.size = this.size && now - this.at < GONE_MS ? this.size + (place.size - this.size) * 0.15 : place.size
    this.at = now
    const best = Math.min(LOOKS.most, LOOKS.size / this.size), want = best < LOOKS.least ? 1 : best
    const wrong = Math.max(want / this.scale, this.scale / want) > OFF.by || (want === 1 && this.scale > 1)
    if (!wrong) this.off = 0
    else this.off ||= now
    const px = place.x / width, py = place.y / height, half = 0.5 / this.scale
    const out = this.scale > 1 && Math.max(Math.abs(px - this.x), Math.abs(py - this.y)) > half * ASIDE.by
    if (!out) this.aside = 0
    else this.aside ||= now
    const zoom = this.off > 0 && now - this.off > (want < this.scale ? OFF.back : OFF.ms)
    if (!zoom && !(this.aside > 0 && now - this.aside > ASIDE.ms)) return false
    if (zoom) this.scale = want
    const edge = 0.5 / this.scale, inside = (v: number) => Math.max(edge, Math.min(1 - edge, v)), was = [this.x, this.y]
    this.x = inside(px)
    this.y = inside(py)
    this.off = this.aside = 0
    // Already as far over as the picture goes: nothing to move.
    return zoom || Math.abs(this.x - was[0]) + Math.abs(this.y - was[1]) > 0.01
  }

  /** From the picture's own middle. */
  get css(): string {
    return this.scale === 1 ? 'none' : `translate(${((0.5 - this.x) * this.scale * 100).toFixed(1)}%, ${((0.5 - this.y) * this.scale * 100).toFixed(1)}%) scale(${this.scale.toFixed(2)})`
  }
}
