// Natur PRD-02 §7 guard 3 — Fra æg til frø's cycles: order, level shapes, the frog/seed homonym, and the
// dealer never repeating a cycle back-to-back.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { LIFE_CYCLES, cycleById, makeCycleDealer, stagesFor } from './lifeCycles.ts'
import { NATUR_LIVET, LEVELS } from '../difficulty.ts'
import { cycleWhyLines, stageNameLine, stageQuestionLine } from './naturPhrases.ts'

const mulberry = (seed: number) => () => {
  let t = (seed += 0x6d2b79f5)
  t = Math.imul(t ^ (t >>> 15), t | 1)
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}

test('stage order per cycle, egg first and the grown thing last (K–2 children leave out the egg)', () => {
  const order = Object.fromEntries(LIFE_CYCLES.map((c) => [c.id, c.stages.map((s) => s.id)]))
  assert.deepEqual(order, {
    froe: ['froe-aeg', 'froe-haletudse', 'froe-ben', 'froe-froe'],
    sommerfugl: ['sommerfugl-aeg', 'sommerfugl-larve', 'sommerfugl-puppe', 'sommerfugl-sommerfugl'],
    hoene: ['hoene-aeg', 'hoene-kylling', 'hoene-hoene'],
    solsikke: ['solsikke-froe', 'solsikke-spire', 'solsikke-knop', 'solsikke-solsikke'],
    mariehoene: ['mariehoene-aeg', 'mariehoene-larve', 'mariehoene-puppe', 'mariehoene-mariehoene'],
  })
  const all = LIFE_CYCLES.flatMap((c) => c.stages.map((s) => s.id))
  assert.equal(new Set(all).size, all.length, 'stage ids must be unique across cycles')
})

test('Let is 3 stages with the first placed, on a line; Svær is a ring; every dealt cycle has its form', () => {
  assert.equal(NATUR_LIVET.let.shape, 'line')
  assert.equal(NATUR_LIVET.let.prePlaced, 1)
  assert.equal(NATUR_LIVET.normal.prePlaced, 0)
  assert.equal(NATUR_LIVET.svaer.shape, 'ring')
  for (const id of NATUR_LIVET.let.cycles) {
    const list = stagesFor(cycleById(id), true)
    assert.equal(list.length, 3, `${id} at Let`)
    assert.equal(list[0].id, cycleById(id).stages[0].id, `${id}: Let starts at the egg/seed`)
    assert.equal(list[2].id, cycleById(id).stages[cycleById(id).stages.length - 1].id, `${id}: Let ends at the grown thing`)
  }
  assert.ok(!NATUR_LIVET.let.cycles.includes('sommerfugl'), 'a butterfly does not shorten honestly')
  for (const level of LEVELS) {
    for (const id of NATUR_LIVET[level].cycles) {
      const c = cycleById(id)
      assert.ok(level === 'svaer' || !c.svaerOnly, `${id} dealt below Svær`)
    }
  }
  // Every decision count: Let 2 per cycle (first placed), the rest the full cycle.
  assert.deepEqual(NATUR_LIVET.let.cycles.map((id) => stagesFor(cycleById(id), true).length - NATUR_LIVET.let.prePlaced), [2, 2, 2])
})

test('no solsikke line ever says the bare word "frø" (Unicode word boundaries)', () => {
  const bare = /(?<!\p{L})frø(?!\p{L})/iu
  // Calibrate the matcher both ways first — JS `\b` would silently pass everything here.
  assert.ok(bare.test('Frøen lægger nye frø.') && bare.test('frø'), 'matcher misses the bare word')
  assert.ok(!bare.test('et solsikkefrø') && !bare.test('frøæg') && !bare.test('Frøen'), 'matcher hits compounds')
  const c = cycleById('solsikke')
  const lines = [...cycleWhyLines(c), ...c.stages.flatMap((s) => [stageNameLine(s), stageQuestionLine(s)]), c.closing]
  for (const l of lines) assert.doesNotMatch(l, bare, `solsikke says bare "frø": ${l}`)
  // And the frog's egg is "frøæg", never bare "æg" in its name.
  assert.equal(cycleById('froe').stages[0].name, 'frøæg')
})

test('no cycle is dealt twice in a row, at any level (sampled across passes)', () => {
  for (const level of LEVELS) {
    for (let seed = 1; seed <= 300; seed++) {
      const deal = makeCycleDealer(NATUR_LIVET[level].cycles, mulberry(seed))
      let prev = ''
      for (let i = 0; i < 40; i++) {
        const c = deal.next()
        assert.notEqual(c, prev, `${level} seed ${seed}: ${c} twice in a row at draw ${i}`)
        prev = c
      }
    }
  }
})
