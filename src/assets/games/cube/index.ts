// Professorterning's pictures: the eight steps, a child who holds a cube up, a cube that is whole (generated,
// plans/cube/cube-02.art.mjs) and the room (the owner's Gemini renders, 2026-12-26). Made by
// `node scripts/optimize-theme-art.mjs cube` from art-src/cube/. Static imports, so a missing one is a BUILD error.
// The cube in them is cream on purpose: the black one is a protected look.
import blomst from './blomst.webp'
import gulkanter from './gulkanter.webp'
import gulkors from './gulkors.webp'
import hjoerner from './hjoerner.webp'
import kors from './kors.webp'
import lag1 from './lag1.webp'
import loest from './loest.webp'
import mangler from './mangler.webp'
import midte from './midte.webp'
import nearTall from './near-tall.webp'
import nearWide from './near-wide.webp'
import plads from './plads.webp'
import sidste from './sidste.webp'
import vendt from './vendt.webp'

/** How the cube looks when a step is done. What does not matter yet is grey. The last one is worked at upside down, and is shown so. */
export const CUBE_STEP_ART = { blomst, kors, hjoerner, midte, gulkors, gulkanter, plads, sidste: vendt } as const
/** The way in Lær: the lowest layer, the middle one, the whole cube. */
export const CUBE_LAYER_ART = [lag1, midte, sidste] as const
/** A child holding a cube up to the camera, and a cube that is whole. */
export const CUBE_MISSING = mangler
export const CUBE_SOLVED = loest
/** The room, seen by someone sitting at the table. */
export const CUBE_ROOM = { wide: nearWide, tall: nearTall } as const
