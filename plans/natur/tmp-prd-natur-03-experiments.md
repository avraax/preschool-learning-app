# PRD — Natur 03: Synker eller flyder? and Let eller tung (the experiments)

Status: authored 2026-12-19. **NOT implemented.** Owner decision session (the same one as PRD-01).

**PRD 3 of 4** in `plans/natur/`. **Requires PRD-01 implemented**: the `natur` section, the gated door,
and the sort engine. PRD-02 is not required. Read PRD-01 §2 (shared decisions D4–D8 and the XP-pace
rule §2.5), §3.3 and §4 first; this PRD doesn't repeat them. Read its §10 progress log (and PRD-02's, if
it exists) for what was actually built.

Both games are **guess-then-test experiments** on one new shared model: the child decides, the world
answers with a visible physical result, and the decision is scored against it. They share the
mechanics, so they share a model and a PRD.

---

## 1. Why

- **"Videnskab" in the door's name is these two games.** Prediction then observation is the science skill
  the daycare læreplan asks for: "iagttage naturfænomener … årsag, virkning og sammenhænge" (BEK
  968/2018 Bilag 5). "Tung/let" is named there word for word, and "let/tung" again in the June-2026
  draft fagplan.
- **The evidence is specific:**
  - A randomised study of a touchscreen app (Tenenbaum & Van Herwegen 2023, ages 3–5) improved
    children's understanding of **buoyancy**, with a marginal gain on balance.
  - 5-year-olds predict sink/float at about 71% but can't explain why. **Material** is the cue that
    matters, and "big = heavy / big = sinks" is the misconception to break.
  - Hands-on testing improved later predictions (van Schaik 2020).
  - So: a guess, a real-looking test, then a *why* that names the material.
- **The market:** Thinkrolls 2 makes sink/float the puzzle, and Tinybop Simple Machines runs an
  experiment loop. Thinkrolls is in Denmark's paid education top 100 (#71, 2026-12-19). No
  Danish-voiced app does either.
- **It is manipulative, not a quiz:** the child drops the object in the water and loads the seesaw. That
  is the 40%+ stay tier.

## 2. Decisions — owner, 2026-12-19. Do not re-litigate.

Shared rules are PRD-01 D4–D8:
- gated until all seven are flawless
- wrong move = spring back, with a why line plus a glow on the 2nd miss
- an own painted scene per game
- XP pace equal to the rest of the app (PRD-01 §2.5)

- **F1 Synker eller flyder?: Let tests, Normal and Svær guess first.**
  - **Let:** the child drops the object in the water, watches, then drags it to the "synker" or "flyder"
    shelf.
  - **Normal and Svær:** the child first puts it on the shelf they *think* is right (the guess), then
    drops it in to check.
- **F2 Let eller tung: a seesaw, guess first at Normal and up.**
  - **Let:** put two things on the seesaw, watch which side goes down, then pick the heavy one.
  - **Normal:** guess before testing.
  - **Svær:** three things to put in order, plus tricks where **big ≠ heavy** (a balloon against a
    stone).
- **F3 This absorbs "Vægten"** from the analysis's Tal list. No balance game is built in Tal.

### 2.1 Decided by the author (the owner would not care; change freely)
- **How a guess maps to the miss rule (PRD-01 D6).** A wrong guess is attempt 1:
  1. The test reveals the truth (the object floats or sinks; the seesaw tips). There is a short
     "surprise" sound and **no narration**.
  2. The child must then put the object on the right shelf, or pick the right object.
  3. **A wrong move there is attempt 2** → the why line plus a glow.

  A correct guess is a first-try task. A wrong guess followed by the right placement is a task, not
  first-try.
- **What counts as a task (XP):**

  | Game | Level | Task |
  |---|---|---|
  | Synker eller flyder? | all | one object correctly shelved |
  | Let eller tung | Let, Normal | one pair resolved (heavy one picked) |
  | Let eller tung | Svær | each correctly filled order slot, so a trio is 3 tasks |

  A trio takes about three pairs' time, so XP per minute stays level across levels (PRD-01 §2.5). The
  starting `tasksInRound` is **5** for both games, because a guess, a test and a placement take longer
  than a quiz answer. W5 measures it and sets it.
- **Tap parity (one resolve function per game):**
  - **Synker eller flyder?** Drag the active object to the tub (test) or to a shelf (guess/place). Or
    tap the tub or tap a shelf, which acts on the active object.
  - **Let eller tung, Let:** drag each object onto a free seat, or tap the object to send it to the
    next free seat. Then pick the heavy one by dragging it to the "tung" plinth or tapping it.
  - **Let eller tung, Normal:** guess by dragging an object to the "tung" plinth or tapping it. Both
    objects then hop onto the seesaw by themselves (the test).
  - **Let eller tung, Svær:** drag any two of the three onto the seesaw to compare, as often as wanted.
    Comparing is free and never scored. Then drag each object to one of three order plinths, or tap a
    plinth to place the active one.
- **Markers are pictures, not words** (pre-readers):
  - **Shelves:** "flyder" is an object riding on a wave line; "synker" is an object resting on a sandy
    bottom.
  - **The tung plinth** is a sturdy low block with a downward arrow.
  - **The order plinths** are three steps of increasing size.
  - A tap on a marker while no object is active speaks its word ("Flyder", "Synker", "Tung",
    "Lettest", "Tungest").
- **Names are spoken when an object becomes active** ("En kork", "En sten"), as in the sort games.
- **Why lines name the cause:**
  - **Synker eller flyder?** names the material or the air: "Korken flyder. Kork er let og fuld af
    luft."; "Nøglen synker. Den er lavet af metal." For a trick item: "Træstammen flyder, selvom den
    er stor. Træ flyder."
  - **Let eller tung** compares: "Stenen er tungere end ballonen." When the heavy one is the smaller
    one, it adds: "Selvom den er mindre."
- **Physics is scripted, never simulated.**
  - **Float:** the object drops, bobs at the surface, and settles (tween keyframes; cubic-bezier, never
    a spring).
  - **Sink:** it drops, glides to the bottom with a few bubbles, and settles.
  - **Seesaw:** the angle comes from the log of the weight ratio, clamped to ±18°, settling with one
    small overshoot. Equal pairs never occur.
  - All motion is deterministic from data.

## 3. What changes in code

| Game | gameId | Route | Tile id | Usage event |
|---|---|---|---|---|
| Synker eller flyder? | `natur.flyder` | `/natur/flyder` | `flyder` | `route:natur_flyder` |
| Let eller tung | `natur.vaegt` | `/natur/vaegt` | `vaegt` | `route:natur_vaegt` |

Menu order (PRD-01 D1): … Plant en have · **Synker eller flyder?** · **Let eller tung** · Sorter affaldet.

| Path | Change | |
|---|---|---|
| `src/components/natur/experiment/experimentModel.ts` (+test) | **Pure** model (§3.3): `guess`, `test`, `place`, `compare` (Svær), per-object miss count across guess+place, `hintNow` at attempt 2, `firstTry` | new |
| `src/config/natur/flyder.ts` (+test) | objects: id, names, gender, `floats: boolean`, material, `trick: boolean`, why reason (§3.1) | new |
| `src/config/natur/vaegt.ts` (+test) | objects: id, names, gender, `grams`, `sizeRank`, `trick`; pair/trio dealing rules (§3.2) | new |
| `src/config/natur/naturPhrases.ts` (+test) | `flyderWhyLine`, `vaegtWhyLine(heavy, light)`, marker words, name lines | edit |
| `src/components/natur/flyder/SynkerFlyderGame.tsx` + `WaterTub.tsx` | game + scene (an outdoor table with a big clear tub of water, the two shelves) | new |
| `src/components/natur/vaegt/LetTungGame.tsx` + `Seesaw.tsx` | game + scene (a garden/playground with a wooden seesaw, the plinths) | new |
| `src/config/difficulty.ts` (+test) | `NATUR_FLYDER { guessFirst: boolean, pool: 'plain'\|'plain+trick' }` (Let: test-only/plain; Normal: guess/plain; Svær: guess/plain+trick); `NATUR_VAEGT { mode: 'pair'\|'pair-guess'\|'trio', tricks: boolean, minRatio }`; `TUNING`; `TILE_AXIS_EXEMPT` reasons | edit |
| `src/config/doors.ts`, `categoryThemes.ts`, `doors.test.ts` | two tiles in menu order | edit |
| `src/App.tsx` | two lazy routes, **gated** | edit |
| icons, `src/assets/games/natur/`, `optimize-theme-art.mjs` | 2 game icons, objects, scenes, seesaw parts, markers | edit/new |
| `usageEvents.ts`, `hintLines.ts`, `shared-narration-clips.js`, `GAME_WELCOME_MESSAGES` | registration, as PRD-01 §3 | edit |
| `sfxClient.ts` + `public/sounds/ui/natur/`, `art-src/sfx/SOURCES.md` | splash, plop-and-bob, bubbles, seesaw creak + thunk, surprise | edit/new |
| `rewardSurfaces.test.ts`, `sweep.mjs`, `music-fade.mjs`, `games-natur.md`, `docs/ui-reference/` | as PRD-01 | edit |

### 3.1 Synker eller flyder? objects (fresh tap water; ★ = existing render, reuse)

| Floats | Sinks |
|---|---|
| en kork · en træklods ★ (`leg-klods`, check it reads as wood; else render) · en fjer · et blad · en badebold · et æble ★ (`mad-aeble`) · en isterning · en tom plastbøtte med låg · en legoklods | en sten · en mønt · en nøgle ★ (`hj-noegle`) · en metalske ★ (`hj-ske`, check it's metal) · et søm · en glaskugle · en skrue |

**Svær trick pool** (adds to plain): en stor træstamme (flyder) · en appelsin (flyder) · en lille sten (synker) · et
æg ★ (`english/egg`, synker in fresh water) · en kartoffel (synker). Why lines for tricks say "selvom den
er stor/lille" plus the material.

### 3.2 Let eller tung objects (approximate grams decide everything; `sizeRank` 1 small … 5 big)

| Object | g | sizeRank |
|---|---|---|
| en fjer | 1 | 1 |
| en ballon | 5 | 4 |
| et blad | 2 | 1 |
| en badebold (oppustet) | 100 | 4 |
| et æble ★ | 150 | 2 |
| en bamse ★ | 250 | 3 |
| en pude | 300 | 4 |
| en lille sten | 400 | 1 |
| en bog | 500 | 2 |
| en hammer | 600 | 2 |
| en mursten | 2,500 | 3 |
| et græskar ★ | 3,000 | 4 |
| en vandmelon | 4,000 | 4 |
| en bowlingkugle | 6,000 | 3 |

**Dealing rules (pinned by tests):**
- **Let/Normal pairs:**
  - weight ratio ≥ 3
  - the heavier object also has `sizeRank` ≥ the lighter's (no tricks)
- **Svær:**
  - a trio's adjacent weights differ by ≥ 2×
  - at least 1 in 3 trios contains a trick: a lighter object with a larger `sizeRank` than a heavier
    one (ballon vs lille sten, badebold vs hammer, pude vs mursten)
- No pair or trio repeats back-to-back.

## 4. The traps — read this before you write any of it

All of PRD-01 §4 still applies. Specific to these two:

### 4.1 Physical truth
- **Only items whose result is robust in fresh tap water.** Peeled oranges sink, carrots are borderline,
  and a "plastic bottle" depends on its lid and content. Every float/sink fact in `flyder.ts` must be one
  the owner could reproduce at the kitchen sink. List the full table in the W0 brief for the owner to
  strike any doubtful item. Wrong physics teaches the wrong thing, which is worse than no game.
- **"Svamp" means both sponge and mushroom.** Don't use it. "Blad" in Let eller tung and Synker means a
  leaf (fine in a nature game), so render it unmistakably as a leaf.
- **The seesaw must agree with the numbers.** The angle comes from the data, and a test pins
  sign(angle) = sign(log ratio) for every dealable pair, so the heavy side always goes down.

### 4.2 The guess must not be given away
- **Before a guess, nothing on screen may hint at the answer.** The object is shown dry, beside the tub.
  Never let it pre-float or sit in a "wet" pose. At Let eller tung Normal, the seesaw stays level and
  empty until the guess.
- **The shelves don't fill with past results** in a way that sorts by look. Shelved objects leave when
  the next object arrives (no accumulation, PRD-01 §2.4), so the board never becomes a reference chart.
- **Svær comparing is free:** weighing on the seesaw is the tool, not a scored move, and never breaks
  first-try. Only a wrong order placement is a miss.

### 4.3 Flow, locks and audio
- The test animation (~1.6 s in water, ~1.2 s seesaw) runs **under the advance lock**. A drop during it
  is ignored, and a "test" can't be triggered twice.
- **Never `await` the animation or the narration in a handler.** Resolve state synchronously, start the
  animation, and schedule follow-ups on tracked timers cleared on unmount, with the `mounted` ref
  checked after each continuation (`game-development.md`).
- **The surprise sound on a wrong guess is SFX**, and one press = one sound: the splash/creak is the
  test's own sound, and the surprise replaces the `spring-back` here (the object doesn't spring back,
  it's revealed).
- **The ceremony at the seam** comes after the task's settle animation, via `run.thenContinue`.

### 4.4 Scenes and motion
- **The water surface is one CSS-keyframe shimmer** (transform/opacity) and the bubbles are a one-shot.
  No continuous particle system. Measure with `perf.mjs` (A10X floor).
- **The tub is a droppable that may move** (bob), so use `MeasuringStrategy.Always`.
- **The seesaw's tilt is a transform on the seesaw art, never on a drag ancestor** (the WebKit drift trap,
  `drag-and-drop.md`). Objects riding the seesaw are separate positioned layers that follow the computed
  seat positions.
- Reduced motion: a float/sink becomes a fade to the final pose, and the seesaw snaps to its angle.

## 5. What must NOT change
- Everything in PRD-01 §5.
- No board restates its own answer (§4.2). A marker never shows the active object.
- Comparing at Svær is never scored. XP never depends on level (the task rule in §2.1 keeps XP per
  minute level).

## 6. Work stages (one commit each, each green on its own)

- **W0: Art, sound and content brief.**
  - `plans/natur/natur-03-art-prompts.md`: objects, tub scene, seesaw in parts (beam, pivot, seats as
    separate layers), markers, two icons.
  - The full object tables for the owner to strike doubtful physics.
  - The CC0 sound list.
- **W1: Model and data.**
  - `experimentModel.ts`, `flyder.ts` and `vaegt.ts` with their tests, including the dealing rules and
    the angle-sign test.
  - Phrases through the 8-step prebake.
  - Difficulty tables with sampling tests, registration (gated) and SFX.
- **W2: Synker eller flyder?**
  - Art in, contact sheet → **owner sign-off (a)**.
  - Normal on iPad landscape → staging → **owner sign-off (b)**.
  - Then Let and Svær, all sizes and reduced motion.
- **W3: Let eller tung.** Same shape as W2, including the Svær trio and free comparing.
- **W4: XP pace and verification.**
  - Measure both per PRD-01 §7 and set `tasksInRound`.
  - Sweep, shots, `games-natur.md`.
  - A §10 progress log here.

## 7. Verification

**Rung 1–2:**
- Each route at every level, size, skin, dark mode and reduced motion: no scroll, 44 px targets, the tub,
  shelves, seesaw and plinths never overlap, ring legible.
- Drag/tap probes for every step (guess, test, place, seat, plinth, compare): abort springs back, the
  positive control lands, a tap does the same as a drag, and there's no double gesture.
- A wrong guess: the reveal plays and no why line yet. Then a wrong placement: the why line and glow.
- Svær: comparing several times never changes first-try.
- `--audio-report`: splash, bubbles, creak, surprise, name and why lines.
- `perf.mjs` idle cost.
- `sweep.mjs` XP probe.

**New guards, each re-broken with `/re-break`:**
1. `experimentModel.test.ts`:
   - Let skips the guess
   - Normal/Svær require it
   - a wrong guess = attempt 1, and the next wrong placement = attempt 2 with `hintNow`
   - a correct guess = `firstTry`
   - compare never counts
   - tap and drag reach the one resolve (source-read guard per game component, comments stripped)
2. `flyder.test.ts`:
   - every object has `floats` and a material
   - trick items only in Svær's pool
   - no "svamp" id
   - pools ≥ 5
3. `vaegt.test.ts`:
   - Let/Normal pairs have ratio ≥ 3 and no trick
   - Svær trios have adjacent ≥ 2× and ≥ 1/3 trick trios over many seeds
   - **sign(seesaw angle) = sign(log weight ratio)** for every dealable pair
   - no back-to-back repeats
4. `naturPhrases.test.ts`: exact strings, including the "Selvom den er mindre." branch; everything
   enumerated.
5. `difficulty.test.ts` literal pins and distinct levels; art coverage; `gameIcons`.
6. Existing guards green (as PRD-01 §7 #11).

**Rung 3 (owner's iPad):**
- whether the float/sink and the seesaw read as real
- whether a child understands the guess shelves without words
- the Danish
- the pace against a quiz
- whether it's fun

## 8. Out of scope
- Simulated physics, volume/density explanations, water displacement.
- Numbers on the seesaw (grams, kg) — that would be Tal's job.
- Magnets, light, air (other "science phenomena" named in the law; a possible later PRD).
- Plant en have and the release (PRD-04).

## 9. Kickoff prompt for a fresh session

> Implement `plans/natur/tmp-prd-natur-03-experiments.md` (PRD-01 must already be implemented; read its §2, §3.3, §4 and §10 first).
> Also read `CLAUDE.md`, `.claude/rules/working-in-this-tree.md`, `drag-and-drop.md`, `game-development.md` (locks, timers),
> `audio-system.md` (8-step protocol), `scene-assets.md` and `games-natur.md`. Start with W0, because the owner must strike doubtful
> physics and generate art first. Then W1. Physical truth (§4.1) and the hidden guess (§4.2) are where a working game teaches
> wrong, so test those first. Re-break every guard in §7 and name the rung behind every claim.

## 10. Progress log (hand-off — newest first)

### 2026-12-23 — Synker eller flyder?'s sentences re-calibrated for 5–7; a slower voice

Owner: "some of the explanations are weird or not calibrated for the target group". Research (sub-agent +
review): children 5–7 hold "heavy sinks, light floats" (van Schaik et al. 2020; Kloos et al. 2010) — so
"let"/"tung" causes FEED the misconception the tricks contradict; weight vs density separates only at 8–9
(Smith, Carey & Wiser 1985) — "tung for sin størrelse" is too abstract; material predicts well at 4–7 with
known examples (Hardy et al. 2020); "empty space/air inside" helps preschoolers (Baker, Kloos et al. 2011);
short active sentences (Gathercole & Alloway); "selvom" is one of the last connectives learned (Cain & Nash
2011). PBS / Experimentarium (0.–3. kl.) / LEGO preschool explain no density to the child; BBC, Sesame,
Khan Kids UNKNOWN (unreachable). Applied: every why line = "X flyder/synker." + one cause by MATERIAL or AIR
("Den er af metal, og metal synker.", "Der er ingen luft i kartoflen." — the apple/potato contrast); the
tautology "lavet af sten", "hul" (a child hears "hole"; they believe holes sink), "fordi låget er på" and
"selvom" are gone; the intro is two short sentences. Guarded over every object (no weight words, no
density, ≤ 7 words, one sentence). Owner also chose a slower voice: `NATUR_FLYDER_RATE` 0.95 (app default
1.05), carried by the shared loop's new `SortGameSpec.rate` (every line + the welcome) and baked at that
rate — rung 1 audio report: every line played was an r0.95 clip. 6 re-breaks red. Same day, owner: Let eller tung
the same way — its trick line now says "…, men den er mindre." (12 "selvom" clips pruned) and it speaks at
the same `NATUR_EXPERIMENT_RATE` (renamed from NATUR_FLYDER_RATE, one constant for both experiments); rung 1:
every played line an r0.95 clip. 3 more re-breaks red.

### 2026-12-20 (night) — Let eller tung rebuilt as ONE tap per pair; both experiments in one garden

**Decisions (owner, override §2.1/§3.2 for vægt):** the same principles as flyder's one-tap rebuild. Two
objects sit on the seesaw; the child taps the side they think is heavier (either HALF of the stage is the
target); the seesaw tips on ANY answer until its heavy end touches the ground; first the creak and the
thunk, then the voice ("X er tungere end Y[, selvom den er mindre]."); the next pair comes by itself.
Svær's three-object ordering is DROPPED (owner: yes) — Svær is now every pair ≥ 2× incl. the "big ≠ heavy"
tricks (a trick in every 3); Let = pairs ≥ 30× apart, Normal = 3–30× (no overlap with Let).
- **What held it level** went through three owner rounds in one evening: square blocks under the ends
  ("weirdly placed"), slim posts under the seats ("these chunks get in the way of seeing the tip"), a pin
  in the pivot (my own film: it read as a third object on the plank). Now nothing — the seesaw simply
  waits level, as PEEP's playground seesaw does. Don't re-add a prop.
- **The tip is physical**: the plank + objects turn as one group (nothing draggable any more) to the
  CONTACT angle where the end meets the ground, ~15–20° (stand height tied to the plank: 0.16 × its
  length — a taller stand tipped 24° in portrait). Real seesaws don't stop halfway; the old 7–18° by
  log-ratio is gone (`tiltSide` keeps only the sign, pinned heavy-side-down).
- **Visual review with research** (owner: "are you satisfied?" — no): sub-agent research (Fisher, Godwin &
  Seltman 2014; Imuta & Scarf 2014; Kaminski & Sloutsky 2013; Tare et al. 2010; NN/G kids; PBS Kids sink-or-
  float in a pool; PEEP Bunny Balance; Thinkrolls). Applied: a shared static `GardenBackdrop` (lawn to the
  screen's edges, soft hills, a sandbox under the seesaw) — richness in the background, none on the judged
  things; the red stand muted (it competed with the objects); a shorter plank so small objects aren't
  lost; the seesaw sits low in portrait. Not applied (needs art): the seats are baked red/blue — research
  says one colour so colour never hints; the owner's call whether to re-render the plank.
- Film/scan bugs found and fixed on the way: a camel-cased data attribute (React warning); the voice 20 ms
  before the thunk ended (now derived: `RESOLVE_MS` = tip start + contact + measured 550 ms thunk + 60);
  the garden's lawn painted over flyder's FIRST answer button in portrait (stage drawn after it → zIndex);
  block shadows left behind.
- Lines: one intro ("Let eller tung? Tryk på den, du tror er tungest."), the question per pair, the pair
  line. 80 clips pruned (old intros, step prompts, plinth words, trio lines, item names) — none spoken by
  any other game (checked against every literal in src). Dead code removed: `experimentModel` (+ test), the
  order steps, `plinth-orden.webp`.

### 2026-12-20 (latest) — Synker eller flyder? rebuilt as ONE tap per object (owner-approved design)

**Decision (owner, overrides §2.1 / §4.3 for flyder):** the guess → drag into the tub → watch → shelve
flow had too many clicks and phases for a 5-year-old. Now: the object **hangs from a peg on a clothesline
over the tub**; the child taps a **flyder** or **synker** button; the peg **lets go on ANY answer** (owner
proposed "drops only on the right answer" — rejected together: a wrong guess that does nothing makes it a
quiz with a picture; the surprise in the water is the lesson, as in every sink-or-float demo); the object
**stays in its lane** (floaters in the surface, sinkers on the sand), so the tub is the sorted result;
the next object is pegged on by itself. Owner mid-build: "as few elements calling for attention as
possible" → no StepCue on the buttons, ≤ 4 resting objects, the only glow is the true answer after a miss.
- Wiring (still the shared loop/screen): the answer is an `intercept` step; after the fall the game places
  the TRUE answer through the one resolve (`moveTo`). Wrong = `markMiss` first (not first-try: 14 vs 15 XP
  at the old constant), the hit plays `natur-forsoeg-hov` instead of the marimba under the same why line.
  `NaturSortScreen` gains `trayItems={false}` (Hør igen alone). The tap on a button says its name.
- Floaters ride as deep as their density (`flyder.ts` `sunk`, clamped 0.3–0.8 for legibility): ice low,
  cork high (the old fixed 45% put the ice cube mostly above water). The under-water tint was lightened
  (0.4 → ~0.22) — the film showed the yellow duck turning green and the gold coin grey.
- Levels differ by pool only (`EASY_FLYDER_IDS` / plain / plain+trick); one intro line. Retired and pruned:
  the two old intros, "Prøv den/det i vandet.", "Hov! Se, hvad der skete." (manifest diff = exactly those 5).
- XP pace re-measured (rung 1, Chrome + audio, 2.5 s think, timed to the next object hanging): 8.73 / 8.83 /
  8.94 s per object → `FLYDER_TASKS` 3 → 4; confirmed 77 XP/min at Normal (+4% vs the quiz's 73.9).
- Verified: rung 2 WebKit trusted-mouse flow (8 objects incl. wrong guesses, a second tap during the fall
  ignored, the true button glows, next object arrives by itself, ≤ 5 pieces, 0 console errors) at
  1024×768, 1366×1024, 844×390, 667×375, 390×844, 768×1024; filmed hang → fall → bob/settle. Re-break: 14
  mutations, all red. Rung 3 (owner): the peg/clothesline reads as "it's about to go in"; the feel.
- Owner follow-ups the same evening: (1) the splash sat on top of the spoken "flyder" → owner: "first the
  plop, then flyder": the tap echo is gone; the result line (hit, at the fall's end 1.44 s) comes after the
  measured 910 ms plop (impact 0.48 s); Chrome + audio: voice sounding at 1.55–1.6 s. (2) "the pinch should
  actually hold the item": `measure-natur-ink.mjs` now records each picture's GRIP (highest solid point in
  the middle 40% of its ink width); the object hangs by it inside the jaws and straightens to its lane as
  it falls. (3) "illustrations very simple — more entertaining without moving focus": a static art pass —
  shaded side-view peg with a coiled spring, twisted rope, knobbed posts clamped to a lit glass rim, faint
  still caustics, rippled sand with grains, one short glass sheen; richer answer icons (a ripple ring round
  the floating ball, a shadow under the sunk one). Nothing moves at rest: perf.mjs 0 ms/s recalc. A
  full-height glass reflection was tried and dropped — it read as a stick in the water.

### 2026-12-20 (later) — UI/UX research → redesign; motion reviewed frame by frame

Owner asked for real UI/UX research on both games (how 5–7-year-olds perceive them, how comparable apps
do it), a rebuild where needed, and natural, recognisable motion. Two research passes (web): comparable
apps (PBS KIDS Play and Learn Science, Sesame's Cookie Monster "Sink or Float", Science Museum Splash!,
DonkeySoft, PEEP Bunny Balance, Weigh the World, Stanford preschool-math "Heavier or Lighter") and child
UX / learning evidence (NN/g children's UX, Google Designing for Families, Gathercole 2008, van Schaik
2020, Hsin & Wu 2011, Theobald & Brod, Wang et al. 2018, Callaghan & Reich 2019, Kaminski & Sloutsky).

**What the evidence confirmed (kept):** guess and test as SEPARATE steps; physics as the feedback; a
neutral, unpunished wrong guess; trick objects that break "big/heavy = sinks"; balanced results with no
streaks; tap AND drag; a seesaw with fixed seat distance and big weight differences first.

**What it changed (rebuilt):**
- **The answer cards look nothing like the water** (rule: prediction targets ≠ test area). The shelves
  were little water tanks, so a guessed object half-under the "flyder" water looked like a RESULT. Now:
  white cards with a coloured frame, a picture badge (the concept as an icon) and a DRY wooden ledge.
- **Every result names its cause**: a hit says the why line ("Korken flyder. Kork er let og fuld af
  luft."), not just "Korken flyder." (specific feedback beats praise — Callaghan & Reich 2019).
- **One spoken step at a time, each with a visual cue**: the question on each new object/pair; "Prøv den
  i vandet." after a guess; "Den tunge side går ned. Hvilken er tungest?" after the tilt (children don't
  read a tilt unaided); "Sæt tingene på vippen." / "Hvilken er tungest? Gæt!" on a new pair. The cue
  (`StepCue`, shared) rings where the next MOVE goes — every option, never the answer — three pulses, then
  still (a looping cue at rest costs ~40 ms/s).
- **A wrong guess is a curious "Hov!"** ("Hov! Se, hvad der skete." / "Hov! Den tunge side går ned."),
  not silence; still never the why line (that stays attempt 2's).

**Motion (filmed in WebKit, screenshots every 70–100 ms, then fixed and re-filmed):**
- Objects HOVERED over the sand, seats, ledges and plinths: a flat object (stone, cork) leaves ~16% of its
  square empty below it. Now everything rests by its MEASURED ink (`experiment/inkBox.ts`, generated by
  `scripts/measure-natur-ink.mjs`, re-derived by `inkBox.test.ts`).
- On the seesaw an object appeared on its seat and the plank tipped in the same frame. Now it LANDS (a
  short drop with a soft bounce on margin-top — never a transform on the rider) and the plank answers
  after it. Only a test/comparison locks the board; a single seat never swallows the next tap.
- A placed object vanished and reappeared on its card/plinth. Now it FLIES there in a small arc
  (`sort/flight.ts`: SortBoard records the rect before the one resolve; the shared `PlacedItem` FLIPs from
  it) — in all six Natur games, so a tap-placed item in the sort games flies too.
- The fall into the water: gravity easing per keyframe segment (speeds up in the air, the water brakes
  it, a floater bobs in shrinking swings, a sinker glides slower and lands softly); a visible splash
  (two rings + drops). Bubbles/drops/rings were visible BEFORE the hit (fill 'both' shows the 0% frame
  during a delay) — every delayed one-shot now starts invisible.
- The tray's spotlight halo followed the object into the water — now tray-only.

**XP pace, re-measured after the redesign for ALL SIX Natur games** (rung 1, Chrome with audio, Normal unless
named, 2.5 s think before every child move, all first-try, sticker ceremonies EXCLUDED — an earlier run
counted a ceremony as play time and mis-read vægt):

| game | s per task | constant | XP/min | vs quiz (73.9) |
|---|---|---|---|---|
| Plus Opgaver (baseline) | 4.87 | 8 | 73.9 | — |
| Hvor bor dyret? / Sorter affaldet / Årstidstræet | 5.0 | 8 (kept) | 72 | −3% |
| Fra æg til frø | 6.1 | 8 → **7** | 69 | −7% |
| Synker eller flyder? Let / Normal | 11.3 / 11.7 | 4 → **3** | 80 / 77 | +8% / +4% |
| Let eller tung Let / Normal / Svær | 13.5 / 7.4 / 8.7 | 4 → **5** | 40 / 73 / 62 | −45% / −1% / −16% |

Vægt at 4 ran Normal at +21% — faster than a quiz, which D8 rules out; Let (seat, seat, pick) stays slow.

**Verified after the redesign:** flow probes at every level of both games in Chrome AND WebKit (the WebKit
x≈77 synthetic-drag limit re-confirmed placed with trusted input); `sweep --phase layout --only natur`
126/126 (two WebKit Livet failures were Vite HMR from re-break edits running at the same time — Livet
alone re-ran 9/9); perf 0 ms/s recalc at rest for both (affald alongside, same); 7 new lines prebaked +
`audit:approve-all` (approved-but-unheard); 16 re-breaks red (the step lines' prebake guard was vacuous
at first and now builds its list from the builders). `docs/ui-reference` re-shot.

**Rung 3 still owed (the owner's iPad):** whether the answer cards read without words; whether the
landing/tip/flight feel natural under a real finger; the new lines' Danish ("Hov! Se, hvad der skete.",
"Den tunge side går ned. Hvilken er tungest?"); the pace with a real child.


### 2026-12-20 — W2, W3, W4 done and pushed (c8830d2, 868d164): both games LIVE in the Natur menu

Owner decisions this session: **strike "en lille sten" from Synker eller flyder?** (Let eller tung keeps
it: "ballon vs lille sten" IS that game's trick, and size is drawn there), **keep æg**, **cards on the
skin's world** (W0 part 2), sounds picked by me as before. The PRD's gating is void (PRD-01 §10).

What was built, beyond §3 (each wins over §2–§6):
- **No new loop.** Both games run `useSortGame` + `NaturSortScreen` + `SortBoard`, extended by opt-ins the
  four sort games don't use: SortBoard `placeOf` (a draggable rides in a zone — the water, a seat),
  `intercept` (a non-verdict step BEFORE the one `resolve(`) and `moveRef`; useSortGame `intercept`,
  `itemTap`, `done`, `firstTry`, `hintZones`, `placeOf` + `markMiss`/`select`/`moveTo`; sortModel
  `dealAll`. Every placement — dragged, tapped, or made by the game after a right guess — is the one resolve.
- **Synker eller flyder?** One object per run, zones [flyder shelf · tub · synker shelf]. The tub and the
  shelves are OUR drawings (clear glass can't be keyed off green). The fall is a sibling picture; the
  draggable is hidden under it and then rides in the water at its pose (never under a transform). The
  water is STILL at rest: the PRD's looping shimmer measured 25–72 ms/s of recalc at 6× (an opacity-only
  breath ~40), 0 without — §4.4 overruled by the A10X floor.
- **Let eller tung.** Zones [seesaw · tung plinth] or [seesaw · 3 steps cropped from one render]. Only the
  plank ART tilts; riders follow the computed seat points (`seatPoint`, measured from the renders) by
  left/top on the same overshoot curve. A pair is ONE task (`done`), a first try needs no miss on either
  object, the pick's hint lights the plinth AND the heavy object. Normal: the seesaw is empty and level
  until the guess; both hop on together. Svær: up to two on the seesaw, a third replaces the one that sat
  longest; each comparison says its pair line ("…, selvom den er mindre") and never scores.
- **Art**: `optimize-theme-art.mjs natur03`; the reused leaf needs the Reward Book's green override, the
  reused English apple had a baked green shadow → a bounded `degreen` on retrim.

**XP pace (W4) — measured, rung 1 (Chrome with audio), 2.5 s think before every child action, all first-try:**

| game · level | s per task | XP/min at 5 | at 4 (shipped) | vs quiz |
|---|---|---|---|---|
| Plus Opgaver (quiz, 8) | 4.85 | 74 | — | — |
| flyder Let / Normal | 10.3 / 10.7 | 52 / 50 | 64 / 62 | −14% / −16% |
| vægt Let / Normal / Svær | 15.0 / 8.1 / 9.8 | 36 / 67 / 46 | 44 / 82 / 67 | −40% / +11% / −9% |

PRD-01 §2.5's formula is INVERTED (it gives 17 here): equal XP/min needs `tasksInRound = 8 × t_quiz /
t_task`. `FLYDER_TASKS = VAEGT_TASKS = 4`; no level is faster than a quiz beyond the ±15% band. vægt Let
(seat, seat, pick) is the slow one — never fast. **The four sort games' 8 was never measured either**;
with ~2.5 s think + ~2.4 s seam they are likely close to a quiz, but say so only after measuring.

**Verified (rungs named):**
- Rung 1 (Chrome): Chrome 17 viewports per game (and per seesaw shape), no scroll / no overlap / ≥ 44 px;
  flow probes at Let/Normal/Svær for both (abort, wiggle, drag, tap, wrong ×2 → glow on the RIGHT zone,
  wrong guess → surprise with no glow, right guess placed by the game, Svær compare ×3 + order); XP 9 per
  first try, 8 after a miss; ceremony at `?rewards=8` opens IN GAME, covers the board, holds it, resumes;
  `--audio-report` OK (prebaked clips sounded, SFX decoded); `perf.mjs` 0 ms/s recalc at 6×.
- Rung 2 (WebKit, iPad UA): 6 devices per game/shape, all three flows per game, dark skin + reduced
  motion on phone landscape, 1:1 drag of a rider. **Probe limit found**: a SYNTHETIC PointerEvent drag
  starting at x≈77 (the left seat) never delivered its pointerup to dnd-kit in WebKit; the same drag with
  TRUSTED Playwright mouse input lands (`pw-drag` script, rung 2) — not an app defect.
- `sweep.mjs` (selftest passed): `--phase smoke --only natur` 14/14 PASS and `--phase layout --only natur`
  126/126 PASS, both engines. `--phase round/ceremony` can't drive these boards — UNKNOWN, covered above.
- Production: `/api/version` = 868d164; the deployed bundle carries both routes, the game chunks, the
  art and the sounds (curl).
- 21 (W1) + 17 (W2) + 17 (W3/4) re-breaks, all red; 4 guards were vacuous at first and were tightened.

**Still owed — rung 3, the owner's iPad:**
- whether the tub reads as water and the shelves as "flyder"/"synker" without words;
- whether the seesaw reads as real (the tilt, the overshoot), and whether a child gets "big ≠ heavy";
- the Danish (all 296+ lines approved-but-unheard; listen for "glaskugle", "isterning", "badeand",
  "bowlingkuglen", "selvom den er mindre");
- the five sounds by ear (weakest by title: the boing as "surprise", the single creak);
- the pace against a quiz with a real child (three minutes each at Normal);
- whether it is fun. Release notes / What's New are not written (PRD-04 owns the release).


### 2026-12-20 — W0 (e0e4e55) and W1 (89feff9) done and pushed

All unit-level (rung 0: `node --test`, 1450/1450 + tsc + lint + context:check). Nothing renders yet,
so **no rung 1–3 claim exists**. No route, no menu tile, no `HINT_LINES` entry: each lands with its
component (W2/W3). The PRD's gating steps are void (PRD-01 §10: the gate is deleted; master deploys).

Deviations from §2–§7, each with its reason (they win over the sections above):
- **No legoklods → en badeand.** ABS is ~1.05: a brick floats only while air is trapped under it and
  sinks when it tips and fills — it does both (§4.1). Every flyder object now carries `material`,
  `reason` (the why line's cause) and `evidence` (density or the classic demo) + `kitchen` (owner can
  check it at the sink).
- **Let eller tung weights are RANGES** (`min`–`max`), not one number: a pair/trio neighbour is dealt
  only when `heavy.min > light.max` (`robustlyHeavier`), so a real teddy vs a real book can never
  disagree with the screen. The PRD's ratios (≥3 pairs, ≥2 Svær neighbours, bigger-is-heavier at
  Let/Normal) sit on top. Pude 300 → 400 g (a bed pillow). Result: 49 pairs, 92 trios, 39 trick trios;
  græskar/vandmelon/bamse never meet a close neighbour.
- **Dealing rules added beyond §3.2:** flyder never deals 3 same results in a row (a run is a pattern
  to guess) and at Svær a trick at least every 3rd object; vægt Svær forces a trick trio when the last
  two had none (so "≥ 1 in 3" holds per window, not just on average).
- **Five intros, not two**: the task differs by level, so does what the intro says
  (`NATUR03_WELCOMES`: naturflyder / naturflydergaet / naturvaegt / naturvaegtgaet / naturvaegtorden).
  The game picks the key by level.
- **"…, selvom den er mindre." is one sentence** with the pair line, not the PRD's separate fragment.
  Svær lines: hit = "Fjeren er lettest." / "Bogen er i midten." / "… er tungest."; 2nd miss on the
  middle = "Bogen er tungere end fjeren, men lettere end murstenen."
- **Questions offer both answers** ("Flyder korken, eller synker den?"), so a tap never gives one away.
  Bare name lines ("En kork") are enumerated too; W2/W3 choose.
- **Enumeration is a superset**: every robust pair (61) and robust chain (92), so a level-table change
  can't outrun the baked set; the test builds its list independently from the level tables + dealers.
- **Seesaw**: `seesawTilt(left, right)` > 0 = clockwise = RIGHT side down; |angle| = 7° + 4.5·|ln r|,
  clamped 18° (even a 2× pair visibly tips); pinned sign(angle) = sign(ln r) for every pair in play.
- **Sounds** (`--set prd03`, CC0, picked by title — the owner delegated last time): plop (Freesound
  #404829), bubbles (#539819), single wood creak (#506665), wooden thud (#449955), boing (#277290).
  The first "surprise" searches returned English voices ("oh!"); the queries now ask for a boing.
- **games-natur.md** grew an experiments section; its glob passed the 40-file ceiling → a reasoned
  `GLOB_CEILING_OVERRIDES` entry (80).

Done in W1: `experimentModel.ts` (+ order board), `flyder.ts`, `vaegt.ts`, `NATUR_FLYDER/VAEGT` + `TUNING`
+ `TILE_AXIS_EXEMPT`, `FLYDER_TASKS = VAEGT_TASKS = 5` (starting values; W4 measures), 296 lines
prebaked + `audit:approve-all` (**approved-but-unheard**), welcome keys in both hand-copied lists,
usage routes + `TASK_EVENTS`, 5 cues in `ALL_NATUR_SOUND_CUES`. **21 re-breaks, all red** (two guards
were vacuous at first — the size-trick and the et-word "stort" — and were tightened).

**Waiting on the owner (W0 brief `natur-03-art-prompts.md`):**
- part 1 strikes — ⚠ en lille sten (flyder; same picture as en sten), et æg (a weeks-old egg floats).
  A strike is a deletion in `flyder.ts`/`vaegt.ts` + a re-prebake (orphan clips prune themselves).
- part 2 — cards on the skin's world + a drawn tub (default) vs painted scenes.
- part 4 — 8 art batches → `Downloads\natur\05`.

**Next (W2)**, per the red line: extend `useSortGame`/`NaturSortScreen` (shell, wash, Hør igen,
zoneFeedback/ZoneHint, welcome/late-welcome skip, selection, miss, hint, seam) to an experiment loop
rather than a copy; key art with `optimize-theme-art.mjs` into `assets/games/natur/flyder|vaegt/` + an
art test (no hole, no orphan); add `HINT_LINES` + the per-component source-read guard (tap and drag
reach the one resolve); route + tile only when playable end to end. `sweep --phase round/ceremony`
can't drive these boards → custom probes (UNKNOWN, not FAIL).
