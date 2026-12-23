---
paths:
  - "src/components/natur/**"
  - "src/config/natur/**"
---

# Natur og videnskab — dyr · livet · aarstid · flyder · vaegt · affald

Shown everywhere, no gate (owner, 2026-12-20). PRDs + hand-off logs:
`plans/natur/tmp-prd-natur-0{1,2,3}-*.md` §10 — their §10 decisions override their earlier sections.

## One engine, one loop, one screen — four games (owner, 2026-12-20: "a red line in all of them")
- Engine: `sort/SortBoard.tsx` + pure `sort/sortModel.ts` (ONE `resolve(`, tap + drag, `kidCollision`,
  a release in the tray is never a drop). LOOP: `sort/useSortGame.ts` — welcome, selection, miss, hint,
  hit, seam, tray swap. SCREEN: `sort/NaturSortScreen.tsx` — shell, wash, tray, Hør igen, item frame,
  `PlacedItem`. FEEDBACK: `sort/zoneFeedback.ts` + `ZoneHint.tsx` (one gold hint, one over-ring, one
  shake, one picked halo). A game passes only a `SortGameSpec` (board, lines, cues, art) + its zones.
  **Never copy loop logic back into a game** — the copies drifted (the bins' hint was invisible).
  `natur02Game.test.ts` pins the rules once and that no game keeps its own loop.
- Every tray item is draggable; a tap SELECTS it and asks the question ("Hvor skal … hen?"); a tap
  on a placed item names it and is consumed (`stopPropagation`) so it never also places.
- One correct decision = one task through `run.thenContinue` (the seam); each game's `*_TASKS`
  constant is identical at every level (XP never depends on difficulty).
- **Skip the late welcome once the child has acted.** Audio unlocks on the first gesture, so the intro
  started AFTER a correct first drop and the advance held for it, swallowing the next drops.

## The traps each game owns
- **Affald — real-world correctness is the whole point.** Every item is on its fraction's TILLADT list
  in VEJ 9793/2022 (`listed`); colours are the official pictogram CMYK/hex, pinned by a test. No pant
  item, no battery (its own national fraction). The bin art has an EMPTY plate; our vector pictogram
  is PRINTED on it in perspective (`BIN_PLATES` + `plateTransform`, a measured quad per bin, re-derived
  by `binLayout.test.ts`; `BinPlate` measures its own box). A motif may never be an item. Every bin is NAMED
  under it (parents read along); `binRows` reserves the caption height. "Restaffald"
  is said "rast-" via the lexicon (v4 alias); spoken intro says "Sortér" (unaccented reads "sorder").
- **Årstidstræet** — an item belongs to every true season (`homes`); the owner strikes ambiguous items
  from the data, never hides them. Trees are portrait-capped cards (`cappedCardGrid`); the seasonal
  puff is one-shot, never a loop.
- **Fra æg til frø** — one sort run per cycle (slot counts differ). Line = `lineAccepts`; ring =
  `ringAccepts` (any rotation, CLOCKWISE only; the hint lights the COMPUTED slot). A line folds into
  a snake when that grows the slots ×1.25 (phone portrait: ~60px → ~140px; `lifeLayout.ts`). Slots show a number,
  never a stage picture. Let's pre-placed stage is NOT a zone. Absolutely-positioned slots measure from
  the container's PADDING edge. The seam runs after the life animation. "Frø" is frog AND seed: the
  sunflower always says "solsikkefrø".
- **Hvor bor dyret?** — habitat cards, not a panorama; animals carry a compressed `WORLD_SCALE`.

## The experiments (PRD-03) — the SAME loop, extended, never copied
- **Both are ONE tap** (owner 2026-12-20: fewer clicks, fewer phases): the tap is the GUESS, the
  experiment runs on ANY answer (it is the lesson), then the GAME places the true answer through the one
  resolve (`moveTo`, guarded by `intercept`); a wrong guess = `markMiss` first + the "Hov!" cue under
  the same result line + one glow on the truth. Nothing draggable (`trayItems={false}`), no StepCue,
  nothing spoken ON the tap: first the experiment's sounds, THEN the voice (guards measure the SFX files).
  Levels differ only by content (pool / pair ratio band / tricks). Both stand in `experiment/GardenBackdrop`
  (static lawn + hills, research: richness in the background only); zones drawn after it need `zIndex`.
- **Synker eller flyder?**: the object hangs
  from a peg, a tap on flyder/synker drops it on ANY answer (the water is the lesson), the game places
  the TRUE answer via `moveTo`; nothing draggable (`trayItems={false}`). Calm: no StepCue, ≤ 4 resting
  objects, one glow (the true answer after a miss). Floaters ride as deep as their density (`sunk`).
  The peg clips each picture at its measured GRIP (`inkBox.ts` gripX/gripY), never its square's top.
  First the plop, THEN the voice: nothing is spoken on the tap (an echo sat on top of the splash).
  Why lines = material or air in ONE short sentence — never let/tung, "for sin størrelse", "selvom",
  "hul" (guarded); both games speak at `NATUR_EXPERIMENT_RATE` 0.95 (SortGameSpec `rate`, baked at that rate too).
- **Let eller tung**: one pair = ONE task (`done`, `firstTry` across both, `dealAll`). A tap on either
  HALF of the stage guesses; the plank + objects turn as one group to the CONTACT angle (the end meets the
  ground, ~15–20°). Nothing holds it level visibly — blocks, posts and a pivot pin were each tried and
  read as clutter or a third object. Let ≥ 30×, Normal 3–30×, Svær ≥ 2× incl. "big ≠ heavy" tricks.
- **Physical truth is data with evidence**: `flyder.ts` material + density; `vaegt.ts` weight RANGES,
  a deal must be `robustlyHeavier`. Owner strikes → deletion + re-prebake, never hidden.
- The water is STILL at rest (a looping shimmer cost 25–72 ms/s recalc). XP pace measured: flyder 4, vaegt 5.
- WebKit probe limit: a SYNTHETIC drag starting at x≈77 lost its pointerup; trusted Playwright input
  lands it — check with `page.mouse` before calling it an app bug.
- UI/UX research (PRD-03 §10): a hit says the CAUSE; a wrong guess is a curious "Hov!", never an error.

## Motion — film it (WebKit screenshots every ~80 ms) before calling it natural
- Things REST by their measured ink (`experiment/inkBox.ts`, `scripts/measure-natur-ink.mjs`), never
  their square — a flat object hovers otherwise. Land first, then react (seat → tip).
- A placed item FLIES from where it was (`sort/flight.ts` + `PlacedItem`), never pops into its zone.
- A delayed one-shot starts at opacity 0 (fill `both` shows the 0% frame during the delay).

## Art, sound, lines
- Art keyed by `scripts/optimize-theme-art.mjs natur` / `natur02` / `natur03` into `assets/games/natur/`
  (later PRDs in per-game SUBDIRECTORIES so PRD-01's flat glob never sees them); green subjects need
  overrides; a reused render with a baked green shadow takes `degreen`. `natur*Art.test.ts`: no hole, no orphan.
- Sounds: `scripts/fetch-natur-sfx.mjs [--set prd02|prd03]` (Freesound CC0 + title check), one list
  `ALL_NATUR_SOUND_CUES`. **Every press is SAID** (owner 2026-12-20): a hit or a first miss names the
  place (bin/season/habitat; Livet: the stage on a hit, the slot number on a miss), the 2nd miss its why.
- Every spoken line is built in `naturPhrases.ts` and enumerated by `allNaturLines()`; the
  prebake check builds its list independently from the level tables.
