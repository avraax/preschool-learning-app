# PRD — Natur 04: Plant en have, and the release of the Natur og videnskab door

Status: authored 2026-12-19. **NOT implemented.** Owner decision session (the same one as PRD-01).

**PRD 4 of 4** in `plans/natur/`.
- **Requires PRD-01 implemented**: the `natur` section, the gated door, and the shared conventions.
- **PRDs 02 and 03 must be implemented and owner-signed before this file's release stage (R)**, but not
  before W0–W5.

Read PRD-01 §2 (shared decisions D4–D8 and the XP-pace rule §2.5) and §4 first; this PRD doesn't repeat
them. Read every earlier Natur PRD's §10 progress log for what was actually built.

Plant en have is **not a sort game**. It is a small state machine: a plant shows a need, the child gives
the right thing, and the plant grows a stage. That is why it got its own PRD.

---

## 1. Why

- **What plants need is in every comparable curriculum:** the daycare læreplan's "dyr, mikroorganismer og
  planter" and the 2026 draft fagplan's "planter og dyr". "Plant growth and what plants need" is the
  **second most common nature topic** in the market (Tinybop Plants, Toca Lab: Plants, Montessori
  Nature, Sago Mini Farm, Fiete Farm, Lingokids).
- **Reading the plant is the learning act.** A drooping plant on cracked soil needs water. A pale plant
  under a cloud needs light. At Svær, a plant scorched by a hot sun needs shade, not water. Nobody
  *tells* the child the need. They see it and act, which is exactly the observe → cause → act loop the
  læreplan names (BEK 968/2018 Bilag 5).
- **"Too much is also wrong" at Svær** carries the real lesson. Toca Lab: Plants and Montessori Nature
  both show that over-care harms a plant. Montessori Nature ages 6–8 reviewed well for exactly this.
- **The free-garden version was rejected** (D-P1): Toca Lab: Plants is noted for weak staying power, and a
  goal per need keeps it a task game with live XP.

## 2. Decisions — owner, 2026-12-19. Do not re-litigate.

Shared rules are PRD-01 D4–D8:
- gated until all seven are flawless
- wrong move = spring back, with a why line plus a glow on the 2nd miss
- an own painted scene per game
- XP pace equal to the rest of the app (PRD-01 §2.5)

- **D-P1 Help the plant grow.** The plant shows a need:
  - droops = water
  - pale = sun
  - an empty pot or bed = seed

  The child gives the right thing and the plant grows a stage. When it is fully grown (a flower, a
  tomato, an apple), it is done and the next plant comes. It earns XP per need met (§2.1).
- **D-P2 Levels:**

  | Level | Needs |
  |---|---|
  | **Let** | seed → water → sun, one need at a time and clearly shown |
  | **Normal** | needs in any order (two shown at once), plus a weed to pull |
  | **Svær** | **too much is also wrong**: overwatering makes a puddle, and too much sun makes it wilt, so "just enough" is the lesson |

  Plants: **solsikke, tomat, gulerod, æbletræ**.
- **D-P3 The door is released all at once, only when every one of the seven games is production-ready and
  flawless** (PRD-01 D4, owner's words). This PRD's stage R is that release, and it is **owner-triggered
  only**.

### 2.1 Decided by the author (the owner would not care; change freely)
- **Tools are things on a garden shelf**, dragged onto the plant (or tap a tool to use it on the plant;
  one resolve):

  | Tool | Need it meets |
  |---|---|
  | **frøposen** (seed packet) | an empty bed |
  | **vandkanden** (watering can) | dry soil |
  | **solen** (drag the cloud away, or tap the cloud) | pale under a cloud |
  | **parasollen** (Svær only, shade) | a hot sun |
  | **ukrudt** (Normal and Svær) | the weed itself is the draggable: drag it to the compost bin or tap it to pull it |

  Let shows only frø, vand and sol on the shelf. Normal adds the weed. Svær adds the parasol.
- **Needs are shown, never spoken.** The narrator never says "Planten er tørstig" before the child acts:
  that would restate the answer (§5). The plant's look is the prompt.

  | Need | What the child sees |
  |---|---|
  | Water | drooping leaves, cracked pale soil |
  | Sun | a grey cloud over the sun, pale leaves |
  | Shade (Svær) | a blazing sun, curled leaves, and the soil looks moist |
  | Weed | a clearly different plant sprouting beside it |
  | Seed | an empty planted hole |

- **"Too much" at Svær** = giving a remedy the plant doesn't need:
  - watering moist soil → a puddle forms
  - removing the cloud when the plant needs shade → it scorches more

  That's a miss. The consequence shows for ~1.2 s and then reverts by itself, so the child is never stuck
  repairing it. It counts toward the 2nd-miss why line. At Let and Normal, a tool with no matching need
  simply springs back to the shelf (the house miss).
- **Stages per plant** (each stage is earned by meeting one need):

  | Level | Stages | Needs per plant |
  |---|---|---|
  | Let | 3 | 3 |
  | Normal | 4 | 4–5, counting a weed |
  | Svær | 5 | 5 |

  **One need met = one task**, so a longer plant earns proportionally more and XP per minute stays level
  across levels (PRD-01 §2.5). The starting `tasksInRound` is **6**; W4 measures it and sets it.
- **The plant's name is spoken when a new plant starts** ("En solsikke", "Et æbletræ"). It is vocabulary,
  and it doesn't give away a need. Tap the plant or Hør igen to repeat it.
- **The full-grown moment:**
  - the sunflower turns its face to the sun
  - the tomato and apple ripen and drop into a basket
  - the carrot is pulled up by its top

  A one-shot animation plays with a garden sound, then the bed resets to empty soil and the next plant
  (a different one) begins. Nothing accumulates (PRD-01 §2.4).
- **Why lines (2nd miss on the current stage), one per need:**

  | Need | Why line |
  |---|---|
  | Seed | "Der er ingen frø i jorden endnu. Plant et frø." |
  | Water | "Jorden er tør. Planten skal have vand." |
  | Sun | "Solen er gemt bag skyen. Planten skal have lys." |
  | Weed | "Ukrudtet tager vandet fra planten. Træk det op." |
  | Shade (Svær) | "Solen er for stærk. Planten skal have skygge." |
  | Overwatering (Svær) | "Jorden er våd nok. Planten har vand nok." |

  When two needs are shown at Normal or Svær, the line is about **the need the child just failed** (the
  remedy they tried). If that remedy had no need, the line names one of the needs still open.

## 3. What changes in code

| Game | gameId | Route | Tile id | Usage event |
|---|---|---|---|---|
| Plant en have | `natur.have` | `/natur/have` | `have` | `route:natur_have` |

Menu order (PRD-01 D1): Hvor bor dyret? · Fra æg til frø · Årstidstræet · **Plant en have** · Synker eller flyder? · …

| Path | Change | |
|---|---|---|
| `src/components/natur/have/gardenModel.ts` (+test) | **Pure** state machine (§3.1): `newPlant(kind, level, rnd)`, `apply(state, tool)` → `{ verdict, state, hintNow, consequence? }`, stage advance, need generation per level, per-stage miss count | new |
| `src/config/natur/plants.ts` (+test) | plants: id, names, gender, stages per level, stage art ids, full-grown moment; need-sequence rules per level | new |
| `src/config/natur/naturPhrases.ts` (+test) | plant name lines, the six why lines, tool words (spoken on tool tap when no plant is active, e.g. during the reset) | edit |
| `src/components/natur/have/PlantEnHaveGame.tsx` + `GardenScene.tsx` + `ToolShelf.tsx` | game, painted garden (a raised bed by a shed, sky with a sun and a movable cloud), tool shelf | new |
| `src/config/difficulty.ts` (+test) | `NATUR_HAVE { stages, concurrentNeeds, weeds: boolean, tooMuch: boolean, tools }` (Let 3/1/false/false/[frø,vand,sol]; Normal 4/2/true/false/+ukrudt; Svær 5/2/true/true/+parasol); `TUNING`; `TILE_AXIS_EXEMPT` reason | edit |
| `src/config/doors.ts`, `categoryThemes.ts`, `doors.test.ts` | the tile, at position 4 | edit |
| `src/App.tsx` | lazy route, **gated** | edit |
| icons, `src/assets/games/natur/`, `optimize-theme-art.mjs` | game icon, 4 plants × up to 5 stage renders + need variants (§4.2), tools, scene | edit/new |
| `usageEvents.ts`, `hintLines.ts`, `shared-narration-clips.js`, `GAME_WELCOME_MESSAGES` | registration (PRD-01 §3) | edit |
| `sfxClient.ts` + `public/sounds/ui/natur/`, `art-src/sfx/SOURCES.md` | pour, seed shake, cloud whoosh, parasol pop, weed pull, grow chime, harvest thunk, puddle squelch | edit/new |
| `rewardSurfaces.test.ts`, `sweep.mjs` (+ `ADVANCE_IS_NOT_A_TASK` if a step isn't a task), `music-fade.mjs`, `games-natur.md`, `docs/ui-reference/` | as PRD-01 | edit |

### 3.1 The garden model
- State: `{ plant, stage, needs: Need[], misses, consequence? }`. `Need` is one of `seed | water | sun |
  weed | shade`.
- **Need generation:**

  | Level | Rule |
  |---|---|
  | Let | the fixed sequence seed → water → sun, then repeating water/sun as stages require; one need at a time |
  | Normal | stage 1 is always seed; after that 2 needs at once from {water, sun, weed}, weed at most once per plant |
  | Svær | as Normal plus `shade`, and never `sun` and `shade` at the same time |

  The test pins all of these.
- **`apply(tool)`:**
  - If the tool meets an open need → correct: the need is removed.
  - When no needs are left → the stage advances and the next stage's needs are generated, or the plant
    is complete.
  - Otherwise → wrong, and at Svær with `tooMuch` it returns a `consequence` (`puddle` | `scorch`).
  - `hintNow` is true at the 2nd miss within the current stage.
- **Tap and drag call `apply` only.**

## 4. The traps — read this before you write any of it

All of PRD-01 §4 still applies. Specific to this game:

### 4.1 The need must be readable without words, and never spoken first
- A pre-reader must tell **dry** from **too much sun** by looking. Dry means pale cracked soil and
  drooping leaves. Too much sun means a blazing sun, curled crispy leaf edges, and **dark moist soil**.
  The soil is the discriminator, so it must be large and unmistakable in both art states.
- **The welcome and the plant-name lines must not describe a need.** The hint line is the *only* line that
  names a need, and only after the 2nd miss.
- Narration-unhealthy degraded mode is unchanged: the game is visual, so nothing needs to be added.

### 4.2 Art combinatorics: don't render every combination
- Four plants × up to five stages × several need looks would explode. **Split the look into layers:**
  - **Plant stage** renders (per plant per stage), with a healthy pose and a droop/curl variant made by
    transform plus a CSS filter (desaturate for pale, a slight warm tint for scorched). Test the filter on
    Safari 17.
  - **Shared overlays:** dry-soil cap, moist-soil cap, puddle, weed sprout, cloud, blazing sun, parasol.
  - Only the plant stages are per-plant art.
- **Green subjects** (every plant) need per-file keying overrides with `darkScreenMax`. Say "DEEP green,
  not yellow-green" in each prompt line. Sunflower yellow and tomato red are safe.
- **The full-grown carrot's orange root is underground until harvest.** Render the root separately so it
  can rise out of the soil layer.

### 4.3 Motion, sound and locks
- Pouring, the cloud slide, and growing a stage are one-shots under the advance lock (~1.2 s). The
  ceremony comes at the seam after the stage-grow or harvest animation, via `run.thenContinue`.
- **The Svær consequence (puddle/scorch) reverts on a tracked timer**, cleared on unmount, and must never
  overlap a stage advance.
- **The cloud is both a draggable (slide it off the sun) and a tap target.** One resolve: `apply('sun')`.
  At Svær the parasol is a separate tool, and dragging the cloud *onto* the sun is never a mechanic, to
  keep one gesture per tool.
- Continuous idle motion (a breeze sway on leaves, the sun's glow) is CSS keyframes only. Measure the idle
  cost with `perf.mjs`.

## 5. What must NOT change
- Everything in PRD-01 §5.
- **No line or label states a need before the child acts** (the no-restating rule applied to a state
  machine). Tools carry no hints: no glowing watering can before the 2nd miss.
- A Svær consequence is always reversible by itself. The child is never trapped repairing a puddle.

## 6. Work stages (one commit each, each green on its own)

- **W0: Art and sound brief.**
  - `plans/natur/natur-04-art-prompts.md`: plant stages per §4.2, shared overlays, tools, garden scene
    (scene convention), game icon.
  - The CC0 sound list.
  - *The owner generates the art.*
- **W1: Model and data.**
  - `gardenModel.ts` and `plants.ts` with their tests.
  - Phrases through the 8-step prebake.
  - `NATUR_HAVE` with sampling tests, registration (gated) and SFX.
- **W2: Art in.** A contact sheet, including every need state on every stage of one plant →
  **owner sign-off (a)**.
- **W3: Vertical slice.**
  - Solsikke at Normal on iPad landscape: all tools, weed, stage growth, full-grown moment, ceremony at the
    seam.
  - Staging → **owner sign-off (b)**.
- **W4: Complete.**
  - All plants and levels, including Svær's too-much and its consequences.
  - Sizes, reduced motion, dark skins.
  - XP-pace measurement per PRD-01 §7.
- **W5: Verify.** Sweep, shots, `games-natur.md`, and a §10 progress log here.
- **R: Release the door (owner-triggered only; never start it unasked).** Preconditions:
  1. Natur PRDs 01–04 are all implemented and every game is **owner-signed on the iPad** (rung 3).
  2. Every game's XP pace is measured and recorded.
  3. Every Natur guard is green and re-broken.
  4. A full-app sweep with Natur ungated is clean on the whole device matrix.

  Then, in one commit (plus the release build):
  - **Delete the gate:**
    - `naturGate.ts` and its test, and `naturShown()`.
    - `doorsFor`'s false branch, and every call site back to plain `DOORS`.
    - The routes' production redirect.
    - `homeAnchorsDoors5` becomes `homeAnchorsDoors` in each skin (the 4-door arc is retired).
    - The 4-door assertions in `homeArc.test.ts` become 5-door ones.
  - **New-glow:**
    - `newThisRelease.ts` `NEW_RELEASE` → the release version.
    - `NEW_GAME_IDS` → the seven Natur gameIds.
    - The natur door glows, plus whatever else that version adds.
    - Update `newThisRelease.test.ts`'s literal lists.
  - **Docs and guardrails:**
    - `CLAUDE.md` "6 sections behind 4 doors" → "7 sections behind 5 doors". The always-loaded budget is
      at 16,329 / 17,000, so keep it **net zero** bytes.
    - Count words in `.claude/rules/theming.md`, `scene-and-world.md` and `scene-assets.md`.
    - `docs/ui-reference/` re-shot (home with 5 doors, the Natur menu, all seven games).
  - **App Store:** `docs/app-store/listing.md` game count, plus the What's New text in **da and en-GB**.
    The keywords are at 92/100 in da, so "natur" may need space.
  - **iOS:** the app bundles its web client inside the binary (`docs/releasing.md`: there is no
    `server.url`), so **the iOS app only gets Natur with a new app version**. The owner runs Codemagic
    `ios-release` by hand on master. Never create git tags.
  - **Production web** shows Natur on the deploy that removes the gate. So the release commit and the iOS
    release build go together, at the owner's word.
  - **Verify the deployed artifact, not the tree:**
    - `curl` the production bundle for the natur routes, and drive production at rung 1–2: 5 doors,
      `/natur` and all seven games, plus Indstillinger's 5th row.
    - Confirm the usage endpoint accepts `route:natur_*` and the seven task events from production.
    - After a week, read `stay/route` for the seven games against the house numbers (PRD-01 §1).

## 7. Verification

**Rung 1–2:**
- `/natur/have` at every level, size, skin, dark mode and reduced motion: no scroll, 44 px targets, the
  shelf never overlaps the bed, ring legible.
- Drag/tap probes for every tool, the cloud and the weed: abort, positive control, a tool with no need
  springs back at Let and Normal, a Svær consequence shows and reverts, and there's no double gesture.
- `--audio-report`: the name line, why lines and tool sounds. **No need is spoken before the 2nd miss**
  (record and inspect the narration log).
- `perf.mjs` idle cost.
- `sweep.mjs` XP probe.

**New guards, each re-broken with `/re-break`:**
1. `gardenModel.test.ts`:
   - Let's fixed sequence
   - Normal's two concurrent needs, with stage 1 = seed and weed ≤ 1 per plant
   - Svær never pairs sun and shade
   - correct removes a need, and an empty need set advances the stage
   - a wrong tool at Svær returns the right consequence
   - `hintNow` at exactly the 2nd miss of a stage
   - tap and drag reach only `apply` (a source-read guard, comments stripped)
2. `plants.test.ts`:
   - stage counts 3/4/5 per level for every plant
   - every stage has art
   - one need per stage (tasks ∝ stages, the XP-pace rule)
3. `naturPhrases.test.ts`:
   - exact strings for the six why lines
   - **no welcome or plant-name line contains a need word** ("vand", "sol", "skygge", "ukrudt",
     "tør", "frø i jorden"), matched on word boundaries so "solsikke" doesn't trip it
   - everything enumerated
4. `difficulty.test.ts`: `NATUR_HAVE` literal pin, distinct levels. Art coverage. `gameIcons`.
5. Existing guards green (PRD-01 §7 #11).
6. **At release (R):** `doors.test.ts` and `homeArc.test.ts` are rewritten to five doors with no gate,
   and `newThisRelease.test.ts` has the new literal lists. Re-break those too.

**Rung 3 (owner's iPad):**
- whether a child reads dry against too much sun from the art alone
- the tool feel
- the Danish
- the pace against a quiz
- whether it's fun
- **at R:** the whole door, all seven games, on the release build

## 8. Out of scope
- A persistent garden, a collection of grown plants, harvest counts, seasons in the garden.
- Pollination, soil nutrients, pests (the "more needs" option the owner didn't pick).
- Any Natur game beyond the seven (D2: no Klæd på til vejret). Magnets, light and air are a possible
  later program.

## 9. Kickoff prompt for a fresh session

> Implement `plans/natur/tmp-prd-natur-04-plant-en-have.md` W0–W5 (PRD-01 must already be implemented; read its §2, §4 and §10
> first, and the §10 logs of PRDs 02–03 if they exist). Also read `CLAUDE.md`, `.claude/rules/working-in-this-tree.md`,
> `drag-and-drop.md`, `game-development.md`, `audio-system.md` (8-step protocol), `scene-assets.md` and `games-natur.md`.
> Start with W0, because the owner generates art first, then W1's pure garden model. The need must be readable and never
> spoken first (§4.1, §5), so test that first. Re-break every guard in §7 and name the rung behind every claim.
> **Stage R (the door's release) only on the owner's explicit word**, after its preconditions hold.
