import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { BLOCK_KINDS, PIECE_TABS, pieceInfo, piecesInTab } from './blockKinds.ts'
import { BLOCK_PIECE_NAME, BLOCK_TAB_NAME, allKreaLines } from '../../../config/kreaPhrases.ts'

// Byggeklodser PRD-04: every piece is complete — a tab, a spoken name, something that draws it — and the
// owner's 2026-11-28 decisions hold. Source greps strip comments first (a rule quoted in a comment must
// never satisfy its own guard).
const strip = (code: string) => code.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`])\/\/.*$/gm, '$1')
const SCENE = strip(readFileSync(new URL('./engine/BlockScene.ts', import.meta.url), 'utf8'))
const MODELS = strip(readFileSync(new URL('./engine/models.ts', import.meta.url), 'utf8'))
const GAME = strip(readFileSync(new URL('../ByggeklodserGame.tsx', import.meta.url), 'utf8'))

test('every piece has a tab, a spoken name (prebaked), and something that draws it', () => {
  for (const k of BLOCK_KINDS) {
    assert.ok((PIECE_TABS as readonly string[]).includes(pieceInfo(k).tab), `${k} has no tab`)
    if (k === 'cube') continue // the cube says its colour
    const name = (BLOCK_PIECE_NAME as Record<string, string>)[k]
    assert.ok(name, `${k} has no spoken name`)
    assert.ok(allKreaLines().includes(name), `${k}'s name "${name}" is not enumerated for the prebake`)
    const drawn = new RegExp(`\\b${k}: \\(\\) =>`).test(MODELS) || new RegExp(`case '${k}'`).test(SCENE) || pieceInfo(k).shape === 'box' || pieceInfo(k).shape === 'tile'
    assert.ok(drawn, `${k} has no model and no layer in the scene`)
  }
  for (const t of PIECE_TABS) assert.ok(allKreaLines().includes(BLOCK_TAB_NAME[t]), `tab ${t} is not spoken`)
})

test('the owner\'s piece decisions: window 2×2, door 2×3, what turns, what takes the colour, what nothing sticks to', () => {
  assert.deepEqual([pieceInfo('window').w, pieceInfo('window').h], [2, 2])
  assert.deepEqual([pieceInfo('door').w, pieceInfo('door').h], [2, 3])
  for (const k of BLOCK_KINDS) {
    const i = pieceInfo(k)
    // "all objects should have the tap for rotate" — all but the cube, the boxes and the flat tiles.
    // (the bridge is the one surface that turns: its rails)
    assert.equal(i.turns, k === 'bridge' || !(i.shape === 'box' || i.shape === 'tile'), `${k}: turns`)
    if (i.shape === 'object' || k === 'fence' || k === 'roof') assert.equal(i.attach, false, `${k}: nothing attaches to it`)
  }
  assert.deepEqual(BLOCK_KINDS.filter((k) => pieceInfo(k).tinted).sort(), ['boat', 'car', 'cube', 'flower', 'roof', 'sunflower', 'tent'])
  assert.deepEqual(BLOCK_KINDS.filter((k) => pieceInfo(k).onWater).sort(), ['boat', 'fish'])
  // No catch-all tab (owner 2026-11-28): every piece belongs somewhere meaningful.
  assert.deepEqual(PIECE_TABS, ['klodser', 'hus', 'underlag', 'natur', 'legeplads', 'dyr', 'folk', 'trafik'])
  // PRD-05: the ground, the plants and the kitchen garden.
  assert.deepEqual(piecesInTab('underlag'), ['grass', 'soil', 'sand', 'snow', 'asphalt', 'paving', 'path', 'stones', 'water', 'bridge', 'grassBlock', 'soilBlock'])
  assert.deepEqual(BLOCK_KINDS.filter((k) => pieceInfo(k).plant), ['appleTree', 'pine', 'bush', 'flower', 'sunflower', 'mushroom', 'carrot', 'cabbage'])
  assert.deepEqual(BLOCK_KINDS.filter((k) => pieceInfo(k).soilOnly), ['carrot', 'cabbage'])
  assert.deepEqual(BLOCK_KINDS.filter((k) => pieceInfo(k).paint).sort(), [...piecesInTab('underlag').filter((k) => pieceInfo(k).shape === 'tile'), 'fence', 'hedge'].sort())
  assert.deepEqual(piecesInTab('legeplads'), ['swing', 'slide', 'sandbox', 'trampoline', 'tent', 'bench', 'lamp'])
  assert.deepEqual(piecesInTab('trafik'), ['car', 'golf', 'tractor', 'bike', 'boat'])
  assert.deepEqual(piecesInTab('dyr'), ['cow', 'pig', 'sheep', 'horse', 'hen', 'dog', 'cat', 'rabbit', 'duck', 'frog', 'fish'])
  assert.deepEqual(piecesInTab('folk'), ['man', 'woman', 'boy', 'girl', 'baby', 'grandma', 'grandpa'])
  assert.deepEqual(piecesInTab('natur'), ['appleTree', 'pine', 'bush', 'hedge', 'flower', 'sunflower', 'mushroom', 'carrot', 'cabbage', 'rock'])
  assert.deepEqual(piecesInTab('hus'), ['wood', 'brick', 'stone', 'metal', 'glass', 'window', 'door', 'roof', 'fence', 'mailbox', 'flag'], 'stairs rested (owner 2026-11-29)')
})

// PRD-04 §4.8: ~30 piece layers, most empty — an empty one must cost no draw and upload nothing.
test('an empty piece layer is hidden and skipped; uploads cover only the instances in use', () => {
  const commit = SCENE.slice(SCENE.indexOf('  commit(): void {'), SCENE.indexOf('class Layer') > 0 ? SCENE.indexOf('\n}\n', SCENE.indexOf('  commit(): void {')) : undefined)
  assert.match(commit, /if \(n === 0 && this\.drawn === 0\) return/)
  assert.match(commit, /this\.mesh\.visible = n > 0/)
  assert.match(commit, /instanceMatrix\.addUpdateRange\(0, Math\.max\(1, n\) \* 16\)/)
})

// PRD-04 §2b: the panel reserves the tallest tab's rows, so a tab switch never resizes it (the build would jump).
test('the tray reserves its rows per orientation, so a tab switch never moves the build', () => {
  const tray = GAME.slice(GAME.indexOf('data-blocks-tray\n'), GAME.indexOf('{tab === \'klodser\''))
  const rows = (s: string) => Number(s)
  const portrait = tray.match(/gridTemplateRows: `repeat\((\d+), \$\{CHIP\}\)`/)
  const landscape = tray.match(/'@media \(orientation: landscape\)': \{[^\n]*gridTemplateRows: `repeat\((\d+),/)
  const phone = tray.match(/\[PHONE_LANDSCAPE\]: \{[^\n]*gridTemplateRows: `repeat\((\d+),/)
  assert.ok(portrait && landscape && phone, 'a reserved row count is missing')
  const need = (cols: number) => Math.max(...PIECE_TABS.map((t) => Math.ceil((t === 'klodser' ? 13 : piecesInTab(t).length) / cols)))
  assert.ok(rows(portrait[1]) >= need(7), 'portrait reserves too few rows')
  assert.ok(rows(landscape[1]) >= need(3), 'landscape reserves too few rows')
  assert.ok(rows(phone[1]) >= need(5), 'phone landscape reserves too few rows')
})
