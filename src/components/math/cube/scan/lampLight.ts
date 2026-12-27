/**
 * The light one look at a side stands in: brighter or darker, and with a lamp's shine that lies SLANTING across it and
 * is added to every sticker (cut off at 1). Two looks at one side in other shines are one side: by a flat shine only
 * 88 % of drawn pairs were known again, by a slanting one 97 %, and fewer other sides were taken for it.
 */
import { lumaOf, type Light } from './facelets.ts'

export interface Shine { /** How bright. */ k: number; /** The shine in the middle, and what it gains per sticker to the right and down. */ at: number; right: number; down: number }
export const CUT = 0.93
export const shineAt = (s: Shine, i: number): number => Math.max(0, s.at + s.right * ((i % 3) - 1) + s.down * (Math.floor(i / 3) - 1))
export const under = (s: Shine, i: number, l: Light, lamp: Light): Light => {
  const v = shineAt(s, i)
  return [Math.min(1, s.k * l[0] + v * lamp[0]), Math.min(1, s.k * l[1] + v * lamp[1]), Math.min(1, s.k * l[2] + v * lamp[2])]
}

const STEEP = 0.004
/** The shine that makes `from` look like `to`; `worth` says how much each sticker counts. `flat`: brightness only. */
export function shineBetween(from: readonly (Light | null)[], to: readonly (Light | null)[], lamp: Light, worth?: readonly number[], flat = false): Shine | null {
  const n = flat ? 1 : 4, m = Array.from({ length: n }, () => new Float64Array(n + 1))
  let used = 0
  for (let i = 0; i < 9; i++) {
    const x = from[i], y = to[i], w = worth?.[i] ?? 1
    if (!x || !y || w <= 0) continue
    for (let c = 0; c < 3; c++) {
      if (y[c] >= CUT || x[c] >= CUT) continue
      used++
      const row = [x[c], lamp[c], lamp[c] * ((i % 3) - 1), lamp[c] * (Math.floor(i / 3) - 1)]
      for (let p = 0; p < n; p++) { for (let q = 0; q < n; q++) m[p][q] += w * row[p] * row[q]; m[p][n] += w * row[p] * y[c] }
    }
  }
  if (used < (flat ? 3 : 10)) return null
  for (let p = 1; p < n; p++) m[p][p] += STEEP
  for (let p = 0; p < n; p++) {
    let top = p
    for (let q = p + 1; q < n; q++) if (Math.abs(m[q][p]) > Math.abs(m[top][p])) top = q
    if (Math.abs(m[top][p]) < 1e-9) return null
    ;[m[p], m[top]] = [m[top], m[p]]
    for (let q = 0; q < n; q++) if (q !== p) { const f = m[q][p] / m[p][p]; for (let r = p; r <= n; r++) m[q][r] -= f * m[p][r] }
  }
  const [k, at = 0, right = 0, down = 0] = m.map((r, p) => r[n] / r[p])
  return k > 0.1 && k < 8 ? { k, at, right, down } : null
}
export const lampOf = (white: Light): Light => { const l = Math.max(0.01, lumaOf(white)); return [white[0] / l, white[1] / l, white[2] / l] }
