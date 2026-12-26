// Professorterning's pictures — the owner's Gemini renders (2026-12-26), made by
// `node scripts/optimize-theme-art.mjs cube` from art-src/cube/. Static imports, so a missing one is a
// BUILD error. The cube in them is cream on purpose: the black one is a protected look (art prompts).
import egen from './egen.webp'
import fri from './fri.webp'
import laer from './laer.webp'
import nearTall from './near-tall.webp'
import nearWide from './near-wide.webp'
import roomTall from './room-tall.webp'
import roomWide from './room-wide.webp'

export const CUBE_PART_ART = { laer, fri, egen } as const
export const CUBE_ROOM = { wide: roomWide, tall: roomTall } as const
/** The same room for someone sitting at the table: the cube stands on it. */
export const CUBE_NEAR = { wide: nearWide, tall: nearTall } as const
