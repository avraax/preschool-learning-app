---
paths:
  - "src/components/adult/*.tsx"
  - "src/components/adult/panes/*.tsx"
  - "src/config/adultSettingsIa.ts"
  - "src/config/pinReasons.ts"
  - "src/config/feedbackForm.ts"
  - "src/services/bugReporter.ts"
  - "src/services/diagnosticsBuffer.ts"
  - "src/services/screenshotService.ts"
  - "src/services/screenshotFidelity.ts"
  - "api/bug-report.ts"
  - "api/log-error.ts"
---

# The settings area, feedback & bug reports

Settings PRD-01. **IT IS CALLED `Indstillinger`** (owner, 2026-09-05 — it was "Til de voksne"; only the
name changed, and `[aria-label="Indstillinger"]` is now THE selector the harness clicks).

**AND IN WRITING IT IS "THE SETTINGS AREA", never "the adult area" or "adult tools"** (owner,
2026-10-17) — the old phrasing names who it is for instead of what it is. Code identifiers
(`AdultSurface`, `AdultSettings`, `ADULT_EVENTS`, `adultSurfaceBus`) and the shipped `adult:*` usage
events deliberately keep their names: renaming an event splits its time series for nothing a reader
gains. This file's own name is unchanged for the same reason — path-scoped rules are wired by it.

**THE DOOR IS A LABELLED ROW, not the child's face and not a gear.** The gear went 2026-08-09 and the
avatar took its place; Corner identity PRD-01 §2.6 moved it again, because one control was doing two
contradictory jobs — *who is playing* is a passive cue aimed at the child, *the adult door* is a control
aimed at the owner — so a five-year-old who tapped their own portrait met a keypad. Tapping
`ProfileChip` (the name pill on home, the section menus and Min Bog) now opens **`WhoIsPlayingSheet`**,
whose first element is the child themselves, with two labelled rows beneath: **Skift barn** →
`requirePin('switchProfile')` → the full-screen `ProfilePicker`, and **Indstillinger** →
`adultSurfaceBus.open()` → `requirePin('adultMenu')` (or the guest arithmetic gate) → the lazy
`AdultSettings`. Khan Academy Kids' pattern; Apple 1.3 wants the gate, not the disguise.

- **BOTH GATES PASS `{ force: true }`, and that is the whole gate.** `requirePin` normally
  short-circuits inside the ~5-minute adult unlock window — right for repeated actions INSIDE the
  surface (HIG: "people often adjust related settings more than once"), and wrong for a door one tap
  from the child's own name pill: the second open within five minutes let anyone straight through, PIN
  and guest arithmetic alike (owner: *"it is gated first time but not consecutively"*). `force` drops
  only that short-circuit; the verifier is unchanged, so both still work offline.
- **The sheet raises the picker through a `<Portal>`**, and that is load-bearing: `ProfilePicker` is a
  `position: fixed` box at `AUTH_Z.profilePicker` (10 000), which is correct where `ProfileGate` mounts
  it and useless from inside the page's chrome — measured `z=10000` nested in `z=2`, so it resolved
  against that subtree and rendered BEHIND the app, live and invisible (`elementFromPoint` at its
  centre returned world art). A z-index that is high enough and still loses is the `authOverlayZ` trap
  in a new shape; the fix is the portal, never a bigger number.
- **The door is in game too** (owner 2026-11-04, reversing §2.5): `GameShell` renders the name pill
  outermost past the ring, as home and the menus do (a left placement went unfound). So a report filed
  mid-game captures the broken board.

`AdultSurface` (`src/components/adult/AdultSurface.tsx`, mounted globally in `App.tsx`, **renders
nothing until asked**) owns the gate + the screenshot capture + the lazy mount; the trigger reaches it
through `src/services/adultSurfaceBus.ts`. Three things that will bite:

- **`aria-label` is EXACTLY `"Indstillinger"`, and it lives on the sheet's ROW now.** Every
  `ui-screenshot` recipe and `sweep.mjs` clicks `[aria-label="Indstillinger"]`, TWO clicks deep
  (`[data-profile-chip]` first). Reword it and the whole verification harness stops finding the door —
  silently, on every recipe at once. `profileChip.test.ts` asserts it appears exactly once as a
  trigger; the settings Dialog and the guest gate carry it as their own accessible NAME, which is a
  destination rather than a control and can never be on screen at the same time.
- **The `authUiOpen` check stays on the SURFACE side of the bus**, not in the trigger, so a second
  trigger can never forget it. A PIN screen must never be capturable into a bug report (§8.1 layer a).
- **No child attached ⇒ no chip ⇒ no door.** That window is the cold boot before the roster settles,
  where a blocking gate is up and the gear would have been inert anyway — but it is a real difference.

The objection that had to be answered before the gear could go — now partly OVERTAKEN, see the in-game
bullet above: a report captures `document.body` when
the surface opens, so the door must be reachable **from the broken screen**, or no
report can ever show the game that broke. Verified end-to-end — a report filed from `/alphabet/quiz`
carries the quiz board, not the settings.

## The two-pane IA is a contract

A `maxWidth="md"` Dialog (MUI's default z-index 1300) with a persistent left rail of **six
mutually-exclusive groups** (five on the web) — **Konto** · **Læring** (difficulty; `panes/LaeringPane.tsx` **EXPLAINS
the selected level in Danish** and labels the setting as per-child) · **Lyd** (SFX/music + narration
voice + tempo) · **Påmindelser** (the weekly reminder switch — **shell-only**, hidden on the web by
`railGroups()`; `?fakenotify=granted` shows it in DEV Chrome) · **Udseende** (skin) · **Privatliv** (AI-voice disclosure + policy + support) — plus a **persistent rail
footer** ("Send feedback" + shell-only "Bedøm appen" + tap-to-copy version) reachable from every pane. It replaced 13 flat rows in a
scrolling `xs` dialog and six sibling sub-panels.

**`Konto` is `Barn` + the old `Konto` + the old `Log ind` promo row, merged** (Familie IA PRD, owner
2026-09-05; it shipped that day as `Familie` and was renamed back to `Konto` the same day). They are
not two things to a parent, and a guest used to see *two* doors to one screen because the old
`KontoPane` opened with `if (guest) return <the sign-in offer>`. The pane is ordered sub-sections,
declared as DATA in `KONTO_BLOCK_ORDER` so a plain-Node test can assert the order:
identity (guest → the sign-in offer, the only place it now lives; signed in → the email) · `Børn`
(active child, read-only "Sådan går det", roster/switch/rename/add) · `Sikkerhed` (signed in only)
· then **TWO separate danger containers, account LAST**.

- **SYNC IS INVISIBLE, and that is deliberate** (owner, 2026-09-19). There is no `Synkronisering`
  section, no status, no last-synced timestamp and no manual trigger — `progressSync` runs on every
  change and the adult is never shown it. Do not add a row "just for debugging": the console and the
  bug report already carry its state. The ONE surviving mention is the sign-out confirm, which still
  warns when there is unsent progress — it names no mechanism, and it must keep firing, because it is
  all that stands between a sign-out on a bad connection and losing the child's last session.

- **The danger blocks are two BOXES, never one strip with a divider.** NN/g: *"Avoid placing highly
  consequential actions … directly next to options that are benign"*, and Gestalt proximity means a
  divider inside one group still reads as one group. `paneParts.DangerBlock` gives each its own border,
  tinted ground and heading; `Farligt for {navn}` **names the child**, `Farligt for kontoen` is last, so
  `Slet kontoen helt` is as far from `Omdøb barnet` as the pane allows. Probe handle:
  `[data-danger-block=fareBarn|fareKonto]`.
- **`Slet barnet` is in that block, not on the roster row** — it used to be a bin one control from the
  rename pencil. It acts on the ACTIVE child, so deleting another costs a switch first, deliberately.
- **Item ids keep their `barn.` / `konto.` prefixes.** They are stable across the whole
  surface and the PIN-downgrade assertions key off them; renaming risks that guard for nothing.

The reset lives in `Farligt for {navn}` (it is per-child, so it sits next to the child) → "Nulstil
fremgang for {navn}" → a confirmation that **names the active child** →
`progressStore.resetAll('adult-confirmed')`, which clears that child's book and the XP behind it (bests
and stars are gone app-wide — Endless Play PRD-01 — and the confirmation copy no longer names them),
**preserves** sound/music/difficulty/theme (those are preferences, not progress) and bumps `sync.epoch`
so the next pull can't resurrect it (`.claude/rules/auth.md`).

**THIS IS THE ONLY PATH THAT MAY WIPE A REAL CHILD, and the reason argument is the fence** (2026-09-05).
`?rewards=` destroyed a real book by calling `resetAll()` on a signed-in session — the epoch bump makes
that unrecoverable from the server BY DESIGN, so there is no undo anywhere. The store now demands a
`ResetReason` and refuses `'dev-harness'` on any profile that is not a DEV stand-in, and the param
refuses to run outside the DEV auth bypass. Two fences, because the first one lived at a call site a
future caller would simply not have. `SCHEMA_VERSION` is pinned as a LITERAL for the same class of
reason: bumping it is a wipe of every child on update, and the old assertion compared it to itself.

- **Group/item structure is DATA** in `src/config/adultSettingsIa.ts`, guarded by
  `adultSettingsIa.test.ts`, whose load-bearing assertions read the REAL `pinVerifierFor` table (pure, in
  `src/config/pinReasons.ts`, re-exported from `AuthContext`) so **no account-scoped destructive action can
  be downgraded to the local ~5-minute unlock**.
- **Every `irreversible` action is TYPE-TO-CONFIRM**: the button stays disabled until the adult types a
  fixed Danish word (`NULSTIL` reset · `SLET` delete child · `SLET ALT` delete account — all distinct, so
  a child-deletion habit can't carry into wiping the account), via the shared
  `panes/DestructiveConfirmDialog.tsx`, with the word read from the IA module so the guard can't pass
  against a value nothing renders. **A PIN does not substitute for it** — inside the unlock window
  `requirePin` returns true without prompting, and where a pad IS shown (account deletion) it arrives
  AFTER the confirm, which left that confirm a single tap identical in weight to the reversible "Log ud"
  beside it. Reversible actions deliberately demand no typing; the test enforces both directions.
- **Navigation grammar**: **one** "Luk" (top-right, no other control uses that word), **no back arrow at
  regular width** (the rail is the way back) and exactly one on a pushed compact pane titled with its rail
  label, nested TASK dialogs only, **max modal depth 3**. On phones (`PHONE_ANY`, or below the `md`
  breakpoint) it goes `fullScreen` single-pane push-nav; the last-viewed pane is restored across opens
  (module variable, not persisted).
- **Auth surfaces are deliberately NOT re-skinned** — `PinSetupDialog`, `CreateProfileDialog` and the
  account-deletion `PinPad` render inside `<AppSkin>`, which restores the app theme within the adult tree.

## The account offer: lead with what is true for every family

Signing in is offered only here, behind the parental gate — nothing adult-directed goes in front of it
(Kids Guideline 1.3), so a Duolingo-style timed prompt during play is **not available to us**.

- **Outcomes, not features.** Sync and multiple children are each conditional on
  something a new user may not have; one child on one iPad — the median install — matched none of the
  three, so the screen said nothing to the person reading it. Every row is title + hint, and the hint
  carries the outcome.
- **"Bogen er sikret" leads**, because it is the only line true for everyone: a guest book exists on
  that iPad alone and a reset destroys it. Say the progress is **uncopied**, never *unsaved* — it is
  saved, and the distinction is the whole lever.
- **The offer is progress-aware** (`rewardNumber()`, on the line directly above the sign-in buttons —
  it lived on the deleted rail promo row until the merge), which is the endowed-progress effect
  pulled in the one place the constraint allows. Never `globalLevel()`, never as a distance.
- **It appears EXACTLY ONCE**, at the top of the `Konto` pane. `adultSettingsIa.test.ts` fails the
  build if `data-guest-signin-promo` reappears anywhere in `src/`.
- **One trust line at the CTA** — free, no ads, no tracking, no mail. Cost and data handling are the
  dominant parental objection for a children's app, and all four clauses are load-bearing claims: if
  any stops being true, the line goes first.
- **A GUEST IS NOT OFFERED "Tilføj et barn" AT ALL** (Børn picker PRD-01 §2.8). It used to say the
  price before the work — "Kræver en konto", leading to the offer — which was right while the offer
  lived in another rail group. Since the merge that offer is a few centimetres above the row in the
  same pane and its `Plads til flere børn` line already says what an account buys, so the row had
  become a second pointer to something already on screen.
  **This row is now the ONLY un-mandatory way to add a child**, because the boot picker's own button
  was deleted with it. Adding a child is therefore a gated act by construction; do not re-add one to
  any un-gated surface. `profilePicker.test.ts` holds both halves.

## The door is "Send feedback": ONE form, THREE entrances, gated at Send

Renamed from **"Rapportér et problem"** on 2026-09-15 (owner). **Do not re-litigate any of this.**

**Since Feedback Door PRD-01 (2026-11-28)** `feedback/FeedbackForm` is shared by the rail footer (no
extra gate — already behind one), a lucide speech bubble outermost past the name pill in EVERY header,
and a row in "Hvem spiller?". Those two open `FeedbackSheet` (the form alone) UNGATED via
`feedbackSurfaceBus`; **the gate runs on Send** — `requirePin('sendFeedback', { force: true })`, the
guest gate titled "Send feedback" (`guestGateTitle`, default stays "Indstillinger"). Draft kept in
memory until sent; the capture is taken a beat after the sheet opens. Probes select
`[data-feedback-door=header|sheet]` — `aria-label="Send feedback"` matches up to three things.
No "Bedøm appen" in the sheet. Guards: `feedback/feedbackDoor.test.ts`; plan:
`plans/feedback-door/tmp-prd-feedback-door-01-everywhere.md`.

- **A narrow label gets you only what it names.** Praise and ideas had no home at all, so the only route
  for them was the personal Gmail printed on `/support` — which is what comparable apps do (Sago
  Mini/Toca Boca → `support@playpiknik.com` + a Contact Us page) and it is a dead end for a parent with
  a sentence to say. Khan Academy Kids is the nearest app that does better; the mainstream convention is
  one entry named for feedback, not for bugs (Google "Help & feedback", Apple "Send Feedback").
- **There is deliberately NO kind picker** (ros / idé / fejl). One was designed and then cut: it existed
  only to decide what rode along with the message, and once the screenshot got its own checkbox it had
  no job left. The owner classifies by reading — this is one person's inbox, not a support queue that
  needs sorting. **Don't add one back to "improve triage".**
- **The technical payload always rides along; the screenshot is a ticked checkbox.** Version, device,
  audio health, diagnostics rings and progress are small, non-visual and are what make a vague message
  debuggable. The screenshot is the one attachment a parent can judge, so it is the one they control.
- **The channel is ONE-WAY: no e-mail field, by decision.** Nothing new is collected, so the policy can
  still say a message carries no name and no e-mail. The short code is therefore the parent's *only*
  handle on their own message, which is why the success screen prints `CONTROLLER.email` beside it.
- **Send is disabled until something is typed** (`canSubmitFeedback`, pure, in
  `src/config/feedbackForm.ts`). An empty upload cost nothing when the payload *was* the report and
  costs everything now that the door invites a sentence.
- **No prompt, ever.** Nothing nudges a parent to write or rate: Kids Guideline 1.3 keeps everything
  adult-directed behind the gate, so **absence of feedback is not evidence of health**. A timed rating
  PROMPT stays refused. What exists since 1.3 (owner, 2026-10-10, to lift App Store ranking) is a
  **"Bedøm appen" ROW** under "Send feedback" — behind the gate, so 1.3 allows its link out. It opens
  the `action=write-review` URL (`src/config/storeReview.ts`), not `requestReview()`, which iOS
  rate-limits into silently doing nothing. **Shell + DEV only**; counted as `adult:rate`.
- **The LABEL is a constant, not a literal.** `FEEDBACK_ENTRY_LABEL` feeds the rail row, its
  `aria-label` and the dialog title, *and* is quoted by `SUPPORT_DA` and `PRIVACY_DA`, which tell a
  parent to go and find a row by that name. Rename it in JSX alone and the published pages silently
  start lying. `legalContent.test.ts` + `feedbackForm.test.ts` hold the two together and fail on the
  old string reappearing.
- **It renders in the DETAIL COLUMN, not a modal** (owner, 2026-09-16: *"the other menu items just
  shows its content in the right column"*). It was a nested task dialog, on Settings PRD-01's reasoning
  that a bug report is a task you start when something looks wrong — true of "Rapportér et problem",
  false of a destination called "Send feedback". The row stays in the rail FOOTER and `'feedback'` is
  deliberately **not** an `AdultGroupId`: the rail is contractually five mutually-exclusive settings
  GROUPS and a message form is not a setting. Only the rendering moved. Selecting it does **not**
  write `lastPane`, so re-opening the surface never lands on a half-composed message.
- **The BUCKET says where an entry came from**: `bug-reports/<date>/<origin>-<ID>/`, origin one of
  `feedback` / `crash` / `auth` / `ukendt` (`lib/report-paths.ts`, mirrored in `dev-server.js` and
  guarded by `reportPaths.test.ts`, which fails if either writer builds a path by hand). Before
  2026-09-16 every folder was a bare `<ID>`; those still resolve and report `origin: null`, which means
  **the path does not say** — distinct from `ukendt`, which is a recorded verdict. Never collapse the two.
- **Reading it is `/feedback`** (`type: 'manual'` only). `/debug-report` is unchanged and still owns a
  specific code or a crash.

## Bug reporting

`diagnosticsBuffer` (`src/services/diagnosticsBuffer.ts`, installed as the FIRST import in `main.tsx`)
always records rings of console lines, network calls and route/tap breadcrumbs. Opening the surface
captures a **screenshot** (snapdom).

**The capture runs BEHIND the gate, and must never be awaited in front of it.** It used to be
`await captureScreenshot()` before `requirePin`, which meant a cold snapdom import + a whole-document
computed-style walk + an `embedFonts` rasterise (~0.9s by its own note) before the modal could paint —
1-2 seconds of nothing happening on every open. It now starts a beat AFTER the gate is up (snapdom's
clone is main-thread work; firing it into the enter transition trades a slow open for a janky one), and
the gate keeps showing the game underneath because every surface that can be open during a capture
carries **`data-capture-exclude`** (`src/services/captureExclude.ts`). That marker goes on the Dialog
ROOT, not the paper — MUI's backdrop is a sibling of the paper, so marking the paper leaves a grey slab
over the whole shot. It is deliberately NOT `data-bl-redact`: that one means "can render a secret", this
one only means "opened after the capture was asked for", and the guest gate is exactly the surface that
is the second without being the first. `stabilizeForCapture` skips both, or its live-DOM writes would
flicker the dialog the adult is reading. Guarded by `components/auth/gateLayout.test.ts`.

**snapdom is a computed-style CLONE rasterised through an SVG `<foreignObject>`, not a photograph**, so
whatever `getComputedStyle` doesn't round-trip is silently lost and the report shows an app that never
existed:

- `margin:auto` reports `0px` → every centred block slams left
- without `embedFonts` the fallback face is wider → text reflows and ellipsises
- `backdrop-filter` paints an oversized washed rectangle over real content
- computed *widths* are pinned, so `text-overflow` fires on sub-pixel rounding

`stabilizeForCapture` in `src/services/screenshotService.ts` re-states those on the live DOM and restores
them; the pure decision rules are `screenshotFidelity.ts`. Never "optimise" an option back off without the
A/B in the `ui-screenshot` skill.

"Send feedback" → `bugReporter.buildReportPayload()` (`type: 'manual'`) (build info, device, audio health incl. the TTS
circuit-breaker + playback-failure count + permission snapshot, progress state, diagnostics rings) → POST
`/api/bug-report` → **Vercel Blob** (`bug-reports/<date>/<origin>-<ID>/report.json` + `screenshot.jpg`,
where origin is `feedback`/`crash`/`auth` — `lib/report-paths.ts`, so the BUCKET says where an entry
came from without opening it; pre-2026-09-16 folders are a bare `<ID>` and still resolve) → a short
code (e.g. `R7K3F`) shown to the adult; offline/failure → "Gem som fil" downloads the same JSON.
**Crashes auto-upload** slim reports (no screenshot): window `error`/`unhandledrejection` hooks + the global
`AppErrorBoundary` (kid-friendly "Ups!" + reload; `?crash-test=1` throws on purpose), deduped by signature,
max 3/session.

**Failed SIGN-INS auto-upload too** (`type: 'auth'`, WITH a screenshot — `src/services/authDiagnostics.ts`).
They needed their own channel because they are invisible to both mechanisms above: the door to the adult
surface is inside `<App />`, i.e. behind the gate, and every sign-in failure is *handled*, so it never
reaches the crash hooks. Two failed logins on the iPad left no data at all before this. `noteAuthStep` records a trail
(mirrored to `console`, so it also rides along in any later manual report), `reportAuthFailure` uploads,
and **the lock screen prints the short code** — the only surface that can, since the adult is not past the
gate. The worst offender it closes: `OAuthReturnHandler`'s 3-minute poll used to give up with
`clearInterval` and nothing else. Throttling is stricter than the crash path (dedupe by `stage|reason`,
max 3/session, 30s floor) because `google-claim` runs inside a 3s poll. **Every recorded field is an enum,
a status code or an error name** — never a body, URL, email or token; `authDiagnostics.test.ts` fails if a
field that could carry one is added. Locally `dev-server.js` mirrors the endpoint into the gitignored `.bug-reports/` folder, so
the whole flow works without Blob.

**To debug a report, use the `/debug-report` skill** — it handles "newest report", one code, or many.

One-time prod setup: Vercel dashboard → Storage → create a **Blob** store → connect to the project (adds
`BLOB_READ_WRITE_TOKEN`). **Required:** set `BUG_REPORT_READ_KEY` in the Vercel env — GET reads are
**fail-closed** (403 until the key is set) since reports contain child screenshots; once set, every GET must
pass `&key=<value>` (PRD-03). Settable from here: `vercel env add BUG_REPORT_READ_KEY production`.

```bash
# ALWAYS use curl, not WebFetch (large JSON). Local base: http://127.0.0.1:3001 (open; prod needs the key).
curl -s "https://preschool-learning-app.vercel.app/api/bug-report?list=10&expand=1&key=$BUG_REPORT_READ_KEY"
curl -s "https://preschool-learning-app.vercel.app/api/bug-report?id=R7K3F&key=$BUG_REPORT_READ_KEY"
curl -s -o /tmp/shot.jpg "<screenshotUrl from the response>"   # then Read the jpg
```

## Client logging is dev-only

`remoteConsole` is **OFF in production** (Audio v2 decision — no durable storage), so end users no longer
POST to `/api/log-error` and that endpoint receives ~no traffic. Server-side errors are recorded via
`lib/server-utils.ts` `logServerError` (Vercel function logs + absolute-URL POST). Force client logging on
with `?enable-console=true`.

```bash
curl -s "https://preschool-learning-app.vercel.app/api/log-error?limit=50&device=iPad&level=error"
# params: limit, level (error/warn/info/log), device, since (ISO date)
```

## Update banner

PRD-09: `useUpdateChecker` polls the deployed build; when a newer build is live `UpdateBanner` shows a
**dismissible** bottom-centre pill (no reload) and the apply-update is a **PIN-gated item in the
adult menu** — never a child-tappable reload button. Pairs with the network-only / `lazyWithReload`
recovery (`.claude/rules/pwa-and-device.md`).
