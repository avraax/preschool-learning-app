/**
 * Which cube is it by now, and how is it held? (cube PRD §4.7) — pure: pictures in, a belief out.
 *
 * Nothing is decided picture by picture. Every cube a few turns away is believed in a little, each held some way, and
 * every picture speaks for or against all of them. So two quick turns are found in the right order, and what one picture
 * made look like another turn is taken back by the next ones. (It decided turn by turn before: a turn that was not seen
 * was made again and again, and one wrong decision lost the cube for good; owner's try, 2026-12-27.)
 *
 * The colours are NOT learnt on the way: a cube believed in by mistake then taught its own colours.
 */
import { FACES, type Face } from '../../../../config/cube/cubeColors.ts'
import { ALL_TURNS, NORMAL, turnCube, turnFace, turnQuarters, type CubeState, type Turn } from '../cubeModel.ts'
import { CubeEyes, changed, soundOf, wholeOf, type Judged, type Known } from './cubeEyes.ts'
import { NAMES, looksIn, named, stickersOf, type Look, type Palette, type Sticker } from './cubeLook.ts'
import { lensOf, turnBetween, turnBy, type Lens, type Pose } from './cubePose.ts'
import type { Layout } from './assemble.ts'
import type { Blob } from './stickerBlobs.ts'

export interface Tracked { pose: Pose; lens: Lens; /** How well the colours fit, 0–1. */ fit: number; matched: number; visible: number; stickers: readonly Sticker[]; look: Look }

interface Belief { cube: Known; score: number; pose: Pose | null; at: number; fit: number; /** What the last picture said for it. */ speaks: number; look: number; name: number; /** Against it for how it is held (`upright`); not in the score. */ lean: number }

/** What a quarter turn costs, in stickers: that many have to speak for it. */
const TURN = 4
/** Two turns away is still believed in, or two quick ones are never found. */
const KEPT = { behind: 2 * TURN + 0.5, grow: TURN + 0.2, most: 420, holds: 3 }
/** A cube does not turn round between two pictures: free up to this, then dearer. */
const HOLD = { free: 20, aSecond: 120, unit: 25, most: 4 }
/** The same view says the same again: it counts less and less, or a glint that stays would talk a turn into being. */
const STALE = { ms: 2400, least: 0.05, picture: 200 }
/**
 * Judged at most this often, however many pictures there are. A quick iPad gives fifty a second, and what is smoothed from
 * picture to picture (`lately`) then forgot in a blink: a hand over the cube was let in as a turn nobody made (owner's
 * iPad, 2026-12-28). Between two judgements it is only followed, for the arrow.
 */
export const JUDGE_MS = 80
/** How well it has fitted lately: so much of it is the last picture. */
const LATELY = { part: 0.12, start: 0.72, covered: 0.25 }
const FITS = 0.5
/** So much better than the likeliest cube in this picture: it is let in, whatever it costs. */
const LET_IN = 1
/**
 * No cube that can be meant fits this picture nearly as well as they lately did: a hand, a side half way round. It says nothing about which
 * cube it is, and it moved the right one to a wrong grip, which cost it more than the next good picture gave.
 */
const CLEAR = { least: 0.5, under: 0.12 }
const MOMENT_MS = 600
/** Two cubes that look alike from here, in stickers. */
export const ALIKE = 0.2
/**
 * Lær asks for one side on top, and a side turned in FRONT looks just like the whole cube rolled over: seen straight on nothing tells them apart, and
 * a turn there was never seen (38 of 40 tries, held as the owner holds it). But nobody rolls the cube over to make a turn. So a way of holding it
 * with that side round at the edge has so much against it, from so many degrees on, and all of it so many further. It is no part of the score, and
 * counts only while ONE side is in sight (`alone`: so well the next one is seen): two sides say by themselves how it is held, also a cube that IS rolled over.
 */
const ROLLED = { cost: 9, from: 40, over: 25, alone: 0.6, two: 0.75, /** Seen from above or from below it is not rolled over: which way its top is "round" is only noise then, and no turn looks like it. */ towards: 0.8, /** Nobody rolls it over to make a turn, but to look below they do, and then nothing held upright looks like it, by so much. */ plain: 0.5 }
/** So much speaks against holding it like this, 0–1: the side that should be on top is round towards the edge, and nothing but the front is seen. */
export function rolledOver(pose: Pose, up: Face): number {
  const [x, y, z] = turnBy(pose.r, NORMAL[up]), next = [0, 1, 2].map((k) => Math.abs(pose.r[6 + k])).sort((a, b) => b - a)[1]
  const part = (v: number, from: number, over: number) => Math.max(0, Math.min(1, (v - from) / over))
  return part((Math.abs(Math.atan2(x, -y)) * 180) / Math.PI, ROLLED.from, ROLLED.over) * part(ROLLED.towards - Math.abs(z), 0, 0.3) * part(ROLLED.two - next, 0, ROLLED.two - ROLLED.alone)
}

const at = (cube: Known): Belief => ({ cube, score: 0, pose: null, at: 0, fit: 0, speaks: 0, look: 0, name: 0, lean: 0 })
const worth = (b: Belief): number => b.score - b.lean

export class CubeBelief {
  tracked: Tracked | null = null
  /** How well the likeliest cube has fitted lately, 0–1. */
  lately = LATELY.start
  /** For how long it has seen something NEW, in ms: a cube that lies still says nothing more. */
  looked = 0
  /** What the last judged picture said of each sticker of the likeliest cube, and how much of it was new, in ms. Null: nothing. */
  told: { stickers: readonly Sticker[]; close: readonly number[]; ms: number } | null = null
  /** Lær: this side is on top all the time (`ROLLED`). */
  private upright: Face | null = null
  private readonly eyes: CubeEyes
  private all: Belief[]
  private view: { look: Look; at: number } | null = null
  private last = 0
  private poseAt = 0
  private judged: ((cube: Known) => readonly Judged[]) | null = null
  /** How each hold of the last judged picture stands. */
  private poses: Pose[][] = []
  private kept: readonly Known[] = []

  constructor(cube: CubeState, layout?: Layout, palette?: Palette) {
    this.eyes = new CubeEyes(layout, palette)
    this.all = [at(this.eyes.know(cube))]
  }

  /** The likeliest cube, and how far it is ahead of every other one. */
  get best(): { cube: CubeState; ahead: number; fit: number } {
    const [top] = this.all, other = this.all.find((b) => b.cube !== top.cube)
    return { cube: top.cube.state, ahead: other ? worth(top) - worth(other) : Infinity, fit: top.fit }
  }
  /**
   * The likeliest cube, and of two that look alike from here the one that was ASKED for. A whole cube held straight looks the
   * same with its front turned once more, and the game waited for what it could not see while the child turned on (owner's
   * iPad, 2026-12-29). So one more turn that nothing in sight speaks for or against does not count, however far ahead: if it
   * WAS made, the one that was asked for was made too, and the other is seen next. The cube before the turn (`was`) always counts.
   */
  simplest(was: CubeState, asked: CubeState | undefined): { cube: CubeState; ahead: number; fit: number; unsure?: boolean } {
    const mine = this.all.find((b) => b.cube.state === asked), [top] = this.all
    if (!mine) return this.best
    const more = this.eyes.nextTo(mine.cube), says = this.suits(mine.cube.state)
    const counts = (b: Belief) => b.cube !== mine.cube && (b.cube.state === was || !more.includes(b.cube) || Math.abs(this.suits(b.cube.state) - says) > ALIKE)
    // In Lær the side in front is straight to the camera, and near the end it is all but one colour: while a row was on its way round, "that one and
    // the front" got ahead, and stayed there though the asked one alone fitted as well as anything by then. The child was told to turn it back.
    if (this.upright && top.cube !== mine.cube && top.cube.state !== was && says > this.suits(was) + ALIKE && says >= this.suits(top.cube.state) - ALIKE) return { cube: mine.cube.state, ahead: this.behind(was), fit: this.judged?.(mine.cube)[0]?.fit ?? 0, unsure: true }
    if (counts(top)) return this.best
    const other = this.all.find(counts)
    return { cube: mine.cube.state, ahead: other ? worth(top) - worth(other) : Infinity, fit: mine === top ? top.fit : this.judged?.(mine.cube)[0]?.fit ?? mine.fit }
  }
  /** So much better than the likeliest cube another one fits the last picture, in stickers. */
  get outdone(): number { const [top] = this.all; return this.all.reduce((n, b) => (b.cube === top.cube ? n : Math.max(n, b.speaks - top.speaks)), 0) }
  /** How far this cube is behind the likeliest one. */
  behind(cube: CubeState): number { const b = this.all.find((x) => x.cube.state === cube); return b ? worth(this.all[0]) - worth(b) : Infinity }

  /** It is this one, whatever else was ahead until now (`unsure`). */
  trust(cube: CubeState): void {
    const mine = this.all.filter((b) => b.cube.state === cube), high = worth(this.all[0])
    if (!mine.length) return
    const by = high - Math.max(...mine.map(worth))
    for (const b of this.all) b.score += mine.includes(b) ? by : -TURN
    this.all.sort((a, b) => worth(b) - worth(a))
    const top = this.all[0].score
    for (const b of this.all) b.score -= top
  }

  /** From now on this side is on top; null: nobody knows. What was unlikely until now stays as unlikely, or a cube held on its head won in that moment. */
  stand(up: Face | null): void {
    if (up === this.upright) return
    this.upright = up
    for (const b of this.all) { b.score = worth(b); b.lean = 0 }
  }

  /** These are never given up, whatever a few bad pictures say: the cube it was, and the one that is asked for. */
  keep(cubes: readonly CubeState[]): void { this.kept = cubes.map((c) => this.eyes.know(c)) }
  /**
   * How much of what is in sight right now speaks for this cube, in stickers; however it is held, but in Lær never rolled over: the front turned the
   * WRONG way was as good as the turn that was asked for, half round, and it was praised and then blamed (2026-12-31).
   */
  suits(cube: CubeState): number { return this.judged?.(this.eyes.know(cube)).reduce((n, j) => Math.max(n, j.speaks - this.against(this.poses[j.look][j.name])), -Infinity) ?? 0 }
  private against(pose: Pose): number { return this.upright ? ROLLED.cost * rolledOver(pose, this.upright) : 0 }

  /** Could this turn be told from what is in sight? */
  telling(turn: Turn): boolean {
    const [{ cube: { state } }] = this.all, after = turnCube(state, turn), own = FACES.indexOf(turnFace(turn))
    return !!this.tracked?.stickers.some((s) => s.clear && (this.upright || Math.floor(s.index / 9) !== own) && state[s.index] !== after[s.index])
  }

  follow(spots: readonly Blob[], width: number, height: number, now: number): void {
    const lens = lensOf(width, height), before = this.all[0].pose && now - this.poseAt < MOMENT_MS ? this.all[0].pose : null
    const seen = looksIn(null, lens, spots, undefined, before), sound = soundOf(seen)
    this.tracked = this.told = null
    const weighed = !!sound.length && this.weigh(sound, now)
    this.place(sound.length ? sound : seen.slice(0, 2), lens, now, weighed)
    // What the last picture said of them goes on being asked for (`simplest`, `suits`): it was thrown away here, and a long game broke.
    if (this.eyes.size > 6000) { this.eyes.forget([...this.all.map((b) => b.cube), ...this.kept]) }
  }

  /** False: seen before, and it says nothing new. */
  private weigh(looks: readonly Look[], now: number): boolean {
    if (now - this.last < JUDGE_MS) return false
    if (!this.view || looks.every((l) => changed(this.view!.look, l))) this.view = { look: looks[0], at: now }
    const fresh = Math.exp((this.view.at - now) / STALE.ms), weight = fresh * Math.min(1, (now - this.last) / STALE.picture)
    this.last = now
    this.looked += weight * STALE.picture
    if (fresh < STALE.least) return false
    const judged = (this.judged = this.eyes.judge(looks)), poses = (this.poses = looks.map((l) => NAMES.map((n) => named(l.pose, n))))
    let fits = 0
    for (const b of this.all) if (this.all[0].score - b.score <= KEPT.grow) for (const c of [b.cube, ...this.eyes.nextTo(b.cube)]) fits = Math.max(fits, judged(c)[0]?.fit ?? 0)
    // Hands at work for some seconds, and it was "another cube", of which all sides had to be shown again (owner, 2026-12-29):
    // what is seen with a hand on it says little about how badly it fits. Not nothing, or a cube that WAS mixed is found out late.
    const all = looks.some(wholeOf), fitted = (fit: number) => { this.lately += (fit - this.lately) * LATELY.part * fresh * (all || fit > this.lately ? 1 : LATELY.covered) }
    if (fits < Math.max(CLEAR.least, this.lately - CLEAR.under)) { fitted(fits); return false }
    const next = new Map<Known, (Belief | undefined)[]>(), old = new Map<Pose, Float64Array>()
    /** What it costs that the cube was held like that a moment ago. */
    const heldCost = (b: Belief, j: Judged): number => {
      if (!b.pose) return 0
      let row = old.get(b.pose)
      if (!row) old.set(b.pose, (row = new Float64Array(looks.length * 24).fill(-1)))
      const i = j.look * 24 + j.name
      if (row[i] < 0) row[i] = Math.min(HOLD.most, Math.max(0, turnBetween(b.pose, poses[j.look][j.name]) - HOLD.free - (HOLD.aSecond * (now - b.at)) / 1000) / HOLD.unit)
      return row[i]
    }
    const add = (b: Belief, cube: Known, cost: number) => {
      let mine = next.get(cube)
      if (!mine) next.set(cube, (mine = []))
      judged(cube).forEach((j, i) => {
        const score = b.score - cost - heldCost(b, j) + weight * j.speaks, was = mine[i]
        if (!was || score > was.score) { const pose = poses[j.look][j.name]; mine[i] = { cube, score, pose, at: now, fit: j.fit, speaks: j.speaks, look: j.look, name: j.name, lean: this.against(pose) } }
      })
    }
    const top = this.all[0].score, grown = new Set<Known>()
    for (const b of this.all) {
      add(b, b.cube, 0)
      // The best hold of a cube is enough to go on from.
      if (top - b.score > KEPT.grow || grown.has(b.cube)) continue
      grown.add(b.cube)
      this.eyes.nextTo(b.cube).forEach((c, i) => add(b, c, (turnQuarters(ALL_TURNS[i]) === 2 ? 2 : 1) * TURN))
    }
    if (this.upright) {
      // Seen from below, or on its head: said for only by how badly everything else fits. Without this it lost to a cube with two turns nobody made.
      let right = -Infinity
      next.forEach((mine) => { for (const b of mine) if (b && !b.lean && b.score > top - KEPT.behind) right = Math.max(right, b.speaks) })
      next.forEach((mine) => { for (const b of mine) if (b && b.lean) b.lean *= Math.max(0, Math.min(1, 2 - (b.speaks - right) / ROLLED.plain)) })
    }
    const best: Belief[] = []
    let high = -Infinity, says = 0
    next.forEach((mine) => { for (const b of mine) if (b && worth(b) > high) { high = worth(b); says = b.speaks } })
    next.forEach((mine) => {
      mine.sort((a, b) => worth(b!) - worth(a!))
      // A half turn and another grip at once cost more than anything may: the right cube fitted best for a minute and was never asked.
      const [b] = mine
      // Never one that would have to be rolled over: let in for that, it won as soon as it was seen upright, with two turns nobody made.
      if (!b!.lean && b!.score < high - KEPT.behind && b!.speaks > says + LET_IN) b!.score = high - KEPT.behind
      mine.slice(0, KEPT.holds).forEach((b, i) => { if (worth(b!) >= high - (i ? TURN : KEPT.behind)) best.push(b!) })
    })
    best.sort((a, b) => worth(b) - worth(a))
    if (best.length > KEPT.most) best.length = KEPT.most
    // A side turned in front looks as if the cube were rolled over, and that costs no turn: it got further ahead with every one that was made.
    if (this.upright) { const right = best.reduce((n, b) => (b.lean ? n : Math.max(n, b.score)), -Infinity); if (right > -Infinity) for (const b of best) if (b.lean) b.score = Math.min(b.score, right) }
    best.sort((a, b) => worth(b) - worth(a))
    for (const b of best) b.score -= high
    for (const c of this.kept) {
      const mine = next.get(c)?.[0] ?? this.all.find((b) => b.cube === c)
      if (mine && !best.some((b) => b.cube === c)) best.push({ ...mine, score: -KEPT.behind })
    }
    this.all = best
    fitted(best[0].fit)
    const stickers = stickersOf(looks[best[0].look], NAMES[best[0].name])
    this.told = { stickers, close: this.eyes.close(stickers, best[0].cube), ms: weight * STALE.picture }
    return true
  }

  /** Where it is right now: for the arrow. */
  private place(looks: readonly Look[], lens: Lens, now: number, weighed: boolean): void {
    const [top] = this.all
    if (!looks.length) return
    let look = looks[top.look], name = top.name, fit = top.fit
    if (!weighed) {
      const near = !!top.pose && now - top.at < MOMENT_MS
      const way = this.eyes.judge(looks)(top.cube).find((j) => !near || turnBetween(top.pose!, named(looks[j.look].pose, NAMES[j.name])) < 35)
      if (!way) return
      look = looks[way.look]; name = way.name; fit = way.fit
      if (fit >= FITS) for (const b of this.all) if (b.cube === top.cube && b.pose === top.pose) { b.pose = named(look.pose, NAMES[name]); b.at = now }
    }
    if (fit < FITS) return
    this.poseAt = now
    this.tracked = { pose: named(look.pose, NAMES[name]), lens, fit, matched: look.matched, visible: look.visible, stickers: stickersOf(look, NAMES[name]), look }
  }
}

/**
 * The sides on which it is SEEN that this turn was made: of the three stickers that move there, two at least get another colour.
 * On another one the arrow would lie on a row that looks the same afterwards, and nobody could say whether it was done.
 */
export function sidesThatTell(cube: CubeState, turn: Turn): Face[] {
  const after = turnCube(cube, turn), n = (f: Face) => { const k = FACES.indexOf(f) * 9; return Array.from({ length: 9 }, (_, i) => cube[k + i] !== after[k + i]).filter(Boolean).length }
  const beside = FACES.filter((f) => f !== turnFace(turn) && n(f) > 0), well = beside.filter((f) => n(f) > 1)
  return well.length ? well : beside
}

/** The side beside the turning one where most stickers change, so the one to show; null when none does. `but`: these were shown. */
export function sideToShow(cube: CubeState, turn: Turn, but: readonly Face[] = []): Face | null {
  const after = turnCube(cube, turn)
  const changed = FACES.map((f, k) => ({ f, n: Array.from({ length: 9 }, (_, i) => cube[k * 9 + i] !== after[k * 9 + i]).filter(Boolean).length }))
  const best = changed.filter((c) => c.f !== turnFace(turn) && !but.includes(c.f)).reduce<{ f: Face; n: number } | null>((a, b) => (b.n > (a?.n ?? 0) ? b : a), null)
  return best?.f ?? null
}
