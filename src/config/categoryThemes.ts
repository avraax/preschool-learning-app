// Centralized theme configuration for all learning categories.
//
// Section *colors* (gradient/accent/border/hoverBorder) are now THEME TOKENS — they live in
// `src/theme/tokens/*` and are read here from the active skin. Only the *content/config* (name,
// description, and the games[] list with routes/titles/per-game button gradients) lives in this
// file. A reskin remaps colors; it never touches this content.
//
// A game's PICTURE is neither: it is theme-constant baked art in `src/assets/themes/icons/games/`,
// keyed `<section>.<game.id>`. De-emoji PRD-01 W4 deleted the `Game.emoji` fallback once every one
// of the 24 keys was confirmed to resolve — `gameIcons.test.ts` keeps that true.

import type { ThemeTokens } from '../theme/tokens/types'
import { getActiveTokens } from '../theme/tokens/activeTokens.ts'
import { kidThemeTokens } from '../theme/tokens/kidTheme.tokens.ts'
import { onTileColor } from '../theme/tokens/helpers.ts'
import { sectionOfGame, tileIdOfGame } from './doors.ts'

export interface Game {
  id: string
  title: string
  route: string
  gradient: string
}

export interface CategoryTheme {
  id: string
  name: string
  gradient: string
  accentColor: string
  onCardColor: string      // AA-guaranteed label colour for text on frosted cards/menus (7.5:1 vs white)
  onTileColor: string      // AA label colour for accent text/glyphs on the WHITE tile/card surface (4.5:1 vs white)
  tileSurface: string      // section-tinted idle answer-tile surface
  borderColor: string
  hoverBorderColor: string
  description: string
  games: Game[]
}

// Content/config only — colors come from theme tokens (merged in below).
interface CategoryContent {
  name: string
  description: string
  games: Game[]
}

type CategoryId = keyof ThemeTokens['categories']

const categoryContent: Record<CategoryId, CategoryContent> = {
  alphabet: {
    name: 'Alfabetet',
    description: 'Lær det danske alfabet fra A til Å med sjove spil og quiz',
    games: [
      {
        id: 'learn',
        title: 'Lær alfabetet',
        route: '/alphabet/learn',
        gradient: 'linear-gradient(135deg, #64B5F6 0%, #42A5F5 100%)'
      },
      {
        id: 'quiz',
        title: 'Bogstavquiz',
        route: '/alphabet/quiz',
        gradient: 'linear-gradient(135deg, #2196F3 0%, #1976D2 100%)'
      },
      // ONE Hukommelse tile (Difficulty PRD-01 W5): the board size follows the Sværhedsgrad level
      // (6 / 10 / 15 pairs). The old second tile was literally titled "Hukommelse 20 (svær)" — the only
      // place a difficulty was ever named in the child-facing UI.
      {
        id: 'memory',
        title: 'Vendespil',
        route: '/learning/memory/letters',
        gradient: 'linear-gradient(135deg, #1976D2 0%, #1565C0 100%)'
      }
    ]
  },
  math: {
    name: 'Tal og regning',
    description: 'Lær tal, optælling og grundlæggende matematik på en sjov måde',
    games: [
      // The MENU order is `doors.ts`, not this list's order.
      {
        id: 'numbers',
        title: 'Lær tal',
        route: '/math/numbers',
        gradient: 'linear-gradient(135deg, #CE93D8 0%, #BA68C8 100%)'
      },
      {
        id: 'counting',
        title: 'Talquiz',
        route: '/math/counting',
        gradient: 'linear-gradient(135deg, #AB47BC 0%, #9C27B0 100%)'
      },
      {
        id: 'addition',
        title: 'Plusopgaver',
        route: '/math/addition',
        gradient: 'linear-gradient(135deg, #9C27B0 0%, #8E24AA 100%)'
      },
      {
        id: 'subtraction',
        title: 'Minusopgaver',
        route: '/math/subtraction',
        gradient: 'linear-gradient(135deg, #9333EA 0%, #7E22CE 100%)'
      },
      {
        id: 'comparison',
        title: 'Sammenlign tal',
        route: '/math/comparison',
        gradient: 'linear-gradient(135deg, #8E24AA 0%, #7B1FA2 100%)'
      },
      {
        id: 'patterns',
        title: 'Hvad mangler?',
        route: '/math/patterns',
        gradient: 'linear-gradient(135deg, #7E57C2 0%, #5E35B1 100%)'
      },
      // ONE Hukommelse tile — see the note on the alphabet section's tile above.
      {
        id: 'memory',
        title: 'Vendespil',
        route: '/learning/memory/numbers',
        gradient: 'linear-gradient(135deg, #7B1FA2 0%, #6A1B9A 100%)'
      },
      {
        id: 'cube',
        title: 'Professorterning',
        route: '/math/terning',
        gradient: 'linear-gradient(135deg, #1976D2 0%, #1565C0 100%)'
      }
    ]
  },
  colors: {
    name: 'Farver',
    description: 'Udforsk farver gennem interaktive spil og kreative aktiviteter',
    games: [
      {
        id: 'laer',
        title: 'Lær farver',
        route: '/farver/laer',
        gradient: 'linear-gradient(135deg, #FF6B6B 0%, #FDE047 35%, #3B82F6 70%, #A855F7 100%)'
      },
      {
        id: 'farvejagt',
        title: 'Farvejagt',
        route: '/farver/jagt',
        gradient: 'linear-gradient(135deg, #FF6B6B 0%, #FF8E53 50%, #FF6B9D 100%)'
      },
      {
        id: 'farvequiz',
        title: 'Hvilken farve?',
        route: '/farver/quiz',
        gradient: 'linear-gradient(135deg, #38BDF8 0%, #818CF8 50%, #F472B6 100%)'
      },
      {
        id: 'ram-farven',
        title: 'Ram farven',
        route: '/farver/ram-farven',
        gradient: 'linear-gradient(135deg, #A855F7 0%, #F97316 50%, #10B981 100%)'
      },
      {
        id: 'nuancer',
        title: 'Nuancer',
        route: '/farver/nuancer',
        gradient: 'linear-gradient(135deg, #BFDBFE 0%, #3B82F6 50%, #1E3A8A 100%)'
      }
    ]
  },
  english: {
    name: 'Engelsk',
    description: 'Lær dine første engelske ord med billeder og lyd',
    games: [
      {
        id: 'listen',
        title: 'Lyt og find',
        route: '/english/listen',
        gradient: 'linear-gradient(135deg, #66BB6A 0%, #43A047 100%)'
      },
      {
        id: 'word',
        title: 'Find det engelske ord',
        route: '/english/word',
        gradient: 'linear-gradient(135deg, #4CAF50 0%, #388E3C 100%)'
      },
      {
        id: 'learn',
        title: 'Lær engelsk',
        route: '/english/learn',
        gradient: 'linear-gradient(135deg, #388E3C 0%, #1B5E20 100%)'
      }
    ]
  },
  ordleg: {
    name: 'Ordleg',
    description: 'Læs og stav danske ord',
    games: [
      {
        id: 'read',
        title: 'Læs ordet',
        route: '/ordleg/read',
        gradient: 'linear-gradient(135deg, #4DB6AC 0%, #26A69A 100%)'
      },
      {
        id: 'spelling',
        title: 'Stav ordet',
        route: '/ordleg/spelling',
        gradient: 'linear-gradient(135deg, #26A69A 0%, #00897B 100%)'
      }
    ]
  },
  // Krea PRD-01 + PRD-02 (Perleplade) — released in 1.3.
  krea: {
    name: 'Krea',
    description: 'Tegn, farvelæg og skab',
    games: [
      {
        id: 'draw',
        title: 'Fri tegning',
        route: '/krea/tegn',
        gradient: 'linear-gradient(135deg, #F06292 0%, #D81B60 100%)'
      },
      {
        id: 'guide',
        title: 'Tegn med mig',
        route: '/krea/tegnmedmig',
        gradient: 'linear-gradient(135deg, #BA68C8 0%, #8E24AA 100%)'
      },
      {
        id: 'color',
        title: 'Farvelæg',
        route: '/krea/farvelaeg',
        gradient: 'linear-gradient(135deg, #FFB74D 0%, #F57C00 100%)'
      },
      {
        id: 'beads',
        title: 'Perleplade',
        route: '/krea/perler',
        gradient: 'linear-gradient(135deg, #4FC3F7 0%, #0288D1 100%)'
      },
      // Krea PRD-03 — released in 1.3.1.
      {
        id: 'blocks',
        title: 'Byggeklodser',
        route: '/krea/klodser',
        gradient: 'linear-gradient(135deg, #81C784 0%, #388E3C 100%)'
      }
    ]
  },
  // Natur PRD-01 — the 5th door, shown everywhere.
  natur: {
    name: 'Natur og videnskab',
    description: 'Dyr, planter, vejr og små forsøg',
    games: [
      {
        id: 'dyr',
        title: 'Hvor bor dyret?',
        route: '/natur/dyr',
        gradient: 'linear-gradient(135deg, #A1887F 0%, #795548 100%)'
      },
      {
        id: 'livet',
        title: 'Fra æg til frø',
        route: '/natur/livet',
        gradient: 'linear-gradient(135deg, #AED581 0%, #558B2F 100%)'
      },
      {
        id: 'aarstid',
        title: 'Årstidstræet',
        route: '/natur/aarstider',
        gradient: 'linear-gradient(135deg, #FFB74D 0%, #E65100 100%)'
      },
      // Natur PRD-03 — the experiments, before affald (PRD-03 §3 menu order).
      {
        id: 'flyder',
        title: 'Synker eller flyder?',
        route: '/natur/flyder',
        gradient: 'linear-gradient(135deg, #4FC3F7 0%, #0277BD 100%)'
      },
      {
        id: 'vaegt',
        title: 'Let eller tung',
        route: '/natur/vaegt',
        gradient: 'linear-gradient(135deg, #FFD54F 0%, #F57F17 100%)'
      },
      // Natur PRD-02. Menu order (PRD-01 D1): dyr · livet · aarstid · … · affald LAST.
      {
        id: 'affald',
        title: 'Sorter affaldet',
        route: '/natur/affald',
        gradient: 'linear-gradient(135deg, #81C784 0%, #2E7D32 100%)'
      }
    ]
  }
}

// COLOUR ALIASES for the four-door front page (Category restructure PRD-01 A3): with four doors, a
// section that shares a door wears its door's PRIMARY section's colours (Ordleg → Alfabetet's, Krea →
// Farver's), so a door reads as one place from its menu into every one of its games. CONTENT never
// aliases — names and game lists stay the section's own. Registered once at startup from `doors.ts`
// (`main.tsx`) rather than read from the gate here, because this module is in the plain-Node test and
// prebake graph and the gate is not. Empty = today's six palettes, which is production until v1.3.
let paletteAlias: Partial<Record<CategoryId, CategoryId>> = {}
export const setCategoryPaletteAlias = (alias: Partial<Record<CategoryId, CategoryId>>): void => {
  paletteAlias = { ...alias }
}

// Merge a category's themeable colors (from tokens) with its content/config.
const toCategoryTheme = (id: CategoryId, tokens: ThemeTokens): CategoryTheme => {
  const palette = tokens.categories[paletteAlias[id] ?? id]
  const content = categoryContent[id]
  return {
    id,
    name: content.name,
    gradient: palette.gradient,
    accentColor: palette.accent,
    onCardColor: palette.onCard,
    // Derived here (not a token) so every skin — incl. the hand-authored kid theme — gets a
    // readable-on-white tile label without touching each token file. See `onTileColor`.
    onTileColor: onTileColor(palette.accent),
    tileSurface: palette.tileSurface,
    borderColor: palette.border,
    hoverBorderColor: palette.hoverBorder,
    description: content.description,
    games: content.games,
  }
}

const categoryIds = Object.keys(categoryContent) as CategoryId[]

// Static map built from the DEFAULT theme — preserves the legacy `categoryThemes.<id>`
// shape for direct property access. Color-bearing fields trace back to the default tokens.
export const categoryThemes: Record<string, CategoryTheme> = Object.fromEntries(
  categoryIds.map((id) => [id, toCategoryTheme(id, kidThemeTokens)])
)

// Helper function to get theme by category — reads the ACTIVE skin so a reskin/switch is
// reflected at call time.
export const getCategoryTheme = (categoryId: string): CategoryTheme => {
  const tokens = getActiveTokens()
  const id = (categoryId in tokens.categories ? categoryId : 'alphabet') as CategoryId
  return toCategoryTheme(id, tokens)
}

/** One tile on a menu: the game AND the section it belongs to (Category restructure PRD-01 T2). A
 *  merged door shows games from two sections, so a tile can never borrow the menu's section to key its
 *  art (`alphabet.read` does not exist — the lookup would silently fall back to the section icon). */
export interface MenuTile {
  gameId: string
  section: CategoryId
  game: Game
}

/** Resolve a door's ordered gameIds (`doors.ts`) to tiles. Throws on an id no section ships. */
export const doorTiles = (gameIds: readonly string[]): MenuTile[] =>
  gameIds.map((gameId) => {
    const section = sectionOfGame(gameId) as CategoryId
    const game = categoryContent[section]?.games.find((g) => g.id === tileIdOfGame(gameId))
    if (!game) throw new Error(`door lists "${gameId}" but no such game ships`)
    return { gameId, section, game }
  })

/** A single section's own tiles, in its own order — the five-section menus production still shows. */
export const sectionTiles = (section: CategoryId): MenuTile[] =>
  categoryContent[section].games.map((game) => ({ gameId: `${section}.${game.id}`, section, game }))

// Helper function to get all theme IDs
export const getCategoryIds = (): string[] => {
  return [...categoryIds]
}
