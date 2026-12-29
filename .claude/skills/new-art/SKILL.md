---
name: new-art
description: Make new baked art for the app (game subjects, icons, reward pictures, avatars, scene layers) by generating it directly through the Gemini API, with no copy-pasting by the owner. Use whenever a task needs a picture that does not exist yet, when a render must be redone, or when the owner says "make art for X", "we need new images", "lav nye billeder", "generate the icons". Falls back to paste-ready prompts for gemini.google.com when the credits run out. NOT for checking how art looks in the app - that is `ui-screenshot`.
---

# New art through the Gemini API

You generate the art yourself with `scripts/gemini-art.mjs`. The owner no longer pastes prompts into
gemini.google.com; that is only the fallback (below).

## The run

1. **Check what exists** (`src/assets/**`, labels too) and agree the subject list with the owner. Agreeing
   the list is the approval to generate it; a few retries are included.
2. **Write the spec**, `plans/<area>/<area>.art.mjs`, and commit it with the art:

   ```js
   export default {
     out: 'art-src/natur04/flyder',            // file name = id, saved as <id>.webp
     refs: [                                   // 2-3 shipped pictures, for STYLE
       'src/assets/rewards/hj-noegle.webp', 'src/assets/rewards/leg-bold.webp', 'src/assets/rewards/mad-aeble.webp',
     ],
     items: {
       badeand: 'A classic yellow rubber bath duck with an orange beak, friendly.',
       eng: { scene: true, aspect: '16:9', prompt: 'A calm green meadow with rolling hills.' },
     },
   }
   ```

   Write only the subject: the script adds the house style and the transparent background. Never name a
   background colour. `scene: true` is a full-bleed opaque picture. `size` is `1K` (default, enough for
   anything shipped at 512 px or less), `2K` or `4K`. `look` replaces the house style, e.g. for a
   straight-on view. `defaults: {…}` applies to every item. When a picture must be right to the
   detail (how many, which colour where), draw it first and give it as `base: '<png>'`: `cube-02.art.mjs` got eight
   cubes right to the sticker on the first try, where words alone gave four rows for three.
3. `node scripts/gemini-art.mjs make <spec>` (`--dry-run` first to read the prompts and the cost). It skips
   what is already on disk. To redo one: fix its prompt, then `--only badeand --force`.
4. **Look at every picture**, first on the magenta sheet it prints, then the ones you doubt at full size.
   Redo bad ones yourself. Check the child-safety and silhouette rules in `.claude/rules/scene-assets.md`.
5. **Optimize and wire in**: `node scripts/optimize-theme-art.mjs <batch>`. It sees that a source is already
   transparent and only trims and centres it: no keying, no green overrides. Then the coverage test, and
   `ui-screenshot` on the real page.
6. Show the owner the result in the app or as one sheet, not as a list of files.

## Exit codes

0 all on disk · 1 Gemini refused a prompt or the cut-out failed (reword it) · 2 UNKNOWN (key, network, rate
limit; not a verdict on the art) · **3 out of credits**.

## Out of credits: the manual fallback

Exit 3 stops the run, keeps what was made and prints the rest as blocks to paste. `manual <spec>` prints
them again at any time. Give the owner both choices: buy more credits, or paste the blocks at
https://gemini.google.com/app with the listed reference images attached, and save each file under the
printed name in the printed folder. Those pictures have a **green screen**, so the keying half of
`scene-assets.md` applies to them, overrides for green subjects included.

## Money and the key

- About $0.03 a picture at 1K, $0.05 at 2K (2026-12). The owner's Google AI Pro plan adds $10 of credits a
  month, each valid for 12 months, and they only work while his prepaid balance is above $0. The API cannot
  show the balance: he sees it in AI Studio → Dashboard → Billing.
- More than 24 pictures in one run is refused without `--max`. Pass it only if the owner agreed to that many.
- `GEMINI_API_KEY` lives only in `.env.local`, so a `vercel env pull` deletes it. Never print it, commit it,
  ask for it in chat or add it to Vercel: the app itself never calls Gemini.
