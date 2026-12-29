// The privacy policy is a REVIEW REQUIREMENT, not prose (App Store PRD §3.5 / A2), and a requirement
// that lives only in prose cannot be guarded — an edit that tidies away the word "Neon" is invisible.
//
// So each test below pins one thing Apple's guidelines actually demand. Guideline 5.1.4(b): a Kids
// Category app "must include a privacy policy". 5.1.1(i): the policy must identify what is collected,
// confirm that every third party "will provide the same or equal protection of user data", and "Explain
// its data retention/deletion policies and describe how a user can revoke consent". 5.1.2(i): "You must
// clearly disclose where personal data will be shared with third parties, including with third-party
// AI, and obtain explicit permission before doing so."

import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import {
  AI_VOICE_DISCLOSURE_DA,
  CONTROLLER,
  EQUAL_PROTECTION_DA,
  EQUAL_PROTECTION_EN,
  PRIVACY_DA,
  PRIVACY_EN,
  PROCESSORS,
  SUPPORT_DA,
} from './legalContent.ts'
import { FEEDBACK_ENTRY_LABEL } from './feedbackForm.ts'
import { adultGroupLabel } from './adultSettingsIa.ts'

const SRC = path.join(import.meta.dirname, '..')

/**
 * Section HEADINGS only.
 *
 * Needed because `textOf` below flattens everything, and a heading check against the flattened text is
 * satisfied by ordinary prose: `/Retsgrundlag/` matched the word "Retsgrundlag**et**" inside a bullet,
 * so renaming the section heading kept the guard green. Found by `/re-break`.
 */
const headingsOf = (doc: { sections: { heading: string }[] }): string[] =>
  doc.sections.map((s) => s.heading)

/** Every word of a document, flattened — headings, paragraphs and bullets alike. */
const textOf = (doc: { title: string; intro: string[]; sections: { heading: string; body?: string[]; bullets?: string[] }[] }): string =>
  [
    doc.title,
    ...doc.intro,
    ...doc.sections.flatMap((s) => [s.heading, ...(s.body ?? []), ...(s.bullets ?? [])]),
  ].join('\n')

test('the policy names all three processors, in BOTH languages', () => {
  // PRD §3.5 lists exactly these. Apple never sees the Danish page's contents in review notes, so the
  // English one has to carry the same disclosure — a reviewer reads English.
  const da = textOf(PRIVACY_DA)
  const en = textOf(PRIVACY_EN)
  for (const needle of ['Azure AI Speech', 'Neon', 'Vercel']) {
    assert.ok(da.includes(needle), `the Danish policy never names ${needle}`)
    assert.ok(en.includes(needle), `the English policy never names ${needle}`)
  }
  // Guard the guard: the loop above passes vacuously if PROCESSORS is emptied and the names happen to
  // survive in some other paragraph.
  assert.equal(PROCESSORS.length, 3)
})

test('every processor says what it actually receives', () => {
  for (const p of PROCESSORS) {
    assert.ok(p.da.trim().length > 40, `${p.id} has no real Danish description`)
    assert.ok(p.en.trim().length > 40, `${p.id} has no real English description`)
  }
})

test('the equal-protection confirmation 5.1.1(i) requires is present in both languages', () => {
  assert.ok(textOf(PRIVACY_DA).includes(EQUAL_PROTECTION_DA))
  assert.ok(textOf(PRIVACY_EN).includes(EQUAL_PROTECTION_EN))
  // And it says the thing, not merely that processors exist.
  assert.match(EQUAL_PROTECTION_DA, /samme eller tilsvarende beskyttelse/)
  assert.match(EQUAL_PROTECTION_EN, /same or equal protection/)
})

test('the policy explains retention, deletion AND how to withdraw consent', () => {
  const da = textOf(PRIVACY_DA).toLowerCase()
  assert.ok(da.includes('slet'), 'no deletion path described')
  assert.ok(da.includes('nulstil fremgang'), 'the in-app per-child reset is not named')
  assert.ok(da.includes('slet kontoen helt'), 'the in-app account deletion is not named')
  // 5.1.1(i) asks specifically for revoking consent.
  assert.ok(
    /trække et samtykke tilbage|trække det tilbage/.test(da),
    'the policy never says how to withdraw consent',
  )
})

test('the weekly reminders are disclosed in both languages, with the opt-out row the app renders', () => {
  // Re-engagement PRD-01 W4. Guideline 4.5.4 wants the opt-in and the opt-out stated, and the policy is
  // where a reviewer reads both. Headings checked as headings (see `headingsOf`) and the opt-out row by
  // the IA's own label, so renaming the rail group cannot leave the published page pointing at nothing.
  assert.ok(headingsOf(PRIVACY_DA).includes('Påmindelser i iPad-appen'), 'Danish: no reminders section')
  assert.ok(headingsOf(PRIVACY_EN).includes('Reminders in the iPad app'), 'English: no reminders section')
  for (const [lang, doc] of [['Danish', PRIVACY_DA], ['English', PRIVACY_EN]] as const) {
    const t = textOf(doc)
    assert.ok(t.includes(`"Indstillinger" → "${adultGroupLabel('paamindelser')}"`), `${lang}: the opt-out row is not named`)
    assert.match(t, /højst én påmindelse om ugen|at most one reminder a week/, `${lang}: the frequency cap is not stated`)
    assert.match(t, /ingen data|No data is sent/, `${lang}: the policy does not say no data leaves the device for a reminder`)
  }
})

test('the policy says what the camera is for, that its picture stays on the device, and that no microphone is used', () => {
  // Professorterning (cube PRD §4.4) reads a cube's colours through the camera. A Kids Category reviewer
  // looks for exactly these claims, and `capacitorConfig.test.ts` pins the code to them.
  for (const [lang, doc] of [['Danish', PRIVACY_DA], ['English', PRIVACY_EN]] as const) {
    const t = textOf(doc)
    assert.match(t, /mikrofon|microphone/, `${lang}: the policy never addresses the microphone`)
    assert.match(t, /bruger ikke mikrofon|uses no microphone/, `${lang}: the policy does not state the app uses no microphone`)
    assert.ok(headingsOf(doc).some((h) => /Kameraet bruges kun i Professorterning|camera is used only in Professorterning/.test(h)), `${lang}: no camera section`)
    assert.match(t, /aldrig optaget, aldrig gemt og aldrig sendt|never recorded, never saved and never sent/, `${lang}: it does not say the picture is never kept or sent`)
    assert.match(t, /en voksen sige ja|an adult has to say yes/, `${lang}: the adult gate is not stated`)
    assert.match(t, /aldrig med på skærmbilledet|never part of the screenshot/, `${lang}: the feedback screenshot is not addressed`)
    // The game IS the camera since PRD 02 (2026-12-29): no part of it works without one, and there are no lessons.
    assert.doesNotMatch(t, /Professorterning[^.]*(virker|kan (spilles|bruges)) uden kamera|rest of Professorterning|Professorterning works without|hvilke lektioner|which lessons/, `${lang}: it promises a part of the game that is gone`)
    assert.match(t, /spillet kan ikke spilles uden kamera|this game cannot be played without the camera/, `${lang}: it does not say the game needs the camera`)
    assert.doesNotMatch(t, /hverken mikrofon, kamera|mikrofon eller kamera|neither microphone, camera|neither microphone nor camera/, `${lang}: an old "no camera" sentence is still there`)
  }
  // …and no surface may claim the app RECEIVES audio from the child.
  assert.ok(!/Speech-to-Text/.test(textOf(PRIVACY_DA) + textOf(PRIVACY_EN)), 'a speech-recognition processor is back in the policy')
})

test('the policy promises no ads, no tracking and no THIRD-PARTY analytics', () => {
  // These are Guideline 1.3 claims about a Kids Category app. Guideline 1.3 restricts THIRD-PARTY
  // analytics; the app now runs a first-party anonymous counter (`docs/usage-analytics.md`), so the
  // old absolute "no analytics" wording became false the day it shipped and had to change here, in
  // the store listing, and in the 1.3 reply. Keep all three in step.
  const da = textOf(PRIVACY_DA).toLowerCase()
  for (const claim of ['reklame', 'sporing', 'analyse']) {
    assert.ok(da.includes(claim), `the policy does not address "${claim}"`)
  }
  const en = textOf(PRIVACY_EN).toLowerCase()

  // The claim must be qualified. An unqualified "no analytics" is the sentence that went stale.
  assert.ok(
    da.includes('ingen tredjeparts-analyseværktøjer'),
    'the Danish policy must say no THIRD-PARTY analytics, not "no analytics"',
  )
  assert.ok(
    en.includes('no third-party analytics'),
    'the English policy must say no THIRD-PARTY analytics, not "no analytics"',
  )
  assert.ok(!/no analytics and no third-party/.test(en), 'the stale absolute analytics claim is back')

  // …and the counter itself must be disclosed, or the qualification above is hiding it rather than
  // explaining it. Art. 13 wants the purpose stated, not just the negative.
  assert.ok(da.includes('anonym'), 'the Danish policy does not disclose the anonymous counter')
  assert.ok(en.includes('anonymous'), 'the English policy does not disclose the anonymous counter')
  assert.ok(
    da.includes('betragtning 26') && en.includes('recital 26'),
    'the policy states no basis for treating the counts as non-personal data',
  )
})

// ---- GDPR Article 13, item by item ---------------------------------------------------------------
//
// Verified against the article text (gdpr-info.eu/art-13-gdpr, read 2026-08-06). These are the items
// that were MISSING from the first draft and are easy to lose again in an edit.

test('the policy states a LEGAL BASIS for each kind of processing — Art 13(1)(c)', () => {
  const da = textOf(PRIVACY_DA)
  // Against the HEADINGS, not the flattened text — see `headingsOf`.
  assert.ok(
    headingsOf(PRIVACY_DA).some((h) => h === 'Retsgrundlag'),
    `no legal-basis section — headings are: ${headingsOf(PRIVACY_DA).join(' | ')}`,
  )
  // Named articles, not a vague "vi har lov til det".
  for (const basis of ['litra b', 'litra a', 'litra f']) {
    assert.ok(da.includes(basis), `no processing is attributed to Article 6(1)(${basis.slice(-1)})`)
  }
})

test('the policy addresses THIRD-COUNTRY TRANSFERS — Art 13(1)(f)', () => {
  // Google, Microsoft and Vercel are US companies. EU regions are configured, but that is not the same
  // as "no transfer", and the safeguard has to be named.
  const da = textOf(PRIVACY_DA)
  assert.match(da, /uden for EU|USA/)
  assert.match(da, /standardkontraktbestemmelser/, 'no transfer safeguard named')
  assert.match(da, /Data Privacy Framework/)
})

test('the policy lists the full set of data-subject rights — Art 13(2)(b)-(d)', () => {
  const da = textOf(PRIVACY_DA).toLowerCase()
  for (const [right, needle] of [
    ['access', 'indsigt'],
    ['rectification', 'rettet'],
    ['erasure', 'slettet'],
    ['restriction/objection', 'begrænses'],
    ['portability', 'maskinlæsbart'],
    ['withdraw consent', 'trække et samtykke tilbage'],
    ['complain to the DPA', 'datatilsynet'],
  ] as const) {
    assert.ok(da.includes(needle), `the ${right} right is not stated`)
  }
})

test('the policy states there is no automated decision-making — Art 13(2)(f)', () => {
  assert.match(textOf(PRIVACY_DA), /ingen automatiske afgørelser|ingen profilering/)
})

// ---- Disclosures the CODE forces, found by auditing claims against the repo -----------------------

test('the automatic failed-sign-in upload is disclosed, screenshot and all', () => {
  // `src/services/authDiagnostics.ts` uploads a report WITH a screenshot on a failed sign-in, with no
  // user action. The first draft disclosed the manual report and the crash report and missed this one
  // entirely — an undisclosed automatic transmission that includes an image.
  for (const [lang, doc] of [['Danish', PRIVACY_DA], ['English', PRIVACY_EN]] as const) {
    const t = textOf(doc)
    assert.match(t, /login mislykkes|sign-in fails/, `${lang}: the failed-sign-in upload is undisclosed`)
    assert.match(t, /automatisk|automatically/, `${lang}: it does not say the upload is automatic`)
  }
})

test('the synthetic nature of the voice is disclosed', () => {
  // Microsoft's Code of Conduct for AI Services (v4.0, 2026-05-01), Responsible AI requirement 3:
  // customers must "Disclose when the output … is generated by AI, including the synthetic nature of
  // generated voices". Every line the app speaks is Azure TTS output.
  assert.match(textOf(PRIVACY_DA), /syntetisk/)
  assert.match(textOf(PRIVACY_EN), /synthetic/)
})

test('the AI-voice disclosure reaches the ADULT SURFACE, not just the policy page', () => {
  // App Store PRD §3.11 / B9. The policy page already says the voice is synthetic, but a privacy policy
  // is not where a parent looks — the obligation Microsoft's Code of Conduct writes is that parents can
  // "understand the role of synthetic media and make an informed decision", which means the sentence has
  // to sit where the parent already is: the Privatliv group in "Indstillinger", beside the two
  // documents. So this pins the CONTENT and the RENDER SITE, because either one alone passes vacuously.
  assert.match(AI_VOICE_DISCLOSURE_DA.body, /kunstigt fremstillet|AI-genereret/)
  assert.ok(
    AI_VOICE_DISCLOSURE_DA.body.length > 40,
    'the disclosure is too short to disclose anything',
  )

  const pane = readFileSync(
    path.join(SRC, 'components/adult/panes/PrivatlivPane.tsx'),
    'utf8',
    // Comments first — a prose mention of the constant in the "why" comment above the fix otherwise
    // keeps this green after the render itself has been deleted (the `authOverlayZ` failure mode).
  )
    .replace(/\/\*[\s\S]*?\*\//g, ' ')
    .replace(/\{\/\*[\s\S]*?\*\/\}/g, ' ')
    .replace(/(^|[^:])\/\/.*$/gm, '$1')
  assert.match(pane, /AI_VOICE_DISCLOSURE_DA/, 'the Privatliv pane does not render the disclosure')
  assert.match(pane, /AI_VOICE_DISCLOSURE_DA\.body/, 'the pane imports the disclosure but never shows the sentence')

  // And it must NOT be on a child-facing surface. The child is not the audience, and no game screen
  // should carry adult legal copy.
  const games = readFileSync(path.join(SRC, 'App.tsx'), 'utf8')
  assert.ok(!/AI_VOICE_DISCLOSURE/.test(games), 'the disclosure leaked onto a child-facing route')
})

test('the guest claim does not overstate silence', () => {
  // The app still fetches itself from Vercel and polls /api/version, so "nothing is sent anywhere" was
  // false as written. An IP address is personal data; the honest claim is about the CHILD's data.
  const da = textOf(PRIVACY_DA)
  assert.ok(!da.includes('Der sendes ingen personoplysninger nogen steder'), 'the absolute claim is back')
  assert.match(da, /IP-adresse/, 'the policy does not admit the server sees an IP')
})

test('the support page is not an empty website', () => {
  // Guideline 2.1(a) explicitly scrubs "empty websites… and other temporary content", so a placeholder
  // support page is a rejection. Require real answers, not just a mail address.
  const text = textOf(SUPPORT_DA)
  assert.ok(text.includes(CONTROLLER.email), 'no way to reach a human')
  const answers = SUPPORT_DA.sections.flatMap((s) => s.bullets ?? [])
  assert.ok(answers.length >= 5, `only ${answers.length} support answers — that reads as a placeholder`)
  assert.ok(text.length > 900, 'the support page is too thin to be a real support page')
})

test('both published pages name the feedback row by the label the app actually renders', () => {
  // The support page and the policy both send a parent to go and find a row inside "Indstillinger".
  // If that row is renamed and these strings are not, the instruction is a dead end and NOTHING fails —
  // the copy is prose, the label is JSX, and neither knows about the other. So both read the constant,
  // and this asserts the constant is what the two components render.
  const da = textOf(SUPPORT_DA)
  assert.ok(
    da.includes(FEEDBACK_ENTRY_LABEL),
    `the support page never names the feedback row ("${FEEDBACK_ENTRY_LABEL}")`,
  )
  assert.ok(
    textOf(PRIVACY_DA).includes(FEEDBACK_ENTRY_LABEL),
    'the policy describes what a self-sent message contains but never names the row that sends it',
  )
  // The IMPORT LINE IS STRIPPED FIRST, and that is the whole point of this assertion.
  // `/re-break` pasted the old literal back into the row and this stayed green **twice**: a bare
  // /FEEDBACK_ENTRY_LABEL/ matched the now-unused import, and so did `{ FEEDBACK_ENTRY_LABEL }` —
  // an import's own braces look exactly like a JSX expression. A guard that greps source must strip
  // what it is not asking about.
  const rel = 'components/adult/AdultSettings.tsx'
  const body = readFileSync(path.join(SRC, rel), 'utf8').replace(/^import\s[\s\S]*?$/gm, '')
  assert.match(
    body,
    /FEEDBACK_ENTRY_LABEL/,
    `${rel} hardcodes the row label instead of reading the one the legal pages quote`,
  )
})

test('neither page uses the work email or the work domain', () => {
  // Standing owner instruction: this project never uses abv@cyberpilot.io or cyberpilot.io. A privacy
  // policy is the single worst place to leak an employer's domain, since it is published on the store
  // page as the controller's contact.
  const all = [textOf(PRIVACY_DA), textOf(PRIVACY_EN), textOf(SUPPORT_DA), CONTROLLER.email].join('\n')
  assert.ok(!/cyberpilot/i.test(all), 'the work domain appears in a published document')
  assert.equal(CONTROLLER.email, 'allanvraa@gmail.com')
})

test('both public pages are actually routed, at the paths App Store Connect will be given', () => {
  // The content existing is not the same as the URL resolving, and the URL is what Apple fetches. Two
  // mount points have to agree: App.tsx (signed in) and PublicPages.tsx (no account at all).
  const app = readFileSync(path.join(SRC, 'App.tsx'), 'utf8')
  assert.match(app, /path="\/privatliv"/)
  assert.match(app, /path="\/support"/)
  const publicPages = readFileSync(path.join(SRC, 'components/legal/PublicPages.tsx'), 'utf8')
  assert.match(publicPages, /'\/support'/)
})
