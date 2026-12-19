import { test } from 'node:test'
import assert from 'node:assert/strict'
import { showsNatur } from './naturGate.ts'

// Natur PRD-01 §7 guard 3. The whole truth table: the rule is three ORed booleans, and the ONE row
// that matters is the all-false one — that is the App Store / production web build, which must keep
// showing exactly four doors until the owner triggers the release.
test('Natur is shown on staging, in dev and in the harness — and hidden on a plain production build', () => {
  const rows: Array<[('staging' | 'production'), boolean, boolean, boolean]> = [
    ['production', false, false, false],
    ['staging', false, false, true],
    ['production', true, false, true],
    ['production', false, true, true],
    ['staging', true, false, true],
    ['staging', false, true, true],
    ['production', true, true, true],
    ['staging', true, true, true],
  ]
  for (const [tier, dev, harness, want] of rows) {
    assert.equal(showsNatur(tier, dev, harness), want, `${tier} dev=${dev} harness=${harness}`)
  }
})
