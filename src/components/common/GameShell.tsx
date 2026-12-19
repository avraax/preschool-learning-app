import React, { useEffect } from 'react'
import { motion } from 'framer-motion'
import { AppBar, Box, Container, Toolbar, Typography, useMediaQuery } from '@mui/material'
import { useTheme } from '@mui/material/styles'
import GameMotif from './GameMotif'
import Mascot from './Mascot'
import BackButton from './BackButton'
import CelebrationEffect from './CelebrationEffect'
import RewardRing from './RewardRing'
import ProfileChip from './ProfileChip'
import FeedbackButton from './FeedbackButton'
import { getCategoryTheme } from '../../config/categoryThemes'
import { menuRouteFor } from '../../config/doors'
import type { SectionId } from '../../config/progressSchema'
import { fourDoorsShown } from '../../utils/fourDoors'
import { PHONE_LANDSCAPE, PHONE_PORTRAIT } from '../../theme/phoneMedia'
import { mascotBus } from '../../services/mascotBus'
import { useTransitionNav } from '../../hooks/useTransitionNav'
import type { GuideReaction } from './ThemeMascot'

// Shared in-game scaffold (Game-Page Rework + UI/UX Overhaul PRD §5.3). Every game renders its
// body into this: the dimmed world backdrop (GameMotif), a themed header (back / title / reward ring),
// the reactive corner Mascot, and the themed CelebrationEffect.
//
// Layout: when a `promptStage` is supplied the body becomes a top-anchored 3-zone column
// (title → PromptStage slot sized to ~34–42% of the body / ~26–34% phone-landscape → answer zone),
// eliminating the old "dead vertical band". Games with no prompt (learning/memory grids) omit
// `promptStage` and keep the centred, grid-filling behaviour.

interface GameShellProps {
  categoryId: string                 // the game's OWN SectionId ('alphabet' … 'krea') — never its door
  title: string
  // There is NO `backRoute` prop (Category restructure PRD-01 T1). The back arrow goes to the menu the
  // game's section lives in, derived here from `categoryId` through `doors.ts` — with four doors that
  // is the DOOR (Stav Ordet → Bogstaver og Ord), otherwise the section's own menu. Every game used to
  // hard-code its own literal, which would have sent ~20 back arrows to a retired menu.
  // Live cross-game XP indicator (Liveliness PRD-04): the reward ring, on EVERY game. Set false for a
  // rare opt-out. Ticks/pops per task — and nothing else: the crossing flash, the bigger pop and the
  // soft chime are all gone (Endless Play PRD-01 D4), because the ceremony now fires in-game at the
  // seam and is the entire announcement.
  //
  // The static `ProfileBadge` disc that shared this corner is deleted (Corner identity PRD-01 §2.5);
  // since 2026-11-04 the tappable name PILL sits outermost past the ring, exactly as on home and the
  // section menus.
  // There used to be a `score` slot here holding a `ScoreChip` — a pill of one pip per question in the
  // round — and every game passed one. It was a SECOND progress meter inches from the first, with
  // nothing on screen to say that one counts this round and the other counts the whole book; and eight
  // identical pips is past the subitizing limit (4-5), so it invited counting rather than reading.
  // Owner removed it, 2026-08-02; play is endless now, so there is no round for a second meter to
  // count. Do not reintroduce a header SLOT of any kind.
  levelIndicator?: boolean
  guideReaction?: GuideReaction      // 'cheer' on correct, 'think' on wrong (bridged to mascotBus)
  celebration?: { show: boolean; intensity?: 'low' | 'medium' | 'high'; duration?: number; onComplete?: () => void }
  // Framed focal zone (PromptStage). When set, the body uses the anti-void 3-zone layout.
  promptStage?: React.ReactNode
  // Phone-landscape share of the body given to the focal band (the rest goes to the play area).
  // 45 suits a PROMPT-then-ANSWER board: the band has to hold a real subject plus the 48px "Hør igen"
  // pill inside ~320px of body, and the answer row is one row of tiles that grows to fit.
  // A BROWSE passes 30 — its body is a fixed grid (29 letters, 100 numbers, 10 word cards) whose row
  // count cannot shrink, so the band takes only what the grid can spare. Measured: at 45 the second
  // row of Lær Engelsk's cards fell 6px below an unscrollable fold at 667x375.
  phoneStageFlex?: number
  // Hide the corner companion on screens whose play area fills the viewport (learning/memory/
  // color grids), where a bottom-corner mascot would overlap interactive content.
  guide?: boolean
  // Tighter title + paddings for vertically dense games (learning grids, memory, etc.).
  dense?: boolean
  // The game paints its OWN light full-bleed scene (Krea's studio), so the skin's dark-world title
  // treatment (white text) would sit on a cream wall and vanish — measured on Rummet. Light-scene text.
  lightScene?: boolean
  // The title goes INTO the header row (as on a phone in landscape) and the body's padding tightens, so
  // the play surface gets that height. For Krea's studio, where the paper wants every pixel (owner,
  // 2026-10-16: "have the paper take up more space").
  inlineTitle?: boolean
  // A game with its own picture grid (Tegn med Mig, Farvelæg, Perleplade) passes this while a piece is
  // open, so the back arrow steps back to that grid first and only the grid's arrow leaves for the menu
  // (owner, 2026-10-17). A step inside the page, not a route — the menu route is still derived above.
  onBackWithin?: () => void
  // The game draws scenery that runs off the LEFT screen edge (Fyld Båden's pier). The body then does
  // not clip at its own box — whose edge is the safe-area inset + padding, 47px+ into an iPhone in
  // landscape (owner 2026-11-05, PWWCX) — but at the shell's, which is the screen.
  bleedLeft?: boolean
  // The game's own surface fills the WHOLE screen and the header floats over it (Byggeklodser, owner
  // 2026-11-06: "the building area fullscreen and elements layered on top"). No title is drawn, and the
  // header's empty middle lets touches through to the game; only its own controls catch them.
  fullBleed?: boolean
  children: React.ReactNode
}

const GameShell: React.FC<GameShellProps> = ({
  categoryId,
  title,
  levelIndicator = true,
  guideReaction = null,
  celebration,
  promptStage,
  phoneStageFlex = 45,
  guide = true,
  dense = false,
  lightScene = false,
  inlineTitle = false,
  onBackWithin,
  bleedLeft = false,
  fullBleed = false,
  children,
}) => {
  const theme = useTheme()
  const category = getCategoryTheme(categoryId)
  const backRoute = menuRouteFor(categoryId as SectionId, fourDoorsShown())
  const dark = theme.scene.dark && !lightScene
  const immersive = theme.scene.layers.length > 0
  // Phone landscape: play-surface first — the title moves INTO the header row (between back
  // and the ring) so its own row's height goes to the game body instead.
  const phoneLandscape = useMediaQuery(PHONE_LANDSCAPE.replace('@media ', ''))
  // …but NEVER in phone portrait: back (44) + ring and pill (~150) leave no room for a title that is
  // centred on the SCREEN, and centred-in-the-gap reads as "a tad to the left" (owner 2026-11-05) —
  // measured at 390×844 the inline title ran 22px under the ring. There it takes a compact row below.
  const phonePortrait = useMediaQuery(PHONE_PORTRAIT.replace('@media ', ''))
  const titleInHeader = phoneLandscape || (inlineTitle && !phonePortrait)
  const compactTitleRow = inlineTitle && phonePortrait
  const { navigateWithTransition } = useTransitionNav()

  // Bridge the legacy `guideReaction` prop onto the mascot bus so EVERY game that already reports
  // cheer/think gets a reactive mascot with no per-file wiring. Richer events (streak/round/hint/
  // sticker) are emitted directly by games that opt in.
  useEffect(() => {
    if (guideReaction === 'cheer') mascotBus.emit('correct')
    else if (guideReaction === 'think') mascotBus.emit('wrong')
  }, [guideReaction])

  return (
    <Box
      // The game's name as data, for probes: a `fullBleed` game draws no title (owner 2026-11-06), so the
      // sweep's "this route shows its own Danish title" check reads this instead of the screen text.
      data-game-name={title}
      sx={{
        position: 'relative',
        isolation: 'isolate', // lets GameMotif's z-index:-1 backdrop sit above the gradient base
        height: '100dvh',
        overflow: 'hidden',
        display: 'flex',
        flexDirection: 'column',
        paddingTop: 'calc(env(safe-area-inset-top) + 8px)',
        paddingLeft: 'env(safe-area-inset-left)',
        paddingRight: 'env(safe-area-inset-right)',
        background: immersive ? 'transparent' : category.gradient,
      }}
    >
      {/* Calm in-game backdrop for FLAT skins (CSS accent). Immersive skins get their dimmed
          world from the persistent layer, so GameMotif renders nothing there. */}
      <GameMotif categoryId={categoryId} />

      {/* Header: back (left) + the reward ring (right). The themed title sits below, centred. */}
      <AppBar
        position="static"
        color="transparent"
        elevation={0}
        data-game-header
        sx={fullBleed ? { position: 'relative', zIndex: 2, pointerEvents: 'none', '& .MuiToolbar-root > *': { pointerEvents: 'auto' } } : undefined}
      >
        <Toolbar
          sx={{
            // THREE equal-sided columns, not `space-between`: the right cluster (ring + pill) is wider
            // than the back button, so a flex middle item sat left of the screen's centre (owner
            // 2026-11-05: "the title is a tad to the left"). `1fr auto 1fr` puts the inline title on
            // the true centre whatever the two sides hold; it still ellipsises when space runs out.
            display: 'grid',
            gridTemplateColumns: '1fr minmax(0, auto) 1fr',
            alignItems: 'center',
            py: inlineTitle ? 1 : 2,
            [PHONE_LANDSCAPE]: { py: 0.25, minHeight: '48px !important' },
          }}
        >
          {/* Left: the shared animated back button (reverses the themed wipe, PRD-02 §8). */}
          <Box sx={{ gridColumn: 1, justifySelf: 'start', display: 'flex', alignItems: 'center' }}>
            <BackButton to={backRoute} variant="game" onBack={onBackWithin} />
          </Box>

          {titleInHeader && !fullBleed && (
            <Typography
              data-game-title
              sx={{
                gridColumn: 2,
                justifySelf: 'center',
                textAlign: 'center',
                fontFamily: theme.titleFontFamily,
                fontWeight: 700,
                fontSize: phoneLandscape ? '1rem' : 'clamp(1.2rem, 3vmin, 1.6rem)',
                // Title on the scene: white on dark worlds, the readable-on-white accent on light
                // worlds (a light section accent — Havet yellow etc. — was washed out). See onTileColor.
                color: dark ? '#FFFFFF' : category.onTileColor,
                textShadow: dark
                  ? '0 0 16px rgba(120,170,255,0.55), 0 2px 8px rgba(0,0,0,0.5)'
                  : `1px 1px 2px ${category.accentColor}33`,
                minWidth: 0,
                px: 1,
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              }}
            >
              {title}
            </Typography>
          )}

          {/* Right cluster: the live cross-game reward ring (Liveliness PRD-04) with the child's own
              book at its centre, then the name pill — the same pair as home and the menus. It reads
              the shared store so it keeps climbing across games; phone-landscape gets a smaller,
              flyer-less variant so it never fights the inline title row. The old static
              `ProfileBadge` (a dead disc) stays deleted; the pill is a tappable PILL, never a disc.

              The ring is a door to Min Bog HERE TOO (owner, 2026-08-03: "clickable and work on all
              pages"). It used to be pure status in games, on the reasoning that a stray tap mid-play
              must do nothing — but the shared back button sits ~40px away in this same header and
              already leaves the game on a stray tap, so that protection was never real. Leaving
              mid-round abandons the round; the per-task XP is already banked, so nothing earned is
              lost. */}
          {/* The name pill rides OUTERMOST, past the ring — the same corner, order and 28px gap as the
              home page and every section menu (owner, 2026-11-04: in game too, "so you can reach
              Indstillinger", and "make it look like the other views"; a first pass put it left by the
              back button and he could not find it). */}
          <Box sx={{ gridColumn: 3, justifySelf: 'end', display: 'flex', alignItems: 'center', gap: 3.5, flex: '0 0 auto', minWidth: 0, [PHONE_LANDSCAPE]: { gap: 2.5 }, [PHONE_PORTRAIT]: { gap: 1.75 } }}>
            {levelIndicator && (
              <RewardRing
                compact={phoneLandscape}
                size={phoneLandscape ? 34 : 46}
                onTap={() => navigateWithTransition('/album')}
                ariaLabel="Min Bog"
              />
            )}
            <ProfileChip
              dark={dark}
              size={phoneLandscape ? 26 : 32}
              sx={phoneLandscape ? { minHeight: 40, maxWidth: 120, py: 0.25 } : undefined}
            />
            {/* "Send feedback" rides outermost, past the pill (Feedback Door PRD-01 §2.3). */}
            <FeedbackButton size={phoneLandscape ? 22 : 26} />
          </Box>
        </Toolbar>
      </AppBar>

      <Container
        maxWidth="lg"
        sx={{
          flex: 1,
          display: 'flex',
          flexDirection: 'column',
          py: inlineTitle ? { xs: 0.5, md: 1 } : dense ? { xs: 1, md: 2 } : { xs: 2, md: 3 },
          ...(inlineTitle ? { px: { xs: 1.5, md: 1.5 } } : {}),
          // The shell (overflow hidden, edge = the screen's) still clips a bleeding game.
          overflow: bleedLeft ? 'visible' : 'hidden',
          [PHONE_LANDSCAPE]: { py: 0.5 },
        }}
      >
        {/* Themed title (dark worlds → light text + glow; light → accent + soft shadow).
            Phone landscape renders it inline in the toolbar instead — no title row at all. */}
        {!titleInHeader && !fullBleed && (
          <Box
            sx={{
              textAlign: 'center',
              mb: compactTitleRow ? 0.5 : promptStage ? { xs: 1, md: 1.5 } : dense ? { xs: 1, md: 1.5 } : { xs: 2, md: 3 },
              flex: '0 0 auto',
            }}
          >
            <motion.div
              initial={{ opacity: 0, y: -20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5 }}
            >
              <Typography
                variant="h3"
                data-game-title
                sx={{
                  fontFamily: theme.titleFontFamily,
                  // White on dark worlds, readable-on-white accent on light worlds (see onTileColor).
                  color: dark ? '#FFFFFF' : category.onTileColor,
                  fontWeight: 700,
                  fontSize: compactTitleRow ? '1.2rem' : { xs: '1.6rem', md: '2.1rem' },
                  lineHeight: compactTitleRow ? 1.2 : undefined,
                  textShadow: dark
                    ? '0 0 16px rgba(120,170,255,0.55), 0 2px 8px rgba(0,0,0,0.5)'
                    : `1px 1px 2px ${category.accentColor}33`,
                }}
              >
                {title}
              </Typography>
            </motion.div>
          </Box>
        )}

        {/* Per-game body. With a PromptStage: top-anchored 3-zone column (stage sized to a fixed
            fraction so no game floats in a void). Without: centred, grid-filling (learning/memory). */}
        {promptStage ? (
          <Box data-game-body sx={{ flex: 1, display: 'flex', flexDirection: 'column', minHeight: 0 }}>
            <Box
              sx={{
                // Phone landscape defaults to 45, not the old 30. The body is only ~320px tall there,
                // so a 30% band left ~95px for the whole focal zone — 48px of it the "Hør igen" pill —
                // and the prompt art (a clamp-sized <img>, which never shrinks) painted UP into the
                // header and DOWN across the pill, while the answer zone kept 223px to seat one 84px
                // row of tiles. The answer-tile heights in `answerGrid.ts` grow with the rest of it.
                // Browses pass 30 (see `phoneStageFlex`). Measured at 844×390, 932×430 and 667×375.
                flex: phoneLandscape ? `${phoneStageFlex} 1 0` : '40 1 0',
                minHeight: 0,
                display: 'flex',
                mb: { xs: 1, md: 1.5 },
                [PHONE_LANDSCAPE]: { mb: 0.5 },
              }}
            >
              {promptStage}
            </Box>
            <Box sx={{ flex: phoneLandscape ? `${100 - phoneStageFlex} 1 0` : '60 1 0', minHeight: 0, display: 'flex', flexDirection: 'column' }}>
              {children}
            </Box>
          </Box>
        ) : (
          <Box data-game-body sx={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', minHeight: 0 }}>
            {children}
          </Box>
        )}
      </Container>

      {/* Reactive corner mascot (bus-driven). Omitted where it would overlap a full-viewport grid. */}
      {guide && <Mascot />}

      {celebration && (
        <CelebrationEffect
          show={celebration.show}
          intensity={celebration.intensity}
          duration={celebration.duration}
          onComplete={celebration.onComplete}
        />
      )}
    </Box>
  )
}

export default GameShell
