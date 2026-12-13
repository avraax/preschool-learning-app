// accounts PRD-03 W4: "Nulstil fremgang" reaches the side store. Device A is the APP's own singletons
// (kreaSession, practiceLedger, newSeen, progressStore — so the real `resetAll` wiring is what runs);
// device B is separate instances that were OFFLINE through the reset and still hold the old pieces.
// Against one server (the real `handleProfileData`). §7: "Reset on A while B is offline → B's pieces
// don't come back."

const disks = { a: new Map<string, string>(), b: new Map<string, string>() }
let disk = disks.a
const storageShim = {
  getItem: (k: string) => disk.get(k) ?? null,
  setItem: (k: string, v: string) => void disk.set(k, String(v)),
  removeItem: (k: string) => void disk.delete(k),
  clear: () => disk.clear(),
  key: (i: number) => [...disk.keys()][i] ?? null,
  get length() {
    return disk.size
  },
}
;(globalThis as unknown as { localStorage: typeof storageShim }).localStorage = storageShim

// One controllable clock for everything (store stamps, Krea savedAt, the server's clamp): strictly
// increasing, so "before the reset" is never a same-millisecond tie.
let T = 1_800_000_000_000
Date.now = () => (T += 10)

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { KreaSession, kreaSession } from './kreaSession.ts'
import { ProfileDataSync } from './profileDataSync.ts'
import { PracticeLedger, practiceLedger, practiceSyncBook } from './practiceLedger.ts'
import { NewSeen, newSeen, newSeenSyncBook } from './newSeen.ts'
import { pendingReset } from './pendingReset.ts'
import { progressStore } from './progressStore.ts'
import { handleProfileData, type ProfileDataStore } from '../../lib/profile-data.ts'
import { itemKey, rowSize, type ProfileItemRow } from '../config/profileItems.ts'

const KID = 'kid-reset'
const POOL = 'alphabet.quiz'

const table = new Map<string, ProfileItemRow>()
const server: ProfileDataStore = {
  async ownerOf(id) {
    return id === KID ? { userId: 'u1', deletedAt: null } : null
  },
  async manifest() {
    return [...table.values()].map((r) => ({ kind: r.kind, key: r.key, savedAt: r.savedAt, size: rowSize(r), tombstone: r.value === null, ...(r.kind !== 'krea' ? { value: r.value } : {}) }))
  },
  async bodies(_p, keys) {
    return keys.map((k) => table.get(k)).filter((r): r is ProfileItemRow => !!r)
  },
  async apply(_p, upserts, deletes) {
    for (const k of deletes) table.delete(k)
    for (const u of upserts) table.set(itemKey(u.kind, u.key), u)
  },
  async deleteAll() {
    table.clear()
  },
}
const fetchImpl = (async (input: string | URL | Request, init?: RequestInit) => {
  const url = new URL(String(input), 'http://x')
  const out = await handleProfileData(
    { method: init?.method ?? 'GET', query: Object.fromEntries(url.searchParams), body: init?.body ? JSON.parse(String(init.body)) : undefined },
    'u1',
    server,
    Date.now(),
  )
  return new Response(JSON.stringify(out.json), { status: out.status })
}) as typeof fetch

const deps = { token: () => 'tok', profileId: () => KID, fetch: fetchImpl, now: () => Date.now(), setTimeout: () => 0, clearTimeout: () => {} }

const on = async <R>(which: 'a' | 'b', fn: () => R | Promise<R>): Promise<R> => {
  disk = disks[which]
  return await fn()
}

// ----- device A: the app's singletons -----
disk = disks.a
kreaSession.useStore(storageShim, null, () => Date.now())
progressStore.attach(KID)
practiceLedger.attach(KID)
newSeen.attach(KID)
kreaSession.attach(KID)
const syncA = new ProfileDataSync({ ...deps, krea: kreaSession, merged: [practiceLedger, newSeen], reset: pendingReset })

// ----- device B: its own instances -----
disk = disks.b
const kreaB = new KreaSession()
kreaB.useStore(storageShim, null, () => Date.now())
kreaB.attach(KID)
const ledgerB = new PracticeLedger()
ledgerB.attach(KID)
const seenB = new NewSeen()
seenB.attach(KID)
const syncB = new ProfileDataSync({ ...deps, krea: kreaB, merged: [ledgerB, seenB], reset: pendingReset })

// Both devices sync (the module-level app instance set these to its own, token-less, answer).
for (const book of [practiceSyncBook, newSeenSyncBook, pendingReset]) book.setSyncPolicy(() => true)
kreaSession.setSyncPolicy(() => true)
kreaB.setSyncPolicy(() => true)

test('RESET on A while B is offline: B\'s old pieces, misses and opened games never come back', async () => {
  // Before: both devices hold the same synced child.
  await on('a', () => {
    kreaSession.save('krea.blocks', 'fri', 'the old castle')
    practiceLedger.recordAttempt(POOL, 'B', false)
    newSeen.markOpened('krea.blocks')
  })
  await on('a', () => syncA.cycle('manual'))
  await on('b', () => syncB.cycle('attach'))
  await on('b', () => {
    assert.equal(kreaB.load('krea.blocks', 'fri'), 'the old castle')
    assert.equal(ledgerB.missesFor(POOL, 'B'), 1)
  })

  // B goes offline and keeps playing — all of it BEFORE the reset happens.
  await on('b', () => {
    kreaB.save('krea.draw', 'paper', 'offline drawing')
    ledgerB.recordAttempt(POOL, 'Æ', false)
  })

  // The adult resets the child on A: the real resetAll, then A's next wake-up.
  await on('a', () => progressStore.resetAll('adult-confirmed'))
  await on('a', () => assert.ok(pendingReset.read(KID) > 0, 'resetAll recorded the reset for the side store'))
  await on('a', () => syncA.cycle('commit-debounce'))
  await on('a', () => assert.equal(pendingReset.read(KID), 0, 'confirmed by the server, so not re-sent'))
  assert.deepEqual([...table.keys()], ['meta/reset'], 'the server dropped everything the reset predates')

  // B comes back online and PUSHES FIRST (a push-only wake-up): the stale rows are refused as erased,
  // and the reset is pulled in, which empties B's own pre-reset copies.
  await on('b', () => syncB.cycle('commit-debounce'))
  assert.deepEqual([...table.keys()], ['meta/reset'], 'nothing B held came back to the server')
  await on('b', () => {
    assert.equal(kreaB.load('krea.blocks', 'fri'), null)
    assert.equal(kreaB.load('krea.draw', 'paper'), null)
    assert.equal(ledgerB.missesFor(POOL, 'B'), 0)
    assert.equal(ledgerB.missesFor(POOL, 'Æ'), 0)
    assert.equal(seenB.opened().size, 0)
  })

  // And from then on, play after the reset syncs normally in both directions.
  await on('a', () => kreaSession.save('krea.beads', 'hjerte', 'after the reset'))
  await on('a', () => syncA.cycle('manual'))
  await on('b', () => syncB.cycle('attach'))
  await on('b', () => assert.equal(kreaB.load('krea.beads', 'hjerte'), 'after the reset'))
  await on('a', () => assert.equal(kreaSession.load('krea.blocks', 'fri'), null, 'A never got the castle back either'))
})

test('a device that PULLS first after the reset drops its stale copies without sending them', async () => {
  // B draws after the FIRST reset (so that reset rightly leaves it alone)…
  await on('b', () => kreaB.save('krea.color', 'side', 'stale'))
  const firstReset = table.get('meta/reset')!.savedAt
  await on('b', () => kreaB.applyReset(firstReset))
  await on('b', () => assert.equal(kreaB.load('krea.color', 'side'), 'stale', 'a piece made AFTER a reset survives it'))
  // …and then the adult resets AGAIN on A, later than that piece, while B hasn't pushed it.
  await on('a', async () => {
    progressStore.resetAll('adult-confirmed')
    await syncA.cycle('commit-debounce')
  })
  await on('b', () => syncB.cycle('attach'))
  await on('b', () => assert.equal(kreaB.load('krea.color', 'side'), null))
  assert.equal(table.has('krea/krea.color:side'), false)
})

test('a guest reset leaves no marker (D7)', async () => {
  pendingReset.setSyncPolicy(() => false)
  await on('a', () => {
    pendingReset.mark('local-guest', Date.now())
    assert.equal(pendingReset.read('local-guest'), 0)
  })
  pendingReset.setSyncPolicy(() => true)
})

test('a stale KREA-only push is dropped on the spot (no merged row to trigger a pull), so it is not resent', async () => {
  // B holds only an offline drawing — no ledger or newSeen change — and the adult resets on A.
  await on('b', () => kreaB.save('krea.draw', 'offline', 'pre-reset only'))
  await on('a', async () => {
    progressStore.resetAll('adult-confirmed')
    await syncA.cycle('commit-debounce')
  })
  await on('b', () => syncB.cycle('commit-debounce')) // push only
  await on('b', () => {
    assert.equal(kreaB.load('krea.draw', 'offline'), null, 'the server said erased: dropped without waiting for a pull')
    assert.deepEqual(kreaB.dirtyRows(), [])
  })
  assert.equal(table.has('krea/krea.draw:offline'), false)
})
