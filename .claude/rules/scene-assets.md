---
paths:
  - "src/assets/themes/**"
  - "src/assets/avatars/**"
  - "src/assets/rewards/**"
  - "src/assets/ui/**"
  - "src/assets/symbols/**"
  - "src/components/common/scene/*.tsx"
  - "src/components/common/scene/*.ts"
  - "src/theme/sceneAssets.ts"
  - "src/theme/tokens/*.tokens.ts"
  - "art-src/**"
  - "scripts/optimize-theme-art.mjs"
---

# Theme-World Art & the Green-Screen Keying Pipeline

How the per-skin immersive worlds are built from baked art, and the non-obvious rules for turning
Gemini renders into clean, correctly-composited layers. Runtime scene behavior (parallax,
freeze, mascot bus, flicker discipline) is in CLAUDE.md's "Scene & mascot" bullet — this is about the
**art assets** and the **keying/compositing** loop.

## Where the art lives

- Per-world dir `src/assets/themes/<id>/` → `index.ts` exports a `SceneAssets`: `layers[]` (back→front,
  **far → mid → near**), `mascotPoses`, `companionStages`, `ambientSprites`. Each array is
  **index-aligned** to its config in the theme token file (`scene.layers` / `scene.ambient.sprites`) —
  add/remove/re-order in BOTH or they desync.
  (`bloomScenery` — three stage-gated sprites per skin — was deleted 2026-08-03; see CLAUDE.md's Scene
  bullet. Don't commission art for world-seated decor again without a layout that derives its position.)
- Theme-CONSTANT icons live in `src/assets/themes/icons/` (the 6 section objects) and `icons/games/`
  (per-game, keyed collision-free `<section>.<id>`).
- All world art is baked **soft-3D WebP**. Until 2026-12-28 it was rendered on a flat **`#00FF00`** green
  screen; new art comes transparent from the API (far/sky layers are opaque, full-bleed, either way). Processing is done with
  one-off `sharp` scripts (see below), never committed.
- **Per-layer green-screen sources are NOT archived.** `art-src/<id>/` holds only a single combined
  `scene.png` (+ `mascot.png`/`thumb.png`) — its README's `far/mid/near.png` table is aspirational and
  was never populated. The shipped `scene-{far,mid,near}.webp` are the only per-layer artifacts, so
  fixing/re-keying a layer works **in place on the WebP** (there's no clean source to re-key from). To
  excise a stray object a prior key left baked in, a feathered elliptical **`dest-in` region mask** over
  the shipped layer works well (proven excising the space mid-layer's erroneous second planet).

## The generation loop — the session generates, through the Gemini API

**Since 2026-12-28 the session makes the art itself: use the `new-art` skill** (`scripts/gemini-art.mjs`).
Agree the subject list with the owner first, write one spec (`plans/<area>/<area>.art.mjs`), generate, look
at every picture, redo the bad ones, optimize, wire in. Pasting prompts into gemini.google.com is only the
**fallback when the credits are gone** (exit 3); the script prints the paste-ready prompts from the same spec.
The older `plans/**/*-art-prompts.md` docs are history, not the format to copy.

- **API sources are already transparent**, so `optimize-theme-art.mjs` trims them and keys nothing. Everything
  below about the green screen applies to the sources from before that date and to fallback pictures.
- **Style** (the script adds it): *soft-3D claymation / Pixar-lite, rounded matte clay, soft top-left key +
  rim light, warm & child-safe (nothing scary/sharp), slight 3/4 top-down, single centered subject, no
  text/letters*. Put child-safety notes in the subject's own line (friendly, no sharp teeth, blunt horns,
  gentle volcano…).
- **References:** 2–3 shipped pictures, ideally from the set the new art joins, so the batch matches the app.
  A CONTENT reference photo is rarely needed; common nouns render fine from text.
- **Check what already exists before generating anything** — for TWO different reasons.
  - *Reuse:* 29 of the Reward Book's 45 subjects were already baked in `src/assets/games/` (a dog is a
    dog) — the reuse map lives in `scripts/optimize-theme-art.mjs` and the copies are re-trimmed, never
    re-keyed.
  - *Collision:* diff the proposed subjects against the shipped LABEL set of whatever manifest they join.
    A reward PRD once assigned four subjects that another chapter already owned; under new ids nothing
    type-checks it, and only `stickers.test.ts`'s label-uniqueness assertion catches it — after the
    renders are paid for. Grep the labels, then write the prompts.
- **File names are content ids in ASCII** (`AE`/`OE`/`AA` for Æ/Ø/Å).

**Fallback pictures only:**

- Four subjects per message in one chat, in the exact long form the script prints. The shorter "4 SEPARATE
  images — not a collage" returned ONE picture holding every variation. If a collage still comes back, ask
  for one 2×2 grid on a single green background and split it into quadrants before keying; never 3×3.
- **A subject that lives in the sky makes the model paint a sky**, which is unkeyable: the border fill has no
  screen to seed from. A hot-air balloon and a kite both did it. Detector: the share of the frame that is
  screen green (good is ~75–95%, those two were 15% and 30%). Fix: repeat inside that subject's own line
  "flat solid #00FF00 behind it, NOT a sky". The same goes for anything airborne or underwater.
- Save with **right-click → "Save image as…"**, not the download button: that one exports a branded copy with
  the ✦ sparkle and sometimes stray elements. The chat preview crops, so judge the full-size file.

## Art replaces a glyph? Delete the fallback and add a COVERAGE GUARD

The app ships **no emoji** (CLAUDE.md Conventions). So when baked art takes over a surface, the rule is
*not* "render art, else the glyph" — a fallback that can silently reappear is the thing we removed. Delete
the fallback branch entirely, render the art unconditionally, and add a test that **fails the build** when
a render goes missing. A hole is visible in review; a glyph ships.

Live examples to copy, one per manifest: `src/config/gameIcons.test.ts` · `src/theme/themes.test.ts` ·
`src/config/avatars.test.ts` · `src/config/rewardArtCoverage.test.ts`. Each also asserts the reverse —
no ORPHAN art for a subject that left the set.

They share one technique worth knowing: **the asset manifests are Vite-only** (`import.meta.glob`, or
`.webp` imports Node can't evaluate), so a `node --test` guard cannot import them. Check the DIRECTORY
instead, or read the manifest `index.ts` as TEXT and parse its keys. For the same reason the id list must
live in a PURE module (`src/config/avatars.ts`, `stickers.ts`) separate from the art manifest — that
separation is what lets the server and the tests share it.

## Accepting a render: the SILHOUETTE is the test, not the thumbnail

A reward render's hardest job is not the book — it is the **~24px pure silhouette** the `RewardRing`
draws in its centre while that reward is the next prize (`brightness(0)`, ~30% opacity). That is the
"see the prize before you earn it" beat the whole reward model rests on, and it is invisible from the
source image, from a contact sheet, and from the full-colour render.

**So judge a new subject by rendering its silhouette at true size and zooming it** (nearest-neighbour,
~6×). Ink coverage is NOT the criterion and will mislead you: a spoon at 14% coverage passes because
bowl-plus-handle is unmistakable, while a recorder at 8% is an anonymous bar. Ask "would a 5-year-old
know what this is from the shape alone?"

**Judge a key SIDE BY SIDE WITH ITS SOURCE, never alone.** Eight rewards shipped with parts missing (the
bicycle without handlebars or basket): an eaten part leaves a clean cut-out that looks finished. Pale
subjects are the trap — the screen tints their underside past `faint` 18; use `KEY_PALE` / `KEY_PART` /
`KEY_WEAK` + `shadowRatio` in `optimize-theme-art.mjs`.

**A CLEAN KEY TELLS YOU NOTHING ABOUT THE SILHOUETTE — they are independent failures.** A sled and a
wind turbine both keyed flawlessly (zero leftover green, every enclosed gap cut through) and were still
rejected: at 24px the sled's slat gaps close up into an anonymous low blob, and the turbine's tower is a
2px line. Run both checks on every batch; passing the one you can see does not buy the one you can't.

**If a subject can't form a silhouette, change the SUBJECT, not the render.** A recorder is a thin
tube — it was rendered twice (diagonal, then upright with a flared bell, which made it *narrower*) and
both failed; swapping it for a xylophone fixed it by shape in one pass. Reward path data is safe to
edit for any chapter no child has reached — the append-only rule protects only the frozen prefix
(CLAUDE.md's Reward Book bullet) — and a swap costs one prebake + audit run, cheaper than a third
render. Ride it along with whatever renders you already owe.

The same reasoning applies wherever art appears very small; the ring is just the worst case.

## Sizing baked art: the element box is NOT the drawing — measure the INK

A render is a subject floating on a canvas, so a CSS size applies to the canvas and the *ink* comes out
some unknown fraction of it. This has now shipped twice, and neither time did it look like a bug — just
art that read "too small", with nothing to point at:

- the Sammenlign krokodille was **512×205 of ink on a 606² canvas**, so `height: '1em'` on a generously
  sized box delivered about a third of the intended size (and a comment claiming it was "the arena's
  CENTREPIECE");
- the math symbols are ~**43×55 on a 160×87** canvas, so `objectFit: 'contain'` into a square box
  delivered **12–15%** — Plus Opgaver's `=` had stopped reading as an equals sign at all.

So **measure the alpha bounding box with `sharp` before choosing any size** (the pattern is in
`src/assets/symbols/symbolContentBox.test.ts`, which re-derives every box from the committed WebPs so a
re-export at a different crop fails a test instead of silently shrinking the glyph). Two corollaries:

- If you correct for the padding with a `transform: scale()`, the element's **painted** box grows past
  its layout box — see the rect-over-reporting note in the `ui-screenshot` skill before you trust any
  overlap measurement of it.
- Prefer trimming the art in the pipeline when you own the source; scaling in CSS is the fix for art
  that is already committed and keyed.

**When a SURFACE grows, measure whether the source resolution still suffices — don't re-export on a
hunch.** `REWARD_SIZE` is one global value for all reward art, so "the new ones should be bigger" really
means re-exporting everything, and inconsistent sizes buy nothing. The ceremony sticker grew ~1.5× and
pushed the art past 1:1 on a 2× iPad; measured with `sharp` (Sobel gradient energy on the ideal render
vs the shipped one upscaled to the same device pixels, plus a mean-absolute-pixel diff), the cost was
**3–6% edge sharpness and 1.7/255 mean difference — invisible**, because soft-3D clay has no fine
detail to lose. A whole re-export was correctly skipped. Line-art or text would not survive the same
upscale, so measure rather than generalise from this.

## Keying — the core gotcha: key by green-EXCESS, not greenness

**Two screens exist** (art from the API has none, see above). Magenta (`#FF00FF`) is the LEGACY convention and still the source for the mascots,
the section icons and the math symbols; **everything after it, up to the API, is green** (`#00FF00`). Check which
one an `art-src/` batch is on before keying — `chromaKeyMagenta` and `greenKeySprite` are separate paths in
`scripts/optimize-theme-art.mjs`.

**Reusing art that is ALREADY keyed** (e.g. a reward subject that already ships as a game asset) is a
third path: **re-trim it, never re-key it.** It has a real alpha channel and no screen left to remove, so
running it through a keyer corrupts it. `retrimSprite()` does the trim + square-contain half only.

Subject greens (jungle foliage, the rainbow, ocean seaweed, the globe) **share the screen's hue** but
are muted; the screen green is vivid. So key on **`g - max(r,b)` (green excess)**, NOT distance to
pure `#00FF00` and NOT raw "is it greenish" — the latter two eat the subject.

- **Layer WITH a green subject** (dino foliage, ocean seaweed): **border flood-fill** through
  high-excess pixels (removes the connected screen sky, keeps the subject) + a **size-capped despeckle**
  for stray bright-green specks (cap small so large connected subject masses are never touched) +
  optional **floating-island removal** (drop opaque components that never reach the bottom of the
  frame — catches detached mid-water/mid-air chunks).
- **Layer with NO green subject** (space planet/asteroids, kid white clouds): safe to remove green
  **globally** (border + enclosed) and **neutralize green/teal spill globally**.
- **Teal/cyan** (g≈b, both high) slips past green-excess because `max(r,b)` is the blue → if a teal
  cast reads as green, neutralize on **`g - r`** instead.
- **Enclosed** green (a pocket surrounded by subject, not touching the border) survives a pure
  flood-fill → it needs the global or despeckle pass.
- **A green SUBJECT defeats the pipeline TWICE, and the second one is silent.** Both bit us on the
  Reward Book's leaf (`natur-blad`), which is why `greenKeySprite` takes per-image `vivid`/`faint`/
  `despill` and `optimizeRewards` carries a `REWARD_KEY_OVERRIDES` map:
  1. the hysteresis **grow** runs straight through the subject and deletes it — first render came out
     as a thin black streak;
  2. then, with the thresholds fixed, the **despill** flattens `g` to `max(r,b)` on anything greener
     than ~8 and the subject comes out GREY with a perfect silhouette — measured `rgb(51,104,52)` →
     `rgb(52,53,52)`. Shape-only checks pass this; it is invisible unless you look at colour.

  So for a green subject raise **all three** thresholds above the subject's own green excess, picked
  from the histogram valley (the leaf: subject ~40–80, screen 180+, so vivid 150 / faint 110 /
  despill 90). **Verify by comparing the output's average opaque RGB against the source's**, not just
  by eyeballing the cut-out.

  **THE EYE IS NOT THE INSTRUMENT — `g - max(r,b)` is.** This rule used to say "if a distinct part of
  the subject reads green to the EYE, set the override, and don't spend a measurement pass". That is
  wrong, and by a wide margin: a kite with four saturated colour panels and a rainbow-striped hot-air
  balloon both look *plainly* green in part and measure a green-excess of **16 and 19** — under the
  default `faint` of 18, so they keyed perfectly with no entry at all. Meanwhile a **pale mint** glasses
  frame, which reads as barely-green, measures **134** and vanished COMPLETELY on the defaults (0.2 KB
  of nothing — the most total version of this failure so far).

  The reason is that a mid-tone "green" keeps substantial red and blue, while a pale tint pushes green
  far above both. So the question is never "does this look green" but "where does this subject's
  green-excess histogram sit relative to `faint`/`vivid` and the screen's". Six of the nine known cases
  now sit on one side and three on the other, and the eye mispredicts several of them.

  Measure first — one pass over the source is cheap, and there is an even cheaper screen: key on the
  defaults, then count OPAQUE output pixels with excess > `faint`. Zero means nothing was ever at risk.
  **Then prove it by keying BOTH ways and counting green pixels in the output** — on defaults
  the xylophone's bar came out with *zero* pixels above green-excess 25 (a grey bar behind a perfect
  silhouette), with the override 885 of them at mean RGB 123,176,85. An average-RGB check over the
  whole subject can miss this when only one part of a multi-coloured object is green.

## Other pipeline gotchas (each bit us once)

- **Don't hand-roll a key to QA a batch — run `optimize-theme-art.mjs` and inspect its output.**
  `greenKeySprite` is not just the hysteresis fill: it then clears **enclosed pockets** globally at the
  vivid threshold (green trapped inside a handle or between slats, which the border fill can never
  reach) and keeps only the **largest connected component** (which is what removes the ✦ download
  watermark). A reimplementation that stops after the flood-fill reports both of those as defects —
  a surviving sparkle inflating the trim box, and green pockets inside every loop — and you then go
  fix a pipeline that was already correct. Point the real script at `art-src/` and read the WebP.

- **AI-baked contact shadows leave a green crescent under centered sprites.** The render's soft ground
  shadow darkens the screen green (lower excess) right where it meets the subject, so a plain
  high-threshold flood-fill leaves a green blob at the base. Fix: a **hysteresis flood-fill** — seed
  from the border through vivid screen (high excess ~90), then GROW the transparent region through
  faint green (low excess ~26) to eat the shadow. For sprites whose SUBJECT is green (tree foliage,
  grassy island), **skip the faint-green grow** (a per-image flag) so it can't eat the subject — the
  vivid-screen removal is still safe thanks to the big excess gap (subject greens ~20–50, screen ~130+;
  verify the gap per batch with a green-excess histogram). Despeckle tiny opaque components afterward
  to drop the Gemini "✦" sparkle watermark. The ✦ also lands bottom-right on the **opaque far
  backdrops** (no alpha → despeckle can't remove it); patch those by cloning adjacent background over it.
- **Softening a hard alpha edge → edge-extend FIRST.** Blurring/feathering the alpha reveals whatever
  RGB sits in the cut-out area (leftover green, or black) as a fringe. Bleed the subject's RGB outward
  into the transparent zone before softening (or feather only real subject pixels, per-column), so the
  soft edge shows subject colour. (A naive alpha blur on the kid cloud bank produced a **black band**.)
- **Scene layers stay FULL-FRAME (no trim)** so far/mid/near stack in perfect alignment; the far/sky
  layer is an **opaque passthrough** (resize + WebP, no keying). **Sprites/icons DO trim + square-contain.**
- **Independently-generated layers don't line up** → a mid element floats above the ground or is cut by
  the layer above. Nudge with **`ParallaxLayerSpec.offsetY`** (% of viewport, − = up). **CSS gotcha: a
  negative offset must render as `calc(x - N%)`; `calc(x + -N%)` is invalid CSS and silently drops the
  ENTIRE transform** (the layer then won't move at all — this is why one "fix" did nothing).
- **A thin horizontal "strip" mid layer reads as a floating band wherever you put it.** If the far
  backdrop already covers that depth (e.g. distant mountains), the right fix is often to **drop the mid
  layer** (2-layer world), not to reposition it.
- Objects/tiles render on the page (z1), **always in front of** the whole scene (z0), so raising a near
  layer to occlude a mid element never hides the objects.

## Running the scripts & verifying

- Put the temp `sharp` `.mjs` in the **repo root** (so `import 'sharp'` resolves `node_modules/sharp`);
  delete it after. NB a failed `node x.mjs && rm x.mjs` leaves the script behind (the `&& rm` never
  runs) — check for stray `*.mjs` before committing.
- **Verify keying offline** by compositing the actual output WebPs over **magenta** (any leftover green
  spill or stray cut screams) and by assembling far+mid+near into one image, BEFORE wiring.
- Then wire into `index.ts` + the token file and **screenshot the real route across all 4 skins** with
  the `ui-screenshot` skill (crop/zoom into a region with a `sharp` `.extract` to inspect detail). The
  in-app composite (cover-scale + parallax + the readability scrim) is the real test — offline
  compositing won't match its scaling.
- Keep each scene layer within the WebP budget noted in the PRD; sprites are tiny.
