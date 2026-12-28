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

export type DiaryKind = 'app' | 'says' | 'sound' | 'task' | 'slow' | 'cube'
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
if (gameDiary.kept && typeof document !== 'undefined') watchPage(gameDiary)
