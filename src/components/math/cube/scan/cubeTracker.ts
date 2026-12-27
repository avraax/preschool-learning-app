/**
 * Following the child's own cube, held any way (cube PRD §4.7) — pure: pictures in, a pose out.
 *
 * Nothing is remembered that the next picture cannot give again: every picture is searched from nothing, and
 * the last pose is only one more suggestion. So a cube that left and came back is found like the first time.
 * WHICH way it is held is told by its colours, which are known: 24 ways fit the shape, one fits the stickers.
 */
import type { Face } from '../../../../config/cube/cubeColors.ts'
import type { CubeState } from '../cubeModel.ts'
import { NAMES, fitOf, labsOf, looksIn, named, type Look, type Name, type Palette } from './cubeLook.ts'
import { lensOf, turnBetween, type Lens, type Pose } from './cubePose.ts'
import { NOMINAL, type Lab, type Pixels } from './facelets.ts'
import { findBlobs, findLattices, type Blob } from './stickerBlobs.ts'

export interface Tracked {
  pose: Pose
  lens: Lens
  /** How well the colours fit, 0–1. */
  fit: number
  /** Stickers found where they should be, of those that can be seen. */
  matched: number
  visible: number
}

/** Below this it is not this cube. In the owner's tries the right cube gave 0.8 and more, a wrong look 0.4 and less. */
const FITS = 0.55
/** The way it was held a moment ago is believed until another fits this much better. */
const HABIT = 0.08
const MOMENT_MS = 600

export class CubeTracker {
  private cube: CubeState
  private readonly palette: Palette
  private readonly labs: Record<Face, Lab>
  /** What was seen in the last picture. */
  looks: readonly Look[] = []
  spots: readonly Blob[] = []
  private last: { pose: Pose; at: number } | null = null

  constructor(cube: CubeState, palette: Palette = NOMINAL) {
    this.cube = cube
    this.palette = palette
    this.labs = labsOf(palette)
  }

  /** The cube after a turn (in colours, as the camera sees them). */
  setCube(cube: CubeState): void { this.cube = cube }

  feed(px: Pixels, now: number): Tracked | null { return this.follow(findBlobs(px), px.width, px.height, now, px) }

  /** The same from the spots alone: a real try is written down as numbers and played again. */
  follow(blobs: readonly Blob[], width: number, height: number, now: number, px: Pixels | null = null): Tracked | null {
    const lens = lensOf(width, height), before = this.last && now - this.last.at < MOMENT_MS ? this.last.pose : null
    this.spots = blobs
    this.looks = looksIn(px, lens, blobs, findLattices(blobs), before)
    let best: { look: Look; name: Name; fit: number } | null = null, top = 0
    for (const look of this.looks) for (const name of NAMES) {
      const fit = fitOf(look, name, this.cube, this.palette, this.labs)
      if (fit < FITS) continue
      // Leaning the other way fits one side nearly as well, but not the edge of the next one.
      const score = fit + look.shape + (before && turnBetween(before, named(look.pose, name)) < 35 ? HABIT : 0)
      if (score > top) { top = score; best = { look, name, fit } }
    }
    if (!best) return null
    const pose = named(best.look.pose, best.name)
    this.last = { pose, at: now }
    return { pose, lens, fit: best.fit, matched: best.look.matched, visible: best.look.visible }
  }

  /** How well another cube would explain the same picture: 0–1. */
  fitOf(cube: CubeState): number {
    let top = 0
    for (const look of this.looks) for (const name of NAMES) top = Math.max(top, fitOf(look, name, cube, this.palette, this.labs))
    return top
  }
}
