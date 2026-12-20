// Every Natur SFX cue, across all Natur games — the ONE list `sfxClient` registers and the coverage
// guard (`naturArt.test.ts`) holds to the shipped `public/sounds/ui/natur-<cue>.mp3` files and their
// CC0 rows in `art-src/sfx/SOURCES.md`. Each game's own list is derived from its data table, so a new
// animal, bin or season can't silently lack a sound. Pure, Node-importable.
import { NATUR_SOUND_CUES } from './habitats.ts'
import { AFFALD_SOUND_CUES } from './affald.ts'
import { AARSTID_SOUND_CUES } from './seasons.ts'
import { LIVET_SOUND_CUES } from './lifeCycles.ts'
import { FLYDER_SOUND_CUES } from './flyder.ts'
import { FORSOEG_SOUND_CUES, VAEGT_SOUND_CUES } from './vaegt.ts'

export const ALL_NATUR_SOUND_CUES: readonly string[] = [
  ...NATUR_SOUND_CUES,
  ...AFFALD_SOUND_CUES,
  ...AARSTID_SOUND_CUES,
  ...LIVET_SOUND_CUES,
  // Natur PRD-03: the experiments' test sounds + the wrong guess's surprise (picked 2026-12-20, by title).
  ...FLYDER_SOUND_CUES,
  ...VAEGT_SOUND_CUES,
  ...FORSOEG_SOUND_CUES,
]
