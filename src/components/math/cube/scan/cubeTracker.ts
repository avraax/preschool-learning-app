/**
 * Following the child's own cube, held any way (cube PRD §4.7) — pure: pictures in, a pose out.
 *
 * Nothing is remembered that the next picture cannot give again: every picture is searched from nothing, and
 * the last pose is only one more suggestion. So a cube that left and came back is found like the first time.
 * WHICH way it is held is told by its colours, which are known: 24 ways fit the shape, one fits the stickers.
 */
import type { CubeState } from '../cubeModel.ts'
import { NAMES, fitOf, held, learned, looksIn, named, stickersOf, type Look, type Name, type Palette, type Sticker } from './cubeLook.ts'
import { lensOf, turnBetween, type Lens, type Pose } from './cubePose.ts'
import { NOMINAL, type Pixels } from './facelets.ts'
import { findBlobs, findLattices, type Blob } from './stickerBlobs.ts'

export interface Tracked {
  pose: Pose
  lens: Lens
  /** How well the colours fit, 0–1. */
  fit: number
  /** Stickers found where they should be, of those that can be seen. */
  matched: number
  visible: number
  stickers: readonly Sticker[]
  look: Look
}

/** Below this it is not this cube. In the owner's tries the right cube gave 0.8 and more, a wrong look 0.4 and less. */
const FITS = 0.55
/** The way it was held a moment ago is believed until another fits this much better. */
const HABIT = 0.08
const MOMENT_MS = 600
/** Two ways of holding it that fit as well as each other: one plain side alone does not tell which. */
const ALIKE = 0.03
/** This sure of it, the colours as they look now are learnt. */
const SURE = 0.72
const LEARN = 0.12
/**
 * And no further than this from where they began: learnt without an end, ten seconds in a bright hand had made green
 * into turquoise, and the right cube was a stranger for the rest of the solve (owner's try, 2026-12-27). Colours the
 * scan saw are nearly right; the ones of a cube tapped in are only a guess.
 */
const LEASH = { seen: 10, guessed: 40 }

export class CubeTracker {
  /** What it can look like now: as it was, and as it is after the turn that is waited for. */
  private could: readonly CubeState[]
  palette: Palette
  /** What was seen in the last picture. */
  looks: readonly Look[] = []
  spots: readonly Blob[] = []
  /** It is this cube, but it could be held in several ways. */
  unclear = false
  private readonly first: Palette
  private readonly leash: number
  private last: { pose: Pose; at: number } | null = null

  constructor(cube: CubeState, palette: Palette = NOMINAL) {
    this.could = [cube]
    this.palette = this.first = palette
    this.leash = palette === NOMINAL ? LEASH.guessed : LEASH.seen
  }

  /** The cube, in colours as the camera sees them; several while a turn is waited for. */
  setCube(...could: CubeState[]): void { this.could = could }

  feed(px: Pixels, now: number): Tracked | null { return this.follow(findBlobs(px), px.width, px.height, now, px) }

  /** The same from the spots alone: a real try is written down as numbers and played again. */
  follow(blobs: readonly Blob[], width: number, height: number, now: number, px: Pixels | null = null): Tracked | null {
    const lens = lensOf(width, height), before = this.last && now - this.last.at < MOMENT_MS ? this.last.pose : null
    this.spots = blobs
    this.looks = looksIn(px, lens, blobs, findLattices(blobs), before)
    interface Way { look: Look; name: Name; of: number; fit: number; score: number; near: boolean }
    let best: Way | null = null
    const ways: Way[] = []
    for (const look of this.looks) for (const name of NAMES) {
      const near = !!before && turnBetween(before, named(look.pose, name)) < 35
      this.could.forEach((cube, of) => {
        const fit = fitOf(look, name, cube, this.palette)
        if (fit < FITS) return
        // Leaning the other way fits one side nearly as well, but not the edge of the next one. The cube as it was
        // comes first: a side turned by itself looks the same as the whole cube tipped over.
        const way = { look, name, of, fit, near, score: fit + look.shape + (near ? HABIT : 0) - (of ? ALIKE : 0) }
        ways.push(way)
        if (!best || way.score > best.score) best = way
      })
    }
    this.unclear = false
    if (!best) return null
    const { look, name, of, fit, near } = best as Way
    this.unclear = !near && ways.some((w) => w.look === look && w.of === of && w.name !== name && w.fit > fit - ALIKE)
    if (this.unclear) return null
    const pose = named(look.pose, name), stickers = stickersOf(look, name)
    this.last = { pose, at: now }
    return { pose, lens, fit, matched: look.matched, visible: look.visible, stickers, look }
  }

  /** How well this cube, held in ANY way, explains a look: 0–1. */
  explains(look: Look, cube: CubeState): number {
    return Math.max(...NAMES.map((n) => fitOf(look, n, cube, this.palette)))
  }

  /** The lamp changes, and a cube tapped in was never seen at all: the colours follow. */
  learn({ fit, stickers }: Tracked, cube: CubeState): void {
    if (fit < SURE) return
    this.palette = held(learned(this.palette, stickers, cube, LEARN), this.first, this.leash)
  }
}
