/**
 * When the voice says what to do while a real cube is held before the camera — pure. What to say NOW comes in with every
 * picture; out comes a line only when it is new, when it has been quiet for long, and never without end: it once talked
 * to an empty room for 17 minutes.
 */

/** Another thing to do has to stay that so long, or a shaking hand makes it talk. */
const SETTLED_MS = 500
/** Said so short a while ago, the arrow is enough. */
const JUST_MS = 7000
const QUIET_MS = 14000
/** Said so often without an answer nobody listens. */
const REMINDERS = 2
/** Out of sight for so long, and here again: somebody is back. */
const AWAY_MS = 5000

export class CubeCoach {
  /** What was said last. */
  key = ''
  private coming = ''
  private since = 0
  private due = 0
  private times = 0
  private seenAt = -Infinity
  private readonly saidAt = new Map<string, number>()

  /** A new step: the next thing to do is said at once. */
  fresh(): void {
    this.key = this.coming = ''
    this.times = 0
    this.saidAt.clear()
  }

  /** As if it had been said; again after `wait`. */
  mark(key: string, now: number, wait = QUIET_MS): void {
    this.key = this.coming = key
    this.times = 0
    this.due = now + wait
    this.saidAt.set(key, now)
  }

  /** Is this to be said now? `seen`: a cube is in the picture. */
  hears(key: string, now: number, seen: boolean): boolean {
    if (seen) {
      if (now - this.seenAt > AWAY_MS) this.times = 0
      this.seenAt = now
    }
    if (key !== this.key) {
      if (key !== this.coming) { this.coming = key; this.since = now }
      if (this.key && now - this.since < SETTLED_MS) return false
      const just = now - (this.saidAt.get(key) ?? -Infinity) < JUST_MS
      this.mark(key, now)
      return !just
    }
    this.coming = key
    if (now < this.due || this.times >= REMINDERS) return false
    this.times++
    this.due = now + QUIET_MS
    this.saidAt.set(key, now)
    return true
  }
}
