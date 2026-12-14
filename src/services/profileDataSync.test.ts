// accounts PRD-03 W2: two DEVICES (two KreaSession instances, two storages, two ProfileDataSync clients)
// against ONE server — the real `handleProfileData` over an in-memory table. This is §7's rung-1 list
// (draw → other device gets it, newer wins, Nyt papir, pending-beats-remote, eviction never tombstones,
// guest silence, over-cap quiet, not-migrated quiet) without a browser or a database.

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { KreaSession, KREA_BUDGET_CHARS, type KeyValueStore } from './kreaSession.ts'
import { ProfileDataSync, KREA_PUSH_THROTTLE_MS, batches } from './profileDataSync.ts'
import { handleProfileData, type ProfileDataStore } from '../../lib/profile-data.ts'
import { MAX_ROWS_PER_PUT, itemKey, rowSize, type ProfileItemRow } from '../config/profileItems.ts'

class MemStore implements KeyValueStore {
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

/** One server: a table, a clock, a request log, and a switch for "not migrated yet". */
const makeServer = () => {
  const table = new Map<string, ProfileItemRow>()
  const log: string[] = []
  let migrated = true
  const store: ProfileDataStore = {
    async ownerOf(id) {
      return id === 'kid' ? { userId: 'u1', deletedAt: null } : null
    },
    async manifest() {
      if (!migrated) throw Object.assign(new Error('no table'), { code: '42P01' })
      return [...table.values()].map((r) => ({
        kind: r.kind,
        key: r.key,
        savedAt: r.savedAt,
        size: rowSize(r),
        tombstone: r.value === null,
        ...(r.kind !== 'krea' ? { value: r.value } : {}),
      }))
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
  const fetchFor = (now: () => number): typeof fetch =>
    (async (input: string | URL | Request, init?: RequestInit) => {
      const url = new URL(String(input), 'http://x')
      const method = init?.method ?? 'GET'
      log.push(`${method} ${url.searchParams.has('keys') ? 'keys' : url.searchParams.has('manifest') ? 'manifest' : 'put'}`)
      const out = await handleProfileData(
        { method, query: Object.fromEntries(url.searchParams), body: init?.body ? JSON.parse(String(init.body)) : undefined },
        'u1',
        store,
        now(),
      )
      return new Response(JSON.stringify(out.json), { status: out.status })
    }) as typeof fetch
  return {
    table,
    log,
    fetchFor,
    setMigrated(v: boolean) {
      migrated = v
    },
  }
}

/** One iPad: its own storage, its own Krea store, its own sync client, a manual timer queue. */
const makeDevice = (server: ReturnType<typeof makeServer>, clock: { t: number }, opts: { signedIn?: boolean } = {}) => {
  const storage = new MemStore()
  const krea = new KreaSession()
  krea.useStore(storage, null, () => ++clock.t)
  const timers: (() => void)[] = []
  let signedIn = opts.signedIn ?? true
  const sync = new ProfileDataSync({
    krea,
    token: () => (signedIn ? 'tok' : null),
    profileId: () => (signedIn ? krea.owner() : null),
    fetch: server.fetchFor(() => clock.t),
    now: () => clock.t,
    setTimeout: (cb) => {
      timers.push(cb)
      return timers.length
    },
    clearTimeout: () => {},
  })
  krea.attach('kid')
  return {
    krea,
    sync,
    storage,
    timers,
    fireTimers() {
      const all = timers.splice(0)
      all.forEach((cb) => cb())
    },
    signOut() {
      signedIn = false
    },
  }
}

/** Wait for whatever the fired timers started — adds no request of its own. */
const settle = async (d: { sync: ProfileDataSync }) => {
  await new Promise((r) => setTimeout(r, 0))
  await d.sync.whenIdle()
}

test('draw on A → B gets it on attach', async () => {
  const server = makeServer()
  const clock = { t: 1_000 }
  const a = makeDevice(server, clock)
  a.krea.save('krea.draw', 'paper', 'strokes-A')
  await a.sync.cycle('commit-debounce')
  assert.equal(server.table.get('krea/krea.draw:paper')?.value, 'strokes-A')
  const b = makeDevice(server, clock)
  assert.equal(b.krea.load('krea.draw', 'paper'), null)
  await b.sync.cycle('attach')
  assert.equal(b.krea.load('krea.draw', 'paper'), 'strokes-A')
  assert.deepEqual(b.krea.dirtyRows(), [], 'a pulled piece is not pushed straight back')
})

test('the same piece edited on both → the newer one wins everywhere', async () => {
  const server = makeServer()
  const clock = { t: 1_000 }
  const a = makeDevice(server, clock)
  const b = makeDevice(server, clock)
  a.krea.save('krea.beads', 'hjerte', 'A-old')
  b.krea.save('krea.beads', 'hjerte', 'B-new') // later clock tick
  await a.sync.cycle('manual')
  await b.sync.cycle('manual')
  await a.sync.cycle('attach')
  assert.equal(server.table.get('krea/krea.beads:hjerte')?.value, 'B-new')
  assert.equal(a.krea.load('krea.beads', 'hjerte'), 'B-new')
  // …and B pushing its newer copy AFTER A's older one never lets the older one back.
  await b.sync.cycle('attach')
  assert.equal(b.krea.load('krea.beads', 'hjerte'), 'B-new')
})

test('Nyt papir on A → the piece is gone on B', async () => {
  const server = makeServer()
  const clock = { t: 1_000 }
  const a = makeDevice(server, clock)
  const b = makeDevice(server, clock)
  a.krea.save('krea.draw', 'paper', 'drawing')
  await a.sync.cycle('manual')
  await b.sync.cycle('attach')
  assert.equal(b.krea.load('krea.draw', 'paper'), 'drawing')
  a.krea.clearItem('krea.draw', 'paper')
  await a.sync.cycle('manual')
  assert.equal(server.table.get('krea/krea.draw:paper')?.value, null, 'a tombstone, not a missing row')
  clock.t += 60_000 // past the manifest gap
  await b.sync.cycle('attach')
  assert.equal(b.krea.load('krea.draw', 'paper'), null)
  assert.deepEqual(b.krea.dirtyRows(), [])
})

test('a piece undone to nothing is a deletion too (saveSoon → null)', async () => {
  const server = makeServer()
  const clock = { t: 1_000 }
  const a = makeDevice(server, clock)
  a.krea.save('krea.draw', 'paper', 'x')
  await a.sync.cycle('manual')
  a.krea.saveSoon('krea.draw', 'paper', () => null)
  a.krea.flush()
  await a.sync.cycle('manual')
  assert.equal(server.table.get('krea/krea.draw:paper')?.value, null)
})

test('PENDING local write beats remote: open game, remote lands, a bead is placed → the bead wins', async () => {
  const server = makeServer()
  const clock = { t: 1_000 }
  const a = makeDevice(server, clock)
  const b = makeDevice(server, clock)
  b.krea.save('krea.beads', 'hjerte', 'B-base')
  await b.sync.cycle('manual')
  // B is mid-debounce on a new bead…
  b.krea.saveSoon('krea.beads', 'hjerte', () => 'B-with-bead')
  // …while A pushes a NEWER copy of the same plate.
  clock.t += 10
  a.krea.save('krea.beads', 'hjerte', 'A-newer')
  await a.sync.cycle('manual')
  clock.t += 60_000
  await b.sync.cycle('attach') // dirtyRows() flushes the pending bead first, so it is the newest
  assert.equal(b.krea.load('krea.beads', 'hjerte'), 'B-with-bead')
  assert.equal(server.table.get('krea/krea.beads:hjerte')?.value, 'B-with-bead')
  // And the store itself never lets applyRemote overwrite a still-pending key.
  b.krea.saveSoon('krea.beads', 'hjerte', () => 'pending-again')
  const applied = b.krea.applyRemote([{ kind: 'krea', key: 'krea.beads:hjerte', value: 'remote', savedAt: clock.t + 999_999 }])
  assert.deepEqual(applied, [])
  b.krea.flush()
  assert.equal(b.krea.load('krea.beads', 'hjerte'), 'pending-again')
})

test('EVICTION never tombstones: a piece pushed out by the budget stays on the server', async () => {
  const server = makeServer()
  const clock = { t: 1_000 }
  const a = makeDevice(server, clock)
  a.krea.save('krea.color', 'old', 'x'.repeat(290_000))
  await a.sync.cycle('manual')
  assert.equal(server.table.get('krea/krea.color:old')?.value?.length, 290_000)
  a.krea.save('krea.color', 'mid', 'x'.repeat(290_000))
  a.krea.save('krea.color', 'new', 'x'.repeat(290_000))
  a.krea.save('krea.color', 'newer', 'x'.repeat(290_000)) // 4 × 290K > 1M: evicts 'old' locally
  assert.equal(a.krea.load('krea.color', 'old'), null)
  assert.ok(a.krea.dirtyRows().every((r) => r.value !== null), 'no tombstone for an evicted piece')
  await a.sync.cycle('manual')
  assert.equal(server.table.get('krea/krea.color:old')?.value?.length, 290_000)
  // …and the next pull does not drag it back in a loop (its confirmed savedAt is still known).
  const before = server.log.filter((l) => l === 'GET keys').length
  await a.sync.cycle('attach')
  assert.equal(server.log.filter((l) => l === 'GET keys').length, before)
})

test('a REMOTE piece never evicts a local piece with unpushed changes', () => {
  const clock = { t: 1_000 }
  const krea = new KreaSession()
  krea.useStore(new MemStore(), null, () => ++clock.t)
  krea.attach('kid')
  krea.save('krea.blocks', 'fri', 'x'.repeat(600_000)) // unpushed
  const big: ProfileItemRow = { kind: 'krea', key: 'krea.color:far', value: 'y'.repeat(500_000), savedAt: clock.t + 100 }
  assert.deepEqual(krea.applyRemote([big]), [], 'skipped: it would have cost the unpushed build')
  assert.equal(krea.load('krea.blocks', 'fri')?.length, 600_000)
  // Once the build is confirmed by the server, it MAY make room (it is safe on the server).
  krea.markAcked(krea.dirtyRows().map((r) => ({ key: r.key, savedAt: r.savedAt })))
  assert.deepEqual(krea.applyRemote([big]), ['krea.color:far'])
  assert.ok(KREA_BUDGET_CHARS < 1_200_000)
})

test('GUEST: no requests at all, and clearing leaves no sync bookkeeping', async () => {
  const server = makeServer()
  const clock = { t: 1_000 }
  const g = makeDevice(server, clock, { signedIn: false })
  g.krea.save('krea.draw', 'paper', 'x')
  g.krea.clearItem('krea.draw', 'paper')
  await g.sync.cycle('attach')
  g.sync.cycle('pagehide')
  g.fireTimers()
  assert.deepEqual(server.log, [])
  assert.equal(g.storage.length, 0)
})

test('Krea saves schedule ONE throttled push; no timer for an idle app', async () => {
  const server = makeServer()
  const clock = { t: 1_000 }
  const a = makeDevice(server, clock)
  assert.equal(a.timers.length, 0)
  for (let i = 0; i < 20; i++) a.krea.save('krea.draw', 'paper', `s${i}`)
  assert.equal(a.timers.length, 1, 'twenty saves, one scheduled push')
  a.fireTimers()
  await settle(a)
  assert.equal(server.table.get('krea/krea.draw:paper')?.value, 's19')
  assert.ok(KREA_PUSH_THROTTLE_MS >= 60_000)
})

test('OVER CAP: the server refuses quietly, local play is untouched, the refused piece is not re-sent', async () => {
  const server = makeServer()
  const clock = { t: 1_000 }
  const a = makeDevice(server, clock)
  for (let i = 0; i < 3; i++) server.table.set(`krea/krea.color:s${i}`, { kind: 'krea', key: `krea.color:s${i}`, value: 'z'.repeat(299_000), savedAt: 1 })
  a.krea.save('krea.blocks', 'fri', 'x'.repeat(200_000))
  await a.sync.cycle('manual')
  assert.equal(a.sync.getStatus().phase, 'idle')
  assert.equal(server.table.has('krea/krea.blocks:fri'), false)
  assert.equal(a.krea.load('krea.blocks', 'fri')?.length, 200_000)
  const before = server.log.length
  await a.sync.cycle('commit-debounce')
  assert.equal(server.log.length, before, 'nothing pushable → no request')
})

test('NOT MIGRATED: 503 is a quiet state, never a throw, and local pieces stay', async () => {
  const server = makeServer()
  server.setMigrated(false)
  const clock = { t: 1_000 }
  const a = makeDevice(server, clock)
  a.krea.save('krea.draw', 'paper', 'x')
  await a.sync.cycle('attach')
  assert.equal(a.sync.getStatus().phase, 'not_migrated')
  assert.equal(a.krea.load('krea.draw', 'paper'), 'x')
  server.setMigrated(true)
  clock.t += 60_000
  await a.sync.cycle('attach')
  assert.equal(server.table.get('krea/krea.draw:paper')?.value, 'x')
})

test('pagehide sends only SMALL rows by keepalive and acks nothing', async () => {
  const server = makeServer()
  const clock = { t: 1_000 }
  const a = makeDevice(server, clock)
  a.krea.save('krea.draw', 'paper', 'small')
  a.krea.save('krea.blocks', 'fri', 'x'.repeat(50_000))
  a.sync.cycle('pagehide')
  await new Promise((r) => setTimeout(r, 10))
  assert.equal(server.table.get('krea/krea.draw:paper')?.value, 'small')
  assert.equal(server.table.has('krea/krea.blocks:fri'), false)
  assert.equal(a.krea.dirtyRows().length, 2, 'unacked: the next cycle re-sends')
})

test('a 20-minute session costs a bounded number of requests', async () => {
  // Counted, not guessed (PRD-03 §7). Two shapes of play, each 20 minutes with the app in front.
  const histogram = (log: string[]) => log.reduce<Record<string, number>>((h, l) => ((h[l] = (h[l] ?? 0) + 1), h), {})

  // (1) Byggeklodser: a save every 5 s, a return-to-app pull every 5 min. Earns no XP, so progressSync's
  // commit debounce never fires — the Krea throttle is the only push trigger.
  {
    const server = makeServer()
    const clock = { t: 1_000 }
    const a = makeDevice(server, clock)
    await a.sync.cycle('attach')
    for (let s = 5; s <= 20 * 60; s += 5) {
      clock.t += 5_000
      a.krea.save('krea.blocks', 'fri', `build-${s}`)
      if (s % 60 === 0) {
        a.fireTimers()
        await settle(a)
      }
      if (s % 300 === 0) await a.sync.cycle('poll')
    }
    const h = histogram(server.log)
    console.log('[profileDataSync] 20 min Byggeklodser:', server.log.length, 'requests', JSON.stringify(h))
    // 1 attach manifest + 20 throttled pushes + 4 poll manifests.
    assert.ok(server.log.length <= 25, JSON.stringify(h))
    assert.ok((h['PUT put'] ?? 0) <= 20)
  }

  // (2) Quizzes only, Krea-wise: no Krea rows → nothing but manifests. (The practice ledger's PUT per
  // round rides the SAME commit debounce — counted in profileDataSyncMerged.test.ts.)
  {
    const server = makeServer()
    const clock = { t: 1_000 }
    const a = makeDevice(server, clock)
    await a.sync.cycle('attach')
    for (let m = 1; m <= 20; m++) {
      clock.t += 60_000
      if (m % 2 === 0) await a.sync.cycle('commit-debounce')
      if (m % 5 === 0) await a.sync.cycle('poll')
    }
    console.log('[profileDataSync] 20 min quizzes (no ledger):', server.log.length, 'requests', JSON.stringify(histogram(server.log)))
    assert.equal(server.log.length, 5, 'attach + four polls, and no PUT with nothing dirty')
  }
})

test('an ack only confirms the copy that was SENT: an edit during the request stays dirty', () => {
  const clock = { t: 1_000 }
  const krea = new KreaSession()
  krea.useStore(new MemStore(), null, () => ++clock.t)
  krea.attach('kid')
  krea.save('krea.draw', 'paper', 'v1')
  const sent = krea.dirtyRows()
  krea.save('krea.draw', 'paper', 'v2') // lands while the PUT is in flight
  krea.markAcked(sent.map((r) => ({ key: r.key, savedAt: r.savedAt })))
  assert.deepEqual(krea.dirtyRows().map((r) => r.value), ['v2'])
})

test('applyRemote never replaces a NEWER local copy with an older remote one', () => {
  const clock = { t: 5_000 }
  const krea = new KreaSession()
  krea.useStore(new MemStore(), null, () => ++clock.t)
  krea.attach('kid')
  krea.save('krea.draw', 'paper', 'local-new')
  assert.deepEqual(krea.applyRemote([{ kind: 'krea', key: 'krea.draw:paper', value: 'remote-old', savedAt: 10 }]), [])
  assert.deepEqual(krea.applyRemote([{ kind: 'krea', key: 'krea.draw:paper', value: null, savedAt: 10 }]), [])
  assert.equal(krea.load('krea.draw', 'paper'), 'local-new')
})

test('a push the server answers "kept" fetches the server\'s newer copy, even on a push-only wake-up', async () => {
  const server = makeServer()
  const clock = { t: 1_000 }
  const a = makeDevice(server, clock)
  const b = makeDevice(server, clock)
  a.krea.save('krea.beads', 'hjerte', 'A-older') // unpushed
  b.krea.save('krea.beads', 'hjerte', 'B-newer')
  await b.sync.cycle('manual')
  await a.sync.cycle('commit-debounce') // no pull: only the "kept" answer can tell A
  assert.equal(a.krea.load('krea.beads', 'hjerte'), 'B-newer')
  assert.deepEqual(a.krea.dirtyRows(), [])
})

test('batches respect the row and char limits', () => {
  const rows = Array.from({ length: MAX_ROWS_PER_PUT + 5 }, (_, i): ProfileItemRow => ({ kind: 'krea', key: `krea.draw:p${i}`, value: 'x', savedAt: i + 1 }))
  assert.deepEqual(batches(rows).map((b) => b.length), [MAX_ROWS_PER_PUT, 5])
  const fat = Array.from({ length: 4 }, (_, i): ProfileItemRow => ({ kind: 'krea', key: `krea.draw:f${i}`, value: 'x'.repeat(299_000), savedAt: i + 1 }))
  assert.deepEqual(batches(fat).map((b) => b.length), [3, 1])
})

test('a push whose RESPONSE was lost (keepalive, app killed) settles on the next wake-up — no request loop', async () => {
  const server = makeServer()
  const clock = { t: 1_000 }
  const a = makeDevice(server, clock)
  a.krea.save('krea.draw', 'paper', 'small drawing')
  a.krea.clearItem('krea.beads', 'never-made') // no tombstone: nothing existed
  a.krea.save('krea.beads', 'hjerte', 'plate')
  await a.sync.cycle('manual')
  a.krea.clearItem('krea.beads', 'hjerte') // a real deletion
  a.sync.cycle('pagehide') // the server stores it; the device never reads the answer
  await new Promise((r) => setTimeout(r, 10))
  assert.equal(server.table.get('krea/krea.draw:paper')?.value, 'small drawing')
  assert.equal(server.table.get('krea/krea.beads:hjerte')?.value, null)
  await a.sync.cycle('commit-debounce')
  assert.deepEqual(a.krea.dirtyRows(), [], 'the same write answered "kept" is a confirmation')
  const n = server.log.length
  for (let i = 0; i < 3; i++) await a.sync.cycle('commit-debounce')
  assert.equal(server.log.length, n, 'no PUT/GET loop')
})

test('SECOND CHILD: switching child while a pull is in flight never writes one child\'s rows into the other', async () => {
  const server = makeServer()
  const clock = { t: 1_000 }
  const a = makeDevice(server, clock)
  a.krea.save('krea.draw', 'paper', "kid's drawing")
  await a.sync.cycle('manual')
  // Device B starts as "kid", and the adult switches to a sibling the moment the manifest request leaves.
  const storage = new MemStore()
  const krea = new KreaSession()
  krea.useStore(storage, null, () => ++clock.t)
  krea.attach('kid')
  let active = 'kid'
  const base = server.fetchFor(() => clock.t)
  const sync = new ProfileDataSync({
    krea,
    token: () => 'tok',
    profileId: () => active,
    fetch: (async (input: string | URL | Request, init?: RequestInit) => {
      const res = await base(input, init)
      if (active === 'kid') {
        active = 'sibling'
        krea.attach('sibling')
      }
      return res
    }) as typeof fetch,
    now: () => clock.t,
    setTimeout: () => 0,
    clearTimeout: () => {},
  })
  await sync.cycle('attach')
  assert.equal(krea.load('krea.draw', 'paper'), null, "the sibling must not receive kid's drawing")
  assert.ok(![...storage.m.keys()].some((k) => k.startsWith('bl-krea:sibling:')), 'nothing written under the sibling')
})

test('GUEST → first child: adopted pieces become the child\'s and are pushed on the first sync', async () => {
  const server = makeServer()
  const clock = { t: 1_000 }
  const storage = new MemStore()
  const krea = new KreaSession()
  krea.useStore(storage, null, () => ++clock.t)
  krea.attach('local-guest')
  krea.save('krea.blocks', 'fri', 'built as a guest')
  krea.detach()
  krea.adopt('local-guest', 'kid') // ProfileGate does this BEFORE selectProfile
  krea.attach('kid')
  const sync = new ProfileDataSync({ krea, token: () => 'tok', profileId: () => 'kid', fetch: server.fetchFor(() => clock.t), now: () => clock.t, setTimeout: () => 0, clearTimeout: () => {} })
  await sync.cycle('attach')
  assert.equal(server.table.get('krea/krea.blocks:fri')?.value, 'built as a guest')
})

test('FAILURES: a network throw or a 500 leaves everything dirty and quiet; the next wake-up delivers', async () => {
  const server = makeServer()
  const clock = { t: 1_000 }
  const storage = new MemStore()
  const krea = new KreaSession()
  krea.useStore(storage, null, () => ++clock.t)
  krea.attach('kid')
  let mode: 'throw' | '500' | 'ok' = 'throw'
  const base = server.fetchFor(() => clock.t)
  const sync = new ProfileDataSync({
    krea,
    token: () => 'tok',
    profileId: () => 'kid',
    fetch: (async (input: string | URL | Request, init?: RequestInit) => {
      if (mode === 'throw') throw new TypeError('Load failed') // what WebKit says offline
      if (mode === '500') return new Response('{"error":"x"}', { status: 500 })
      return base(input, init)
    }) as typeof fetch,
    now: () => clock.t,
    setTimeout: () => 0,
    clearTimeout: () => {},
  })
  krea.save('krea.draw', 'paper', 'drawn offline')
  await sync.cycle('attach')
  assert.equal(sync.getStatus().phase, 'offline')
  mode = '500'
  await sync.cycle('attach')
  assert.equal(sync.getStatus().phase, 'error')
  assert.equal(krea.dirtyRows().length, 1)
  mode = 'ok'
  await sync.cycle('attach')
  assert.equal(server.table.get('krea/krea.draw:paper')?.value, 'drawn offline')
  assert.deepEqual(krea.dirtyRows(), [])
})
