// The four-door front page's WIRING, guarded as SOURCE (Category restructure PRD-01 §7).
//
// `doors.test.ts` proves the map is right; it cannot see whether the components USE it
// (game-development.md, "a config/data test cannot see whether the component uses the config"). These
// read the .tsx files as text, comments stripped, so a prose mention can never satisfy an assertion.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const SRC = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

const strip = (code: string): string =>
  code.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/(^|[^:])\/\/.*$/gm, '$1')
const codeOf = (rel: string): string => strip(readFileSync(path.join(SRC, rel), 'utf8'))

const tsxUnder = (dir: string): string[] =>
  readdirSync(path.join(SRC, dir)).flatMap((name) => {
    const rel = path.join(dir, name)
    if (statSync(path.join(SRC, rel)).isDirectory()) return tsxUnder(rel)
    return name.endsWith('.tsx') ? [rel] : []
  })

// T1: ~20 games used to hard-code their back route, so merging two menus would have sent Stav Ordet's
// and every Krea game's back arrow to a retired menu (a double hop on staging, a bounce home on prod).
test('no game hard-codes a back route — GameShell derives it from the game\'s section', () => {
  const offenders = tsxUnder('components').filter((f) => /\bback(Route|Path)\s*[=:]/.test(codeOf(f)) && !f.endsWith('GameShell.tsx'))
  assert.deepEqual(offenders, [], `hard-coded back route in: ${offenders.join(', ')}`)
  const shell = codeOf('components/common/GameShell.tsx')
  assert.match(shell, /const backRoute = menuRouteFor\(categoryId as SectionId, fourDoorsShown\(\)\)/)
  assert.match(shell, /<BackButton to=\{backRoute\}/)
  assert.ok(!/backRoute\s*[?]?:\s*string/.test(shell), 'GameShell grew a backRoute prop again')
})

// T2: in a merged door the MENU's section is not the TILE's — keying art by the menu's would silently
// hand every Ordleg/Krea tile the section icon (the `??` fallback), with every icon file still present.
test('menu tile art is keyed by each tile\'s own gameId/section, never the menu\'s categoryId', () => {
  const menu = codeOf('components/common/GameSelectionLayout.tsx')
  assert.match(menu, /art: gameIconImages\[gameId\]/)
  assert.match(menu, /<GameTileIcon section=\{section\} id=\{game\.id\}/)
  assert.ok(!/gameIconImages\[`\$\{categoryId\}/.test(menu), 'tile art keyed by the menu section again')
  assert.ok(!/GameTileIcon section=\{categoryId\}/.test(menu), 'tile icon keyed by the menu section again')
  // And the door is what decides the tiles, through doors.ts, when the gate is on.
  assert.match(menu, /fourDoorsShown\(\) \? doorAtRoute\(SECTION_MENU_ROUTE\[categoryId\]\) : undefined/)
  assert.match(menu, /door \? doorTiles\(door\.games\) : sectionTiles\(categoryId\)/)
})

// A2: the two retired menus redirect to their door under four doors — through the router.
test('the Ordleg and Krea menus redirect to their door when four doors are on', () => {
  for (const [file, section] of [['components/ordleg/OrdlegSelection.tsx', 'ordleg'], ['components/krea/KreaSelection.tsx', 'krea']]) {
    const code = codeOf(file)
    assert.match(code, new RegExp(`fourDoorsShown\\(\\) \\? <Navigate to=\\{menuRouteFor\\('${section}', true\\)\\} replace />`), file)
  }
})

// D10: a door row in Indstillinger must WRITE every member section — the pure rows can be perfect while
// the pane writes only the first.
test('the difficulty pane renders the door rows and fans a change out to every member', () => {
  const pane = codeOf('components/adult/panes/LaeringPane.tsx')
  assert.match(pane, /const ROWS = difficultyRows\(fourDoorsShown\(\), true, naturShown\(\)\)/)
  assert.match(pane, /for \(const section of row\.members\) setDifficulty\(\{ section, level \}\)/)
  assert.match(pane, /const value = rowLevel\(row, per\) \?\? ''/)
  assert.match(codeOf('components/adult/panes/konto/BoernSection.tsx'), /playedLabels\(played, fourDoorsShown\(\)\)/)
})

// D9/T7: the door name is spoken from the COMPLETED hop, only when it came from home.
test('a door speaks its name only on arrival from home, from the transition\'s completed hop', () => {
  const menu = codeOf('components/common/GameSelectionLayout.tsx')
  assert.match(menu, /if \(routeDepth\(lastArrival\.from\) !== 0 \|\| spokenArrival\.current === lastArrival\.id\) return/)
  assert.match(menu, /audio\.speak\(doorName\)/)
  assert.match(menu, /const doorName = door \? doorNameLine\(door\) : null/)
  const provider = codeOf('components/common/transition/TransitionProvider.tsx')
  const reveal = provider.slice(provider.indexOf('const onRevealComplete'), provider.indexOf('const value:'))
  assert.match(reveal, /setLastArrival\(\{ from: fromRef\.current, to: pathnameRef\.current, id: \+\+arrivalSeq\.current \}\)/)
  assert.match(provider, /fromRef\.current = pathnameRef\.current/)
})

// The 1.3 "new" glow (`newThisRelease.ts`): the config can be right while nothing renders it.
test('new games and their doors carry the release glow through to SceneObject', () => {
  const menu = codeOf('components/common/GameSelectionLayout.tsx')
  assert.match(menu, /isNew: showsNewGame\(gameId, newSeen\.opened\(\)\)/)
  // "Remove once opened": both tap paths (seated objects and the flat card grid) record the open.
  assert.match(menu, /newSeen\.markOpened\(gameId\)\s*\n\s*navigateWithTransition\(route\)/)
  assert.equal((menu.match(/openGame\(gameId, game\.route\)/g) ?? []).length, 2, 'both tile paths open through openGame')
  const home = codeOf('components/home/HomePage.tsx')
  assert.match(home, /isNew: isNewDoor\(d\.id\)/)
  assert.match(home, /showsNewDoor\(doorOf\(a\.section\)\.id, newSeen\.opened\(\)\)/)
  const field = codeOf('components/common/scene/SceneObjectField.tsx')
  assert.equal((field.match(/isNew=\{item\.isNew\}/g) ?? []).length, 2, 'both seated and flow objects must pass isNew')
  assert.match(codeOf('components/common/scene/SceneObject.tsx'), /\{isNew && <NewSparkles size=\{newSize\} \/>\}/)
  assert.match(codeOf('components/home/HomePage.tsx'), /newSize="door"/)
  // The owner's pick: one cluster of three WHITE, gold-rimmed stars per size, twinkling through the
  // shared CSS vocabulary (never a JS loop).
  const sparkles = codeOf('components/common/scene/NewSparkles.tsx')
  assert.equal((sparkles.match(/delayS: [\d.]+ \}/g) ?? []).length, 6, 'three stars for door + three for tile')
  assert.match(sparkles, /fill="#FFFFFF" stroke="#F2B600"/)
  assert.match(sparkles, /const twinkle = idleTwinkle\(reduce, \{ delayS \}\)/)
})

// A3: the colour alias is registered once, before the first render, from the same gate as the doors.
test('the door colour alias is registered at startup from the four-door gate', () => {
  const main = codeOf('main.tsx')
  assert.match(main, /setCategoryPaletteAlias\(paletteAliasFor\(fourDoorsShown\(\)\)\)/)
  assert.ok(main.indexOf('setCategoryPaletteAlias(') < main.indexOf('createRoot('), 'alias must be set before render')
})

// Natur PRD-01 §4.3/§4.4: every DISPLAY surface reads the gate, and five doors never orphan a row.
test('home shows the Natur door only through the gate, seats it on the 5-arc, and flows five as 3+2', () => {
  const home = codeOf('components/home/HomePage.tsx')
  assert.match(home, /const NATUR_SHOWN = naturShown\(\)/)
  assert.match(home, /\? doorsFor\(NATUR_SHOWN\)\.map\(/)
  assert.doesNotMatch(home, /\bDOORS\.map\(/, 'home must not read the ungated door list')
  assert.match(home, /homeAnchorsFor\(theme\.scene, FOUR_DOORS, NATUR_SHOWN\)/)
  assert.match(home, /balancedRows\(homeItems\.length, portrait \? \(homeItems\.length === 5 \? 3 : 2\) : 4\)/)
  // "Natur og videnskab" wraps to two lines instead of being cut on a phone (§4.4).
  assert.match(home, /labelWrap: NATUR_SHOWN,/)
})

test('the /natur menu and every /natur/* deep link redirect home when Natur is hidden', () => {
  // `strip` would eat from the `/*` inside the route path "/natur/*" to the next comment's `*/`, so this
  // one strips only JSX comments — the only comment form between the routes.
  const app = readFileSync(path.join(SRC, 'App.tsx'), 'utf8').replace(/\{\/\*[\s\S]*?\*\/\}/g, ' ')
  assert.match(app, /<Route path="\/natur" element=\{naturShown\(\) \? <NaturSelection \/> : <Navigate to="\/" replace \/>\} \/>/)
  assert.match(app, /<Route path="\/natur\/\*" element=\{<Navigate to=\{naturShown\(\) \? '\/natur' : '\/'\} replace \/>\} \/>/)
})
