// Hvor bor dyret? art (Natur PRD-01 W4): one soft-3D WebP per animal id (`config/natur/habitats.ts`),
// keyed by `scripts/optimize-theme-art.mjs natur` — 17 new renders + 14 re-trimmed reward subjects —
// and one opaque 2:3 panel per habitat under `panels/`. Every animal renders its art unconditionally:
// there is no glyph fallback, and `naturArt.test.ts` fails the build if a file goes missing.
const animals = import.meta.glob('./*.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>
const panels = import.meta.glob('./panels/*.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>

const byStem = (mods: Record<string, string>): Record<string, string> =>
  Object.fromEntries(Object.entries(mods).map(([p, url]) => [p.split('/').pop()!.replace(/\.webp$/i, ''), url]))

/** animal id → WebP URL */
export const naturAnimalArt: Record<string, string> = byStem(animals)
/** habitat id → panel WebP URL */
export const naturPanelArt: Record<string, string> = byStem(panels)
