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
/** Heard so often by now that the picture is enough; said only to one who is stuck. The same two sentences before every one of 26 turns was a lot of talk (owner, 2026-12-29). */
const KNOWN = { times: 3, stuck: 9000 }
/** Said so often without an answer nobody listens. */
const REMINDERS = 2
/** Out of sight for so long, and here again: somebody is back. But not for a glimpse: a shelf looked like a cube now and then, and it talked to it without end (owner's iPad, 2026-12-28). */
const AWAY_MS = 5000
const HERE = { ms: 700, blink: 400 }

export class CubeCoach {
  /** What was said last. */
  key = ''
  private coming = ''
  private since = 0
  private due = 0
  private times = 0
  private seenAt = -Infinity
  private hereFrom = 0
  /** When somebody was surely here last. */
  private sureAt = -Infinity
  private readonly saidAt = new Map<string, number>()
  private readonly told = new Map<string, number>()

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

  /** Is this to be said now? `seen`: a cube is in the picture. `shown`: the picture says it too, so it is learnt after a few times. */
  hears(key: string, now: number, seen: boolean, shown = false): boolean {
    if (seen) {
      if (now - this.seenAt > HERE.blink) this.hereFrom = now
      this.seenAt = now
      if (now - this.hereFrom >= HERE.ms) {
        if (now - this.sureAt > AWAY_MS) this.times = 0
        this.sureAt = now
      }
    }
    if (key !== this.key) {
      if (key !== this.coming) { this.coming = key; this.since = now }
      if (this.key && now - this.since < SETTLED_MS) return false
      const just = now - (this.saidAt.get(key) ?? -Infinity) < JUST_MS
      const told = this.told.get(key) ?? 0
      if (shown && told >= KNOWN.times) { this.mark(key, now, KNOWN.stuck); this.saidAt.delete(key); return false }
      this.mark(key, now)
      if (!just) this.told.set(key, told + 1)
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
