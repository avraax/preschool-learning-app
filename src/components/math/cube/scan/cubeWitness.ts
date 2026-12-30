/**
 * Does the cube that is believed in look like itself, sticker by sticker? — pure. How well a whole picture fits says little: a cube with a
 * few wrong pieces fits as well as the right one by a poor lamp, and every turn made on it is seen all the same. One was believed for
 * 24 minutes, and named middles and pieces that were not there (a drawn child, 2026-12-30). But its wrong stickers are the SAME ones each
 * time they come round, wherever they were turned to in between. So each sticker keeps its own account.
 */
import { SOLVED, turnCube, type CubeState, type Turn } from '../cubeModel.ts'

/** What was seen of a sticker counts half after so much more has been seen of it, in ms of new pictures; judged when it was seen so long. */
const SEEN = { half: 2500, least: 1800 }
/** As near to its colour as this or less is another colour; so many of them, and the cube is not this one. */
const OTHER = 0.3
export const WRONG = 4

/** Fifty-four different signs: whichever sticker began where. */
const NAMES = Array.from(SOLVED, (_, i) => String.fromCharCode(256 + i)).join('')

export class CubeWitness {
  private who = NAMES
  private readonly long = new Float64Array(54)
  private readonly close = new Float64Array(54)

  /** What a new picture says: the stickers in sight by their place, and how near each is to the colour it should have (0–1). `ms`: how much new there is in it. */
  saw(stickers: readonly { index: number; clear: boolean }[], close: readonly number[], ms: number): void {
    stickers.forEach(({ index, clear }, i) => {
      // A finger, a glint, or half of it: that is no colour.
      if (!clear || index % 9 === 4) return
      const n = this.who.charCodeAt(index) - 256, keep = 0.5 ** (ms / SEEN.half)
      this.long[n] = this.long[n] * keep + ms
      this.close[n] = this.close[n] * keep + close[i] * ms
    })
  }
  turned(turns: readonly Turn[]): void { for (const t of turns) this.who = turnCube(this.who as CubeState, t) }
  /** So many stickers have had another colour whenever they were seen. */
  get against(): number {
    let n = 0
    for (let i = 0; i < 54; i++) if (this.long[i] >= SEEN.least && this.close[i] / this.long[i] <= OTHER) n++
    return n
  }
  /** For the tests: how near each is, by where it is now. */
  account(): { index: number; long: number; close: number }[] {
    return Array.from(this.who, (c, index) => { const n = c.charCodeAt(0) - 256; return { index, long: this.long[n], close: this.long[n] ? this.close[n] / this.long[n] : 1 } })
  }
}
