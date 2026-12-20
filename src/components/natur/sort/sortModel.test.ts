// Natur PRD-01 §7 guard 6 — the sort engine, sampled over the REAL animal table and every level's
// shown habitats (a level is audited by sampling the deal, never by reading the table).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  HINT_AT_MISS,
  acceptingZones,
  unplaced,
  createRun,
  dealTray,
  firstTry,
  resolve,
  type SortItem,
} from './sortModel.ts'
import { ANIMALS, HVOR_BOR_DYRET_TASKS, animalPool, type Habitat } from '../../../config/natur/habitats.ts'
import { LEVELS, NATUR_DYR } from '../../../config/difficulty.ts'

// A small deterministic PRNG, so every sampled failure is reproducible from its seed.
const mulberry = (seed: number) => () => {
  let t = (seed += 0x6d2b79f5)
  t = Math.imul(t ^ (t >>> 15), t | 1)
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}

const runFor = (level: (typeof LEVELS)[number], seed: number) => {
  const t = NATUR_DYR[level]
  return createRun({
    pool: ANIMALS,
    zones: t.habitats.map((id) => ({ id })),
    traySize: t.tray,
    window: HVOR_BOR_DYRET_TASKS,
    rnd: mulberry(seed),
  })
}

test('an animal with no shown home is NEVER dealt, at any level (thousands of seeds)', () => {
  for (const level of LEVELS) {
    const shown = NATUR_DYR[level].habitats as readonly Habitat[]
    for (let seed = 1; seed <= 1500; seed++) {
      const run = runFor(level, seed)
      for (let t = 0; t < 3; t++) {
        for (const a of dealTray(run).tray) {
          assert.ok(
            (a.homes ?? []).some((h) => shown.includes(h as Habitat)),
            `${level} seed ${seed}: dealt ${a.id}, whose homes ${a.homes} are all hidden`,
          )
        }
      }
    }
  }
})

test('the dealable set is exactly the level pool, and the pool cycles before repeating', () => {
  for (const level of LEVELS) {
    const run = runFor(level, 7)
    const pool = animalPool(NATUR_DYR[level].habitats)
    assert.deepEqual(run.dealable.map((a) => a.id).sort(), pool.map((a) => a.id).sort(), level)
    // One pass of draws deals every pooled animal once (the pass IS the cycle).
    const seen = new Set<string>()
    for (let i = 0; i < pool.length; i++) seen.add(run.bag.next().id)
    assert.equal(seen.size, pool.length, `${level}: a pass repeated before covering the pool`)
  }
})

test('a tray holds the level\'s count of DISTINCT animals, the first one active', () => {
  for (const level of LEVELS) {
    for (let seed = 1; seed <= 300; seed++) {
      const s = dealTray(runFor(level, seed))
      assert.equal(s.tray.length, NATUR_DYR[level].tray)
      assert.equal(new Set(s.tray.map((a) => a.id)).size, s.tray.length, `${level} seed ${seed}: repeat in a tray`)
      assert.deepEqual(unplaced(s).map((a) => a.id), s.tray.map((a) => a.id), 'every dealt animal starts movable')
    }
  }
})

const fixedRun = (items: SortItem[], zones: string[]) =>
  createRun({ pool: items, zones: zones.map((id) => ({ id })), traySize: items.length, window: 8, rnd: mulberry(1) })

test('a wrong move never places, and the hint fires at exactly the 2nd miss of an item', () => {
  const run = fixedRun([{ id: 'ko', homes: ['bondegaard'] }], ['skov', 'bondegaard', 'hav'])
  let s = dealTray(run)
  const r1 = resolve(run, s, 'ko', 'skov')
  assert.equal(r1.verdict, 'wrong')
  assert.equal(r1.hintNow, false, 'the 1st miss is sound only')
  assert.equal(r1.state.placed.length, 0)
  assert.deepEqual(unplaced(r1.state).map((a) => a.id), ['ko'], 'a wrong move must not place')
  const r2 = resolve(run, r1.state, 'ko', 'hav')
  assert.equal(r2.hintNow, true, 'the 2nd miss speaks the why line')
  assert.equal(HINT_AT_MISS, 2)
  const r3 = resolve(run, r2.state, 'ko', 'hav')
  assert.equal(r3.hintNow, false, 'the hint fires ONCE, at the 2nd miss, not on every later one')
  assert.equal(r3.state.placed.length, 0)
  s = r3.state
  assert.equal(firstTry(s, 'ko'), false)
  assert.deepEqual(acceptingZones(run, s, 'ko').map((z) => z.id), ['bondegaard'], 'the hint lights the true home')
  const ok = resolve(run, s, 'ko', 'bondegaard')
  assert.equal(ok.verdict, 'correct')
  assert.equal(ok.state.trayDone, true)
})

test('a multi-home animal is accepted in EACH of its homes', () => {
  for (const zone of ['soe', 'mose']) {
    const run = fixedRun([{ id: 'froe', homes: ['soe', 'mose'] }], ['skov', 'mose', 'soe'])
    const r = resolve(run, dealTray(run), 'froe', zone)
    assert.equal(r.verdict, 'correct', `frøen must be right in ${zone}`)
    assert.equal(firstTry(r.state, 'froe'), true)
  }
})

// Owner, 2026-12-19: no "waiting" animals — ANY unplaced animal can be moved, in any order.
test('any unplaced animal can be moved, in any order; a placed or foreign one is ignored', () => {
  const run = fixedRun(
    [{ id: 'ko', homes: ['bondegaard'] }, { id: 'hval', homes: ['hav'] }],
    ['bondegaard', 'hav'],
  )
  const s = dealTray(run)
  const second = s.tray[1].id // NOT the first dealt — order must not matter
  const home = (id: string) => (id === 'ko' ? 'bondegaard' : 'hav')
  const r = resolve(run, s, second, home(second))
  assert.equal(r.verdict, 'correct', 'the second-dealt animal can go first')
  assert.equal(r.state.trayDone, false)
  const again = resolve(run, r.state, second, home(second))
  assert.equal(again.verdict, 'ignored', 'a placed animal cannot be moved again')
  assert.equal(again.state, r.state, 'an ignored move changes nothing — no miss, no first-try break')
  assert.equal(resolve(run, r.state, 'ugle', 'hav').verdict, 'ignored', 'an animal not in the tray is ignored')
  const first = s.tray[0].id
  const done = resolve(run, r.state, first, home(first))
  assert.equal(done.state.trayDone, true)
  assert.deepEqual(unplaced(done.state), [])
  assert.equal(resolve(run, done.state, first, 'hav').verdict, 'ignored', 'nothing scores once the tray is done')
})

test('misses count PER animal: two misses on different animals never trip a hint', () => {
  const run = fixedRun([{ id: 'ko', homes: ['bondegaard'] }, { id: 'hval', homes: ['hav'] }], ['bondegaard', 'hav'])
  const s0 = dealTray(run)
  const a = resolve(run, s0, 'ko', 'hav')
  const b = resolve(run, a.state, 'hval', 'bondegaard')
  assert.equal(a.hintNow, false)
  assert.equal(b.hintNow, false, 'one miss each is not two misses on one animal')
  assert.equal(resolve(run, b.state, 'ko', 'hav').hintNow, true, "ko's own 2nd miss trips its hint")
})

test('an unknown zone is ignored, never a miss', () => {
  const run = fixedRun([{ id: 'ko', homes: ['bondegaard'] }], ['bondegaard'])
  const r = resolve(run, dealTray(run), 'ko', 'nowhere')
  assert.equal(r.verdict, 'ignored')
  assert.equal(firstTry(r.state, 'ko'), true)
})

test('a run with nothing dealable refuses to start instead of dealing nothing forever', () => {
  assert.throws(() => fixedRun([{ id: 'hval', homes: ['hav'] }], ['skov']), /nothing in the pool/)
})

// The bag's window normally rules a repeat out (the game passes its round constant, ≥ any tray). This
// pins the DEFENSIVE de-dupe for a caller that passes a tiny window, where a pass seam can deal the same
// item twice in a row.
test('a tray never holds the same item twice, even with a window too small to prevent it', () => {
  const items = ['a', 'b', 'c', 'd'].map((id) => ({ id, homes: ['z'] }))
  for (let seed = 1; seed <= 500; seed++) {
    const run = createRun({ pool: items, zones: [{ id: 'z' }], traySize: 3, window: 0, rnd: mulberry(seed) })
    // Trays of 3 from a pool of 4 straddle the seam; the bag's own seam rule only stops an IMMEDIATE
    // repeat, so 'd | x, d' can still land in one tray without the de-dupe.
    for (let t = 0; t < 6; t++) {
      const tray = dealTray(run).tray.map((i) => i.id)
      assert.equal(new Set(tray).size, tray.length, `seed ${seed}: ${tray.join(',')}`)
    }
  }
})

// Natur PRD-03: a seesaw pair's light object has no accepting zone and must still be dealt.
test('dealAll deals a homeless item; the default still drops it', async () => {
  const { createRun, dealTray } = await import('./sortModel.ts')
  const pool = [{ id: 'heavy', homes: ['tung'] }, { id: 'light' }]
  const zones = [{ id: 'vippe' }, { id: 'tung' }]
  assert.deepEqual(createRun({ pool, zones, traySize: 2, window: 2 }).dealable.map((i) => i.id), ['heavy'])
  const run = createRun({ pool, zones, traySize: 2, window: 2, dealAll: true })
  assert.deepEqual(dealTray(run).tray.map((i) => i.id).sort(), ['heavy', 'light'])
})
