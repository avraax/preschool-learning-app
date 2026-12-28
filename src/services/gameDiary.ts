/**
 * What the game did, for the owner's own testing: what was said, right and wrong, tasks solved, and what the camera game
 * made of the cube. It travels with a feedback or crash report from the STAGING app (`diary` in the report), beside the taps
 * and the console that `diagnosticsBuffer` already keeps.
 *
 * NEVER ON PRODUCTION. The privacy policy promises "teknisk information om appen og enheden" and nothing about how a child
 * plays, so `diaryKept` names the one backend it is for; anything else (production, its fallback host, an unknown one)
 * keeps nothing. Turning it on for families is a change of the policy first.
 *
 * Words and numbers only. No pictures, and nothing that was seen by the camera but the cube's own colours.
 */
import { STAGING_API_ORIGIN, effectiveBackend } from '../config/backendTarget.ts'

export type DiaryKind = 'app' | 'says' | 'sound' | 'task' | 'slow' | 'load' | 'audio' | 'cube'
export interface DiaryLine {
  /** Date.now(), as in the breadcrumbs: the two are read side by side. */
  t: number
  kind: DiaryKind
  text: string
}

/** Half an hour of play or so; a long evening must not make the report too big to send. */
export const DIARY_MAX = 600
const TEXT_MAX = 200
/** The page stood still for so long: a child sees that. */
const STILL = { every: 1000, late: 700 }

export const diaryKept = (origin: string, dev: boolean): boolean => dev || origin === STAGING_API_ORIGIN

export class GameDiary {
  readonly kept: boolean
  private readonly lines: DiaryLine[] = []
  private readonly now: () => number
  constructor(kept: boolean, now: () => number = Date.now) { this.kept = kept; this.now = now }

  note(kind: DiaryKind, text: string): void {
    if (!this.kept) return
    this.lines.push({ t: this.now(), kind, text: text.slice(0, TEXT_MAX) })
    if (this.lines.length > DIARY_MAX) this.lines.splice(0, this.lines.length - DIARY_MAX)
  }
  /** Undefined where none is kept, so the report has no such field at all. */
  read(): DiaryLine[] | undefined { return this.kept ? [...this.lines] : undefined }
}

/** One screen refresh to the next: longer than this and the page stood still for the rest of it. */
const GAP_MS = 100
/** A line this often when it struggles, and now and then when all is well, so the two can be told apart. */
const EVERY = { bad: 10_000, good: 60_000 }
const BAD = { still: 0.05, fps: 40 }

/** How well the device keeps up, in a line now and then. Safari tells a page nothing of CPU or memory; this is what they do to it. */
export class Smooth {
  private from = 0
  private last = 0
  private frames = 0
  private still = 0
  private longest = 0
  private told = 0
  /** Out of sight nothing is drawn: that is not standing still. */
  pause(): void { this.from = this.last = 0; this.frames = this.still = this.longest = 0 }
  /** One screen refresh; a line when there is something to say. */
  frame(now: number): string | null {
    if (!this.last) { this.from = this.last = now; this.told ||= now; return null }
    const gap = now - this.last
    this.last = now
    this.frames++
    if (gap > GAP_MS) { this.still += gap; this.longest = Math.max(this.longest, gap) }
    const long = now - this.from
    if (long < EVERY.bad) return null
    const fps = this.frames / (long / 1000), bad = this.still / long > BAD.still || fps < BAD.fps
    const line = `${bad ? 'STRUGGLES' : 'fine'}: the screen ${Math.round(fps)} a second, stood still ${(this.still / 1000).toFixed(1)} of ${Math.round(long / 1000)} s, longest ${Math.round(this.longest)} ms`
    this.from = now
    this.frames = this.still = this.longest = 0
    if (!bad && now - this.told < EVERY.good) return null
    this.told = now
    return line
  }
}

const OPEN_KEY = 'bl-diary-open', BEAT_MS = 5000
/** Still marked as open when it starts: it was not closed, it was ended. iPadOS does that to a page that uses too much memory. */
export const endedLine = (mark: string | null, now: number): string | null => {
  const ago = mark === null ? NaN : now - Number(mark)
  return ago >= 0 ? `started over: it was ended while it was open, last seen ${Math.round(ago / 1000)} s ago (out of memory, or it crashed)` : null
}
const mark = (open: boolean) => { try { if (open) localStorage.setItem(OPEN_KEY, String(Date.now())); else localStorage.removeItem(OPEN_KEY) } catch { /* no storage, no mark */ } }

/** What the page holds: a picture on a canvas costs four bytes a point. */
const holds = () => {
  const mb = [...document.querySelectorAll('canvas')].reduce((n, c) => n + c.width * c.height * 4, 0) / 1e6
  return `${document.getElementsByTagName('*').length} elements, canvases ${Math.round(mb)} MB`
}

function watchLoad(diary: GameDiary): void {
  try { const line = endedLine(localStorage.getItem(OPEN_KEY), Date.now()); if (line) diary.note('app', line) } catch { /* no storage */ }
  const smooth = new Smooth()
  mark(!document.hidden)
  setInterval(() => { if (!document.hidden) mark(true) }, BEAT_MS)
  window.addEventListener('pagehide', () => mark(false))
  document.addEventListener('visibilitychange', () => { mark(!document.hidden); smooth.pause() })
  const frame = (now: number) => {
    const line = smooth.frame(now)
    if (line) diary.note('load', `${line}; ${holds()}`)
    requestAnimationFrame(frame)
  }
  requestAnimationFrame(frame)
}

const size = () => `${window.innerWidth}x${window.innerHeight}`

/** Left and come back to, turned, and stood still: the same for every game. */
function watchPage(diary: GameDiary): void {
  let due = performance.now() + STILL.every, was = size()
  document.addEventListener('visibilitychange', () => {
    diary.note('app', document.hidden ? 'left' : 'back')
    due = Infinity
  })
  window.addEventListener('resize', () => { if (size() !== was) { was = size(); diary.note('app', `screen ${was}`) } })
  setInterval(() => {
    const now = performance.now(), late = now - due
    // Out of sight the clock is slowed down on purpose.
    if (!document.hidden && late > STILL.late) diary.note('slow', `stood still ${Math.round(late)} ms`)
    due = now + STILL.every
  }, STILL.every)
}

export const gameDiary = new GameDiary(diaryKept(effectiveBackend(), !!import.meta.env?.DEV))
if (gameDiary.kept && typeof document !== 'undefined') { watchPage(gameDiary); watchLoad(gameDiary) }
