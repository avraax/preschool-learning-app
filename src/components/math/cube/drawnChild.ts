/**
 * A child with a drawn cube before a drawn camera, who plays Professorterning from the first look to the last turn: for
 * the tests, and for `cube-many-solves.mjs`, which plays many at once. Every fault of the owner's long tries was found
 * again this way, without the owner.
 *
 * The hands are not tidy: they shake, cover stickers, hold the cube any way at all, turn the wrong side or the wrong way,
 * do two turns at once or the same one twice because nobody said it was seen, and now and then mix it out of sight. The
 * lamp shines in it, and stands somewhere else a moment later. The child sees only what a child sees: the arrow, the ring.
 */
import { facingOf } from './cubeArrow.ts'
import { FACES, type Face } from '../../../config/cube/cubeColors.ts'
import { ALL_TURNS, NORMAL, SOLVED, cross, invertTurn, isSolved, scrambleTurns, turnAll, turnCube, turnQuarters, type CubeState, type Turn, type Vec } from './cubeModel.ts'
import { CubeAsks, type Asked } from './cubeAsks.ts'
import { HERE_MS } from './cubeInSight.ts'
import { LearnAsks } from './learnAsks.ts'
import { poseOf, standOf as standAs } from './cubeHold.ts'
import { standing, type Want } from './learnGuide.ts'
import type { Stage } from './methodSolver.ts'
import { Teacher } from './teacher.ts'
import { seededRng } from './seededRng.ts'
import { CloseLook, Nearer, inWhole, whereOf } from './scan/closeLook.ts'
import { CubeGuide, type GuideEvent } from './scan/cubeGuide.ts'
import { lensOf, turnBy, type Pose } from './scan/cubePose.ts'
import type { Light } from './scan/facelets.ts'
import { fakeCube, poseAt, type Room } from './scan/fakeCube.ts'
import { BRIGHT_PALETTE, FLEETING_PALETTE } from './scan/realTry.ts'
import { LAMP_PALETTE } from './scan/realTurns.ts'
import { findBlobs } from './scan/stickerBlobs.ts'

/** `rough` 0–1: how untidy the hands are. `glare`: how much of the lamp is on top of the colours at most. */
export interface Habits { rough: number; glare: number; /** From one picture to the next; a slow device: 300, the owner's iPad: 20. */ every?: number; /** The camera stands upright, as on a phone. */ upright?: boolean; /** So many turns from whole; else any number. */ deep?: number; /** Held so many times further away than the usual 20 cm; `stays`: and it does not come nearer when asked. */ far?: number; stays?: boolean; /** One side straight to the camera, as the owner holds it: then a turn of that side is not to be seen. */ front?: boolean; /** Lær: how often it finds the turn alone, 0–1; with this, how often it has done each step before. */ learns?: number; times?: number; /** Lær: so many turns before it changes to Løs for a while, and back. */ changes?: number; /** Lær: asked to find something, it looks for it, 0–1: the whole cube goes round, over and on its side in the hands, and nothing is turned. */ searches?: number }
export interface Played {
  seed: number
  /** 'home': it said so, and the cube IS whole, or was within a second and a half: two turns in one go, and the second on a side that is out of sight. 'false home': it said so, and it is not. */
  end: 'home' | 'false home' | 'unfinished'
  seconds: number
  scanned: number
  turns: number
  /** Turns that were not seen within four seconds, and those said to be made that never were. */
  late: number
  /** From a turn made until it was seen, in seconds, each of them. */
  waits: number[]
  untrue: number
  /** Turns made on a cube that was whole already, because the arrow went on asking. */
  past: number
  /** How long the cube was whole before the game said so, in seconds. */
  whole: number
  /** Another cube than the one in the hands was believed after a scan. */
  wrongCubes: number
  /** It gave the cube up although nothing had happened out of sight. */
  lost: number
  mixed: boolean
  /** Lær: steps that were done, pieces paid, turns of its own, turns that needed an arrow, and how often another hold was asked for. */
  steps: Stage[]
  paid: number
  own: number
  arrows: number
  holds: number
  /** What was drawn went away and came back while one and the same turn was asked for: arrow, ring, arrow. (To find, a ring, and to find again is as it should be.) */
  flips: number
  log: string[]
}

const LATE_MS = 4000, PATIENCE_MS = 14_000
/** The pose that shows this side straight to the camera. */
const FACING = Object.fromEntries([[0, 0], [0, -90], [0, 180], [0, 90], [-90, 0], [90, 0]].map(([x, y]) =>
  [FACES.find((f) => turnBy(poseAt(x, y, 0, [0, 0, 10]).r, NORMAL[f])[2] < -0.9)!, [x, y]])) as unknown as Record<Face, [number, number]>
/** The whole cube turned so far about this axis, as the camera sees it. */
export function turnedAbout(pose: Pose, axis: Vec, degrees: number): Pose {
  const l = Math.hypot(...axis) || 1, [x, y, z] = axis.map((v) => v / l), a = (degrees * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a), k = 1 - c
  const m = [c + x * x * k, x * y * k - z * s, x * z * k + y * s, y * x * k + z * s, c + y * y * k, y * z * k - x * s, z * x * k - y * s, z * y * k + x * s, c + z * z * k]
  return { ...pose, r: [0, 1, 2].flatMap((i) => [0, 1, 2].map((j) => m[i * 3] * pose.r[j] + m[i * 3 + 1] * pose.r[3 + j] + m[i * 3 + 2] * pose.r[6 + j])) }
}
const camera = (v: number): number => 255 * Math.max(0, Math.min(1, v)) ** (1 / 2.2)

export function playWhole(seed: number, { rough, glare, every = 100, upright = false, deep: turnsAway, far = 1, stays = false, front = false, learns, times = 0, changes = 0, searches = 0 }: Habits, solve: (cube: CubeState) => Turn[], most = 300_000, goOn: () => boolean = () => true, peek?: (now: number, cube: CubeState, held: Pose, guide: CubeGuide, asks: CubeAsks | LearnAsks, e: GuideEvent) => void): Played {
  const [W, H] = upright ? [240, 320] : [320, 240], LENS = lensOf(W, H)
  const r = seededRng(seed * 77 + 5), some = (a: number, b: number) => a + r() * (b - a), pick = <T,>(all: readonly T[]): T => all[Math.floor(r() * all.length)]
  const drawn = Math.floor(some(4, 26)), deep = turnsAway ?? drawn, start = turnAll(SOLVED, scrambleTurns(deep > 14 ? 25 : deep, seededRng(seed * 3 + 1)))
  const stickers = pick([LAMP_PALETTE, BRIGHT_PALETTE, FLEETING_PALETTE]), bright = some(0.75, 1.2)
  const paint = Object.fromEntries(FACES.map((f) => [f, (stickers[f] as Light).map((v) => camera(v * some(0.93, 1.07) * bright))])) as Record<Face, number[]>
  const roomSeed = Math.floor(r() * 1e6)
  // Hands and lamp are as fast before a quick camera as before any other: so many pictures there are where there was one.
  const many = Math.max(1, 100 / every), often = (chance: number) => (many === 1 ? chance : 1 - (1 - chance) ** (1 / many))
  const guide = new CubeGuide(), together = new CubeAsks(guide), learning = new LearnAsks(guide), loupe = new CloseLook(), nearer = new Nearer()
  const teacher = learns === undefined ? null : new Teacher(learning, () => times)
  /** Taught just now; off while it has changed to Løs. */
  let taught = !!teacher, asks: CubeAsks | LearnAsks = teacher ? learning : together, silentAt = 0, task: unknown = null, holding = false
  /** How far away it is held now. */
  let away = far
  const played: Played = { seed, end: 'unfinished', seconds: 0, scanned: 0, turns: 0, late: 0, waits: [], untrue: 0, past: 0, whole: 0, wrongCubes: 0, lost: 0, mixed: false, steps: [], paid: 0, own: 0, arrows: 0, holds: 0, flips: 0, log: [] }
  /** The cubes there were while the hands were at it. */
  let lately: CubeState[] = [start], finished = -Infinity
  let wholeAt: number | null = null
  let cube = start, now = 0, over = false, told = false, asked: Asked | null = null
  let held = poseAt(some(20, 35), some(30, 60), 0, [0, 0, 10.5])
  const note = (...words: unknown[]) => played.log.push(`${(now / 1000).toFixed(1)} ${words.join(' ')}`)

  const lamp = (much: number) => ({ much, angle: some(0, 6.28), x: W / 2 + some(-50, 50), y: H / 2 + some(-40, 40), wide: some(50, 200) })
  let shine = lamp(r() * glare)
  const hands = (n: number): NonNullable<Room['fingers']> => Array.from({ length: n }, () => {
    const round = some(0, 6.28), one = LENS.f / held.t[2]
    return { x: W / 2 + held.t[0] * one + Math.cos(round) * one * 2, y: H / 2 + held.t[1] * one + Math.sin(round) * one * 2, rx: one * some(0.4, 0.9), ry: one * some(0.4, 0.9) }
  })
  let fingers = hands(1 + Math.floor(r() * 2))
  /** A shaking hand. */
  const shaken = (p: Pose): Pose => {
    const small = poseAt(some(-3, 3), some(-3, 3), some(-3, 3), [0, 0, 1]), flip = [1, -1, -1]
    const m = [0, 1, 2].flatMap((i) => [0, 1, 2].map((j) => [0, 1, 2].reduce((s, k) => s + small.r[i * 3 + k] * flip[k] * p.r[k * 3 + j], 0)))
    return { r: m, t: [p.t[0] * away + some(-0.06, 0.06), p.t[1] * away + some(-0.06, 0.06), p.t[2] * away + some(-0.1, 0.1)] }
  }

  /** Lær: nobody holds still. Between the turns the cube sinks slowly to another way of holding it, the same side in front. */
  let sinks: { yaw: number; tip: number; until: number } | null = null, still = false
  const sink = (up: Face): void => {
    if (!sinks || now > sinks.until) sinks = { yaw: some(-30, 30) * (0.4 + rough), tip: 4 + some(-18, 18) * (0.4 + rough), until: now + some(2500, 7000) }
    const s = standAs(held, { up, front: FACES.filter((f) => NORMAL[f].every((v, i) => !v || !NORMAL[up][i])).reduce((a, b) => (facingOf(held, b) > facingOf(held, a) ? b : a)) })
    if (Math.abs(s.roll) > 60 || Math.abs(s.tip) > 60) return
    const by = (from: number, to: number) => Math.max(-1, Math.min(1, (to - from) / 8)) * (12 * every) / 1000
    const top = turnBy(held.r, NORMAL[up])
    held = turnedAbout(turnedAbout(held, top, -by(s.round, sinks.yaw)), [1, 0, 0], by(s.tip, sinks.tip))
  }
  /** What was drawn for this turn until now. */
  let drew: string[] = [], drewFor: readonly Turn[] = []
  /** One picture. */
  const look = (room: Partial<Room> = {}): GuideEvent => {
    if (r() < often(0.04)) shine = lamp(r() < 0.4 ? 0 : r() * glare)
    now += every * some(0.9, 1.1)
    if (taught && !still && !room.turning && guide.phase === 'turn' && teacher!.next) sink(teacher!.next.want.up)
    const back = seededRng(roomSeed)
    let n = 0
    // The room behind stands still; only the noise is new.
    // Read through the loupe or not, as the game wants it.
    const part = loupe.next({ width: W, height: H }, now), k = part.scale, lens = { f: LENS.f * k, cx: (LENS.cx - part.x) * k, cy: (LENS.cy - part.y) * k }
    // The fingers were put round the cube as it is held near by; the lamp is as large as the cube.
    const near = (v: number, mid: number) => mid + (v - mid) / away, seenAt = (x: number, y: number) => ({ x: (near(x, W / 2) - part.x) * k, y: (near(y, H / 2) - part.y) * k })
    const covering = fingers.map((f) => ({ ...seenAt(f.x, f.y), rx: (f.rx / away) * k, ry: (f.ry / away) * k })), lit = { ...shine, ...seenAt(shine.x, shine.y), wide: (shine.wide / away) * k }
    const spots = inWhole(findBlobs(fakeCube(cube, shaken(held), lens, W, H, { random: () => (n++ < 63 ? back() : r()), lamp: [1, 1, 1], fingers: covering, mark: true, paint, shine: lit, ...room })), part)
    const e = guide.follow(spots, W, H, now), place = whereOf(guide)
    loupe.saw(place, now)
    if (nearer.look(place, now) && !stays && r() < often(0.05)) { away = Math.max(1, away * 0.6); note('comes nearer') }
    if (e.type === 'solve') {
      if (e.cube !== cube) { played.wrongCubes++; note(`a WRONG CUBE is believed, ${[...cube].filter((c, i) => c !== e.cube[i]).length} stickers off${room.turning ? ' in the middle of a turn' : ''}: ${e.cube} is ${cube}`) }
      if (taught) guide.change(teacher)
      guide.take(e.cube, taught ? teacher!.begin(e.cube) : solve(e.cube)); asks.begin(); told = false; note('knows it,', guide.rest.length, 'turns')
    } else if (e.type === 'turned' || e.type === 'again') {
      asks.fresh(); told = false
      if (guide.cube !== cube && !room.turning && !lately.includes(guide.cube)) { played.untrue++; note('UNTRUE', e.type === 'turned' ? e.turns.join(' ') : '') } else note(e.type, e.type === 'turned' ? e.turns.join(' ') : '', guide.rest.length)
    } else if (e.type === 'lost') { if (!played.mixed) played.lost++; note('LOST') } else if (e.type === 'home') { over = true; played.end = isSolved(cube) || (room.turning && isSolved(turnCube(cube, room.turning.turn))) || now - finished < 1500 ? 'home' : 'false home'; note(played.end, isSolved(cube) || room.turning ? '' : 'and turned on since', room.turning ? `in the middle of ${room.turning.turn}, ${Math.round(room.turning.degrees)}` : '') } else if (e.type !== 'none' && e.type !== 'side') note(e.type)
    if (taught && (e.type === 'turned' || e.type === 'home') && teacher!.last) {
      const { placed, done, broke, back, on } = teacher!.last
      played.paid += placed
      if (done) { played.steps.push(done); silentAt = now + 4000; note(`STEP ${done} done`) }
      if (broke) note('said to be broken')
      if (!on && !back) played.own++
    }
    if (guide.phase === 'turn' && taught) {
      // A question is said, some seconds long; the next one does not wait for hands.
      if (teacher!.next?.task !== task) { task = teacher!.next?.task; silentAt = Math.max(silentAt, now) + 3000 }
      teacher!.look(now, now > silentAt && !!guide.belief?.tracked, true, guide.doubt)
    }
    asked = guide.phase === 'turn' ? asks.look(now, told) : null
    if (guide.rest !== drewFor) { drewFor = guide.rest; drew = [] }
    if (asked && asked.what !== 'gone' && asks.at(now)) {
      const is = asks.bring ? `ring ${asks.bring}` : asked.what === 'find' ? 'find' : `arrow on ${asks.side}`
      if (is !== drew[drew.length - 1]) { drew.push(is); if (is !== 'find' && drew.length > 2 && drew[drew.length - 3] === is) { played.flips++; note(`FLIP ${drew.slice(-3).join(', ')} for ${guide.rest[0]}`) } }
    }
    if (asked?.what === 'hold') { if (!holding) { played.holds++; note(`hold it ${asked.want.up}${asked.want.front ?? ''}`) } holding = true } else if (asked) holding = false
    if (asked) told = true
    peek?.(now, cube, held, guide, asks, e)
    return e
  }
  /** Turned to another way of holding it, in so many ms. */
  const hold = (to: Pose, ms: number): void => {
    const from = held, steps = Math.max(2, Math.floor(ms / every))
    if (taught && guide.phase === 'turn') {
      // The short way round, as a hand turns it: with the top kept on top it goes round like a carousel, and is never stood on its head on the way.
      const m = [0, 1, 2].flatMap((i) => [0, 1, 2].map((j) => [0, 1, 2].reduce((s, k) => s + to.r[i * 3 + k] * from.r[j * 3 + k], 0)))
      const angle = Math.acos(Math.max(-1, Math.min(1, (m[0] + m[4] + m[8] - 1) / 2))), axis: Vec = [m[7] - m[5], m[2] - m[6], m[3] - m[1]]
      const about: Vec = Math.hypot(...axis) > 0.02 ? axis : turnBy(from.r, NORMAL[teacher!.next?.want.up ?? 'D'])
      still = true
      for (let i = 1; i <= steps && !over; i++) {
        held = { r: turnedAbout(from, about, (angle * 180 * i) / steps / Math.PI).r, t: from.t.map((v, k) => v + ((to.t[k] - v) * i) / steps) as unknown as Vec }
        look()
      }
      held = to
      still = false
      return
    }
    for (let i = 1; i <= steps && !over; i++) {
      const f = i / steps, mix = (k: number) => from.r[k] + (to.r[k] - from.r[k]) * f, unit = (v: Vec): Vec => { const l = Math.hypot(...v) || 1; return [v[0] / l, v[1] / l, v[2] / l] }
      const a = unit([mix(0), mix(3), mix(6)]), b: Vec = [mix(1), mix(4), mix(7)], along = a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
      const c = unit([b[0] - along * a[0], b[1] - along * a[1], b[2] - along * a[2]]), d = cross(a, c)
      held = { r: [a[0], c[0], d[0], a[1], c[1], d[1], a[2], c[2], d[2]], t: from.t.map((v, k) => v + (to.t[k] - v) * f) as unknown as Vec }
      look()
    }
    held = to
  }
  /** As anybody holds one up, with that side on top (the owner's own tries: tipped −14 to 21 degrees, one side straight to the camera); small hands are not exact. */
  const asHeld = ({ up, front: f }: Want, loose: number): Pose => {
    const p = poseOf({ up, front: f ?? pick(FACES.filter((x) => NORMAL[x].every((v, i) => !v || !NORMAL[up][i]))) }, 4 + some(-0.45, 0.45) * loose), turned = poseAt(0, some(-0.4, 0.4) * loose, some(-0.15, 0.15) * loose, [0, 0, 1]), flip = [1, -1, -1]
    const m = [0, 1, 2].flatMap((i) => [0, 1, 2].map((j) => [0, 1, 2].reduce((s, k) => s + turned.r[i * 3 + k] * flip[k] * p.r[k * 3 + j], 0)))
    return { r: m, t: [some(-1, 1) * rough, some(-0.6, 0.6) * rough, some(9.5, 12.5)] }
  }
  const anyWay = (): Pose => taught && teacher!.next && guide.phase === 'turn' ? asHeld(learning.lesson?.want ?? teacher!.next.want, 30 + 40 * rough) : front ? straight(nearest(), 24) : poseAt(some(-1, 1) * (20 + 40 * rough), some(0, 360), some(-20, 20) * rough, [some(-1, 1) * rough, some(-0.6, 0.6) * rough, some(9.5, 12.5)])
  /** The side that is seen best now. */
  const nearest = (): Face => FACES.reduce((a, b) => (facingOf(held, b) > facingOf(held, a) ? b : a))
  /** As in the drawing that comes when no cube is seen. */
  const asDrawn = (): Pose => { fingers = []; return poseAt(some(15, 35), some(0, 360), some(-10, 10), [some(-0.3, 0.3), some(-0.2, 0.2), some(9.5, 11)]) }
  const straight = (f: Face, loose: number): Pose => { const [x, y] = FACING[f]; return poseAt(x + some(-0.5, 0.5) * loose, y + some(-0.5, 0.5) * loose, some(-15, 15), [some(-0.4, 0.4), some(-0.25, 0.25), some(9.5, 11)]) }
  const make = (turn: Turn): void => {
    const q = turnQuarters(turn), degrees = q === 3 ? -90 : q * 90, steps = Math.max(2, Math.round(some(300, 750) / every))
    fingers = hands(2 + Math.floor(r() * 2))
    for (let i = 1; i < steps && !over; i++) look(r() < often(0.15 * rough) ? { empty: true } : { turning: { turn, degrees: (degrees * i) / steps } })
    cube = turnCube(cube, turn); lately.push(cube); if (isSolved(cube)) finished = now
    if (isSolved(cube)) wholeAt ??= now
    if (r() < 0.2 * rough) held = anyWay()
    fingers = hands(Math.floor(r() * 3))
  }

  /** "Find en hvid kant": over, under and round, stopping where there is something to look at, and then held up again. */
  const search = (): void => {
    lately = [cube]
    still = true
    fingers = hands(1 + Math.floor(r() * 2))
    for (let n = Math.floor(some(2, 7)); n > 0 && !over && guide.phase === 'turn'; n--) {
      // By the screen: tipped, round like a carousel, on its side. Nearly always a quarter, and never exactly.
      const axis = pick<Vec>([[1, 0, 0], [0, 1, 0], [0, 0, 1]]).map((v) => v + some(-0.15, 0.15)) as unknown as Vec, speed = some(70, 200) * (r() < 0.5 ? 1 : -1), far = pick([45, 90, 90, 90, 180]) + some(-12, 12)
      for (let a = 0; a < far && !over && guide.phase === 'turn'; a += (Math.abs(speed) * every) / 1000) { held = turnedAbout(held, axis, (speed * every) / 1000); look() }
      for (let k = Math.floor(some(3, 20) * many); k > 0 && !over && guide.phase === 'turn'; k--) look()
    }
    still = false
    if (!over && guide.phase === 'turn') hold(anyWay(), some(500, 1100))
  }

  const mess = r() < 0.5 * rough ? Math.floor(r() * deep) : -1
  while (!over && now < most && goOn()) {
    if (guide.phase === 'look') {
      const wanted = guide.scan.wanted
      hold(straight(wanted && r() < 0.75 ? wanted : pick(FACES), 24), 500)
      fingers = []
      for (let n = Math.floor(some(5, 11) * many); n > 0 && guide.phase === 'look' && !over; n--) look()
      continue
    }
    played.scanned ||= now / 1000
    for (let n = Math.floor(some(2, 10) * many); n > 0 && !over && guide.phase === 'turn'; n--) look()
    if (over || guide.phase !== 'turn') continue
    const what = asked as Asked | null
    if (taught && (what?.what === 'hold' || what?.what === 'bring')) {
      // It does what the ring shows, nothing else: the eye follows a moment late, and the hands are not exact.
      const speed = some(50, 100)
      let axis: Vec | null = null
      still = true
      for (let n = 0; !over && asks.about && guide.phase === 'turn' && n < 60 * many; n++) {
        if (n % Math.ceil(3 * many) === 0 && asks.about) axis = asks.about.map((v) => v + some(-0.25, 0.25)) as unknown as Vec
        held = turnedAbout(held, axis!, (speed * every) / 1000)
        look()
      }
      still = false
      continue
    }
    if (changes && teacher && (played.turns === changes || (!taught && played.turns >= changes + 6)) && guide.phase === 'turn') {
      // The switch is pressed: the same cube, another way home for it.
      changes = taught ? changes : 0
      taught = !taught
      asks = taught ? learning : together
      note(taught ? 'to Lær' : 'to Løs')
      if (guide.change(taught ? teacher : null)) { guide.take(guide.cube, taught ? teacher.begin(guide.cube) : solve(guide.cube)); asks.begin(); task = null; told = false }
      played.turns++
      continue
    }
    if (!asks.at(now) || !what || what.what === 'gone') { if (r() < often(0.3)) hold(asks.away > HERE_MS + 500 && !taught ? asDrawn() : anyWay(), 700); continue }
    if (what.what === 'bring') { hold(straight(what.side, 30 + 30 * rough), some(500, 1100)); continue }

    if (what.what === 'find') {
      // No arrow yet: it thinks, looks for it, finds it alone, or tries something of its own.
      if (r() > often(0.25)) continue
      if (r() < searches) { note('the child: searches'); search(); continue }
      const s = teacher!.next!.stage, free = s <= 2 || (!teacher!.next!.trick && standing(cube, s))
      if (r() > learns!) { if (!(free && r() < 0.5)) continue; const t = pick(ALL_TURNS.filter((x) => turnQuarters(x) !== 2 && (s === 1 || x[0] === 'D'))); lately = [cube]; played.turns++; note('the child: tries', t); make(t); continue }
    }
    // With the arrow there too: where is that white edge it was told of?
    if (searches && taught && r() < searches / 3) { note('the child: searches, with the arrow there'); search(); continue }
    const turn = guide.rest[0], chance = r() / Math.max(0.001, rough)
    let made: Turn[] = [turn], how = 'as asked'
    lately = [cube]
    if (played.turns === mess) { made = scrambleTurns(Math.floor(some(5, 11)), r); how = 'MIXED OUT OF SIGHT' }
    else if (chance < 0.07) { made = [pick(ALL_TURNS)]; how = 'another one' }
    else if (chance < 0.12) { made = [invertTurn(turn)]; how = 'the other way' }
    else if (chance < 0.18) { made = [turn, turn]; how = 'twice' }
    else if (chance < 0.22) { made = [turn, guide.rest[1] ?? pick(ALL_TURNS)]; how = 'two at once' }
    played.turns++
    if (isSolved(cube)) { played.past++; note('PAST: it was whole already') }
    if (how !== 'as asked') note('the child:', how, made.join(' '))
    if (played.turns - 1 === mess) {
      played.mixed = true
      for (let i = 0; i < 25 * many; i++) look({ empty: true })
      cube = turnAll(cube, made); lately = [cube]
      held = anyWay()
    } else for (const t of made) { make(t); if (over) break }
    // Looks whether it was noticed, and after a while turns the cube a little to be seen better.
    const from = now
    let patience = now + some(1800, 4300), brought = 0
    while (!over && guide.phase === 'turn' && guide.cube !== cube && now - from < PATIENCE_MS) {
      look()
      const side = (asked as Asked | null)?.what === 'bring' ? (asked as unknown as { side: Face }).side : null
      // The side was brought, and there is the arrow again: then it was not made, and it is made once more (owner's iPad, 2026-12-29).
      if (brought && !side && asks.at(now) && now - brought > 1500) { note('again, as the arrow says'); break }
      if (side && asks.at(now) && r() < often(0.15)) { hold(taught ? asHeld({ up: teacher!.next!.want.up, front: side }, 30 + 40 * rough) : straight(side, 40), 600); brought = now }
      else if (asks.away > HERE_MS + 500 && r() < often(0.15)) hold(taught ? anyWay() : asDrawn(), 700)
      else if (now > patience) { patience += 2500; if (r() < 0.5) hold(anyWay(), 700) }
    }
    if (guide.cube === cube || over) played.waits.push((now - from) / 1000)
    if ((guide.phase === 'turn' || over) && how !== 'MIXED OUT OF SIGHT' && now - from > LATE_MS) { played.late++; note(`LATE ${((now - from) / 1000).toFixed(1)}`) }
  }
  played.seconds = now / 1000
  played.arrows = teacher?.ladder.arrows ?? 0
  if (over && wholeAt !== null) played.whole = (now - wholeAt) / 1000
  return played
}
