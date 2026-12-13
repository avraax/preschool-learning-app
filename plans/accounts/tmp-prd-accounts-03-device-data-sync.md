# Accounts PRD-03 — sync the device-only data: Krea pieces, the practice ledger, newSeen

**Authored 2026-12-13. NOT implemented.**

**Supersedes:**
- Practice Loop PRD-01 **D2** ("device-local, its own key, never in the synced document"). The ledger
  now syncs, but it still stays OUT of the v4 document. It uses the "door out" its own header recorded:
  per-key LWW (`max(misses)`, `max(lastSeenAt)`), never a G-Counter.
- The `newSeen.ts` header ("a second iPad shows the stars again; accepted").
- The 2026-12-12 Krea persistence decision ("kept on the device … never sent — not even with an
  account", `kreaSession.ts` header, `legalContent.ts`, `.claude/rules/games-krea.md`). It survives
  **unchanged for guests**: a guest never syncs anything.

**Survives unchanged:**
- The v4 progress document, its merge, `api/progress.ts` and the 128K cap (`PROGRESS_MAX_BLOB_CHARS`).
- `kreaSession`'s local design: key shape, the 1M-char local budget, the flushing debounce, and the
  guest→first-child adoption (`cca583a`).

## §1 Why

The owner wants a signed-in child's play to follow them, every part of it. Today three stores never
leave the iPad:
- `kreaSession`: unfinished drawings, bead plates and block builds. This is the one that hurts: a
  Byggeklodser build can be an hour of work.
- `practiceLedger`: which letters and numbers the child misses.
- `newSeen`: which "new" games the child has opened.

A second device, or a reinstall, starts those from zero even though the account exists.

The v4 document can't carry them:
- Krea alone may hold ~1M chars per child locally. The progress document is capped at 128K
  ("Apple ID-login", who owns `api/progress.ts`, confirmed this on 2026-12-13).
- The ledger and newSeen were kept out of the v4 merge on purpose (Practice Loop D2), and that reason
  still stands.

## §2 Decisions — do not re-litigate

The owner set the goal (2026-12-13, via the orchestrator): "when signed in, Krea pieces must sync to the
server too, and so must ALL game progress". The planner decided the rest. Where a decision has a
product edge, it says so; the owner may still override it here, in place.

- **D1 One generic side store, not three endpoints.** New table `profileItem` + endpoint
  `/api/profile-data`. Each row is one item of one kind for one child:
  - `krea`, key = `<gameId>:<itemId>`
  - `practice`, key = `ledger`
  - `newSeen`, key = `seen`
  - `meta`, key = `reset` (see D5)
- **D2 Neon, not Vercel Blob.** Reasons:
  - Blob Hobby allows ~2k advanced operations (puts) per month across ALL users, which per-piece
    uploads would exhaust in days.
  - Neon already has an EU residency row.
  - Neon cascades from `user` for free.
  - Postgres TOAST compresses large text values automatically, and stroke/block JSON compresses well.
- **D3 Last-write-wins per row, by the client's save time** (`savedAt`, the base36 timestamp
  `kreaSession` already writes). The server clamps a future `savedAt` to its own now + 60 s.
  - Product edge, accepted: if two iPads edit the SAME piece, the newer one wins and the older
    version of that piece is gone. Different pieces never interfere.
  - The ledger row is merged per entry (`max` of each field), and newSeen as a set union. Neither is
    plain LWW, because each device holds part of the truth.
- **D4 Cheap on Neon.** Neon moved from Free to **Launch** on 2026-12-13 (a32699d), which bills
  $0.106 per CU-hour plus storage and never suspends. A runaway now costs dollars rather than an
  outage, so this is economy, not survival.
  - Should add no new timers that wake the database. Side data is pushed in the SAME wake-up as a
    progress sync (`progressSync`'s 8 s commit debounce, pagehide, attach, the 5-minute poll), and only
    rows whose `savedAt` changed since the last ack. A separate timer is acceptable if a stage
    genuinely needs one; say so and count its requests in §7.
  - The pull is a manifest first (`key, savedAt` only); bodies are fetched only for rows that are newer
    than local.
  - One request may carry many rows.
- **D5 Deletion is real.**
  - "Nyt papir" / clearItem writes a tombstone (`value: null`). Tombstones older than 30 days are
    pruned on write.
  - `resetAll` writes a `meta/reset` row with `resetAt`. The server and every client ignore and delete
    rows with `savedAt < resetAt`. This is how an offline device can't resurrect a reset child's pieces.
  - A child's soft delete hard-deletes that child's `profileItem` rows in the same request. Account
    deletion cascades through `childProfile` → `profileItem`.
- **D6 Caps.**
  - 300K chars per row; a bigger piece stays local-only and is never refused noisily.
  - 1M chars per child: the server refuses a write that would exceed it (413 with the current
    usage), and the client then stops pushing its oldest pieces.
  - The server never evicts, and local eviction never tombstones: eviction is storage pressure, not
    the child's intent.
  - Rate limit: 120 requests per minute keyed on `session.userId`.
- **D7 Guests never sync.** Nothing changes for a guest; adoption onto the first child (cca583a) runs
  before the first push, so the adopted pieces simply sync as the child's.
- **D8 Privacy text changes** (W5): Krea pieces, the practice ledger and newSeen are named under "Hvad
  der sendes ud af enheden" for signed-in families. The guest wording keeps "bliver på enheden". The
  owner reviews the Danish before W5 ships.

## §3 What changes in code

| File | Change | |
|---|---|---|
| `lib/auth-family-plugin.ts` | `familySchema.profileItem`: `profileId` (ref `childProfile`, cascade, index), `kind`, `key`, `value` (text, nullable = tombstone), `savedAt` (bigint ms), `size`, `updatedAt`; unique (`profileId`,`kind`,`key`) — check what the adapter can express; if it can't do a composite unique, store `itemKey = kind + '/' + key` unique per profile | edited |
| `api/profile-data.ts` | GET `?profileId=&manifest=1` → `[{kind,key,savedAt,size}]`; GET `?profileId=&keys=` → bodies; PUT `{profileId, rows:[{kind,key,value,savedAt}]}` → per-row LWW upsert, returns acks + refused; ownership + `deletedAt` check exactly as `api/progress.ts`; caps D6; `meta/reset` handling D5 | **new** |
| `dev-server.js` | mirror of `/api/profile-data`, same pure module | edited |
| `src/config/profileItems.ts` | PURE, Node-importable: row validation, caps, `lwwPick`, `mergeLedger` (per-entry max), `mergeSeen` (union), reset filtering — imported by the endpoint, the dev mirror and the client (one implementation, the `progressMerge` precedent) | **new** |
| `api/profiles.ts` (+ mirror) | DELETE also deletes that child's `profileItem` rows | edited |
| `src/services/kreaSession.ts` | `dirtySince(ack)` / `rows()` export, tombstone on clearItem (pending-delete set), `applyRemote(rows)` that writes only if remote `savedAt` > local and fits the budget, `resetAt` respected | edited |
| `src/services/practiceLedger.ts`, `newSeen.ts` | `export/applyRemote` with the D3 merges; their "why NOT synced" headers rewritten to point here | edited |
| `src/services/profileDataSync.ts` | the client half: piggybacks on `progressSync` (subscribe to its sync cycle, don't add timers), manifest pull on attach, batched push, keepalive on pagehide under the 50K unload limit | **new** |
| `src/services/progressSync.ts` | one hook after each cycle that calls `profileDataSync.cycle(reason)` | edited |
| `src/services/progressStore.ts` | `resetAll` → `kreaSession` / ledger / newSeen write the `meta/reset` row | edited |
| `lib/serverImports.test.ts` | covers the new endpoint's `.js` specifiers (transitive) | edited |
| `src/config/legalContent.ts`, `docs/app-store/policy-verification.md`, `.claude/rules/games-krea.md`, `.claude/rules/auth.md` | D8 text; residency row "Krea/ledger/newSeen sync: Neon eu-central-1"; rules updated | edited |
| `scripts/auth-migrate.mjs` | nothing — the new table rides the existing migration; run dry-run on STAGING only | — |

## §4 The traps — read before writing any of it

- **`.js` specifiers, transitively.** `api/profile-data.ts` imports `src/config/profileItems.ts`, so
  that file and everything it imports carry `.js`, or production 500s with `ERR_MODULE_NOT_FOUND` while
  dev is green (`api-endpoints.md`). Run the plain-node entry after editing.
- **Every new `api/*.ts` needs its `dev-server.js` mirror** and the `isAllowedOrigin` + `requireSession`
  + `rateLimit(subject: session.userId)` triple, in that order, like `api/progress.ts`.
- **A soft-deleted child is "gone"**: check `profile.deletedAt` on every request, and delete its rows on
  the soft delete. Otherwise a deleted child's drawings outlive them until account deletion.
- **`savedAt` is the device clock.** Clamp the future on the server; never trust it for anything but
  ordering between copies of one row.
- **Applying a remote piece while its game is open**: `kreaSession.load` runs at mount, so a piece that
  lands later shows on the next open. Never write a remote piece over a key with a PENDING local write
  (the local one is newer by construction). Test: open a game, receive a remote row for it, place a
  bead → the bead's version wins.
- **Local budget vs remote pieces.** A second device may have less room. Pull newest-first, stop at the
  budget, and never let `applyRemote` evict a LOCAL piece that has unpushed changes.
- **Eviction must not tombstone** (D6). Only clearItem, resetAll and child deletion do.
- **Reset resurrection.** An offline iPad still holds the pre-reset pieces. Without `meta/reset` they
  come back on its next push. The server must drop incoming rows with `savedAt < resetAt`, and the
  client must drop local ones when it pulls a newer `resetAt`.
- **The adoption order.** `ProfileGate` adopts guest pieces BEFORE `selectProfile`, so the first
  `attach` already sees them as the child's. Keep the first push after that.
- **Unload push**: `keepalive` bodies are capped at ~64 KB per page by browsers. Push only small dirty
  rows on pagehide and leave big pieces to the next attach (the `UNLOAD_PAYLOAD_LIMIT` precedent).
- **Never test against production's Neon.** Local dev is the staging tier (`.env.local` →
  `bl-staging`). Run `auth:migrate` dry-run first, then `--apply` on staging only. Production's migration
  is an owner-approved step at release.
- **Neon cost (Launch, billed per CU-hour since 2026-12-13)**: avoid a new `setInterval` (D4). Count the requests a 20-minute play session makes, before and
  after, and put the number in §7's results.

## §5 What must NOT change

- The v4 progress document, `mergeProgress`, the G-Counter and the 128K cap. Nothing here goes into
  the progress document.
- Guest play stays fully local, and the app stays fully playable with every endpoint down (local-first,
  D6 of accounts PRD-01).
- Practice stays a scheduling hint, never adaptive difficulty (`practiceWeights.ts` guard).
- One child never reads another child's rows: key by `profileId` and check ownership server-side.

## §6 Work stages (one commit each, each green on its own)

- **W0** `src/config/profileItems.ts` + tests: caps, LWW, ledger/seen merges, reset filter. Pure.
- **W1** Table + `api/profile-data.ts` + dev mirror + child-delete cleanup + serverImports guard.
  Migrate STAGING.
- **W2** Krea client: rows/dirty/tombstone/applyRemote in `kreaSession`, plus `profileDataSync` wired
  into `progressSync`.
- **W3** Practice ledger + newSeen through the same channel.
- **W4** resetAll → `meta/reset`, end to end.
- **W5** Privacy text (owner reviews the Danish), the residency row, the rules files, and a hand-off note
  to the "ship-bornelaering-app-store" session for the ASC privacy answers (data type "Other User
  Content", linked to the user, not used for tracking) and the review notes.

## §7 Verification

Rung 1–2, local dev against staging Neon:
- Two browser contexts as two devices, same mocked-or-staging account.
- Draw on A → B gets it on attach.
- Edit the same piece on both → the newer wins.
- Nyt papir on A → gone on B.
- Reset on A while B is offline → B's pieces don't come back.
- Delete the child → rows gone (SQL count on staging).
- Over-cap child → local still works, the server refuses quietly.
- Request count for a 20-minute session.

New guards, each re-broken with `/re-break`:
- the `profileItems` LWW/merge/reset tests
- the endpoint ownership test (another user's `profileId` → 404)
- the `deletedAt` test
- the cap tests
- the serverImports `.js` guard
- the "eviction never tombstones" test
- the "pending local write beats remote" test

Rung 3 (owner): sign in on two devices, build on one, open it on the other.

## §8 Out of scope

- Sync for guests, and merging a guest into an existing child (`guestAdoption.ts` header).
- A parent-facing "hvad driller" view.
- Real-time sync, and showing a remote piece in an already-open game.
- Moving the v4 document anywhere.

## §9 Kickoff prompt

> Implement `plans/accounts/tmp-prd-accounts-03-device-data-sync.md`. First read
> `.claude/rules/api-endpoints.md`, `auth.md`, `env-and-secrets.md` and `games-krea.md`, and coordinate
> with the "Apple ID-login" session before touching `api/profiles.ts`. Start with W0, the pure module
> every other stage imports. Run migrations on STAGING only, never production's Neon. Re-break every
> guard in §7, and name the rung for every claim.
