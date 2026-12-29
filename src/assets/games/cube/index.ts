// Professorterning's pictures — the owner's Gemini renders (2026-12-26), made by
// `node scripts/optimize-theme-art.mjs cube` from art-src/cube/. Static imports, so a missing one is a
// BUILD error. The cube in them is cream on purpose: the black one is a protected look (art prompts).
import blomst from './blomst.webp'
import egen from './egen.webp'
import fri from './fri.webp'
import gulkanter from './gulkanter.webp'
import gulkors from './gulkors.webp'
import hjoerner from './hjoerner.webp'
import kors from './kors.webp'
import laer from './laer.webp'
import loest from './loest.webp'
import mangler from './mangler.webp'
import midte from './midte.webp'
import nearTall from './near-tall.webp'
import nearWide from './near-wide.webp'
import plads from './plads.webp'
import roomTall from './room-tall.webp'
import roomWide from './room-wide.webp'
import sidste from './sidste.webp'

export const CUBE_PART_ART = { laer, fri, egen } as const
/** How the cube looks when a step is done. What does not matter yet is grey. */
export const CUBE_STEP_ART = { blomst, kors, hjoerner, midte, gulkors, gulkanter, plads, sidste } as const
/** A child holding a cube up to the camera, and a cube that is whole. */
export const CUBE_MISSING = mangler
export const CUBE_SOLVED = loest
export const CUBE_ROOM = { wide: roomWide, tall: roomTall } as const
/** The same room for someone sitting at the table: the cube stands on it. */
export const CUBE_NEAR = { wide: nearWide, tall: nearTall } as const
