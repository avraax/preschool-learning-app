// A failed title-font fetch must be swallowed, not surface as an unhandled rejection.
// Production crash reports SDAXV/QKDPF/UBZWW: "Unable to preload CSS for /assets/latin-500-*.css"
// auto-uploaded as a crash. The font is cosmetic — Comic Neue is the fallback — so a flaky
// network must not count as a crash. Under node the dynamic `.css` import always rejects,
// which is exactly the failure we need to provoke.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { loadTitleFont } from './titleFonts.ts'

test('a failing title-font load does not leak an unhandled rejection', async () => {
  const leaked: unknown[] = []
  const onRejection = (reason: unknown) => leaked.push(reason)
  process.on('unhandledRejection', onRejection)
  try {
    for (const id of ['dino', 'ocean', 'space']) loadTitleFont(id)
    // Let the imports reject and the unhandled-rejection tracker run.
    await new Promise((r) => setTimeout(r, 50))
  } finally {
    process.off('unhandledRejection', onRejection)
  }
  assert.deepEqual(leaked, [])
})

test('an unknown theme id is a no-op', () => {
  assert.doesNotThrow(() => loadTitleFont('no-such-theme'))
})
