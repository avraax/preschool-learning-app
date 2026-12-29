/**
 * How the cube is held, without the shaking — pure. What is read from one picture is a few degrees off, now and then a
 * whole lot (seen straight on, a side may lean this way or that), and an arrow that follows it word for word jumps about
 * (owner's iPad, 2026-12-29). So: a slow hand is smoothed much and a quick one little (the "one euro" filter), a reading
 * that throws the cube over has to say so for a moment, and what is PAINTED glides there, picture or no picture.
 */
import { cross, type Vec } from './cubeModel.ts'
import { turnBetween, type Pose } from './scan/cubePose.ts'

/** Smoothed down to so many times a second when it is still, and so much less for every degree (or sticker) a second it moves. */
const TURNING = { still: 0.8, moving: 0.08 }, MOVING = { still: 1, moving: 1.1 }, AWAY = { still: 0.5, moving: 0.5 }
/** The shaking itself looks like so much speed, and is no moving. */
const SPEED = { hz: 1.2, degrees: 22, stickers: 0.4 }
/** Further than this from the last reading is no hand, unless it goes on saying so. */
const THROWN = { degrees: 14, aSecond: 260, ms: 200 }
/** What is painted is there after about three times this. */
const GLIDE_MS = 45
/** Not seen for so long: whatever is read then is new; and after so long it does not even glide there from where it was. */
const NEW_MS = 480, AWAY_MS = 1500

const part = (hz: number, ms: number) => { const r = (2 * Math.PI * hz * ms) / 1000; return r / (1 + r) }
const dot = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const unit = (v: Vec): Vec => { const l = Math.hypot(...v) || 1; return [v[0] / l, v[1] / l, v[2] / l] }

/** So much of the way from one to the other: turned by `k`, moved by `m`, further away by `z`. */
function between(a: Pose, b: Pose, k: number, m = k, z = m): Pose {
  if (turnBetween(a, b) > 80) return b
  const mix = b.r.map((v, i) => a.r[i] + (v - a.r[i]) * k), x = unit(mix.slice(0, 3) as unknown as Vec), y0 = mix.slice(3, 6) as unknown as Vec, d = dot(x, y0)
  const y = unit([y0[0] - d * x[0], y0[1] - d * x[1], y0[2] - d * x[2]])
  return { r: [...x, ...y, ...cross(x, y)], t: [a.t[0] + (b.t[0] - a.t[0]) * m, a.t[1] + (b.t[1] - a.t[1]) * m, a.t[2] + (b.t[2] - a.t[2]) * z] }
}
/** The small turn from one to the other, in degrees about x, y and z. */
const turnOf = (a: Pose, b: Pose): Vec => {
  const m = (i: number, j: number) => b.r[i * 3] * a.r[j * 3] + b.r[i * 3 + 1] * a.r[j * 3 + 1] + b.r[i * 3 + 2] * a.r[j * 3 + 2], k = 90 / Math.PI
  return [(m(2, 1) - m(1, 2)) * k, (m(0, 2) - m(2, 0)) * k, (m(1, 0) - m(0, 1)) * k]
}

export class SteadyPose {
  /** Without the shaking: as it was seen last. */
  pose: Pose | null = null
  /** When it was seen last. */
  seen = -Infinity
  private read: Pose | null = null
  private readAt = 0
  private heardAt = 0
  private thrown: { pose: Pose; since: number } | null = null
  private turning: Vec = [0, 0, 0]
  private moving: Vec = [0, 0, 0]
  private shown: Pose | null = null
  private shownAt = 0

  /** What the last picture said; null: nothing. */
  saw(next: Pose | null, now: number): void {
    if (now - this.seen > AWAY_MS) this.pose = this.shown = null
    if (!next) return
    if (now - this.seen > NEW_MS) this.pose = this.read = this.thrown = null
    const dt = Math.max(1, now - this.readAt), quiet = now - this.heardAt
    this.heardAt = now
    if (this.read && turnBetween(this.read, next) > THROWN.degrees + (THROWN.aSecond * Math.min(200, quiet)) / 1000) {
      if (!this.thrown || turnBetween(this.thrown.pose, next) > 2 * THROWN.degrees) this.thrown = { pose: next, since: now }
      this.thrown.pose = next
      if (now - this.thrown.since < THROWN.ms) return
      this.turning = [0, 0, 0]
      this.pose = next
    }
    this.thrown = null
    this.seen = now
    if (!this.pose || !this.read) { this.pose = this.read = next; this.readAt = now; this.turning = this.moving = [0, 0, 0]; return }
    const was = this.read, k = part(SPEED.hz, dt), to = (v: Vec, w: Vec): Vec => [0, 1, 2].map((i) => v[i] + ((w[i] * 1000) / dt - v[i]) * k) as unknown as Vec
    this.turning = to(this.turning, turnOf(was, next))
    this.moving = to(this.moving, [next.t[0] - was.t[0], next.t[1] - was.t[1], next.t[2] - was.t[2]])
    const hz = (by: { still: number; moving: number }, speed: number) => part(by.still + by.moving * Math.max(0, speed), dt)
    this.pose = between(this.pose, next, hz(TURNING, Math.hypot(...this.turning) - SPEED.degrees), hz(MOVING, Math.hypot(this.moving[0], this.moving[1]) - SPEED.stickers), hz(AWAY, Math.abs(this.moving[2]) - SPEED.stickers))
    this.read = next
    this.readAt = now
  }

  /** Where to paint it now: asked for every time the screen is drawn. */
  at(now: number): Pose | null {
    if (!this.pose) return (this.shown = null)
    this.shown = this.shown ? between(this.shown, this.pose, 1 - Math.exp(-Math.max(0, now - this.shownAt) / GLIDE_MS)) : this.pose
    this.shownAt = now
    return this.shown
  }
}
