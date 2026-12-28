import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { tapDetail } from './diagnosticsBuffer.ts'

/** An element as far as `tapDetail` looks at one. */
const el = (label: string, inKeypad: boolean) =>
  ({ tagName: 'BUTTON', textContent: label, getAttribute: () => label, closest: (s: string) => (inKeypad && s === '[data-keypad]' ? {} : null) }) as unknown as Element

test('the PIN never gets into a report: a key of the keypad leaves no trace of which one it was (2026-12-28: the digits were in every report)', () => {
  for (const key of ['Ciffer 1', 'Ciffer 7', 'Slet sidste ciffer']) assert.equal(tapDetail(el(key, true)), 'Talpanel')
  assert.equal(tapDetail(el('Hør igen', false)), 'button Hør igen')
})

test('the keypad is marked, and it is the only place a digit is pressed for a PIN', () => {
  const keypad = readFileSync('src/components/auth/Keypad.tsx', 'utf8')
  assert.match(keypad, /^\s+data-keypad\r?$/m)
  assert.ok(keypad.indexOf('data-keypad') < keypad.indexOf('Ciffer ${key}'), 'the keys lie inside it')
  assert.match(readFileSync('src/services/diagnosticsBuffer.ts', 'utf8'), /detail: tapDetail\(interactive\)/)
})
