/**
 * What the camera game made of the cube, in a few words a line, for the diary that follows a report from the staging app
 * (`services/gameDiary.ts`) — pure. Sides, turns, arrows and pace: never a picture, nor anything else that was in one.
 */
import type { Asked } from './cubeAsks.ts'
import type { LearnAsks } from './learnAsks.ts'
import type { CubeGuide, GuideEvent } from './scan/cubeGuide.ts'

const togo = (guide: CubeGuide) => `to go ${guide.rest.length}${guide.rest.length ? ` (${guide.rest.join(' ')})` : ''}`

/** How well the cube fits what is seen: why it was lost, or how sure it was of a turn nobody asked for. */
const fitted = ({ belief: b, usual }: CubeGuide) => (b ? `, fits ${b.best.fit.toFixed(2)}, lately ${b.lately.toFixed(2)} of ${usual.toFixed(2)}, ahead ${b.best.ahead.toFixed(1)}` : '')

/** What was understood, or null when nothing happened. Written AFTER the guide has taken it in. */
export function eventLine(e: GuideEvent, guide: CubeGuide): string | null {
  switch (e.type) {
    case 'none': return null
    case 'side': return `side taken, ${e.count} of 6: ${guide.scan.names.join('')}`
    case 'ask': return `six sides, not sure; one more look (${guide.scan.names.join('')})`
    case 'redo': return `side ${e.side} again`
    case 'solve': return `cube known ${e.cube}`
    case 'turned': return `turned ${e.turns.join(' ')}, ${e.how === 'done' ? 'as asked' : 'NOT as asked'}, ${togo(guide)}${e.how === 'done' ? '' : fitted(guide)}`
    case 'lost': return `lost${fitted(guide)}`
    case 'again': return `found again, ${togo(guide)}`
    default: return e.type
  }
}

/** What is asked of the child: the arrow, the ring, to hold it up, or (Lær) to find it alone. */
export const askLine = (asked: Asked, guide: CubeGuide): string =>
  asked.what === 'nearer' ? 'far away: hold it nearer' : asked.what === 'bring' ? `ring: bring ${asked.side}, for ${guide.rest[0]}` : asked.what === 'gone' ? 'out of sight' : asked.what === 'hold' ? `hold it ${asked.want.up}${asked.want.front ?? ''} first` : asked.what === 'find' ? `no arrow yet: ${guide.rest[0]}` : `arrow: ${guide.rest[0]}`

/** Lær: how the cube was held just then. "The words did not fit what I looked at" could not be checked without it (owner's iPad, SU7K9, 2026-12-31). */
export const heldLine = ({ stand: s, lesson }: Pick<LearnAsks, 'stand' | 'lesson'>): string => {
  const n = (v: number) => Math.round(v), want = lesson?.want
  return s && want ? ` | held: ${want.up} ${Math.abs(s.roll) > 45 ? 'NOT ' : ''}up (tip ${n(s.tip)}, roll ${n(s.roll)}), ${s.front} in front${want.front ? `, ${want.front} is ${n(Math.abs(s.round))} round` : ''}` : ''
}

const PACE_MS = 10_000

/** How fast it goes, and how much of the time the cube is seen. */
export class Pace {
  private from = 0
  private seen = 0
  /** How wide a sticker was, each time the cube was found: how far away it is held. */
  private sizes: number[] = []
  private took: number[] = []
  /** One picture: how long it took to read, and how wide a sticker is in it if the cube was found. A line every ten seconds. */
  look(now: number, ms: number, size: number | null): string | null {
    this.from ||= now
    this.took.push(ms)
    if (size !== null) { this.seen++; this.sizes.push(size) }
    const n = this.took.length, long = now - this.from
    if (long < PACE_MS) return null
    const slow = this.took.sort((a, b) => a - b), at = (q: number) => Math.round(slow[Math.min(n - 1, Math.floor(q * n))])
    const line = `${(n / (long / 1000)).toFixed(1)} pictures a second, ${at(0.5)} ms each (slowest ${at(1)}), cube seen in ${Math.round((this.seen / n) * 100)}%${this.seen ? `, a sticker ${Math.round(this.sizes.sort((a, b) => a - b)[this.seen >> 1])} wide` : ''}`
    this.from = now
    this.seen = 0
    this.sizes = []
    this.took = []
    return line
  }
}
