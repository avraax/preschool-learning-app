// The live-TTS character budget. Since sign-up opened to everyone (2026-12-12) this — not the
// allowlist — is what bounds Azure spend per account, so pin both the weighting and the wiring.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { rateLimit } from './server-utils.ts'

function fakeRes() {
  const r = { statusCode: 200, headers: {} as Record<string, string>, body: undefined as unknown }
  return Object.assign(r, {
    setHeader: (k: string, v: string) => void (r.headers[k] = v),
    status(code: number) { r.statusCode = code; return this },
    json(b: unknown) { r.body = b; return this },
  })
}
const req = { headers: {}, socket: {} } as never

test('weight counts characters, so a few long texts exhaust the budget', () => {
  const opts = { scope: `chars-${Date.now()}`, limit: 2000, windowMs: 60_000, subject: 'u1' }
  assert.equal(rateLimit(req, fakeRes() as never, { ...opts, weight: 999 }), true)
  assert.equal(rateLimit(req, fakeRes() as never, { ...opts, weight: 999 }), true)
  const res = fakeRes()
  assert.equal(rateLimit(req, res as never, { ...opts, weight: 999 }), false)
  assert.equal(res.statusCode, 429)
  // another account is untouched
  assert.equal(rateLimit(req, fakeRes() as never, { ...opts, subject: 'u2', weight: 999 }), true)
})

test('no weight still counts one per request', () => {
  const opts = { scope: `req-${Date.now()}`, limit: 2, windowMs: 60_000, subject: 'u1' }
  assert.equal(rateLimit(req, fakeRes() as never, opts), true)
  assert.equal(rateLimit(req, fakeRes() as never, opts), true)
  assert.equal(rateLimit(req, fakeRes() as never, opts), false)
})

// Only comments that START a line: a route string like '/api/auth/*splat' must not open a "comment".
const strip = (s: string) => s.replace(/^\s*\/\*[\s\S]*?\*\//gm, '').replace(/^\s*\/\/.*$/gm, '')

test('tts-azure applies a per-account character budget, in prod AND the dev mirror', () => {
  const prod = strip(readFileSync(new URL('../api/tts-azure.ts', import.meta.url), 'utf8'))
  assert.match(prod, /scope: 'tts-chars'[\s\S]{0,200}subject: access\.sub[\s\S]{0,60}weight: text\.length/)
  assert.match(prod, /TTS_MAX_TEXT = 1000\b/)
  const dev = strip(readFileSync(new URL('../dev-server.js', import.meta.url), 'utf8'))
  assert.match(dev, /scope: 'tts-chars'.{0,120}subject: access\.sub, weight: text\.length/)
  assert.match(dev, /text\.length > 1000\b/)
})
