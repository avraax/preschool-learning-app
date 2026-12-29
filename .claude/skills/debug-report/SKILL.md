---
name: debug-report
description: Fetch and debug production, staging/TestFlight or local bug reports from the Børnelæring bug-report API. Use whenever the user gives a report code (e.g. "R7K3F"), says they just sent a report from the app/iPad, asks to check "the newest report", "recent bug reports" or "crash reports", or wants to debug a problem reported via the "Indstillinger" menu. Handles a single code, multiple codes, or no code at all (lists newest reports). Fetches the report JSON + screenshot, summarizes findings, then starts debugging.
---

# Debug a bug report

Reports are created in-app ("Indstillinger" → "Send feedback") or auto-uploaded
on crashes. **The manual ones are now FEEDBACK, not bug reports** — one door, no kind picker, so a
`type:"manual"` report may equally be praise or an idea. To read what people are SAYING use
`/feedback`; this skill is for debugging a specific code or a crash.

Each report has a short id like `R7K3F`. Storage: each deployed tier = its OWN Vercel Blob store
via `api/bug-report.ts`; local dev = `.bug-reports/<date>/<folder>/` on disk via `dev-server.js`.

**The folder names the ORIGIN**: `bug-reports/<date>/<feedback|crash|auth|ukendt>-<ID>/report.json`,
so a listing says where each entry came from without a fetch (the listing also returns `origin`).
Folders stored before 2026-09-16 are a bare `<ID>` and give `origin: null` — meaning the path does not
say, so read `type` from the JSON rather than assuming. Lookup by id works on both shapes.

## 1. Pick the base URL

**THERE ARE TWO PRODUCTION-SHAPED STORES, ONE PER TIER, AND THE LISTINGS DO NOT OVERLAP.** Staging is
its own Vercel project with its own Blob store, so everything sent from the TestFlight `BL Staging`
build — and from `staging.boernelaering.dk` — lands there and is invisible from the production URL. An
owner saying "I sent two reports last night" while the production list's newest is hours older is the
**tier**, not a lost report: check staging before concluding anything, and when a listing looks wrong,
check the other tier before you check the code. `report.app.commitHash` tells you which build it was.

- Staging / TestFlight: `https://staging.boernelaering.dk`
- Production: `https://preschool-learning-app.vercel.app`
- Local (user says "locally", or the report was made against a dev build): `http://127.0.0.1:3001`
  — or just Read the files under `.bug-reports/` directly.
- Both remote tiers gate GET reads on `BUG_REPORT_READ_KEY` (fail-closed): append `&key=<value>` or
  they return 403 (unset env) / 401 (wrong key). **The value is in `.env.local`** (same key name) and
  is currently the same on both. Local dev (`127.0.0.1:3001`) stays open unless the key env is set
  there too.
- **A report exists only if an adult actually sent one.** Check `uploadedAt` on the listing before
  concluding anything: an empty or days-old list means nothing was reported, NOT that the device is
  fine — debug the described symptom from the code instead of waiting for a report that never came.
- **SIGN-IN failures now DO report** (`type: "auth"`, `category: "login"`, since 2026-08-04). They are
  the exception to the rule below, because they had to be: the ⚙️ lives behind the gate, so a failed
  login used to leave nothing anywhere, twice. `authDiagnostics.reportAuthFailure` auto-uploads with a
  screenshot, and the lock screen prints the short code so the adult can read it out. Read
  `report.auth` first: `{stage, reason, status, code, errorName, trail}` — the trail is the step-by-step
  of the attempt, and `reason` is a stable slug (`poll-window-exhausted`, `returned-without-pending-flow`,
  `claim-http-error`, …). Deduped by `stage|reason`, max 3 per session, so a 3s poll
  can't storm the endpoint — one report per distinct fault, not per attempt.
- **The other handled failures still produce NOTHING**, so don't read their absence as health: only a
  CRASH auto-uploads otherwise, so a handled error (a Danish message on screen, a non-ok fetch) sends
  nothing however broken it is. For a symptom at the gate that ISN'T one of the reported sign-in stages —
  profile picker, PIN — go straight to the server: `npx vercel logs <url> --json` for the real stack, and
  `curl` the endpoint the failing message came from. That is how a total production outage of every
  accounts endpoint was found with an empty, three-weeks-old report list.
- ALWAYS use curl, not WebFetch.

## 2. Resolve which report(s) to debug

- **User gave code(s)**: fetch each one directly (step 3).
- **No code** ("the newest report", "I just sent one", "any crash reports?"):
  `curl -s "$BASE/api/bug-report?list=10&expand=1"` — summaries are newest-first with
  `summary: {type, category, route, note, error, version}`. Default to the newest `type:"manual"`
  report when they said they just sent one; show the list briefly if it's ambiguous which they mean.
- **Multiple reports**: fetch each, then triage into ONE combined summary first (group likely
  duplicates by route + error signature), and fix in order of severity.

## 3. Fetch a report

```bash
curl -s "$BASE/api/bug-report?id=R7K3F"          # → { id, uploadedAt, screenshotUrl, report }
curl -s -o /tmp/bug-R7K3F.jpg "<screenshotUrl>"  # then READ the jpg — actually look at it
```

## 4. Read the report in this order

1. `report.note` — the human's words, and since 2026-09-15 it is **never empty on a manual report**
   (Send is disabled until something is typed). (`report.category` is just `crash` for auto-reports,
   `andet` otherwise — the door no longer asks for a category.)
2. `report.app` — `route` (which game), then the **build**: `commitHash` + `buildTime` are the
   real key — the `version` string is rarely bumped, so it can NOT separate pre-fix from post-fix;
   `commitHash` can. Match code with `git show <commitHash>:<file>` if the deploy has moved on.
   **When confirming a fix discussed in this conversation**, note the fix commit and classify every
   report: `commitHash` at/after the fix = real signal about the fix; a report still on an older
   commit = a stale session that hadn't reloaded (especially the iPad home-screen app, which keeps its
   LOADED BUNDLE until swiped away in the app switcher — there is no service worker to blame) — that's
   NOT a regression, so say so instead of chasing it. If unsure what's actually live, establish it first:
   `curl -s "$BASE/api/version"` (returns `{buildTime, version, commitHash}`) + `git log --oneline`.
   Then `online`, `viewport`.
3. `report.error` — crashes only: message/stack/componentStack.
4. `report.diagnostics.breadcrumbs` — the route + tap trail: what the child actually did.
   `report.diary` (staging/dev only, `src/services/gameDiary.ts`) — what the GAME did: lines said, right/wrong sounds,
   tasks solved, page left/back, stalls, and in Professorterning the scan, arrows, turns and pace. Same clock: sort both by `t`.
   **Slow or stuttering?** Read its `load` lines first (`STRUGGLES` / `fine`: screen refreshes a second, how much of ten seconds
   the page stood still, elements, canvas MB; Safari gives no CPU or memory), then `slow` (single stalls, a voice that came late,
   sounds that had to be woken), `audio` (unlocks and how long they took: more than one or two a session is wrong) and
   `app` "started over" (the page was ended by iPadOS: memory, or a crash). Compare the time stamps with the taps.
5. `report.diagnostics.console` — errors/warnings around the incident (TTS fallbacks appear
   here as "Azure synthesis failed → Web Speech" etc.). **An ABSENT line is evidence too.** The ring is
   chronological and not full unless its first entry post-dates `startedAt`, so a log line that should
   follow another and doesn't localizes a hang to the statements BETWEEN the two. That is how J62KA was
   solved: `[audio-unlock] playback element primed OK` present, the `after resume:` line missing, and one
   bare `await` on a `resume()` that never settled sitting between them.
6. `report.diagnostics.network` — failed calls: status 0 = network error; `responseSnippet`
   holds the API's error body.
7. `report.audio` — for sound issues: `ttsHealth.circuitOpen`/`failureCount`, `permission`
   (audioContextState "suspended" = iOS gesture problem), `voiceOverride` (non-null = the
   narrator voice was overridden!), `sfxEnabled`, and `music` (background-music health:
   `world`/`playing`/`ctxState`/`lastError`; also grep the console ring for `[music]` lines).
8. `report.device` + `report.progress` as supporting context.

## 5. Then debug

Summarize in 3-5 sentences: what happened, where (route/game), on what (device + **which build**,
by `commitHash`), and the prime suspect subsystem — then open the implicated code and investigate.
When the point is to confirm a fix, state explicitly whether the report is on the fixed build or a
stale one. Delete `/tmp/bug-*.jpg` when done.
