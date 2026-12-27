/** A made-up picture of one side, for the tests: stickers with black between them, a lamp, noise, a tilt. */
import { CUBE_COLORS, type Face } from '../../../../config/cube/cubeColors.ts'
import { LINEAR, type Light, type Pixels, type SideSample } from './facelets.ts'

export interface Lighting {
  /** What the lamp does to red, green and blue. */
  tint: readonly [number, number, number]
  /** Darker towards one edge: 0 = even. */
  slope: number
  noise: number
  /** Degrees the cube is held crooked. */
  tilt?: number
}
export const DAYLIGHT: Lighting = { tint: [0.95, 0.97, 1], slope: 0.15, noise: 5 }
export const WARM_LAMP: Lighting = { tint: [1, 0.72, 0.42], slope: 0.35, noise: 7 }
/** An old bulb in a corner: here a sticker on its own really is misread. */
export const OLD_BULB: Lighting = { tint: [1, 0.5, 0.2], slope: 0.5, noise: 7 }

const lin = (v: number) => (v / 255) ** 2.2
const srgb = (v: number) => Math.round(255 * Math.min(1, Math.max(0, v)) ** (1 / 2.2))

export function fakePhoto(colors: readonly Face[], light: Lighting, rng: () => number, size = 90): Pixels {
  const data = new Uint8ClampedArray(size * size * 4)
  const a = ((light.tilt ?? 0) * Math.PI) / 180
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const u0 = x / size - 0.5, v0 = y / size - 0.5
    const u = (u0 * Math.cos(a) - v0 * Math.sin(a) + 0.5) * 3, v = (u0 * Math.sin(a) + v0 * Math.cos(a) + 0.5) * 3
    const col = Math.min(2, Math.max(0, Math.floor(u))), row = Math.min(2, Math.max(0, Math.floor(v)))
    const inside = Math.abs(u - col - 0.5) < 0.42 && Math.abs(v - row - 0.5) < 0.42
    const hex = inside ? CUBE_COLORS[colors[row * 3 + col]].hex : '#15171A'
    const shade = 1 - light.slope * (y / size)
    for (const c of [0, 1, 2] as const) {
      const base = lin(parseInt(hex.slice(1 + c * 2, 3 + c * 2), 16)) * light.tint[c] * shade * 0.85
      data[(y * size + x) * 4 + c] = srgb(base) + (rng() - 0.5) * 2 * light.noise
    }
    data[(y * size + x) * 4 + 3] = 255
  }
  return { data, width: size, height: size }
}

const median = (xs: number[]) => { xs.sort((a, b) => a - b); return xs[xs.length >> 1] }
/** The middle of each sticker: small enough that a cube held a little crooked still hits the right one. */
const PATCH = 0.34

export function sampleSide(px: Pixels): SideSample {
  const cw = px.width / 3, ch = px.height / 3
  return Array.from({ length: 9 }, (_, i): Light => {
    const cx = ((i % 3) + 0.5) * cw, cy = (Math.floor(i / 3) + 0.5) * ch
    const channels: [number[], number[], number[]] = [[], [], []]
    for (let y = Math.round(cy - (ch * PATCH) / 2); y < cy + (ch * PATCH) / 2; y++) {
      for (let x = Math.round(cx - (cw * PATCH) / 2); x < cx + (cw * PATCH) / 2; x++) {
        const p = (y * px.width + x) * 4
        for (const c of [0, 1, 2] as const) channels[c].push(LINEAR[px.data[p + c] | 0])
      }
    }
    // The median shrugs off a glint or a logo.
    return [median(channels[0]), median(channels[1]), median(channels[2])]
  })
}
