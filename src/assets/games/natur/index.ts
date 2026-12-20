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

// Natur PRD-02 (`scripts/optimize-theme-art.mjs natur02`): one subdirectory per game, so the flat animal
// glob above never sees them. Coverage: `src/config/natur/natur02Art.test.ts` (no hole, no orphan).
const affald = import.meta.glob('./affald/*.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>
const aarstid = import.meta.glob('./aarstid/*.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>
const livet = import.meta.glob('./livet/*.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>
const trees = import.meta.glob('./trees/*.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>
/** waste item id, and `bin-<fraction>` → WebP URL */
export const naturAffaldArt: Record<string, string> = byStem(affald)
/** season item id → WebP URL */
export const naturAarstidArt: Record<string, string> = byStem(aarstid)
/** life stage id → WebP URL */
export const naturLivetArt: Record<string, string> = byStem(livet)
/** season id → opaque 2:3 tree card WebP URL */
export const naturTreeArt: Record<string, string> = byStem(trees)

// Natur PRD-03 (`scripts/optimize-theme-art.mjs natur03`): the two experiments' objects, and the seesaw +
// plinth parts in their own aspect under `forsoeg/`. Coverage: `src/config/natur/natur03Art.test.ts`.
const flyder = import.meta.glob('./flyder/*.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>
const vaegt = import.meta.glob('./vaegt/*.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>
const forsoeg = import.meta.glob('./forsoeg/*.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>
/** flyder object id → WebP URL */
export const naturFlyderArt: Record<string, string> = byStem(flyder)
/** vægt object id → WebP URL */
export const naturVaegtArt: Record<string, string> = byStem(vaegt)
/** vippe-planke, vippe-stativ, plinth-tung, plinth-orden → WebP URL */
export const naturForsoegArt: Record<string, string> = byStem(forsoeg)
