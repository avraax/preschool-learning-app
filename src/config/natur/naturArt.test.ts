// Natur PRD-01 §7 guard 9 — every animal, habitat and sound has its file, and nothing is orphaned.
// Reads the DIRECTORIES, not the Vite manifest (Node cannot evaluate `import.meta.glob`), the
// `rewardArtCoverage.test.ts` shape.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { ANIMAL_IDS, HABITAT_ORDER } from './habitats.ts'
import { ALL_NATUR_SOUND_CUES } from './naturSounds.ts'

const dir = (rel: string) => new URL(rel, import.meta.url)
const stems = (rel: string, ext: string) =>
  readdirSync(dir(rel)).filter((f) => f.endsWith(ext)).map((f) => f.slice(0, -ext.length)).sort()

test('every animal has its art, and no art is orphaned', () => {
  assert.deepEqual(stems('../../assets/games/natur/', '.webp'), [...ANIMAL_IDS].sort())
})

test('every habitat has its card picture, and no picture is orphaned', () => {
  assert.deepEqual(stems('../../assets/games/natur/panels/', '.webp'), [...HABITAT_ORDER].sort())
})

// The habitat cards stand on the app's own (themed) world; the panorama's sky and six grounds were
// retired with it (owner chose framed cards, 2026-12-19) and must not ship as orphans.
test('no retired panorama art (shared sky, grounds) still ships', () => {
  assert.ok(!stems('../../assets/games/natur/', '.webp').includes('sky'), 'retired sky.webp still ships')
  assert.throws(() => readdirSync(dir('../../assets/games/natur/grounds/')), 'retired grounds/ still ships')
})

test('every Natur sound has a shipped MP3 and a CC0 licence row, and no sound is orphaned', () => {
  const shipped = readdirSync(dir('../../../public/sounds/ui/'))
    .filter((f) => f.startsWith('natur-') && f.endsWith('.mp3'))
    .map((f) => f.slice('natur-'.length, -'.mp3'.length))
    .sort()
  assert.deepEqual(shipped, [...ALL_NATUR_SOUND_CUES].sort())
  const sources = readFileSync(dir('../../../art-src/sfx/SOURCES.md'), 'utf8')
  for (const cue of ALL_NATUR_SOUND_CUES) {
    const row = sources.split('\n').find((l) => l.startsWith(`| \`public/sounds/ui/natur-${cue}.mp3\``))
    assert.ok(row, `natur-${cue}.mp3 has no licence row in SOURCES.md`)
    assert.match(row, /\| CC0 /, `natur-${cue}.mp3 is not recorded as CC0`)
  }
})
