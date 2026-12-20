// Natur PRD-03 §7 guard 3 — Let eller tung's dealing rules and the seesaw agreeing with the numbers.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  TILT_MAX_DEG, TILT_MIN_DEG, TRICK_TRIO_EVERY, VAEGT_ITEMS, dealablePairs, dealableTrios, isTrickPair, isTrickTrio,
  nextVaegtSet, robustlyHeavier, seesawTilt, vaegtItemById, vaegtSetKey,
} from './vaegt.ts'

const mulberry = (seed: number) => () => {
  seed |= 0
  seed = (seed + 0x6d2b79f5) | 0
  let x = Math.imul(seed ^ (seed >>> 15), 1 | seed)
  x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x
  return ((x ^ (x >>> 14)) >>> 0) / 4294967296
}
const v = (id: string) => vaegtItemById(id)!

test('every object: a range around its typical weight, a size, an article, a definite form', () => {
  const ids = VAEGT_ITEMS.map((i) => i.id)
  assert.equal(new Set(ids).size, ids.length)
  for (const i of VAEGT_ITEMS) {
    assert.ok(i.min > 0 && i.min <= i.grams && i.grams <= i.max, `${i.id}: ${i.min} ≤ ${i.grams} ≤ ${i.max}`)
    assert.ok(i.sizeRank >= 1 && i.sizeRank <= 5, i.id)
    assert.ok(i.name.startsWith(`${i.article} `), i.id)
    assert.match(i.definite, /^[A-ZÆØÅ]/, i.id)
    assert.match(i.id, /^[a-z]+$/, i.id)
  }
})

test('Let/Normal pairs: ratio ≥ 3, robust against every real object, and never a trick', () => {
  const pairs = dealablePairs(3)
  assert.ok(pairs.length >= 20, `only ${pairs.length} pairs`)
  for (const [light, heavy] of pairs) {
    assert.ok(heavy.grams / light.grams >= 3, `${heavy.id}/${light.id} < 3×`)
    assert.ok(heavy.min > light.max, `${heavy.id} vs ${light.id}: a real one could flip it`)
    assert.ok(heavy.sizeRank >= light.sizeRank, `${heavy.id} vs ${light.id}: a trick at Let/Normal`)
  }
  // The objects whose real weight varies most are kept away from their neighbours (W0 brief 1b).
  const has = (a: string, b: string) => pairs.some(([x, y]) => (x.id === a && y.id === b) || (x.id === b && y.id === a))
  assert.ok(!has('graeskar', 'bowlingkugle') && !has('vandmelon', 'mursten') && !has('bamse', 'bog'))
})

test('Svær trios: neighbours ≥ 2× and robust, a trick in ≥ 1 of every 3 dealt, over many seeds', () => {
  const trios = dealableTrios(2)
  assert.ok(trios.length >= 20 && trios.filter(isTrickTrio).length >= 5)
  for (const t of trios) {
    for (let k = 1; k < 3; k++) {
      assert.ok(t[k].grams / t[k - 1].grams >= 2, `${vaegtSetKey(t)}: neighbours < 2×`)
      assert.ok(robustlyHeavier(t[k], t[k - 1]), `${vaegtSetKey(t)}: not robust`)
    }
  }
  assert.ok(isTrickTrio([v('ballon'), v('lillesten'), v('mursten')]), 'ballon vs lille sten is the PRD\'s trick')
  assert.ok(isTrickPair(v('hammer'), v('badebold')) && isTrickPair(v('mursten'), v('pude')))
  for (let seed = 1; seed <= 200; seed++) {
    const rnd = mulberry(seed)
    const hist: string[] = []
    let tricks = 0
    for (let k = 0; k < 60; k++) {
      const t = nextVaegtSet(trios, hist, rnd, { tricks: true })
      if (isTrickTrio(t)) tricks++
      assert.notEqual(vaegtSetKey(t), hist[hist.length - 1], `seed ${seed}: back-to-back trio`)
      hist.push(vaegtSetKey(t))
      if (hist.length >= TRICK_TRIO_EVERY) {
        const window = hist.slice(-TRICK_TRIO_EVERY).map((key) => trios.find((x) => vaegtSetKey(x) === key)!)
        assert.ok(window.some(isTrickTrio), `seed ${seed}: no trick in ${TRICK_TRIO_EVERY} at ${k}`)
      }
    }
    assert.ok(tricks / 60 >= 1 / 3, `seed ${seed}: ${tricks}/60 trick trios`)
  }
})

test('pairs never repeat back-to-back', () => {
  const pairs = dealablePairs(3)
  for (let seed = 1; seed <= 100; seed++) {
    const rnd = mulberry(seed)
    const hist: string[] = []
    for (let k = 0; k < 50; k++) {
      const p = nextVaegtSet(pairs, hist, rnd)
      assert.notEqual(vaegtSetKey(p), hist[hist.length - 1], `seed ${seed}`)
      hist.push(vaegtSetKey(p))
    }
  }
})

test('the seesaw agrees with the numbers: sign(angle) = sign(ln ratio) for every dealable pair, both ways', () => {
  const pairsInPlay = new Map<string, [number, number]>()
  for (const [a, b] of dealablePairs(3)) pairsInPlay.set(vaegtSetKey([a, b]), [a.grams, b.grams])
  for (const t of dealableTrios(2))
    for (let i = 0; i < 3; i++) for (let j = i + 1; j < 3; j++) pairsInPlay.set(vaegtSetKey([t[i], t[j]]), [t[i].grams, t[j].grams])
  assert.ok(pairsInPlay.size > 50)
  for (const [key, [a, b]] of pairsInPlay) {
    for (const [left, right] of [[a, b], [b, a]]) {
      const tilt = seesawTilt(left, right)
      assert.equal(Math.sign(tilt), Math.sign(Math.log(right / left)), `${key}: the heavy side must go DOWN`)
      assert.ok(Math.abs(tilt) >= TILT_MIN_DEG && Math.abs(tilt) <= TILT_MAX_DEG, `${key}: ${tilt}°`)
    }
  }
  assert.equal(seesawTilt(0, 0), 0, 'an empty seesaw is level (Normal, before the guess)')
  assert.equal(seesawTilt(1, 6000), TILT_MAX_DEG, 'clamped')
  assert.ok(seesawTilt(100, 300) < seesawTilt(100, 3000), 'a bigger ratio tips further')
})
