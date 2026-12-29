# App Store listing — copy, assets and the submission checklist

Companion to `tmp-prd-app-store-ios.md` (the route and the blockers). This file is the **paste-ready
store listing**: every text field, the icon, the screenshot plan, and the App Store Connect questions
nobody warns a first-time submitter about.

Character counts below were measured, not estimated. App Store Connect counts **characters, not bytes**,
so `æøå` cost one each. Field limits confirmed for **Name (30)** and **Subtitle (30)** at
https://developer.apple.com/help/app-store-connect/reference/app-information/ (read 2026-08-06). The
limits for Description (4000), Keywords (100), Promotional Text (170) and What's New (4000) are
**UNKNOWN from a first-party read** — the ASC reference page for localizable properties 404'd. Every
draft below is comfortably inside those numbers, so the risk is nil either way, but re-check in ASC,
which shows a live counter.

---

## 1. Text fields

### 1.1 App name — 30 char limit

**SETTLED. Paste these two exactly:**

| Field | Value | Chars |
|---|---|---|
| **Name** | **`Børnelæring: ABC, tal, engelsk`** | 30 / 30 |
| **Subtitle** | **`Førskole, 0. og 1. klasse`** | 25 / 30 |

**Why this split.** Apple indexes name + subtitle + keywords as a single pool, so the two fields are one
budget and neither has room for both ideas. The name therefore carries the **subjects** — including Engelsk,
which the first draft left out of the indexed pool entirely — and the subtitle carries the **school stage**,
førskole through 1. klasse, which is the actual audience. Together they cover brand, all three subjects and
the full age span, which no single 30-character field can.

The name sits **exactly at 30**, so treat it as frozen: any later tweak breaks it and needs a re-count.

Superseded, for the record: `Børnelæring: Alfabetet og Tal` / `Lær bogstaver, tal og farver` — named no
school stage and omitted Engelsk.

Danish terminology, since it decides the search terms: **børnehaveklasse** is grade 0 (age ~6) and is what
parents type; **0. klasse** is the same thing written numerically; **indskoling** is the official term for
the 0.–3. klasse span; **førskole** covers everything before that. Option A's subtitle spells out `0. og
1. klasse` because that is what a parent scanning a store page recognises, and `børnehaveklasse` and
`indskoling` are picked up by the keywords instead.

**Do not claim curriculum alignment.** "Følger Fælles Mål" or similar is a factual claim about the Danish
national curriculum that this app has never been mapped against, and metadata claims are a Guideline 2.3.1
problem. Describing the age and stage it *suits* is fine; asserting it implements the curriculum is not.

**Name availability can force a change and is only settleable in App Store Connect** — the name is reserved
when the app record is created, and "Børnelæring" is an ordinary Danish compound noun, so a collision is
plausible. **UNKNOWN until you try it.** If `Børnelæring` itself is taken, the fallbacks in order are
`Børnelæring ABC: 0.-1. klasse` (29), `Min Børnelæring: ABC og tal` (27), then bare `Børnelæring ABC` (15).
Counts verified. Keep the subtitle unchanged — a collision is on the name only.

### 1.3 Keywords — 100 char limit, comma-separated

**LIVE IN ASC as of 2026-09-05** (written via the API, read back identical):

```
alfabet,bogstaver,læse,stavning,regning,matematik,skolestart,tegne,børnehaveklasse,børn,spil
```

**1.3 (owner, 2026-10-18): `indskoling` → `tegne`** so the Krea drawing area is findable; 92 characters,
8 spare. Written to the 1.3 record and read back. (Until 1.3 is live, the 1.2 set below is what searches hit.)

**Was 97 characters, 3 spare (1.0–1.2).** Nothing here repeats `børnelæring`, `abc`, `tal`, `engelsk`, `førskole` or
`klasse` — those are already indexed from the name and subtitle, so repeating them buys nothing.

**What search actually reads, first-party** (https://developer.apple.com/app-store/search/ and
/app-store/product-page/, both read 2026-09-05): results come from *"text relevance (matches for your
app's title, subtitle, keywords, and primary category), as well as user behavior"*. So the indexed pool
is those four fields and nothing else. Two corollaries people get wrong here:

- **The description is NOT indexed.** Apple's product-page guidance says outright: *"Don't add
  unnecessary keywords to your description in an attempt to improve search results."* The description
  earns the *download*, not the *impression*, and its first sentence is the part read without tapping
  "more". So write it for a parent, never for the algorithm.
- **Promotional text is not indexed either** — *"promotional text doesn't affect your app's search
  ranking so it should not be used to display keywords."*

**Why this set, replacing the 95-char one that shipped first.** That set left five words a Danish parent
of a 5–7-year-old plausibly types out of the pool **entirely**, which is an objective gap rather than a
guess about volume:

| Added | Why it was missing |
|---|---|
| `alfabet` | the pool had `ABC` and `bogstaver`, never this |
| `læse` | `læsning` is a DIFFERENT token — "lær at læse" matched nothing |
| `børn` | **`Børnelæring` is one token**, so `børn` alone never matched the name |
| `skolestart` | the Danish word for exactly the transition this app is for |
| `spil` | see below |

Dropped to pay for them: `plus` and `minus` (nobody searches those standalone, and both are in the
description where they belong), `dansk` (ambiguous — the language or the school subject?), `farver`
(the weakest of the five section names as a search term), and `læsning` folded into `læse`.

**`spil` is deliberate and reverses an earlier rule here.** The previous note said to avoid
`app`/`spil`/`gratis` because "Apple ignores or penalises these". The real rule is narrower — don't
repeat your own **primary category**, since it is indexed anyway — and this app's primary category is
**Education**, not Games. So `spil` is a targeting choice, not a wasted slot. Flagged because the
first-party page that would settle it (ASC reference → localizable properties) **404s, and a 404 is
UNKNOWN, not a finding.**

**RELATIVE SEARCH VOLUME HERE IS JUDGMENT, NOT MEASUREMENT.** There is no Danish App Store volume data in
this repo and none was consulted. What *is* measured is coverage: which tokens exist in the indexed pool
and which do not. Treat the ranking of the terms as an opinion and the gaps as fact.

**Keywords can only be changed by submitting a version**, so this is settled before v1.0 goes in, not
after. Alternatives considered and rejected by the owner (2026-09-05): swapping `spil` for `tælle`, and
keeping `farver` at the cost of `børnehaveklasse`.

### 1.3b A second keyword pool: the English (U.K.) locale — WRITTEN TO ASC 2026-10-11, SHIPS WITH 1.3

**State 2026-10-11:** the 1.3 version record was created early (no build, `PREPARE_FOR_SUBMISSION`) the
day 1.2 went live, and every en-GB field below was written via the API and **read back identical** —
name, subtitle, privacy URL, description, keywords, promotional text, support URL, and the header image
(`header:upload` places it on every locale). It goes live only when a 1.3 build is attached and approved.
**Still owed at 1.3 submission: an en-GB "What's New"** (and the da one) — it is null on a fresh record.
If the next release is not "1.3", rename the version string rather than creating another record.

**Why.** After the first month (2026-09-10 → 10-09: 276 impressions, 81 page views, 58 downloads) the
listing converts fine and is barely seen — ~10 impressions a day. The da pool above is full. Third-party
ASO tools report that the **Danish storefront also indexes English (U.K.) metadata, at full weight**
(AppFollow's storefront table: *Denmark | Danish | English (U.K.)*). **Apple does not document this —
treat it as likely, not settled.** If it holds, an en-GB locale buys a second name + subtitle + 100
keyword characters, all searchable in Denmark. Owner decision 2026-10-10: ship it in 1.3.

**Two indexing rules it relies on** (same sources): a token used in one locale is wasted if repeated in
the other, and tokens from different locales never combine into one query — so a phrase that matters
("learn danish") must live inside ONE locale.

**Who SEES it.** Only a Danish-storefront user whose device language is English (Denmark is the only
territory, §3.2). That is mostly expat families whose children attend a Danish børnehaveklasse — a real
audience, and the one "Learn Danish ABC" is written for. The §1.5 objection to an English listing (it
invites English speakers to download a Danish-only app) does not apply to them, and the description
below says outright that all speech is Danish. **The keyword field is never displayed**, which is why it
can carry Danish words.

| Field | Value | Chars |
|---|---|---|
| **Name** | `Børnelæring: Learn Danish ABC` | 29 / 30 |
| **Subtitle** | `Letters, numbers & colours` | 26 / 30 |
| **Keywords** | see below | 100 / 100 |

```
læring,læringsspil,farver,tælle,læsning,stave,lær,ord,dansk,skole,vendespil,plus,minus,kids,alphabet
```

**2026-10-18: `huskespil` → `vendespil`** — the memory game was renamed Vendespil for 1.3, and it is the
word Danish parents search; same length, still 100/100, no overlap with the da pool.

**Measured, not estimated:** no keyword repeats a da token (name, subtitle or keywords) or an en-GB
name/subtitle token. The name's `børnelæring`/`abc` overlap the da name — unavoidable, the brand stays.
`farver`, `tælle`, `plus`, `minus`, `dansk` are the five words §1.3 had to drop for room; `læring` matters
because `Børnelæring` is ONE token, so "læring for børn" never matched it. Dropped for room here:
`phonics`, `maths`, `år`.

**Description** for this locale: the §1.5 English text (corrected for 1.3 — 20 games, no microphone game).
Screenshots: none needed; a locale without its own falls back to the primary's.

**Promotional text (en-GB), 153 / 170** — written 2026-10-11, addressed to the expat parent:

```
Learn Danish letters, numbers and colours, with every word read aloud by a clear Danish voice. For ages 5–7. No ads, no in-app purchases and no tracking.
```

**How it was done** (a version WAITING_FOR_REVIEW locks both the version and the app info, verified
2026-10-10, so it had to wait for 1.2 to clear review): `appInfoLocalizations` POST `en-GB` on the
editable appInfo (name, subtitle, privacyPolicyUrl copied from `da`), then `appStoreVersionLocalizations`
POST `en-GB` on the 1.3 record (description, keywords, promotionalText, supportUrl). **Read every field
back** — a paste truncated the da description once (§1.4). After 1.3 is live, watch Impressions in App Analytics
for 2–3 weeks; if nothing moves, the indexing claim was wrong for Denmark and the locale costs nothing to
leave in place.

### 1.4 Description — Danish (primary)

**Rewritten for 1.3 (2026-10-17):** "Fem verdener, 20 spil" → "Fire døre, 25 spil" and the area list
follows the four front-page doors (Krea + Fyld Båden released). The old Ordleg bullet's mic-game wording
goes with it. `desc:sync` writes this onto the 1.3 record; the en-GB text in §1.5 changed in step.

The bullet character is `•` (U+2022), not an emoji, so it is consistent with the app's no-emoji rule.

**LIVE IN ASC as of 2026-09-05, and it had to be repaired.** A read of the live version found only
**523 of these 1457 characters** — the text stopped after the FEM OMRÅDER list, so the store page was
missing *everything* that answers a parent's actual objections: no ads, no in-app purchases, no
tracking, no account needed, works offline, and the whole FOR DE VOKSNE section explaining the parental
gate. Almost certainly a paste that got cut. Nothing flagged it: ASC accepts a short description
happily, and the length is only wrong against this file. **Re-read the live value rather than assuming
the paste landed** — the API round-trip is in `.claude/rules/ios-shell.md`. Restored via the API and
verified byte-identical on read-back, all four sections present.

```
Børnelæring er en rolig, dansk læringsapp til børn i førskolealderen og i 0. og 1. klasse. Fire døre, 26 spil og en tydelig dansk stemme, der læser alt højt — så barnet kan spille selv, også før det kan læse.

FIRE DØRE
• Bogstaver og Ord — find bogstaver, hør deres lyd, stav og læs korte ord
• Tal — tæl, sammenlign, læg sammen og træk fra, find det tal, der mangler, og lær at løse en professorterning
• Engelsk — de første engelske ord, læst op af en engelsk stemme
• Farver og Krea — kend farverne og bland dem, tegn frit eller trin for trin, farvelæg, lav perleplader og byg med klodser

EN BOG FULD AF BELØNNINGER
Barnet samler klistermærker i sin egen bog. Der er én vej og én belønning ad gangen, så det er let at se, hvad der kommer næst. Ingen point, der forsvinder, og ingen konkurrence mod andre.

LAVET TIL BØRN
• Ingen reklamer
• Ingen køb inde i appen
• Ingen sporing og ingen analyseværktøjer fra tredjeparter
• Ingen konto nødvendig for at spille
• Al tale er dansk, syntetisk og lavet på forhånd, så spillene virker uden internet
• Tegninger og perleplader deles aldrig med andre

FOR DE VOKSNE
Under "Indstillinger" kan du vælge sværhedsgrad, oprette flere børneprofiler og læse hvad appen sender hvorhen. Området er beskyttet af en opgave, et barn ikke kan løse. Appen bruger ikke mikrofon. Kameraet bruges kun i Professorterning, hvor det læser farverne på barnets egen terning: det spil kræver en rigtig terning og et ja til kameraet. En voksen skal sige ja først, og billedet bliver aldrig gemt eller sendt. Synkronisering mellem enheder kræver en konto.

Appen er skrevet til en 5-årig dreng af hans far. Den passer til børn fra omkring 5 år, gennem børnehaveklassen og ind i 1. klasse.
```

### 1.4b "Nyheder" (What's New) — 1.1

**Required for every update, and it is `null` on a fresh version record**, so it is the field most easily
forgotten: nothing fails, and the release notes simply read as blank on the product page.

Two deliberate choices, recorded so they are not re-litigated as oversights:

- **The removal is the first line.** A parent whose child used "Sig et Ord" will notice it is gone, and
  discovering an empty space is worse than being told. In a Kids Category app it also reads as a gain:
  no microphone, no camera.
- **The anonymous counter is disclosed here too**, even though the privacy policy already covers it
  properly. This listing leans hard on *"ingen sporing"*, so a parent who opens the policy will meet a
  new entry; better they meet it here first.

```
Denne opdatering rydder op og retter det, der drillede.

• Appen bruger nu langt mindre strøm og data. Især uden internet, hvor den før arbejdede i tomgang.
• Musikken er dæmpet, og den toner ud, når et spil åbnes, så stemmen kan høres.
• Mikrofonspillet "Sig et Ord" er fjernet. Appen bruger nu hverken mikrofon eller kamera.
• Glemt kode til de voksnes område kan nu nulstilles. Før lå knappen bag den lås, den skulle åbne.
• Log ind er blevet enklere: Google eller Apple, og ikke andet.
• Spillene fylder skærmen bedre på telefon, når den ligger ned.
• "Rapportér et problem" hedder nu "Send feedback" — skriv gerne, også hvis det bare er en idé.
• Appen tæller nu anonymt, hvor ofte hvert spil åbnes. Ét tal pr. dag pr. spil, aldrig noget om hvem eller hvilken enhed. Det står i privatlivspolitikken.
```

**Two lines were promises the app could not keep. Both are TRUE now** — re-checked 2026-09-05, because a
description that overstates the app is a Guideline 2.3.1 rejection and the easiest one to avoid:

- **"Ingen konto nødvendig for at spille"** — true since the guest path shipped in Phase A1.
- **"Al tale … så spillene virker uden internet"** — true since Phase B1 bundled the assets into the
  binary (`webDir: dist`, no `server.url`). **It was still false in two places until 2026-09-05**, and
  not in a way anyone would have guessed: Hukommelsesspil's two board instructions were composed inline
  in `MemoryGame.tsx`, so the prebake enumerator could never see them and they reached live Azure
  instead of a bundled clip — i.e. those two lines genuinely did *not* work without internet. Fixed in
  `bdbd7d7`, found by `docs/qa.md`'s audio sweep. **Before submitting, confirm `npm test` is green**:
  `memoryPhrases.test.ts` is now what keeps this sentence honest.

The last line is deliberate. "Skrevet til en 5-årig dreng af hans far" is true, it explains the absence of
monetisation better than any feature bullet, and reviewers read descriptions.

### 1.4c "Nyheder" (What's New) — 1.2

**The description (§1.4) does not change for 1.2.** Nothing in this release adds a game, removes one, or
changes what the app collects — "20 spil" is still right, and the description's privacy paragraph is
untouched. **The privacy POLICY did change** (`73a06d5`: a reminders section in both languages, dated
9 Oct 2026) — that is the page the policy URL serves, not listing copy, so nothing here needs editing for
it; but don't read "untouched" as covering the policy. Only this field is new. Check it is not `null` on
the 1.2 version record before submitting; it does not carry over from 1.1.

**1.2 also asks for the app's FIRST device permission** — notifications, for the opt-in weekly reminders
(Re-engagement PRD-01). That changes the App Review note (§3.3) and nothing in App Privacy: the reminders
are local, nothing is sent, and the `notify:*` funnel rides the existing anonymous counter.

Three choices worth recording, so they are not re-litigated:

- **The default skin gets its own bullet, and it names the exception in the same breath.** A parent whose
  child already plays in Regnbue would otherwise read "appen åbner nu i Dinosaur-verdenen" as a change
  being done *to* them. A stored skin still wins (`defaultThemeId`, `224f554`), so the honest line says
  both halves — and a child who has never chosen one genuinely does land somewhere new.
- **The variation bullets name the games, not the mechanism.** "Opgaverne varierer mere" is true of
  everything and tells a parent nothing; "Plus og minus spørger også 4 + ? = 6" is what they will
  actually see over a shoulder. The format bag, the prompt pools and the per-level tables are
  implementation and stay out.
- **Small fixes go under one "fejlrettelser" line, not their own bullets** (owner, 2026-10-10). The
  drag-follows-the-finger fix and the "tog" pronunciation were drafted as bullets and cut: the list is
  for what a parent will notice, and the fixes are better felt than announced.

```
Denne opdatering giver spillene mere variation — og en roligere lyd.

• Otte spil stiller nu opgaven på flere måder. Plus og minus spørger også "4 + ? = 6", Sammenlign beder om det mindste tal, og Hvad Mangler tæller baglæns.
• Farvejagt har fået 12 nye ting at finde, så den samme farve ikke viser de samme billeder hver gang.
• Ram Farven spørger nu også den anden vej: "rød og blå — hvad bliver det?"
• Bogstav Quiz viser flere forskellige billeder til hvert bogstav. Å er blevet en ål.
• Læs Ordet og Stav Ordet har fået mange flere ord, og er blevet lettere på Let.
• Nuancer og Hukommelse følger nu sværhedsgraden bedre.
• Hvis I vil, kan appen nu sende en venlig påmindelse, når den ikke har været åbnet i en uge — højst tre i træk. Slå det til eller fra under Indstillinger → Påmindelser.
• Musikken i Regnbue og Rummet er skiftet ud med noget roligere, og lyden, når en menu åbner, er fjernet.
• Nye installationer åbner i Dinosaur-verdenen. Har barnet allerede valgt en verden, bliver det i den.
• Diverse fejlrettelser og små forbedringer.
```

### 1.4d "Nyheder" / "What's New" — 1.3 (da + en-GB, BOTH required)

1.3 = "everything" (owner, 2026-10-17): Krea, Fyld Båden, the four doors, the "new" stars, calmer
answer sounds, "Bedøm appen". Bullet lines were drafted by the sessions that built each feature. The
counter's new events are deliberately NOT mentioned (its session's advice: nothing for a parent to do).

```
Denne opdatering har fem nye spil — og en ny forside.

• Nyt område: Krea. Tegn frit, tegn med trin for trin, farvelæg og lav perleplader. Tegningerne bliver på enheden og gemmes ikke.
• Ny regneleg: Fyld Båden. Barnet lærer tiere og enere ved at laste fisk og fiskekasser på en fiskerbåd.
• Forsiden har fået fire døre: Bogstaver og Ord, Tal, Engelsk og Farver og Krea. Hver dør siger sit navn højt, så børn der ikke kan læse endnu, kan finde vej.
• Nye spil har små stjerner, indtil barnet har prøvet dem.
• Roligere lyde, når barnet svarer rigtigt eller forkert.
• Under Indstillinger kan I nu give appen en bedømmelse i App Store.
• Diverse fejlrettelser og små forbedringer.
```

en-GB (shown only to English-language devices on the Danish store — mostly expat parents):

```
Five new games — and a new front page.

• New area: Krea. Draw freely, draw step by step, colour in and make bead pictures. Drawings stay on the device and are not saved.
• New maths game: Fill the Boat. Children learn tens and ones by loading fish and fish boxes onto a fishing boat.
• The front page now has four doors: Letters and words, Numbers, English, and Colours and Krea. Each door says its name aloud, so children who can't read yet can find their way.
• New games carry small stars until your child has tried them.
• Calmer sounds for right and wrong answers.
• Under Indstillinger (settings) you can now rate the app on the App Store.
• Bug fixes and small improvements.
```

**Promotional text 1.3** (any time, no review): da adds drawing —
`Fra førskole til 1. klasse: bogstaver, tal, farver, tegning og engelsk, læst højt af en tydelig dansk stemme. Ingen reklamer, ingen køb inde i appen og ingen sporing.`
en-GB — `Learn Danish letters, numbers and colours — and draw, colour in and make bead pictures — with every word read aloud by a clear Danish voice. No ads, no in-app purchases.`

**App Review note, 1.3 addition** (append to the 1.2 note):
*"NEW IN 1.3: a drawing area (Krea) and a place-value game (Fyld Båden). Drawings and bead boards exist
only on the device for the current session — nothing is saved, uploaded, shared or shown to anyone
else; there is no gallery, export or chat. The settings area gains a "Bedøm appen" row that opens the App
Store's review page; like every external link it sits behind the parental gate."*

### 1.4e "Nyheder" / "What's New" — 1.3.1 (written to ASC 2026-11-05, extended 2026-11-08, read back)

Description, keywords, screenshots order and header carried over from 1.3 unchanged; all 12 shots
re-taken 11-05 (in-game name pill, centred titles, new pier, the grouped Perleplade picker). Re-shot
again 11-08 at bee99af and diffed: only random quiz letters / animation frames moved, so the 11-05 set
stands. **1.3.1 ships from bee99af or later, not build 44** (owner: "prepare the release", 11-08), so it
also carries the narration pauses + wait-for-the-voice, "dør" lexicon v3, Krea undo/hold-to-clear and
iPad landscape-only (e12798a). **Byggeklodser SHIPS in 1.3.1** (owner 2026-11-08, after his own iPad
testing; gate deleted in eebd157), so the description says 26 games and **shot 4 is now Byggeklodser**
(was the Perleplade picker; order unchanged). How it was made: a scripted build through the game's DEV
hook `window.__blocks.project` — every placement verified against `data-blocks-cells` and a stray tap
undone, layers built far-to-near — on Normal (open world, sun) with two wheel zoom-ins: a brick house
with door, windows, red roof and chimney, a tree, a rainbow tower and flowers. Plain taps on projected
points miss when something nearer covers the face, which is why the first attempts came out jumbled.

```
Nyt i Krea: Byggeklodser — og mange små forbedringer.

• Nyt spil: Byggeklodser. Byg huse, tårne og hele byer af klodser i træ, mursten, sten, metal og glas — med døre og vinduer.
• Krea har fået mange flere billeder: flere tegninger i Tegn med Mig og Farvelæg, og flere mønstre og plader i Perleplade.
• Beige er kommet med blandt farverne.
• Tegn: træk med et stempel for at lave en hel række.
• Fortryd virker nu i alle Krea-spil, også Perleplade. Hold "Ny …" nede for at starte forfra.
• Perleplade: større mønsterbillede, og perlen svæver lige over fingeren.
• Fyld Båden: kajen og båden står bedre, og hornet kan trykkes.
• Stemmen holder en lille pause i spørgsmålene, og en ny opgave venter, til stemmen er færdig.
• Barnets navn vises nu også inde i spillene.
• På iPad vises appen nu altid på langs og i fuld skærm.
• Mange små rettelser i layout på iPhone og iPad.
```

en-GB: the same bullets in English (ASC is the copy of record; "Draw with Me", "Colour In", "Bead
Board", "Fill the Boat").

### 1.4g "Nyheder" / "What's New" — 1.3.2 (record created + written to ASC 2026-11-29, read back MATCH)

Version bumped in 7bdb43d. Collected from the open sessions in two rounds, 2026-11-28 and 2026-11-29. Each change is pushed.
- feedback from every screen: 9cdb383, efc00c6, 4a73ae7, 9f92fc7, 144bac4
- Byggeklodser starts square-on and close, with still clouds and tree clumps: ee241d0
- Byggeklodser draws about 3× cheaper on the A10X: 5fc64da
- usage counters and the privacy-policy wording: cfbd809
- **Byggeklodser PRD-04** (e6db829…f4da2bf):
  - pieces: models, people, animals, five or more picture tabs, playground, garden, vehicles, flagpole
  - roads with lanes and Danish junctions
  - Underlag ground painting
  - pond floaters
  - Gentag (redo)
  - saved view
  - two-finger pan/pinch/twist
  - new prebaked names (approve-all, unheard)
- crawlers no longer counted, robots.txt: e7f6fe8, from session 9a. Internal, so it is not listed in What's New. From 1.3.2, `app_open` means a session with a real tap, so web opens may dip slightly; that dip is bot noise, not lost users.

Plus the header recomposition in §2.4, which is still TODO.

**The "smoother on older iPads" line is HELD.** Rung 3 is UNKNOWN. f8c324e redraws the pond and the flag at 20 fps while they are in view, which eats into the 5fc64da savings. Add the line only if the owner confirms it feels smooth on the iPad with a pond or a flag on screen.

**App Privacy answers are unchanged:**
- no new data types
- no new permissions
- `PrivacyInfo.xcprivacy` untouched

The live privacy/support text (`legalContent.ts`, PRIVACY_UPDATED 28 Nov 2026) is already deployed with the web build, so ASC needs no action for it.

**Still open before submitting:**
- ~~Shot 4~~ **DONE 2026-11-29.** Re-shot in both slots on Normal:
  - Scene: a brick house with door, window and one-tap roof; flagpole; road with the Golf and a red car; pond with duck and boat; pines, an apple tree, animals, kids, a mailbox and a swing.
  - View: turned 3/4 and framed on the Dyr tab.
  - Made with synthetic taps and hold-strokes aimed by `window.__blocks.project`, with `roam(false)`. Alpha was flattened, because WebKit PNGs carry alpha and ASC rejects it.
  - Uploaded with `shots:upload`, and `shots:check` reports all 12 match.
- **Other shots:** they show the old header without the speech bubble. Retaking them is optional and cosmetic.
- **iPad check by the owner:**
  - Feedback sheet: whether the keyboard covers it, and whether narration stops when it opens.
  - Byggeklodser feel:
    - hold-to-paint
    - one-finger turn
    - road drawing
    - the cost of the roaming floaters and the flag
    - snow and sand
- ~~Header image~~ **DONE 2026-11-29.** Recomposed for the iPhone safe area (§2.4) and placed on 1.3.2.
- **Still owed:**
  - a build of 1.3.2 from Codemagic, attached to the record
  - the owner's iPad checks above
  - a look at ASC → Preview per device

```
Byggeklodser er blevet meget større — og du kan sende feedback fra alle skærme.

• Byg veje med striber, vejkryds og hajtænder – bilerne holder i deres egen vognbane.
• Nyt underlag: græs, jord, sand, sne og vand – hold fingeren og træk for at male.
• Ænder, fisk og både svømmer rundt i dammen.
• Flere klodser: dyr, mennesker, legeplads, have, køretøjer og en dansk flagstang.
• Ny "Gentag"-knap ved siden af "Fortryd", og byggeriet åbner, hvor du slap.
• Byggeklodser starter tættere på, med pladen lige foran dig, og himlen har fået skyer.
• Send feedback fra enhver skærm: tryk på taleboblen øverst til højre. En voksen bekræfter med kode eller et regnestykke, før beskeden sendes.
• Privatlivspolitikken beskriver nu præcist, hvad appen tæller anonymt.
```

```
Byggeklodser has grown a lot — and you can send feedback from any screen.

• Build roads with lane markings, junctions and give-way triangles – cars drive in their own lane.
• New ground: grass, soil, sand, snow and water – hold your finger down and drag to paint.
• Ducks, fish and boats swim around the pond.
• More pieces: animals, people, a playground, a garden, vehicles and a Danish flagpole.
• A new redo button next to undo, and your build reopens where you left it.
• Byggeklodser now opens closer in, square on to the board, with clouds in the sky.
• Send feedback from any screen: tap the speech bubble in the top-right corner. An adult confirms with the passcode or a quick sum before anything is sent.
• The privacy policy now says exactly what the app counts anonymously.
```

### 1.4h "Nyheder" / "What's New" — 1.3.3 (written to ASC 2026-12-12, read back MATCH; SUBMITTED 2026-12-13, build 65)

**State in ASC, 2026-12-12:**
- 1.3.2 (build 61) is READY_FOR_SALE.
- The 1.3.3 record is PREPARE_FOR_SUBMISSION, release type AFTER_APPROVAL, with no build attached yet.
- Carried over from 1.3.2: description, keywords and the 12 shots (`shots:check` OK). The header was re-placed on da and en-GB (`header:check` OK).
- The App Review notes were corrected and read back as MATCH:
  - The 1.3/1.3.1 paragraphs said Krea "nothing is saved"; they now say it is kept on the device only.
  - Added NEW IN 1.3.2 (the feedback bubble, gated on Send).
  - Added NEW IN 1.3.3 (Krea pieces kept on the device, never sent, not synced).

**What ships in 1.3.3:**
- a725284: version bump to 1.3.3 (package.json, package-lock, `MARKETING_VERSION`).
- 3780d26: unfinished Krea pieces survive the app being closed, for guests and children.
  - They are kept in `localStorage` per child, on the device only.
  - They are cleared on "Ny …", on resetAll and when a profile is deleted.
  - `legalContent.ts` gained a bullet for it.
  - App Privacy answers are unchanged: Apple covers only data that leaves the device.
- e3ec472: a failed title-font fetch is no longer uploaded as a crash. Internal.
- 2b93774 + 3742b0b: the Byggeklodser panel folds to one bar on EVERY device, via a small drawer handle. Phones start folded; tablets and desktop start open with the panel rects unchanged. It is in What's New.
  - Shot 4 (iPad and iPhone) predates the handle, and the iPhone shot shows the panel open, which is no longer the phone's starting state. Both are still real, reachable states, so a re-shoot is optional (owner's call).
- 7b0e507: a DEV-only `window.__krea` probe handle. Not in the deploy build.
- **Server-only**, live on the Vercel deploy and not in the binary, so not in What's New:
  - f3eaf88: `AUTH_ALLOWED_EMAILS='*'` opens sign-up to everyone. It needs the env var set on production.
  - 4a6e0ea: a per-account character budget on live Azure TTS.
  - 01d272b: a progress PUT is capped at 128K characters.
- Also in the binary, covered by "Mindre rettelser":
  - cca583a: a guest who only played Krea is offered the move to the first child.
  - c686bbe: the hold ring loses its grey disc.

**Pre-submit re-check 2026-12-13 at ae3dbb5** (after the owner's staging test, "everything seems to work"):
- Gate green: tsc, lint 0 errors, `npm test` 1275/1275, build, `context:check`, `audit:check`.
- ASC 1.3.3 is PREPARE_FOR_SUBMISSION, AFTER_APPROVAL, with no build yet.
  - What's New (da, en-GB) reads back as below.
  - The review notes, `shots:check` and `header:check` all match (header from 25df6d7).
- Unchanged and still valid:
  - age rating 4+ (Kids 6–8, parental controls, no UGC);
  - content rights DOES_NOT_USE_THIRD_PARTY_CONTENT;
  - `ITSAppUsesNonExemptEncryption` false;
  - privacy and support URLs (both 200).
- Accounts PRD-03 (sync) is NOT implemented, so Krea stays device-only. The privacy policy, the review notes and the App Privacy answers all say so, and nothing on master claims otherwise.
- **Open sign-up (f3eaf88) review, 2026-12-13.** Fine:
  - sign-in lives only in the Konto pane, behind the parental gate;
  - Apple sits beside Google;
  - "Slet kontoen helt" deletes the account in-app (5.1.1(v));
  - the privacy policy covers account data, EU hosting, retention and deletion for any adult;
  - no demo account is needed, because sign-in is optional.

  The TTS budget (4a6e0ea) and the 128K PUT cap (01d272b) are server-only and change no disclosure.

  **Gap:** better-auth stores the adult's **name** from the OIDC profile, and the policy says so. But neither App Privacy nor `PrivacyInfo.xcprivacy` declares Name; both list Email, User ID, Gameplay Content, Product Interaction and Crash Data. The fix is to add Contact Info → Name (linked, App Functionality, no tracking) in ASC. That is a UI-only edit with no build, and App Privacy is not API-readable.

  Also, the policy line "dit navn fra Google-login" omits Apple. Fixing either the manifest or the policy wording changes the binary.
- Pre-existing gap since 1.3.1: the privacy text's list of anonymous ticks names a finished drawing or bead board but not `krea:built_blocks`. It is the same anonymous Product Interaction count, so App Privacy is unaffected. Left for the owner to decide, since editing it changes the binary after the staging test.

```
Krea husker nu, hvad barnet var i gang med.

• Perleplader, tegninger og byggerier bliver nu gemt, så barnet kan fortsætte, hvor det slap — også når appen har været lukket.
• Byggeklodser: panelet kan nu foldes sammen til én bjælke, så der er mere plads til at bygge. På iPhone starter det foldet sammen.
• Mindre rettelser.
```

```
Krea now remembers what your child was making.

• Bead boards, drawings and buildings are now saved, so your child can carry on where they left off — even after the app has been closed.
• Byggeklodser: the panel now folds away to a single bar, leaving more room to build. On iPhone it starts folded.
• Small fixes.
```

**Local gate on 2026-12-12, run at f755d3e:**
- tsc OK; lint 0 errors (33 old warnings); `context:check` OK; `audit:check` clean (3388 clips); build OK.
- `npm test`, 1261/1262 pass with 0 failing, on a clean LF worktree of HEAD.
  - In the main tree, 2 Byggeklodser source-grep tests fail. The cause is that the working copy has CRLF while the index has LF (autocrlf); the regexes expect `\n`.
  - This is local only, because Codemagic checks out LF. Seen with `git ls-files --eol`.
- 4a6e0ea landed after the gate. It is server-only and its own session tested it.

**Owner checklist, in order:**
0. DONE 2026-12-12: `npm install` restored `node_modules` (this session's worktree removal had truncated it). Full gate green at 7c9f2e9: tsc, lint 0 errors, `npm test` 1269/1269 after the contextBudget trim, build, `context:check`, `audit:check`.
1. DONE 2026-12-13: master pushed (00db463..35c1dbd, 18 commits). Web, server and the new privacy bullet are live.
2. DONE: `AUTH_ALLOWED_EMAILS='*'` is already set in Vercel production (by the Apple ID-login session). It takes effect with the master push.
3. DONE 2026-12-13 (owner: "everything seems to work"). **Staging build on the iPad.** No git tags (owner rule 2026-12-13). After the master push, run **ios-staging on `master` in Codemagic** by hand, wait for TestFlight, then on the iPad:
   - Start a drawing, a bead board and a block build.
   - Swipe-kill the app and reopen it: each piece should be back where it was.
   - "Ny …" plus a hold clears it, and Fortryd brings it back.
   - Switch child: each child's pieces stay separate.
   - Do the same as a guest (no account).
4. **Production build.** In Codemagic, run "production → TestFlight" (`ios-release`) on master.
5. DONE 2026-12-13: ios-release on master gave **build 65** (VALID, encryption false). The owner added Contact Info → Name to App Privacy, then said "submit 1.3.3". Build 65 was attached and submitted through the API. Read back: WAITING_FOR_REVIEW, AFTER_APPROVAL. **Submit.** Tell the session "submit 1.3.3 when the build is ready". It attaches the build and submits through the API, as for 1.3.2.

### 1.4j Next release: 1.3.4 (owner, 2026-12-13: "yes, use 1.3.4"). SUBMITTED 2026-12-14, build 68

**SUBMITTED 2026-12-14**, pre-approved by the owner, with every condition met:
- **Build:** 68, VALID, encryption false. It was the only 1.3.4 build in ASC: none existed at 06:41 UTC, right after the hold lifted, and 68 was uploaded at 06:47 UTC. The held build never reached ASC.
- **Commit:** the owner started ios-release with origin/master at 5f9e25a, which contains 830aa8a.
- **Gate green on 5f9e25a:** tsc, lint 0 errors, `npm test` 1342/1342, build, `context:check`, `audit:check`.
- **Prod and privacy:** prod `inSync` is true, and App Privacy has Other User Content.
- **Read back:** WAITING_FOR_REVIEW, AFTER_APPROVAL.

**Number.** The owner first said 1.3.5, then settled on 1.3.4. It carries everything on master after build 65's base, plus whatever lands next.

**Version bump DONE** (package.json, package-lock root, both `MARKETING_VERSION`), as a725284 did for 1.3.3.
- Create the ASC record only after 1.3.3 leaves review (WAITING_FOR_REVIEW on 2026-12-13). The owner approved every remaining step in advance ("Do as much as you can. I approve it all", via the orchestrator).
  - A session watches 1.3.3 and then runs a scratchpad script. The script creates the record, writes the What's New below and writes the review notes: the 1.3/1.3.1/1.3.3 sentences reworded, plus NEW IN 1.3.4. Each is read back.
  - **Submit is pre-approved only when all of these hold:**
    - the build is VALID;
    - the gate is green on the build's commit;
    - prod is migrated (`inSync` true). **MET 2026-12-13** (3f0253d): I read `boernelaering.dk/api/schema-health` myself, and it returned `{"tier":"production","inSync":true,"missing":{"tables":0,"columns":0}}`. `profileItem` is in the plugin schema it checks. The public DK page did not yet list Other User Content at 21:08 UTC or on the re-check, though Name is listed, so this is publish lag;
    - App Privacy has Other User Content. This can't be read through the API, so the owner must confirm it. **MET 2026-12-13**: the owner said "App Privacy done, Other User Content published" (App Functionality, linked, no tracking).
  - **Codemagic can't be triggered from here.** There is no Codemagic API token on this machine. With one (Codemagic → Teams → Integrations → Codemagic API) kept outside the repo, `POST api.codemagic.io/builds` could start ios-release. Until then, the owner starts it.
  - **App Privacy also stays the owner's.** No session has a browser tool that can drive ASC, and the API 404s.

**Commits that go in** (running list; append as sessions report):
- c04b3a8…cdd2607 (+ re-break tests): accounts PRD-03 W0–W4. A signed-in child's Krea pieces, practice ledger and newSeen sync through `/api/profile-data` to Neon eu-central-1. Guests are unchanged. Web production waits for the prod migration (the endpoint answers 503 until then).
- f430b4f, 1b519e0: PRD-03 W5 docs and the owner-approved DA/EN policy text. The policy now says "navn fra login", so the Google-only wording is fixed.
- PrivacyInfo.xcprivacy gains `Name` and `OtherUserContent` (linked, App Functionality, not tracking). `capacitorConfig.test.ts` pins both, and was re-broken to confirm it fails without them.

**State 2026-12-14** (after 1.3.3 went READY_FOR_SALE):
- The 1.3.4 record exists: PREPARE_FOR_SUBMISSION, AFTER_APPROVAL, no build yet.
- What's New in da and en-GB reads back as MATCH.
- **Review notes MATCH (3513 chars).** Apple caps them at 4000, and the per-version NEW IN paragraphs had grown past that. The 1.3–1.3.3 history is now one KREA paragraph, followed by NEW IN 1.3.4.
- The description, keywords, 12 shots and header carried over: `desc:check`, `shots:check` and `header:check` all OK.
- **Description fixed for sync**, in da via `desc:sync` and in en-GB via the API, both read back:
  - "Tegninger og perleplader bliver på enheden og deles aldrig" → "…deles aldrig med andre"
  - en-GB: "stay on the device and are never shared" → "are never shared with anyone"

  A signed-in family's pieces now leave the device, so "stay on the device" was no longer true.
- The public DK product page now lists **Other User Content** beside Gameplay Content under Data Linked to You.
- Gate green at 0906402 (= origin/master): tsc, lint 0 errors, `npm test` 1337/1337, build, `context:check`, `audit:check`.
- ~~Ready for the owner's ios-release run on master.~~ **HOLD 2026-12-14.** The first ios-release run for 1.3.4 started from c3d9e98 and **must not ship**. "Accounts device data sync" found a client sync defect: an iPad clock more than 60 s ahead re-pushes its old copy forever and can overwrite a newer edit from another iPad. The fix is in the binary.
  - Leave that build unattached.
  - The owner re-runs ios-release from the fix commit, and the orchestrator relays it.
  - The minimum commit is now **830aa8a** (2026-12-14 07:09 +01; it contains be23861 + eb1935e). "Accounts device data sync" reported its hardening pass DONE with no blocker. The hold lifts when the owner runs ios-release on master, and the orchestrator relays that run's commit or build number. Nothing is submitted before then.
  - ASC builds carry no commit hash. So confirm the build's commit contains 830aa8a from the Codemagic run, or at least check that the build's upload came after both the hold lift and the held build.
  - Submit only a build whose number is **higher than the held one** and whose commit contains 830aa8a, with the gate green on that commit. `submit134.mjs` takes the newest VALID build, so check the number and commit first.

**Owed in ASC before submit:**
- DONE 2026-12-13 (owner). **App Privacy** (owner, web UI, no build): add **Other User Content**, linked to the user, not tracking, App Functionality. Name is already there (added 2026-12-13). The ledger and newSeen fall under the already declared Gameplay Content.
- **Review notes**: add a NEW IN 1.3.4 paragraph:

  > NEW IN 1.3.4: for signed-in families, a child's unfinished creative pieces (drawings, bead boards, block builds) now follow the child to another device, stored in the EU (Frankfurt). Guest play is unchanged: nothing leaves the device. Sign-in remains optional and behind the parental gate.

  Also reword the 1.3/1.3.1/1.3.3 "kept only on the device / not synced" sentences.
- **What's New** (skeleton; add lines as features land):

```
• Logget ind? Nu følger barnets påbegyndte tegninger, perleplader og byggerier med til jeres andre enheder – og appen husker på tværs af enheder, hvad barnet øver.
• Mindre rettelser.
```

```
• Signed in? Your child's unfinished drawings, bead plates and block builds now follow them to your other devices – and the app remembers what they're practising across devices.
• Small fixes.
```

### 1.4i (superseded by §1.4j) Owed at the next binary: accounts PRD-03 device-data sync (hand-off 2026-12-13)

PRD-03 (c04b3a8…f430b4f, all after build 65's base) syncs a signed-in child's Krea pieces, practice ledger and newSeen to Neon in eu-central-1. Guests are unchanged.

**1.3.3 is unaffected.**
- The iOS app bundles its web build (`webDir: 'dist'`, no remote `server.url`, no live update), so build 65 has no sync client.
- Its review note "not synced even when signed in" and its in-app policy stay true.
- Do not edit the 1.3.3 record while it is in review.

Web production syncs once the owner approves the policy text (PRD §10) and runs the prod migration. Until then the endpoint answers 503.

**Before submitting the first binary that contains the sync:**
- **ASC App Privacy** (owner, web UI, no build): add **Other User Content**, linked to the user, not tracking, purpose App Functionality. The ledger and newSeen fall under the already declared Gameplay Content.
- **`ios/App/App/PrivacyInfo.xcprivacy`**: add `NSPrivacyCollectedDataTypeOtherUserContent` (linked, not tracking, AppFunctionality). Also add `NSPrivacyCollectedDataTypeName`, still missing since the 2026-12-13 open sign-up review, where ASC got Name but the manifest did not.
- **Review notes**: replace the NEW IN 1.3.3 "not synced" sentence with: signed-in families' unfinished creative pieces now follow the child to another device; guest play is unchanged. Also adjust the 1.3/1.3.1 "kept only on the device" lines.
- **Policy**: the PRD §10 DA/EN text, once the owner approves it. Separately, "dit navn fra Google-login" should say Google or Apple.
- **What's New**: a line for signed-in families.

### 1.4f The download drop after 1.3 — measured 2026-11-05, PARKED for a later look (owner)

From the ONGOING Analytics Reports feed (`analyticsReportRequests` 594bc37a…, reports r3 "App
Downloads Standard" + r14 "App Store Discovery and Engagement Standard", daily, 2026-09-11 → 11-04;
one segment fetch 500'd and succeeded on retry). First-time downloads exclude institutional:

| period | DL/day | impressions/day | DL ÷ impressions |
|---|---|---|---|
| 11–30 Sep | 1.7 | 5.5 | 31% |
| 1–10 Oct (spike) | 2.6 | 9.2 | 28% |
| 11–18 Oct (1.2) | 1.4 | 4.6 | 30% |
| 19 Oct–4 Nov (1.3) | 0.8 | 5.9 | **14%** |

**Visibility did not drop** — search impressions are flat-to-up, so the en-GB locale and the
`indskoling→tegne` swap are cleared. **Conversion halved** at 1.3, which changed only visuals a searcher
sees (new screenshots led by the four-door home, header/search image). No ratings exist, so not a
review. Small numbers (14 vs ~30 expected) — suggestive, not proof. The owner chose to KEEP the
screenshot order for 1.3.1 and look at it later; the candidate fix was learning screens first
(Bogstav Quiz, Fyld Båden, Krea) and the home screen fourth.

**Also in the data:** 2026-10-21, **1500 "Institutional purchase"** downloads, DK, Desktop, v1.3 — an
Apple School Manager volume purchase, i.e. a school or municipality. Keep it out of conversion maths.

### 1.5 Description — English (en-US locale, and useful context for the reviewer)

```
Børnelæring is a calm Danish learning app for children in preschool and the first two years of Danish primary school (børnehaveklasse and 1. klasse). Four doors, 26 games, and a clear Danish voice that reads everything aloud — so a child can play alone, even before learning to read.

FOUR DOORS
• Letters and words — find letters, hear their sounds, spell and read short words
• Numbers — count, compare, add and subtract, find the missing number, and learn to solve a puzzle cube
• English — first English words, read by an English voice
• Colours and Krea — learn colours and mix them, draw freely or step by step, colour in, make bead pictures and build with blocks

A BOOK FULL OF REWARDS
Children collect stickers in their own book. One path, one reward at a time, so it is always clear what
comes next. Nothing expires, and there is no competition.

MADE FOR CHILDREN
• No ads
• No in-app purchases
• No tracking and no third-party analytics
• No account needed to play
• All speech is Danish, synthetic and generated in advance, so the games work without internet
• Drawings and bead boards are never shared with anyone

FOR GROWN-UPS
In the grown-ups' area you can set the difficulty, add child profiles and read what the app sends where.
The area is protected by a task a child cannot solve. The app uses no microphone. The
camera is used only in Professorterning, to read the colours of the child's own puzzle cube: that game needs a real cube and the camera. An adult has
to say yes first, and the picture is never saved or sent.
Cross-device sync needs an account.

Written for a five-year-old boy by his father. Suited to children from around five, through the Danish børnehaveklasse and into 1. klasse.
```

**If you do ship an en-US locale**, it gets its own name and subtitle. Keep the Danish brand name — the app
is Danish and renaming it in English would misrepresent it.

**SETTLED 2026-08-06: the listing ships DANISH ONLY, availability Denmark only** (owner's decision). No
en-US locale, so there is no English name, subtitle or promotional text to write. An English listing would
invite English speakers to download a Danish-only app, which earns one-star reviews.

**Re-confirmed 2026-10-10 (1.2): still Denmark only** (ASC: 1 of 175 territories, new territories off).
Norway, Sweden, Germany, the UK and the US — where Danish families abroad live — were weighed and
deferred, "might add later". When that comes up: NO/SE/DE sit under the GDPR the policy already follows;
the **UK Children's Code and US COPPA are unchecked** against `/privatliv` and should be checked first.
Territories change in ASC (Pricing and Availability) with no build and no review.

**The English copy above therefore exists for one purpose: App Review.** Apple's reviewers work in English,
and a Danish-only product page tells them nothing about what they are looking at. Paste it into the App
Review notes field (§3.3), not into a store locale. Do not add an en-US locale later without re-reading
this paragraph.

### 1.6 Promotional text — 170 char limit, editable without a new build

**SETTLED. Paste this exactly:**

```
Fra førskole til 1. klasse: bogstaver, tal, farver og engelsk, læst højt af en tydelig dansk stemme. Ingen reklamer, ingen køb inde i appen og ingen sporing.
```

**157 characters, 13 spare.** Rewritten alongside the name and subtitle: it now names the school stage and
includes Engelsk, neither of which the first draft did ("bare bogstaver, tal og farver" actively understated
the app).

**This field's job is different from the name and subtitle.** Those three fields — name, subtitle, keywords —
are the indexed pool and are chosen for search. Promotional text appears above the description and is pure
persuasion, so "Fra førskole til 1. klasse" is here to let a parent decide in one second whether this is for
their child, not to win a keyword. `børnehaveklasse` is deliberately *not* spent here; the keywords already
carry it.

It is also the **only** listing copy you can change without submitting a build, so once launched, reuse it
for news — "Nu med engelsk", "Nye klistermærker" — rather than leaving permanent description material in it.

### 1.7 What's New

The field only appears for updates, and it is **`null` on every fresh version record** — nothing fails if
it is left blank, the product page simply shows no release notes. Each release's copy lives with that
release: **1.1 → §1.4b, 1.2 → §1.4c.**

---

## 2. Assets

### 2.1 App icon — DONE

**`art-src/logo/app-store-icon-1024.png`** — generated 2026-08-06 from the existing master
`art-src/logo/logo.png` by stripping the alpha channel. Verified: **1024×1024, PNG, 3 channels, no alpha,
fully opaque, no baked rounded corners.** Nothing else was changed; it is the app's own logo.

Requirements applied: 1024×1024 PNG, fully opaque with no alpha channel, and **no rounded corners** (iOS
applies its own mask). **Source is third-party, not first-party** — Apple's HIG app-icons page returned a
JS shell on 2026-08-06, so this spec is **UNKNOWN from a first-party read** although it is long-standing
and universally reported. ASC rejects a non-conforming icon at upload, which is a cheap way to find out.

Regenerate with:

```bash
node -e "require('sharp')('art-src/logo/logo.png').removeAlpha().png({compressionLevel:9}).toFile('art-src/logo/app-store-icon-1024.png')"
```

Optional improvement, not a blocker: the subject sits with generous margins, so at a home-screen size the
book is smaller than it could be. A tighter crop would read better on device. That is an art decision, and
the current icon is perfectly acceptable.

### 2.2 Screenshots — CAPTURED 2026-08-06, shot 6 RE-CAPTURED 2026-08-07, in `docs/app-store/shots/`

Twelve files, `<slot>-<n>-<name>.png`. **Verified programmatically before upload: exact pixel size, PNG,
3 channels, no alpha** — `ipad-*` are 2732×2048 and `iphone-*` are 2868×1320, all landscape.

**Shot 6 was re-taken on 2026-08-07, and again on 2026-08-08** — the second time because the "Log ind"
row's subtitle became progress-aware, so it now reads "Gem barnets 12 klistermærker" rather than a
feature list. It is captured at `?rewards=12` for that reason: at 0 the row shows the generic line and
the screenshot would undersell the offer. Only `ipad-6` changes visibly —
the iPhone slot is compact, so the pushed Læring pane covers the rail entirely — but both were re-shot
so the pair stays one capture session. Two traps that cost a run each:

- **`.click()` on the ⚙️ corner does nothing in WebKit.** Open it with `webkit.mjs --click` (real
  trusted input), then drive the arithmetic gate from `--eval`; the gate reads its own prompt, so the
  answer is computed, not hard-coded.
- **Playwright writes RGBA.** Both new files came out colour-type 6 and had to be run through
  `ffmpeg -pix_fmt rgb24`. Re-check byte 25 of the PNG header (2 = RGB) after any re-capture.

Taken after Phase A, as this section required: guest mode means shot 1 is the section menu rather than a
sign-in screen, and shot 6 is captured in **real guest mode through the arithmetic parental gate** (not
`?nogate=1`), so the settings area shows what a reviewer actually gets — including "Barn / Gæst".

**Three deviations from the plan below, each deliberate:**

1. **Shot 3 is Plus Opgaver, not a ten-frame or counting objects.** The ten-frame was deleted on
   2026-08-02 (owner: no countable stand-ins on math boards), and `/math/counting` is Tal Quiz, which is
   deliberately listen-only — it photographs as a speaker icon and four numbers, which shows a browsing
   parent nothing.
2. **Shot 4 is Farvejagt, not the colour quiz.** This section asks for "the most visual appeal of any
   screen"; Hvilken Farve is a deliberately GREYED object beside four flat swatches (the no-giveaway
   rule), while Farvejagt is a dozen pieces of full-colour baked art.
3. **Shot 6 is the Læring pane** (difficulty), with the six-group rail visible so Privatliv — where the
   privacy policy and the AI-voice disclosure live — reads as a destination.

**Both sets are the harness, not a device.** The iPad shots are real WebKit at iPad geometry, *not* the
son's iPad — capture from the device itself if you want rung 3. The iPhone shots are rung 2 permanently
(§4.2 of the PRD). And this driver cannot play audio, so ignore any audio state in a frame.

Regenerate with the scripts recorded in `docs/app-store/phase-a.md`; the presets `iphone-69` and
`iphone-69-landscape` are now permanent in `.claude/skills/ui-screenshot/webkit.mjs`.

### 2.2b The original plan (kept for the reasoning)

**Required slots** (from https://developer.apple.com/help/app-store-connect/reference/screenshot-specifications/,
read 2026-08-06 — 1 to 10 per slot, `.png`/`.jpg`, **no alpha or transparency**):

| Slot | Requirement | Landscape pixels | Source |
|---|---|---|---|
| **iPad 13"** | "Required if app runs on iPad" | **2732×2048** | The son's 12.9" iPad Pro, captured directly |
| **iPhone 6.9"** | "Required if app runs on iPhone" | **2868×1320** | The WebKit harness (you own no iPhone) |

All smaller iPad and iPhone sizes are optional and auto-scaled by Apple from these two.

**Do not capture these yet.** Both Phase A changes alter what the first screens look like: guest mode
removes the login wall, and the shots would otherwise open on a sign-in screen that is about to disappear.
Capture after Phase A lands, from the TestFlight build if possible.

**Shot list — 6 shots, same order in both slots.** Sequenced as a story a browsing parent reads in three
seconds: what it is, the breadth, the reward, the adult control.

1. **Section menu** — all five worlds visible. This is the "what is this app" shot and must be first.
2. **An alphabet game mid-round** — a letter prompt with baked art answers.
3. **A math game mid-round** — the ten-frame or the counting objects, showing something countable.
4. **A colour game** — carries the most visual appeal of any screen in the app.
5. **The Reward Book** — collected stickers. This is the shot that explains the progression model.
6. **"Indstillinger"** — the settings area, showing difficulty and the Privatliv group. Signals to a parent
   that they are in control, and pre-empts a reviewer wondering where the parental gate is.

**Capture commands.** Use the existing harness rather than anything new
(`.claude/skills/ui-screenshot/webkit.mjs`), and note the built-in `iphone` presets are **6.1" geometry
(390×844), not the required 6.9"** — the override is mandatory:

Run both dev servers first in Windows PowerShell (`npm run dev` + `npm run dev:api`), and put `?nogate=1`
on every URL — the app is auth-gated and the bypass attaches a stand-in child so the Reward Book actually
renders. The presets carry the device pixel ratio (iPad 2, iPhone 3), so overriding only `--w`/`--h` gives
the right output size:

```bash
# iPad 13" slot — 1366x1024 CSS at dpr 2 = 2732x2048
node .claude/skills/ui-screenshot/webkit.mjs --device ipad-pro --w 1366 --h 1024 \
  --url "http://localhost:5173/?nogate=1" --out docs/app-store/shots/ipad-1-menu.png

# iPhone 6.9" slot — 956x440 CSS at dpr 3 = 2868x1320
node .claude/skills/ui-screenshot/webkit.mjs --device iphone-landscape --w 956 --h 440 \
  --url "http://localhost:5173/?nogate=1" --out docs/app-store/shots/iphone-1-menu.png
```

**Shot 6 is the exception and takes CHROME, not WebKit** — solving the parental gate crashes the WebKit
target, which is why these two were once believed to need a real device. `cdp.mjs` does it, and `--dpr`
gives the same output size from the same CSS layout:

```bash
# same two slots, and NO ?nogate=1 — the badge must read "Gæst", not the dev child
node .claude/skills/ui-screenshot/cdp.mjs --w 1366 --h 1024 --dpr 2 --settle 4500 \
  --url "http://127.0.0.1:5173/?rewards=12" --eval "<the gate-solving eval>" \
  --out docs/app-store/shots/ipad-6-voksne.png
node .claude/skills/ui-screenshot/cdp.mjs --w 956 --h 440 --dpr 3 --settle 4500 \
  --url "http://127.0.0.1:5173/?rewards=12" --eval "<same, plus the Tilbage step>" \
  --out docs/app-store/shots/iphone-6-voksne.png
```

The eval opens the avatar door, reads `[data-guest-gate-prompt]` ("Hvor meget er 4 × 8?"), multiplies,
clicks `[data-guest-gate-key="<digit>"]`, then picks the pane — see `SKILL.md`. **Tablet is two panes**
so `Læring` is one click; **phone is a drill-down** that opens on the last-viewed pane, so click
`[aria-label="Tilbage"]` first. The iPad shot uses the `Læring` pane (Sværhedsgrad Let/Normal/Svær);
the phone one uses the group list, because the `Læring` pane alone is a mostly-empty white screen at
that aspect.

**`&kidname=<navn>` on every `?nogate=1` capture — shots 1–5, both slots.** Corner identity PRD-01 put
the child's NAME in the corner as text, and the bypass child is called **Dev**, so without this the
store page ships a screenshot of a child called Dev. It cannot be avoided by dropping `?nogate=1`:
`?rewards=` refuses to seed a book outside the bypass (the fence that stops a harness wiping a real
child), and shot 5 is the Reward Book. Use an ordinary Danish given name — `&kidname=Sofia`. Sanitised
and capped at 12 characters; the stand-in's *id* never changes, so nothing about the fence moves.

**`&hidetools=1` on any voksne capture.** Six items in Lyd / Udseende / Konto are owner tools hidden
in the App Store build, but they are still present in a dev capture, so a shot taken without it would
show controls the shipped app does not have.

**`iphone-6-voksne.png` IS the rail, so an IA change invalidates it.** Re-shot 2026-09-05 for the
merge (`Barn` + `Konto` + the `Log ind` promo row → one `Konto` group): the rail is five rows
now and fits without a scrollbar. The iPad shot is the `Læring` pane and was unaffected. The eval that
took it also strips the two dev-capture artifacts below.

Two things the eval must strip, both dev-capture artifacts rather than edits to the product: the backend
pill (`[data-backend-badge]`), absent on production by construction, and the **backend host the version
chip appends** — on production that reads `boernelaering.dk`, so leaving `127.0.0.1:5173` in a store
screenshot is simply wrong. Drop the segment; don't substitute a host the build never talked to.

Verify the output pixel dimensions before uploading — ASC checks them and rejects mismatches. Strip any
alpha channel the same way as the icon.

**The 1.2 re-shoot (2026-10-09) — what the routes are, and three things that cost a retake.** Shots
2–4 are `/alphabet/quiz`, `/math/addition` and `/farver/jagt`; 1 is `/`, 5 is `/album`; all ten carry
`?nogate=1&kidname=Sofia&rewards=12`. No `?theme=` — the shots show the **default** skin on purpose,
because that is what a new install sees (Dinosaurer since 1.2).

- **A fixed `--wait` photographs a half-built board.** Farvejagt came out with no objects and its title
  still fading in. Gate each game shot on its content instead — `--wait-for '[data-answer-tile]'`
  (Bogstav Quiz, Plus) or `'[aria-roledescription="draggable"]'` (Farvejagt) — plus `--settle 3000`.
- **Shot 6's eval must POLL for every element**, and live in a file passed as `--eval "$(cat f.js)"`.
  `cdp.mjs` runs `--eval` last with `awaitPromise`, so an async IIFE can drive the whole path; but the
  first attempts looked for `[data-profile-chip]` before the guest pill had mounted, and photographed
  the home screen twice with `console errors: 0`. The eval should RETURN a log (`chip=… door=… gate=…
  settings=…`) so a skipped step is visible in the output rather than only in the picture.
- **There is no ffmpeg on this machine.** `webkit.mjs` writes RGBA (colour type 6); `sharp` is already in
  `node_modules`, and `sharp(f).removeAlpha().png()` gives colour type 2. Check byte 25 afterwards.

**The 1.3 re-shoot (2026-10-17) changed two subjects; the filenames stayed** (asc-shots.mjs pins them).
Shot 1 is the four-door home (the "new" stars on Tal and Farver og Krea, as a fresh profile sees them),
**shot 3 `*-3-tal` is now Fyld Båden** — **STALE since 2026-12-19: the game was deleted (8a12f6b) and
`/math/boat` now redirects. Re-shoot shot 3 on another Tal game (both iPad and iPhone sets) and upload it
before the next submission; the description lines in §1.4/§1.5 and the game count (26→25) were already
changed in this file but NOT yet in ASC (no editable version exists while 1.3.4 is the live record).**
Old recipe, for the record: (`/math/boat`, with `--tap '[data-boat-source="box"]'` ×2 and
`"fish"` ×3 so the deck carries cargo — the sail number only appears after a correct send, so don't wait
for it), and **shot 4 `*-4-farver` is now the Perleplade picker** (`/krea/perler`). Shot 6 shows the
Læring pane's four door rows. Before shot 6, **check `src/config/version.ts`** — it was reset to the stale
`1.0.45` again and the chip said so; `npx vite build` regenerates it (don't commit it).

Two harness cautions that matter here. `?nogate=1` only exists in a **dev or `build:harness`** tree, never
in a deploy build — so screenshots come from the dev server, not from the shipped bundle. And this driver
**cannot play audio at all**, so ignore any "Tryk for lyd" state in a capture; it is the harness, not the
app.

**Honest limit:** the iPhone shots are real renders of the real app in real WebKit, so they legitimately
represent it — but **no human has ever seen this app on an iPhone.** That is rung 2, permanently, and it is
the price of submitting a universal app (see the PRD §4.2 and §5.5).

### 2.3 App previews (video)

Optional. Skip for v1 — they must be captured on-device and are more work than they are worth for a first
submission.

### 2.4 "Header and Search Results" image — FIRST USED 1.2 (2026-10-10)

Apple added this tab to the version page in October 2026: an optional image (or looping muted video) at
the top of the product page and on the search-results card, shown on **iOS/iPadOS 27+ only** — older
devices keep showing screenshots. Without one, the App Store falls back to screenshots. The owner chose to
fill it ("i insist", 2026-10-10), and to keep it filled on every release.

**One universal image fills both placements:** 16:9, **5244×2950, PNG, no alpha** (Apple rejects
transparency). Apple crops it two ways, so the subject lives in the intersection — the header takes the
middle 21:9 (≈352 px lost top and bottom), search results the middle 3:2 (≈410 px lost each side).

- **`npm run header:build`** composes `docs/app-store/header/header-universal.png` from shipped art only:
  the default skin's world (Dinosaurer), the waving mascot, and the five section icons in an arc. It also
  writes two `*.preview.png` crops (git-ignored) — look at both before uploading. **No text in the image**:
  Apple overlays the icon, name and Get button, and copy in a picture can't be localised or edited.
- **`npm run header:upload`** places it on **every localization** of the `PREPARE_FOR_SUBMISSION`
  version (`da`, and `en-GB` from 1.3) as both `PRODUCT_PAGE_HEADER_ASSET` and
  `APP_STORE_SEARCH_RESULTS_ASSET`, reusing the library image when the same file is already there
  (otherwise it uploads a new one), then reads the placements back. Apple reviews it with the version.
- **`npm run header:check`** compares by file name + byte size (the library API has no checksum).

**Every release:** after creating the version record, run `header:check`. **Measured 2026-10-11:** a new
version record COPIES the previous version's placements (1.3's `da` arrived already placed) — but a newly
added locale arrives with none, which is what the check catches. Re-run `header:build` first when the default
skin, a section, its icon or the mascot changes. An image changed between releases can also go through
asset-library review on its own, without a build.

**TODO 1.3.2 — the header reads ZOOMED IN on iPhone (owner, 2026-11-28).** One image serves every
device and both placements; there are no per-device sizes (third-party guides, consistent with
Apple's spec page). Each device crops it differently, and an iPhone shows roughly the reported header
SAFE AREA only: a centred **1646×661 of the 3840×1646 header canvas** (x 1097, y 493 — third-party
measurements of Apple's templates, NOT stated by Apple; confirm in ASC → Preview, which shows the
per-device crops). Our composition spreads the door icons across the full width, so the iPhone sees
mostly the mascot's face. Fix by COMPOSITION, not per-device files: put the story (mascot + the
icons) inside that central box and let the outside be scenery that may be cut; consider a separate
21:9 header (3840×1646) and 3:2 search asset instead of one universal, since their crops differ.
Check every device in ASC Preview before submitting.

**DONE 2026-11-29 — recomposed and placed on the 1.3.2 record (da + en-GB, read back OK).**
- Composition:
  - The mascot (860 px) and the four door icons (letters, math | colours, english — Krea's easel dropped; there was no room for five) sit inside `SAFE` = x 1498..3746, y 1024..1926 of the 5244×2950 canvas.
  - The rest is scenery.
- `header:build --crops` now also writes `*.crop-iphone-safe.preview.png`, which is what an iPhone shows.
- Still one universal image.
- The owner confirms the per-device crops in ASC → Preview before submitting.

**REDONE 2026-12-13 for 1.3.3. The 1.3.2 box was still 1.6× too wide** (owner, iPhone 13 Pro, live 1.3.2 page: the mascot filled the band and the outer icons were clipped).
- **Apple's own** safe area for the universal 5244×2950 asset is **1402×962 at x 1921, y 660**: centred horizontally, 334 px above centre (ASC Help → Creative assets specifications). 1.3.2 used a box of 2248×902 derived from third-party 21:9 numbers.
- **One header for every device, by API fact.** `GET /v1/appAssetLibraryRefData` gives `PRODUCT_PAGE_HEADER_ASSET` and `APP_STORE_SEARCH_RESULTS_ASSET` exactly one placement group, `DEFAULT_PROFILE`, maxCount 1. Screenshots get per-device groups; the header does not. Neither the API nor Apple's docs carry a per-device crop.
- New composition: mascot 500 px with four 200 px icons in an arc, all inside Apple's box with a margin. That box is all sky, so the cluster floats under a soft halo; the ground sits ~800 px lower and can't be zoomed that far without going soft. The iPad shows the whole world around it.
- Placed on 1.3.3 (da + en-GB, `header:check` OK). The owner checks the live page on his iPhone after release; ASC → Preview before submitting.
- **Screenshots checked the same day:** all 12 are landscape at native slot sizes (iPad 2732×2048, iPhone 2868×1320), no alpha, no letterbox.
  - The iPhone set is native iPhone UI. A 6.1" iPhone 13 Pro (`IPHONE_FACE_ID_MEDIUM_PROFILE`, 2532×1170) has no set of its own, so Apple scales down the 6.9" set (aspect 2.173 vs 2.164, no crop to speak of).
  - The "iPhone, iPad" label in the carousel is Apple's compatibility line, not a sign that iPad shots are shown.

Two API facts that cost time: never send `specId` on create (Apple derives the slot from the pixel size),
and wait for post-processing before placing (`STATE_ERROR.ASSET_IN_POST_PROCESSING`) — the script polls.

---

## 3. Everything else App Store Connect will ask for

Grouped by whether it is writing, a decision, or a thing that does not exist yet.

### 3.1 Two URLs that do not exist and are both mandatory

| Field | Status | What is needed |
|---|---|---|
| **Privacy Policy URL** | **MISSING — blocker** | PRD blocker 4. No privacy policy exists anywhere in this repo. Required in ASC **and** in-app. |
| **Support URL** | **MISSING** | A real page a parent can reach for help. Guideline 2.1(a) explicitly scrubs "empty websites", so a placeholder fails. |
| Marketing URL | optional | Skip. |

Cheapest honest fix for both: two routes on the existing Vercel deployment — `/privatliv` and `/support` —
rendered in-app and reachable by URL. That satisfies "easily accessible in the app" and gives ASC a real
link, with nothing new to host. Note Guideline 1.3 forbids links out of a Kids app except behind a parental
gate, which is another reason to render the text **in-app** rather than linking out to a browser.

### 3.2 Decisions

| Field | Recommendation |
|---|---|
| **Primary category** | **Education** |
| Secondary category | **Games** (optional; harmless and adds a browse surface) |
| **Age band (Kids Category)** | **6-8.** Bands are "5 and under, 6-8, 9-11"; a 5-7 audience straddles two and 6-8 is the closer fit. |
| **"Made for Kids"** | **Yes — SET, and PERMANENT after App Review approval.** Read PRD §3.7 before changing it. |
| **Primary language** | **Danish** |
| **Availability** | **Denmark only — SETTLED** (owner's decision, §1.5). Widen later if you want; narrowing after launch is the awkward direction. |
| **Copyright** | `2026 Allan Brink Vraa` — year then name, no `©` symbol (ASC adds it) |

**`isOrEverWasMadeForKids` IS NOT THE SETTING — don't read it as one.** It sits on the `apps` resource,
it is **false here**, and it stays false until App Review *approves* a Made for Kids app: it records
history, not intent. The setting is **`kidsAgeBand` on `appInfos/{id}/ageRatingDeclaration`**, which
reads `SIX_TO_EIGHT`. Confusing the two produced a confident "the app is not in the Kids Category" and a
question the owner did not need to answer (2026-09-06). The ASC *UI* is ambiguous in the same direction:
the Age Ratings summary shows only `4+` with no Made-for-Kids badge, and in the Step 7 wizard the Save
button is greyed out **because the value is already saved**, which reads exactly like an unsaved change.

```
node -e "…" # ageRatingDeclaration → kidsAgeBand   ← the authoritative check
```
| **Price** | Free, no in-app purchases |
| **Version** | `1.0` |

### 3.3 The questionnaires nobody warns you about

- **Export compliance.** ASC asks whether the app uses encryption. It uses HTTPS, which normally falls
  under the exemption for standard encryption, but the answer path changes what documentation is demanded.
  **UNKNOWN — not researched.** Do not guess in the form; read Apple's export-compliance help page at
  submission time. Getting this wrong is a common first-submission delay.
- **Advertising identifier (IDFA).** Answer **No.** The app has no ads, no attribution SDK and no
  third-party analytics (verified 2026-08-06: the apparent `amplitude` matches in this repo are the
  parallax token). The first-party anonymous counter added 2026-09-18 does not change this answer — it
  uses no identifier of any kind.
- **App Privacy questionnaire — DONE 2026-09-27, before v1.1 shipped.** Five data types are declared:
  User ID, Crash Data, Gameplay Content, Email Address and **Product Interaction** (*Data Not Linked to
  You*, used for **Analytics**, not tracking), mirroring `ios/App/App/PrivacyInfo.xcprivacy`. The same
  edit **removed Audio Data**, still declared from the mic-game era — the store page had been claiming
  audio collection from children that the binary could no longer perform. Keep the two in step; Apple
  allows these answers to change without a new build or review.

  **It is NOT API-READABLE: `apps/{id}/appDataUsages` 404s on our ASC key.** That is UNVERIFIABLE, not
  unfinished — the distinction CLAUDE.md draws about probing an external service, and getting it wrong
  here is expensive in a specific way: a session that reads the 404 as "not done" sends the owner to
  redo work he has already completed. This happened on 2026-10-04, repeatedly, across several replies.
  Confirm with the owner or a screenshot; never infer it from the API.
- **Content rights.** Confirm the app contains no third-party content. The baked art is AI-generated by the
  owner, the Danish voice comes from Azure AI Speech, and the fonts ship via `@fontsource`.
  **RESOLVED 2026-08-06:** Microsoft's Product Terms affirmatively grant commercial use of prebuilt
  neural-voice audio output, with no caching or redistribution restriction, so shipping the prebaked MP3s
  inside the binary is permitted — full sourcing in PRD §3.11. Two riders: the grant is scoped to the
  **paid tier**, so confirm the prebake did not run on F0 (PRD step C0), and Microsoft's Code of Conduct
  **requires disclosing that the voice is synthetic** (PRD item B9).
- **Age rating questionnaire.** Expect the 2025-updated version (new topics: in-app controls,
  capabilities, medical/wellness, violent themes). Everything here answers to the mildest option; the app
  has no violence, no user-generated content, no chat, no ads, no gambling, no web browsing.
- **App Review Information.** Contact details, plus **notes in English** stating: no account is required
  (just tap and play), the settings area is behind a passcode, the passcode for review is `<supply one>`, and
  it is Danish-only by design. **Until 1.1 the note also said "the app requests no device permissions at
  all" — FALSE from 1.2**, which asks for notifications. Replace that clause with the reminders note:
  *"Optional weekly reminders are local notifications scheduled on the device. The adult is asked once on
  first launch; they can be turned off under Indstillinger → Påmindelser. No server, no data sent."*

### 3.4 Two account details worth knowing before you enrol

- Enrolling as an individual means **your personal legal name is the App Store seller name**
  (https://developer.apple.com/support/enrollment/, read 2026-08-06). There is no way to show a project
  name instead without an organization enrolment, which needs a D-U-N-S number and a company website.
- The **EU DSA trader declaration** is mandatory and separate. If you declare trader, your address goes on
  the public product page. See PRD §3.7 — a P.O. Box is accepted there, and non-trader is likely available
  for a free hobby app, but that is a legal call and yours to make.

---

## 4. What is ready now, and what is waiting on what

| Item | State |
|---|---|
| App icon 1024×1024 | **DONE** — `art-src/logo/app-store-icon-1024.png` |
| Name, subtitle, keywords, description, promo text (DA + EN) | **DONE** — §1, paste-ready |
| Category, age band, copyright, availability, questionnaire answers | **DONE** — §3.2, §3.3 |
| Screenshot shot list and capture commands | **DONE** — §2.2 |
| Screenshot files | **DONE** — 12 files in `docs/app-store/shots/`, dimensions and alpha verified (§2.2) |
| Privacy policy page + URL | **DONE** — `/privatliv`, in-app and public. **The owner must read it** (`phase-a.md`) |
| Support page + URL | **DONE** — `/support`, in-app and public |
| Name availability | **Only resolvable in App Store Connect** — needs the paid account |
| Azure voice redistribution rights | **RESOLVED** — permitted; see PRD §3.11 |
| Azure paid-tier vs F0 for the prebake | **Waiting on you** — Azure portal check, PRD step C0 |
| AI-voice disclosure in the settings area | **TODO** — PRD item B9 |
| Export compliance answer | **UNKNOWN** — read Apple's page at submission time |
| Everything requiring the account | **Waiting on you** — enrolment, 99 USD, trader status |

One description promise is still not true: "virker uden internet" depends on Phase B1 bundling. If B1
slips, cut the line rather than shipping copy the app does not honour.
