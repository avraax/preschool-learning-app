# New category + game gaps — analysis, 2026-12-19

Research only, nothing implemented. Question (owner): does a new category make sense, which one, and which
games are missing from the existing four doors? Output: a verdict, a ranked top 10 of category candidates
(§6) and a ranked top 10 of gap-filling games for existing doors (§7). Next step after the owner picks a
category: design its games (`/plan-feature`).

**Verdict: yes — one new (5th) door, and the best candidate is "Tænk" (shapes, patterns, spatial puzzles,
logic).** Runner-up: "Natur" (science/nature). The strongest single literacy gap (phonological awareness)
belongs inside Bogstaver og Ord, not in a new door.

---

## 1. Data sources

| Source | Window | Notes |
|---|---|---|
| Production `usage_counter` (anonymous daily counts) | 15 Oct – 19 Dec 2026; per-game stay/task events only since 28 Nov (1.3.2+) | Pulled by the "analyze-app-store-usage" session (dashboard artifact `9LgDFP7kLrSJbcBVxYZhYu`). No user ids → no distinct children, no retention. 16–17 Dec spike (69 opens) may be the owner's sync testing or a class. |
| App Store Connect Analytics Reports (request 594bc37a) | 11 Nov – 17 Dec | Apple noise on small counts; DK only. |
| Danish App Store top charts (iTunes RSS, Education 6017 + Games/Family 7009, free/paid/grossing) | snapshot 2026-12-19 | Paid charts in DK move on a handful of sales — read as presence, not volume. |
| Competitor taxonomy: 15 multi-subject kids apps + specialists + Nordic/Danish | web, Dec 2026 | Store pages/sites; a category an app doesn't *name* counts as absent. |
| Curriculum: BEK 968/2018 (dagtilbud), BEK 1716/2024 (bh.kl.), June-2026 draft fagplaner (bh.kl., dansk, matematik), EYFS 2026, Head Start ELOF, Lgr22 | primary PDFs | emu.dk was down all session — nothing from it verified. |
| Research meta-analyses | — | Cited inline in §4. |
| Parent feedback (both tiers) | all time | **Zero** content feedback from outside parents — silence, not demand. |
| Repo history | all | Explore sweep of plans/, docs/, git log for every past idea (§5). |

## 2. What the usage data says

### 2.1 Per door, since 28 Nov (opens / visits ≥30 s active = "stay")

| Door | Games | Share of opens | Opens per game | Stay rate | Held visits per game |
|---|---|---|---|---|---|
| Krea (half of Farver og Krea) | 5 | 30% | 105 | **54%** | 56 |
| Bogstaver og Ord | 5 | 23% | 81 | 32% | 26 |
| Farver (colour half) | 5 | 18% | 65 | 35% | 23 |
| Engelsk | 3 | 9% | 53 | 36% | 19 |
| Tal | 8 | 20% | 44 | 32% | 14 |

A Krea game yields **~4× the held visits of a Tal game**. Tal has the most games and the least pull per game.

### 2.2 Per interaction kind (the finding that shapes the recommendation)

| Kind | Games | Stay rate |
|---|---|---|
| Guided creation with a finish (Tegn med Mig, Farvelæg) | 2 | **55%** |
| Open creation (Fri Tegning, Perleplade, Byggeklodser) | 3 | **53%** |
| Memory (Vendespil ×2) | 2 | 45% |
| Manipulative drag/tap in an object world (Farvejagt 49, Fyld Båden 42, Ram Farven 38, Stav Ordet 35) | 4 | 40% |
| Multiple-choice quizzes (11 games) | 11 | 30% |
| Browses ("Lær …") | 4 | 30% |

Worst holders: Minus 15%, Tal Quiz 20%, Lær Farver 23%, Hvad Mangler? 24%. **Children vote for making and
manipulating; tap-the-right-tile quizzes and browses lose them.** Education-first still rules (owner), so the
lesson is not "build toys" but "put the learning act inside a manipulative/constructive mechanic" — Fyld
Båden and Tegn med Mig are the in-house proof that this works.

### 2.3 Other numbers worth keeping

- Krea finishes (whole window): Tegn med Mig 321, Farvelæg 193, Perleplade 24, Byggeklodser "built 5 blocks" 126.
- First-try rates since 28 Nov: Sammenlign 91%, Hvilken Farve? 90% (too easy); Stav Ordet 35% (hardest). Tuning,
  not new games — but a new category must ship with a level table that isn't trivially easy.
- Sittings: 50% of opens pass 5 min, 32% pass 15 min; last 28 days +30% opens vs the 28 before.
- Platform since 28 Nov: iPad app 145, iPhone app 77 — play is ~65% iPad even though downloads are 37 iPhone / 18 iPad.
- ASC 11 Nov–17 Dec: 902 impressions, 180 page views, 55 first downloads (~1.5/day, up from ~0.8 late Oct),
  page→download ~31%. Sources: search 29, app referrer (word of mouth) 22. Denmark 100%.
- 21 Oct: 1,500 Apple School Manager licences → **classroom/børnehaveklasse fit is a real use case**.

## 3. Market: what others cover

### 3.1 Category frequency across 15 multi-subject kids apps

(Khan Academy Kids, Lingokids, ABCmouse, Kiddopia, Homer, PBS KIDS Games, Sago Mini School, Endless Learning
Academy, Montessori Preschool, Bimi Boo Academy, Kahoot! Kids, ALPA (DK), Albert Junior (SE), DR Ramasjang LÆR,
Osmo.)

| Category | Apps | Børnelæring |
|---|---|---|
| Literacy | 15/15 | ✔ |
| Math | 15/15 | ✔ |
| **Logic / problem-solving** | **12/15** | partial (memory, sequences) |
| **Science / nature** | **11/15** | ✘ |
| Art / creativity | 11/15 | ✔ Krea |
| Colours / shapes | 10/15 | colours ✔, **shapes ✘** |
| **SEL / emotions** | 8/15 | ✘ |
| Music | 6/15 | ✘ |
| Body / health | 5/15 | ✘ |
| Coding | 5/15 | ✘ |
| World / culture | 4/15 | ✘ |
| Second language | 4/15 | ✔ Engelsk |
| Spatial / engineering | 4/15 | partial (free blocks) |
| Practical life / role-play | 3/15 | ✘ (conflicts with education-first) |
| Money | 1–2/15 | ✘ |
| Time / clock | 1/15 by name | ✘ |

Clock and money live as single games inside math almost everywhere, not as categories.

### 3.2 Denmark specifically

- **DK paid Education top 100 (2026-12-19)** — kids titles by theme: reading (Læseguld #8, 120 ord #11, Crack
  the Code #28, Bogga Alfabet #19, Stavepladen #47, 360 ord #63); **logic/spatial** (Pettson's Inventions #16
  /#68/#97, Busy Shapes #61, ShapeBuilder #64, Thinkrolls #71, Tozzle #51); **clock** (Learn the Clock with
  Dragons #18, Moji Klockis #53, King of Math: Telling Time #87); math (Slice Fractions #17, Matemaslik #41);
  music (Syngeappen #14); body (Tinybop Human Body #48); role-play (≈20 Dr. Panda / My Town titles).
- **DK free charts:** Moneyville (money, Danske Bank) #76 Education free (#12 on the iPad chart), LogicLike #78
  free / #48 grossing; Piplo (Danish birds, DOF) #35 Family free; DR apps (Æblerup #4, KREA #29, Karla #33).
- **Sensor Tower Q4 2025:** DK downloads led by DR Ramasjang LÆR; DK revenue led by Albert Junior (math-first);
  **Europe revenue #2 is LogicLike (logic)**.
- **Danish-language gaps (absence = UNVERIFIED, from searches):** structured nature/science (only DR's free
  entertainment titles + ALPA with 1 rating), SEL (none found), clock (two old/thin apps, the newest English-
  voiced), money (only Moneyville, 2.8★), coding (paywalled Albert only), music (Mussila, paid).

## 4. Curriculum + evidence

### 4.1 Danish frameworks

- **Børnehaveklassen, binding since 1-1-2025 (BEK 1716/2024):** six kompetenceområder — Sprog; **Matematisk
  opmærksomhed: "anvende tal og geometrisk sprog i hverdagssituationer"**; **Naturfaglige fænomener**; Kreative
  og musiske udtryksformer; Krop og bevægelse; Engagement og fællesskab. Binding opmærksomhedspunkter: all
  letters' form, name and sound (not q/w/x/z); recognise and order numerals and use them for quantity.
- **Draft fagplan for børnehaveklassen (June 2026, from 2027/28):** five areas. Two matter here:
  *Kommunikation og sproglig udvikling* now names "lyde i ord, herunder ord, **stavelser og enkeltlyde**" and
  vocabulary explicitly; **_Natur og matematisk opmærksomhed_ merges numbers, "enkle figurer og mønstre",
  plants/animals/weather/seasons and "varm/kold, let/tung, hurtig/langsom" into ONE area.**
- **Matematik efter 3. kl. (binding):** geometry and measurement; "anslå og måle længde, tid og vægt"; simple
  statistics. The 2026 draft keeps figures by sides/corners, compose/decompose, patterns, the equals sign as
  "samme værdi", tables/diagrams — and drops "tid" and never names "penge".
- **Dansk 1.–3. (2026 draft):** decoding "vha. enkeltlyde, stavelser, rim- og betydningsdele"; handwriting.
- **Sprogvurdering (mandatory at the start of bh.kl.):** receptive vocabulary, letter knowledge, sentence
  understanding, forlyd; age-5 municipal versions add rim and word segmentation. Item format = **picture
  choice** ("Peg på den, der …") — literally a tap game.

### 4.2 Evidence (what predicts, what trains)

- Early maths is the strongest school-entry predictor (Duncan 2007: β≈.34 vs reading .17, attention .10).
- **Spatial training** improves spatial skill g=.47 (Uttal 2013, 217 studies) and **maths g=.28** (Hawes
  2022), larger with concrete manipulatives. **Repeating patterns** at preschool predict 5th-grade maths
  (Rittle-Johnson 2016).
- **Linear number-line board game**: 4×15 min closed the income gap in number estimation (Siegler & Ramani
  2008, causal).
- **Phonemic awareness** training: d=.86 on PA, .53 on reading, .59 on spelling, strongest with letters and
  in preschool/kindergarten, computers effective (NRP/Ehri 2001); Danish trials (Bornholm; Elbro & Petersen 2004).
- General world knowledge at school entry is an extra predictor (Grissmer 2010) — the case for nature.
- EF training: near transfer only (Kassai 2019) → embed EF in content, no standalone brain-training.
- SEL: effective as teacher-led classroom programmes (Durlak 2011); little evidence for solo apps.
- Apps overall: +0.31 SD, biggest for constrained skills (Kim 2021). Hirsh-Pasek's four pillars — the app's
  weak pillar by design is "socially interactive"; classroom use can supply it.

### 4.3 Domain gaps (frameworks × evidence × app today)

| Domain | Evidence | Tap-teachable | App today |
|---|---|---|---|
| Phonological awareness (rim, stavelser, forlyd, blending) | **H** | yes | **gap** |
| Danish vocabulary / concepts / sentences | H predictive | yes (sprogvurdering format) | **gap** (English only) |
| Geometry, spatial, patterns | **H** | yes (drag) | partial (free blocks/beads, not goal-directed) |
| Number line / magnitude | **H causal** | yes | partial |
| Measurement & time (let/tung, længde, klokken) | M | yes | **gap** |
| Sorting / data | M | yes | **gap** |
| Nature / science knowledge | M | partly | **gap** |
| Listening comprehension / story order | M–H | yes | **gap** |
| Letter formation | M | yes (tracing) | partial (drawing, no letters) |
| Lowercase letters | (binding: letter *form*) | yes | **gap — no lowercase anywhere in the app** |
| SEL, music, coding, traffic, money | L / L / M / L / L | partly | gap |

## 5. Constraints that filter every idea (repo + owner decisions)

- Education first: the game action must BE the learning act (no engagement for its own sake, no role-play shop
  for its own sake). Endless, live XP, no timers/streaks/currency. Static difficulty with a real level table
  (no dead levels). A board must not restate its own answer — on every level.
- No mic, no camera (rules out speech, singing back, AR, movement detection). Every spoken line prebaked Azure
  TTS → **no singing** (Alfabetsangen was dropped for this) and **isolated phonemes are blocked** until an Azure
  phoneme listening test passes (parked letter-sound game). Whole words are fine.
- No emoji, baked art (Gemini pipeline), iPad Pro 2 / iPadOS 17.7 floor, tap+drag parity via one resolver,
  `kidCollision`.
- Doors (four-door PRD, "do not re-litigate" for its decisions): subject doors parents recognise, picture icon
  that shows title + contents, balanced rows (never 7+2), no mascot collision. "Four is a judgement call set
  by the content" — **a 5th door is allowed if the content is a clean subject**. Cost of a 5th door: a new
  `SectionId` (Krea PRD-01 is the template: schema stays v4, but an older client's sync push must not erase the
  new keys — sync is live since 1.3.4), home anchors in every skin (7 skins), a door icon render, a spoken door
  name, a difficulty row, world framing/accent.
- Never proposed before (Explore sweep): clock, money, shapes, music, logic, coding, science, body, feelings,
  rhyme, syllables, mazes, opposites, prepositions, weekdays, traffic. Parked/deferred and reusable: letter
  tracing (overhaul-03), Byggeklodser copy-a-model "Byg det du ser" (36 models, PRD-03 W3–W4), Perleplade
  continue-the-pattern, letter-sound game (phoneme-blocked). 2025 shape/tangram demos were built and deleted
  without a recorded reason.

## 6. Top 10 new-category candidates

Scored 1–5 on: learning value (frameworks + evidence, weight 30%), gap vs today (15%), engagement fit with
§2.2 (20%), market signal incl. Danish-language gap (15%), build fit/cost (10%), door fit — a clean subject a
parent recognises with an obvious icon and ≥5 games (10%).

| # | Category (working name) | Learn | Gap | Engage | Market | Build | Door | **Score** |
|---|---|---|---|---|---|---|---|---|
| 1 | **Tænk** — former, mønstre, rumlig sans, logik | 5 | 4 | 5 | 4 | 5 | 3 | **4.50** |
| 2 | **Natur** — dyr, planter, vejr, årstider, let/tung, varm/kold | 4 | 5 | 3 | 5 | 2 | 5 | **4.00** |
| 3 | Lyd og Sprog — rim, stavelser, ordforråd, begreber | 5 | 5 | 2 | 3 | 4 | 2 | 3.70 |
| 4 | Kodning — robot/arrow sequencing | 3 | 5 | 4 | 3 | 4 | 3 | 3.60 |
| 5 | Tid og Hverdag — klokken, ugedage, årstider, penge | 3 | 5 | 3 | 4 | 4 | 3 | 3.55 |
| 6 | Musik og Rytme | 2 | 5 | 5 | 3 | 3 | 4 | 3.50 |
| 7 | Historier — lytteforståelse, story order | 4 | 5 | 2 | 3 | 2 | 3 | 3.30 |
| 8 | Krop og Sundhed | 2 | 5 | 3 | 3 | 3 | 4 | 3.10 |
| 9 | Følelser og Venner (SEL) | 2 | 5 | 2 | 4 | 3 | 4 | 3.05 |
| 10 | Trafik og Sikkerhed | 2 | 5 | 3 | 2 | 4 | 3 | 2.95 |

**1. Tænk (recommended).** Shapes by sides/corners, compose/decompose (tangram), symmetry, position words,
AB/ABB patterns, mazes, odd-one-out, mental rotation, balance-scale logic, early coding as a subset. *Why:* the
strongest evidence of any uncovered domain (spatial → maths g=.28, patterning predicts maths, and maths is the
top predictor); binding curriculum ("geometrisk sprog"; 2026 "figurer og mønstre"); 12/15 competitors name
logic, LogicLike is Europe's #2 kids-edu earner, and logic/spatial titles fill the DK paid chart; it is
naturally drag/build-shaped — the mechanic §2.2 shows children choose; language-light, so it works for the
youngest and in a classroom; cheapest to build (dnd primitives, the Perleplade grid, the three.js block engine
and the parked "Byg det du ser" mode already exist). *Risks:* "logik" is a fuzzy word for parents — the icon
must carry it (a puzzle piece / tangram); overlap with Tal (Hvad Mangler?) needs one decision; competitors are
strong here, so the differentiator is Danish narration + curriculum fit, not novelty.

**2. Natur.** Seasons, animals and habitats, plants and life cycles, weather, sink/float, and the 2026
contrasts (let/tung, varm/kold, hurtig/langsom); affaldssortering as a sorting game. *Why:* a whole
kompetenceområde with **nothing** in the app; 11/15 competitors; the biggest Danish-language gap; perfect door
fit ("Natur", a leaf/tree icon); sticker chapters Dyr/Natur/Vejr og årstider/Fugle og småkryb mean some art
exists. *Risks:* knowledge content drifts into quizzes (the 30% stay tier) unless built as simulations/
sorting (DR Naturspillet's habitat-building, Tinybop); art-heavy; evidence is moderate.
**Variant worth naming:** a door mirroring the 2026 fagplan's merged area "Natur og matematisk opmærksomhed"
(shapes + patterns + measuring + seasons) — curriculum-perfect but a fuzzier subject for parents; I'd rather
ship Tænk now and Natur later.

**3. Lyd og Sprog.** Highest learning value of all (PA d=.53 on reading; sprogvurdering format), but it is
Danish-language skill — a child and parent look for it behind Bogstaver og Ord, and a separate door would
repeat the "English beside Danish letters" confusion the four-door PRD rejected. → Put its games in Bogstaver
og Ord (§7 #2–#4, #10).

**4. Kodning.** Arrow-sequence puzzles; guidance-level only in Danish indskoling (teknologiforståelse). Too
narrow for a door; a natural sub-strand of Tænk.

**5. Tid og Hverdag.** Klokken (Danish "halv tre" = 2:30 is a real, Danish-specific stumbling block and the
Danish-voiced market is thin), weekdays, months, seasons, coins. Binding "tid og vægt" efter 3. kl., but the
2026 draft drops time and money — and competitors treat both as math games. → A Klokken game in Tal, not a door.

**6. Musik og Rytme.** Would likely hold children (open creation, like Krea) and the 2026 draft names
"sanglege og rytmelege", but evidence of transfer is low, singing is impossible with TTS, and there is no mic.
A xylophone/rhythm-copy game fits behind Farver og Krea if ever wanted.

**7. Historier.** Listening comprehension and story order (2026 dansk draft: retell, predict). Valuable, but
read-alongs are browse-shaped (30% tier) and art per page is expensive. Revisit as a Bogstaver og Ord game.

**8–10. Krop og Sundhed, Følelser og Venner, Trafik og Sikkerhed.** Curriculum-backed (Krop og hygiejne;
Følelser; færdselslære → new trafiksikkerhed requirement) but weak evidence for solo-app learning, quiz-
shaped, and SEL in particular risks preaching. Traffic could later be a Byggeklodser road scenario.

## 7. Top 10 new games for existing doors

Ranked by learning value × engagement fit × cost. Each fills a §4.3 gap.

| # | Game (working name) | Door | Gap filled | Mechanic | Why / reuse | Caveat |
|---|---|---|---|---|---|---|
| 1 | **Skriv Bogstavet** | Bogstaver og Ord | letter formation; binding letter *form*; handwriting (dansk 2026) | trace the strokes of a letter with a finger, in order; the letter "comes alive" | Tegn med Mig's `guideMatch` engine — that mechanic has 49% stay and 321 finishes; deferred in overhaul-03, never rejected | stroke-order data per letter (29 + lowercase later) |
| 2 | **Rim** | Bogstaver og Ord | phonological awareness (rhyme); sprogvurdering | hear + see a picture word, tap/drag the picture that rhymes (hus → mus) | whole words only (no phonemes → prebake-safe); reuses baked word art | needs a curated rhyme set with pictureable pairs |
| 3 | **Klap Stavelser** | Bogstaver og Ord | syllables (2026 draft names them) | hear a word, tap a drum once per syllable (or drag the word onto 1/2/3 claps) | rhythm-as-learning, active not quiz; whole-word audio | Danish syllabification of compounds/schwa needs a hand-checked list |
| 4 | **Små Bogstaver** | Bogstaver og Ord | lowercase — absent from the entire app; school text is lowercase | drag each lowercase letter onto its capital (or memory pairs A↔a) | pure type, no art; unlocks lowercase in Læs Ordet later | b/d/p/q confusables need Let/Normal/Svær pools |
| 5 | **Tallinjen** | Tal | number line / magnitude (causal evidence) | drag a boat/frog to where N sits on 0–10 / 0–20 / 0–100 | Siegler & Ramani; drag-shaped, not a tile quiz | tolerance band per level; no tick labels that restate N |
| 6 | **Tiervenner** | Tal | number bonds to 10 (EYFS; Danish 0.–1. kl. staple) | a ten-frame shows some filled; drag in what's missing; Svær: pairs that make 10 | manipulative like Fyld Båden; the crates/dots ARE the answer | must pass the no-restate rule: no numeral of the shown amount on the board |
| 7 | **Vægten** | Tal (or Tænk) | measurement let/tung (2026 draft); "=" as samme værdi | drag weights onto a balance until it levels; Svær: 3 + ? = 7 as a balance | physical, cause-and-effect; bridges to algebra | needs simple, readable tilt physics on iPad 17.7 |
| 8 | **Byg Det Du Ser** | Farver og Krea (or Tænk) | spatial reasoning, copy/rotate a model | rebuild a small model shown beside the plate | parked Byggeklodser mode, 36 models already scoped; Byggeklodser holds 57% | would be the first *graded* Krea activity — needs the Krea reward rule (finish = XP, like Tegn med Mig) |
| 9 | **Mønsterperler** | Farver og Krea (or Tænk) | repeating patterns AB/ABB/ABC (predicts maths) | continue a bead pattern on a short row | Perleplade engine; parked "continue-the-sequence"; short finishable tasks fix Perleplade's 24 finishes | keep it separate from the free board (Fri = no reward) |
| 10 | **Find Den** (ordforråd og begreber) | Bogstaver og Ord | Danish vocabulary, prepositions, comparatives — the sprogvurdering format | "Find katten, der er **under** bordet" → tap one of 3 scenes | the only gap the school's own test literally mirrors | scene art per item (Gemini); quiz-shaped, so keep sets short and vivid |

Honourable mentions: **Klokken** (Tal; Danish "halv/kvart" phrasing, thin Danish-voiced market), **Former**
(Tal, if no Tænk door: name shapes by sides/corners), **Sorter og Tæl** (Tal; sort, then a pictogram —
statistik), **Læs Sætningen** (Bogstaver og Ord; next step after Læs Ordet), **English Vendespil** (Engelsk;
memory holds 45%), **Lav en Melodi** (Krea; xylophone). **If Tænk becomes the 5th door, #7–#9 and Former move
there** and Tal stays numbers-only, which also gives Tal's weakest quizzes a natural comparison.

Not new games but visible in the data: Sammenlign and Hvilken Farve? are ~90% first-try (too easy at the
default level), Stav Ordet 35% (too hard); Minus (15% stay) and Tal Quiz (20%) are the weakest games in the app.

## 8. Open questions for the owner

1. Tænk as a 5th door — or Natur? (Or the fagplan-shaped hybrid.)
2. If Tænk: does Hvad Mangler? (number sequences) move there, or stay in Tal?
3. Is the first graded Krea activity (Byg Det Du Ser / Mønsterperler) acceptable, or do those belong in Tænk
   from the start?
4. Lowercase: introduce in a standalone game first (Små Bogstaver), or straight into Læs Ordet?

## Sources

Usage: production `usage_counter`; ASC Analytics Reports 594bc37a; `docs/app-store/listing.md` §1.4f.
Charts: `https://itunes.apple.com/dk/rss/{topfree,toppaid,topgrossing}applications/limit=100/genre={6017,7009}/json`
(2026-12-19); `https://apps.apple.com/dk/charts/ipad/education-apps/6017`. Sensor Tower Q4 2025 top-5
educational games: sensortower.com/blog/2025-q4-unified-top-5-educational-games-{units-dk,revenue-dk,revenue-europe}-642f2824e1714cfff1ed8590.
Competitors: khankids.zendesk.com (teacher guide); lingokids.com/playlearning-curriculum;
support.abcmouse.com; kiddopia.com; apps.apple.com pages for Homer (601437586), PBS KIDS Games (1050773989),
Sago Mini School (1483068197), Montessori Preschool (1138436619), Bimi Boo (1084997102), Kahoot! Kids
(6444439181), ALPA (6446890016), Albert Junior (dk/1486597368), DR Ramasjang LÆR (dk/6444935660), Mussila
(dk/1287981140), Moneyville (dk/1550913803), Piplo; tinybop.com/apps; dr.dk (Naturspillet).
Curriculum: retsinformation.dk/api/pdf/202350 (BEK 968/2018); lovtidende.dk/api/pdf/247006 (BEK 1716/2024);
retsinformation.dk/eli/lta/2018/186 (BEK 186/2018); retsinformation.dk/eli/lta/2024/1715 and /2023/699;
uvm.dk/media/s0wnhhhj/260624-fagplan-for-boernehaveklassen-juni-2026.pdf; uvm.dk/media/115b23fj/260624-fagplan-for-matematik-juni-2026.pdf;
uvm.dk/media/ucdft3ul/260624-fagplan-for-dansk-juni-2026.pdf; childresearch.au.dk FAQ_Sprogvurdering_i_DK.pdf;
EYFS Sept 2026 (assets.publishing.service.gov.uk); headstart.gov ELOF; skolverket.se Lgr22.
Evidence: Duncan 2007 (PubMed 18020822); Grissmer 2010 (20822219); Uttal 2013 (22663761); Hawes 2022;
Rittle-Johnson 2016; Siegler & Ramani 2008 (CMU KiltHub); Ehri/NRP 2001 (NICHD ch2-I); Elbro & Petersen 2004
(doi 10.1037/0022-0663.96.4.660); Kassai 2019; Durlak 2011; Kim 2021 (AERA Open); Hirsh-Pasek 2015 (APS);
Meyer 2021 (PMC8916741); Bleses 2016.
