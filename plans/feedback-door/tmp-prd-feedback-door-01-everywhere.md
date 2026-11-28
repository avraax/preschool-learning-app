# Feedback Door PRD-01 — "Send feedback" from every screen, gated at Send

**Authored 2026-11-28 · IMPLEMENTED 2026-11-28 (W0–W5, same session).** Deviations: the guest-gate title
helper lives in `config/guestAdultGate.ts` (pure, testable); the form drops to 2 rows + a 56px thumbnail at
`PHONE_LANDSCAPE` so Send fits at 844×390/667×375; `docs/ui-reference/` re-shots NOT done. Rung 3 owed:
the iPad keyboard over the sheet, and whether the child leaves the bubble alone.

**Supersedes, by name:**
- `.claude/rules/adult-surface.md` § *"The door is 'Send feedback', and it is ONE door"*: the form is
  still the only feedback channel, but it now has **three entrances**: a header icon, a row in "Hvem
  spiller?", and the existing Indstillinger rail-footer row. "ONE door" now means one form and one code
  path, not one entrance.
- The same file's *"Signing in is offered only here, behind the parental gate — nothing adult-directed
  goes in front of it"*, **for this form only**. The form opens UNGATED. What stays gated is the only
  thing that leaves the device, the Send. That is a deliberate, owner-made loosening (§2.1), not drift.
- `FeedbackPane.tsx`'s *"rendered in the DETAIL COLUMN"*: that is still true inside Indstillinger. The
  form body moves into a shared component that renders in BOTH places.

**Survives unchanged:** no kind picker, one-way channel (no e-mail field), the screenshot as a
ticked checkbox, `canSubmitFeedback`, the technical payload, `type: 'manual'`, the `feedback-<ID>`
bucket, the short code + `CONTROLLER.email` on success, "Gem som fil" on failure, the `/feedback`
reader. The Indstillinger door's `force: true` gate is untouched.

## §1 Why

Today a parent who wants to say something must: tap the name pill → "Indstillinger" → pass the PIN
or the sum → find "Send feedback" in the rail footer. That is four steps, and the door is invisible
unless you already know it exists. `settings:feedback` counts single digits. **No prompt ever nudges
a parent** (adult-surface.md) and that stays true, so the only lever left is **visibility**: a quiet,
always-present entrance.

**What comparable apps do (researched 2026-11-28):** Khan Academy Kids, Lingokids, Duolingo ABC, PBS
Kids, Sago Mini and Toca Boca all put feedback/contact inside a gated parent area. **None** shows a
feedback control on the game screens. So this goes further than the category norm. The reason it is
still safe: Apple Kids guideline 1.3 targets links out, purchases and distractions. A form that
**sends nothing until an adult passes the gate** collects nothing from a child. The screenshot is
taken locally and only leaves the device after the gate.

**The screenshot gets better, not just reachable.** Today it is captured when Indstillinger opens. Now
it is captured at the moment the adult taps the icon, on the exact screen they wanted to talk about.

## §2 Decisions — owner, 2026-11-28. Do not re-litigate.

1. **The form opens with no gate; the gate runs on Send.** PIN for a signed-in household, the guest
   arithmetic gate for a guest, always `{ force: true }`. A failed or cancelled gate leaves the form
   open with the text intact.
2. **Entrances:** (a) an icon in the header of **every view**: home, the four section menus
   (`GameSelectionLayout`), Min Bog (`StickerAlbum`) and every game (`GameShell`, Krea and fullBleed
   games included). (b) A **"Send feedback" row in the "Hvem spiller?" sheet**. (c) The existing
   Indstillinger rail-footer row, **no extra gate there** (the adult already passed one).
3. **Placement: right cluster, OUTERMOST, past the name pill**: `(ring) [Ida] [icon]`.
4. **Icon: lucide**, because the child-facing chrome already uses lucide (`BackButton` = `ArrowLeft`,
   `RepeatButton` = `Volume2`). Owner: *"only baked art if that's what we've done with other icons,
   else just do number one."* Use `MessageSquareText` (or the nearest speech-bubble glyph). **Never a
   circle/disc behind it** (§4.1).
5. **Icon only, no visible word.** `aria-label="Send feedback"` (`FEEDBACK_ENTRY_LABEL`), like every
   other icon-only control here (`Tilbage`, `Tryk på figuren`, `Skjul opdatering`).
6. **The sheet is a centred dialog** in the adult skin, like Indstillinger's dialogs: small on iPad,
   `fullScreen` on phones (`PHONE_ANY`). The game stays visible and dimmed behind it.
7. **Not the settings area.** The icon opens ONLY the form, never `AdultSettings` with a pane selected.
8. **No "Bedøm appen" in the sheet or on its thank-you screen.** Half of all messages are complaints,
   and right after a complaint is the worst moment to point at a public review. "Bedøm appen" stays
   only in Indstillinger's rail footer.
9. **The draft is kept until it is sent**, in memory only (a module variable, never storage), and is
   back in the box on the next open. It is cleared on a successful send or an app restart. The
   screenshot is NOT kept; each open captures a fresh one.
10. **The gate's title on Send is "Send feedback"** (not "Kun for voksne"), for both the PIN pad and
    the guest arithmetic gate.
11. **Narration stops when the sheet opens.** The current spoken line is cancelled. Music, SFX
    settings and the game's state are untouched. Nothing is spoken while the sheet is open.
12. **Counters: open, gate passed, sent**, tagged by entrance (§3, `FEEDBACK_EVENTS`).

**Assumptions made without asking** (the owner would not care; change freely if wrong):
- When `ProfileChip` renders nothing (no child attached, i.e. the cold-boot window), the icon still
  renders. It does not depend on a profile. **Exception:** it is inert while `authUiOpen` (§4.4).
- On phones the icon may shrink to the pill's phone-landscape scale (26px glyph inside a ≥44px target).
  If phone portrait cannot fit `ring · pill · icon` with the inline back button, the **pill's
  `maxWidth` shrinks first** (the name ellipsises). The icon never drops off a screen.
- The success screen's button stays "Færdig" and closes the sheet.

## §3 What changes in code

| File | Change | |
|---|---|---|
| `src/components/feedback/FeedbackForm.tsx` | The compose/sending/sent/error body lifted out of `FeedbackPane`, unchanged in behaviour. New props: `screenshot`, `onDone`, `beforeSend?: () => Promise<boolean>` (resolve false → stay in `compose`, text intact), `origin: 'header' \| 'sheet' \| 'settings'` (for counters only), and the controlled draft (`note` + `onNoteChange`). | new |
| `src/components/adult/panes/FeedbackPane.tsx` | Becomes a thin wrapper: `<FeedbackForm origin="settings" beforeSend={undefined} …/>`. Keeps its lazy chunk in `AdultSettings`. Its long header comment moves to `FeedbackForm`. | edited |
| `src/components/feedback/FeedbackSheet.tsx` | The centred dialog: adult skin (copy what `AdultSettings` does for its theme), `fullScreen` on `PHONE_ANY` with safe-area padding (copy `auth/gateDialog.ts`), title `FEEDBACK_ENTRY_LABEL`, one ✕ ("Luk"), **`data-capture-exclude` on the Dialog ROOT**. Renders `FeedbackForm` with `beforeSend = () => auth ? auth.requirePin('sendFeedback', { force: true }) : true`. | new |
| `src/components/feedback/FeedbackSurface.tsx` | Mounted ONCE globally in `App.tsx` beside `AdultSurface`, renders nothing until asked. Owns: the `authUiOpen` check, the re-entrancy guard, the narration stop, the screenshot capture (started `CAPTURE_AFTER_GATE_MS` after the sheet is up, never awaited), the lazy mount of the sheet, and the module-scope draft. Same shape as `AdultSurface`. | new |
| `src/services/feedbackSurfaceBus.ts` | `open(origin)`. A single registered opener, the same StrictMode-safe `register` as `adultSurfaceBus`. | new |
| `src/components/common/FeedbackButton.tsx` | The header icon: lucide glyph, no backing disc, ≥44px target via padding + negative margin, the colour/glow treatment of `ProfileChip`'s name (white + glow on `scene.dark`, `onTileColor(ringColor)` + light halo otherwise), `aria-label={FEEDBACK_ENTRY_LABEL}`, `data-feedback-door="header"`. Warms the sheet chunk on `pointerdown`. | new |
| `src/components/common/GameShell.tsx` | Add `<FeedbackButton/>` after `<ProfileChip/>` in the right cluster; re-check the cluster gaps at `PHONE_LANDSCAPE`/`PHONE_PORTRAIT`. | edited |
| `src/components/home/HomePage.tsx`, `src/components/common/GameSelectionLayout.tsx`, `src/components/hub/StickerAlbum.tsx` | Same: the icon right after the chip. **These are the 3 non-GameShell headers. Grep `<ProfileChip` to confirm there is no 5th.** | edited |
| `src/components/auth/WhoIsPlayingSheet.tsx` | A third `AdultRow` labelled `FEEDBACK_ENTRY_LABEL`, hint e.g. "Ros, idéer eller fejl", `data-feedback-door="sheet"`. Closes the sheet, then `feedbackSurfaceBus.open('sheet')`. **No gate on the row.** Put it last, below "Indstillinger". | edited |
| `src/config/pinReasons.ts` | New `PinReason` `'sendFeedback'` → **`'local'`** (blast radius: one upload of a message; must work offline-to-local like `adultMenu`). Add to `PIN_REASONS`. | edited |
| `src/components/auth/PinDialog.tsx` | `TITLES.sendFeedback = 'Send feedback'` (the `Record<PinReason,…>` forces it). | edited |
| `src/contexts/AuthContext.tsx` + `src/components/auth/GuestAdultGate.tsx` | The guest prompt has **no reason today** and hard-codes the title + `aria-label` "Indstillinger". Thread an optional title: `guestPrompt(title?)`, called from `requirePin` with a reason→title map. **Default stays "Indstillinger"** (§4.3). | edited |
| `src/config/usageEvents.ts` (+ `api/usage.ts` allow-list if separate) | `FEEDBACK_EVENTS`: `feedback:open_header`, `feedback:open_sheet`, `feedback:gate_ok`, `feedback:gate_fail`, `feedback:sent`. Settings-origin opens are already `settings:feedback`; settings-origin sends also fire `feedback:sent`. | edited |
| `src/config/legalContent.ts` | `SUPPORT_DA`/`PRIVACY_DA` (and the English twins) tell a parent to go to `"Indstillinger" → "Send feedback"`. Rewrite them to name the speech bubble at the top of every screen **and** keep Indstillinger as the second route. "Det sker kun, når du trykker på Send" stays true; keep it. | edited |
| `.claude/rules/adult-surface.md` | Rewrite the "ONE door" section as "one form, three entrances, gated at Send", and point at this PRD. Respect the byte budget (`npm run context:check`). | edited |

## §4 The traps — read before writing any of it

1. **The reward ring is the ONLY circle in the chrome** and `profileChip.test.ts` holds that for the
   chip. The feedback icon must have **no round backing**. No `borderRadius: '50%'`, no IconButton
   ripple disc (MUI `IconButton` paints a circular hover/ripple: use a plain `Box role="button"` like
   the chip, or kill the ripple). Extend the guard to `FeedbackButton.tsx`.
2. **`[aria-label="Send feedback"]` will now match up to three things.** The header icon, the "Hvem
   spiller?" row (the sheet sits over the header, so both are in the DOM at once), the rail-footer
   row, and (per §2.10) the PIN dialog's own accessible name. Every new probe selects by
   **`data-feedback-door="header|sheet"`**, never by label. Grep `.claude/skills/ui-screenshot/` for
   existing `Send feedback` selectors and make them unambiguous.
3. **`[aria-label="Indstillinger"]` is the harness's door selector**, and `GuestAdultGate` carries it
   as its accessible NAME. Threading a title through the guest gate must keep `"Indstillinger"` as the
   **default**, or every recipe that drives the guest gate breaks silently. `profileChip.test.ts`
   asserts the trigger appears exactly once. Re-run it.
4. **`authUiOpen` stays on the SURFACE side of the bus** (`FeedbackSurface`, not the button), exactly
   as `AdultSurface` does. A PIN screen must never be capturable into a report, and a second trigger
   must not be able to forget the check.
5. **The capture is never awaited in front of the sheet**, and the sheet's Dialog ROOT carries
   `data-capture-exclude` (not the paper: MUI's backdrop is a sibling of the paper and leaves a grey
   slab over the shot). `gateLayout.test.ts` guards this for the existing surfaces. Add the new one.
   Start it one frame-budget after the sheet is up (`CAPTURE_AFTER_GATE_MS = 320`). Firing into the
   enter transition makes the open janky.
6. **The PIN pad opens FROM a MUI Dialog** (the sheet, z 1300). `PinDialog` and `GuestAdultGate`
   already sit at `AUTH_Z.pin`, which is correct, but **prove it with a hit-test**
   (`elementFromPoint` at the keypad centre returns the keypad) on both, because two 1300 dialogs win
   by DOM order and this is the trap that shipped twice.
7. **`requirePin` returns true under the DEV bypass** (`?nogate=1`). So a headless "the gate appears on
   Send" check needs a real guest session: drive it without `?nogate=1` on a fresh profile, or assert
   the call (`requirePin('sendFeedback', { force: true })`) in a unit test of `FeedbackForm`'s send.
8. **`force: true` is mandatory.** `requirePin` short-circuits inside the ~5-minute unlock window, so
   without it a parent who just used Indstillinger leaves a window where a child's typing sends with no
   gate. It also means a successful Send gate calls `markAdultUnlocked`. That is harmless, because
   every door already forces.
9. **The draft is a module variable, never `localStorage`**, which is decision §2.9 and also a privacy
   line (a parent's half-written complaint must not persist on a shared iPad). Clear it on a
   successful send only, not on a failed one (the error screen's "Tilbage" relies on `note` surviving).
10. **Narration stop: use the controller's public stop/cancel**, never Howler. SFX are a separate
    channel and are not touched. Do not pause/suspend the music bed (iOS `resume()` hangs muted the
    whole app once, see `project_ios-resume-hang-mute`).
11. **Header widths are measured, not guessed.** `GameShell`'s right cluster already fights the inline
    title at `PHONE_LANDSCAPE` and the back button at `PHONE_PORTRAIT` (the title moved below at 390
    wide because it ran under the ring). Adding ~44px there needs `--measure` at **1024×768, 768×1024,
    844×390, 667×375, 390×844, 375×667**: no rect intersection between `[data-reward-ring]`,
    `[data-profile-chip]`, `[data-feedback-door=header]`, `[data-game-title]` and the back button, and
    `cluster.right <= innerWidth`.
12. **`StickerAlbum` sizes its page from BOTH axes with container queries.** Adding a header item must
    not change the header's height, or the book's `100cqh` budget shrinks. Measure the page rect before
    and after.
13. **fullBleed games** (`GameShell` with `fullBleed`) set `pointerEvents: 'none'` on the AppBar and
    re-enable only `.MuiToolbar-root > *`. The icon must be inside a direct toolbar child (the right
    cluster `Box` is), or it is untappable over the 3D/drawing stage. Hit-test it on Byggeklodser and
    Fri Tegning.
14. **The icon must not steal focus from a child's drag.** It is in the header, away from the board,
    but on Krea's canvas games verify a stroke starting under the header does not open the sheet.
15. **Legal copy is quoted by a test.** `legalContent.test.ts` + `feedbackForm.test.ts` hold
    `FEEDBACK_ENTRY_LABEL` and the pages together. Keep the label a constant and the copy built from it.
    The published `/support` and `/privacy` pages change with the next deploy. That is a policy edit,
    so say so in the commit.
16. **The usage counter is unauthenticated and allow-listed.** New events must be added to the closed
    set or `/api/usage` drops them silently; `usageEvents.test.ts` and `lib/serverImports.test.ts`
    (`.js` specifier from `api/`) must stay green.

## §5 What must NOT change

- Nothing is ever uploaded without a passed gate (`force: true`, every time, every entrance outside
  Indstillinger).
- **No prompt, ever.** The icon is a quiet, permanent control: it never animates, pulses, badges,
  glows "new", or speaks. It is not added to the 1.3 "new" twinkle list.
- No kind picker, no e-mail field, the screenshot checkbox ticked by default, Send disabled until text.
- "Bedøm appen" stays only in the Indstillinger rail footer.
- The reward ring remains the only circle in the chrome; the pill stays a pill and is not a meter.
- One audio at a time; no SFX routed through `SimplifiedAudioController`; no emoji (lucide only).
- The Indstillinger door, its gate and `[aria-label="Indstillinger"]` are untouched.
- `'feedback'` stays out of `AdultGroupId` / `ADULT_IA`.

## §6 Work stages

- **W0: pure groundwork.** `'sendFeedback'` in `pinReasons.ts` (+ `PIN_REASONS`, `TITLES`),
  `FEEDBACK_EVENTS` in `usageEvents.ts` (+ server allow-list), the guest-gate title threading with
  "Indstillinger" default. `npm test` green.
- **W1: extract `FeedbackForm`.** `FeedbackPane` becomes a wrapper; behaviour in Indstillinger is
  byte-for-byte the same (screenshot it before and after). Add `beforeSend` + controlled draft.
- **W2: `FeedbackSurface` + bus + `FeedbackSheet`**, mounted in `App.tsx`. Reachable only from a DEV
  hook (`window.__feedback?.open('header')`) so it can be verified before any button exists. Gate on
  Send, draft retention, narration stop, capture exclusion, counters.
- **W3: the header icon** on all four header hosts + the measurements of §4.11–13.
- **W4: the "Hvem spiller?" row.**
- **W5: copy + rules.** `legalContent.ts` (da + en), `adult-surface.md`, `docs/ui-reference/` re-shots
  of every header that changed.

One commit per stage. Don't push.

## §7 Verification

**Rung 1–2 (`ui-screenshot`, `webkit.mjs` with iPad UA):**
- Every header host × 4 skins × the six viewports of §4.11: rect-intersection sweep, cluster inside the
  viewport, **WebKit for layout** (flex sizing differs from Chrome).
- Hit-test the icon centre on a quiz, Min Bog, home, a menu, Byggeklodser and Fri Tegning.
- Open → type → ✕ → reopen: text is back. Send → gate appears (guest, no `?nogate=1`) → cancel → still
  on the form with the text → Send → solve → short code. Hit-test the keypad over the sheet.
- The report filed from `/alphabet/quiz` via the icon: its screenshot shows the quiz board, no sheet,
  no grey slab (`/debug-report` the local `.bug-reports/` entry).
- Indstillinger → Send feedback still works with **no** second gate.
- `--audio-report`: narration that was playing is stopped when the sheet opens.

**New guards, each re-broken with `/re-break`:**
- `profileChip.test.ts` (or a sibling): `FeedbackButton.tsx` has no circular radius / `IconButton`
  (comments stripped first).
- `FeedbackForm` send test: with `beforeSend` → false, `submitBugReport` is never called and the note is
  unchanged; settings origin calls it without a gate.
- `FeedbackSheet` calls `requirePin('sendFeedback', { force: true })`. Assert `force`, since dropping it
  is the realistic regression.
- `gateLayout.test.ts`: the sheet's Dialog root carries `data-capture-exclude`.
- `pinReasons`/`adultSettingsIa.test.ts`: `sendFeedback` is `local`, present in `PIN_REASONS`.
- Guest gate keeps `aria-label="Indstillinger"` when called without a title.
- `usageEvents.test.ts`: the five events exist in the closed set.
- Header coverage: every file that renders `<ProfileChip` also renders `<FeedbackButton`.

**Rung 3 (owner's iPad, 17.7):** the on-screen keyboard over the centred dialog (does Send stay
reachable?), whether the icon reads as "for grown-ups" and goes unnoticed by the child, and real touch
on the icon next to the pill.

## §8 Out of scope

- Any rating/review entry outside Indstillinger. Any reply channel or e-mail field. Attachments beyond
  the one screenshot. A kind picker.
- The 1.3.2 header-image recomposition. Store screenshots (re-shoot only if a shipped store shot shows
  a header; note it for the next release instead).
- Changing the Indstillinger IA or its gate.

## §9 Kickoff prompt

> Implement `plans/feedback-door/tmp-prd-feedback-door-01-everywhere.md`. Read
> `.claude/rules/adult-surface.md`, `auth.md` and `layout-contract.md` first, then §4 of the PRD before
> writing anything. Start with W0 (pure reason/events/guest-title) and W1 (extract `FeedbackForm`
> with Indstillinger behaviour unchanged), because everything else renders against them. Re-break
> every guard in §7 with `/re-break`, verify every header on the full device matrix in WebKit, and
> name the rung for every claim. Commit per stage, don't push.
