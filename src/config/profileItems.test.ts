// accounts PRD-03 W0: the device-data side store's rules, as data. Every guard here is named in §7 and
// was re-broken (the /re-break skill) — see the PRD's §10 log for which mutation turned which test red.

import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  CHILD_MAX_CHARS,
  FUTURE_SKEW_MS,
  LEDGER_MAX_ENTRIES,
  ROW_MAX_CHARS,
  TOMBSTONE_TTL_MS,
  clampSavedAt,
  filterReset,
  fitNewest,
  itemKey,
  lwwPick,
  mergeLedger,
  mergeRow,
  mergeSeen,
  needsFetch,
  parseItemKey,
  parseLedger,
  planPut,
  remoteWins,
  resetAtOf,
  rowSize,
  serialiseLedger,
  serialiseSeen,
  validateRow,
  type Ledger,
  type ProfileItemRow,
  type StoredRow,
} from './profileItems.ts'

const NOW = 1_800_000_000_000
const krea = (key: string, value: string | null, savedAt: number): ProfileItemRow => ({ kind: 'krea', key, value, savedAt })
const stored = (r: ProfileItemRow, withValue = r.kind !== 'krea'): StoredRow => ({
  kind: r.kind,
  key: r.key,
  savedAt: r.savedAt,
  size: rowSize(r),
  tombstone: r.value === null,
  ...(withValue ? { value: r.value } : {}),
})

// ----- validation ---------------------------------------------------------------------------------

test('validateRow: accepts each kind at its one key shape', () => {
  for (const row of [
    krea('krea.blocks:fri', '{}', 1),
    krea('krea.color:page-3', null, 1),
    { kind: 'practice', key: 'ledger', value: '{}', savedAt: 1 },
    { kind: 'newSeen', key: 'seen', value: '[]', savedAt: 1 },
    { kind: 'meta', key: 'reset', value: '1', savedAt: 1 },
  ]) assert.equal(validateRow(row).ok, true, JSON.stringify(row))
})

test('validateRow: refuses a foreign kind, an aliasing key, a bad clock and a non-krea tombstone', () => {
  const bad: [unknown, string][] = [
    [null, 'shape'],
    [{ kind: 'progress', key: 'x', value: '', savedAt: 1 }, 'kind'],
    [krea('../etc', 'x', 1), 'key'],
    [krea('krea.blocks/fri', 'x', 1), 'key'],
    [krea('blocks:fri', 'x', 1), 'key'],
    [{ kind: 'practice', key: 'other', value: '{}', savedAt: 1 }, 'key'],
    [krea('krea.blocks:' + 'x'.repeat(200), 'x', 1), 'key'],
    [krea('krea.blocks:fri', 'x', 0), 'savedAt'],
    [krea('krea.blocks:fri', 'x', 1.5), 'savedAt'],
    [{ kind: 'krea', key: 'krea.blocks:fri', value: 3, savedAt: 1 }, 'value'],
    [{ kind: 'practice', key: 'ledger', value: null, savedAt: 1 }, 'value'],
    [{ kind: 'meta', key: 'reset', value: null, savedAt: 1 }, 'value'],
    [{ kind: 'practice', key: 'ledger', value: 'not json', savedAt: 1 }, 'value'],
    [{ kind: 'newSeen', key: 'seen', value: '{"a":1}', savedAt: 1 }, 'value'],
  ]
  for (const [raw, reason] of bad) assert.deepEqual(validateRow(raw), { ok: false, reason }, JSON.stringify(raw))
})

test('itemKey round-trips and parseItemKey refuses what validKey refuses', () => {
  assert.deepEqual(parseItemKey(itemKey('krea', 'krea.draw:paper')), { kind: 'krea', key: 'krea.draw:paper' })
  assert.equal(parseItemKey('krea/nope'), null)
  assert.equal(parseItemKey('nokind'), null)
})

test('clampSavedAt: a device clock in the future is pulled back to now + skew', () => {
  assert.equal(clampSavedAt(NOW + 10 * FUTURE_SKEW_MS, NOW), NOW + FUTURE_SKEW_MS)
  assert.equal(clampSavedAt(NOW - 5, NOW), NOW - 5)
})

// ----- LWW ----------------------------------------------------------------------------------------

test('lwwPick: newer wins, and a tie is decided the same way from both sides', () => {
  const a = krea('krea.draw:paper', 'A', 10)
  const b = krea('krea.draw:paper', 'B', 11)
  assert.equal(lwwPick(a, b), b)
  assert.equal(lwwPick(b, a), b)
  const t1 = krea('krea.draw:paper', 'A', 10)
  const t2 = krea('krea.draw:paper', 'Z', 10)
  assert.equal(lwwPick(t1, t2), t2)
  assert.equal(lwwPick(t2, t1), t2)
  const dead = krea('krea.draw:paper', null, 10)
  assert.equal(lwwPick(t2, dead), dead, 'a tombstone wins a tie: the deletion was intended')
  assert.equal(lwwPick(dead, t2), dead)
  assert.equal(lwwPick(a, a), a)
})

test('remoteWins: a PENDING local write beats any remote, however new', () => {
  const local = { savedAt: 100, value: 'bead placed' }
  const remote = { savedAt: 10_000, value: 'other device' }
  assert.equal(remoteWins(local, remote, true), false)
  assert.equal(remoteWins(local, remote, false), true)
  assert.equal(remoteWins(null, remote, false), true)
  assert.equal(remoteWins(remote, { ...remote }, false), false, 'the same copy is not a change')
  assert.equal(remoteWins({ savedAt: 200, value: 'x' }, { savedAt: 100, value: 'y' }), false)
})

// ----- the ledger ---------------------------------------------------------------------------------

const L = (o: Record<string, [number, number, number]>): Ledger =>
  Object.fromEntries(Object.entries(o).map(([k, [misses, seen, lastSeenAt]]) => [k, { misses, seen, lastSeenAt }]))

test('mergeLedger: per-entry max, NEVER a sum (summing would over-drill a learnt item)', () => {
  const a = L({ 'alphabet.quiz:B': [3, 5, 100], 'alphabet.quiz:D': [1, 0, 50] })
  const b = L({ 'alphabet.quiz:B': [2, 9, 300], 'alphabet.quiz:P': [4, 1, 200] })
  assert.deepEqual(mergeLedger(a, b), L({ 'alphabet.quiz:B': [3, 9, 300], 'alphabet.quiz:D': [1, 0, 50], 'alphabet.quiz:P': [4, 1, 200] }))
})

test('mergeLedger is a join: idempotent, commutative, associative', () => {
  const a = L({ x: [1, 2, 3], y: [0, 1, 9] })
  const b = L({ x: [4, 0, 1], z: [2, 2, 2] })
  const c = L({ y: [5, 5, 5], z: [0, 9, 1] })
  const s = (l: Ledger) => serialiseLedger(l)
  assert.equal(s(mergeLedger(a, a)), s(a))
  assert.equal(s(mergeLedger(a, b)), s(mergeLedger(b, a)))
  assert.equal(s(mergeLedger(mergeLedger(a, b), c)), s(mergeLedger(a, mergeLedger(b, c))))
})

test('mergeLedger keeps the newest LEDGER_MAX_ENTRIES, the same ones from either side', () => {
  const a: Ledger = {}
  const b: Ledger = {}
  for (let i = 0; i < LEDGER_MAX_ENTRIES; i++) a[`a${i}`] = { misses: 1, seen: 0, lastSeenAt: i }
  for (let i = 0; i < 10; i++) b[`b${i}`] = { misses: 1, seen: 0, lastSeenAt: 10_000 + i }
  const m = mergeLedger(a, b)
  assert.equal(Object.keys(m).length, LEDGER_MAX_ENTRIES)
  for (let i = 0; i < 10; i++) assert.ok(m[`b${i}`] && !m[`a${i}`])
  assert.equal(serialiseLedger(m), serialiseLedger(mergeLedger(b, a)))
})

test('parseLedger drops malformed entries instead of failing the row', () => {
  assert.deepEqual(parseLedger('{"a":{"misses":1,"seen":2,"lastSeenAt":3},"b":{"misses":"x"},"c":5}'), L({ a: [1, 2, 3] }))
  assert.equal(parseLedger('[1]'), null)
})

// ----- newSeen ------------------------------------------------------------------------------------

test('mergeSeen is a set union, order-free', () => {
  assert.deepEqual(mergeSeen(['krea.blocks', 'math.boat'], ['math.boat', 'krea.beads']), ['krea.beads', 'krea.blocks', 'math.boat'])
  assert.equal(serialiseSeen(['b', 'a', 'b']), '["a","b"]')
})

test('mergeRow: ledger joins, newSeen unions, krea is LWW', () => {
  const p1: ProfileItemRow = { kind: 'practice', key: 'ledger', value: serialiseLedger(L({ x: [3, 0, 5] })), savedAt: 10 }
  const p2: ProfileItemRow = { kind: 'practice', key: 'ledger', value: serialiseLedger(L({ x: [1, 4, 9], y: [1, 1, 1] })), savedAt: 20 }
  assert.deepEqual(parseLedger(mergeRow(p1, p2).value!), L({ x: [3, 4, 9], y: [1, 1, 1] }))
  assert.equal(mergeRow(p1, p2).savedAt, 20)
  const s1: ProfileItemRow = { kind: 'newSeen', key: 'seen', value: '["a"]', savedAt: 30 }
  const s2: ProfileItemRow = { kind: 'newSeen', key: 'seen', value: '["b"]', savedAt: 5 }
  assert.equal(mergeRow(s1, s2).value, '["a","b"]', 'an OLDER device still contributes its ids')
  assert.equal(mergeRow(krea('krea.draw:paper', 'old', 1), krea('krea.draw:paper', 'new', 2)).value, 'new')
})

// ----- reset --------------------------------------------------------------------------------------

test('reset: rows older than resetAt are erased, the reset row itself never is', () => {
  const rows = [
    krea('krea.draw:paper', 'pre', 99),
    krea('krea.beads:heart', 'post', 101),
    { kind: 'meta', key: 'reset', value: '1', savedAt: 100 } as ProfileItemRow,
  ]
  assert.equal(resetAtOf(rows), 100)
  assert.deepEqual(filterReset(rows, 100).map((r) => r.key), ['krea.beads:heart', 'reset'])
})

// ----- budgets ------------------------------------------------------------------------------------

test('fitNewest: newest first, a big old row never blocks smaller newer ones, over-row-cap skipped', () => {
  const rows = [
    krea('krea.draw:old', 'x'.repeat(500), 1),
    krea('krea.draw:mid', 'x'.repeat(100), 2),
    krea('krea.draw:new', 'x'.repeat(100), 3),
    krea('krea.draw:huge', 'x'.repeat(ROW_MAX_CHARS + 1), 4),
  ]
  assert.deepEqual(fitNewest(rows, 300).map((r) => r.key), ['krea.draw:new', 'krea.draw:mid'])
})

test('needsFetch: only remote rows newer than local and not erased by the reset', () => {
  const local = new Map([[itemKey('krea', 'krea.draw:a'), 50], [itemKey('krea', 'krea.draw:b'), 50]])
  const remote = [
    { kind: 'krea' as const, key: 'krea.draw:a', savedAt: 60, size: 1 },
    { kind: 'krea' as const, key: 'krea.draw:b', savedAt: 40, size: 1 },
    { kind: 'krea' as const, key: 'krea.draw:c', savedAt: 70, size: 1 },
    { kind: 'krea' as const, key: 'krea.draw:d', savedAt: 5, size: 1 },
  ]
  assert.deepEqual(needsFetch(local, remote, 10).map((m) => m.key), ['krea.draw:a', 'krea.draw:c'])
})

// ----- planPut ------------------------------------------------------------------------------------

test('planPut: a new row is stored, an older one is kept as the server has it (LWW)', () => {
  const existing = [stored(krea('krea.draw:paper', 'server', 200))]
  const p = planPut(existing, [krea('krea.draw:paper', 'older', 100), krea('krea.beads:heart', 'h', 150)], NOW)
  assert.deepEqual(p.acks.map((a) => [a.key, a.outcome]), [['krea.draw:paper', 'kept'], ['krea.beads:heart', 'stored']])
  assert.deepEqual(p.upserts.map((u) => u.key), ['krea.beads:heart'])
  const q = planPut(existing, [krea('krea.draw:paper', 'newer', 300)], NOW)
  assert.equal(q.upserts[0].value, 'newer')
  const same = planPut(existing, [krea('krea.draw:paper', 'server', 200)], NOW)
  assert.equal(same.acks[0].outcome, 'kept', 'the same write pushed twice changes nothing')
  assert.equal(same.upserts.length, 0)
})

test('planPut: a tombstone deletes by LWW and a stale tombstone is pruned', () => {
  const p = planPut([stored(krea('krea.draw:paper', 'x', 100))], [krea('krea.draw:paper', null, 200)], NOW)
  assert.equal(p.upserts[0].value, null)
  const old = stored(krea('krea.draw:gone', null, NOW - TOMBSTONE_TTL_MS - 1))
  const young = stored(krea('krea.draw:recent', null, NOW - 1000))
  const q = planPut([old, young], [], NOW)
  assert.deepEqual(q.deletes, [itemKey('krea', 'krea.draw:gone')])
})

test('planPut: the future is clamped before it is compared', () => {
  const p = planPut([], [krea('krea.draw:paper', 'x', NOW + 10 * 60_000)], NOW)
  assert.equal(p.upserts[0].savedAt, NOW + FUTURE_SKEW_MS)
})

test('planPut: RESET — incoming pre-reset rows are erased, and so are stored ones', () => {
  const reset: ProfileItemRow = { kind: 'meta', key: 'reset', value: '1', savedAt: 1000 }
  const existing = [stored(krea('krea.draw:paper', 'pre', 900)), stored(krea('krea.beads:a', 'post', 1100))]
  const p = planPut(existing, [reset, krea('krea.blocks:fri', 'offline iPad', 500)], NOW)
  assert.deepEqual(p.deletes, [itemKey('krea', 'krea.draw:paper')])
  assert.deepEqual(
    p.acks.map((a) => [a.key, a.outcome]),
    [['reset', 'stored'], ['krea.blocks:fri', 'erased']],
  )
  // …and a later push from that iPad, after the reset is stored, is still erased.
  const later = planPut([stored(reset), existing[1]], [krea('krea.draw:paper', 'pre', 900)], NOW)
  assert.equal(later.acks[0].outcome, 'erased')
  assert.equal(later.upserts.length, 0)
})

test('planPut: the ledger merges with the server copy and the ack carries the joined value', () => {
  const server: ProfileItemRow = { kind: 'practice', key: 'ledger', value: serialiseLedger(L({ x: [3, 0, 5] })), savedAt: 100 }
  const mine: ProfileItemRow = { kind: 'practice', key: 'ledger', value: serialiseLedger(L({ y: [1, 0, 7] })), savedAt: 200 }
  const p = planPut([stored(server)], [mine], NOW)
  assert.equal(p.acks[0].outcome, 'merged')
  assert.deepEqual(parseLedger(p.acks[0].value!), L({ x: [3, 0, 5], y: [1, 0, 7] }))
  assert.equal(p.upserts[0].savedAt, 200)
})

test('planPut: CAPS — an over-size row is refused quietly, over-cap rows refused one by one, the rest apply', () => {
  const big = krea('krea.blocks:fri', 'x'.repeat(ROW_MAX_CHARS + 1), 10)
  assert.deepEqual(planPut([], [big], NOW).refused, [{ kind: 'krea', key: 'krea.blocks:fri', reason: 'too_big' }])

  // Fill the child to just under the cap, then push one piece that fits and one that does not.
  const filler: StoredRow[] = []
  let used = 0
  for (let i = 0; used + 100_000 <= CHILD_MAX_CHARS - 50_000; i++) {
    const r = krea(`krea.color:p${i}`, 'x'.repeat(100_000 - 20), 5)
    filler.push(stored(r))
    used += rowSize(r)
  }
  const fits = krea('krea.draw:small', 'x'.repeat(100), 20)
  const tooMuch = krea('krea.draw:large', 'x'.repeat(200_000), 21)
  const p = planPut(filler, [tooMuch, fits], NOW)
  assert.equal(p.overCap, true)
  assert.deepEqual(p.refused, [{ kind: 'krea', key: 'krea.draw:large', reason: 'over_cap' }])
  assert.deepEqual(p.upserts.map((u) => u.key), ['krea.draw:small'])
  assert.ok(p.usage <= CHILD_MAX_CHARS)
  // A row that SHRINKS is always allowed, even at the cap — it can only help.
  const shrink = planPut(filler, [krea(filler[0].key, 'x', 30)], NOW)
  assert.equal(shrink.overCap, false)
  assert.equal(shrink.upserts.length, 1)
})

test('planPut: malformed rows are refused, never thrown', () => {
  const p = planPut([], [null, { kind: 'krea' }, { kind: 'x', key: 'y' }], NOW)
  assert.equal(p.refused.length, 3)
  assert.ok(p.refused.every((r) => r.reason === 'invalid'))
})

test('planPut: a join that CHANGES the stored copy always advances savedAt (same-millisecond writes)', () => {
  const server: ProfileItemRow = { kind: 'newSeen', key: 'seen', value: '["a"]', savedAt: 500 }
  const mine: ProfileItemRow = { kind: 'newSeen', key: 'seen', value: '["b"]', savedAt: 500 }
  const p = planPut([stored(server)], [mine], NOW)
  assert.equal(p.upserts[0].value, '["a","b"]')
  assert.ok(p.upserts[0].savedAt > 500, 'other devices decide to fetch by savedAt moving on')
  assert.equal(p.acks[0].savedAt, p.upserts[0].savedAt)
  // …and an UNCHANGED join does not churn it.
  const same = planPut([stored(server)], [{ ...server }], NOW)
  assert.equal(same.upserts[0]?.savedAt ?? 500, 500)
})
