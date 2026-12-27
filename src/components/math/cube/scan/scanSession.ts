/**
 * Getting to know a cube while it is turned round in front of the camera (cube PRD §4.5) — pure: pictures in, what
 * to say and do out.
 *
 * Nothing is asked for in any order: whatever side faces the camera is read (`flatSides`), sticker by sticker over
 * several looks, so a finger or a glint only has to move on. Six sides are read TOGETHER. A nearly solved cube fits
 * more than one; the pictures where two sides are seen at once tell which. A side that does not fit the other five is
 * forgotten and wanted again (owner, 2026-12-26: never let the child mend a reading, just show it again).
 */
import { FACES, type Face } from '../../../../config/cube/cubeColors.ts'
import type { CubeState } from '../cubeModel.ts'
import { STANDARD, assemble, assembleAnyLayout, type Layout } from './assemble.ts'
import { NAMES, fitOf, halfway, looksIn, type Look, type Palette } from './cubeLook.ts'
import { lensOf } from './cubePose.ts'
import { NOMINAL, apart, labOf, lumaOf, nameCentres, readSides, turnSide, type Light, type Pixels, type ReadSide, type SideSample } from './facelets.ts'
import { oddestSides, readViews, readWhole } from './readWhole.ts'
import { faded, flatSides, isColourful, likeness, layOf, spotsOf, type Cells } from './sideFinder.ts'
import { findBlobs, findLattices, type Blob, type Lattice } from './stickerBlobs.ts'

/** Read alike so many times, and a sticker is certain; a side is in when all nine are. */
export const LOOKS_NEEDED = 4
/** Something that was a side for a blink is forgotten. */
const BLINK_MS = 1500
/** A cube is there, and its side will not become certain: say how to help it. */
const TILT_MS = 4000
/** Six sides that do not fit go on being looked at this long: every look makes them better. */
const PATIENCE_MS = 2500
const JUDGE_MS = 600
/** A side that does not fit is asked for again this often; then all of it from the start. */
const REDOS = 2
const NOTES = 15
/** The same side in other lights: by a lamp it is soon unlike the first look at it, but never unlike the last one. */
const VIEWS = 8
const NEW_VIEW = 6
/**
 * This near, a side is one that is in already, in stronger light; its middle and its third worst sticker count by
 * themselves, or two sides of a nearly solved cube become one (once in 1500 drawn pairs, all in very strong light).
 * When six do not fit, a little further will do.
 */
type Near = ReturnType<typeof faded>
const surely = (n: Near) => n.off < 14 && n.centre < 12 && n.third < 16
const likely = (n: Near) => n.off < 17
/** Pictures with two sides in them are kept as numbers, to tell alike cubes apart. */
const PAIRS = 40
const PAIR_GAP_MS = 120
/** So much better, added up over the pictures, before one of two cubes is believed. */
const TELLS = 0.35

/** In the order they are asked for when nothing comes by itself. */
export const ASK_ORDER: readonly Face[] = ['U', 'F', 'R', 'B', 'L', 'D']

export type ScanEvent =
  | { type: 'none' }
  /** A new side is in. */
  | { type: 'side'; count: number }
  /** Some stickers stay dark: the lamp shines in them, or a finger is in the way. */
  | { type: 'tilt' }
  /** More than one cube looks like this: two sides have to be seen at once. */
  | { type: 'ask' }
  /** This side does not fit the others: it is forgotten, and wanted once more. */
  | { type: 'redo'; side: Face }
  /** It still does not fit: all of it is forgotten. */
  | { type: 'restart' }
  | { type: 'known'; cube: CubeState; layout: Layout; palette: Palette }

/** Where the nine stickers lie in the picture, for the screen: which are certain, and whether the side is in. */
export interface Grid { spots: { x: number; y: number }[]; along: readonly number[]; down: readonly number[]; lit: readonly boolean[]; done: boolean }

interface Note { light: Light; worth: number }
interface Met { notes: Note[][]; cells: Cells; views: Cells[]; at: number; in: boolean }
interface Doubt { cubes: CubeState[]; layout: Layout; palette: Palette; sums: number[] }

const middle = (xs: number[]) => xs.sort((a, b) => a - b)[xs.length >> 1]
/** How well a cube with these colours would look like this, held the best way. */
const bestFit = (look: Look, cube: CubeState, layout: Layout, palette: Palette): number => {
  const seen = [...cube].map((f) => layout[f as Face]).join('')
  return Math.max(...NAMES.map((n) => fitOf(look, n, seen, palette)))
}
/** A cube with an odd layout has to look like the pairs of sides that were seen. */
const ODD = { looks: 4, fit: 0.56 }
const NONE_LIT: readonly boolean[] = Array<boolean>(9).fill(false)
/** How pale a look is: of one side the least pale has the truest colours. */
const pale = (cells: Cells) => { const own = cells.flatMap((l) => (l ? [Math.min(...l) / Math.max(0.01, ...l)] : [])); return own.reduce((s, v) => s + v, 0) / own.length }
const whiteness = (l: Light) => (Math.max(...l) > 0.97 ? 0 : Math.min(...l))

export class ScanSession {
  /** Which side each of `sides` is, as far as one can tell by now. */
  names: Face[] = []
  grid: Grid | null = null
  private met: Met[] = []
  private pairs: Look[] = []
  private pairAt = -Infinity
  private doubt: Doubt | null = null
  private fullAt = 0
  private judgedAt = 0
  private darkFrom = 0
  private tilted = false
  private readonly redone = new Set<Face>()

  /** The sides that are in, in the order they came. */
  get sides(): SideSample[] {
    const taken = this.met.filter((m) => m.in)
    // Only a white middle carries a mark: it is as white as the whitest sticker there is.
    const white = taken.flatMap((m) => m.cells).reduce<Light>((a, l) => (l && whiteness(l) > whiteness(a) ? l : a), [0, 0, 0])
    return taken.map((m) => m.cells.map((l) => l ?? white))
  }
  get count(): number { return this.names.length }
  /** The side to ask for when nothing new comes. */
  get wanted(): Face | null { return ASK_ORDER.find((f) => !this.names.includes(f)) ?? null }

  feed(px: Pixels, now: number): ScanEvent { return this.follow(findBlobs(px), px.width, px.height, now) }

  /** The same from the spots alone: a real try is written down as numbers and played again. */
  follow(blobs: readonly Blob[], width: number, height: number, now: number): ScanEvent {
    const lattices = findLattices(blobs), flat = flatSides(blobs, lattices)
    let fresh = false, here: { met: Met; quarters: number; lattice: Lattice } | null = null
    for (const f of flat) {
      const got = this.join(f.cells, f.facing, now)
      if (!got) continue
      here ??= { ...got, lattice: f.lattice }
      if (!got.met.in && lit(got.met).every(Boolean)) fresh = this.take(got.met) || fresh
    }
    this.met = this.met.filter((m) => m.in || now - m.at < BLINK_MS)
    this.show(lattices, here)
    this.remember(blobs, lattices, width, height, now)
    if (this.doubt) return this.weigh()
    if (fresh) {
      this.darkFrom = 0
      this.tilted = false
      this.fullAt = this.judgedAt = 0
      if (this.count < 6) return { type: 'side', count: this.count }
    }
    if (this.count === 6) return this.judge(now)
    // A cube is held up, and nothing comes of it.
    if (!here || here.met.in) this.darkFrom = 0
    else this.darkFrom ||= now
    if (this.darkFrom && !this.tilted && now - this.darkFrom > TILT_MS) { this.tilted = true; return { type: 'tilt' } }
    return { type: 'none' }
  }

  /** The side these nine belong to; a new one when they are like none. */
  private join(cells: Cells, facing: number, now: number): { met: Met; quarters: number } | null {
    const known = this.met.flatMap((met) => [met.cells, ...met.views].map((v) => ({ met, ...likeness(v, cells) })))
    const near = known.filter((k) => k.same).sort((a, b) => a.off - b.off)[0]
    // Neither one it knows nor clearly another: a blur, or a lamp in half of it.
    if (!near && known.some((k) => !k.other)) return null
    const met = near ? near.met : { notes: cells.map(() => []), cells: cells.map(() => null), views: [], at: now, in: false } as Met
    const quarters = near?.quarters ?? 0
    if (!near) this.met.push(met)
    met.at = now
    // Noted in the shade the side was first seen in, so notes from two places can be compared.
    const mine = turnSide(cells, quarters), dull = pale(cells) / 2
    if (!near || near.off > NEW_VIEW && met.views.every((v) => likeness(v, cells).off > NEW_VIEW)) { met.views.push(mine); if (met.views.length > VIEWS) met.views.splice(1, 1) }
    const shades = mine.flatMap((l, i) => { const k = met.cells[i]; return l && k ? [lumaOf(l) / Math.max(0.01, lumaOf(k))] : [] })
    const shade = shades.length ? Math.max(0.3, middle(shades)) : 1
    met.cells = mine.map((l, i) => {
      const notes = met.notes[i]
      if (l) {
        // Blown out by a lamp: it is noted, and gives way to any better look.
        const blown = l.filter((v) => v > 0.93).length >= 2
        notes.push({ light: [l[0] / shade, l[1] / shade, l[2] / shade], worth: facing - dull - (blown ? 1 : 0) })
        if (notes.length > NOTES) notes.shift()
      }
      if (!notes.length) return null
      const best = [...notes].sort((a, b) => b.worth - a.worth).slice(0, Math.max(3, Math.ceil(notes.length / 2)))
      return [0, 1, 2].map((c) => middle(best.map((n) => n.light[c]))) as unknown as Light
    })
    return { met, quarters }
  }

  /** False when it is a side that was in already. */
  private take(met: Met): boolean {
    const before = this.met.filter((m) => m.in)
    met.in = true
    if (this.merge(before.map((m) => [m, met]), surely)) return false
    // The same middle again with other stickers round it: the cube was turned meanwhile, and the older one is gone.
    const far = (m: Met) => (!m.cells[4] || !met.cells[4] ? (m.cells[4] === met.cells[4] ? 0 : 60) : apart(labOf(m.cells[4]), labOf(met.cells[4])))
    const twin = before.map((m) => ({ m, d: far(m) })).sort((a, b) => a.d - b.d)[0]
    if (twin && (twin.d < 8 || before.length === 6)) this.met = this.met.filter((m) => m !== twin.m)
    this.names = nameCentres(this.sides.map((s) => s[4]))
    return true
  }

  /** The two of these pairs that are most alike become one side, if they are one: the less pale look at it stays. */
  private merge(pairs: readonly (readonly [Met, Met])[], isOne: (n: Near) => boolean): boolean {
    const best = pairs.filter((p) => p.every((m) => isColourful(m.cells))).map(([a, b]) => ({ a, b, ...faded(a.cells, b.cells) })).filter(isOne).sort((x, y) => x.off - y.off)[0]
    if (!best) return false
    const { a, b, quarters } = best, stays = pale(a.cells) <= pale(b.cells) ? a : b, goes = stays === a ? b : a
    stays.views = [...stays.views, ...goes.views.map((v) => turnSide(v, stays === a ? quarters : -quarters))].slice(-VIEWS)
    stays.at = Math.max(a.at, b.at)
    this.met = this.met.filter((m) => m !== goes)
    this.names = nameCentres(this.sides.map((s) => s[4]))
    return true
  }

  private judge(now: number): ScanEvent {
    this.fullAt ||= now
    if (this.judgedAt && now - this.judgedAt < JUDGE_MS) return { type: 'none' }
    this.judgedAt = now
    const sides = this.sides, { read, cubes, layout } = judgeSides(sides, this.met.filter((m) => m.in).map((m) => [m.cells, ...m.views]))
    const palette = paletteOf(sides, read)
    if (cubes.length > 0 && (FACES.every((f) => layout[f] === f) || this.believable(cubes, layout, palette))) {
      this.doubt = { cubes, layout, palette, sums: cubes.map(() => 0) }
      if (cubes.length > 1) this.pairs.forEach((l) => this.add(l))
      return this.weigh(true)
    }
    if (now - this.fullAt < PATIENCE_MS) return { type: 'none' }
    const all = this.met.filter((m) => m.in)
    if (this.merge(all.flatMap((a, i) => all.slice(i + 1).map((b) => [a, b] as const)), likely)) {
      this.fullAt = this.judgedAt = 0
      return { type: 'redo', side: this.wanted! }
    }
    if (this.redone.size === REDOS) {
      this.forget()
      return { type: 'restart' }
    }
    const side = oddestSides(sides).find((f) => !this.redone.has(f))!
    this.redone.add(side)
    const taken = this.met.filter((m) => m.in), gone = taken[read.findIndex((r) => r.centre === side)]
    this.met = this.met.filter((m) => m !== gone)
    this.names = read.map((r) => r.centre).filter((f) => f !== side)
    this.fullAt = this.judgedAt = 0
    return { type: 'redo', side }
  }

  /**
   * Other colours opposite each other than on nearly every cube: rather one side was taken twice, in two lights. The
   * looks at two sides at once tell (his try begun 3 s later: such a cube fitted them 0.46, the right one 0.62).
   */
  private believable(cubes: readonly CubeState[], layout: Layout, palette: Palette): boolean {
    if (this.pairs.length < ODD.looks) return true
    const plain = halfway(palette, NOMINAL)
    return cubes.some((c) => middle(this.pairs.map((l) => bestFit(l, c, layout, plain))) > ODD.fit)
  }

  private forget(): void {
    this.met = []
    this.names = []
    this.pairs = []
    this.doubt = null
    this.redone.clear()
    this.fullAt = this.judgedAt = this.darkFrom = 0
  }

  // ── Alike cubes ───────────────────────────────────────────────────────────────────────────────────

  private remember(blobs: readonly Blob[], lattices: readonly Lattice[], width: number, height: number, now: number): void {
    if (now - this.pairAt < PAIR_GAP_MS) return
    const look = looksIn(null, lensOf(width, height), blobs, lattices).find(twoSides)
    if (!look) return
    this.pairAt = now
    this.pairs.push(look)
    if (this.pairs.length > PAIRS) this.pairs.shift()
    if (this.doubt) this.add(look)
  }
  /** How well each of the cubes would look like this. */
  private add(look: Look): void {
    const { cubes, layout, palette, sums } = this.doubt!
    const fits = cubes.map((c) => bestFit(look, c, layout, palette))
    // A look at something else, or a blur, tells nothing.
    if (Math.max(...fits) > 0.75) fits.forEach((f, i) => { sums[i] += f })
  }
  private weigh(first = false): ScanEvent {
    const { cubes, layout, palette, sums } = this.doubt!
    const order = sums.map((s, i) => ({ s, i })).sort((a, b) => b.s - a.s)
    if (order.length === 1 || order[0].s - order[1].s > TELLS) return { type: 'known', cube: cubes[order[0].i], layout, palette }
    return { type: first ? 'ask' : 'none' }
  }

  // ── For the screen ────────────────────────────────────────────────────────────────────────────────

  private show(lattices: readonly Lattice[], here: { met: Met; quarters: number; lattice: Lattice } | null): void {
    const l = here?.lattice ?? lattices.find((x) => x.count >= 6 && x.coloured >= 3)
    if (!l) { this.grid = null; return }
    const { along, down } = layOf(l)
    this.grid = { spots: spotsOf(l, along, down), along, down, lit: here ? turnSide(lit(here.met), -here.quarters) : NONE_LIT, done: !!here?.met.in }
  }
}

/** The middle needs no colour of its own once the eight round it are certain. */
const lit = (m: Met): boolean[] => {
  const sure = m.notes.map((n) => n.length >= LOOKS_NEEDED)
  return sure.map((s, i) => (i === 4 ? sure.every((x, k) => x || k === 4) : s))
}
/** Two sides with most of their stickers in sight. */
const twoSides = (l: Look): boolean => {
  const clear = [0, 0, 0, 0, 0, 0]
  l.at.forEach((s, i) => { if (s.clear) clear[Math.floor(i / 9)]++ })
  return l.miss < 0.12 && clear.filter((n) => n >= 6).length >= 2
}

/** From here on the whole-cube reading is trusted: in 540 spoiled scans no wrong one came above 14. */
export const SURE_MARGIN = 22
/** One sticker that is this clearly another colour is no glare: the pieces must not talk it away. */
const AGAINST = 20
/** All looks together say it more plainly: of 240 drawn cubes by a lamp 227 were certain (179 from one look), and none was wrong. */
const AGAINST_VIEWS = 6

/** The cubes these six sides can be. None = not sure enough. `views`: every look kept at each of them. */
export function judgeSides(sides: readonly SideSample[], views?: readonly (readonly Cells[])[]): { read: ReadSide[]; cubes: CubeState[]; layout: Layout } {
  const plain = readSides(sides)
  const got = assembleAnyLayout(plain)
  if (got) return { read: plain, ...got }
  const whole = readWhole(sides)
  if (whole && whole.margin >= SURE_MARGIN && whole.against < AGAINST) return { read: whole.read, cubes: assemble(whole.read), layout: STANDARD }
  const all = views && readViews(sides, views)
  if (all && all.margin >= SURE_MARGIN && all.against < AGAINST_VIEWS) return { read: all.read, cubes: assemble(all.read), layout: STANDARD }
  return { read: whole && whole.margin >= 0 && whole.against < AGAINST ? whole.read : plain, cubes: [], layout: STANDARD }
}

/** The six colours as they look today: the middling one of the nine, each side in its own shade. */
export function paletteOf(sides: readonly SideSample[], read: readonly ReadSide[]): Palette {
  const centre = (c: Face) => sides[read.findIndex((r) => r.centre === c)][4]
  const shades = sides.map((s, k) => middle(s.map((l, i) => lumaOf(l) / Math.max(0.01, lumaOf(centre(read[k].colors[i]))))))
  return Object.fromEntries(FACES.map((c) => {
    const mine = sides.flatMap((s, k) => s.flatMap((l, i) => (read[k].colors[i] === c ? [l.map((v) => v / Math.max(0.2, shades[k]))] : [])))
    return [c, [0, 1, 2].map((d) => middle(mine.map((l) => l[d]))) as unknown as Light]
  })) as unknown as Palette
}
