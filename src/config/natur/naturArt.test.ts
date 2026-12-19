// Natur PRD-01 §7 guard 9 — every animal, habitat and sound has its file, and nothing is orphaned.
// Reads the DIRECTORIES, not the Vite manifest (Node cannot evaluate `import.meta.glob`), the
// `rewardArtCoverage.test.ts` shape.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { ANIMAL_IDS, HABITAT_ORDER, NATUR_SOUND_CUES } from './habitats.ts'

const dir = (rel: string) => new URL(rel, import.meta.url)
const stems = (rel: string, ext: string) =>
  readdirSync(dir(rel)).filter((f) => f.endsWith(ext)).map((f) => f.slice(0, -ext.length)).sort()

test('every animal has its art, and no art is orphaned', () => {
  // `sky.webp` is the one non-animal file in this folder (the shared sky, Batch J).
  assert.deepEqual(stems('../../assets/games/natur/', '.webp').filter((s) => s !== 'sky'), [...ANIMAL_IDS].sort())
})

// Batch J: the layered panorama is ALL-OR-NOTHING (naturLayered.ts) — a sky without all six grounds, or
// grounds without a sky, would silently fall back to the tall panels. So: all of them, or none.
test('the shared sky and the six grounds ship together, and every ground has a measured horizon', async () => {
  const { NATUR_GROUND_HORIZON, NATUR_HABITAT_IDS } = await import('../../components/natur/dyr/naturLayered.ts')
  const grounds = stems('../../assets/games/natur/grounds/', '.webp')
  const sky = stems('../../assets/games/natur/', '.webp').includes('sky')
  assert.deepEqual(grounds, [...HABITAT_ORDER].sort())
  assert.ok(sky, 'grounds without the shared sky')
  assert.deepEqual([...NATUR_HABITAT_IDS].sort(), [...HABITAT_ORDER].sort())
  for (const h of HABITAT_ORDER) {
    const v = NATUR_GROUND_HORIZON[h]
    assert.ok(v > 0.2 && v < 0.7, `${h}: horizon ${v} is not a plausible measured value`)
  }
})

test('every habitat has its panel, and no panel is orphaned', () => {
  assert.deepEqual(stems('../../assets/games/natur/panels/', '.webp'), [...HABITAT_ORDER].sort())
})

test('every Natur sound has a shipped MP3 and a CC0 licence row, and no sound is orphaned', () => {
  const shipped = readdirSync(dir('../../../public/sounds/ui/'))
    .filter((f) => f.startsWith('natur-') && f.endsWith('.mp3'))
    .map((f) => f.slice('natur-'.length, -'.mp3'.length))
    .sort()
  assert.deepEqual(shipped, [...NATUR_SOUND_CUES].sort())
  const sources = readFileSync(dir('../../../art-src/sfx/SOURCES.md'), 'utf8')
  for (const cue of NATUR_SOUND_CUES) {
    const row = sources.split('\n').find((l) => l.startsWith(`| \`public/sounds/ui/natur-${cue}.mp3\``))
    assert.ok(row, `natur-${cue}.mp3 has no licence row in SOURCES.md`)
    assert.match(row, /\| CC0 /, `natur-${cue}.mp3 is not recorded as CC0`)
  }
})
