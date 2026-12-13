---
paths:
  - "lib/auth.ts"
  - "lib/auth-family-plugin.ts"
  - "lib/env.ts"
  - "lib/access-token.ts"
  - "lib/paid-guard.ts"
  - "lib/pin-hash.ts"
  - "lib/session.ts"
  - "api/auth/**"
  - "api/profiles.ts"
  - "api/progress.ts"
  - "src/services/authStore.ts"
  - "src/services/authSignIn.ts"
  - "src/services/googleSignIn.ts"
  - "src/services/pinVerifier.ts"
  - "src/services/profileStore.ts"
  - "src/services/progressStore.ts"
  - "src/services/progressSync.ts"
  - "src/services/profileDataSync.ts"
  - "api/profile-data.ts"
  - "lib/profile-data.ts"
  - "src/config/profileItems.ts"
  - "src/utils/storageReset.ts"
  - "src/services/redact.ts"
  - "src/config/progressSchema.ts"
  - "src/config/progressMerge.ts"
  - "src/config/pinPolicy.ts"
  - "src/config/avatars.ts"
  - "src/components/auth/**"
  - "src/contexts/AuthContext.tsx"
  - "src/contexts/authGatePolicy.ts"
---
# Accounts, PIN, Profiles & Progress Sync

Identity for a household. One adult **account** (Google or Apple OIDC), N **child profiles** (played,
never logged into), and a **device** that is enrolled once and trusted. The child never sees an auth
screen. Implemented from `plans/accounts/tmp-prd-accounts-01-auth-profiles-sync.md`.

## Shape

```
lib/env.ts          runtime()/baseURL()/allowlist  — the ONE place "where am I?" is decided
lib/auth.ts         the single better-auth instance (api/ AND dev-server.js import THIS object)
lib/auth-family-plugin.ts   our endpoints as a better-auth PLUGIN + our 5 tables' schema
lib/access-token.ts + lib/paid-guard.ts     the 15-min HS256 JWT that gates the PAID endpoints
lib/pin-hash.ts     HMAC(PIN_PEPPER, pin) → scrypt N=16384
src/config/pinPolicy.ts | progressSchema.ts | progressMerge.ts   PURE, shared by client AND server
src/services/        authStore · profileStore · progressStore · progressSync · pinVerifier · redact
src/components/auth/ AuthGate → LockScreen | ProfileGate → ProfilePicker | PinPad/PinDialog
```

`npm run auth:migrate` (dry run) / `-- --apply` owns the schema — better-auth's core tables and our
five (`childProfile`, `profileProgress`, `familyPin`, `pinAttempt`, `oauthFlow`). **Nothing runs it
automatically** — no CI, and Vercel's build command is just `npm run build`, so each tier is migrated
by hand. `npm run schema:check` asks both deployments whether their database matches the code they are
running and exits non-zero on drift; that detector exists because four columns once shipped to
production migrated only into staging, and sign-in was dead there for a day.
`scripts/auth-dev-session.mjs` mints a real allowlisted session so the bearer surface is curl-testable.

## Rules that are load-bearing

- **`AUTH_ALLOWED_EMAILS` is mandatory and fails CLOSED.** A hard gate without a closed signup list
  stops nobody from completing Google sign-in on the public URL and then *legitimately* burning Azure
  and Google credit. Enforced in `databaseHooks.user.create.before` — one hook, every sign-in method.
  **Since 2026-12-12 both tiers hold `*` = open sign-up** (owner decision: the list refused every
  outside family). Open is explicit; empty/unset still means nobody.
- **The paid endpoint requires the access JWT**, not a session. `/api/tts-azure` bills per character.
  `code: 'need_access_token'` on the 401 is what tells the client to
  mint-and-retry ONCE instead of signing the adult out. Prebaked narration under `/sounds/tts/` stays
  public — only the live Azure fallback is gated.
- **Bearer token, never a cookie** (`bearer` plugin, token in localStorage). An installed iOS PWA has
  its own storage jar, and with bearer transport an OAuth *redirect* has no response body the SPA can
  read — so the `flowId` handoff is structurally required, not a hedge.
- **The Google leg is our own cookie-free PKCE**, not better-auth's `/sign-in/social`. Verified with
  curl: that route answers `set-cookie: better-auth.state=…` *before any session exists*, so the cookie
  we distrust is load-bearing. The `flowId` is written into the app's OWN localStorage before
  navigating; the return URL carries only `#bl_auth=1` in the FRAGMENT. `location.assign`, never
  `window.open`.
- **THERE IS NO BIOMETRIC SIGN-IN, and that is a decision, not a gap.** Face ID / Touch ID shipped as
  WebAuthn passkeys and was removed whole on 2026-09-19 (owner: "way too early to have this in the
  app") — the `@better-auth/passkey` plugin, `@simplewebauthn/browser`, `passkeyClient.ts`, the lock
  screen button, the Sikkerhed rows, `webauthn()` in `lib/env.ts`, the `WEBAUTHN_RP_*` vars and the
  `passkey` table. `shellAuth.test.ts` greps `src/`, `lib/` and `api/` and fails if any of it returns,
  so re-adding it is a deliberate act. **Google (and Apple where configured) are the only ways in.**
- **Production is `boernelaering.dk` since 2026-08-07** (was `preschool-learning-app.vercel.app`, which
  still serves as a fallback). The switch is env-only — `BETTER_AUTH_URL` in Vercel production —
  because `baseURL()` checks `BETTER_AUTH_URL` first. A domain move needs, in this order: the new
  redirect URIs added in the Google console (BOTH paths — `/api/auth/family/oauth/callback` and
  `/api/auth/callback/google`), then the env var, then a **redeploy** (env never reaches a live
  deployment).
- **LOCAL DEV AND THE STAGING DEPLOYMENT SHARE A DATABASE BUT NOT `PIN_PEPPER`** — and the symptom is
  "the code is suddenly wrong on the other device", with no error anywhere. `familyPin` is ONE row;
  whichever side wrote it last is the only side that can verify it, because `verifyPin` catches every
  throw and returns **false**, so a pepper mismatch is indistinguishable from a wrong PIN. Measured
  2026-09-19 by brute-forcing the stored hash against `.env.local`'s pepper: the row set from
  TestFlight matched no 4-digit code at all. Rotated to one shared value that day (both `.env.local`
  and the staging project, then a redeploy — env never reaches a live deployment). **If it drifts
  again, rotating is the only repair: a SENSITIVE Vercel variable reads back as an empty string, so
  the deployed pepper can never be copied out.**
- **A forgotten PIN is recoverable, and the door must not sit behind the lock.** `pin/set` accepts no
  `currentPin` when the session is under 15 minutes old (`sessionAllowsPinReset`, checked BEFORE the
  lockout so it can rescue someone already locked out). The pad's "Jeg har glemt koden" re-runs Google
  sign-in **in place** — never "log ud og log ind igen", because every `signOut()` lives in the Konto
  pane behind `requirePin('adultMenu')`, i.e. behind the gate the forgotten PIN just closed. Guarded
  by `lib/pinRecovery.test.ts`. For most of the accounts release the copy promised this and nothing
  implemented it; the test that matched the SENTENCE stayed green the whole time.
- **The PIN lockout is checked BEFORE the hash is compared**, so a CORRECT PIN inside a lock window is
  still refused. `pinAttempt` lives in Postgres precisely because `lib/server-utils.ts`'s `rateLimit()`
  is a per-instance in-memory Map. Don't "optimise" either away — for a 10 000-value keyspace the pepper
  and the persisted lockout are the only real controls.
- **The local PIN verifier is cached ONLY after a successful ONLINE verify on that device**, and dropped
  when `/family/status` reports a newer `pinUpdatedAt` (else a PIN changed on the iPhone is honoured on
  the iPad forever) and on sign-out.
- **`requirePin(reason)` is ONE table** — `pinVerifierFor`, now in the PURE `src/config/pinReasons.ts`
  and re-exported from `AuthContext` so every call site is unchanged. It moved out of the `.tsx` so a
  plain-Node test can read it: `src/config/adultSettingsIa.test.ts` asserts every account-scoped
  destructive SETTING resolves to the server verifier, and a test that re-declared the server set
  itself would pass vacuously. Local authorises anything whose blast radius is this device's local
  state; SERVER is required whenever the outcome is a credential, a spend, or an account-scoped
  mutation.
- **Never add request-body capture to diagnostics.** The PIN travels in a POST body. `redact.ts` keeps a
  registry of live secret strings (caught by identity, not pattern); `sanitizeUrl` strips the whole
  query+fragment on `/api/auth`. Auth surfaces carry `data-bl-redact`, `screenshotService` removes
  those nodes, the ⚙️ corner tap is inert while an auth dialog is open, and `PinPad` renders dots.
- **CLEAN SHEET, no migration.** The owner chose to reset all progress at the accounts release, so
  there is deliberately NO v3→v4 migration and no legacy-adoption flow. A non-v4 blob normalises to
  `null` and the child starts fresh; `src/utils/storageReset.ts` sweeps the pre-accounts keys, the
  cached roster and the cached local PIN verifier ONCE per device (marker-guarded, same shape as
  `swCleanup`). Sweeping the roster + verifier is not cosmetic: without it a device keeps offering
  stale child profiles and keeps honouring a PIN the server no longer has. Nothing is ever
  pre-added — an account with no children gets the mandatory create dialog.
- **The OAuth callback answers with a 302, never a page that scripts itself.** `vercel.json`'s `/(.*)`
  header rule applies `script-src 'self'` to EVERY path, API routes included (`curl -I` the deployed
  callback to see it). The callback used to hand back via an inline
  `<script>location.replace('/#bl_auth=1')</script>`, and W11's CSP shipped *after* it — so the automatic
  return silently died and the adult had to notice the link and tap it. No error, no log, and only
  reachable through a real Google sign-in. A 302 from inside a `createAuthEndpoint` handler passes
  through better-auth's router untouched (verified with curl). Guarded by `lib/server-html-csp.test.ts`:
  no server-generated HTML may contain a `<script>` tag.
- **Sign-out is a SUBSCRIPTION, not a call at the buttons.** `authStore.clearLocal()` fires
  `signOutListeners`, and `profileStore` registers `signOut()` there at module scope. That covers the
  path no component can intercept — a 401 on a background validate — and it is why the child gets
  detached and the cached roster dropped at all. Before it, signing out left `progressStore` attached to
  the previous adult's child and the roster on disk, so the next adult briefly played as that child.
  `authStore` cannot call `profileStore` (the import points the other way); keep it a subscription.
  `AuthGate` deliberately does NOT detach when the gate blocks — `<App />` is unmounted there, so no game
  exists to write anything.
- **What sits ABOVE the gate runs before login, so app-wide side effects must be GATE-REPORTED, not
  route-inferred.** `AppThemeProvider` is above `AuthGate` in `main.tsx` and it starts the music bed;
  the lock screen lives at `/`, which is a menu path, so the bed played over the login screen and
  through the whole Google round trip while being perfectly correct about the route. `AuthGate` and
  `ProfileGate` therefore call `musicClient.setGateBlocking(...)` — the gate is the only thing that
  knows. Anything else a pre-gate provider can kick off (audio, sync, timers) needs the same shape;
  `authUiOpen` covers the *overlay* question, not this one.
- **And the inverse: what sits BELOW the gate does not EXIST before login.** `AuthGate` renders
  `LockScreen` *instead of* its children, so anything mounted inside `<App />` is absent from the one
  screen an adult sees while signing in. The backend badge shipped that way — invisible at exactly the
  moment you most want to know which backend you are handing credentials to — and moved to `main.tsx`,
  above the gate (guarded in `backendTarget.test.ts`). Guest auto-play hides this: most cold launches
  render the app, so the gap only appears after an explicit sign-out.
- **"HVEM SPILLER?" ON EVERY COLD START, at MORE THAN ONE child** (Børn picker PRD-01, owner
  2026-09-05). One child still boots straight in — that is what keeps "the child never sees a login
  screen" true — so the boundary in `profileGatePolicy` is `> 1`. `hydrate` deliberately no longer
  consults the stored `bornelaering-active-profile` pointer: honouring it meant a family met the picker
  exactly ONCE, on that device's first launch, and every launch after silently resumed as whoever
  played last, so the second child could only start a session through the PIN-gated adult menu. The
  pointer is still WRITTEN (a later "sidst spillet" marker wants it); there is no `readPointer` any
  more, and adding one back at boot re-introduces the defect.
  **COLD START ONLY.** Nothing on a resume path may raise it — a picker over a live game loses the
  round. What guarantees that is `hydrate`'s `already` guard, not a check inside the component.
  **With 2+ children the store is INERT behind the picker**, so the app underneath renders the default
  skin (`themeId` is per-child) until a tile is tapped; the picker is full-screen at `AUTH_Z` so nothing
  shows. Do not "fix" it by pre-attaching a guess — that is a write to the wrong book waiting to happen.
  **The picker PICKS.** Its "Tilføj et barn" button is deleted: it opened `CreateProfileDialog` with no
  gate of any kind, so a child at that screen could add children to the account. Creating one now
  happens only behind the parental gate (`Indstillinger` → `Konto` → `Børn`) or through the MANDATORY
  first-run dialog, which is a different surface and must stay un-gated — it is the only way into an
  account with no children, and a brand-new account may have no PIN yet.
  **`?devkids=<n>`** is how any of this is driveable: `?nogate=1` attaches ONE stand-in child, which is
  what keeps every existing screenshot recipe from meeting a picker it never asked for.
- **"No children" and "we haven't asked yet" are different states.** `AccountState.rosterSettled` is true
  only once a roster refresh has ANSWERED (either way), and `contexts/profileGatePolicy.ts` — pure, like
  `authGatePolicy` — is what decides between nothing / the picker / the mandatory create dialog. Reading
  `profiles.length === 0` directly raised the UN-DISMISSIBLE create dialog for the length of every cold
  boot's `/api/profiles` round trip, and since `storageReset` wipes the cached roster once per device,
  that was the accounts release's first impression on any account whose children were made elsewhere.
- **The resume path is throttled, and publishing is change-gated.** `visibilitychange:visible` fires on
  every iPad app switch. `validate()` dedupes in-flight callers and skips a verdict that is still fresh;
  `refreshStatus()` is throttled independently and takes `force` (pass it after a PIN set or a new
  session — the mandatory PIN nag hangs off that answer); `persist()` throttles timestamp-only
  writes; and `publish()` drops a notify whose snapshot is materially unchanged, since `AuthProvider`
  sits above `<App />` and every publish re-renders the whole app.
- **Logging out lives in the Konto pane's destructive strip, and the lock phase is UNREACHABLE.** The owner
  chose a plain "Log ud" over a "Lås appen" action, so `authStore.lock()` has no caller and
  `phase: 'locked'` — LockScreen's "Velkommen tilbage" branch, "Brug kode i stedet", and
  `pinVerifierFor('unlockSession')`, the one row that depends on connectivity — is dead by decision, not
  by accident. The machinery stays for a future idle auto-lock (`authGatePolicy` reserves
  `idleSinceMs`); do not read that branch as live. **"Log ud" and "Log ud alle steder" take NO PIN**
  (owner, 2026-08-09): both are account-scoped and destructive but REVERSIBLE and destroy nothing, the
  adult already passed the parental gate to reach the pane, and the confirm names the account — so a PIN
  asked the same question twice. They declare `verify: { kind: 'confirm' }`, and
  `adultSettingsIa.test.ts` pins that exemption to exactly those two ids, so it cannot spread to a
  credential change or to account deletion. What the PIN silently ALSO bought was proof the device was
  online (a server verify) at the moment of signing out; that is now stated where it belongs — the
  confirm warns when `status.dirty` or the sync is offline instead of promising "al fremgang er gemt"
  and hoping. It still confirms first because the consequence lands on the CHILD, and still pushes
  progress before clearing the token. `pinVerifierFor('revokeSessions')` consequently has **no caller** —
  kept, like `lock()`, for the next account-scoped mutation; do not read it as live. Account deletion
  sits beside them in the same strip and keeps both its typed word and its PIN pad (Settings PRD-01
  gathered them; "Login og sikkerhed" as a separate panel is gone).
- **Auth overlay stacking lives in `src/components/auth/authOverlayZ.ts`.** The lock screen and the
  profile picker are hand-rolled `fixed` boxes at ~10 000; a MUI `<Dialog>` defaults to **1300**. So a
  dialog opened FROM one of them mounts *underneath* it — live, interactive and invisible, which is a
  dead button with no error anywhere. That is why the lock screen's "Brug kode i stedet" never worked and
  why the picker's "Tilføj et barn" was hidden (both measured with `elementFromPoint` at the surface's
  centre, before and after — that button has since been deleted outright, see above). Never write a
  z-index literal in that directory.
  **A PIN surface can also live OUTSIDE that directory** — the account-deletion pad sits in the adult
  settings tree, where it and the settings Dialog were both at MUI's 1300 and the pad won only by DOM
  order. `authOverlayZ.test.ts` therefore sweeps all of `src/` for a `<PinPad>` inside a `<Dialog>`
  without `zIndex: AUTH_Z.pin`, **with comments stripped first**: a prose mention of the constant in the
  "why" comment above the fix satisfied a plain `includes()` and kept the guard green after the fix
  itself had been removed.
- **The DEV bypass attaches a stand-in child** (`DEV_PROFILE`, id `dev-local`, in `profileStore`).
  `?nogate=1` has no account and never will, so without it `progressStore` stays inert — `?rewards=n`
  awaits `whenAttached()` forever and the mandatory create dialog covers every screenshot recipe. It is
  never written to the roster cache, and `progressSync` already refuses to sync under the bypass.
- **better-auth ANSWERS with its errors; it does not throw them, and it rewrites the ones it forwards.**
  Two separate traps, both of which shipped as "handled" code that could never run:
  `asResponse: true` makes better-call **return** an `APIError` converted to a Response
  (`dist/endpoint.mjs`), so a `try/catch` around `signInSocial` is dead — read `res.status` and the JSON
  body instead. And the allowlist hook's `FORBIDDEN` never arrives as one: `handleOAuthUserInfo` reduces
  it to `{ error: <message> }` and `sign-in.mjs` re-throws `APIError.from("UNAUTHORIZED", { message,
  code: "OAUTH_LINK_ERROR" })`, so **the status and the code are both discarded and only the MESSAGE
  survives**. `ALLOWLIST_REFUSED_MESSAGE` is therefore a contract shared by the hook and
  `classifySignInFailure`, not copy. Consequence to remember: every distinct OAuth failure looked
  identical for weeks, and the refusal copy was unreachable — twice, because the first fix only addressed
  the first trap.
- **Apple's expected `aud` is `audience` OR `appBundleIdentifier`, never both.** better-auth resolves
  `options.audience?.length ? options.audience : options.appBundleIdentifier ? … : options.clientId`, so
  a bundle id **replaces** the Services ID. Our web token carries the Services ID, so setting
  `APPLE_BUNDLE_ID` alone made every Apple sign-in fail verification — silently, for the life of the
  feature. Always set an explicit `audience` array.
- **A failed OAuth callback must STAMP the flow row** (`failureCode`/`failureMessage`/`failedAt`), or it
  is byte-identical to a flow still on the consent screen and `/oauth/claim` answers `pending` to a
  corpse. The client's poll counts its give-up window in **foreground time with a per-sample cap**,
  because iOS freezes the webview behind `SFSafariViewController` and a wall-clock window discards a flow
  the server would still honour. Claim first, evaluate the window second.
- **The shell cannot be handed back with a URL the web uses.** `/#bl_auth=1` boots the whole web app
  inside the sheet; `<a href="/">` navigates the sheet. `/oauth/start` records `client`
  (`web`/`shell`/`shell-scheme`) and the callback answers accordingly. `shell-scheme` is a **capability**
  the client claims only after registering `appUrlOpen` — the scheme itself comes from a tier-keyed table
  on the server, never from the request.
- **A fake OIDC provider exists for local drives** (`lib/fake-oidc.ts`, `AUTH_FAKE_PROVIDER=1`), gated on
  the flag + runtime + tier and refused at four doors. `.claude/skills/ui-screenshot/oauth-probe.mjs`
  drives every branch; budget one full run per 10 minutes against `/oauth/start`'s rate limit. It is what
  found the `OAUTH_LINK_ERROR` rewrap above, so reach for it before reasoning about a sign-in branch.
- **`set-auth-token` is the SIGNED cookie value** (`<rawToken>.<hmac>`), NOT `session.token`.
  `internalAdapter.findSession()` takes the RAW token, so the OAuth claim must split on `.` first —
  looking the signed value up returns null and bounces the adult back to the lock screen *after* a
  successful Google sign-in. The bearer plugin accepts EITHER form on the way IN, which is why a token
  handed straight to the client always worked. Guarded by
  `node --env-file=.env.local scripts/auth-probe-claim.mjs`, which parks the signed shape a real
  callback produces — seeding a RAW token is precisely how this hid behind a green test.

## Sign in with Apple — required, and shaped differently from Google

**App Store Guideline 4.8** wants a second login option collecting no more than name + email and
letting the address stay private, whenever a third-party service sets up the primary account.
Google-only was a submission risk *and* a dead end for an adult without a Google account. Apple rides the same
cookie-free flow; only these differ:

- **Apple POSTs.** `response_mode=form_post` is mandatory once any scope is requested, so it gets its
  own `method: 'POST'` callback path (register that exact URL in the developer portal). Everything
  after the code — state lookup, replay refusal, pre-flight state invalidation, exchange,
  `signInSocial({ idToken })`, parking — is shared in `completeOauthCallback`, and the **provider is
  read off the stored flow row, never off the request**, so a caller can't choose the token endpoint.
- **The client secret is a JWT we sign** (`lib/apple-client-secret.ts`), not a stored string, and it
  expires. `crypto.sign` defaults to **DER**, which is a valid ECDSA signature and an invalid JWS —
  `dsaEncoding: 'ieee-p1363'` is what makes it a 64-byte `r‖s`. `sub` is the **Services ID**, `iss` the
  Team ID. Every one of those mistakes returns the same `invalid_client`, which reads like a wrong key.
- **`appleUsable()` is the single gate** — configured *and* the key actually signs. `apple().enabled`
  only means four env vars are non-empty; a malformed `.p8` passes it and dies at the exchange with
  the adult blaming their Apple ID. The provider config is also built in a try/catch at module init,
  because `createPrivateKey` throwing there would take down **every** auth route, not just Apple.
- **Hide My Email** mints an `@privaterelay.appleid.com` address — refused by any list but `*`.

**`/family/status` cannot answer "which sign-up buttons exist"** — it is session-gated, and the adult
who needs that answer has no session. Gating the Apple button on `info.methods` hid it on the only two
surfaces that create an account. The unauthenticated **`/family/providers`** + `signUpProviders.ts`
is that answer, and it **fails toward `['google']`**: a missing button, never one that cannot work.

## Guest play (no account), and the effect-order trap it exposed

App Store Guideline 5.1.1(v) requires the app to open playable without a login, so `authGatePolicy` has
a **`guest`** phase (full play, `canCallPaidApis: false`) and `profileStore` attaches a fixed local child
`local-guest`. Cheap only because `progressStore` was already inert-until-`attach()`: guest is a new
CALLER, not a second progress path, and `canSync()` already requires a session token so no sync branch
was needed. Device-scoped flags in `utils/guestMode.ts`.

- **`canCallPaidApis: false` is the same control as `AUTH_ALLOWED_EMAILS`, not caution.**
  `/api/tts-azure` bills per character. A guest costing nothing is what makes
  an open guest path safe to ship at all.
- **Auto-guest is decided in `authStore`'s CONSTRUCTOR, not `boot()`** — `boot()` runs from an effect,
  i.e. after first paint, so deciding there flashes the lock screen on a brand-new install.
- **React runs a CHILD's effect before its PARENT's**, and `AuthGate.GateBody`
  (`profileStore.hydrate`) is a child of `AuthProvider` (`authStore.boot()`). Harmless while a
  session-less device started `signedOut` — the gate blocked and `hydrate` early-returned. Auto-guest
  unblocks the gate on the FIRST render, so hydrate now runs BEFORE boot: `isDevBypass()` was still
  false and `?nogate=1` silently attached the guest child instead of `DEV_PROFILE`, with every headless
  recipe still passing. **Anything `hydrate` reads must be set at construction, never in `boot()`.**
- **A guest has no PIN**, so `requirePin` routes to the local verifier, finds nothing cached (it is only
  written after an ONLINE verify), falls through to a server with no account — and locks the adult out
  of "Indstillinger" entirely. The account-less gate is an arithmetic challenge
  (`src/config/guestAdultGate.ts`), which is also what Apple means by a parental gate.

## progressStore is INERT until a profile is attached

The store hydrates at module-import time, before React, the router or the gate — so it cannot know
whose data it holds. It therefore starts inert and **`profileStore` is the ONLY caller of
`attach`/`detach`**. Consequences a future change must respect:

- `getSnapshot()` returns a **frozen module constant** while detached. A fresh object per call is an
  infinite `useSyncExternalStore` loop.
- Every mutator no-ops while detached, and `grantTaskXp` returns a zero-effect result of the same SHAPE
  (a caller mid-teardown must not crash).
- `attach()` is a **pure read** and **idempotent** (StrictMode double-invokes effects).
- The debounced write **binds its payload to its key at schedule time**. Flushing before a profile swap
  is necessary but not sufficient; this is what makes a cross-child write impossible.
- Anything running before the gate opens must `await progressStore.whenAttached()` (e.g. the
  `?rewards=n` harness), or it silently no-ops.

## The `avatarEmoji` column does NOT hold an emoji

It holds an **avatar id** (`'fox'`) from the closed set in `src/config/avatars.ts` — the app ships no
emoji (CLAUDE.md), so the child avatars became baked art in `src/assets/avatars/`. The COLUMN kept its
old name deliberately: renaming it means a migration against the owner's live DB for zero behavioural
gain, so the id↔column mapping lives only in `publicShape`/`cleanAvatar` in `api/profiles.ts` (mirrored
in `dev-server.js`). Expect the name to lie; don't "fix" it by writing a glyph back.

- `src/config/avatars.ts` is PURE and Node-importable precisely so the client, `api/profiles.ts` and
  `dev-server.js` validate against ONE list. Its legacy glyph→id table is written as `\u{…}` escapes so
  the file itself stays emoji-free.
- **`cleanAvatar` is an ALLOW-LIST, and its old rule was the exact opposite.** It used to reject ASCII
  letters/digits on the grounds that "an avatar is a pictograph" — backwards once avatars ARE ascii ids.
  It still accepts a known legacy glyph (so a client running older JS mid-deploy isn't rejected) but
  refuses an unrecognised one rather than defaulting.
- Reads normalise through `normalizeAvatarId`, so a row written before the swap still resolves. Writes
  only ever store an id.

## The v4 document and the merge

Persisted form (`src/config/progressSchema.ts`, schema **v4**) is a composition of CRDTs; the in-memory
read model is derived from it and is **byte-identical to the pre-accounts shape**, which is why no consumer changed
(the design's acceptance test was "StickerAlbum.tsx needs zero edits").

- **XP/slots/bloom are a per-device G-Counter ledger.** A `max()` on totals doesn't merely under-count —
  it ERASES rewards another device already handed over. Two iPads at 200 XP each must yield 400 XP and
  10 slots.
- **Membership is re-derived from slots HANDED OVER, never from the level.** `collectedFromLevel(level)`
  is the debt ceiling; the gap between it and `grantedSlots` IS the pending ceremony.
- **`sync.epoch` is how `resetAll()` survives a merge.** No monotone join can express a deletion, so a
  differing epoch means the higher one wins WHOLESALE.
- **`seenThroughSlot`, not a `newIds` array** — a set union would resurrect dismissed "nyt!" badges.
- **`perGame` and `totals` left the document** with the round (Endless Play PRD-01 W3), so the "merge
  counters with `max`, never `sum`" rule has nothing left to govern — but keep the reason: the merge
  runs on every sync, so summing anything is non-idempotent and the numbers explode. A rolling deploy is
  safe (an old client's extra keys are simply dropped) and **`SCHEMA_VERSION` stayed 4 on purpose**:
  there is no migration path, so a bump would wipe every child's book on update.
- The merge's idempotence/commutativity/associativity tests are the **licence** for calling
  `applyRemote()` mid-round and mid-ceremony with no lock. If they regress, that guarantee is gone.
- `progressMerge.ts` + `progressSchema.ts` must stay free of `window`, `Date.now()` and `crypto`:
  `api/progress.ts` imports them directly so there is ONE merge implementation. `tsconfig.server.json`
  has no `DOM` in `lib`, which enforces this mechanically.
- **`markSynced` must not bump `rev`**, or the profile is permanently dirty and push-loops.
- The unload push uses `fetch(..., { keepalive: true })`, **not `sendBeacon`** — a beacon cannot set
  headers, so it cannot carry the bearer token. Either way it must not advance `syncedRev`.

## The side store: Krea pieces, the practice ledger, newSeen (accounts PRD-03)

Signed-in only, OUTSIDE the v4 document: table `profileItem`, `/api/profile-data`, client
`profileDataSync`. Every rule is the pure `config/profileItems.ts` (`planPut` is the whole PUT decision),
shared by server, dev mirror and client. Krea is LWW per piece; the ledger (per-entry max, never a sum)
and newSeen (union) are JOINS — fetched when the server's `savedAt` moves past the one last merged, so
**a join that changes the stored copy must advance `savedAt`**, or a same-millisecond write is invisible.
- **No interval.** It rides `progressSync`'s wake-ups (`afterCycle`); the ONE extra trigger is a Krea
  save arming a ≤1/min push (Krea earns no XP, so nothing else would push a build).
- **Guests write nothing**: tombstones, sync books and the pending reset are gated on a sync policy
  `profileDataSync` sets. Budget eviction never tombstones; a remote piece only evicts ACKED pieces.
- **Reset**: `resetAll` records `pendingReset`; the next push sends `meta/reset` first; rows older are
  dropped server-side and on every device that pulls it. The epoch can't reach these rows.
- **A missing table is 503 `not_migrated`, never a 500**, and the child-delete cleanup runs after the
  soft delete — so code may deploy before a tier is migrated. `/api/schema-health` shows the gap.

## Verifying

- `npm test` — the pure modules, the merge algebra, the store surgery, and the auth guards:
  `authSignOut.test.ts` (detach on both sign-out paths, roster settling, resume throttling),
  `profileGatePolicy.test.ts`, `authOverlayZ.test.ts`, `lib/server-html-csp.test.ts`. The
  client-side auth graph is Node-importable — keep its relative imports explicitly extensioned and
  `import.meta.env?.` optional, or the suite stops loading. **Which extension differs by half:** the
  client/test graph uses `.ts`; `lib/**` and `api/**` use `.js`, because Vercel ships the compiled
  sibling (`.claude/rules/api-endpoints.md`). Getting that backwards is not a test failure — it is a
  silent production-only 500 across every accounts endpoint, which is exactly how they shipped.
- **A dead auth surface fails no test and throws no error.** Two shipped ones were only found by
  hit-testing: `document.elementFromPoint(centre of the element)` must return that element, not the
  overlay above it. Use that, not a screenshot — an obscured dialog simply isn't drawn, so the picture
  looks fine.
- **Never verify against the shared Neon DB.** It is the owner's REAL account: test rows land in his
  play-test. Two child profiles and a test PIN reached him that way. Use a scratch account, or wipe
  immediately afterwards (`scripts/auth-dev-session.mjs` creates; deleting the `user` row cascades).
  **`auth-dev-session.mjs`'s own "LOCAL DEV ONLY" banner does not protect you** — its guard is
  `runtime() !== 'dev'`, which checks where the CODE runs, not which database it points at, and
  `.env.local` holds the PRODUCTION Neon URL. So it reads as safe while minting a real year-long
  session on the owner's account (that is exactly how one got minted just for screenshots). For a
  screenshot use `?nogate=1`, which attaches a stand-in child and touches nothing.
- **Before deleting anything in that DB, re-derive the identifier FROM the DB** rather than trusting an
  id you remember from earlier in the session. A scoped query returning zero rows can mean *wrong
  scope*, not *already clean* — a stale user id read as "nothing to revoke" when the row had simply
  been recreated under a new id. List the table first, confirm the row is the one you mean, then act.
- `curl http://127.0.0.1:3001` per `.claude/rules/api-endpoints.md`. **Restart the dev-server after
  editing anything under `lib/`** — a stale instance 404s every auth route while its banner looks
  healthy. Emoji passed through curl on Git Bash arrive mangled; create profiles from the browser.
- `ui-screenshot` with `?nogate=1` (⇒ no-auth) for every recipe.
  `import()` inside `--eval` gets a DIFFERENT module instance than the app (Vite HMR URLs), so drive the
  real path or use the `window.__auth` / `__profiles` / `__progress` / `__sync` DEV handles.
- **The real risks only show on the iPad**: the iOS gesture rule, the installed-PWA OAuth hop, and
  whether the in-app browser hands control back (the polling recovery is what's really under test).
