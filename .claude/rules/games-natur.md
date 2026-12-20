---
paths:
  - "src/components/natur/**"
  - "src/config/natur/**"
---

# Natur og videnskab — `natur.dyr` · `natur.livet` · `natur.aarstid` · `natur.affald` (+ PRD-03)

Shown everywhere, no gate (owner, 2026-12-20). PRDs + hand-off logs:
`plans/natur/tmp-prd-natur-01-door-and-habitats.md` §10 and `tmp-prd-natur-02-sort-games.md` §10 —
their §10 decisions override their earlier sections.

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

## The experiments (PRD-03, `natur.flyder` · `natur.vaegt`) — W1 done, no component yet
- One pure model, `experiment/experimentModel.ts`: guess → test → place; a wrong GUESS is attempt 1
  (surprise SFX, no line), the next wrong place attempt 2 (why + glow); Svær order: compare is free.
  Extend the sort loop/screen for the components; never copy it.
- **Physical truth is data with evidence**: `flyder.ts` items carry material + density/kitchen test;
  `vaegt.ts` weights are RANGES and a deal must be `robustlyHeavier` (min > other's max). The
  owner strikes from `natur-03-art-prompts.md` part 1 → a deletion + re-prebake, never hidden.
- Seesaw: `seesawTilt` > 0 = RIGHT side down (pinned to sign of ln ratio). Objects drawn by `sizeRank`.

## Art, sound, lines
- Art keyed by `scripts/optimize-theme-art.mjs natur` / `natur02` into `assets/games/natur/` (PRD-02's
  in per-game SUBDIRECTORIES so PRD-01's flat glob never sees them); green subjects need overrides.
  `naturArt.test.ts` / `natur02Art.test.ts`: no hole, no orphan.
- Sounds: `scripts/fetch-natur-sfx.mjs [--set prd02|prd03]` (Freesound CC0 + title check), one list
  `ALL_NATUR_SOUND_CUES`. **Every press is SAID** (owner 2026-12-20): a hit or a first miss names the
  place (bin/season/habitat; Livet: the stage on a hit, the slot number on a miss), the 2nd miss its why.
- Every spoken line is built in `naturPhrases.ts` and enumerated by `allNaturLines()`; the
  prebake check builds its list independently from the level tables.
