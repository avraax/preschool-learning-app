/**
 * How a cube, held some way, would look in this picture (cube PRD §4.7) — pure. Asked of hundreds of cubes for one picture,
 * so nothing is worked out twice: a side with the same nine colours looks the same on every cube that has it.
 */
import type { Face } from '../../../../config/cube/cubeColors.ts'
import { ALL_TURNS, turnCube, type CubeState } from '../cubeModel.ts'
import { NAMES, closeness, named, stickersOf, type Look, type Palette, type Sticker } from './cubeLook.ts'
import { turnBetween } from './cubePose.ts'
import { NOMINAL, type Light } from './facelets.ts'
import { STANDARD, type Layout } from './assemble.ts'

/** A cube, its colours, its nine colours on each side as numbers, and the ones a turn away once they were needed. */
export interface Known { state: CubeState; colours: string; sides: readonly number[]; next: Known[] | null }
/** Held like this in that look, so much speaks for it (in stickers), and so well do its colours fit (0–1). */
export interface Judged { look: number; name: number; speaks: number; fit: number }

/** A picture that says something about the turns: sharp, and most of what should be seen is seen. */
const SOUND = { miss: 0.09, part: 0.6, stickers: 7, looks: 2 }
export const soundOf = (looks: readonly Look[]): Look[] => looks.filter((l) => l.miss < SOUND.miss && l.matched / l.visible >= SOUND.part && l.matched >= SOUND.stickers).slice(0, SOUND.looks)
/**
 * All of it is in sight: only then does a bad fit say that it is another cube, and not that there is
 * a hand on it. Half a sticker is a spot too, only not in its place: open 0.02 off in the owner's pictures, with a hand 0.05 and more.
 */
const WHOLE = { part: 0.85, stickers: 8, miss: 0.05 }
export const wholeOf = (l: Look): boolean => l.miss < WHOLE.miss && l.matched / l.visible >= WHOLE.part && l.matched >= WHOLE.stickers
/** A sticker of the right colour speaks for a cube, one of another against it; one alone never very loud. */
const EVEN = 0.6, LOUDEST = 0.2
/**
 * Ways of holding it that are kept for one cube and one picture; and all that say as much as the best. A side of one colour
 * looks the same whichever way round it is, so of a WHOLE cube the way it really was held was thrown away, and it paid for
 * being "turned round" again and again: the game did not see that it was whole (owner's iPad, 2026-12-29).
 */
const BEST = { ways: 4, most: 12, same: 0.05 }
const VIEW = { degrees: 6, shift: 0.35, light: 1 }

export class CubeEyes {
  private readonly palette: Palette
  private readonly layout: Layout
  private readonly known = new Map<CubeState, Known>()
  private readonly sideIds = new Map<string, number>()

  constructor(layout: Layout = STANDARD, palette: Palette = NOMINAL) { this.layout = layout; this.palette = palette }

  get size(): number { return this.known.size }
  /** What was a turn away an hour ago is not needed any more. */
  forget(but: Iterable<Known>): void { this.known.clear(); for (const k of but) { k.next = null; this.known.set(k.state, k) } }

  know(state: CubeState): Known {
    const had = this.known.get(state)
    if (had) return had
    const colours = [...state].map((f) => this.layout[f as Face]).join(''), sides = [0, 1, 2, 3, 4, 5].map((f) => {
      const key = colours.slice(f * 9, f * 9 + 9)
      let id = this.sideIds.get(key)
      if (id === undefined) this.sideIds.set(key, (id = this.sideIds.size))
      return id
    })
    const cube: Known = { state, colours, sides, next: null }
    this.known.set(state, cube)
    return cube
  }
  /** The cube after each of `ALL_TURNS`. */
  nextTo(cube: Known): Known[] { return (cube.next ??= ALL_TURNS.map((t) => this.know(turnCube(cube.state, t)))) }

  /** How near each of these stickers is to the colour this cube has there, 0–1. */
  close(stickers: readonly Sticker[], cube: Known): number[] { return closeness(stickers, cube.colours, this.palette) }

  /** How each cube, held each way, would look here: the best few ways. */
  judge(looks: readonly Look[]): (cube: Known) => readonly Judged[] {
    // A side with the same nine colours looks the same on every cube that has it: asked once.
    // And one side leaning this way or that has the same stickers in the same places: also once.
    interface Side { f: number; stickers: Sticker[]; speaks: number[]; fit: number[] }
    const spots = new Map<Light, number>(), asked = new Map<string, Pick<Side, 'speaks' | 'fit'>>()
    const ways = looks.flatMap((l, look) => NAMES.map((n, name) => {
      const by: Sticker[][] = [[], [], [], [], [], []], all = stickersOf(l, n)
      for (const s of all) by[Math.floor(s.index / 9)].push(s)
      const sides = by.flatMap((stickers, f): Side[] => {
        if (!stickers.length) return []
        const key = stickers.map(({ index, light }) => { let id = spots.get(light); if (id === undefined) spots.set(light, (id = spots.size)); return `${index % 9}.${id}` }).join()
        let got = asked.get(key)
        if (!got) asked.set(key, (got = { speaks: [], fit: [] }))
        return [{ f, stickers, ...got }]
      })
      return { look, name, sides, count: all.length }
    }))
    const whole = new Map<Known, Judged[]>()
    return (cube) => {
      let out = whole.get(cube)
      if (out) return out
      out = []
      for (const w of ways) {
        let speaks = 0, fit = 0
        for (const s of w.sides) {
          const id = cube.sides[s.f]
          if (s.speaks[id] === undefined) {
            let a = 0, b = 0
            for (const c of closeness(s.stickers, cube.colours, this.palette)) { a += Math.max(c, LOUDEST) - EVEN; b += c }
            s.speaks[id] = a; s.fit[id] = b
          }
          speaks += s.speaks[id]; fit += s.fit[id]
        }
        if (out.length === BEST.most && speaks <= out[BEST.most - 1].speaks) continue
        let i = out.length
        while (i > 0 && out[i - 1].speaks < speaks) i--
        out.splice(i, 0, { look: w.look, name: w.name, speaks, fit: fit / w.count })
        if (out.length > BEST.most) out.pop()
      }
      while (out.length > BEST.ways && out[out.length - 1].speaks < out[0].speaks - BEST.same) out.pop()
      whole.set(cube, out)
      return out
    }
  }

}

/** Another view: held another way, or stickers with other colours. */
export function changed(a: Look, b: Look): boolean {
  // The shape alone names the sides one of 24 ways, and not always the same.
  const { n, off } = NAMES.map((n) => ({ n, off: turnBetween(a.pose, named(b.pose, n)) })).reduce((x, y) => (y.off < x.off ? y : x))
  if (off > VIEW.degrees || Math.hypot(a.pose.t[0] - b.pose.t[0], a.pose.t[1] - b.pose.t[1]) > VIEW.shift) return true
  let other = 0
  for (const [i, was] of a.at) {
    const s = b.at.get(n.from[i])
    if (s && [0, 1, 2].reduce((d, c) => d + Math.abs(Math.log((s.light[c] + 0.05) / (was.light[c] + 0.05))), 0) > VIEW.light) other++
  }
  return other >= 2
}
