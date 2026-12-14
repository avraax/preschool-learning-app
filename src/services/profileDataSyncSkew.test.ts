// accounts PRD-03 hardening: a device whose CLOCK RUNS AHEAD. The server clamps `savedAt` to its now
// + 60 s (D3), so the copy it stores carries a different savedAt than the one the device sent. The
// device must still treat it as confirmed — otherwise it re-pushes its old copy on every wake-up, each
// time with a fresh (clamped) savedAt that beats a genuinely newer edit from another iPad.

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { KreaSession, type KeyValueStore } from './kreaSession.ts'
import { ProfileDataSync } from './profileDataSync.ts'
import { handleProfileData, type ProfileDataStore } from '../../lib/profile-data.ts'
import { itemKey, rowSize, type ProfileItemRow } from '../config/profileItems.ts'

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

test('CLOCK SKEW: a device an hour ahead neither loops on re-pushes nor overwrites a newer edit', async () => {
  const real = { t: 1_800_000_000_000 } // the server's (true) clock
  const table = new Map<string, ProfileItemRow>()
  const log: string[] = []
  const store: ProfileDataStore = {
    async ownerOf() {
      return { userId: 'u1', deletedAt: null }
    },
    async manifest() {
      return [...table.values()].map((r) => ({ kind: r.kind, key: r.key, savedAt: r.savedAt, size: rowSize(r), tombstone: r.value === null }))
    },
    async bodies(_p, keys) {
      return keys.map((k) => table.get(k)).filter((r): r is ProfileItemRow => !!r)
    },
    async apply(_p, ups, dels) {
      for (const k of dels) table.delete(k)
      for (const u of ups) table.set(itemKey(u.kind, u.key), u)
    },
    async deleteAll() {},
  }
  const fetchImpl = (async (input: string | URL | Request, init?: RequestInit) => {
    const url = new URL(String(input), 'http://x')
    log.push(init?.method ?? 'GET')
    const out = await handleProfileData({ method: init?.method ?? 'GET', query: Object.fromEntries(url.searchParams), body: init?.body ? JSON.parse(String(init.body)) : undefined }, 'u1', store, real.t)
    return new Response(JSON.stringify(out.json), { status: out.status })
  }) as typeof fetch
  const device = (skewMs: number) => {
    const krea = new KreaSession()
    krea.useStore(new Mem(), null, () => real.t + skewMs)
    krea.attach('kid')
    const sync = new ProfileDataSync({ krea, token: () => 'tok', profileId: () => 'kid', fetch: fetchImpl, now: () => real.t + skewMs, setTimeout: () => 0, clearTimeout: () => {} })
    return { krea, sync }
  }
  const fast = device(60 * 60 * 1000) // an hour ahead
  const good = device(0)

  fast.krea.save('krea.blocks', 'fri', 'fast-device castle')
  await fast.sync.cycle('commit-debounce')
  assert.deepEqual(fast.krea.dirtyRows(), [], 'the clamped store counts as confirmed')

  real.t += 120_000 // two real minutes later, the correct iPad edits the same build
  await good.sync.cycle('attach')
  good.krea.save('krea.blocks', 'fri', 'newer edit on the correct iPad')
  await good.sync.cycle('commit-debounce')
  assert.equal(table.get('krea/krea.blocks:fri')?.value, 'newer edit on the correct iPad')

  // The fast device wakes up a few times. It must not push its old castle back over the newer edit.
  const puts = log.filter((m) => m === 'PUT').length
  for (let i = 0; i < 3; i++) {
    real.t += 30_000
    await fast.sync.cycle('commit-debounce')
  }
  assert.equal(log.filter((m) => m === 'PUT').length, puts, 'no re-push loop')
  assert.equal(table.get('krea/krea.blocks:fri')?.value, 'newer edit on the correct iPad')
  // …and once it pulls, it takes the newer edit.
  await fast.sync.cycle('attach')
  assert.equal(fast.krea.load('krea.blocks', 'fri'), 'newer edit on the correct iPad')
})
