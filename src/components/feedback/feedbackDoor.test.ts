// Feedback Door PRD-01 — "Send feedback" from every screen, gated at Send.
//
// The repo has no jsdom, so the guards read the components as SOURCE (comments stripped first: a rule
// satisfied only by a comment ABOUT it is not satisfied) and run the pure modules directly.

import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import path from 'node:path'
import { PIN_REASONS, pinVerifierFor } from '../../config/pinReasons.ts'
import { guestGateTitle } from '../../config/guestAdultGate.ts'
import { FEEDBACK_ENTRY_LABEL } from '../../config/feedbackForm.ts'
import { FEEDBACK_EVENTS, USAGE_EVENTS } from '../../config/usageEvents.ts'

const SRC = path.join(import.meta.dirname, '..', '..')
const read = (rel: string) => readFileSync(path.join(SRC, rel), 'utf8')
const codeOf = (rel: string) =>
  read(rel)
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\{\s*\}/g, '{}')
    .replace(/(^|[^:])\/\/.*$/gm, '$1')

const BUTTON = 'components/common/FeedbackButton.tsx'
const SHEET = 'components/feedback/FeedbackSheet.tsx'
const FORM = 'components/feedback/FeedbackForm.tsx'
const SURFACE = 'components/feedback/FeedbackSurface.tsx'
const PANE = 'components/adult/panes/FeedbackPane.tsx'

function allTsx(dir = SRC): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = path.join(dir, name)
    if (statSync(full).isDirectory()) return allTsx(full)
    return name.endsWith('.tsx') ? [path.relative(SRC, full).split(path.sep).join('/')] : []
  })
}

test('Send is gated on EVERY open, never inside the 5-minute unlock window (§2.1, §4.8)', () => {
  // Dropping `force` is the realistic regression: a parent fresh out of Indstillinger would leave five
  // minutes in which a child's typing uploads with no challenge at all.
  assert.match(
    codeOf(SHEET),
    /requirePin\('sendFeedback', \{ force: true \}\)/,
    'the sheet no longer asks for the gate on Send with force: true',
  )
  assert.match(codeOf(SHEET), /beforeSend=\{beforeSend\}/, 'the sheet no longer hands its gate to the form')
})

test('the form runs the gate BEFORE anything is built or uploaded, and a refusal stays in compose', () => {
  const form = codeOf(FORM)
  const send = form.slice(form.indexOf('const send = async'))
  const gateAt = send.indexOf('await beforeSend()')
  const refuseAt = send.indexOf('if (!ok) return')
  const uploadAt = send.indexOf('await upload(false)')
  assert.ok(gateAt > 0, 'Send no longer awaits beforeSend')
  assert.ok(refuseAt > gateAt, 'a refused gate no longer returns early')
  assert.ok(uploadAt > refuseAt, 'the upload can run before the gate has said yes')
  // …and a refusal must not touch the draft.
  assert.ok(!/onNoteChange\(''\)|setNote\(''\)/.test(send.slice(0, uploadAt)), 'a refused gate clears the text')
})

test('Indstillinger adds NO second gate — the adult already passed one to get there', () => {
  assert.ok(!/beforeSend/.test(codeOf(PANE)), 'the settings pane now gates Send a second time')
})

test('the draft lives in memory only, and is cleared on a successful send', () => {
  const surface = codeOf(SURFACE)
  for (const store of ['localStorage', 'sessionStorage', 'indexedDB']) {
    assert.ok(!surface.includes(store), `the unsent message is persisted (${store}) — a shared iPad keeps it`)
  }
  assert.match(surface, /const sent = \(\) => \{\s*draft = ''/, 'a successful send no longer clears the draft')
})

test('the open is inert while an auth surface is up, and the sheet is excluded from the capture', () => {
  assert.match(codeOf(SURFACE), /if \(auth\?\.authUiOpen\) return/, 'the sheet can open over a PIN pad')
  assert.match(codeOf(SHEET), /\{\.\.\.captureExcludeProps\}/, 'the sheet paints itself into the screenshot')
  // On the Dialog ROOT, not the paper — the paper's backdrop sibling would grey the whole shot.
  const sheet = codeOf(SHEET)
  assert.ok(
    sheet.indexOf('{...captureExcludeProps}') < sheet.indexOf('slotProps'),
    'the capture marker moved off the Dialog root',
  )
  assert.match(codeOf(SURFACE), /cancelCurrentAudio\(\)/, 'narration keeps talking under the sheet')
})

test('the header icon is never a circle and never an IconButton (§4.1)', () => {
  // The reward ring is the ONLY circle in the chrome; MUI IconButton's ripple is a disc.
  const code = codeOf(BUTTON)
  assert.ok(!/borderRadius:\s*'50%'/.test(code), 'the feedback icon became a disc')
  assert.ok(!/IconButton/.test(code), 'the feedback icon is an IconButton (circular ripple)')
  assert.match(code, /aria-label=\{FEEDBACK_ENTRY_LABEL\}/, 'the icon lost its accessible name')
  assert.match(code, /data-feedback-door="header"/, 'the probe handle is gone')
  // It opens on CLICK only; a pointer-down may only warm (the tap-through rule).
  assert.match(code, /onClick=\{open\}/)
  assert.match(code, /onPointerDown=\{warmScreenshot\}/)
})

test('every header that carries the name pill also carries the feedback icon (§2.2)', () => {
  const hosts = allTsx().filter((rel) => rel !== 'components/common/ProfileChip.tsx' && /<ProfileChip\b/.test(codeOf(rel)))
  assert.ok(hosts.length >= 4, `expected the four header hosts, found ${hosts.join(', ')}`)
  for (const rel of hosts) {
    const code = codeOf(rel)
    const chip = code.indexOf('<ProfileChip')
    const icon = code.indexOf('<FeedbackButton', chip)
    assert.ok(icon > chip, `${rel} has the name pill but no feedback icon after it`)
  }
})

test('the "Hvem spiller?" sheet offers the form with no gate of its own', () => {
  const code = codeOf('components/auth/WhoIsPlayingSheet.tsx')
  assert.match(code, /feedbackSurfaceBus\.open\('sheet'\)/, 'the sheet row no longer opens the feedback form')
  assert.ok(!/requirePin\('sendFeedback'/.test(code), 'the sheet row gates the OPEN — the gate belongs on Send')
})

test('no "Bedøm appen" in the feedback form or its sheet (§2.8)', () => {
  for (const rel of [FORM, SHEET, SURFACE]) {
    const code = codeOf(rel)
    assert.ok(!/RATE_ENTRY_LABEL|WRITE_REVIEW_URL|Bedøm appen/.test(code), `${rel} points at a review`)
  }
})

test('sendFeedback is a LOCAL reason, in the exhaustive list', () => {
  assert.ok(PIN_REASONS.includes('sendFeedback'))
  assert.equal(pinVerifierFor('sendFeedback', true), 'local')
  assert.equal(pinVerifierFor('sendFeedback', false), 'local')
})

test('the guest gate names Send, and keeps "Indstillinger" for everything else (§4.3)', () => {
  assert.equal(guestGateTitle('sendFeedback'), FEEDBACK_ENTRY_LABEL)
  // The harness recognises the gate in front of the settings area by this exact name.
  assert.equal(guestGateTitle('adultMenu'), 'Indstillinger')
  assert.equal(guestGateTitle('switchProfile'), 'Indstillinger')
  assert.equal(guestGateTitle(undefined), 'Indstillinger')
})

test('the feedback funnel is in the closed usage set', () => {
  for (const event of Object.values(FEEDBACK_EVENTS)) {
    assert.ok(USAGE_EVENTS.includes(event), `${event} would be dropped by /api/usage`)
  }
})
