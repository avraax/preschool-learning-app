/**
 * Getting to know a cube while it is turned round in front of the camera (cube PRD §4.5) — pure: pictures in, what
 * to say and do out.
 *
 * Nothing is asked for in any order: whatever side faces the camera is read (`flatSides`), sticker by sticker over
 * several looks, so a finger or a glint only has to move on. Six sides are read TOGETHER. A nearly solved cube fits
 * more than one; the pictures where two sides are seen at once tell which. When they do not fit, one is shown again (owner,
 * 2026-12-26: never let the child mend a reading), but NOTHING seen is thrown away: any six of it may be the cube. It once
 * threw away the good white side because green was in twice, and then asked for one it had (2026-12-27).
 */
import { FACES, type Face } from '../../../../config/cube/cubeColors.ts'
import type { CubeState } from '../cubeModel.ts'
import { STANDARD, assemble, assembleAnyLayout, isStandard, type Layout } from './assemble.ts'
import { NAMES, fitOf, halfway, looksIn, type Look, type Palette } from './cubeLook.ts'
import { lensOf } from './cubePose.ts'
import { NOMINAL, apart, centresCost, labOf, lumaOf, nameCentres, readSides, turnSide, type Light, type Pixels, type ReadSide, type SideSample } from './facelets.ts'
import { readTogether } from './readTogether.ts'
import { alike, filled, flatSides, isColour, layOf, spotsOf, type Cells } from './sideFinder.ts'
import { findBlobs, findLattices, type Blob, type Lattice } from './stickerBlobs.ts'

/** Read alike so many times, and a sticker is certain; a side is in when all nine are. */
export const LOOKS_NEEDED = 4
/** A slow device gets fewer pictures: then three are enough, if they are this far apart. */
const LONG_ENOUGH_MS = 400
/** A quick camera shows the same moment many times: only pictures so far apart count as two. */
const NOTE_MS = 80
/** Something that was a side for a blink is forgotten; but turned away and back again, it goes on where it was. */
const BLINK_MS = 4000
/** A cube is there, and its side will not become certain: say how to help it. */
const TILT_MS = 4000
/** Six sides that do not fit go on being looked at this long: every look makes them better. */
const PATIENCE_MS = 2500
/** And a little longer while there are sixes to try: a side was asked for again, and a moment later the cube was known. */
const STILL_TRYING_MS = 1500
const JUDGE_MS = 600
/** So many sixes are tried before new looks are waited for. */
const SIXES = 24
const NAMINGS = [0, 1, 2, -1]
/** A side that does not fit is asked for again this often; then all of it from the start. */
const REDOS = 2
const NOTES = 15
/** The same side in other lights: by a lamp it is soon unlike the first look at it, but never unlike the last one. */
const VIEWS = 8
const NEW_VIEW = 6
/** Looks that are not counted, but may be the right ones. */
const SPARES = 4
/** A side that is not clearly a new one is taken for one after so long. */
const UNSURE_MS = 500
/** Nothing new for so long: maybe one side was once taken for another. Then a look must be like the side itself, not like one of its looks. */
const STRICT_MS = 8000
/**
 * Two middles of one colour, the light evened out: six sides have six colours. In the owner's tries the same middle was up
 * to 14 off itself, two others never nearer than 22. Taken for two sides, green pushed the white side out, and he was
 * asked for one that was in already (2026-12-27).
 */
const SAME_MIDDLE = 18
const even = (l: Light) => { const k = 0.35 / Math.max(0.01, lumaOf(l)); return labOf([l[0] * k, l[1] * k, l[2] * k]) }
/** A middle that cannot be read is the maker's mark on the white one. */
const middlesApart = (one: Met, other: Met): number => {
  const a = one.cells[4], b = other.cells[4]
  return a && b ? apart(even(a), even(b)) : a === b ? 0 : 60
}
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

interface Note { light: Light; worth: number; at: number }
interface Met { id: number; /** Pictures it was in. */ looks: number; /** Looks that were new. */ news: number; notes: Note[][]; cells: Cells; views: Cells[]; at: number; /** When it was last read, not only seen. */ read: number; in: boolean; /** Another look at a side that is in: in its place when that one does not fit. */ spare?: boolean }
interface Doubt { cubes: CubeState[]; layout: Layout; palette: Palette; sums: number[] }

const middle = (xs: number[]) => xs.sort((a, b) => a - b)[xs.length >> 1]
/** How well a cube with these colours would look like this, held the best way. */
const bestFit = (look: Look, cube: CubeState, layout: Layout, palette: Palette): number => {
  const seen = [...cube].map((f) => layout[f as Face]).join('')
  return Math.max(...NAMES.map((n) => fitOf(look, n, seen, palette)))
}
/** A cube with an odd layout has to look like the pairs of sides that were seen. */
const ODD = { looks: 4, fit: 0.56 }
/** The middle was never to be read, in many looks: the maker's mark is on it, so it is the white one. */
const isMarked = (m: Met): boolean => m.looks >= LOOKS_NEEDED && !m.notes[4].length
const isIn = (m: Met): boolean => m.in || !!m.spare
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
  private redone = 0
  private unsureFrom = 0
  private unsureAt = 0
  /** The sixes still to be tried. */
  private queue: { six: Met[]; /** Which way the middles are named; -1: other colours opposite each other. */ nth: number }[] | null = null
  private weak: Met | null = null
  /** Sixes that were tried, with the looks there were then: only something new makes it worth another try. */
  private tried = new Set<string>()
  private ids = 0
  private oddAsked = false
  private newAt = Infinity

  /** The sides that are in, in the order they came. */
  get sides(): SideSample[] {
    return samplesOf(this.met.filter((m) => m.in))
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
      if (!isIn(got.met) && lit(got.met).every(Boolean)) fresh = this.take(got.met, now) || fresh
    }
    this.met = this.met.filter((m) => isIn(m) || now - m.at < BLINK_MS)
    this.show(lattices, here)
    this.remember(blobs, lattices, width, height, now)
    if (this.doubt) return this.weigh()
    if (fresh) {
      this.darkFrom = 0
      this.tilted = false
      this.fullAt = 0
      if (this.count < 6) return { type: 'side', count: this.count }
    }
    if (this.met.filter(isIn).length >= 6) { const e = this.judge(now); if (e.type !== 'none' || this.count === 6) return e }
    // A cube is held up, and nothing comes of it.
    if (!here || isIn(here.met)) this.darkFrom = 0
    else this.darkFrom ||= now
    if (this.darkFrom && !this.tilted && now - this.darkFrom > TILT_MS) { this.tilted = true; return { type: 'tilt' } }
    return { type: 'none' }
  }

  /** The side these nine belong to; a new one when they are like none. */
  private join(cells: Cells, facing: number, now: number): { met: Met; quarters: number } | null {
    const strict = now - this.newAt > STRICT_MS
    const known = this.met.filter((m) => !m.spare && !(isMarked(m) && isColour(cells[4]))).flatMap((met) => [met.cells, ...(strict ? [] : met.views.map((v) => filled(v, met.cells)))].map((v) => ({ met, ...alike(v, cells) })))
    const near = known.filter((k) => k.same).sort((a, b) => a.off - b.off)[0]
    // Neither one it knows nor clearly another: a blur, or a lamp in half of it. But not for long: a side is never refused.
    // Something seen for a blink is nobody to be compared with.
    if (!near && known.some((k) => !k.other && k.met.looks >= LOOKS_NEEDED)) {
      this.unsureFrom ||= now
      this.unsureAt = now
      if (now - this.unsureFrom < UNSURE_MS) return null
    } else if (now - this.unsureAt > BLINK_MS) this.unsureFrom = 0
    const met = near ? near.met : { id: ++this.ids, looks: 0, news: 0, notes: cells.map(() => []), cells: cells.map(() => null), views: [], at: now, read: -Infinity, in: false } as Met
    const quarters = near?.quarters ?? 0
    if (!near) this.met.push(met)
    met.at = now
    if (now - met.read < NOTE_MS) return { met, quarters }
    met.read = now
    met.looks++
    // Noted in the shade the side was first seen in, so notes from two places can be compared.
    const mine = turnSide(cells, quarters), dull = pale(cells) / 2
    if (!near || near.off > NEW_VIEW && met.views.every((v) => alike(v, cells).off > NEW_VIEW)) { met.news++; met.views.push(mine); if (met.views.length > VIEWS) met.views.splice(1, 1) }
    const shades = mine.flatMap((l, i) => { const k = met.cells[i]; return l && k ? [lumaOf(l) / Math.max(0.01, lumaOf(k))] : [] })
    const shade = shades.length ? Math.max(0.3, middle(shades)) : 1
    met.cells = mine.map((l, i) => {
      const notes = met.notes[i]
      if (l) {
        // Blown out by a lamp: it is noted, and gives way to any better look.
        const blown = l.filter((v) => v > 0.93).length >= 2
        notes.push({ light: [l[0] / shade, l[1] / shade, l[2] / shade], worth: facing - dull - (blown ? 1 : 0), at: now })
        if (notes.length > NOTES) notes.shift()
      }
      if (!notes.length) return null
      const best = [...notes].sort((a, b) => b.worth - a.worth).slice(0, Math.max(3, Math.ceil(notes.length / 2)))
      return [0, 1, 2].map((c) => middle(best.map((n) => n.light[c]))) as unknown as Light
    })
    return { met, quarters }
  }

  /** False when it is a side that was in already. Nothing is thrown away: a look that is not counted may still be the right one. */
  private take(met: Met, now: number): boolean {
    const before = this.met.filter((m) => m.in)
    met.in = true
    this.newAt = now
    this.queue = null
    const twin = before.map((m) => ({ m, d: middlesApart(m, met) })).sort((a, b) => a.d - b.d)[0]
    // One middle too many, or the same one again: the cube was turned meanwhile, or it is a glint. The older look steps back.
    const gone = twin && twin.d < SAME_MIDDLE ? twin.m : before.length === 6 ? this.mostAlike([...before, met]) : null
    if (gone) this.stepBack(gone)
    this.rename()
    return !twin || twin.d >= SAME_MIDDLE || this.count === 6
  }
  private mostAlike(all: readonly Met[]): Met {
    const pairs = all.flatMap((a, i) => all.slice(i + 1).map((b) => ({ a, d: middlesApart(a, b) })))
    return pairs.reduce((x, y) => (y.d < x.d ? y : x)).a
  }
  private stepBack(met: Met): void {
    met.in = false
    met.spare = true
    const spares = this.met.filter((m) => m.spare)
    if (spares.length > SPARES) this.met = this.met.filter((m) => m !== spares[0])
  }
  private rename(): void { this.names = nameCentres(this.sides.map((s) => s[4])) }

  /** Any six of all that was seen that are one cube. One six per picture, the likeliest first, so no picture waits. */
  private judge(now: number): ScanEvent {
    if (this.count === 6) this.fullAt ||= now
    if (!this.queue || (!this.queue.length && now - this.judgedAt > JUDGE_MS)) { 
      const fresh = sixesOf(this.met.filter(isIn)).filter((six) => !this.tried.has(this.keyOf(six)))
      this.queue = NAMINGS.flatMap((nth) => fresh.filter((six) => nth === 0 || fresh.length === 1 || six.every((m) => m.in)).map((six) => ({ six, nth })))
      this.judgedAt = now
    }
    const next = this.queue.shift()
    if (next) {
      const { six, nth } = next
      this.tried.add(this.keyOf(six))
      const sides = samplesOf(six), views = six.map((m) => [m.cells, ...m.views])
      const got = nth < 0 ? judgeOdd(sides, views) : judgeSides(sides, views, nth)
      if (!got) return { type: 'none' }
      const { read, cubes, layout, worst, cost } = got, odd = nth < 0
      if (nth === 0 && six.every((m) => m.in)) this.weak = cost === Infinity ? null : six[read.findIndex((r) => r.centre === worst)] ?? null
      const palette = paletteOf(sides, read)
      // Two sides at once have to be seen before other colours opposite each other are believed.
      if (odd && this.pairs.length < ODD.looks && !this.oddAsked) { this.oddAsked = true; return { type: 'ask' } }
      if (cubes.length > 0 && (!odd || this.believable(cubes, layout, palette))) {
        for (const m of this.met) { m.in = six.includes(m); m.spare = !m.in }
        this.names = read.map((r) => r.centre)
        this.doubt = { cubes, layout, palette, sums: cubes.map(() => 0) }
        if (cubes.length > 1) this.pairs.forEach((l) => this.add(l))
        return this.weigh(true)
      }
    }
    if (this.count < 6 || now - this.fullAt < PATIENCE_MS + (this.queue.length ? STILL_TRYING_MS : 0)) return { type: 'none' }
    if (this.redone === REDOS) {
      this.forget()
      return { type: 'restart' }
    }
    // The one that fits worst is shown again. It is not forgotten: whichever look fits is the one that counts.
    this.redone++
    this.stepBack(this.weak && this.weak.in ? this.weak : this.mostAlike(this.met.filter((m) => m.in)))
    this.rename()
    this.fullAt = 0
    this.newAt = now
    return { type: 'redo', side: this.wanted! }
  }

  /**
   * Other colours opposite each other than on nearly every cube: rather one side was taken twice, in two lights. The
   * looks at two sides at once tell (his try begun 3 s later: such a cube fitted them 0.46, the right one 0.62).
   */
  private believable(cubes: readonly CubeState[], layout: Layout, palette: Palette): boolean {
    if (this.pairs.length < ODD.looks) return false
    const plain = halfway(palette, NOMINAL)
    return cubes.some((c) => middle(this.pairs.map((l) => bestFit(l, c, layout, plain))) > ODD.fit)
  }

  private keyOf(six: readonly Met[]): string { return `${six.map((m) => `${m.id}.${m.news}.${Math.min(2, m.looks >> 3)}`).join()} ${this.pairs.length >= ODD.looks}` }

  private forget(): void {
    this.tried.clear()
    this.oddAsked = false
    this.met = []
    this.names = []
    this.pairs = []
    this.doubt = this.queue = this.weak = null
    this.redone = this.fullAt = this.judgedAt = this.darkFrom = 0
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
    this.grid = { spots: spotsOf(l, along, down), along, down, lit: here ? turnSide(lit(here.met), -here.quarters) : NONE_LIT, done: !!here && isIn(here.met) }
  }
}

/** The middle needs no colour of its own once the eight round it are certain. */
const lit = (m: Met): boolean[] => {
  const sure = m.notes.map((n) => n.length >= LOOKS_NEEDED || n.length === LOOKS_NEEDED - 1 && n[n.length - 1].at - n[0].at >= LONG_ENOUGH_MS)
  return sure.map((s, i) => (i === 4 ? sure.every((x, k) => x || k === 4) : s))
}
/** Two sides with most of their stickers in sight. */
const twoSides = (l: Look): boolean => {
  const clear = [0, 0, 0, 0, 0, 0]
  l.at.forEach((s, i) => { if (s.clear) clear[Math.floor(i / 9)]++ })
  return l.miss < 0.12 && clear.filter((n) => n >= 6).length >= 2
}

/** Only a white middle carries a mark, so it cannot be read: it is as white as the whitest sticker there is. */
const samplesOf = (all: readonly Met[]): SideSample[] => {
  const lights = all.flatMap((m) => m.cells.flatMap((l) => (l ? [l] : [])))
  const most = (of: (l: Light) => number) => lights.reduce<Light>((a, l) => (of(l) > of(a) ? l : a), [0, 0, 0])
  // One that is cut off may be a glare; in strong light there is no other.
  const clear = most(whiteness), white = whiteness(clear) > 0.2 ? clear : most((l) => Math.min(...l))
  return all.map((m) => m.cells.map((l) => l ?? white))
}
function pick6(all: readonly Met[]): Met[][] {
  const pick = (from: number, left: number): Met[][] => (left === 0 ? [[]] : all.slice(from).flatMap((m, i) => pick(from + i + 1, left - 1).map((r) => [m, ...r])))
  return pick(0, 6)
}
/** Every six of these, the ones whose middles are most like the six colours first; with two middles alike only if there is no other. */
function sixesOf(all: readonly Met[]): Met[][] {
  const alone = (m: Met, rest: readonly Met[]) => rest.every((r) => middlesApart(m, r) >= SAME_MIDDLE)
  const found = pick6(all), clear = found.filter((six) => six.every((m, i) => alone(m, six.slice(i + 1))))
  return (clear.length ? clear : found).map((six) => ({ six, cost: centresCost(samplesOf(six).map((side) => side[4])) - six.filter((m) => m.in).length * 6 })).sort((a, b) => a.cost - b.cost).slice(0, SIXES).map((x) => x.six)
}

/**
 * When six sides are surely one cube: near to it in everything, or far ahead of every other cube. Before a real lamp all is
 * further off (the owner's scans: cost 14–99, but ahead by 20–38). Of the wrong sixes (a side twice, one missing) none was
 * ahead by more than 14, and none that was near had fewer than two stickers against it.
 */
export const SURE = { near: { margin: 5, cost: 45, against: 3 }, ahead: { margin: 18, cost: 130, against: 8 }, far: { margin: 24, cost: 130, against: 16 } }
export const isSure = (r: { margin: number; cost: number; against: number }): boolean => Object.values(SURE).some((s) => r.margin >= s.margin && r.cost < s.cost && r.against < s.against)

export interface Judged { read: ReadSide[]; cubes: CubeState[]; layout: Layout; cost: number; worst: Face }
/** The cubes these six sides can be. None = not sure enough. `views`: every look kept at each of them; `nth`: see `readSides`. */
export function judgeSides(sides: readonly SideSample[], views: readonly (readonly Cells[])[] = sides.map((s) => [s]), nth = 0): Judged {
  const r = readTogether(sides, views, STANDARD, nth)
  return { read: r.read, cubes: isSure(r) ? assemble(r.read) : [], layout: STANDARD, cost: r.cost, worst: r.worst }
}
/**
 * The same with other colours opposite each other. Nonsense can be put together in one of thirty layouts too, so this comes
 * when nothing else is left, and it has to be as sure as any other cube.
 */
export function judgeOdd(sides: readonly SideSample[], views: readonly (readonly Cells[])[] = sides.map((s) => [s])): Judged | null {
  const odd = assembleAnyLayout(readSides(sides))
  if (!odd || isStandard(odd.layout)) return null
  const r = readTogether(sides, views, odd.layout)
  return isSure(r) ? { read: r.read.map((s) => ({ centre: odd.layout[s.centre], colors: s.colors.map((c) => odd.layout[c]) })), cubes: assemble(r.read), layout: odd.layout, cost: r.cost, worst: odd.layout[r.worst] } : null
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
