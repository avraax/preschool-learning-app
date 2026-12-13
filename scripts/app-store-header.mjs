// `npm run header:build` — compose the App Store "Header and Search Results" image from the app's own art.
//
// One UNIVERSAL asset: 16:9, 5244x2950, PNG, NO alpha (Apple rejects transparency). Apple crops it two
// ways, so everything that matters sits in the intersection of both crops:
//   product page header  21:9 → the middle 5244x2247 (≈352 px lost top and bottom)
//   search results        3:2 → the middle 4425x2950 (≈410 px lost left and right)
// `--crops` also writes both crops next to the output so they can be eyeballed before uploading.
//
// It is built from shipped art, never new art: the store must show the app the child gets. The world is
// the default skin's (Dinosaurer, `defaultThemeId`), the mascot waves, and five icons float
// in an arc — the four front-page doors plus the Krea easel. If the default skin or a section changes, re-run this and
// `npm run header:upload`. See docs/app-store/listing.md §2.4.
import sharp from 'sharp'

const OUT = 'docs/app-store/header/header-universal.png'
const W = 5244, H = 2950
const WORLD = 'src/assets/themes/dino/'
// 1.3.2: the four front-page doors in home order (letters, math | colours, english), flanking the mascot.
const ICONS = ['letters', 'math', 'colors', 'english'].map((n) => `src/assets/themes/icons/${n}.webp`)

// SAFE is APPLE'S safe area for the universal 5244x2950 asset: 1402x962 at x 1921, y 660 — centred
// horizontally, 334 px ABOVE centre (App Store Connect Help → Creative assets specifications, read
// 2026-12-13). Only one header exists for every device (the API's only placementGroup for
// PRODUCT_PAGE_HEADER_ASSET is DEFAULT_PROFILE, maxCount 1), and an iPhone shows roughly SAFE edge to edge.
// History: 1.3 spread the icons over the full width; 1.3.2 squeezed them into a 2248x902 box derived from
// third-party numbers for the 21:9 header — still 1.6x too wide, so on an iPhone 13 Pro the mascot filled
// the band and the outer icons were clipped (owner, 2026-12-13). Everything that matters sits inside SAFE
// with a margin; the rest is scenery, so the iPad's wider view only adds landscape.
const SAFE = { left: 1921, top: 660, width: 1402, height: 962 }
const ICON = 200
// Two per side: outer low, inner high — a small arc around the dino's head, all inside SAFE.
const ARC = [[2062, 1330], [2292, 920], [2952, 920], [3182, 1330]]
const MASCOT_H = 500, FEET_Y = 1560

const fit = (f) => sharp(f).resize(W, H, { fit: 'cover', kernel: 'lanczos3' }).toBuffer()
const svg = (s) => Buffer.from(s)

// A soft white halo behind each icon so it reads against both the pale sky and the green hills.
const R = ICON * 0.8
const halo = svg(`<svg width="${R * 2}" height="${R * 2}"><defs><radialGradient id="g">
  <stop offset="0" stop-color="#fff" stop-opacity="0.95"/><stop offset="0.55" stop-color="#fff" stop-opacity="0.6"/>
  <stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient></defs>
  <circle cx="${R}" cy="${R}" r="${R}" fill="url(#g)"/></svg>`)

const layers = [{ input: await fit(WORLD + 'scene-near.webp'), left: 0, top: 0 }]
for (let i = 0; i < ICONS.length; i++) {
  const [cx, cy] = ARC[i]
  layers.push({ input: halo, left: Math.round(cx - R), top: Math.round(cy - R) })
  layers.push({ input: await sharp(ICONS[i]).resize(ICON, ICON, { kernel: 'lanczos3' }).toBuffer(), left: cx - ICON / 2, top: cy - ICON / 2 })
}
const mascot = await sharp(WORLD + 'mascot-greet.webp').resize({ height: MASCOT_H, kernel: 'lanczos3' }).toBuffer()
const { width: mw } = await sharp(mascot).metadata()
// SAFE is all sky (the ground sits ~800 px below it and the art cannot be zoomed that far without going
// soft), so the mascot floats with the icons as one haloed cluster instead of standing on a shadow.
const MR = 420
layers.push({ input: await sharp(halo).resize(MR * 2, MR * 2).toBuffer(), left: W / 2 - MR, top: FEET_Y - MASCOT_H / 2 - MR })
layers.push({ input: mascot, left: Math.round(W / 2 - mw / 2), top: FEET_Y - MASCOT_H })

await sharp(await fit(WORLD + 'scene-far.webp')).composite(layers).removeAlpha().png().toFile(OUT)
const m = await sharp(OUT).metadata()
if (m.width !== W || m.height !== H || m.hasAlpha) throw new Error(`bad output ${m.width}x${m.height} alpha=${m.hasAlpha}`)
console.log(`${OUT}  ${m.width}x${m.height}, no alpha`)

if (process.argv.includes('--crops')) {
  await sharp(OUT).extract({ left: 0, top: 352, width: W, height: 2247 }).resize(1600).png().toFile(OUT.replace('.png', '.crop-header-21x9.preview.png'))
  await sharp(OUT).extract({ left: 410, top: 0, width: 4425, height: H }).resize(900).png().toFile(OUT.replace('.png', '.crop-search-3x2.preview.png'))
  // Apple's safe area (SAFE, above) — roughly what an iPhone shows: the mascot and every icon must be whole in it.
  await sharp(OUT).extract(SAFE).resize(1200).png().toFile(OUT.replace('.png', '.crop-iphone-safe.preview.png'))
  console.log('crop previews written next to it (*.preview.png — not committed)')
}
