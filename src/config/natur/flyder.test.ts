// Natur PRD-03 §7 guard 2 — Synker eller flyder?'s physical truth (§4.1) and its dealing rules.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { DENIED_FLYDER_IDS, FLYDER_ITEMS, FLYDER_TASKS, MAX_SAME_RESULT_RUN, TRICK_EVERY, flyderPool, nextFlyderItem, shelfOf } from './flyder.ts'

/** A seeded generator, so a failure names its seed. */
const mulberry = (seed: number) => () => {
  seed |= 0
  seed = (seed + 0x6d2b79f5) | 0
  let x = Math.imul(seed ^ (seed >>> 15), 1 | seed)
  x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x
  return ((x ^ (x >>> 14)) >>> 0) / 4294967296
}

test('every object has a result, a material, a cause and its evidence', () => {
  const ids = FLYDER_ITEMS.map((i) => i.id)
  assert.equal(new Set(ids).size, ids.length, 'duplicate id')
  for (const i of FLYDER_ITEMS) {
    assert.equal(typeof i.floats, 'boolean', i.id)
    assert.ok(i.material.length > 0, `${i.id}: no material`)
    assert.ok(i.reason.endsWith('.'), `${i.id}: the cause must be a sentence`)
    assert.ok(i.evidence.length > 0, `${i.id}: no evidence (§4.1)`)
    assert.match(i.id, /^[a-z]+$/, `${i.id}: ids are ASCII (file names)`)
    assert.ok(i.name.startsWith(`${i.article} `), `${i.id}: article`)
    assert.match(i.definite, /^[A-ZÆØÅ]/, `${i.id}: definite must open the sentence`)
  }
})

test('physical truth: the objects whose result is textbook-fixed say so (re-break target)', () => {
  const r = (id: string) => FLYDER_ITEMS.find((i) => i.id === id)!.floats
  // Densities below 1 float, above 1 sink — these are not opinions.
  for (const id of ['kork', 'traeklods', 'isterning', 'aeble', 'appelsin', 'traestamme', 'badeand']) assert.equal(r(id), true, `${id} floats`)
  for (const id of ['sten', 'moent', 'noegle', 'ske', 'soem', 'glaskugle', 'skrue', 'kartoffel', 'aeg']) assert.equal(r(id), false, `${id} sinks`)
  // Every metal and stone object sinks; every air-filled one floats — the material IS the cause.
  for (const i of FLYDER_ITEMS) {
    if (i.material === 'metal' || i.material === 'sten' || i.material === 'glas') assert.equal(i.floats, false, `${i.id}: ${i.material} sinks`)
    if (i.material === 'luft' || i.material === 'kork' || i.material === 'is' || i.material === 'træ') assert.equal(i.floats, true, `${i.id}: ${i.material} floats`)
  }
})

test('trick objects are only in Svær\'s pool; the plain pool has no trick', () => {
  const plain = flyderPool('plain')
  const svaer = flyderPool('plain+trick')
  assert.ok(plain.every((i) => !i.trick))
  assert.ok(FLYDER_ITEMS.filter((i) => i.trick).every((i) => svaer.includes(i) && !plain.includes(i)))
  assert.ok(FLYDER_ITEMS.some((i) => i.trick && i.floats) && FLYDER_ITEMS.some((i) => i.trick && !i.floats), 'tricks both ways')
  for (const i of FLYDER_ITEMS.filter((x) => x.size)) assert.ok(i.trick, `${i.id}: only a trick says "selvom"`)
})

test('no "svamp" (sponge AND mushroom) and no object that does both', () => {
  for (const id of DENIED_FLYDER_IDS) assert.ok(!FLYDER_ITEMS.some((i) => i.id === id), `${id} must not exist`)
  assert.ok(!FLYDER_ITEMS.some((i) => /svamp/i.test(i.name)), 'svamp by name')
})

test('pools ≥ 5, both results in every pool, and every pool ≥ the round constant', () => {
  for (const kind of ['plain', 'plain+trick'] as const) {
    const pool = flyderPool(kind)
    assert.ok(pool.length >= 5 && pool.length >= FLYDER_TASKS, `${kind}: ${pool.length}`)
    for (const s of ['flyder', 'synker']) assert.ok(pool.filter((i) => shelfOf(i) === s).length >= 5, `${kind}: ≥ 5 that ${s}`)
  }
})

test('dealing over many seeds: no back-to-back repeat, never 3 same results in a row, Svær trick every ≤ 3', () => {
  for (const tricks of [false, true]) {
    const pool = flyderPool(tricks ? 'plain+trick' : 'plain')
    for (let seed = 1; seed <= 200; seed++) {
      const rnd = mulberry(seed)
      const hist: string[] = []
      for (let k = 0; k < 60; k++) hist.push(nextFlyderItem(pool, hist, rnd, { tricks }).id)
      const items = hist.map((id) => pool.find((p) => p.id === id)!)
      for (let k = 1; k < items.length; k++) assert.notEqual(items[k].id, items[k - 1].id, `seed ${seed}: repeat at ${k}`)
      for (let k = MAX_SAME_RESULT_RUN; k < items.length; k++) {
        const run = items.slice(k - MAX_SAME_RESULT_RUN, k + 1)
        assert.ok(!run.every((x) => x.floats === run[0].floats), `seed ${seed}: ${MAX_SAME_RESULT_RUN + 1} same results at ${k}`)
      }
      if (tricks) {
        for (let k = TRICK_EVERY - 1; k < items.length; k++) {
          assert.ok(items.slice(k - TRICK_EVERY + 1, k + 1).some((x) => x.trick), `seed ${seed}: no trick in ${TRICK_EVERY} at ${k}`)
        }
      } else assert.ok(items.every((x) => !x.trick))
    }
  }
})

// Re-break found the size test vacuous (it only checked "a sized item is a trick"): pin that the two
// SIZE tricks keep their size, so dropping one silently loses its "selvom" (§2.1).
test('the size trick says its size: the big log', () => {
  const size = (id: string) => FLYDER_ITEMS.find((i) => i.id === id)?.size
  assert.equal(size('traestamme'), 'stor')
})

// The one-tap stage draws a floater as deep as its density (Archimedes) — the data must carry it.
test('every floater carries how much of it rides under water (its density); every sinker 1', () => {
  for (const i of FLYDER_ITEMS) {
    if (i.floats) assert.ok(i.sunk > 0 && i.sunk < 1, `${i.id}: sunk ${i.sunk}`)
    else assert.equal(i.sunk, 1, i.id)
  }
  const by = (id: string) => FLYDER_ITEMS.find((i) => i.id === id)!.sunk
  assert.ok(by('isterning') > by('traeklods') && by('traeklods') > by('kork'), 'ice rides lowest, cork highest')
})
