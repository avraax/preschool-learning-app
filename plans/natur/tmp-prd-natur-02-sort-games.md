# PRD — Natur 02: Sorter affaldet, Årstidstræet and Fra æg til frø

Status: authored 2026-12-19. **NOT implemented.** Owner decision session (the same one as PRD-01).

**PRD 2 of 4** in `plans/natur/`. **Requires PRD-01 implemented**: the `natur` section, the gated
door, and the sort engine in `src/components/natur/sort/`. Read PRD-01 §2 (shared decisions D4–D8 and
the XP-pace rule §2.5), §3.3 (the engine) and §4 (traps) first; this PRD does not repeat them. Read its
§10 progress log too: it records what PRD-01's session actually built and any deviation.

All three games are **sort games on PRD-01's engine**: one active item, drag it or tap a target, spring
back on a miss, a why line plus a target glow on the 2nd miss, a come-alive moment on a correct move.
What differs is the targets, the content, and (for the life cycle) an order-aware `accepts`.

---

## 1. Why

- **Sorter affaldet.** Reuse ("genanvende og reparere") is named in the daycare læreplan (BEK 968/2018
  Bilag 5). Danish homes sort into a national set of fractions with shared pictograms, so the child
  practises exactly what they see at home and in the institution. **No Danish children's app does this**
  (market search 2026-12-19; the closest is Københavns Kommune's printed "Mission Skraldehelt" for
  daycare, and Grow Recycling in English).
- **Årstidstræet.** "Årets gang" is named in the law. Seasons and weather are among the top three topics
  in every competitor (Tinybop, Montessori Nature, Lingokids, Khan Kids).
- **Fra æg til frø.** Life cycles are a staple of the 2026 draft fagplan's "planter og dyr". Children in
  K–2 often hold an incomplete cycle and leave out the egg (research summary, PRD-01 §1). Sequencing the
  stages makes that the act itself. Few apps build it as a mechanic (only Montessori Nature), so it is a
  real gap.

All three use the drag-into-a-world shape that holds children (40%+ stay) rather than a quiz (30%).

## 2. Decisions — owner, 2026-12-19. Do not re-litigate.

Shared rules are PRD-01 D4–D8:
- gated until all seven games are flawless
- wrong move = spring back, with a why line plus a glow on the 2nd miss of the same item
- an own painted scene per game
- XP pace equal to the rest of the app (PRD-01 §2.5)

- **E1 Sorter affaldet: clay bins with Danish-style pictograms.** Our own claymation bins, each in its
  fraction's colour, with **our own drawn version** of the Danish pictogram. No official files are
  copied.
- **E2 Årstidstræet: four trees side by side** (forår, sommer, efterår, vinter), each painted in its
  season. The child drags each thing to the season it belongs to. **Let shows only sommer and vinter.**
- **E3 Fra æg til frø: a line at Let, a circle at Svær.**

  | Level | Shape |
  |---|---|
  | Let | 3 stages on a path, the first already placed |
  | Normal | 3–4 stages, none placed |
  | Svær | a circle, where the grown animal lays the egg again |

  Cycles: frø, sommerfugl, høne, solsikke, and at Svær also mariehøne.

### 2.1 Decided by the author (the owner would not care; change freely)
- **Item names are spoken when an item becomes active** ("En bananskræl", "En snemand", "En haletudse"),
  as in Hvor bor dyret?. A tap on the active item or Hør igen repeats the name.
- **One correct placement = one task** in all three games. The starting `tasksInRound` is **8** for each,
  then measured and set per PRD-01 §2.5 (W6).
- **Affald levels:**

  | Level | Bins |
  |---|---|
  | Let | madaffald · papir · plast (3) |
  | Normal | + glas · metal (5) |
  | Svær | + restaffald · farligt affald (7) |

  Pap, tekstil and mad- og drikkekartoner are left out (§4.1).
- **Affald come-alive:** the bin lid flips, the item drops in, and you hear a material sound (paper
  rustle, plastic crinkle, glass clink, metal clank, a soft food plop, a rest thud, a careful click for
  farligt). That sound is the correct verdict (one press = one sound).
- **Affald why line** = the item's fraction + **what happens to it next**. That is the real lesson, that
  sorting makes new things: "Bananskrællen skal i madaffald. Det bliver til biogas og ny jord." The
  reason sentence is per fraction (§3.1).
- **Årstidstræet levels:**

  | Level | Trees | Pool |
  |---|---|---|
  | Let | sommer · vinter | the clear sommer/vinter items |
  | Normal | all four | the clear items |
  | Svær | all four | adds the subtler signs of the season (§3.2 "Svær" column) |

  A level differs by pool membership, which is a legal axis (`games-catalog.md`).
- **Årstidstræet come-alive:** the item settles under its tree and the tree gives a one-shot seasonal
  puff (blossom petals / sun sparkle / falling leaves / snowflakes) with a season sound (birdsong /
  bees humming / leaf rustle / soft wind). Each season has one sound.
- **Multi-season items accept every true season** (the engine's `homes`). A butterfly is right in forår
  and sommer.
- **Fra æg til frø mechanic:**
  - The stages of one cycle sit shuffled in the tray. The active stage is dropped on the **slot where it
    belongs** in the sequence (stepping stones on a pond path, or lily pads around a ring at Svær).
  - Slots are numbered by position only and carry **no picture or silhouette of their stage** (§5).
  - When the cycle is complete, a **life animation** plays: the stages light up in order along the
    arrows (≈ 2.5 s), then the next cycle slides in.
- **Life-cycle why line** names the neighbours: "Haletudsen kommer efter æggene og før frøen." For the
  first stage: "Først er der æg." At Svær, the stage that closes the ring: "Frøen lægger nye æg, og så
  begynder det forfra."

## 3. What changes in code

Identifiers (letters only):

| Game | gameId | Route | Tile id | Usage event |
|---|---|---|---|---|
| Sorter affaldet | `natur.affald` | `/natur/affald` | `affald` | `route:natur_affald` |
| Årstidstræet | `natur.aarstid` | `/natur/aarstider` | `aarstid` | `route:natur_aarstid` |
| Fra æg til frø | `natur.livet` | `/natur/livet` | `livet` | `route:natur_livet` |

Menu order (PRD-01 D1): Hvor bor dyret? · **Fra æg til frø** · **Årstidstræet** · Plant en have · Synker eller flyder?
· Let eller tung · **Sorter affaldet**. Insert each tile at its place in `DOORS[natur].games` and
`categoryThemes.categoryContent.natur` as the game lands.

| Path | Change | |
|---|---|---|
| `src/components/natur/sort/sortModel.ts` (+test) | Order-aware `accepts` support: `accepts(item, zone, placed)` already receives `placed` (PRD-01 §3.3). Add `ringAccepts(n)` and `lineAccepts()` helpers (§4.3). No change to `resolve`'s contract | edit |
| `src/components/natur/sort/SortBoard.tsx` | Layout variants: `row` (bins, trees — PRD-01's), `path` (N slots in a line with arrows), `ring` (N slots on a circle with arrows, last → first). Pre-placed items (Let's first stage) | edit |
| `src/config/natur/affald.ts` (+test) | Fractions (id, Danish name, colour, reason sentence, sound), items (§3.1) | new |
| `src/config/natur/seasons.ts` (+test) | Seasons, items (§3.2) | new |
| `src/config/natur/lifeCycles.ts` (+test) | Cycles and stages (§3.3) | new |
| `src/config/natur/naturPhrases.ts` (+test) | `itemNameLine`, `affaldWhyLine`, `seasonWhyLine`, `stageWhyLine`, built from the tables | edit |
| `src/components/natur/affald/SorterAffaldetGame.tsx` + `AffaldScene.tsx` | game + backyard scene with the bin row | new |
| `src/components/natur/aarstid/AarstidstraeetGame.tsx` + `SeasonTrees.tsx` | game + four-tree scene | new |
| `src/components/natur/livet/FraAegTilFroeGame.tsx` + `LifePath.tsx` | game + pond/garden scene with path/ring slots and the life animation | new |
| `src/config/difficulty.ts` (+test) | `NATUR_AFFALD { bins }`, `NATUR_AARSTID { seasons, pool }`, `NATUR_LIVET { cycles, shape: 'line'\|'ring', prePlaced: number }`; `TUNING` entries; `TILE_AXIS_EXEMPT` entries with reasons | edit |
| `src/config/doors.ts`, `src/config/categoryThemes.ts`, `src/config/doors.test.ts` | three tiles, in menu order | edit |
| `src/App.tsx` | three lazy routes, **gated** (production → `/`) | edit |
| `src/assets/themes/icons/games/index.ts` + 3 icons | `natur.affald`, `natur.aarstid`, `natur.livet` | edit/new |
| `src/assets/games/natur/` | bins, items, trees, stages, scenes | new |
| `src/config/usageEvents.ts` (+test) | 3 routes + 3 `TASK_EVENTS` | edit |
| `src/config/hintLines.ts` (+test) | 3 entries → the active item's why line | edit |
| `shared-narration-clips.js`, `SimplifiedAudioController.ts` `GAME_WELCOME_MESSAGES` | enumerate all name/why lines; 3 welcome titles in **both** lists | edit |
| `src/services/sfxClient.ts` + `public/sounds/ui/natur/*.mp3`, `art-src/sfx/SOURCES.md` | 7 material sounds, 4 season sounds, 1 life-animation chime; licences | edit/new |
| `src/components/rewardSurfaces.test.ts` `SEAM_GAMES` | add the three | edit |
| `.claude/skills/ui-screenshot/sweep.mjs`, `music-fade.mjs` | three routes | edit |
| `.claude/rules/games-natur.md` | one line per game, staying ≤ 4 KB (`context:check`) | edit |
| `docs/ui-reference/` | shots | edit |

### 3.1 Sorter affaldet content

**Fractions.** Colours and pictogram motifs follow the national Danish waste pictogram system (the
2023+ fælles sorteringsordning). **Look the colours up in the official source in W0, write the source
URL into `affald.ts`, and mark it UNVERIFIED if the source can't be reached.** Never guess a colour from
memory.

| id | Name | Levels | Reason sentence (the "what happens next") | Sound |
|---|---|---|---|---|
| `mad` | madaffald | L N S | Det bliver til biogas og ny jord. | soft plop |
| `papir` | papir | L N S | Det bliver til nyt papir. | paper rustle |
| `plast` | plast | L N S | Det bliver smeltet og lavet til ny plast. | crinkle |
| `glas` | glas | N S | Det bliver smeltet og lavet til nye glas. | clink |
| `metal` | metal | N S | Det bliver smeltet og lavet til nyt metal. | clank |
| `rest` | restaffald | S | Det kan ikke bruges igen, så det bliver brændt og giver varme. | thud |
| `farligt` | farligt affald | S | Det er farligt for naturen, så det skal afleveres for sig selv. | click |

**Items.** Every item must belong to the same fraction **in every Danish municipality** (§4.1). Gender
gives the why line's "Den/Det".

| Fraction | Items (indefinite → definite) |
|---|---|
| mad | en bananskræl → bananskrællen · et æbleskrog → æbleskroget · en æggeskal → æggeskallen · en brødskorpe → brødskorpen · en kartoffelskræl → kartoffelskrællen · en gulerodstop → gulerodstoppen |
| papir | en avis → avisen · en tegning → tegningen · et brev → brevet · en reklame → reklamen · en tegneserie → tegneserien (not "et blad": in a nature game the child hears "leaf") |
| plast | en shampooflaske → shampooflasken · en plastpose → plastposen · et yoghurtbæger → yoghurtbægeret · en plastbakke → plastbakken · et stykke bobleplast → bobleplasten |
| glas | et syltetøjsglas → syltetøjsglasset · en glasflaske uden pant → glasflasken (render with no deposit mark) · et parfumeglas → parfumeglasset |
| metal | en konservesdåse → konservesdåsen · et låg af metal → låget · et stykke alufolie → alufolien · en kapsel → kapslen |
| rest | en ble → bleen · en støvsugerpose → støvsugerposen · et beskidt stykke køkkenrulle → køkkenrullen · et plaster → plastret |
| farligt | et batteri → batteriet · en malerbøtte → malerbøtten · en spraydåse → spraydåsen |

Why line: `{Definite} skal i {fraction name}. {reason sentence}`, e.g. "Batteriet skal i farligt affald. Det er
farligt for naturen, så det skal afleveres for sig selv."

Pools: Let has 6 + 5 + 5 = 16 items ≥ 8. Pictogram rule: §5.

### 3.2 Årstidstræet content

Seasons are named "om foråret", "om sommeren", "om efteråret" and "om vinteren". ★ marks a render that
already exists in `src/assets/rewards/` or `src/assets/games/`. Reuse it (re-trim only).

| Season | Normal (clear) | Svær adds (subtler) |
|---|---|---|
| forår | en påskelilje · en fugleunge i reden · et lam · knopper på en gren | en vintergæk · en stær med strå i næbbet |
| sommer | en is ★ · et sandslot ★ · jordbær ★ · en badebold · solcreme | et sankthansbål · en mark med korn |
| efterår | kastanjer · en svamp ★ · et græskar ★ · en drage ★ · faldne blade | gæs der flyver sydpå · en høstet mark med halmballer |
| vinter | en snemand ★ · en sneskovl ★ · vanter ★ · en kælk · istapper | et fuglebræt med mejser · et frossent vandhul |
| forår + sommer | en sommerfugl ★ (multi-season, accepted in both) | — |

Let uses only the sommer and vinter columns of Normal (10 items). Why line: `{Definite} hører til om {season}. {reason}`,
with a per-item reason ≤ 10 words, e.g. "Snemanden hører til om vinteren. Der skal sne til, og sne falder, når
det er koldt."; "Kastanjerne hører til om efteråret. De falder ned fra træet, når de er modne." Write every reason in
`seasons.ts`, and the owner hears them in `/audit`.

**Ambiguity rule:** leave out anything that a Danish adult could defend in two seasons that aren't both
in its `homes`: umbrella, rain boots, apples (summer and autumn), birthday, Christmas lights (also
appear in late autumn). The data test can't judge this. List every item in the W0 brief for the owner
to strike.

### 3.3 Fra æg til frø content

| Cycle | Let (3, first placed) | Normal / Svær (4) | Svær ring closes with |
|---|---|---|---|
| frø | frøæg → haletudse → frø | frøæg → haletudse → haletudse med ben → frø | "Frøen lægger nye æg, og så begynder det forfra." |
| sommerfugl | — (4 stages is its minimum: an egg, larva, pupa and butterfly don't shorten honestly) | æg → larve → puppe → sommerfugl ★ | "Sommerfuglen lægger nye æg, …" |
| høne | æg ★ (`english/egg`) → kylling → høne ★ | (3 stages at every level) | "Hønen lægger nye æg, …" |
| solsikke | frø → spire → solsikke | frø → spire → knop → solsikke | "Solsikken laver nye frø, …" |
| mariehøne | — | Svær only: æg → larve → puppe → mariehøne ★ | "Mariehønen lægger nye æg, …" |

- **Let deals** frø, høne and solsikke (3 stages, first placed: 2 decisions each).
- **Normal deals** all four with no stage pre-placed. Høne is 3 stages and the others 4.
- **Svær deals** all five as rings.

**"Frø" means two things in Danish** (frog / seed). Solsikke's stage is called "et solsikkefrø" in every
spoken line, never bare "frø", and the frog cycle's egg is "frøæg". The data test pins that no
solsikke line says the bare word "frø". `haletudse` and `frø` art are shared with PRD-01.

Pools are cycles here, not items, so the pool rule is about cycles and tasks: Let has 3 cycles × 2
decisions = 6 tasks per pass, which is **below 8**. Either deal the pass twice before reshuffling, or
treat each pass as a bag of decisions. W1 decides, and the guard pins "no cycle repeats back-to-back"
(§7).

## 4. The traps — read this before you write any of it

All of PRD-01 §4 still applies: registration, gate, audio protocol, art pipeline, motion, budget.
Specific to these three:

### 4.1 Affald: real-world correctness is the whole point
- **Danish sorting differs by municipality on a few fractions.** Mad- og drikkekartoner go in plast in
  some places and are separate elsewhere. Pap and papir are joined in some places. Pizza boxes, hard
  plastic toys and porcelain vary. So the game uses **only fractions and items that are the same
  everywhere**, and leaves out kartoner, pap, tekstil and every varying item. If in doubt, leave it out.
  A child told "wrong" for what their family correctly does at home is the one failure this game can't
  afford.
- **Pant.** A soda can or plastic bottle with a deposit mark goes back to the shop, not into a bin. No
  item may look like a pant item: no soda can, no soft-drink bottle. The glass bottle is rendered
  plainly as "uden pant", with no pant logo.
- **Batteries and spray cans are farligt affald** and appear only at Svær, where that bin exists.
- **Pictograms are art, not text.** No words on the bins (pre-readers; the no-text art rule). The colour
  and the drawn motif carry them.

### 4.2 Årstidstræet
- **The four trees must differ by more than colour**, so a colour-blind child can still read them:
  blossoms, full canopy, a few leaves left plus falling ones, bare with snow.
- **Let has two trees.** The row layout must not stretch two trees into giant panels. Cap each tree's
  width and centre the pair (reserved layout, not a percentage).
- The seasonal puff is a **one-shot** CSS/WAAPI animation, not a continuous particle loop. Continuous
  falling snow on the winter tree would be a forever-running animation on the A10X.

### 4.3 Fra æg til frø: the order-aware accept
- **Line (Let/Normal):** `accepts(stage, slot) = stage.index === slot.index`. At Let slot 0 is
  pre-placed and not droppable.
- **Ring (Svær):** a ring has no start, so *any* rotation is right. `ringAccepts(n)`:
  - When nothing is placed, any slot accepts any stage.
  - After that, a stage `k` is accepted at slot `s` iff `s ≡ s₀ + (k − k₀) (mod n)`, where `(s₀, k₀)`
    is the first placement.
  - Pin it with tests for every first placement. The 2nd-miss glow points at that computed slot, not
    at slot `k`.
- **Direction is clockwise everywhere**, and the arrows show it. The test pins clockwise.
- **The life animation runs after the last correct placement**, under the advance lock. A drop during
  it is ignored. The ceremony (if the ring filled) plays at the seam *after* the animation, via
  `run.thenContinue`.

### 4.4 Shared engine changes stay backward-compatible
`Hvor bor dyret?` must behave identically after `SortBoard` gains `path`/`ring`. Re-run PRD-01's sort
guards and its drag/tap probes on `/natur/dyr` after the change.

## 5. What must NOT change
- Everything in PRD-01 §5.
- **No board restates its own answer:**
  - **A bin's pictogram motif may never be an item in the pool.** If our mad pictogram shows an apple
    core, the æbleskrog item goes. A guard pins it: each fraction's `motif` id ∉ its own items.
  - **A season tree must not already show a dealable item.** The winter tree has no snowman and the
    summer tree no ice cream. Paint generic seasonal trees only.
  - **Life-cycle slots carry no stage picture, silhouette or name**, only a position and the arrow.
- Hvor bor dyret?'s behaviour, gameId and route.

## 6. Work stages (one commit each, each green on its own)

- **W0: Art, sound and content brief.**
  - `plans/natur/natur-02-art-prompts.md`: four-per-message batches, with the reuse map for every ★.
  - The official pictogram colours looked up and sourced.
  - **The full item lists for all three games, for the owner to strike ambiguous ones (§3.2).**
  - The sound list (CC0).
  - *The owner generates and strikes.*
- **W1: Data, phrases and engine.**
  - `affald.ts`, `seasons.ts`, `lifeCycles.ts` with their tests.
  - `ringAccepts`/`lineAccepts` with their tests.
  - Every name and why line through the 8-step prebake.
  - The difficulty tables with sampling tests, welcome titles, `HINT_LINES` and the SFX.
- **W2: Sorter affaldet.**
  - Registration (gated), art in, contact sheet → **owner sign-off (a)**.
  - The full game on iPad landscape at Normal → staging → **owner sign-off (b)**.
  - Then all levels, sizes and reduced motion.
- **W3: Årstidstræet.** Same shape as W2.
- **W4: Fra æg til frø.** Same shape as W2, including the ring at Svær and the life animation.
- **W5: XP pace and verification.**
  - Measure all three per PRD-01 §7 and set each `tasksInRound`.
  - The full sweep, `docs/ui-reference/` shots and `games-natur.md`.
  - A §10 progress log here.

## 7. Verification

**Rung 1–2:**
- Each route at every level, size, skin, dark mode and reduced motion: no scroll, 44 px targets, targets
  never overlap the tray, ring legible.
- Drag/tap probes per game: abort, positive control, a wrong target springs back, a tap places, no
  double gesture.
- For the ring: a first placement in **each** slot, followed by the rest clockwise, all land.
- `--audio-report` per game: name line, why line, material/season sound, life chime.
- `perf.mjs` idle cost per scene.
- `sweep.mjs` XP probe on the three routes.
- `/natur/dyr` probes re-run (§4.4).

**New guards, each re-broken with `/re-break`:**
1. `affald.test.ts`:
   - every item maps to exactly one fraction
   - Let/Normal/Svær bins as in §2.1
   - no item of an absent fraction is dealt
   - **each fraction's pictogram motif ∉ its items**
   - no pant item exists (an id deny-list: `daase-sodavand`, `plastflaske-pant`)
2. `seasons.test.ts`:
   - each level's pool only holds items whose seasons ∩ shown ≠ ∅
   - the butterfly is accepted in forår and sommer
   - Let's pool ≥ 8
3. `lifeCycles.test.ts`:
   - stage order per cycle
   - Let is 3 stages, first placed
   - Svær is a ring
   - **no solsikke line contains the bare word "frø"** (word-boundary match)
   - no cycle is dealt twice in a row
4. `sortModel.test.ts`:
   - `ringAccepts` for every `(s₀, k₀)` and every following stage
   - clockwise only
   - the 2nd-miss target equals the computed slot
5. `difficulty.test.ts`: literal pins for the three tables; levels differ.
6. `naturPhrases.test.ts`: exact strings for one item per game; everything enumerated.
7. Art coverage for the three asset sets (directory read, no orphans); `gameIcons` for the three icons.
8. Existing guards green: `usageEvents`, `hintLines`, `rewardSurfaces`, `promptDraw`,
   `idleMotionBudget`, `noEmoji`, `contextBudget`, `auditClips`.

**Rung 3 (owner's iPad):**
- whether a child reads the bins and trees
- whether a sorting item is ever "wrong" against what the family does at home (ask the owner)
- the material sounds
- the Danish
- the ring's feel at Svær
- the XP pace against a quiz
- whether it's fun

## 8. Out of scope
- Pap, tekstil, mad- og drikkekartoner, pant, and any municipality-varying item.
- Following the real calendar season.
- Weather games and dressing for the weather (PRD-01 D2).
- The experiments (PRD-03), Plant en have and the release (PRD-04).

## 9. Kickoff prompt for a fresh session

> Implement `plans/natur/tmp-prd-natur-02-sort-games.md` (PRD-01 must already be implemented; read its §2, §3.3, §4 and §10 first).
> Also read `CLAUDE.md`, `.claude/rules/working-in-this-tree.md`, `drag-and-drop.md`, `audio-system.md` (8-step protocol),
> `scene-assets.md` and `games-natur.md`. Start with W0, because the owner must strike ambiguous items and generate art before
> any game can be wired. Then W1. The ring-accept rule (§4.3) and the municipality rule (§4.1) are the two places a "working"
> game teaches something wrong, so test those first. Re-break every guard in §7 and name the rung behind every claim.

## 10. Progress log

### 2026-12-20 — XP pace MEASURED (see PRD-03 §10 for the method and the full table)

Sorter affaldet and Årstidstræet: 5.0 s per item at 8 → 72 XP/min, −3% of a quiz — they stay 8. Fra æg til
frø: 6.1 s per stage (the life animation) → `FRA_AEG_TIL_FROE_TASKS` 8 → **7** (−7%). Placed items in all
four sort games now FLY from where they were (shared `sort/flight.ts` + `PlacedItem`).

### 2026-12-20 — W2–W5 done and pushed (f4a2c56, da936a3, 753a61b + W5): all three games playable on staging

Owner decisions this session: **keep every item** (no strikes, incl. drage / faldne blade / vintergæk);
**drikkeglas** instead of parfumeglas (that was the render made); the sounds and the two weak renders
(kartoffelskræl, larve) are used as they are; the owner delegated the sound pick.

What was built, beyond §3's table (each a deviation that wins over §2–§6):
- **Cards on the skin's world, not painted scenes** (PRD-01 §10's pattern; the owner never objected).
- **Affald come-alive = the item drops in + the bin gulps.** There is no separate lid art to flip.
  The pictogram is our own vector drawing on the render's empty label (`AffaldPictogram`, `BIN_LABEL`).
- **Bins take 1–3 rows** (`binRows`), so a landscape iPad usually shows 4 + 3. Every short row is
  centred (`binRowStarts`).
- **Trees: `cappedCardGrid`** picks the grid by the capped width. Plain `cardGrid` stacked Let's two
  trees in portrait. `HabitatCard` gained `edge` (0 for the trees, which have no fade bands).
- **Livet: one sort run per cycle; per-placement sound = the house `correct`**, and the chime only
  with the life animation. Placed stages are tappable and say their name.
- **The late-welcome bug, fixed in all FOUR Natur games incl. Hvor bor dyret?** Audio unlocks on the
  first gesture, so the intro began AFTER a correct first drop, and `speechHoldMs` held the advance
  through it. That silently swallowed the next drops, and only the ring probe exposed it. Once the
  child has acted, the welcome is skipped (guarded in both game-test files).
- All three games warm their level's pictures, so a new tray never shows an empty slot.

Verification (rungs named):
- **Rung 1 (Chrome):**
  - 16 viewports × levels with 0 console errors, and `sweep --phase smoke/layout --only natur`
    100/100 PASS (both engines).
  - Per-game probe: put-back abort, wiggle-and-return, wrong ×2 → glow on the right zone, drag places,
    tap places, XP 5 (+1 first try).
  - Ring from first slots 0–3: the computed slot glows, every stage lands, the life animation plays,
    and the next cycle differs.
  - Ceremony at `?rewards=8`: opens IN GAME on the sticker beat, covers the board, the board holds
    still underneath, and play resumes.
  - `--audio-report`: the intro and the questions play from prebaked `/sounds/tts/`, and the SFX
    decode and start.
  - `perf.mjs` at 6× throttle: 0 ms/s recalc and 15–18% busy, the same as Hvor bor dyret?.
- **Rung 2 (WebKit):** 5 sizes per game, plus dark + reduced motion at phone landscape; 0 errors.
- `sweep --phase round/ceremony` can't drive sort games (it fails on Hvor bor dyret? too). That is
  UNKNOWN, not FAIL; the custom probes above cover the same ground.
- Every new guard re-broken (17 breaks across W2–W4, all red).

**Still owed (rung 3, the owner's iPad):**
- whether the bins and trees read for a child
- whether any waste item is ever "wrong" against what the family does at home
- the material and season sounds (weakest: `affald-mad`, `livet-chime`)
- the Danish (approved-but-unheard)
- the ring's feel
- the XP pace against a quiz. Every `*_TASKS` constant is still the starting 8. Livet's life
  animation adds ~2.5 s per cycle, so it runs a little SLOWER than a quiz, never faster.
- whether it is fun
- **Release**: everything stays behind `naturShown()` until PRD-04.

### 2026-12-19 — W0 + W1 (read before W2)

**2026-12-19 — W0 (9b65936) and W1 (b31dbc1) done and pushed.** All unit-level (rung 0: `node --test`);
nothing renders yet, so no rung 1–3 claim exists.

Deviations from §2–§7, each with its reason (they win over the sections above):
- **No battery.** VEJ 9793/2022 makes batteries their OWN fraction with their own red pictogram
  (restaffald's list: "Batterier (som batterier)"), so "Batteriet skal i farligt affald" contradicts the
  child's own bin. `et batteri` → `en neglelak` ("Neglelak og neglelaksfjerner" is listed under farligt).
  Every item in `affald.ts` carries its fraction's TILLADT wording (`listed`). The red #E10F1E is the
  vejledning's colour for BOTH batterier and farligt affald.
- **The solsikke closer said bare "frø"** (§3.3's own text broke §3.3's homonym rule) → "solsikkefrø".
- **Lines follow PRD-01 §10's owner pattern**, not §2.1's bare name line: a tray-item tap asks a
  question ("Hvor skal bananskrællen hen?", "Hvornår hører snemanden til?", "Hvornår kommer
  haletudsen?"), a placed-item tap gives the home line, a zone tap names the bin/season, 2nd miss = why.
  The bare name line is enumerated too, so W2 can choose. The question guard allows material compounds
  ("plastposen") — that is the item's real name; naming the BIN is what is forbidden.
- **Layout: cards on the skin's world** (PRD-01 §10), not three painted scenes — flagged to the owner in
  the W0 brief part 1d; no answer yet. Season trees = 4 opaque cards (reuse `HabitatCard`).
- **Pictograms are vector, drawn by us** (exact official colour, white motif); Gemini paints the 7 bins
  with an EMPTY white label. Motif ids live in `FRACTIONS[*].motif` and a guard keeps them out of the pool.
  Look at the official set (affaldspiktogrammer.dk) before drawing: if our motif matches an item, the
  item goes (likely candidates: avis, æbleskrog).
- **§3.3's open question, decided:** cycles come from `makeCycleDealer` (a bag of cycles, window n−1);
  Let's 6-task pass just repeats — the round constant normalises XP, it is not a length.
- **Life cycles run one sort-run per cycle** (`createRun` with `slotZones(n, prePlaced)`), because the
  slot count changes per cycle (høne 3, others 4) and a run's zones are fixed. Let's slot 0 is not a
  zone at all, so a drop there is `ignored`, not a miss.
- **`HINT_LINES` entries are NOT in yet**: `hintLines.test.ts` requires a component that names the
  gameId. The builders are ready (`affaldWhyLine`, `seasonWhyLine`, `stageWhyLine`) — add the three
  entries with the components in W2–W4.

Done in W1: `affald.ts`, `seasons.ts`, `lifeCycles.ts` (+tests), `lineAccepts`/`ringAccepts`/
`ringSlotPoint` (`sortModelOrder.test.ts`, every first placement on 3- and 4-rings enumerated),
`NATUR_AFFALD/AARSTID/LIVET` + `TUNING` + `TILE_AXIS_EXEMPT`, 310 lines prebaked + `audit:approve-all`
(**approved-but-unheard**), 3 intros in `WELCOME_TITLES` + `GAME_WELCOME_MESSAGES`, usage routes +
`TASK_EVENTS`. 20 re-breaks, all red; one was vacuous at first (the enumeration check walked the same
list it checked) and now builds its lines independently from the level tables.

**Waiting on the owner:**
- strikes (W0 brief part 1) — a struck item is a deletion in the data module + a re-prebake;
- the art (W0 brief part 3, 19 messages → `Downloads\natur\04`);
- ~~sound picks~~ DONE (90e6616): the owner delegated the pick; 12 cues baked and registered via
  `ALL_NATUR_SOUND_CUES` (`naturSounds.ts`). Play them as `sfx.play('natur-affald-glas')` etc. and warm
  each game's own list on mount (as Hvor bor dyret? does). Weakest by title: `affald-mad`, `livet-chime`
  — re-pick with `--set prd02 --apply` if the iPad says so (rung 3).
