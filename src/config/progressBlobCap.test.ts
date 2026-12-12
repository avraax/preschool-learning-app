// The sync size cap. Since sign-up opened to everyone (2026-12-12) it is what stops one account
// storing Vercel's whole 4.5 MB body limit per child in Neon — and it must never refuse a real child.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import {
  PROGRESS_MAX_BLOB_CHARS,
  SECTION_IDS,
  defaultPersisted,
  progressBlobTooLarge,
} from './progressSchema.ts'
import { REWARD_SLOTS } from './stickers.ts'

test('a heavy REAL document is far under the cap (no real child is ever refused)', () => {
  const p = defaultPersisted('profile-0123456789abcdef0123456789', 'device-0123456789abcdef', Date.now())
  // Far past any real household: 50 devices, a full book plus spare, 40 games per section.
  for (let d = 0; d < 50; d++) {
    p.ledger[`device-${d}-0123456789abcdef0123456789`] = {
      xp: 999_999, slots: REWARD_SLOTS,
      bloom: Object.fromEntries(SECTION_IDS.map((s) => [s, 99_999])),
    }
  }
  for (let i = 0; i < REWARD_SLOTS + 50; i++) p.stickers.firstAt[`reward-id-number-${i}-padding`] = 1_797_097_997_175
  for (const s of SECTION_IDS) p.progression.explored[s] = Array.from({ length: 40 }, (_, i) => `${s}.game-${i}`)
  const size = JSON.stringify(p).length
  assert.ok(!progressBlobTooLarge(p), `a heavy real document (${size} chars) must pass`)
  assert.ok(size * 3 < PROGRESS_MAX_BLOB_CHARS, `headroom shrank: ${size} vs cap ${PROGRESS_MAX_BLOB_CHARS}`)
})

test('a padded document over the cap is refused, and so is an unserialisable one', () => {
  const p = defaultPersisted('p', 'd', 0)
  for (let i = 0; i < 20_000; i++) p.stickers.firstAt[`k${i}`] = 1_797_097_997_175
  assert.equal(progressBlobTooLarge(p), true)
  const cyclic: Record<string, unknown> = {}
  cyclic.self = cyclic
  assert.equal(progressBlobTooLarge(cyclic), true)
  assert.equal(progressBlobTooLarge(undefined), false) // left to normalizePersisted's own 400
})

// Only comments that START a line: a route string like '/api/auth/*splat' must not open a "comment".
const strip = (s: string) => s.replace(/^\s*\/\*[\s\S]*?\*\//gm, '').replace(/^\s*\/\/.*$/gm, '')

test('BOTH the function and its dev mirror check the size BEFORE normalising the PUT body', () => {
  for (const [file, body] of [['../../api/progress.ts', 'body.blob'], ['../../dev-server.js', 'req.body?.blob']]) {
    const src = strip(readFileSync(new URL(file, import.meta.url), 'utf8'))
    const cap = src.indexOf(`progressBlobTooLarge(${body})`)
    const norm = src.indexOf(`normalizePersisted(${body})`)
    assert.ok(cap > 0, `${file}: no size cap on the PUT body`)
    assert.ok(cap < norm, `${file}: the size cap must run before normalizePersisted`)
  }
})
