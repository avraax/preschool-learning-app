// Natur PRD-01 §4.1 / §4.5 — the 7th section's plumbing guards.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { sectionForGameId } from '../services/progressStore.ts'
import { SECTION_IDS } from './progressSchema.ts'
import { DOORS } from './doors.ts'
import { kidThemeTokens } from '../theme/tokens/kidTheme.tokens.ts'
import { dinoThemeTokens } from '../theme/tokens/dino.tokens.ts'
import { oceanThemeTokens } from '../theme/tokens/ocean.tokens.ts'
import { spaceThemeTokens } from '../theme/tokens/space.tokens.ts'
import { jungleThemeTokens } from '../theme/tokens/jungle.tokens.ts'
import { candyThemeTokens } from '../theme/tokens/candy.tokens.ts'

// §7 guard 2. `sectionForGameId` FALLS BACK TO 'alphabet' for an unknown head, silently: with natur
// missing from SECTION_IDS every Natur XP would bloom Alfabetet's world and no test would notice.
test('natur.* XP lands in the natur section, not the silent alphabet fallback', () => {
  assert.ok(SECTION_IDS.includes('natur'))
  assert.equal(SECTION_IDS[SECTION_IDS.length - 1], 'natur', 'append-only: a new section goes last')
  assert.equal(sectionForGameId('natur.dyr'), 'natur')
})

// §4.5: no two front-page doors may read as the same colour on any skin — Engelsk's green is the near
// miss an "earthy" Natur accent would hit. CIE76 ΔE in Lab; ~10 is "clearly a different colour" at a
// glance, and the floor here is double that.
const lab = (hex: string): [number, number, number] => {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
  const lin = c.map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
  const [r, g, b] = lin
  const xyz = [
    (r * 0.4124 + g * 0.3576 + b * 0.1805) / 0.95047,
    r * 0.2126 + g * 0.7152 + b * 0.0722,
    (r * 0.0193 + g * 0.1192 + b * 0.9505) / 1.08883,
  ].map((t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116))
  return [116 * xyz[1] - 16, 500 * (xyz[0] - xyz[1]), 200 * (xyz[1] - xyz[2])]
}
const deltaE = (a: string, b: string) => {
  const [x, y] = [lab(a), lab(b)]
  return Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2])
}
const MIN_DOOR_DELTA_E = 20

test('the Natur accent reads as its own colour beside every other door, on every skin', () => {
  const skins = { kid: kidThemeTokens, dino: dinoThemeTokens, ocean: oceanThemeTokens, space: spaceThemeTokens, jungle: jungleThemeTokens, candy: candyThemeTokens }
  for (const [name, t] of Object.entries(skins)) {
    const natur = t.categories.natur.accent
    for (const d of DOORS.filter((x) => x.id !== 'natur')) {
      const other = t.categories[d.primary as keyof typeof t.categories].accent
      const de = deltaE(natur, other)
      assert.ok(de >= MIN_DOOR_DELTA_E, `${name}: natur ${natur} vs ${d.id} ${other} — ΔE ${de.toFixed(1)}`)
    }
  }
})
