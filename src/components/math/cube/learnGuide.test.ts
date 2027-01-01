import { test } from 'node:test'
import assert from 'node:assert/strict'
import { ALL_TURNS, SOLVED, findPiece, isHome, scrambleTurns, turnAll, turnCube, turnFace, turnQuarters, type CubeState, type Turn } from './cubeModel.ts'
import { LearnGuide, piecesPlaced, planOf, pointsOf, standing, wayBack, whiteOf, type LearnTurn, type Moved } from './learnGuide.ts'
import { crossReady, otherWays, type Stage } from './methodSolver.ts'
import { mirrorCube, mirrorTurn } from './mirrorMethod.ts'
import { seededRng } from './seededRng.ts'

const QUARTERS = ALL_TURNS.filter((t) => turnQuarters(t) !== 2)
const cubeOf = (seed: number) => turnAll(SOLVED, scrambleTurns(25, seededRng(seed + 4000)))
const CUBES = Array.from({ length: 60 }, (_, i) => cubeOf(i))

/** A child with a guide. */
class Hands {
  readonly guide = new LearnGuide()
  cube: CubeState
  paid = 0
  steps: Stage[] = []
  constructor(cube: CubeState) { this.cube = cube; this.guide.begin(cube) }
  make(t: Turn): Moved {
    this.cube = turnCube(this.cube, t)
    const m = this.guide.moved(this.cube, [t])
    this.paid += m.placed
    if (m.done) this.steps.push(m.done)
    return m
  }
  /** Follows the way until this is true of the turn that is next. */
  until(test: (t: LearnTurn) => boolean): this { while (this.guide.now && !test(this.guide.now)) this.make(this.guide.now.turn); return this }
}

test('on the plan the number falls by one for every turn and never jumps', () => {
  for (const cube of CUBES) {
    const h = new Hands(cube)
    while (h.guide.now) {
      const { length } = h.guide.plan, plan = h.guide.plan
      const m = h.make(h.guide.now.turn)
      assert.equal(h.guide.plan.length, length - 1)
      assert.ok(m.on && m.helps && !m.back && !m.broke)
      // The very same way, so the dot stays on the same piece.
      h.guide.plan.forEach((t, i) => assert.equal(t, plan[i + 1]))
    }
    assert.equal(h.cube, SOLVED)
  }
})

test('from any wandering it finds the way, and never undoes a piece the child put in', () => {
  let own = 0
  for (let seed = 0; seed < 60; seed++) {
    const r = seededRng(seed + 1), h = new Hands(cubeOf(seed))
    for (let n = 0; h.guide.now && n < 1500; n++) {
      const stage = h.guide.stage!, there = piecesPlaced(h.cube, stage), q = QUARTERS.find((x) => x !== h.guide.now!.turn && r() < 0.5 && standing(h.cube, stage) && piecesPlaced(turnCube(h.cube, x), stage) > there), t = q ?? (r() < 0.15 ? QUARTERS[Math.floor(r() * 12)] : h.guide.now.turn), asked = t === h.guide.now.turn
      const m = h.make(t)
      assert.equal(turnAll(h.cube, h.guide.rest), SOLVED)
      if (!asked && m.placed > 0) {
        own++
        assert.ok(!h.guide.now?.undo, 'a piece came in, and it is not asked to be taken out')
        // Not before the step's next piece either, except where a trick has to shake it loose.
        if (stage <= 2) assert.ok(piecesPlaced(turnCube(h.cube, h.guide.now?.turn ?? t), stage) >= there || h.guide.stage !== stage)
      }
      if (m.on && !m.back) assert.equal(m.away, false)
    }
    assert.equal(h.cube, SOLVED, `seed ${seed}`)
  }
  assert.ok(own > 10, `pieces put in by the child's own way: ${own}`)
})

test('"something broke" is never said of the plan\'s own trick, and always of a finished part that a wrong turn took apart', () => {
  let shaken = 0
  for (const cube of CUBES.slice(0, 30)) {
    const h = new Hands(cube)
    while (h.guide.now) { const s = h.guide.stage!; assert.equal(h.make(h.guide.now.turn).broke, false); if (!standing(h.cube, s)) shaken++ }
  }
  assert.ok(shaken > 500, 'the tricks do take finished parts apart on the way')
  // At rest, before a trick of step 3 to 7, a side is turned that no way begins with.
  let told = 0
  for (const cube of CUBES) for (const s of [3, 4, 5, 7] as Stage[]) {
    const h = new Hands(cube).until((t) => t.stage >= s && !!t.trick && !!t.first)
    if (h.guide.stage !== s || !standing(h.cube, s)) continue
    const m = h.make('U')
    assert.ok(m.broke && m.back && !m.helps, `step ${s}`)
    assert.equal(h.guide.now!.turn, "U'")
    // Said once. The way back is no new fault, and it ends where it was.
    const back = h.make("U'")
    assert.ok(!back.broke && back.helps)
    assert.equal(h.guide.now!.undo, undefined)
    told++
  }
  assert.ok(told > 100)
})

test('a child who begins with another corner, another edge, or holds the trick another way is right, not wrong', () => {
  let tried = 0
  for (const cube of CUBES) for (const s of [3, 4] as Stage[]) {
    const h = new Hands(cube).until((t) => t.stage >= s)
    if (h.guide.stage !== s) continue
    for (const way of otherWays(mirrorCube(h.cube), s)) {
      if (!way[0].trick || way[0].turns.length > 12) continue
      const first = mirrorTurn(way[0].turns[0]), g = new LearnGuide()
      if (first === h.guide.now!.turn) continue
      g.begin(h.cube)
      const m = g.moved(turnCube(h.cube, first), [first])
      if (m.back) continue // so much longer that another way is better
      tried++
      assert.ok(!m.broke && m.helps && !m.away)
      // On with the trick it is, to the end of it, and the piece counts.
      let now = turnCube(h.cube, first), placed = 0
      for (const t of way[0].turns.slice(1).flatMap((x) => (turnQuarters(x) === 2 ? [x[0] as Turn, x[0] as Turn] : [x])).map(mirrorTurn)) { now = turnCube(now, t); const e = g.moved(now, [t]); assert.ok(e.helps && !e.back && !e.broke, `step ${s}, ${t}`); placed += e.placed }
      if (s === 3) assert.ok(placed >= 1 || way.length > 1)
    }
  }
  assert.ok(tried > 40, String(tried))
})

test('every piece is paid once: 4 petals, 4 edges, 4 corners, 4 of the middle, one for each of three steps, and the corners that were twisted', () => {
  for (let seed = 0; seed < 40; seed++) {
    const h = new Hands(cubeOf(seed)), r = seededRng(seed + 9), shown = [1, 2, 3, 4].reduce((n, s) => n + (s === 1 && crossReady(h.cube) ? 4 : s === 1 ? piecesPlaced(h.cube, 1) : 0), 0)
    while (h.guide.now) h.make(r() < 0.1 ? QUARTERS[Math.floor(r() * 12)] : h.guide.now.turn)
    assert.ok(h.paid <= 23 - shown && h.paid >= 15 - shown, `${h.paid}, ${shown} there already`)
    // Each step is done once, in order.
    assert.deepEqual(h.steps, [...new Set(h.steps)].sort((a, b) => a - b))
    assert.ok(h.steps.length >= 5)
  }
  // Back and forth with the last petal pays nothing more.
  const h = new Hands(CUBES[0]).until((t) => t.stage === 2), paid = h.paid
  for (let k = 0; k < 6; k++) { h.make('F'); h.make("F'") }
  assert.equal(h.paid, paid)
})

test('what is done when the cube is shown is neither paid nor a step learnt', () => {
  const at = new Hands(CUBES[3]).until((t) => t.stage === 5).cube, h = new Hands(at)
  while (h.guide.now) h.make(h.guide.now.turn)
  assert.ok(h.steps.every((s) => s >= 5) && h.steps.includes(5))
  assert.ok(h.paid <= 7)
  assert.deepEqual(new LearnGuide().begin(SOLVED), [])
})

test('mixed again by somebody, back to the flower from the corners: all of it is to be learnt again; from the flower it is not', () => {
  const h = new Hands(CUBES[1]).until((t) => t.stage === 4)
  h.cube = CUBES[2]
  h.guide.begin(h.cube)
  const was = h.paid
  h.until((t) => t.stage === 3)
  assert.ok(h.paid - was >= 5)
  const f = new Hands(CUBES[1]).until((t) => t.stage === 2), paid = f.paid
  f.cube = CUBES[1]
  f.guide.begin(f.cube)
  f.until((t) => t.stage === 2)
  assert.equal(f.paid, paid)
})

test('the dot is on the piece wherever it is, and its ring where it ends', () => {
  let dots = 0
  for (const cube of CUBES.slice(0, 40)) {
    const plan = planOf(cube)
    let now = cube
    plan.forEach((t, i) => {
      const { task } = t, points = pointsOf(task, now)
      if (task.stage <= 4) {
        assert.ok(task.piece, `step ${task.stage}`)
        assert.deepEqual([...points.piece].map((k) => now[k]).sort(), [...task.piece!].sort())
        dots++
      }
      now = turnCube(now, t.turn)
      if (task.kind === 'deepcorner' || task.kind === 'deepedge') { if (plan[i + 1].task !== task) assert.ok(findPiece(now, task.piece!).includes('D') || isHome(now, task.piece!), 'it is up, or home') }
      else if (plan[i + 1]?.task !== task && task.stage <= 4) {
        if (task.stage === 1) assert.equal(now[task.place[0]], 'U', 'the white side of the petal is in the ring')
        else assert.ok(isHome(now, findPiece(now, task.piece!)), 'it is home')
      }
    })
  }
  assert.ok(dots > 2000)
})

test('what is asked is true: a corner that is to be found on top is on top, one further down is said to be', () => {
  const kinds = new Map<string, number>()
  for (const cube of CUBES) {
    let now = cube, last: LearnTurn['task'] | null = null
    for (const t of planOf(cube)) {
      if (t.task !== last) {
        last = t.task
        kinds.set(last.kind, (kinds.get(last.kind) ?? 0) + 1)
        if (last.kind === 'corner' || last.kind === 'edge') assert.ok(findPiece(now, last.piece!).includes('D'))
        if (last.kind === 'deepcorner' || last.kind === 'deepedge') assert.ok(!findPiece(now, last.piece!).includes('D'))
        // How the edges fit is seen before the fish: two of them meet their centres once the top is lined up.
        if (last.kind === 'match') assert.ok(pointsOf(last, now).piece.length >= 2)
        if (last.kind === 'first' || last.kind === 'twist') assert.equal(last.piece!.length, 3)
      }
      now = turnCube(now, t.turn)
    }
  }
  for (const k of ['petal', 'cross', 'corner', 'deepcorner', 'edge', 'deepedge', 'yellow', 'match', 'line', 'placed', 'first', 'twist', 'bottom']) assert.ok(kinds.has(k), k)
})

test('a word for every turn of a trick that has a rhyme, and the trick is held one way from its first turn to its last', () => {
  for (const cube of CUBES.slice(0, 20)) {
    let want: LearnTurn['want'] | null = null
    for (const t of planOf(cube)) {
      if (!t.trick) { assert.equal(t.word, undefined); continue }
      if (t.first && !t.again) want = t.want
      if (t.trick !== 'dropLeft' && t.trick !== 'dropRight') assert.ok(t.word, t.trick)
      if (!t.first) assert.deepEqual(t.want, want)
      else want = t.want
    }
  }
})

test('the way back: what cancels is cancelled, half turns go back the way they came, and it ends where the way went on', () => {
  const plan = planOf(CUBES[5]), turns = (made: Turn[]) => wayBack(made, plan).map((t) => t.turn), next = plan[0].turn, other = QUARTERS.find((t) => turnFace(t) !== turnFace(next) && turnFace(t) !== ({ U: 'D', D: 'U', R: 'L', L: 'R', F: 'B', B: 'F' } as const)[turnFace(next)])!
  const back = (t: Turn): Turn => (t.endsWith("'") ? t[0] : `${t}'`) as Turn
  assert.deepEqual(turns([other]).slice(0, 2), [back(other), next])
  assert.deepEqual(turns([other, other]).slice(0, 3), [back(other), back(other), next])
  assert.deepEqual(turns([back(next)]).slice(0, 2), [next, next])
  for (let seed = 0; seed < 200; seed++) {
    const r = seededRng(seed), made = Array.from({ length: 1 + Math.floor(r() * 3) }, () => ALL_TURNS[Math.floor(r() * 18)])
    assert.equal(turnAll(turnAll(CUBES[5], made), turns(made)), SOLVED, made.join(' '))
  }
})

test('a white edge is brought up alone, with its white on the side in front until it is up; under the cube it is the side it belongs to (owner\'s iPad, PA6AF, 2027-01-01)', () => {
  const seen = { side: 0, under: 0, room: 0 }
  for (const cube of CUBES) {
    let now = cube, task: unknown = null, under = false
    for (const t of planOf(cube).filter((x) => x.stage === 1)) {
      const { piece } = t.task, white = whiteOf(now, piece!), { front } = t.want, turned = turnFace(t.turn), slot = findPiece(now, piece!)
      if (t.task !== task) { task = t.task; under = white === 'U'; if (under) seen.under++; else seen.side++ }
      if (turned === 'D') seen.room++
      else {
        // What is turned takes this very edge along, and no other petal.
        assert.ok(slot.includes(turned), `${t.turn} moves ${piece}`)
        assert.ok(petals(turnCube(now, t.turn)) >= petals(now))
      }
      if (under) assert.equal(turned === 'D' || turned === front, true)
      else assert.equal(white, front, 'the white is in front')
      now = turnCube(now, t.turn)
    }
  }
  assert.ok(seen.side > 50 && seen.under > 5 && seen.room > 10, JSON.stringify(seen))
})
const petals = (c: CubeState) => [28, 30, 32, 34].filter((i) => c[i] === 'U').length

test('a deep piece is brought up first, and then it is asked for like any other; what is ringed is what the words name (2026-12-31)', () => {
  let up = 0, middles = 0
  for (const cube of CUBES) {
    const plan = planOf(cube)
    let now = cube
    plan.forEach((t, i) => {
      const { task } = t, next = plan[i + 1]?.task, { place } = pointsOf(task, now)
      if (next && next !== task && (task.kind === 'deepcorner' || task.kind === 'deepedge') && next.piece?.join() === task.piece?.join()) { assert.equal(next.kind, task.kind.slice(4)); up++ }
      if (task.kind === 'deepcorner' || task.kind === 'deepedge') assert.deepEqual(place, [])
      if ((task.kind === 'corner' || task.kind === 'edge') && !t.trick) {
        assert.ok(place.every((k) => k % 9 === 4 && task.piece!.includes(now[k] as never)), `${task.kind}: ${place}`)
        assert.equal(place.length, task.kind === 'corner' ? 2 : 1)
        middles++
      }
      now = turnCube(now, t.turn)
    })
  }
  assert.ok(up > 40 && middles > 200, `${up} ${middles}`)
})
