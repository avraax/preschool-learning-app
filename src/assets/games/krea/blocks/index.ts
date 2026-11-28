// Byggeklodser's flat art (Krea PRD-03 §4.7) — the owner's Gemini renders, cropped and converted by
// `node scripts/optimize-block-art.mjs` from art-src/krea/blocks/. Static imports (not a glob) so a missing
// render is a BUILD error, never a silent hole; `blockArt.test.ts` also checks the files from Node.
//
// Owner, 2026-11-06/07: no painted skies, no wheel, and one plain plate (no theme renders). Owner,
// 2026-11-28: the window is built in code so its glass is see-through — only the door's face remains.
import faceDoor from './face-door.webp'

/** The door's painted face. */
export const BLOCK_FACE_ART = { door: faceDoor }
