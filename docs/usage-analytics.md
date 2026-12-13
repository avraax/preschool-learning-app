# Usage statistics: what is legal, what others do, and what we could do

Research, 2026-09-18. Nothing here is implemented. The question that prompted it: *7 people installed the
app from the App Store in a week and we cannot tell whether a single one of them opened it twice.*

**Read §1 first.** Two constraints already decide most of this, and they are ours, not the regulator's.

---

## 1. The two constraints that decide it

### 1.1 We are in the Kids Category, and we already told Apple "no analytics"

`docs/app-store/listing.md` sets **Primary category: Education, Kids Category age band 6-8**. That pulls in
**Guideline 1.3**, whose text (fetched from `developer.apple.com/app-store/review/guidelines/`, 2026-09-18)
is:

> Kids Category apps may not send personally identifiable information or device information to third
> parties. Apps in the Kids Category should not include third-party analytics or third-party advertising.
> [...] In limited cases, third-party analytics may be permitted provided that the services do not collect
> or transmit the IDFA or any identifiable information about children (such as name, date of birth, email
> address), their location, or **their devices. This includes any device, network, or other information
> that could be used directly or combined with other information to identify users and their devices.**

Guideline 5.1.4(b) applies the same terms to any app "intended primarily for kids" even outside the
category. The bolded clause is the operative one: it is not a PII test, it is a **device-and-network
identifiability** test, and a stable per-install identifier fails it however well it is hashed.

Then there is what we have already said, in three places, one of them under our name to App Review:

| Where | The words | Enforced by |
|---|---|---|
| `docs/app-store/review-1.3-reply.md` (sent 2026-09-07) | "No analytics, measurement, attribution or crash-reporting SDK" | nothing — but it is a formal answer to a Guideline 1.3 questionnaire |
| App Store listing (`listing.md:138,182`) | "Ingen sporing og ingen analyseværktøjer" / "No tracking and no analytics" | store metadata |
| Privacy policy (`legalContent.ts:184,279`) | "Ingen analyseværktøjer og ingen tredjeparts-SDK til statistik" / "No analytics and no third-party statistics SDK" | `legalContent.test.ts:97` |

The test only asserts the policy *addresses* `reklame` / `sporing` / `analyse`, so it will not catch a
weakened promise — **the test is not the guardrail here, the sentence is.** Any change to what we measure
has to change that sentence, the listing, and (if a reviewer asks again) the 1.3 answer. That is the real
cost of this feature, and it is not a technical one.

### 1.2 The app is bundled, so there is no website to measure

`capacitor.config.ts` has **no `server.url`** — `dist/` ships inside the binary and runs at
`capacitor://localhost`. Nothing loads from `boernelaering.dk` at all. Consequences:

- **Every web-analytics product is the wrong shape.** Plausible, Matomo, Umami, Fathom, Simple Analytics,
  Pirsch and Vercel Web Analytics are all page-view collectors fed by a script on a served page. In the
  shell there are no page views, only an app that already has all its assets.
- The only thing that reaches us is an **explicit `fetch` we choose to write**. So whatever we do is a
  deliberate event call, not a pixel — which is legally *helpful* (§2.2) and practically more work.
- The PWA at `boernelaering.dk` is a different surface and *could* take a page-view script. It is also the
  surface almost nobody uses now that there is a native app.

---

## 2. The EU legal frame

### 2.1 Two laws stack, and people routinely forget the first

1. **ePrivacy Directive Art. 5(3)** (in DK: the cookie order, supervised by **Erhvervsstyrelsen**) governs
   *storing information on, or gaining access to information stored in, terminal equipment.* It applies
   whether or not the data is personal, and it applies to **native apps**, not just websites. Analytics is
   not "strictly necessary", so the exemption does not reach it.
2. **GDPR** (in DK: supervised by **Datatilsynet**) governs the processing of personal data that follows.

You can clear GDPR and still fail 5(3), which is how "but it's anonymous!" arguments die.

### 2.2 EDPB Guidelines 2/2023 closed the "cookieless" loophole

Adopted **16 October 2024**. Art. 5(3) is *not* limited to cookies — it also catches tracking pixels and
links, device fingerprinting, **IoT-style reporting, certain local processing where the result leaves the
device, and IP-based tracking.**

On IP specifically, the EDPB's position is: access to an IP triggers 5(3) where the information
**originates from the user's terminal equipment**, and because IPv4/IPv6 make that hard to establish,
entities should **assume 5(3) applies unless they can show the IP did not come from the terminal**.

But the guidelines also say plainly that 5(3) applying **does not automatically mean consent is needed** —
each case still has to be checked for an exemption.

**Where that leaves a first-party event we write ourselves:** if the app sends a fetch containing only
data we generated (a route name, an app version, a coarse timestamp), stores nothing on the device for it,
and never persists or derives from the IP, then nothing is *stored on* or *read from* the terminal. That is
the strongest position available and it is a defensible reading — but it is a reading, not a ruling. The
moment you add a persistent install id to make "returning users" work, you are squarely inside 5(3) and you
need consent.

### 2.3 Children make legitimate interest much harder

Art. 6(1)(f) ends "...**in particular where the data subject is a child**." Recital 38: children "merit
specific protection", especially for profiling and for services offered directly to them. The EDPB's
Guidelines 1/2024 on legitimate interest require a documented three-part test (real interest / strictly
necessary / not overridden), and ICO guidance is explicit that the balance tips harder against you with
children.

Practically: **legitimate interest for analytics on a 5-year-old is the weakest version of an already
contested argument.** It is what the industry uses anyway (§4). It is not what I would want to defend.

### 2.4 Recital 26 — the clean exit

GDPR does not apply to genuinely anonymous information, "including for statistical purposes". The bar is
high: *no one, including us,* may be able to re-identify. A daily count of "how many times was
`/alphabet/learn` opened" with no identifier of any kind clears it easily. "How many people came back the
next day" does not, because it needs something that persists.

**This is the real fork in the whole document**, and it is a product question, not a legal one:

| You want to know | Needs a persistent identifier? | Regime |
|---|---|---|
| Is anyone opening the app at all? Which games get used? Where do they quit? | **No** | Anonymous, outside GDPR, defensible outside 5(3) |
| How many distinct children? Do they come back? Retention, funnels, cohorts | **Yes** | Personal data, 5(3) applies, needs consent from a parent |

The first row answers the question that actually prompted this. The second is what analytics products are
built to sell you.

### 2.5 CNIL is the most useful regulator to read

France has done the most concrete work.

- **Audience-measurement consent exemption.** CNIL exempts analytics from consent if: purpose strictly
  limited to audience measurement **for the publisher alone**; **no cross-referencing, no transmission to
  third parties**; cookie life ≤ 13 months; data retained ≤ 25 months; anonymous aggregate output only; no
  profiling or ad targeting; events limited to page presence, feature use and performance; and an
  objection route in the privacy policy. CNIL published an updated set of criteria on **4 July 2025**.
  **Matomo is the one tool CNIL names in its own configuration guide** for this.
- **Recommendation on mobile applications** — published 24 September 2024, revised **27 March 2025**, with
  an **investigation campaign from spring 2025** that explicitly prioritises **apps targeting children**
  and apps using tracking SDKs, using traffic analysis to catch SDKs phoning home without a consent
  dialog.

CNIL is not our regulator, but its criteria are the best available checklist and no other DPA has
contradicted them.

### 2.6 Also in scope, briefly

- **DSA Art. 28(2)**: no advertising based on profiling to minors. We have no ads; noted for completeness.
- **Schrems II / Data Privacy Framework**: any US processor still needs the transfer analysis. Relevant
  because most of §4's tooling is American.

---

## 3. Denmark specifically

**The digital-consent age is 15, not 13.** Denmark originally set Art. 8 at 13, then **raised it to 15
effective 1 January 2024** (databeskyttelsesloven § 6(3), following the Justitsministeriet bill L 79a). A
lot of secondary material online still says 13 — including two of the sources this research turned up.
For a 5-8 audience it changes nothing operationally (every user is far below either number, so consent must
come from a parent), but get the number right if it ever goes in the policy.

**Two authorities, and they have publicly disagreed.** In October 2021 **Erhvervsstyrelsen announced it
would stop prioritising enforcement of the consent requirement for simple statistical cookies**, reasoning
that the pending ePrivacy Regulation was expected to exempt them. **Datatilsynet published a response
("Ingen tilsyn med statistikcookies?") pointing out that GDPR still applies and that it still supervises
the personal-data side.** So: the 5(3) enforcement risk in Denmark for plain statistics is low by
announced policy; the GDPR risk is untouched. Do not read the first as covering the second.

**Google Analytics is effectively out.** On **21 September 2022** Datatilsynet concluded that Google
Analytics **cannot lawfully be used without supplementary measures beyond what Google offers**, following
Austria, France and Italy. Transfer breaches sit in Datatilsynet's **highest fine band**. This reaches
**Firebase/GA4 for apps** too — same identifiers, same transfers.

**Children are a stated 2025 supervision priority for Datatilsynet**, alongside AI and the right to
erasure.

**The local benchmark is DR.** DR's Ramasjang apps (LEG, LÆR, KREA, Minisjang, Øen, Naturspillet) require
**a parent to log in with a DR login before the app can be used**, and **the statistics-cookie consent the
parent gave on that login carries into the app**, withdrawable from the profile page. DR's children's apps
ask for no name, age or contact details, and use no preference cookies.

That is the most directly comparable Danish model there is, and it is *parent-consented* statistics — not
consent-free ones. It is also a heavier gate than ours: DR makes the login mandatory, we deliberately do
not (`AuthGate` gates sync, not play).

---

## 4. What comparable kids' apps actually do

Two things are true at once: the published research says the category behaves badly, and the best-regarded
apps in it behave well.

### 4.1 The base rate is bad

- **"Not Seen, Not Heard in the Digital World"** (arXiv 2303.09008), 20,195 Google Play apps: **81.25% of
  Family apps use trackers**, which the Play Families policy does not permit. 4.47% request location.
  19.25% carry inconsistent age ratings across authorities.
- **Common Sense Media, State of Kids' Privacy**: ~2 in 3 products used by young people track across the
  internet for advertising; only **26%** met minimum safeguards for all users; roughly three-quarters
  monetise family data in some way.

### 4.2 Named examples, from their own policies

| App | Who they are | What they actually run |
|---|---|---|
| **Toca Boca** | Swedish (EU) | **Google Crashlytics + Firebase + BigQuery** for analytics, **AppsFlyer** for attribution (retained 3 months), **Datadog**, AWS. Legal basis stated as **legitimate interest** for analytics, contract for crash data. |
| **Lingokids** | Spanish (EU), **kidSAFE-certified** | Names no SDK, but lists the identifiers: **IP, App Instance ID** (i.e. Firebase), **Analytics ID**, Crash Reporting ID, Child Profile ID, Session Token — for "feature usage, session length, learning engagement". Basis: contract + legitimate interest. "COPPA-compliant configuration active for all child event streams." |
| **Duolingo ABC** | US | **"Third-party analytics are disabled."** No personal information collected from children; a parent's email only; child age kept anonymously for research, not tied to identity. |
| **Sago Mini / Toca Boca Jr Classics** | Canadian | No personal data collected in the Classics app; mic/camera in *First Words* processed **ephemerally and saved only locally**. |
| **DR Ramasjang** | Danish public service | Statistics **behind a mandatory parent login**, consent inherited from that login, withdrawable. |

**The pattern:** the commercial EU studios (Toca Boca, Lingokids) run Firebase on legitimate interest and
lean on kidSAFE/COPPA configuration; the ones that take the strictest line (Duolingo ABC, Sago Mini
Classics, DR) either disable third-party analytics for children entirely or put statistics behind an
explicit parental consent. **Note that Toca Boca's AppsFlyer integration is exactly what Guideline 1.3
forbids for a Kids Category app** — which is a good clue that those apps are rated 4+ *without* being in
the Kids Category. Being in the category is a materially stricter regime than being a kids' app.

### 4.3 What is popular in mobile generally

Firebase/Google Analytics is the default by a wide margin, then Amplitude and Mixpanel for product
analytics, and AppsFlyer / Adjust / Branch / Singular for attribution. All are US-owned; Adjust is
German-founded but now part of AppLovin (US). **None of them is appropriate here** — every one is built
around a persistent device or install identifier, which is the precise thing Guideline 1.3 prohibits
transmitting to a third party.

---

## 4A. Danish apps specifically — measured, 2026-09-18

Method, so it can be repeated: Google Play **data-safety** pages and Apple **App Privacy** labels are both
server-rendered and were fetched directly with `curl` and parsed (scripts were throwaway). These are
**developer declarations to the store**, not measurements of the binary.

**The binary-level check could not be run.** `reports.exodus-privacy.eu.org` (static APK tracker analysis)
is unreachable from this machine — DNS resolves, TCP fails, control host fine. AppBrain returned a stub.
So **no vendor/SDK name below is confirmed**; purposes are.

**Calibration control:** our own app, which *is* in the Kids Category (age band 6-8), returns genres
`['Education','Games']` from the iTunes API with no "Kids" genre. **The iTunes API cannot reveal Kids
Category membership**, so nothing below claims another app is or isn't in it. Running the Apple parser
against our own listing returned exactly our declared labels, which is how the parser was verified.

### Apple App Privacy labels

| App | Publisher | Country | Declared |
|---|---|---|---|
| DR Ramasjang LÆR / LEG / Øen | DR | DK | **Not Linked to You**: Identifiers, Usage Data, Diagnostics |
| DR Minisjang | DR | DK | **Not Linked to You**: Usage Data, Diagnostics |
| LEGO Builder | LEGO System A/S | DK | **Linked**: Contact Info, Identifiers · **Not Linked**: Usage Data |
| LEGO Play | LEGO System A/S | DK | **Linked**: Contact Info, User Content, Identifiers · **Not Linked**: Usage Data |
| Rasmus Klump | Tivoli A/S | DK | **Not Linked to You**: Usage Data, Diagnostics |
| Cirkeline | Dansk Tegnefilm | DK | **Data Not Collected** |
| Popsi og Krelle | POK ApS | DK | **Data Not Collected** |
| LEGO DUPLO World | StoryToys Ltd | IE (LEGO licence) | **Not Linked**: Location, Usage Data, User Content |
| Albert Junior | eEducation Albert AB | **SE, not DK** | **Linked to You**: Contact Info, Identifiers, Usage Data, Diagnostics |

**Not one of them declares "Data Used to Track You"** — verified by grepping the fetched pages, 0
occurrences across all six re-checked. So no ATT prompt, no cross-app tracking, anywhere in the Danish set.

### Google Play data-safety declarations

- **DR Ramasjang LÆR / KREA, Øen, Naturspillet** — *No data shared with third parties*; **App interactions,
  marked Optional, purpose Analytics**; Device or other IDs for App functionality / Analytics / Account
  management; encrypted in transit; deletion route; committed to Play Families Policy.
- **DR Ramasjang LEG, DR Minisjang, DR Karla, DR Mus & Kran** — **"No data collected"** at all.
- **LEGO Builder / LEGO Play** — no third-party sharing; **App interactions, Optional, Analytics**; name and
  email for account management.
- **eReolen** (Redia, DK) — no sharing; App interactions Optional→Personalization; crash logs and
  diagnostics for Analytics; **no deletion route**.
- **LEGO DUPLO World** (StoryToys) — no sharing, but **approximate Location collected for Analytics**, and
  no deletion route. Weaker than LEGO's own apps.
- **Albert Junior** (SE) — the outlier: **data *shared* with third parties**, including app interactions,
  crash logs, purchase history, device IDs and email, for **Analytics and "Advertising or marketing"**.

**Known inconsistency:** DR Ramasjang LEG declares "no data collected" on Play but "Identifiers, Usage
Data, Diagnostics" on Apple. Same app, same week. Treat all store declarations as claims, not evidence.

### How DR actually implements it — the one fully documented Danish model

From `dr.dk/om-dr/dr-og-dine-data/boern-og-deres-data`:

- Six apps (**Ramasjang LEG, LÆR, KREA, Minisjang, Øen, Naturspillet**) **require a parent to log in with a
  DR login before the app can be used.**
- *"Det samtykke, som forælderen har givet til statistikcookies på sit login, gælder også når man bruger
  disse apps."* — the parent's statistics-cookie consent carries into the app.
- *"Samtykket kan til enhver tid trækkes tilbage via profilsiden."*
- *"Der anvendes ikke præferencecookies i disse apps."*
- The three smallest (**Karla, Mus & Kran, Motormille**) use *"ikke cookies eller anden sporingsteknologi
  […] udover de cookies, der er teknisk nødvendige"* — which matches their "no data collected" declaration.

That "Optional" flag on Play is the same fact seen from the other side: the analytics is **consent-gated on
a parent**, not consent-free.

**No Danish publisher names its analytics vendor.** DR's privacy policy names only the market-measurement
suppliers *Dansk Online Index* and *Nielsen* and says data stays in the EU/EEA; it names no analytics
product for the apps. A search surfaced Gemius and Google Analytics in a cookie declaration — but that was
**DR Koncerthuset's website**, a different entity and older documentation. **It says nothing about the
children's apps and is not evidence about them.**

---

## 5. The tool landscape, EU first

### 5.1 EU-owned and EU-hosted

| Tool | Company | Hosting | Shape | Notes |
|---|---|---|---|---|
| **Plausible** | Estonia (Tallinn) | Hetzner, Falkenstein DE; Bunny (SI) for CDN | Web + **server-side Events API** | Stores 7 fields/event. Visitor id = `hash(daily_salt + domain + ip + user_agent)`; **salt deleted every 24h, IP and UA never stored**. No cookies. Open source (AGPL), self-hostable. The Events API is the only reason it is usable from a bundled app. |
| **Matomo** | **InnoCraft Ltd, New Zealand** | Matomo Cloud in Germany; or fully on-premise | Web + mobile SDKs | The only tool **CNIL names** in its consent-exemption configuration guide. NZ has an EU adequacy decision, so the ownership is not a transfer problem. Heaviest product here. |
| **TelemetryDeck** | Augsburg, **Germany** | Hetzner / AWS Frankfurt | **Purpose-built app analytics** | Double-salted hash: salted+hashed **on device**, salted+hashed again on their server. **The identifier is stable across sessions and platforms by design** — that is the feature. See §5.4. |
| **Simple Analytics** | Netherlands | EU | Web | Public dashboards. |
| **Pirsch** | Germany | Germany | Web, server-side option | ~$6/site/mo. |
| **Aptabase** | Open source | EU or US region, or **self-host** | **App analytics** (Swift, Kotlin, Flutter, RN, Tauri, Electron, Unity, JS) | States it collects "minimal usage data **without using unique identifiers**", session-based, no IDFA/GAID, no fingerprinting. Closest off-the-shelf fit to what a Kids Category app can defend — but verify the claim against the SDK source before trusting it. |
| **Umami** | Open source | self-host | Web | Runs on Postgres. Would sit on our existing Neon with no new processor. |

### 5.2 US-owned with EU regions

**PostHog** (EU Cloud in Frankfurt, IP anonymisation on by default in EU projects, self-hostable, open
source) and **Mixpanel/Amplitude** EU residency. All carry the same caveat: **an EU region fixes residency,
not jurisdiction** — US ownership means the CLOUD Act reaches the parent company. Self-hosting is the only
configuration where that stops mattering.

### 5.3 Vercel Web Analytics — tempting and wrong

Attractive because **Vercel is already a declared processor** in our policy, so it adds no new name to the
§3 list. But: it identifies end users by **"a hash created from the incoming request"** — i.e. derived from
IP and user-agent, which is device-and-network information transmitted to a third party — and Vercel states
data **including IP addresses may be transferred to the US** under SCCs/DPF. That is a Guideline 1.3
problem and a transfer problem. It also would not work from `capacitor://localhost`. **Rule it out.**

### 5.4 The trap in the privacy-first app SDKs

TelemetryDeck and Aptabase both market themselves as GDPR-exempt because the data is anonymised.
TelemetryDeck goes further and says it "is not subject to the GDPR" so no consent is needed.

Be careful with that claim in *our* context. TelemetryDeck's own docs describe an identifier that is
**deliberately stable for the same install and even across platforms**. Under GDPR that is textbook
**pseudonymisation, not anonymisation** — and under **Apple Guideline 1.3** it is "information that could
be used directly or combined with other information to identify users and their devices", sent to a third
party. A vendor's assessment of its own GDPR status is not a defence to an App Review question.

Aptabase's "no unique identifiers, sessions only" claim is the better one, and self-hosting it removes the
third party entirely — which is the configuration that makes the Apple question disappear.

---

## 6. Options for Børnelæring

Ordered by how much they cost us in promises.

### A. Do nothing in the app; use App Store Connect

Zero code, zero processors, zero policy change. Apple is the controller; we see aggregates.

**But it will not answer the question.** Two documented limits: App Analytics usage data comes only from
users who enabled **"Share With App Developers"** (reported typically **20-30%**), and Apple **suppresses
any row with fewer than five users or devices**. With 7 downloads that is ~2 opted-in users and a blank
dashboard. It becomes useful somewhere in the low hundreds of installs, not now.

Worth doing regardless, because it is free and already running. It is also the honest reason the current
answer is "we can't tell".

### B. First-party, anonymous, aggregate-only counters (recommended)

An `/api/usage` endpoint on our own Vercel function writing to our own Neon. Counts only: app opened,
route entered, maybe game completed. **No identifier of any kind, nothing stored on the device, IP never
persisted or derived from, coarse day-resolution timestamps.** Output is a count per day per route.

- **GDPR**: anonymous under Recital 26 → outside the regulation.
- **ePrivacy 5(3)**: nothing written to or read from the terminal; the defensible position of §2.2.
- **Apple 1.3**: no third party at all, so the clause has no subject.
- **New processors**: none — Vercel and Neon are already in the policy, already `fra1`/Frankfurt.
- **CNIL criteria**: meets all of them comfortably.

**What it costs:** the sentence. "Ingen analyseværktøjer" stops being literally true even though "ingen
tredjeparts-SDK til statistik" still is. The policy bullet, the listing bullet and (on any follow-up) the
1.3 answer all need rewording to something like *"no third-party analytics and no tracking; the app counts
anonymously how often each game is opened, with nothing that identifies a device or a child."* That is a
better sentence than the current one anyway — it is specific and it is checkable.

**How it batches, and why not on the server** (added 2026-09-20, after the first version shipped
un-batched). `app_open` is sent immediately and alone; route events buffer **in the browser** and flush
every 30s, on `visibilitychange`→hidden and `pagehide`, and when the buffer hits
`MAX_EVENTS_PER_REQUEST`. Roughly a 20× reduction in requests.

- **Server-side batching is not possible here, and this is not a preference.** A Vercel function only
  runs while handling a request — after it responds the instance freezes, so a `setInterval` simply
  stops executing and there is no "flush every minute" to schedule. There is no shared memory between
  instances, and no shutdown hook, so a partial batch dies silently and unpredictably. The same
  constraint is already written into `lib/server-utils.ts` for the rate limiter, where approximate is
  fine; for a counter it is fatal. Doing it properly server-side would need Redis/Vercel KV — **a new
  third-party processor**, which reopens the Kids Category and privacy-policy questions this design
  closed.
- **The buffer must stay in memory.** Persisting it (localStorage, sessionStorage, IndexedDB) is
  "storing information on terminal equipment" for a non-essential purpose → ePrivacy Art. 5(3),
  consent required, and the consent-free basis above is gone. Guarded by `lib/usageEndpoint.test.ts`.
- **`app_open` is deliberately not batched.** A child who plays for twenty seconds would otherwise
  report nothing whenever the hide event fails to fire — which on iOS Safari and in a backgrounded
  Capacitor shell it regularly does. Undercounting opens is the one error the data cannot reveal about
  itself.
- **The request carries event NAMES, never counts.** The server tallies them, so the three dimensions
  of a poisoned request are each bounded: the allow-list caps which rows can exist, the batch cap
  caps how much one request adds, the rate limit caps how many arrive. A `{event, count}` shape would
  have handed the middle one to the caller.

**Sizing the rate limit — the trap.** The first limit was 120/hour per IP, set equal to the worst case
it was derived from ("a screen every 30 seconds for an hour"), i.e. with zero headroom. It fired during
ordinary local play. Two children in one household share an address; CGNAT puts several families in one
bucket; dev's StrictMode doubles every route event. **Batching does not fix this by itself** — a 30
second flush sets a FLOOR of ~120 requests/hour per actively-playing child, exactly the old ceiling. It
is 600 now. The limiter is a cost guard only: the allow-list already caps table growth.

**Counting anything in dev is unreliable while another session is running.** The dev server on 3001 and
the staging database are shared, so another browser tab or a parallel session writes into the same
table. A verification run that asserts exact counts must use its own API and Vite ports — an earlier
run read `n=4` for a single page load purely from contamination, and looked like a bug in the counter.
`React.StrictMode` separately doubles route events in dev; the production bundle is 1×, measured.

**READING THE TABLE: format the date on the SERVER, or you will report the wrong day.** `node-postgres`
parses a `date` column into a JS `Date` at LOCAL midnight, so `row.day.toISOString().slice(0,10)` then
subtracts the machine's UTC offset and rolls the date back a day on any positive offset (CEST is +2).
This produced a whole day-by-day series that was uniformly one day early, and a report that release day
had no traffic when it was in fact the busiest day in the table. Use
`to_char(day,'YYYY-MM-DD')` and let Postgres return a string. The same trap hits `now() at time zone
'UTC'`, which returns a *timestamp without time zone* and is shifted the same way — select plain `now()`
instead.

**No time of day, and that is the design.** The table is a counter, not a log: there is no row per event
to timestamp, only a total per screen per day. A timestamp is also one of the attributes that makes a
row re-identifiable — at these volumes "opened Ordleg at 14:02, left at 14:04" is one child, which is
exactly the line that keeps this data outside GDPR.

**An `hour` column is DEFERRED, not rejected** (owner, 2026-09-29). It would stay aggregate, with no
device or session identifier and no way to link two hours to the same child, so it is defensible — but
not yet, for two reasons. At current volume most hour buckets would be `n=1`, which reads as one child's
routine rather than a statistic. And it needs a REAL migration on both tiers: the self-healing
`CREATE TABLE IF NOT EXISTS` only ever creates, so it cannot add a column, which reintroduces the manual
per-tier step this design removed. Revisit when an hour bucket is a crowd.

**THE SHELL PATH IS PROVEN ON HARDWARE (2026-10-04).** This was the open unknown, and it fails
silently by construction — a bare `/api/usage` is answered by the app bundle with index.html, 200 and
no error. Production holds **983 ticks across 180 rows labelled 1.1.0** between 2026-09-26 and
2026-10-04, from installed App Store builds. The `capacitor://localhost` → `apiUrl()` path works. The
version bump earned its keep too: three stray `1.0.45` rows from 21-24 September separate cleanly.

What is still unproven is narrower than it was: whether the NEW event shape (batched `events` array,
session marks, `reward:sticker`) leaves the shell, and whether `visibilitychange` fires when a
backgrounded iPad drops a pending batch. Both wait on a 1.2 build; both fail silently.

**What it will not tell you:** how many distinct children, or whether anyone came back. Accept that or go
to C.

#### Load test 2026-09-26 — the risk is Neon's COMPUTE HOURS, not throughput

Run against **staging** Neon through the real `api/usage.ts` handler. The load rows were tagged
`app_version = '0.0.1'` and deleted afterwards. The client side was 8 headless-Chrome children playing
the production-shaped bundle for 20 min, with backgrounding and relaunches. The server side was
synthetic households replaying that shape.

- **Throughput is a non-issue.** 200 concurrent children for 8 min (3,392 requests) and a burst of 2,000
  app opens in 30 s: 100% 204, **zero lost writes** (counted back from the table, since the handler
  answers 204 even when the DB fails), p95 52 ms. The table stays ~64 kB whatever the traffic, because
  it holds one row per day × event × version.
- **Real play costs ≈ 51 requests per child per hour, at 2.2 events each**, well under the 120/h floor
  the 30 s flush implies, because the buffer is often empty.
- **The binding constraint is the free tier: 100 CU-h/month at 0.25 CU = 400 awake hours.** Past that,
  Neon suspends compute until the next month, so sign-in, profiles and sync all die, not just counting.
  Every write wakes a compute that would otherwise sleep after 5 idle minutes. A Monte Carlo over a
  Danish child's day (`.loadtest/model.mjs` at the time, since deleted) puts the counter alone at
  **~85 CU-h at 50 daily children and over 100 at ~100**. **Flush frequency barely moves this** (5-min
  flush: the same hours), because the DB is awake whenever *anyone* played in the last 5 minutes. Only
  one send per session (~1,000 DAU), server-side aggregation (15-min flush ≈ 42 CU-h at any scale) or a
  separate database change the curve.
- **SUPERSEDED 2026-12-13: the Neon installation is on Launch** (pay-as-you-go, $0.106/CU-h, no
  suspension; billed via Vercel). The plan is **installation-level**, so staging and production moved
  together; compute is capped at 0.25↔1 CU on production and 0.25 CU fixed on staging, and the
  owner has set a spend alert. The ceiling above is now a bill, not an outage —
  the same awake-hours arithmetic prices it (0.25 CU awake 24/7 ≈ $19/month per project). Save cadence
  was re-evaluated and left as is: you pay per awake 5-minute window, not per write.
- **Hence two env switches, both off by default** (`api/usage.ts`, mirrored in `dev-server.js`):
  `USAGE_DATABASE_URL` puts the counter in its own Neon project, so exhausting that project stops only
  counting; it was verified writing through its own tagged pool. `USAGE_COUNTER=off` accepts and drops
  everything; it was verified to leave the table untouched. It is the only brake on binaries in the
  field, since there is no OTA path.
- **The pool's 10 s idle timeout cost a TLS handshake per write**: 262 ms vs 32 ms median at the client's
  30 s cadence. `lib/db.ts` now keeps connections 60 s.
- **The rate limit behaves.** 8 siblings behind one IP playing flat out lose ~37% of counts past 600/h
  (from real-play rates, that starts at ~11 players per address). A single-IP flood of 270k requests/min
  reached the DB 600 times; each refusal cost ~4 ms. **But every refusal is still a Vercel invocation**:
  such a flood would empty Hobby's 1M/month in minutes. Only an edge rule (Vercel Firewall) stops that
  before the function runs.
- **The load test found a worse offender than the counter:** `remoteConsole` was ON in every App Store
  build (`capacitor://localhost` parses as hostname `localhost`) and looped at ~3,600 requests/s when
  offline. Fixed in `d10bd8b`.

### C. Consented, parent-gated statistics (the DR model)

A toggle in **Indstillinger** behind the existing parental gate, default **off**, that enables a persistent
install id and therefore returning-user and retention numbers.

Legally clean — explicit parental consent, withdrawable, exactly how DR does it. But: default-off means
most people never turn it on, so the numbers are a biased sample of parents who opt in; it adds a consent
record to maintain; and it needs a real Art. 13 disclosure. **Only worth it if retention is a question you
will actually act on.** Today it is not.

### D. Self-hosted Matomo / Umami / Aptabase on our own infra

Third-party *software*, no third-party *processor*. CNIL-blessed in Matomo's case. Gets you a real
dashboard for free rather than hand-rolling queries.

The cost is operational: another service to run, patch and back up, holding children's usage data, for an
app with 7 users. **B gives 90% of the answer for 5% of the work.** Revisit if the install base grows
enough that a dashboard beats a SQL query.

### E. Any hosted third-party analytics (Plausible Cloud, TelemetryDeck, PostHog EU, Firebase)

**Do not, while we are in the Kids Category.** Even the EU, cookieless, privacy-first ones transmit
something device-derived to a party that is not us, which is the thing 1.3 names — and it would directly
contradict a written answer we gave App Review eleven days ago. If we ever leave the Kids Category,
**Plausible's server-side Events API proxied through our own function** is the option to revisit, because
then Plausible sees our server's IP and never the child's.

---

## 7. What I would do

**A + B.** Turn on nothing new from Apple (it is already on), and build the anonymous first-party counter.
It answers "is anyone using this, and which games", adds no processor, needs no consent, and the only real
work is rewriting one honest sentence in three places.

Leave C in the drawer with a note: the day retention matters, the parental gate already exists to put it
behind.

---

## 8. Sources

Primary (fetched directly): [Apple App Review Guidelines
1.3/5.1.4](https://developer.apple.com/app-store/review/guidelines/) · [Plausible Data
Policy](https://plausible.io/data-policy) · [Toca Boca privacy policy](https://tocaboca.com/privacy) ·
[Lingokids privacy policy](https://lingokids.com/privacy-policy) · [arXiv
2303.09008](https://arxiv.org/abs/2303.09008) · [EDPB Guidelines 2/2023
(PDF)](https://www.edpb.europa.eu/system/files/2024-10/edpb_guidelines_202302_technical_scope_art_53_eprivacydirective_v2_en_0.pdf)
(title/version confirmed; body not machine-readable, so its content below is from secondary analysis)

Secondary (via search summaries — **verify before quoting in anything that ships**):
[Hunton on EDPB 2/2023](https://www.hunton.com/privacy-and-cybersecurity-law-blog/edpb-adopts-guidelines-on-scope-of-eprivacy-directive)
· [BCLP on EDPB 2/2023](https://www.bclplaw.com/en-US/events-insights-news/edpb-explains-eu-eprivacy-cookie-rules-apply-to-emerging-online-tracking-tools.html)
· [CNIL sheet 16: analytics](https://www.cnil.fr/en/sheet-ndeg16-use-analytics-your-websites-and-applications)
· [CNIL Matomo exemption configuration guide (PDF)](https://www.cnil.fr/sites/cnil/files/atoms/files/matomo_analytics_-_exemption_-_guide_de_configuration.pdf)
· [CNIL recommendation on mobile applications (PDF)](https://www.cnil.fr/sites/cnil/files/2025-05/recommendation-mobiles-app.pdf)
· [Datatilsynet: cookies og lignende teknologier](https://www.datatilsynet.dk/regler-og-vejledning/cookies-og-lignende-teknologier)
· [Datatilsynet: Ingen tilsyn med statistikcookies?](https://www.datatilsynet.dk/presse-og-nyheder/nyhedsarkiv/2021/okt/ingen-tilsyn-med-statistikcookies)
· [Dansk Erhverv on the 2022 Google Analytics decision](https://www.danskerhverv.dk/presse-og-nyheder/nyheder/2022/september/afgorelse-fra-datatilsynet-vakker-opsigt-google-analytics-kan-som-udgangspunkt-ikke-benyttes-lovligt2/)
· [Folketinget L 79a — consent age 13→15](https://www.ft.dk/samling/20231/lovforslag/l79a/index.htm)
· [DR: Børn og deres data](https://www.dr.dk/om-dr/dr-og-dine-data/boern-og-deres-data)
· [Duolingo ABC privacy](https://www.duolingo.com/abc-privacy)
· [Sago Mini privacy](https://sagomini.com/privacy-policy/)
· [Common Sense: State of Kids' Privacy](https://www.commonsensemedia.org/research/the-state-of-kids-privacy-evaluating-the-safety-and-security-of-kids-tech)
· [Apple: App Store opt-in](https://developer.apple.com/documentation/analytics-reports/app-store-opt-in)
· [Apple: app usage metrics](https://developer.apple.com/help/app-store-connect-analytics/engagement/app-usage)
· [Vercel Web Analytics privacy](https://vercel.com/docs/analytics/privacy-policy)
· [TelemetryDeck anonymisation](https://telemetrydeck.com/docs/articles/anonymization-how-it-works/)
· [Aptabase](https://github.com/aptabase/aptabase)
· [PostHog GDPR docs](https://posthog.com/docs/privacy/gdpr-compliance)
· [Matomo: who is InnoCraft](https://matomo.org/faq/new-to-piwik/who-is-innocraft/)
· [EDPB Guidelines 1/2024 on legitimate interest (PDF)](https://www.edpb.europa.eu/system/files/2024-10/edpb_guidelines_202401_legitimateinterest_en.pdf)
· [ICO: lawful basis for children's data](https://ico.org.uk/for-organisations/uk-gdpr-guidance-and-resources/childrens-information/children-and-the-uk-gdpr-old/what-do-we-need-to-consider-when-choosing-a-basis-for-processing-children-s-personal-data/)
· [FTC COPPA 2025 amendments](https://www.lw.com/en/insights/ftc-publishes-updates-to-coppa-rule)

**Not legal advice.** The §2.2 and §6B reading — that a first-party anonymous counter sits outside both
GDPR and Art. 5(3) — is well supported but is an interpretation. If we ever want certainty rather than a
good argument, that is the question to put to a Danish data-protection lawyer, and it is a cheap one to ask.

### Footnote: COPPA, if the app is downloadable in the US

The **2025 COPPA amendments took effect 23 June 2025, full compliance by 22 April 2026.** The **"support
for internal operations" exception survives**: collecting a persistent identifier *and nothing else*, solely
to support internal operations (which includes analysing how the service functions), does **not** require
verifiable parental consent. The amendments add a **notice duty** — the privacy policy must state the
specific internal operations the identifier is collected for, and how it is kept from being used to contact
or profile the child. Option B collects no identifier at all, so this is moot for it; it is the escape hatch
if we ever go to C.

---

## 9. The event set over time

Every addition is a new row family forever, and every RENAME splits a time series. Both are cheap to do
and expensive to undo, so each one is recorded here with the question it was added to answer. The closed
list itself is `src/config/usageEvents.ts`; this section is why, not what.

### 9.1 v1.3 — the four doors renamed four menu events

**What changed.** The front page went from six section cards to **four doors**, and a merged door lives at
its primary section's old menu route (`src/config/doors.ts`, A2). So `/alphabet` stopped meaning "the
Alfabetet menu" and started meaning **Bogstaver og Ord**, which also holds Ordleg; `/farver` likewise
swallowed Krea. `/math` and `/english` kept their contents but not their **denominator** — a door is one of
four cards where a menu was one of six, so every menu-to-game conversion rate changed meaning on one day.

`route:alphabet_menu` · `route:math_menu` · `route:english_menu` · `route:farver_menu`
→ `route:door_letters` · `route:door_math` · `route:door_english` · `route:door_colors`

**Why rename rather than annotate.** Nothing in a row shows the change. `day` cannot, and `app_version`
only could if every future query remembered to split on it — so the old names would quietly average a
six-card world with a four-door one, and the number would look comparable while being wrong. Separate
names make the two eras disjoint **by construction**; a question that genuinely spans the change unions
them on purpose, which is the right amount of work for that question.

**The name is chosen AT RUNTIME, which is the part worth remembering.** The doors ride `fourDoorsShown()`
(→ the Krea gate), so **one build renders both front pages**, and `master` deploys the *web* on every push
— days before the 1.3 binary clears review. A name baked in at the rename would have emitted
`route:door_letters` from a six-card page for that whole window, contaminating the split by exactly the
mechanism the split exists to prevent. So `eventForPath(pathname, fourDoors)` takes the live flag from the
call site in `App.tsx`, and **defaults to the pre-door names**: a caller who forgets it under-reports a
door rather than attributing a six-card screen to one. Pinned by `lib/usageEndpoint.test.ts`.

**The old names stay in the allow-list forever.** An iPad that never takes the 1.3 update goes on posting
them for years; dropping one would silently discard that family's counts while the endpoint kept answering
`204`. They are accepted, and emitted only while the gate is shut.

**`route:ordleg_menu` and `route:krea_menu` were left alone.** Both routes still exist, but under four
doors nothing links to them — their games stand behind the merged doors and every back arrow goes there.
Their counts collapsing to near zero in 1.3 is the expected reading, not a regression.

### 9.2 v1.3 — `signin:offer` / `signin:tap`

Twenty-three days of production: 3,996 events, 8 adults inside Indstillinger, and **zero accounts created**
— with nothing in the data able to say why, because the offer itself was invisible to it. `adult:gate_ok`
says an adult got in; it does not say they ever reached the ask.

The pair is a denominator and a numerator, and the two readings need **opposite** fixes: few `offer`
against `gate_ok` is a discovery problem (the offer is buried in the Konto pane), while many `offer` and
few `tap` is a persuasion problem (they read it and declined). Guessing between those two was the actual
state before this.

`offer` fires once per **pane open** by a guest, not per render. `tap` fires on the press, **before** the
provider call — on the web that call ends in `location.assign` and deliberately never settles, so anything
reported after it is never sent. Whether sign-in then succeeded is already a row in the accounts table, so
counting it here would pay cardinality for something we can already see.

### 9.3 v1.3 — `krea:finished_guide` / `_color` / `_beads`

`route:krea_*` says a child **opened** an activity. These say they carried one to the end, so
`finished / opened` is a completion rate per activity — the only thing that separates "Krea works" from
"Krea gets opened and abandoned". Split three ways because they are three different activities with three
different costs, and three keys are free.

Counted at the ✓ press that grants the XP, not after the "comes alive" animation: the child may walk away
mid-dance, and the piece was finished either way.

**Fri Tegning has no key and must not get one.** It has no finish and earns nothing by design (Lepper 1973
— an expected award made preschoolers draw *less*; `.claude/rules/games-krea.md`). A counter is the
cheapest way for a future session to start treating it as if it did, so `usagePing.test.ts` fails if the
key appears and `lib/usageEndpoint.test.ts` fails if the call does.

---

### 9.4 v1.3 — `settings:<pane>`, seven keys

**The question it answers.** The funnel used to stop at the door: `adult:chip` → `adult:door` →
`adult:gate_ok` said a parent found the pill, found the row and got in, and then the data went dark.
We could not see which rail group they open, whether anyone ever reaches Læring to set a difficulty,
or whether the "Send feedback" door is ever found. `adult:rate` was the single exception, and only
because it had been added for one specific question.

One key per pane — the six `AdultGroupId` groups plus the rail footer's `feedback` destination, which
is deliberately not a group. Seven rows a day.

**Three decisions inside it, each a standing cost:**

- **ONE PER PANE, NEVER ONE PER CONTROL.** Per-control counting is dozens of keys, forever, for a
  surface a handful of adults open — at these volumes almost all of those rows would read 0 or 1,
  which is noise dressed as data. `usageEvents.test.ts` fails if any key names an IA *item*.
- **SOME TAPS ARE SENSITIVE BY SHAPE, and pane-level counting avoids them by construction.** That
  someone opened Læring is uninteresting; that someone pressed "Slet kontoen helt" is a different
  thing, and at single-digit volumes a destructive-action counter plus a date is closer to identifying
  than anything else in this table. **Nothing in the two danger blocks is counted**, and nothing in
  them should be without a question that specifically needs it.
- **THE SURFACE IS NOT ROUTED,** so none of this can ride `reportRoute`: it is a MUI `Dialog` and
  `location.pathname` never moves. The count is therefore taken from the `pane` STATE in
  `AdultSettings.tsx`, in one effect on `[open, pane]` — **not** from the handlers. `pane` is already
  set from three places (the rail, the footer's feedback row, the restore-on-open), a fourth will be
  added one day by someone who does not know a counter rides on it, and a missed handler fails
  silently: the number stops moving, which reads exactly like "no parent opened it". Pinned by
  `lib/usageEndpoint.test.ts`.

The keys are hand-written in `usageEvents.ts` rather than derived, because that module must stay
import-free for `api/usage.ts` — so a test joins them to `ADULT_IA` and fails if the rail gains or
loses a group. They BATCH, unlike the other funnels: a parent moves between panes within seconds, and
no pane marks the end of a sitting the way `adult:gate_fail` does.

---

### 9.5 Byggeklodser (staging) — `krea:built_blocks`

**The question it answers.** `route:krea_blocks` says the 3D block game was opened. For a new kind of game
(turning a 3D plate, a press preview) the open question is whether children then actually build, so this
fires **once per opening, at the 5th block placed** (`BUILT_AT` in `ByggeklodserGame.tsx`), and
`built / opened` is the engagement rate (owner, 2026-11-07: "make sure we have usage stats in this game").

**It is not a finish.** Free build has none and earns nothing, for the same Lepper reason as Fri Tegning
(§9.3); the child never sees the count and nothing in the game changes when it fires. It is reported from
the game's one resolver (`place()`), so a tap and a drag both count. Guarded by `lib/usageEndpoint.test.ts`.
The route is staging-only until the game releases, so production sees neither key yet.

---

### 9.6 2026-11-28 — first try per game, played-30s per game, device bucket, `session:30min`

Read against 30 days of production (~70 sittings/week) before adding anything. Four additions, all in
the same `day × event × version` table — **no new column, no migration, no new App Privacy data type.**

- **`task:<game>:first` / `:retry`** (15 quiz games, 30 keys). Difficulty is static and tuned by hand,
  and the tuning had nothing to read. One per completed task from `useTaskRun.completeTask(firstTry)` —
  the one seam every task game shares — so `first / (first + retry)` is a first-try rate per game per
  day. Krea (always `firstTry: true`, already has `krea:finished_*`) and memory (never reaches
  `useTaskRun`) are excluded; a test scans `src/components` for task gameIds so a new quiz cannot ship
  uncounted.
- **`stay:<game>`** (every game route; never doors, home, Min Bog or the info pages). One per visit that
  lasts 30 s of ACTIVE time — the session ladder's clock, so background time never counts. It
  complements the ladder rather than replacing it: `session:*` is the length of the sitting and cannot say
  which game held the child. **Door counts are NOT interest** — every back arrow lands on a door, so
  `route:door_*` ran ~4× the game opens; `stay:x / route:x` is the reading to use.
- **`platform:{ipad,iphone}_app` / `{ipad,iphone,android,desktop}_web`**, in the same request as every
  `app_open`. Six buckets, never a model, OS version, screen size or locale (each alone harmless, together
  a fingerprint). iPadOS reports a desktop "Macintosh" UA in Safari and the WKWebView, so an iPad is that
  plus a touch screen. Question it answers: how much iPhone-only work (the zoomed header) is worth.
- **`session:30min`** — 22% of sittings already passed 15 minutes, so the ladder's top was cut off.

**Considered and NOT added:** the active difficulty level (only 3 visits to Læring in 30 days, so it would
measure the default); audio/TTS failure counts from the device (Apple's "Other Diagnostic Data" — a new
App Privacy type plus a `PrivacyInfo.xcprivacy` change, i.e. a new binary; count live synthesis on the
server in `api/tts-azure` instead if it is ever needed); any per-install id, hour, OS version or model.

**App Store Connect: no change.** Everything above is *Product Interaction*, *not linked*, *Analytics*,
already declared (listing.md §3.3) and in `PrivacyInfo.xcprivacy`. No third party is involved, so
Guideline 1.3 has no subject. The privacy policy's enumeration of what is counted was updated (DA and
EN — the EN one had been stale since 1.2) and its date moved to 28 November 2026.

---

## 10. Naming: it is the SETTINGS AREA

Owner, 2026-10-17: **do not call it "the adult area" or "adult tools" in writing.** It is the
**settings area**, and child-facing it is `Indstillinger`. The old phrasing describes who it is for
rather than what it is, and the app's own label has said `Indstillinger` since 2026-09-05.

Existing CODE identifiers are deliberately NOT renamed: `AdultSurface`, `AdultSettings`,
`ADULT_EVENTS`, `adultSurfaceBus`, the `barn.` / `konto.` item ids. And the shipped event keys
`adult:chip` · `adult:door` · `adult:gate_ok` · `adult:gate_fail` · `adult:rate` **must keep their
names**: renaming an event splits its time series for nothing a reader gains (§9.1 is the full argument
for when that price IS worth paying — this is not one of those times). The rule is about prose.
