// accounts PRD-03 W1: `/api/profile-data`'s request logic against an in-memory store — the ownership,
// `deletedAt`, cap and missing-table guards from §7, without a database.

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { deleteProfileData, handleProfileData, type ProfileDataStore, type ProfileOwner } from './profile-data.ts'
import { CHILD_MAX_CHARS, MAX_ROWS_PER_PUT, itemKey, rowSize, type ProfileItemRow, type StoredRow } from '../src/config/profileItems.ts'

const NOW = 1_800_000_000_000

const memStore = (owners: Record<string, ProfileOwner>) => {
  const rows = new Map<string, Map<string, ProfileItemRow>>()
  const of = (p: string) => rows.get(p) ?? rows.set(p, new Map()).get(p)!
  const store: ProfileDataStore & { rows: typeof rows } = {
    rows,
    async ownerOf(id) {
      return owners[id] ?? null
    },
    async manifest(p) {
      return [...of(p).values()].map(
        (r): StoredRow => ({ kind: r.kind, key: r.key, savedAt: r.savedAt, size: rowSize(r), tombstone: r.value === null, ...(r.kind !== 'krea' ? { value: r.value } : {}) }),
      )
    },
    async bodies(p, keys) {
      return keys.map((k) => of(p).get(k)).filter((r): r is ProfileItemRow => !!r)
    },
    async apply(p, upserts, deletes) {
      for (const k of deletes) of(p).delete(k)
      for (const u of upserts) of(p).set(itemKey(u.kind, u.key), u)
    },
    async deleteAll(p) {
      rows.delete(p)
    },
  }
  return store
}

const owners = (): Record<string, ProfileOwner> => ({
  mine: { userId: 'u1', deletedAt: null },
  theirs: { userId: 'u2', deletedAt: null },
  gone: { userId: 'u1', deletedAt: new Date(NOW - 1000) },
})

const put = (profileId: string, rows: unknown[]) => ({ method: 'PUT', query: {}, body: { profileId, rows } })
const get = (query: Record<string, string>) => ({ method: 'GET', query, body: undefined })
const piece = (key: string, value: string | null, savedAt: number): ProfileItemRow => ({ kind: 'krea', key, value, savedAt })

test('OWNERSHIP: another account\'s profileId is a 404 on every method, and nothing is written', async () => {
  const s = memStore(owners())
  for (const req of [get({ profileId: 'theirs' }), get({ profileId: 'theirs', keys: 'krea/krea.draw:paper' }), put('theirs', [piece('krea.draw:paper', 'x', 1)])]) {
    const out = await handleProfileData(req, 'u1', s, NOW)
    assert.equal(out.status, 404, req.method)
  }
  assert.equal(s.rows.get('theirs')?.size ?? 0, 0)
  assert.equal((await handleProfileData(get({ profileId: 'nobody' }), 'u1', s, NOW)).status, 404)
})

test('DELETED: a soft-deleted child is gone — 404 for reads and writes', async () => {
  const s = memStore(owners())
  assert.equal((await handleProfileData(get({ profileId: 'gone' }), 'u1', s, NOW)).status, 404)
  assert.equal((await handleProfileData(put('gone', [piece('krea.draw:paper', 'x', 1)]), 'u1', s, NOW)).status, 404)
  assert.equal(s.rows.get('gone')?.size ?? 0, 0)
})

test('round trip: PUT a piece, the manifest lists it WITHOUT its body, keys= returns the body', async () => {
  const s = memStore(owners())
  const out = await handleProfileData(put('mine', [piece('krea.draw:paper', 'strokes', NOW - 10)]), 'u1', s, NOW)
  assert.equal(out.status, 200)
  const m = (await handleProfileData(get({ profileId: 'mine' }), 'u1', s, NOW)).json as { rows: Record<string, unknown>[]; resetAt: number; usage: number }
  assert.deepEqual(m.rows, [{ kind: 'krea', key: 'krea.draw:paper', savedAt: NOW - 10, size: 'krea.draw:paper'.length + 7, tombstone: false }])
  assert.equal(m.resetAt, 0)
  // The small merged kinds come back from the store WITH their value (planPut needs it); the manifest
  // the CLIENT sees must still carry no bodies at all.
  await handleProfileData(put('mine', [{ kind: 'newSeen', key: 'seen', value: '["krea.blocks"]', savedAt: NOW - 5 }]), 'u1', s, NOW)
  const m2 = (await handleProfileData(get({ profileId: 'mine' }), 'u1', s, NOW)).json as { rows: Record<string, unknown>[] }
  assert.equal(m2.rows.length, 2)
  for (const r of m2.rows) assert.equal('value' in r, false, `manifest leaked a body for ${String(r.key)}`)
  const b = (await handleProfileData(get({ profileId: 'mine', keys: 'krea/krea.draw:paper' }), 'u1', s, NOW)).json as { rows: ProfileItemRow[] }
  assert.equal(b.rows[0].value, 'strokes')
})

test('a bad key in keys= is a 400, not a query', async () => {
  const s = memStore(owners())
  assert.equal((await handleProfileData(get({ profileId: 'mine', keys: "krea/x'; drop" }), 'u1', s, NOW)).status, 400)
})

test('CAPS: too many rows is 413 before any read; an over-cap child gets 413 with the rest applied', async () => {
  const s = memStore(owners())
  const many = Array.from({ length: MAX_ROWS_PER_PUT + 1 }, (_, i) => piece(`krea.draw:p${i}`, 'x', 1))
  assert.equal((await handleProfileData(put('mine', many), 'u1', s, NOW)).status, 413)
  const fill = Array.from({ length: 9 }, (_, i) => piece(`krea.color:p${i}`, 'x'.repeat(100_000), NOW - 100))
  assert.equal((await handleProfileData(put('mine', fill), 'u1', s, NOW)).status, 200)
  const out = await handleProfileData(put('mine', [piece('krea.blocks:fri', 'x'.repeat(200_000), NOW - 5), piece('krea.draw:paper', 'small', NOW - 5)]), 'u1', s, NOW)
  assert.equal(out.status, 413)
  const j = out.json as { usage: number; refused: { key: string; reason: string }[] }
  assert.deepEqual(j.refused, [{ kind: 'krea', key: 'krea.blocks:fri', reason: 'over_cap' }])
  assert.ok(j.usage <= CHILD_MAX_CHARS)
  assert.ok(s.rows.get('mine')!.has('krea/krea.draw:paper'), 'the small piece still landed')
})

const missingTable = () => Object.assign(new Error('relation "profileItem" does not exist'), { code: '42P01' })

test('NOT MIGRATED: a missing table answers 503 not_migrated, never a 500', async () => {
  const s = memStore(owners())
  s.manifest = async () => {
    throw missingTable()
  }
  for (const req of [get({ profileId: 'mine' }), put('mine', [piece('krea.draw:paper', 'x', 1)])]) {
    const out = await handleProfileData(req, 'u1', s, NOW)
    assert.deepEqual([out.status, (out.json as { code?: string }).code], [503, 'not_migrated'])
  }
  // …but any OTHER fault is not disguised as "not migrated".
  s.manifest = async () => {
    throw new Error('boom')
  }
  await assert.rejects(handleProfileData(get({ profileId: 'mine' }), 'u1', s, NOW), /boom/)
})

test('child-delete cleanup never throws: rows gone, missing table tolerated, other faults returned to log', async () => {
  const s = memStore(owners())
  await handleProfileData(put('mine', [piece('krea.draw:paper', 'x', 1)]), 'u1', s, NOW)
  assert.equal(await deleteProfileData(s, 'mine'), 'deleted')
  assert.equal(s.rows.has('mine'), false)
  s.deleteAll = async () => {
    throw missingTable()
  }
  assert.equal(await deleteProfileData(s, 'mine'), 'not_migrated')
  s.deleteAll = async () => {
    throw new Error('connection reset')
  }
  const r = await deleteProfileData(s, 'mine')
  assert.ok(r instanceof Error && /connection reset/.test(r.message))
})

// ----- wiring that the handler tests can't see ------------------------------------------------------


/** Source with comments stripped — a "why" comment naming the call must not satisfy the guard. */
const code = (f: string): string =>
  readFileSync(f, 'utf8')
    .replace(/\r\n/g, '\n')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/(^|[^:'"`])\/\/.*$/gm, '$1')

test('both child-delete paths clean up side data AFTER the soft delete, never before', () => {
  for (const f of ['api/profiles.ts', 'dev-server.js']) {
    const src = code(f)
    const soft = src.indexOf('update: { deletedAt: new Date() }')
    const clean = src.indexOf('await deleteProfileData(')
    assert.ok(soft > 0, `${f}: soft delete not found — re-point this guard`)
    assert.ok(clean > soft, `${f}: deleteProfileData must run after the soft delete`)
  }
})

test('the endpoint and its dev mirror run the edge triple in order and share handleProfileData', () => {
  for (const [f, route] of [['api/profile-data.ts', 'export default async function handler'], ['dev-server.js', "app.all('/api/profile-data'"]] as const) {
    const src = code(f)
    const start = src.indexOf(route)
    assert.ok(start >= 0, `${f}: route not found`)
    const body = src.slice(start, start + 1500)
    const order = ['isAllowedOrigin(req)', 'Session(req, res)', "scope: 'profile-data'", 'subject: session.userId', 'handleProfileData(']
    let at = -1
    for (const tok of order) {
      const i = body.indexOf(tok, at + 1)
      assert.ok(i > at, `${f}: ${tok} missing or out of order`)
      at = i
    }
  }
})
