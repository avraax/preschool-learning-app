// accounts PRD-03 W3: the practice ledger and newSeen through the side store — two DEVICES against one
// server (the real `handleProfileData`). These two are JOINS, not LWW: every device holds part of the
// truth, so the tests are about nothing being lost and nothing being summed.
//
// The stores read the global `localStorage`, so each device gets its own backing map and `on(device)`
// swaps it in. Installed BEFORE the imports (the stores' storage access is try/catch-guarded, so without
// a shim every assertion here would run in-memory only and be vacuous).

let disk = new Map<string, string>()
;(globalThis as unknown as { localStorage: Storage }).localStorage = {
  getItem: (k: string) => disk.get(k) ?? null,
  setItem: (k: string, v: string) => void disk.set(k, String(v)),
  removeItem: (k: string) => void disk.delete(k),
  clear: () => disk.clear(),
  key: (i: number) => [...disk.keys()][i] ?? null,
  get length() {
    return disk.size
  },
} as Storage

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { KreaSession, type KeyValueStore } from './kreaSession.ts'
import { ProfileDataSync } from './profileDataSync.ts'
import { PracticeLedger, practiceSyncBook } from './practiceLedger.ts'
import { NewSeen, newSeenSyncBook } from './newSeen.ts'
import { handleProfileData, type ProfileDataStore } from '../../lib/profile-data.ts'
import { itemKey, parseLedger, rowSize, type ProfileItemRow } from '../config/profileItems.ts'
import { practiceKeyFor } from '../config/practiceSchema.ts'

const KID = 'kid'
const POOL = 'alphabet.quiz'

const makeServer = () => {
  const table = new Map<string, ProfileItemRow>()
  const log: string[] = []
  const store: ProfileDataStore = {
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
    const method = init?.method ?? 'GET'
    log.push(`${method} ${url.searchParams.has('keys') ? 'keys' : url.searchParams.has('manifest') ? 'manifest' : 'put'}`)
    const out = await handleProfileData({ method, query: Object.fromEntries(url.searchParams), body: init?.body ? JSON.parse(String(init.body)) : undefined }, 'u1', store, Date.now())
    return new Response(JSON.stringify(out.json), { status: out.status })
  }) as typeof fetch
  return { table, log, fetchImpl }
}

class Mem implements KeyValueStore {
  m = new Map<string, string>()
  getItem(k: string) {
    return this.m.get(k) ?? null
  }
  setItem(k: string, v: string) {
    this.m.set(k, v)
  }
  removeItem(k: string) {
    this.m.delete(k)
  }
  key(i: number) {
    return [...this.m.keys()][i] ?? null
  }
  get length() {
    return this.m.size
  }
}

interface Device {
  storage: Map<string, string>
  ledger: PracticeLedger
  seen: NewSeen
  sync: ProfileDataSync
}

/** Run `fn` with this device's localStorage in place (async-safe: the tests never interleave devices). */
const on = async <T>(d: Device, fn: () => T | Promise<T>): Promise<T> => {
  disk = d.storage
  return await fn()
}

let signedIn = true
const makeDevice = (server: ReturnType<typeof makeServer>): Device => {
  const storage = new Map<string, string>()
  disk = storage
  const krea = new KreaSession()
  krea.useStore(new Mem(), null)
  krea.attach(KID)
  const ledger = new PracticeLedger()
  ledger.attach(KID)
  const seen = new NewSeen()
  seen.attach(KID)
  const sync = new ProfileDataSync({
    krea,
    merged: [ledger, seen],
    token: () => (signedIn ? 'tok' : null),
    profileId: () => (signedIn ? KID : null),
    fetch: server.fetchImpl,
    now: () => Date.now(),
    setTimeout: () => 0,
    clearTimeout: () => {},
  })
  practiceSyncBook.setSyncPolicy(() => signedIn)
  newSeenSyncBook.setSyncPolicy(() => signedIn)
  return { storage, ledger, seen, sync }
}

test('ledger: misses on two iPads MERGE per entry — max, never a sum — and reach both', async () => {
  signedIn = true
  const server = makeServer()
  const a = makeDevice(server)
  const b = makeDevice(server)
  await on(a, () => {
    a.ledger.recordAttempt(POOL, 'B', false)
    a.ledger.recordAttempt(POOL, 'D', false)
  })
  await on(b, () => {
    b.ledger.recordAttempt(POOL, 'B', false) // the SAME miss, on the other iPad
    b.ledger.recordAttempt(POOL, 'P', false)
    b.ledger.recordAttempt(POOL, 'P', false)
  })
  await on(a, () => a.sync.cycle('commit-debounce'))
  await on(b, () => b.sync.cycle('commit-debounce')) // server merges; B's ack carries the join
  await on(a, () => a.sync.cycle('attach'))
  for (const d of [a, b]) {
    await on(d, () => {
      assert.equal(d.ledger.missesFor(POOL, 'B'), 1, 'one miss each side is still one miss')
      assert.equal(d.ledger.missesFor(POOL, 'D'), 1)
      assert.equal(d.ledger.missesFor(POOL, 'P'), 2)
    })
  }
  const stored = parseLedger(server.table.get('practice/ledger')!.value!)!
  assert.equal(stored[`${POOL}:B`].misses, 1)
})

test('ledger: the ack of a push carries the server\'s join, so no extra GET is needed', async () => {
  signedIn = true
  const server = makeServer()
  const a = makeDevice(server)
  const b = makeDevice(server)
  await on(a, () => a.ledger.recordAttempt(POOL, 'Q', false))
  await on(a, () => a.sync.cycle('commit-debounce'))
  await on(b, () => b.ledger.recordAttempt(POOL, 'W', false))
  const gets = server.log.filter((l) => l === 'GET keys').length
  await on(b, () => b.sync.cycle('commit-debounce')) // push only
  await on(b, () => assert.equal(b.ledger.missesFor(POOL, 'Q'), 1))
  assert.equal(server.log.filter((l) => l === 'GET keys').length, gets)
})

test('newSeen: games opened on either iPad lose their stars on both (set union)', async () => {
  signedIn = true
  const server = makeServer()
  const a = makeDevice(server)
  const b = makeDevice(server)
  await on(a, () => a.seen.markOpened('krea.blocks'))
  await on(b, () => b.seen.markOpened('math.boat'))
  await on(a, () => a.sync.cycle('manual'))
  await on(b, () => b.sync.cycle('manual'))
  await on(a, () => a.sync.cycle('attach'))
  for (const d of [a, b]) await on(d, () => assert.deepEqual([...d.seen.opened()].sort(), ['krea.blocks', 'math.boat']))
})

test('data recorded BEFORE the child ever synced is carried by the first push', async () => {
  const server = makeServer()
  signedIn = false // e.g. played before this release: no changedAt was ever recorded
  const a = makeDevice(server)
  await on(a, () => {
    a.ledger.recordAttempt(POOL, 'X', false)
    a.seen.markOpened('krea.draw')
  })
  signedIn = true
  await on(a, () => a.sync.cycle('attach'))
  assert.ok(parseLedger(server.table.get('practice/ledger')!.value!)![`${POOL}:X`])
  assert.equal(server.table.get('newSeen/seen')?.value, '["krea.draw"]')
})

test('GUEST: the merged stores write no sync bookkeeping and send nothing', async () => {
  const server = makeServer()
  signedIn = false
  const g = makeDevice(server)
  await on(g, async () => {
    g.ledger.recordAttempt(POOL, 'Y', false)
    g.ledger.flush()
    g.seen.markOpened('krea.beads')
    await g.sync.cycle('attach')
  })
  assert.deepEqual(server.log, [])
  assert.deepEqual([...g.storage.keys()].sort(), [practiceKeyFor(KID), `bornelaering-new-seen:${KID}`].sort())
  signedIn = true
})

test('a merged row is not re-sent once acked (no request without a change)', async () => {
  signedIn = true
  const server = makeServer()
  const a = makeDevice(server)
  await on(a, () => a.ledger.recordAttempt(POOL, 'Z', false))
  await on(a, () => a.sync.cycle('commit-debounce'))
  const n = server.log.length
  await on(a, () => a.sync.cycle('commit-debounce'))
  assert.equal(server.log.length, n)
})

test('20 minutes of quizzes: one ledger PUT per round on the existing debounce, nothing else', async () => {
  signedIn = true
  const server = makeServer()
  const a = makeDevice(server)
  await on(a, () => a.sync.cycle('attach'))
  for (let round = 1; round <= 10; round++) {
    await on(a, () => {
      for (let q = 0; q < 6; q++) a.ledger.recordAttempt(POOL, `L${round}-${q}`, q % 3 !== 0)
    })
    await on(a, () => a.sync.cycle('commit-debounce')) // the 8 s debounce after the round's last commit
    if (round % 2 === 0) await on(a, () => a.sync.cycle('poll')) // ~every 4-5 minutes
  }
  const h = server.log.reduce<Record<string, number>>((m, l) => ((m[l] = (m[l] ?? 0) + 1), m), {})
  console.log('[profileDataSync] 20 min quizzes with the ledger:', server.log.length, 'requests', JSON.stringify(h))
  assert.equal(h['PUT put'], 10)
  assert.ok(server.log.length <= 16, JSON.stringify(h))
})

test('a pulled copy never drops LOCAL entries the server has not seen yet (offline play survives a pull)', async () => {
  signedIn = true
  const server = makeServer()
  const a = makeDevice(server)
  await on(a, () => {
    a.ledger.recordAttempt(POOL, 'OFFLINE', false)
    a.seen.markOpened('krea.color')
    a.ledger.applyRemote({ value: JSON.stringify({ [`${POOL}:REMOTE`]: { misses: 3, seen: 0, lastSeenAt: 5 } }), savedAt: 10 })
    a.seen.applyRemote({ value: '["math.boat"]', savedAt: 10 })
    assert.equal(a.ledger.missesFor(POOL, 'OFFLINE'), 1)
    assert.equal(a.ledger.missesFor(POOL, 'REMOTE'), 3)
    assert.deepEqual([...a.seen.opened()].sort(), ['krea.color', 'math.boat'])
  })
})
