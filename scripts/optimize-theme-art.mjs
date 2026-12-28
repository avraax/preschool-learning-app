// Optimize raw world art (art-src/<id>/*.png) → bundled WebP (src/assets/themes/<id>/*.webp).
//
// Theme Worlds asset pipeline (PRD §5.2 / §7): resize each asset for iPad, encode to WebP
// (alpha preserved), report the per-theme total against the ≤700KB budget. Re-run after
// swapping raw art.
//
//   node scripts/optimize-theme-art.mjs            # all themes under art-src/
//   node scripts/optimize-theme-art.mjs ocean      # just one theme
//
// Transparency note: AI generators (Gemini) often bake a fake checkerboard into "transparent"
// images instead of a real alpha channel. The reliable workflow is to generate cutout subjects
// (mascots) on a SOLID MAGENTA (#FF00FF) background and chroma-key it out here. Full SCENE
// backdrops are opaque and need no keying.

import sharp from 'sharp'
import { readdir, mkdir, stat, readFile, writeFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { join, dirname, basename, extname } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const SRC_ROOT = join(ROOT, 'art-src')
const OUT_ROOT = join(ROOT, 'src', 'assets', 'themes')
const BUDGET_KB = 700

// Math symbol tiles (Game-Page Rework PRD §C/A6) — theme-CONSTANT soft-3D operator glyphs,
// magenta-keyed cutouts, output to src/assets/symbols/. Generated on solid #FF00FF like the
// mascots/icons. Filenames are safe ASCII (the registry maps each to its operator char).
const SYMBOL_OUT = join(ROOT, 'src', 'assets', 'symbols')
const SYMBOL_WIDTH = 160
const SYMBOL_QUALITY = 90

// UI symbols (de-emoji PRD-01 W3) — theme-CONSTANT chrome glyphs, GREEN-screen keyed
// (see greenKeySprite; the UI_* hysteresis values are the shared defaults for every green batch).
const UI_OUT = join(ROOT, 'src', 'assets', 'ui')
const UI_SIZE = 192 // renders at ≤67px CSS; covers a 3× iPad DPR
const UI_FILL = 0.81 // matches src/assets/themes/icons/*.webp
const UI_VIVID = 60 // flood-fill seed: unmistakable screen green
const UI_FAINT = 18 // grow: the darkened green under the render's baked contact shadow
const UI_DESPILL = 8

// Child-profile avatars (de-emoji PRD-01) — soft-3D animal portraits on the same green screen.
// The biggest render is ProfilePicker's 64px circle, so 192px covers a 3× iPad DPR.
// `frog` and `turtle` are the two subjects sharing the screen's hue, but the measured gap is wide
// (subject max green-excess 16 and 2, vs screen 134 and 141), so the shared hysteresis values clear
// them without needing a per-image exemption — no faint-grow skip required.
const AVATAR_OUT = join(ROOT, 'src', 'assets', 'avatars')
const AVATAR_SIZE = 192
const AVATAR_FILL = 0.94 // fuller than the icons: these sit INSIDE a circular badge that crops corners

// Reward Book art (Reward Book PRD-01 §6 / de-emoji W6) — 45 subjects, one per slot on the path.
// TWO sources, which is the whole point of this pass:
//   * 16 are NEW green-screen renders in art-src/rewards/ → keyed like any other sprite;
//   * 29 already ship as approved, ALREADY-KEYED WebP in src/assets/games/ (a dog is a dog), so they
//     are only re-trimmed to the reward size. Re-keying them would be wrong — they have a real alpha
//     channel and no green screen left to remove.
const REWARD_OUT = join(ROOT, 'src', 'assets', 'rewards')
const REWARD_SIZE = 256
const REWARD_FILL = 0.88

// Per-image keying overrides for GREEN SUBJECTS (`.claude/rules/scene-assets.md`).
//
// `natur-blad` is a deep-green leaf: its body sits at green-excess ~40–80 while the screen is 180+.
// The shared defaults (vivid 60 / faint 18) therefore seed correctly but then GROW straight through
// the leaf and delete it — the first pass rendered a thin black streak. Raising both thresholds into
// the measured valley (~100–120, where the histogram is nearly empty) removes the screen and its
// contact shadow while leaving the leaf whole. Do NOT lower these to "match the others".
//
// `despill` matters just as much and is easier to miss: it flattens the green channel down to
// max(r,b) on any pixel greener than the threshold, which is right for a keying fringe and DESTRUCTIVE
// on a subject that is genuinely green. At the default 8 the leaf survived the fill and then came out
// grey — measured rgb(51,104,52) → rgb(52,53,52). So a green subject's despill must sit ABOVE its own
// green excess (the leaf's is ~52, tailing to ~80) and below the screen fringe's.
// Farver objects (Game Depth PRD-01 W2) — art-src/farver/<art id>.{jpg,png} → src/assets/games/farver/.
// Size/fill match the shipped set (long side ≈ 512 px on a ~640 canvas). Every subject here has a
// green PART at least (stalks, leaves) or is green outright, so the UI defaults (faint 18 / despill 8)
// would eat the stalk or grey it — measure each file's green-excess histogram and set an override.
const FARVER_OUT = join(ROOT, 'src', 'assets', 'games', 'farver')
const FARVER_SIZE = 640
const FARVER_FILL = 0.8
// Bounce/part windows shared by the 2026-12-23 repair (see `shadowRatio` / `softDespill` in greenKeySprite).
// PALE: no green in the subject, but the screen's light tints its underside (excess ~20..60), which the
// shared `faint` 18 ate (the swan's belly, the seal's front). PART: a green leaf / stripe / scarf as well.
// WEAK: the render's own screen is dull (excess ~100..120), so `vivid` must sit below it.
const KEY_PALE = { vivid: 150, faint: 70, shadowRatio: 2.6, despill: 12, softDespill: true }
const KEY_PART = { vivid: 150, faint: 70, shadowRatio: 2.6, despill: 60, softDespill: true }
const KEY_WEAK = { vivid: 95, faint: 60, shadowRatio: 2.2, despill: 12, softDespill: true }

const FARVER_KEY_OVERRIDES = {
  // Re-keyed 2026-12-23 from the original renders: the defaults had eaten every leaf and stalk.
  apple: KEY_PART,
  orange_fruit: KEY_PART,
  pumpkin: KEY_PART,
  rose: KEY_PART,
  strawberry: KEY_PART,
  // Measured 2026-10-05 (green-excess histograms): screen 200+, baked contact shadow ~80..180.
  // Small green PART (stalk / leaf / stems) at ~0..40:
  tomato: { vivid: 150, faint: 70, despill: 60 },
  lemon: { vivid: 150, faint: 70, despill: 60 },
  plum: { vivid: 150, faint: 70, despill: 60 },
  lavender: { vivid: 150, faint: 70, despill: 60 },
  // Green SUBJECTS at ~20..60 (frog's belly reaches ~70): grow and despill stay above them, and
  // `darkScreenMax` takes the darkened-screen contact shadow whose excess overlaps the subject's.
  leaf: { vivid: 150, faint: 62, despill: 80, darkScreenMax: 9 },
  pea_pod: { vivid: 150, faint: 62, despill: 80, darkScreenMax: 9 },
  broccoli: { vivid: 150, faint: 62, despill: 80, darkScreenMax: 9 },
  frog: { vivid: 150, faint: 72, despill: 80, darkScreenMax: 4 },
  // No green anywhere in the subject — the UI defaults are right (explicit so nothing is unreviewed).
  water_drop: {},
  ladybug: {},
  umbrella_purple: {},
  butterfly_purple: {},
}

const REWARD_KEY_OVERRIDES = {
  'natur-blad': { vivid: 150, faint: 110, despill: 90, shadowRatio: 5, smoothEdge: 12 },
  // The 2026-12-23 repair: each of these shipped with a hole or a missing part on the defaults (the
  // bicycle lost its handlebars AND basket). Judge a key against its SOURCE, side by side — a missing
  // part leaves a clean cut-out that looks finished on its own.
  'natur-regnbue': KEY_PART,
  'natur-svamp': KEY_PALE,
  'hav-sael': KEY_PALE,
  'sk-svane': KEY_PALE,
  'kt-helikopter': KEY_WEAK,
  'kt-cykel': KEY_WEAK,
  'vejr-luftballon': { ...KEY_PART, faint: 125, despill: 125 },
  'vejr-snemand': { ...KEY_PART, faint: 90, despill: 40 },
  // Reward Horizon chapters 6-8: the puzzle has a genuinely GREEN piece. Measured interior
  // green-excess maxes at 80 (6473 px above 60) against a screen at 201 — so the same window as the
  // leaf works. Without it the despill flattens g to max(r,b) on anything greener than ~8 and the
  // piece comes out GREY with a perfect silhouette, which every shape-based check passes.
  'leg-puslespil': { vivid: 150, faint: 110, despill: 90 },
  // Same again for the xylophone's green BAR: interior green-excess maxes at 83 (571 px above 60)
  // against a screen at 204, so the window between subject and screen is wide and the leaf's numbers
  // fit. A green subject is now 3-for-3 on needing this — assume it for anything with a green part.
  'leg-xylofon': { vivid: 150, faint: 110, despill: 90 },
  // Reward Pacing chapter 9: the glasses are MINT GREEN, and on the shared defaults they vanished
  // COMPLETELY — the keyed output was 0.2 KB of nothing, the most total version of this failure so
  // far (the leaf came out as a streak, the xylophone bar came out grey). Measured histogram: the
  // frames sit at green-excess 40..125 with the bulk at 60..79, the screen at 140..155, and a real
  // valley at 105..125 (~1.4-2.5k px per 5-wide bin vs 345k at 145). Hence vivid 140 / faint 126.
  // `despill` must clear the subject's own maximum (125) or the mint flattens to grey — same trap as
  // the xylophone. A green subject is now 4-for-4 on needing an entry here; assume it.
  //
  // NB the raised window also lets the ✦ download watermark survive the flood-fill (it keys away
  // normally, its excess being above the default faint of 18). This file's existing largest-component
  // pass is what removes it — verified, because a hand-rolled key WITHOUT that pass left the sparkle in
  // and inflated the trim box to 823x574 instead of the frames' ~823x330.
  'toej-briller': { vivid: 140, faint: 126, despill: 126 },
}

// reward id → the shipped game asset to reuse. Kept HERE rather than in src/ because it is a
// build-time provenance record, not runtime data: after this pass the reward art stands on its own.
const REWARD_REUSE = {
  'dyr-hund': 'english/dog', 'dyr-kat': 'english/cat', 'dyr-ko': 'english/cow',
  'dyr-hest': 'english/horse', 'dyr-gris': 'english/pig', 'dyr-raev': 'ordleg/raev',
  'dyr-bjoern': 'english/bear',
  'kt-bil': 'english/car', 'kt-bus': 'ordleg/bus', 'kt-tog': 'ordleg/tog',
  'kt-lastbil': 'farver/truck',
  'mad-aeble': 'english/apple', 'mad-banan': 'english/banana', 'mad-jordbaer': 'farver/strawberry',
  'mad-gulerod': 'farver/carrot', 'mad-broed': 'english/bread', 'mad-ost': 'english/cheese',
  'mad-is': 'english/icecream', 'mad-kage': 'english/cake',
  'natur-trae': 'english/tree', 'natur-blomst': 'english/flower', 'natur-sol': 'english/sun',
  'natur-maane': 'english/moon', 'natur-stjerne': 'english/star', 'natur-sky': 'english/cloud',
  'hav-fisk': 'english/fish', 'hav-haj': 'ordleg/haj', 'hav-hval': 'farver/whale',
  'hav-skildpadde': 'farver/turtle',
  // Reward Horizon PRD-01 chapters 6-8. Same rule as above: check what already ships BEFORE
  // commissioning anything — a bed is a bed. 10 of the 27 new subjects were already baked, so the
  // owner draws 17. Deliberately NOT reused: `leg-bamse` (english/bear is already `dyr-bjoern`, and
  // two slots with identical art read as a bug) and `sk-hoene` (farver/chick is a chick, not a hen).
  'hj-seng': 'english/bed', 'hj-stol': 'english/chair', 'hj-doer': 'english/door',
  'hj-ur': 'ordleg/ur', 'hj-kop': 'english/cup', 'hj-noegle': 'english/key',
  'leg-bold': 'english/ball', 'leg-ballon': 'math/balloon',
  'sk-and': 'ordleg/and', 'sk-bi': 'ordleg/bi',
  // Reward Pacing PRD-01 chapter 9 (Tøj). Same check first: `ordleg/hat` is a bowler hat with a clear
  // BRIM, which is exactly what the PRD asked the hat render for (the brim is what keeps its silhouette
  // apart from the mitten's) — so the owner drew 8 of the 9, not 9.
  'toej-hat': 'ordleg/hat',
}

// Section icons (theme-constant, used app-wide). Magenta-keyed cutouts.
const ICON_ROLES = ['alphabet', 'math', 'colors', 'english', 'ordleg', 'krea']

// Max output width per role (px). Full scenes are sized for iPad; cutouts are smaller.
const ROLE_WIDTH = {
  scene: 1536, far: 1536, mid: 1536, near: 1536, thumb: 400, mascot: 560,
  bubble: 128, fish: 220, leaf: 200, butterfly: 200, star: 128, sprout: 160,
  ...Object.fromEntries(ICON_ROLES.map((r) => [r, 224])),
}
const DEFAULT_WIDTH = 512

const ROLE_QUALITY = {
  scene: 82, far: 82, mid: 82, near: 82, thumb: 82, mascot: 90,
  bubble: 86, fish: 90, leaf: 88, butterfly: 88, star: 86, sprout: 88,
  ...Object.fromEntries(ICON_ROLES.map((r) => [r, 90])),
}
const DEFAULT_QUALITY = 86

// Roles whose solid magenta background should be keyed to transparency.
const CHROMA_KEY_ROLES = new Set(['mascot', ...ICON_ROLES])

const kb = (bytes) => Math.round(bytes / 1024)

// Return a sharp pipeline with the solid magenta (#FF00FF) background removed to transparency,
// plus a light despill on magenta fringe pixels. `opts.clearBottomRight` (fractions of
// width/height) wipes a bottom-right corner box to transparent — used to erase the small
// Gemini "✦" decoration baked into the symbol art (the centred glyphs never reach that corner).
async function chromaKeyMagenta(srcPath, opts = {}) {
  const { data, info } = await sharp(srcPath).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  const { width, height, channels } = info
  const corner = opts.clearBottomRight
  const minX = corner ? Math.floor(width * (1 - corner.w)) : Infinity
  const minY = corner ? Math.floor(height * (1 - corner.h)) : Infinity
  for (let i = 0; i < data.length; i += channels) {
    const r = data[i]
    const g = data[i + 1]
    const b = data[i + 2]
    if (r > 140 && b > 140 && g < 110) {
      data[i + 3] = 0 // core magenta → fully transparent
    } else if (r > 120 && b > 120 && g < 160 && Math.abs(r - b) < 70) {
      // magenta fringe → despill toward green so edges don't glow pink
      data[i] = Math.min(r, g + 30)
      data[i + 2] = Math.min(b, g + 30)
    }
    if (corner) {
      const px = i / channels
      const x = px % width
      const y = (px - x) / width
      if (x >= minX && y >= minY) data[i + 3] = 0 // wipe baked corner decoration
    }
  }
  return sharp(data, { raw: { width, height, channels } })
}

async function optimizeTheme(id) {
  const srcDir = join(SRC_ROOT, id)
  const outDir = join(OUT_ROOT, id)
  if (!existsSync(srcDir)) {
    console.error(`! no art-src/${id} — skipping`)
    return
  }
  await mkdir(outDir, { recursive: true })

  const files = (await readdir(srcDir)).filter((f) => /\.(png|jpe?g|webp)$/i.test(f))
  let total = 0
  console.log(`\n=== ${id} ===`)
  for (const file of files) {
    const role = basename(file, extname(file)).toLowerCase()
    const width = ROLE_WIDTH[role] ?? DEFAULT_WIDTH
    const quality = ROLE_QUALITY[role] ?? DEFAULT_QUALITY
    const outPath = join(outDir, `${role}.webp`)
    const srcPath = join(srcDir, file)

    const pipeline = CHROMA_KEY_ROLES.has(role) ? await chromaKeyMagenta(srcPath) : sharp(srcPath)
    await pipeline.resize({ width, withoutEnlargement: true }).webp({ quality, effort: 6 }).toFile(outPath)

    const size = (await stat(outPath)).size
    total += size
    const keyed = CHROMA_KEY_ROLES.has(role) ? ' [magenta keyed]' : ''
    console.log(`  ${role.padEnd(8)} → ${role}.webp  ${String(kb(size)).padStart(4)} KB  (w${width} q${quality})${keyed}`)
  }
  const flag = kb(total) > BUDGET_KB ? `  ⚠ OVER ${BUDGET_KB}KB BUDGET` : '  ✓ within budget'
  console.log(`  ${'TOTAL'.padEnd(8)}   ${String(kb(total)).padStart(4)} KB${flag}`)
}

// Symbol tiles live outside the per-theme tree (one constant set), so they get their own pass:
// art-src/symbols/<name>.png → src/assets/symbols/<name>.webp (magenta-keyed, ~160px, q90).
async function optimizeSymbols() {
  const srcDir = join(SRC_ROOT, 'symbols')
  if (!existsSync(srcDir)) {
    console.error('! no art-src/symbols — skipping')
    return
  }
  await mkdir(SYMBOL_OUT, { recursive: true })
  const files = (await readdir(srcDir)).filter((f) => /\.(png|jpe?g|webp)$/i.test(f))
  let total = 0
  console.log('\n=== symbols ===')
  for (const file of files) {
    const name = basename(file, extname(file)).toLowerCase()
    const outPath = join(SYMBOL_OUT, `${name}.webp`)
    // Erase the baked-in Gemini sparkle in the bottom-right corner (glyphs are centred).
    const pipeline = await chromaKeyMagenta(join(srcDir, file), { clearBottomRight: { w: 0.2, h: 0.26 } })
    await pipeline.resize({ width: SYMBOL_WIDTH, withoutEnlargement: true }).webp({ quality: SYMBOL_QUALITY, effort: 6 }).toFile(outPath)
    const size = (await stat(outPath)).size
    total += size
    console.log(`  ${name.padEnd(9)} → ${name}.webp  ${String(kb(size)).padStart(4)} KB [magenta keyed]`)
  }
  console.log(`  ${'TOTAL'.padEnd(9)}   ${String(kb(total)).padStart(4)} KB`)
}

// GREEN-screen sprite keying — the house pipeline from `.claude/rules/scene-assets.md`, shared by the
// UI symbols (de-emoji PRD-01 W3) and the child-profile avatars. Magenta is the OLDER convention
// (mascots / section icons / math symbols); everything generated since is on #00FF00.
//
// The core rule: key on green EXCESS (`g - max(r,b)`), never on "is it greenish" — a muted subject green
// (the sage frog, the olive turtle) shares the screen's HUE and a naive key eats it. Then:
//   1. hysteresis flood-fill from the border — seed through VIVID screen, GROW through FAINT green, so
//      the darkened green under the render's baked contact shadow goes too (a plain high-threshold fill
//      leaves a green crescent at the subject's base);
//   2. keep only the largest connected component, which drops Gemini's baked "✦" corner sparkle;
//   3. despill, trim, square-contain to `fill`, and centre on a transparent `size` square.
// The renders arrive as JPEG, so edges carry more chroma noise than a PNG would — hence the low despill
// threshold. Always verify a new batch composited over MAGENTA before wiring it.
async function greenKeySprite(srcPath, outPath, opts) {
  // `darkScreenMax` (opt-in): the baked contact shadow under a GREEN subject is the screen green
  // darkened — red and blue stay near 0 (measured under the frog: 0,28,2 / 4,37,1) — while the subject's
  // own darkest green keeps some red/blue (12,48,6). Its green-excess overlaps the subject's, so no
  // `faint` separates them; this lets the border flood also take pixels with max(r,b) ≤ darkScreenMax.
  // `keepAspect` (opt-in): output the trimmed subject at `size` px WIDE in its own aspect, instead of
  // contained in a transparent square — for wide strips and scene props whose
  // placement is measured against their real box.
  // `shadowRatio` (opt-in): the general form of darkScreenMax. A contact shadow is the screen DARKENED, so
  // its hue survives (g ≥ ~2.6 × max(r,b)) while green light bounced onto a pale subject barely tints it
  // (g ≈ 1.2 ×). The two overlap in green-excess, so `faint` alone either eats a white belly or keeps a
  // black shadow; the ratio tells them apart.
  // `softDespill` (opt-in): cap the excess at `despill` instead of zeroing it, so a tinted pale surface
  // gets no hard edge where the threshold is crossed.
  // `smoothEdge` (opt-in, source px): rounds off the nibbled outline where a dark GREEN subject meets its own
  // green shadow (the leaf) — no threshold separates those two cleanly along the JPEG's chroma blocks.
  const { size, fill, vivid = UI_VIVID, faint = UI_FAINT, despill = UI_DESPILL, quality = 90, darkScreenMax = -1, keepAspect = false, keepParts = 0, shadowRatio = 0, softDespill = false, smoothEdge = 0 } = opts
  const { data, info } = await sharp(srcPath).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  const { width: w, height: h, channels: c } = info
  const px = Buffer.from(data)
  // A source from `gemini-art.mjs` is ALREADY cut out: there is no screen, so its greens are all subject and
  // nothing may be keyed or despilled (excess stays 0). It still gets the component pass, trim and centring.
  let clearPx = 0
  for (let q = 0; q < w * h; q++) if (px[q * c + 3] < 16) clearPx++
  const cutOut = clearPx > 0.05 * w * h
  const excess = new Int16Array(w * h)
  for (let q = 0; q < w * h && !cutOut; q++) {
    const i = q * c
    excess[q] = px[i + 1] - Math.max(px[i], px[i + 2])
  }

  // Hysteresis flood-fill from the border: seed through VIVID screen, grow through FAINT green.
  const clear = new Uint8Array(w * h)
  const stack = []
  const darkScreen = (q) =>
    darkScreenMax >= 0 && excess[q] > 10 && Math.max(px[q * c], px[q * c + 2]) <= darkScreenMax
  const shadow = (q) =>
    shadowRatio > 0 && excess[q] > 10 && px[q * c + 1] >= shadowRatio * Math.max(px[q * c], px[q * c + 2])
  const push = (q) => {
    if (!clear[q] && (excess[q] > faint || darkScreen(q) || shadow(q))) {
      clear[q] = 1
      stack.push(q)
    }
  }
  for (let x = 0; x < w; x++) {
    if (excess[x] > vivid) push(x)
    const b = (h - 1) * w + x
    if (excess[b] > vivid) push(b)
  }
  for (let y = 0; y < h; y++) {
    if (excess[y * w] > vivid) push(y * w)
    const r = y * w + w - 1
    if (excess[r] > vivid) push(r)
  }
  while (stack.length) {
    const q = stack.pop()
    const x = q % w
    const y = (q - x) / w
    if (x > 0) push(q - 1)
    if (x < w - 1) push(q + 1)
    if (y > 0) push(q - w)
    if (y < h - 1) push(q + w)
  }
  // Enclosed pockets the border fill can't reach (inside the trophy's handles, between the rabbit's
  // ears). Safe to take globally at the VIVID threshold: no subject in these batches is vivid green.
  for (let q = 0; q < w * h; q++) {
    if (clear[q] || excess[q] > vivid) px[q * c + 3] = 0
  }

  // Keep only the largest component — drops the Gemini "✦" watermark and any keying dust.
  const owner = new Int32Array(w * h).fill(-1)
  const comps = []
  for (let s = 0; s < w * h; s++) {
    if (owner[s] !== -1 || px[s * c + 3] <= 8) continue
    const id = comps.length
    const st = [s]
    owner[s] = id
    let n = 0
    while (st.length) {
      const q = st.pop()
      n++
      const x = q % w
      const y = (q - x) / w
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx
        const ny = y + dy
        if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue
        const nq = ny * w + nx
        if (owner[nq] === -1 && px[nq * c + 3] > 8) {
          owner[nq] = id
          st.push(nq)
        }
      }
    }
    comps.push({ id, n })
  }
  const biggest = comps.reduce((a, b) => (b.n > a.n ? b : a), comps[0])
  // `keepParts` (opt-in, a share of the biggest): a subject made of SEPARATE pieces (three flying geese,
  // a ring of life stages) keeps every piece at least that big — the ✦ watermark stays far below it.
  const kept = new Set(comps.filter((k) => k === biggest || (keepParts > 0 && k.n >= keepParts * biggest.n)).map((k) => k.id))
  for (let q = 0; q < w * h; q++) {
    if (px[q * c + 3] !== 0 && !kept.has(owner[q])) px[q * c + 3] = 0
  }

  if (smoothEdge > 0 && !cutOut) {
    const mask = Buffer.alloc(w * h)
    for (let q = 0; q < w * h; q++) mask[q] = px[q * c + 3]
    const soft = await sharp(mask, { raw: { width: w, height: h, channels: 1 } }).blur(smoothEdge).extractChannel(0).raw().toBuffer()
    for (let q = 0; q < w * h; q++) px[q * c + 3] = Math.max(0, Math.min(255, (soft[q] - 150) * 6))
  }

  // Despill, then trim + square-contain to the requested fill fraction.
  for (let q = 0; q < w * h && !cutOut; q++) {
    const i = q * c
    if (px[i + 3] === 0) continue
    const base = Math.max(px[i], px[i + 2])
    if (px[i + 1] - base > despill) px[i + 1] = softDespill ? base + despill : base
  }
  let minX = w
  let minY = h
  let maxX = -1
  let maxY = -1
  for (let q = 0; q < w * h; q++) {
    if (px[q * c + 3] <= 24) continue
    const x = q % w
    const y = (q - x) / w
    if (x < minX) minX = x
    if (y < minY) minY = y
    if (x > maxX) maxX = x
    if (y > maxY) maxY = y
  }
  if (keepAspect) {
    await sharp(px, { raw: { width: w, height: h, channels: c } })
      .extract({ left: minX, top: minY, width: maxX - minX + 1, height: maxY - minY + 1 })
      .resize({ width: Math.min(size, maxX - minX + 1) })
      .webp({ quality, effort: 6 })
      .toFile(outPath)
    return
  }
  const inner = Math.round(size * fill)
  const subject = await sharp(px, { raw: { width: w, height: h, channels: c } })
    .extract({ left: minX, top: minY, width: maxX - minX + 1, height: maxY - minY + 1 })
    .resize({ width: inner, height: inner, fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .png()
    .toBuffer()
  await sharp({ create: { width: size, height: size, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
    .composite([{ input: subject, gravity: 'center' }])
    .webp({ quality, effort: 6 })
    .toFile(outPath)
}

// Krea (Krea PRD-01) — art-src/krea/<id>.jpg → src/assets/games/krea/<id>.webp. Squares trimmed onto
// the standard transparent canvas (`fill`), except the backdrop (OPAQUE passthrough, never keyed). The
// section icon is on the legacy MAGENTA screen like the other five; the tile icons land beside the
// other game icons at their 512² / 0.81 fill. `art-src/krea/pages/` (line art, W5) and `beads/` (PRD-02)
// are NOT processed here — they have their own pipelines.
const KREA_OUT = join(ROOT, 'src', 'assets', 'games', 'krea')
const KREA_CRAYONS = ['roed', 'orange', 'gul', 'lysegroen', 'groen', 'lyseblaa', 'blaa', 'lilla', 'lyseroed', 'beige', 'brun', 'sort', 'hvid', 'rainbow']
const KREA_SPECS = {
  ...Object.fromEntries(KREA_CRAYONS.map((c) => [`crayon-${c}`, { size: 320, fill: 0.92, pointDownLeft: true }])),
  glitter: { size: 256, fill: 0.88 },
  stamp: { size: 256, fill: 0.88 },
  eraser: { size: 256, fill: 0.88 },
  paper: { size: 256, fill: 0.88 },
  undo: { size: 256, fill: 0.84 },
  done: { size: 320, fill: 0.96 },
  next: { size: 320, fill: 0.96 },
  pencil: { size: 256, fill: 0.92 },
}
// Green-on-green subjects, thresholds from each file's own green-excess histogram (scene-assets.md:
// measure, never eyeball). On the defaults (2026-10-16): the green crayon's WHOLE wax body was keyed
// away and only its paper wrapper survived (the largest component); the rainbow crayon lost both its
// striped ends; the done button's dark-green rim came out ragged. Subject green-excess sits ≤ ~80, the
// screen ~200, so the leaf's thresholds (vivid 150 / faint 110 / despill 90) separate them cleanly.
const GREEN_SUBJECT = { vivid: 150, faint: 110, despill: 90 }
const KREA_KEY_OVERRIDES = {
  // The bright grass-green re-render (pass 3): its wax measures green-excess 60–100, the screen 160–190,
  // so every threshold has to sit ABOVE the wax — the shared leaf values would despill it grey.
  // `faint` 105, not 130: at 130 the screen-tinted contact shadow at both ends survived as two little
  // green hooks, invisible on magenta and plain on the wood table.
  'crayon-groen': { vivid: 155, faint: 105, despill: 110, darkScreenMax: 40 },
  // `darkScreenMax`: the baked contact shadow under a green-screened crayon is the screen darkened
  // (red and blue near 0), and it survived as a dark smudge under the ends of the three greenish
  // crayons — plain on the wood table. The waxes keep red/blue well above 40, so they are untouched.
  'crayon-lysegroen': { ...GREEN_SUBJECT, darkScreenMax: 40 },
  'crayon-rainbow': { ...GREEN_SUBJECT, darkScreenMax: 30 },
  done: GREEN_SUBJECT,
}
const KREA_TILES = { 'icon-draw': 'krea.draw', 'icon-guide': 'krea.guide', 'icon-color': 'krea.color', 'icon-beads': 'krea.beads', 'icon-blocks': 'krea.blocks' }
// Perleplade's props (PRD-02 W0): art-src/krea/beads/<id>.jpg → src/assets/games/krea/beads/<id>.webp.
// The pegboard render is NOT shipped: its baked pegs (~19 a side) can't line up with a 7/10/13 board, so
// the board is drawn in code like the beads (PRD-02 §2.1). The tweezers render is not used either: beads
// are picked up by hand (owner, 2026-10-16).
const KREA_BEAD_SPECS = {
  // The cream clay picks up the screen's bounce light underneath, so on the defaults its bottom edge
  // keyed away ragged — and the leaf thresholds kept the whole contact shadow. Measured green-excess:
  // clay body ≤ ~50, shadow 80–100, screen 160+; so the grow stops at 65. The body's own 10–50 IS the
  // bounce-light tint (a green-bellied bowl on the wood table), so despill flattens it from 10 — the
  // bowl has no green of its own to lose.
  bowl: { size: 256, fill: 0.92, vivid: 140, faint: 65, despill: 10, darkScreenMax: 40 },
  'card-frame': { size: 512, fill: 0.96 },
}

async function optimizeKrea() {
  const srcDir = join(SRC_ROOT, 'krea')
  if (!existsSync(srcDir)) {
    console.error('! no art-src/krea — skipping')
    return
  }
  await mkdir(KREA_OUT, { recursive: true })
  const files = await readdir(srcDir)
  const find = (id) => files.find((f) => basename(f, extname(f)) === id)
  console.log('\n=== krea ===')
  for (const [id, spec] of Object.entries(KREA_SPECS)) {
    const src = find(id)
    if (!src) {
      console.warn(`  ! ${id}: no source in art-src/krea`)
      continue
    }
    const outPath = join(KREA_OUT, `${id}.webp`)
    await greenKeySprite(join(srcDir, src), outPath, { ...spec, ...KREA_KEY_OVERRIDES[id] })
    if (spec.pointDownLeft) {
      // House rule (owner, 2026-10-16): what the child HOLDS lies on the right and points DOWN-LEFT,
      // like a crayon in a right hand — the same way as the pencil and the crayon on the two drawing
      // tiles. The crayon renders point up-right, so they are turned half a turn here; at button size
      // the light coming from below instead of above does not read (checked on the wood backdrop).
      // Read into memory first: on Windows sharp keeps the file open, and writing back to the same path
      // fails with `open UNKNOWN`.
      const turned = await sharp(await readFile(outPath)).rotate(180).webp({ quality: 90, effort: 6 }).toBuffer()
      await writeFile(outPath, turned)
    }
    console.log(`  ${id.padEnd(16)} → ${id}.webp  ${String(kb((await stat(outPath)).size)).padStart(4)} KB${KREA_KEY_OVERRIDES[id] ? ' [override]' : ''}`)
  }
  const bd = find('backdrop')
  if (bd) {
    const outPath = join(KREA_OUT, 'backdrop.webp')
    await sharp(join(srcDir, bd)).webp({ quality: 86, effort: 6 }).toFile(outPath)
    console.log(`  ${'backdrop'.padEnd(16)} → backdrop.webp  ${String(kb((await stat(outPath)).size)).padStart(4)} KB [opaque, not keyed]`)
  }
  for (const [id, key] of Object.entries(KREA_TILES)) {
    const src = find(id)
    if (!src) continue
    const outPath = join(ROOT, 'src', 'assets', 'themes', 'icons', 'games', `${key}.webp`)
    await greenKeySprite(join(srcDir, src), outPath, { size: 512, fill: UI_FILL, ...KREA_KEY_OVERRIDES[id] })
    console.log(`  ${id.padEnd(16)} → icons/games/${key}.webp  ${String(kb((await stat(outPath)).size)).padStart(4)} KB`)
  }
  const beadDir = join(srcDir, 'beads')
  if (existsSync(beadDir)) {
    const beadOut = join(KREA_OUT, 'beads')
    await mkdir(beadOut, { recursive: true })
    const beadFiles = await readdir(beadDir)
    for (const [id, spec] of Object.entries(KREA_BEAD_SPECS)) {
      const src = beadFiles.find((f) => basename(f, extname(f)) === id)
      if (!src) {
        console.warn(`  ! beads/${id}: no source`)
        continue
      }
      const outPath = join(beadOut, `${id}.webp`)
      await greenKeySprite(join(beadDir, src), outPath, spec)
      console.log(`  ${('beads/' + id).padEnd(16)} → beads/${id}.webp  ${String(kb((await stat(outPath)).size)).padStart(4)} KB`)
    }
  }
  // Fri Tegning's heart picture: the Farver heart render has a FLATTENED left lobe (owner spotted it in
  // the stamp tray), the right lobe is whole — and a heart is symmetric, so the whole heart is the right
  // half plus its mirror. Built from the shipped WebP (real alpha), no re-key.
  {
    const src = join(ROOT, 'src', 'assets', 'games', 'farver', 'heart.webp')
    const { data, info } = await sharp(await readFile(src)).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
    const { width: w, height: h } = info
    let minX = w, maxX = -1
    for (let q = 0; q < w * h; q++) {
      if (data[q * 4 + 3] <= 24) continue
      const x = q % w
      if (x < minX) minX = x
      if (x > maxX) maxX = x
    }
    // The axis is the dip between the lobes: the top-most opaque row's two humps meet at the column
    // with the LOWEST first-opaque row inside the middle third.
    let axis = Math.round((minX + maxX) / 2), deepest = -1
    for (let x = Math.round(w / 3); x < Math.round((2 * w) / 3); x++) {
      let y = 0
      while (y < h && data[(y * w + x) * 4 + 3] <= 24) y++
      if (y > deepest) {
        deepest = y
        axis = x
      }
    }
    const half = maxX - axis + 1
    const right = await sharp(data, { raw: { width: w, height: h, channels: 4 } }).extract({ left: axis, top: 0, width: half, height: h }).png().toBuffer()
    const left = await sharp(right).flop().png().toBuffer()
    const whole = await sharp({ create: { width: half * 2, height: h, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
      .composite([{ input: left, left: 0, top: 0 }, { input: right, left: half, top: 0 }])
      .png()
      .toBuffer()
    const tmp = join(KREA_OUT, '.stamp-hjerte.png')
    await writeFile(tmp, whole)
    await retrimSprite(tmp, join(KREA_OUT, 'stamp-hjerte.webp'), { size: 320, fill: 0.9 })
    await (await import('node:fs/promises')).unlink(tmp)
    console.log(`  ${'stamp-hjerte'.padEnd(16)} → stamp-hjerte.webp (whole heart from the right lobe, axis x=${axis})`)
  }
  const sec = find('section-icon')
  if (sec) {
    // Matched to the five shipped section icons, which are 512² with their ink at 0.81 of the frame:
    // keyed straight to 224² the easel drew visibly SMALLER than the other objects on home (its ink is
    // a tall narrow easel inside a lot of empty magenta). So key, then trim onto the same square.
    const outPath = join(OUT_ROOT, 'icons', 'krea.webp')
    const tmp = join(KREA_OUT, '.section-icon.keyed.png')
    await (await chromaKeyMagenta(join(srcDir, sec))).png().toFile(tmp)
    await retrimSprite(tmp, outPath, { size: 512, fill: UI_FILL, quality: ROLE_QUALITY.krea })
    await (await import('node:fs/promises')).unlink(tmp)
    console.log(`  ${'section-icon'.padEnd(16)} → icons/krea.webp  ${String(kb((await stat(outPath)).size)).padStart(4)} KB [magenta keyed]`)
  }
}

// Run one green-screen batch: art-src/<dir>/<name>.{png,jpg} → <outDir>/<name>.webp.
async function optimizeGreenBatch(dir, outDir, opts) {
  const srcDir = join(SRC_ROOT, dir)
  if (!existsSync(srcDir)) {
    console.error(`! no art-src/${dir} — skipping`)
    return
  }
  await mkdir(outDir, { recursive: true })
  const files = (await readdir(srcDir)).filter((f) => /\.(png|jpe?g|webp)$/i.test(f))
  let total = 0
  console.log(`\n=== ${dir} ===`)
  for (const file of files) {
    const name = basename(file, extname(file)).toLowerCase()
    const outPath = join(outDir, `${name}.webp`)
    await greenKeySprite(join(srcDir, file), outPath, opts)
    const size = (await stat(outPath)).size
    total += size
    console.log(`  ${name.padEnd(10)} → ${name}.webp  ${String(kb(size)).padStart(4)} KB [green keyed]`)
  }
  console.log(`  ${'TOTAL'.padEnd(10)}   ${String(kb(total)).padStart(4)} KB`)
}

// The chrome glyphs that carry meaning: trophy / flame / sparkle (star + book are REUSED from the
// game art, so they never pass through here).
const optimizeUi = () => optimizeGreenBatch('ui', UI_OUT, { size: UI_SIZE, fill: UI_FILL })

// Farver objects — one override per file (see FARVER_KEY_OVERRIDES). A file with no override is keyed
// on the UI defaults and LOGGED, so a green part can't be eaten silently.
async function optimizeFarver() {
  const srcDir = join(SRC_ROOT, 'farver')
  if (!existsSync(srcDir)) {
    console.error('! no art-src/farver — skipping')
    return
  }
  const files = (await readdir(srcDir)).filter((f) => /\.(png|jpe?g|webp)$/i.test(f))
  console.log('\n=== farver ===')
  for (const file of files) {
    const name = basename(file, extname(file)).toLowerCase()
    const override = FARVER_KEY_OVERRIDES[name]
    if (!override) console.warn(`  ! ${name}: no FARVER_KEY_OVERRIDES entry — keyed on defaults, check its green parts`)
    const outPath = join(FARVER_OUT, `${name}.webp`)
    await greenKeySprite(join(srcDir, file), outPath, { size: FARVER_SIZE, fill: FARVER_FILL, ...override })
    console.log(`  ${name.padEnd(18)} → ${name}.webp  ${String(kb((await stat(outPath)).size)).padStart(4)} KB`)
  }
}

// Single game pictures repaired 2026-12-23 from the owner's original renders (art-src/games/): the one-off
// keys that made these folders had eaten a leaf, left a scrap above the car, or kept a green shadow. Each
// lands on the canvas it already had, so nothing in a game changes size. The Math apple had no surviving
// original, so it shares the Alphabet's.
const GAMES_REPAIR = [
  ['alphabet-AE.png', 'alphabet/AE', { size: 640, fill: 1 }],
  ['alphabet-B.png', 'alphabet/B', { size: 640, fill: 1 }],
  ['alphabet-AE.png', 'math/apple', { size: 582, fill: 0.88 }],
  ['english-apple.jpg', 'english/apple', { size: 556, fill: 0.92 }],
  ['english-green.jpg', 'english/green', { size: 556, fill: 0.92 }],
]
async function optimizeGames() {
  for (const [src, rel, box] of GAMES_REPAIR) {
    await greenKeySprite(join(SRC_ROOT, 'games', src), join(ROOT, 'src', 'assets', 'games', `${rel}.webp`), { ...KEY_PART, shadowRatio: 2.2, ...box })
    console.log(`  ${src} → games/${rel}.webp`)
  }
}

// The 12 child-profile avatar portraits.
const optimizeAvatars = () => optimizeGreenBatch('avatars', AVATAR_OUT, { size: AVATAR_SIZE, fill: AVATAR_FILL })

// Re-trim an ALREADY-KEYED WebP (real alpha, no green screen) onto the standard transparent square.
// Used for the 29 reused game subjects — same output shape as greenKeySprite, none of the keying.
//
// `degreen` (opt-in, Natur PRD-03): a reused render with a green-screen SHADOW baked under it (the English
// apple's contact shadow, measured green-excess p50 90 vs its leaf ≤ 50). Below `fromY` (a fraction of
// the height) clear every pixel greener than `clearAbove` and despill the rest above `despillAbove`.
async function retrimSprite(srcPath, outPath, { size, fill, quality = 90, degreen = null }) {
  const { data, info } = await sharp(srcPath).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  const { width: w, height: h, channels: c } = info
  if (degreen) {
    for (let q = Math.floor(h * degreen.fromY) * w; q < w * h; q++) {
      const i = q * c
      const e = data[i + 1] - Math.max(data[i], data[i + 2])
      if (e > degreen.clearAbove) data[i + 3] = 0
      else if (e > degreen.despillAbove) data[i + 1] = Math.max(data[i], data[i + 2])
    }
  }
  let minX = w, minY = h, maxX = -1, maxY = -1
  for (let q = 0; q < w * h; q++) {
    if (data[q * c + 3] <= 24) continue
    const x = q % w
    const y = (q - x) / w
    if (x < minX) minX = x
    if (y < minY) minY = y
    if (x > maxX) maxX = x
    if (y > maxY) maxY = y
  }
  if (maxX < 0) throw new Error(`${srcPath} is fully transparent`)
  const inner = Math.round(size * fill)
  const subject = await sharp(data, { raw: { width: w, height: h, channels: c } })
    .extract({ left: minX, top: minY, width: maxX - minX + 1, height: maxY - minY + 1 })
    .resize({ width: inner, height: inner, fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .png()
    .toBuffer()
  await sharp({ create: { width: size, height: size, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
    .composite([{ input: subject, gravity: 'center' }])
    .webp({ quality, effort: 6 })
    .toFile(outPath)
}

// The 45 Reward Book subjects: key the 16 new renders, re-trim the 29 reused ones.
async function optimizeRewards() {
  await mkdir(REWARD_OUT, { recursive: true })
  const opts = { size: REWARD_SIZE, fill: REWARD_FILL }
  let total = 0
  let keyed = 0
  let reused = 0
  console.log('\n=== rewards ===')

  const srcDir = join(SRC_ROOT, 'rewards')
  const newFiles = existsSync(srcDir)
    ? (await readdir(srcDir)).filter((f) => /\.(png|jpe?g|webp)$/i.test(f))
    : []
  for (const file of newFiles) {
    const id = basename(file, extname(file)).toLowerCase()
    const outPath = join(REWARD_OUT, `${id}.webp`)
    await greenKeySprite(join(srcDir, file), outPath, { ...opts, ...REWARD_KEY_OVERRIDES[id] })
    total += (await stat(outPath)).size
    keyed++
  }

  for (const [id, rel] of Object.entries(REWARD_REUSE)) {
    const src = join(ROOT, 'src', 'assets', 'games', `${rel}.webp`)
    if (!existsSync(src)) {
      console.error(`  ! ${id}: missing reuse source ${rel}.webp`)
      continue
    }
    const outPath = join(REWARD_OUT, `${id}.webp`)
    await retrimSprite(src, outPath, opts)
    total += (await stat(outPath)).size
    reused++
  }

  const count = keyed + reused
  console.log(`  ${String(keyed).padStart(2)} keyed from art-src/rewards/`)
  console.log(`  ${String(reused).padStart(2)} re-trimmed from src/assets/games/`)
  console.log(`  ${String(count).padStart(2)} total   ${kb(total)} KB   (avg ${Math.round(kb(total) / Math.max(1, count))} KB)`)
}

// Door icons (Category restructure PRD-01 D7) — art-src/icons/letters.jpg (green screen, the
// Bogstaver og Ord door: books + clay A/B/Æ) → src/assets/themes/icons/letters.webp, at the five
// section icons' 512² / 0.81 fill. No green in the subject, so the default thresholds hold.
// Professorterning (cube PRD, owner's art 2026-12-26) — art-src/cube/: the tile and the three cards on the green
// screen (no green in any subject), and the playroom in two orientations (opaque).
async function optimizeCube() {
  const srcDir = join(SRC_ROOT, 'cube'), outDir = join(ROOT, 'src', 'assets', 'games', 'cube')
  await mkdir(outDir, { recursive: true })
  console.log('\n=== cube ===')
  const said = async (path) => console.log(`  ${basename(path).padEnd(16)} ${String(kb((await stat(path)).size)).padStart(4)} KB`)
  const tile = join(ROOT, 'src', 'assets', 'themes', 'icons', 'games', 'math.cube.webp')
  await greenKeySprite(join(srcDir, 'icon.webp'), tile, { size: 512, fill: UI_FILL })
  await said(tile)
  for (const id of ['laer', 'fri', 'egen']) {
    const out = join(outDir, `${id}.webp`)
    await greenKeySprite(join(srcDir, `${id}.webp`), out, { size: 512, fill: 0.94, ...CUBE_KEY_OVERRIDES[id] })
    await said(out)
  }
  for (const [id, width] of [['room-wide', 2048], ['room-tall', 1280]]) {
    const out = join(outDir, `${id}.webp`)
    await sharp(join(srcDir, `${id}.webp`)).resize({ width }).webp({ quality: 82, effort: 6 }).toFile(out)
    await said(out)
  }
  for (const out of await cubeNear(srcDir, outDir)) await said(out)
}
// The same room as seen by someone SITTING AT THE TABLE (owner, 2026-12-26: before a far table the cube hung in the
// air like a giant). The table comes up to under the cube: only its front boards are drawn taller, which is also how
// a table looks from above, where the cube is seen from. Never blurred (owner: "the background is fine"). Numbers are pixels in the render: `wall` = left, right, and the line
// where books and pot stand; `table` = a clean piece of the top.
const CUBE_NEAR = [
  { id: 'near-wide', src: 'room-wide', size: [2048, 1440], line: 0.58, wall: [240, 2480, 1240], table: [500, 2200, 1240, 1415],
    // The hanging planet comes to lie against the back button from here: the wall goes over it and its shadow.
    clear: { left: 440, right: 800, down: 620 } },
  { id: 'near-tall', src: 'room-tall', size: [1280, 1707], line: 0.55, wall: [100, 1700, 1980], table: [200, 1350, 1985, 2220] },
]
async function cubeNear(srcDir, outDir) {
  const made = []
  for (const { id, src, size: [W, H], line, wall: [x0, x1, y1], table: [tx0, tx1, ty0, ty1], clear } of CUBE_NEAR) {
    const top = Math.round(H * line), rows = Math.round((top * (x1 - x0)) / W)
    let file = join(srcDir, `${src}.webp`)
    if (clear) {
      const { data, info } = await sharp(file).removeAlpha().raw().toBuffer({ resolveWithObject: true })
      const from = Buffer.from(data), calm = await sharp(file).removeAlpha().blur(6).raw().toBuffer(), at = (x, y, c) => (y * info.width + x) * 3 + c
      // The wall's own colour just left and just right of it, a few rows and columns together, drawn across.
      const near = (x, y, c) => {
        let sum = 0, n = 0
        for (let j = Math.max(0, y - 14); j <= y + 14; j += 2) for (let i = -7; i <= 7; i++) { sum += from[at(x + i, j, c)]; n++ }
        return sum / n
      }
      for (let y = 0; y < clear.down; y++) for (const c of [0, 1, 2]) {
        const l = near(clear.left, y, c), r = near(clear.right, y, c)
        for (let x = clear.left; x <= clear.right; x++) {
          const u = (x - clear.left) / (clear.right - clear.left)
          // Faded out over the last rows, so the patch has no lower edge; the wall's grain comes from the right.
          const k = Math.min(1, (clear.down - y) / 60)
          const g = at(clear.right + 20 + (x - clear.left), y, c), grain = from[g] - calm[g]
          data[at(x, y, c)] = Math.max(0, Math.min(255, Math.round((l + (r - l) * u + grain) * k + from[at(x, y, c)] * (1 - k))))
        }
      }
      file = await sharp(data, { raw: info }).png().toBuffer()
    }
    const wall = await sharp(file).extract({ left: x0, top: y1 - rows, width: x1 - x0, height: rows }).resize(W, top, { fit: 'fill' }).png().toBuffer()
    const table = await sharp(file).extract({ left: tx0, top: ty0, width: tx1 - tx0, height: ty1 - ty0 }).resize(W, H - top, { fit: 'fill' }).png().toBuffer()
    const both = await sharp({ create: { width: W, height: H, channels: 3, background: '#E4D6C1' } }).composite([{ input: wall, left: 0, top: 0 }, { input: table, left: 0, top }]).png().toBuffer()
    // Only the seam between the two pieces of wood is softened, where no thing stands on it.
    const soft = await sharp(both).extract({ left: 0, top: top - 2, width: W, height: 6 }).blur(1.2).png().toBuffer()
    const out = join(outDir, `${id}.webp`)
    await sharp(both).composite([{ input: soft, left: 0, top: top - 2 }]).webp({ quality: 82, effort: 6 }).toFile(out)
    made.push(out)
  }
  return made
}
const CUBE_KEY_OVERRIDES = {
  egen: { keepParts: 0.15 }, // the camera stands beside the cube, not touching it
  fri: { keepParts: 0.05 },
}

async function optimizeDoors() {
  console.log('\n[doors]')
  const srcPath = join(ROOT, 'art-src', 'icons', 'letters.jpg')
  const outPath = join(ROOT, 'src', 'assets', 'themes', 'icons', 'letters.webp')
  await greenKeySprite(srcPath, outPath, { size: 512, fill: UI_FILL })
  console.log(`  ${'letters'.padEnd(14)} → icons/letters.webp  ${String(kb((await stat(outPath)).size)).padStart(4)} KB`)
}

// Natur PRD-01 W4 — Hvor bor dyret?. art-src/natur/<animal id>.webp (green screen, the owner's
// Gemini renders, picked takes named by id), icon-door / icon-dyr, and panels/<habitat>.webp (opaque
// scenery, 2:3). The 14 animals that already ship as reward renders are RE-TRIMMED from the
// highest-resolution approved source — never re-keyed (real alpha, no screen left).
const NATUR_OUT = join(ROOT, 'src', 'assets', 'games', 'natur')
// The tray's active animal is the biggest use (~160 CSS px on an iPad, 2× DPR) — 512 covers it.
const NATUR_SIZE = 512
const NATUR_FILL = 0.88
// Measured green-excess histograms (W4, 2026-12-19): the pike's olive body reaches ~30 and the door
// icon's leaf ~50, both far under the screen's 240+, so the thresholds go into that valley. Everything
// else measured ≤ 3% of subject pixels above the default `faint` (edge halo only) — defaults hold.
const NATUR_KEY_OVERRIDES = {
  gedde: { vivid: 150, faint: 60, despill: 50 },
  'icon-door': { vivid: 150, faint: 90, despill: 80, darkScreenMax: 9 },
}
const NATUR_REUSE = {
  // animal id → the approved, already-keyed source (the biggest one that exists)
  raev: 'games/ordleg/raev', ko: 'games/english/cow', gris: 'games/english/pig', hest: 'games/english/horse',
  hval: 'games/farver/whale', ulv: 'games/ordleg/ulv', kylling: 'games/farver/chick', haj: 'games/ordleg/haj',
  myre: 'rewards/sk-myre',
  ugle: 'rewards/sk-ugle', faar: 'rewards/dyr-faar', hoene: 'rewards/sk-hoene', delfin: 'rewards/hav-delfin',
  // sael + svane are NOT reused any more: both stickers were cut at a waterline (ragged bottoms on the
  // cream tray) — own whole-body renders since batch K, 2026-12-19.
  blaeksprutte: 'rewards/hav-blaeksprutte', krabbe: 'rewards/hav-krabbe',
  // musling is NOT reused: the reward sticker is a spiral shell, and the game says a blue mussel sits on
  // the stones — its own render, art-src/natur/musling.webp (owner 2026-12-19).
}
async function optimizeNatur() {
  const srcDir = join(SRC_ROOT, 'natur')
  if (!existsSync(srcDir)) {
    console.error('! no art-src/natur — skipping')
    return
  }
  await mkdir(join(NATUR_OUT, 'panels'), { recursive: true })
  console.log('\n=== natur ===')
  const files = (await readdir(srcDir)).filter((f) => /\.(png|jpe?g|webp)$/i.test(f))
  for (const file of files) {
    const id = basename(file, extname(file)).toLowerCase()
    const override = NATUR_KEY_OVERRIDES[id]
    let outPath
    if (id === 'icon-door') outPath = join(ROOT, 'src', 'assets', 'themes', 'icons', 'natur.webp')
    else if (id === 'icon-dyr') outPath = join(ROOT, 'src', 'assets', 'themes', 'icons', 'games', 'natur.dyr.webp')
    else outPath = join(NATUR_OUT, `${id}.webp`)
    const icon = id.startsWith('icon-')
    await greenKeySprite(join(srcDir, file), outPath, icon ? { size: 512, fill: UI_FILL, ...override } : { size: NATUR_SIZE, fill: NATUR_FILL, ...override })
    console.log(`  ${id.padEnd(14)} → ${basename(outPath)}  ${String(kb((await stat(outPath)).size)).padStart(4)} KB${override ? ' [override]' : ''}`)
  }
  for (const [id, rel] of Object.entries(NATUR_REUSE)) {
    const src = join(ROOT, 'src', 'assets', `${rel}.webp`)
    if (!existsSync(src)) throw new Error(`natur reuse ${id}: missing ${rel}.webp`)
    const outPath = join(NATUR_OUT, `${id}.webp`)
    await retrimSprite(src, outPath, { size: NATUR_SIZE, fill: NATUR_FILL })
    console.log(`  ${id.padEnd(14)} → ${id}.webp  ${String(kb((await stat(outPath)).size)).padStart(4)} KB [re-trimmed from ${rel}]`)
  }
  // Panels: opaque scenery, kept at the render's own size (no upscale), plain WebP.
  for (const file of (await readdir(join(srcDir, 'panels'))).filter((f) => /\.(png|jpe?g|webp)$/i.test(f))) {
    const id = basename(file, extname(file)).toLowerCase()
    const outPath = join(NATUR_OUT, 'panels', `${id}.webp`)
    await sharp(join(srcDir, 'panels', file)).webp({ quality: 84, effort: 6 }).toFile(outPath)
    console.log(`  panel ${id.padEnd(8)} → panels/${id}.webp  ${String(kb((await stat(outPath)).size)).padStart(4)} KB`)
  }
}

// Natur PRD-02 — Sorter affaldet, Årstidstræet, Fra æg til frø. art-src/natur02/<group>/<id>.webp
// (green screen, the owner's Gemini renders of 2026-12-19, named by id), trees/ (opaque 2:3 season
// cards, like PRD-01's panels) and icons/. Out to src/assets/games/natur/<group>/ — SUBDIRECTORIES, so
// PRD-01's flat animal glob and its no-orphan guard never see them.
const NATUR02_GROUPS = ['affald', 'aarstid', 'livet']
// Measured green-excess histograms (2026-12-19, subject pixels = not screen, not darkened screen):
// GREEN subjects sit at p50 ~30–55 / p95 ~40–95 against a screen at 240+, so grow and despill go
// above them (the leaf/frog window), and `darkScreenMax` takes the darkened-screen contact shadow.
// Everything else measured ≤ 7% "green" at p50 ~70–80 = edge halo and shadow spill → defaults; the
// tin can and the clear tray reflect the screen (p50 ~25) and SHOULD despill to grey.
const NATUR02_GREEN = { vivid: 150, faint: 72, despill: 80, darkScreenMax: 9 }
const NATUR02_KEY_OVERRIDES = {
  'bin-mad': { vivid: 150, faint: 88, despill: 88, darkScreenMax: 9 }, // p99 75: a deep green bin
  'bin-glas': NATUR02_GREEN, // mint bin, p95 38
  gulerodstop: NATUR02_GREEN,
  tegneserie: NATUR02_GREEN, // green panels on the cover
  paaskelilje: NATUR02_GREEN,
  knopper: NATUR02_GREEN,
  kornmark: NATUR02_GREEN,
  vintergaek: NATUR02_GREEN,
  'solsikke-spire': NATUR02_GREEN,
  'solsikke-knop': NATUR02_GREEN,
  'solsikke-solsikke': NATUR02_GREEN,
  'icon-affald': NATUR02_GREEN,
  'icon-livet': { ...NATUR02_GREEN, keepParts: 0.15 }, // stages + arrows are separate pieces
  gaes: { keepParts: 0.3 }, // three geese, not touching
}
// Season items and life stages that already exist — the highest-resolution source of each. `key:` =
// a green-screen original (art-src/rewards, keyed with the Reward Book's own override);
// otherwise an already-keyed WebP, RE-TRIMMED, never re-keyed.
const NATUR02_REUSE = {
  aarstid: {
    is: 'games/english/icecream', jordbaer: 'games/farver/strawberry',
    sandslot: 'key:vejr-sandslot', svamp: 'key:natur-svamp', graeskar: 'key:vejr-graeskar', drage: 'key:vejr-drage',
    snemand: 'key:vejr-snemand', sneskovl: 'key:vejr-sneskovl', vanter: 'key:toej-vante', sommerfugl: 'key:sk-sommerfugl',
  },
  livet: {
    'froe-haletudse': 'games/natur/haletudse', 'froe-froe': 'games/natur/froe',
    'sommerfugl-sommerfugl': 'key:sk-sommerfugl',
    'hoene-aeg': 'games/english/egg', 'hoene-kylling': 'games/natur/kylling', 'hoene-hoene': 'games/natur/hoene',
    'mariehoene-mariehoene': 'key:sk-mariehoene',
  },
}
async function optimizeNatur02() {
  const srcRoot = join(SRC_ROOT, 'natur02')
  if (!existsSync(srcRoot)) {
    console.error('! no art-src/natur02 — skipping')
    return
  }
  console.log('\n=== natur02 ===')
  const opts = (id) => ({ size: NATUR_SIZE, fill: NATUR_FILL, ...(NATUR02_KEY_OVERRIDES[id] ?? {}) })
  for (const group of NATUR02_GROUPS) {
    const out = join(NATUR_OUT, group)
    await mkdir(out, { recursive: true })
    const dir = join(srcRoot, group)
    for (const file of existsSync(dir) ? (await readdir(dir)).filter((f) => /\.(png|jpe?g|webp)$/i.test(f)) : []) {
      const id = basename(file, extname(file)).toLowerCase()
      const outPath = join(out, `${id}.webp`)
      await greenKeySprite(join(dir, file), outPath, opts(id))
      console.log(`  ${group}/${id.padEnd(20)} ${String(kb((await stat(outPath)).size)).padStart(4)} KB${NATUR02_KEY_OVERRIDES[id] ? ' [override]' : ''}`)
    }
    for (const [id, rel] of Object.entries(NATUR02_REUSE[group] ?? {})) {
      const outPath = join(out, `${id}.webp`)
      if (rel.startsWith('key:')) {
        const src = join(SRC_ROOT, 'rewards', `${rel.slice(4)}.jpg`)
        if (!existsSync(src)) throw new Error(`natur02 reuse ${id}: missing art-src/rewards/${rel.slice(4)}.jpg`)
        await greenKeySprite(src, outPath, { ...REWARD_KEY_OVERRIDES[rel.slice(4)], ...opts(id) })
      } else {
        const src = join(ROOT, 'src', 'assets', `${rel}.webp`)
        if (!existsSync(src)) throw new Error(`natur02 reuse ${id}: missing ${rel}.webp`)
        await retrimSprite(src, outPath, { size: NATUR_SIZE, fill: NATUR_FILL })
      }
      console.log(`  ${group}/${id.padEnd(20)} ${String(kb((await stat(outPath)).size)).padStart(4)} KB [reuse ${rel}]`)
    }
  }
  // Season tree cards: opaque scenery at the render's own size (no upscale), plain WebP.
  await mkdir(join(NATUR_OUT, 'trees'), { recursive: true })
  for (const file of (await readdir(join(srcRoot, 'trees'))).filter((f) => /\.(png|jpe?g|webp)$/i.test(f))) {
    const id = basename(file, extname(file)).toLowerCase()
    const outPath = join(NATUR_OUT, 'trees', `${id}.webp`)
    await sharp(join(srcRoot, 'trees', file)).webp({ quality: 84, effort: 6 }).toFile(outPath)
    console.log(`  trees/${id.padEnd(16)} ${String(kb((await stat(outPath)).size)).padStart(4)} KB`)
  }
  // The three game tiles (`<section>.<tile id>`, gameIcons.test.ts). icon-livet-alt is a spare take.
  for (const [id, key] of [['icon-affald', 'affald'], ['icon-aarstid', 'aarstid'], ['icon-livet', 'livet']]) {
    const outPath = join(ROOT, 'src', 'assets', 'themes', 'icons', 'games', `natur.${key}.webp`)
    await greenKeySprite(join(srcRoot, 'icons', `${id}.webp`), outPath, { size: 512, fill: UI_FILL, ...(NATUR02_KEY_OVERRIDES[id] ?? {}) })
    console.log(`  icon natur.${key.padEnd(10)} ${String(kb((await stat(outPath)).size)).padStart(4)} KB`)
  }
}

// Natur PRD-03 — Synker eller flyder?, Let eller tung. art-src/natur03/<game>/<id>.webp (green screen,
// the owner's renders of 2026-12-20, `natur-03-art-prompts.md` part 6), parts/ (the seesaw in two
// pieces + the plinths, kept in their OWN aspect — a plank in a square would be 28 px tall) and icons/.
// Out to src/assets/games/natur/<game>/ and natur/forsoeg/ — subdirectories (PRD-01's flat glob).
const NATUR03_GAMES = ['flyder', 'vaegt']
// Green subjects (W0 brief part 6): the melon's rind and the orange's leaf sit in the leaf window.
const NATUR03_KEY_OVERRIDES = {
  vandmelon: NATUR02_GREEN,
  appelsin: NATUR02_GREEN,
  // The Reward Book's own leaf override (the default key turns this leaf into a black streak).
  blad: REWARD_KEY_OVERRIDES['natur-blad'],
}
// Reused renders with a baked green shadow (see retrimSprite's `degreen`). None now: the English apple,
// the only one, was re-keyed without its shadow (2026-12-23).
const NATUR03_DEGREEN = {}
const NATUR03_REUSE = {
  flyder: {
    blad: 'key:natur-blad', badebold: 'games/natur/aarstid/badebold', aeble: 'games/english/apple',
    noegle: 'games/english/key', ske: 'key:hj-ske', aeg: 'games/english/egg',
  },
  vaegt: {
    blad: 'key:natur-blad', badebold: 'games/natur/aarstid/badebold', aeble: 'games/english/apple',
    ballon: 'rewards/leg-ballon', bamse: 'key:leg-bamse', bog: 'games/ordleg/bog', graeskar: 'games/natur/aarstid/graeskar',
  },
}
async function optimizeNatur03() {
  const srcRoot = join(SRC_ROOT, 'natur03')
  if (!existsSync(srcRoot)) {
    console.error('! no art-src/natur03 — skipping')
    return
  }
  console.log('\n=== natur03 ===')
  const opts = (id) => ({ size: NATUR_SIZE, fill: NATUR_FILL, ...(NATUR03_KEY_OVERRIDES[id] ?? {}) })
  for (const game of NATUR03_GAMES) {
    const out = join(NATUR_OUT, game)
    await mkdir(out, { recursive: true })
    const dir = join(srcRoot, game)
    for (const file of (await readdir(dir)).filter((f) => /\.(png|jpe?g|webp)$/i.test(f))) {
      const id = basename(file, extname(file)).toLowerCase()
      const outPath = join(out, `${id}.webp`)
      await greenKeySprite(join(dir, file), outPath, opts(id))
      console.log(`  ${game}/${id.padEnd(16)} ${String(kb((await stat(outPath)).size)).padStart(4)} KB${NATUR03_KEY_OVERRIDES[id] ? ' [override]' : ''}`)
    }
    for (const [id, rel] of Object.entries(NATUR03_REUSE[game])) {
      const outPath = join(out, `${id}.webp`)
      if (rel.startsWith('key:')) {
        const src = join(SRC_ROOT, 'rewards', `${rel.slice(4)}.jpg`)
        if (!existsSync(src)) throw new Error(`natur03 reuse ${id}: missing art-src/rewards/${rel.slice(4)}.jpg`)
        await greenKeySprite(src, outPath, opts(id))
      } else {
        const src = join(ROOT, 'src', 'assets', `${rel}.webp`)
        if (!existsSync(src)) throw new Error(`natur03 reuse ${id}: missing ${rel}.webp`)
        await retrimSprite(src, outPath, { size: NATUR_SIZE, fill: NATUR_FILL, degreen: NATUR03_DEGREEN[id] ?? null })
      }
      console.log(`  ${game}/${id.padEnd(16)} ${String(kb((await stat(outPath)).size)).padStart(4)} KB [reuse ${rel}]`)
    }
  }
  const parts = join(NATUR_OUT, 'forsoeg')
  await mkdir(parts, { recursive: true })
  for (const file of (await readdir(join(srcRoot, 'parts'))).filter((f) => /\.webp$/i.test(f))) {
    const id = basename(file, extname(file)).toLowerCase()
    const outPath = join(parts, `${id}.webp`)
    await greenKeySprite(join(srcRoot, 'parts', file), outPath, { size: 1024, fill: 1, keepAspect: true })
    console.log(`  forsoeg/${id.padEnd(14)} ${String(kb((await stat(outPath)).size)).padStart(4)} KB [own aspect]`)
  }
  // The two game tiles (`<section>.<tile id>`). The -alt files are spare takes (W0 part 6: take 1 wins).
  for (const [id, key] of [['icon-flyder', 'flyder'], ['icon-vaegt', 'vaegt']]) {
    const outPath = join(ROOT, 'src', 'assets', 'themes', 'icons', 'games', `natur.${key}.webp`)
    await greenKeySprite(join(srcRoot, 'icons', `${id}.webp`), outPath, { size: 512, fill: UI_FILL, keepParts: 0.15 })
    console.log(`  icon natur.${key.padEnd(10)} ${String(kb((await stat(outPath)).size)).padStart(4)} KB`)
  }
}

const args = process.argv.slice(2)
const themes = args.length ? args : await readdir(SRC_ROOT)

for (const id of themes) {
  if (id === 'symbols') {
    await optimizeSymbols()
    continue
  }
  if (id === 'ui') {
    await optimizeUi()
    continue
  }
  if (id === 'avatars') {
    await optimizeAvatars()
    continue
  }
  if (id === 'rewards') {
    await optimizeRewards()
    continue
  }
  if (id === 'games') {
    await optimizeGames()
    continue
  }
  if (id === 'farver') {
    await optimizeFarver()
    continue
  }
  if (id === 'krea') {
    await optimizeKrea()
    continue
  }
  if (id === 'cube') {
    await optimizeCube()
    continue
  }
  if (id === 'doors') {
    await optimizeDoors()
    continue
  }
  if (id === 'natur') {
    await optimizeNatur()
    continue
  }
  if (id === 'natur02') {
    await optimizeNatur02()
    continue
  }
  if (id === 'natur03') {
    await optimizeNatur03()
    continue
  }
  if (!(await stat(join(SRC_ROOT, id)).then((s) => s.isDirectory()).catch(() => false))) continue
  await optimizeTheme(id)
}
console.log('\nDone.')
