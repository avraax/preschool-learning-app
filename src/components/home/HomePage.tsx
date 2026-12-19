import React, { useCallback, useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { Container, Card, CardContent, Typography, Box, useMediaQuery } from '@mui/material'
import { useTheme, alpha } from '@mui/material/styles'
import { categoryThemes, getCategoryTheme } from '../../config/categoryThemes'
import { useProgress } from '../../hooks/useProgress'
import { useTransitionNav } from '../../hooks/useTransitionNav'
import { useTransitionContext } from '../common/transition/TransitionProvider'
import { useIdleAttract } from '../../hooks/useIdleAttract'
import { PHONE_ANY, PHONE_LANDSCAPE } from '../../theme/phoneMedia'
import { doorIconImages, sectionIconImages } from '../../assets/themes/icons'
import { homeAnchorsFor } from '../../theme/tokens/helpers'
import { fourDoorsShown } from '../../utils/fourDoors'
import { doorOf, doorsFor } from '../../config/doors'
import { naturShown } from '../../utils/naturShown'
import { balancedRows } from '../../config/menuRows'
import { isNewDoor, showsNewDoor } from '../../config/newThisRelease'
import { newSeen } from '../../services/newSeen'
import type { SceneSectionId } from '../../theme/tokens/types'
import RewardRing from '../common/RewardRing'
import ProfileChip from '../common/ProfileChip'
import FeedbackButton from '../common/FeedbackButton'
import { MASCOT_INK_INSET } from '../common/mascotCorner'
import ThemeMascot from '../common/ThemeMascot'
import LivingCard from '../common/LivingCard'
import SceneObjectField, { type SceneFieldItem } from '../common/scene/SceneObjectField'
import appLogo from '../../assets/logo.webp'

// Home base (Liveliness PRD-02 §10; RESKINNED by PRD-05 W3 into the "Structured World"). For
// IMMERSIVE skins the frosted card grid is replaced by the 5 section objects seated in the world
// (SceneObjectField at theme.scene.homeAnchors). FLAT/unregistered skins keep the original card
// grid untouched. Content/layout config only; all styling comes from theme tokens.
//
// **There is no Min Bog shelf here any more** (Reward Horizon PRD-01 D3/§4.2). The corner ring is the
// ONE door to the book: two objects at opposite ends of the same screen, both meaning "your rewards",
// is the confusion the whole PRD exists to remove — and home gets the space back for the world. Do not
// re-add a second entrance; `rewardSurfaces.test.ts` fails the build if one appears.
type HomeCardId = 'alphabet' | 'math' | 'colors' | 'english' | 'ordleg' | 'krea' | 'natur'

// Section → its menu route (the SectionId `colors` lives at `/farver`).
const SECTION_ROUTES: Record<SceneSectionId, string> = {
  alphabet: '/alphabet',
  math: '/math',
  colors: '/farver',
  english: '/english',
  ordleg: '/ordleg',
  krea: '/krea',
  natur: '/natur',
}

const allHomeCards: Array<{
  id: HomeCardId
  route: string
  initial: { opacity: number; x?: number; y?: number }
  delay: number
}> = [
  { id: 'alphabet', route: '/alphabet', initial: { opacity: 0, x: -30 }, delay: 0 },
  { id: 'math', route: '/math', initial: { opacity: 0, y: -30 }, delay: 0.1 },
  { id: 'colors', route: '/farver', initial: { opacity: 0, x: 30 }, delay: 0.2 },
  { id: 'ordleg', route: '/ordleg', initial: { opacity: 0, y: 30 }, delay: 0.3 },
  { id: 'english', route: '/english', initial: { opacity: 0, x: 30 }, delay: 0.4 },
  { id: 'krea', route: '/krea', initial: { opacity: 0, x: 30 }, delay: 0.5 },
]

// The section layout (five sections + Krea). Unused while four doors are on; kept for that branch.
const homeCards = allHomeCards

// FOUR DOORS (Category restructure PRD-01): with the gate on — it rides the Krea gate, so on staging
// and in dev — home shows the four doors (Bogstaver og Ord · Tal · Engelsk · Farver og Krea) instead of
// the sections. Each door is keyed by its PRIMARY section, which is also its anchor's key and its
// colour. Production (gate off) keeps the five section objects above, byte-identical, until v1.3.
const FOUR_DOORS = fourDoorsShown()
// The 5th door (Natur PRD-01): staging/dev/harness only until the release — production keeps four.
const NATUR_SHOWN = naturShown()
// `isNew`: the door holds a game new in this release (Tal + Farver og Krea in 1.3) → it glows for the
// whole release (`newThisRelease.ts`). Only the four-door home carries it — that is the 1.3 front page.
interface HomeItem { key: HomeCardId; route: string; label: string; art: string; isNew: boolean }
const homeItems: HomeItem[] = FOUR_DOORS
  ? doorsFor(NATUR_SHOWN).map((d) => ({ key: d.primary as HomeCardId, route: d.route, label: d.label, art: doorIconImages[d.id], isNew: isNewDoor(d.id) }))
  : homeCards.map((c) => ({ key: c.id, route: c.route, label: categoryThemes[c.id].name, art: sectionIconImages[c.id], isNew: false }))

// The home mascot's footprint, ONE definition for both the mascot and the room reserved for it (PRD T4).
// The seated doors' anchors were percentages of the WHOLE viewport, which is exactly the tuned-percentage
// pattern layout-contract.md bans: at 958×714 the dino sat on the "Alfabetet" label. With four doors the
// seating field starts where the mascot's column ends, so the left door can never reach it, on any
// viewport — by construction rather than by a nudged xPct.
// ~30% smaller than the first cut (128/156/184): "a tad too big", then "still takes too much focus from
// the menu items" (owner, 2026-10-17 ×2). The doors are the point of this screen; the mascot accompanies.
const HOME_MASCOT = { xs: 92, sm: 110, md: 128 } as const
const MASCOT_GAP = 10
// The box is in the corner and the figure stands MASCOT_INK_INSET of its size in from it, so the widest
// pose reaches (1 + inset) × the box — that, not the box, is what the doors must clear.
const reserveFor = (px: number) => `calc(env(safe-area-inset-left) + ${Math.ceil(px * (1 + MASCOT_INK_INSET)) + MASCOT_GAP}px)`

const HomePage: React.FC = () => {
  const theme = useTheme()
  const { navigateWithTransition } = useTransitionNav()
  const transitionPhase = useTransitionContext()?.phase ?? 'idle'
  // Pause the breathe while a wipe covers the home (menu no longer foreground).
  const frozen = transitionPhase !== 'idle'
  // This theme has an authored world → use immersive treatments (objects seated in the scene). The
  // world itself (parallax scene + ambient + mascot) is rendered once, app-wide, by <PersistentWorld/>.
  const immersive = theme.scene.layers.length > 0
  const darkScene = theme.scene.dark // dark backdrop (e.g. Rummet) → light title + floating objects
  const burstMotion = theme.scene.ambient.motion
  // The reward ring BRANCHES on phone landscape rather than restyling — see its call site below.
  const phoneLandscape = useMediaQuery(PHONE_LANDSCAPE)
  // SIX objects do not fit one arc across a PORTRAIT iPad (measured: neighbours overlap at 768 wide), so
  // there the six take the centred flow, braked to 3+3 — never 5+1. Five keep their arc (Krea PRD-01 §4.1).
  const portrait = useMediaQuery('(orientation: portrait)')
  const isPhone = useMediaQuery(PHONE_ANY)
  // Four doors seat on the arc in landscape only; in portrait (and on phones, which always flow) they
  // take the centred flow as a 2×2 — never 3+1 — and a phone in landscape keeps one row of four.
  const seatSix = FOUR_DOORS ? !portrait : homeCards.length < 6 || !portrait
  const seated = seatSix && !isPhone
  // Five doors (Natur PRD-01 §4.4): a cap of 2 would give 2+2+1 — an orphan (four-door D2) — so five
  // flow at most three a row, 3+2. Four keep their 2×2 unchanged.
  const doorRows = FOUR_DOORS ? balancedRows(homeItems.length, portrait ? (homeItems.length === 5 ? 3 : 2) : 4) : undefined
  const { rewardNumber } = useProgress()
  // THE number — rewards handed over, the same one the ring badge and the book header show.
  const rewardsOwned = rewardNumber()

  // The 5 section objects, built FROM the theme's home anchors so item ↔ anchor stay index-aligned
  // regardless of the authored order. Each is a tappable soft-3D object that lives in the world.
  const anchors = homeAnchorsFor(theme.scene, FOUR_DOORS, NATUR_SHOWN)
  const sceneItems: SceneFieldItem[] = anchors.map((a) => {
    const cat = getCategoryTheme(a.section)
    const item = homeItems.find((h) => h.key === a.section)
    return {
      key: a.section,
      art: item?.art ?? sectionIconImages[a.section],
      label: item?.label ?? cat.name,
      accent: cat.accentColor,
      rotate: a.rotate,
      onActivate: () => navigateWithTransition(item?.route ?? SECTION_ROUTES[a.section]),
      // A door sparkles while it still holds a new game THIS child has not opened (`newSeen`).
      isNew: (item?.isNew ?? false) && showsNewDoor(doorOf(a.section).id, newSeen.opened()),
      // Five doors bring the longest label ("Natur og videnskab"): wrap, never cut (Natur PRD-01 §4.4).
      labelWrap: NATUR_SHOWN,
    }
  })

  // Idle / attract loop (PRD-02 §6): after ~8s idle, wiggle the mascot + exactly one object/card
  // (rotate the target each cycle). `attractOn` toggles true→false so the same one re-fires next cycle.
  const [attractIndex, setAttractIndex] = useState(-1)
  const [attractOn, setAttractOn] = useState(false)
  const attractCounter = useRef(0)
  const attractTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const onAttract = useCallback(() => {
    const i = attractCounter.current % homeItems.length
    attractCounter.current += 1
    setAttractIndex(i)
    setAttractOn(true)
    if (attractTimer.current) clearTimeout(attractTimer.current)
    attractTimer.current = setTimeout(() => setAttractOn(false), 1300)
  }, [])
  useIdleAttract({ onAttract })
  useEffect(() => () => { if (attractTimer.current) clearTimeout(attractTimer.current) }, [])
  const attractKey = attractOn ? (homeItems[attractIndex]?.key ?? null) : null

  return (
    <Box
      className="interactive-area"
      sx={{
        position: 'relative',
        height: 'calc(var(--vh, 1vh) * 100)',
        '@supports (height: 100dvh)': { height: '100dvh' },
        background: immersive ? 'transparent' : `${theme.decor.pageBackground},\n${theme.decor.dots}`,
        overflow: 'hidden',
        display: 'flex',
        flexDirection: 'column',
        paddingTop: 'calc(env(safe-area-inset-top) + 8px)',
        paddingBottom: 'env(safe-area-inset-bottom)',
        paddingLeft: 'env(safe-area-inset-left)',
        paddingRight: 'env(safe-area-inset-right)',
        touchAction: 'pan-x pan-down pinch-zoom',
        WebkitUserSelect: 'none',
        userSelect: 'none',
        WebkitTouchCallout: 'none',
        '&::before': {
          content: '""',
          display: immersive ? 'none' : 'block',
          position: 'absolute',
          bottom: -100,
          left: '50%',
          transform: 'translateX(-50%)',
          width: '150%',
          height: 400,
          background: theme.decor.rainbow,
          borderRadius: '50%',
          opacity: 0.9,
          animation: 'rainbowShimmer 8s ease-in-out infinite alternate',
          zIndex: 0,
        },
        '@keyframes rainbowShimmer': {
          '0%': { opacity: 0.8, transform: 'translateX(-50%) scale(1)' },
          '100%': { opacity: 1, transform: 'translateX(-50%) scale(1.05)' },
        },
      }}
    >
      {/* IMMERSIVE: the 5 section objects seated in the world, spanning the full scene (behind the
          header chrome, which sits in the top safe band the anchors keep clear). On phones/portrait
          this falls back to a centred tactile flow (never a card grid). */}
      {immersive && (
        <Box
          data-bl-home-field=""
          sx={{
            position: 'absolute',
            inset: 0,
            // Four doors, seated: the field begins past the mascot's column (T4), so an anchor's xPct
            // is a share of the room the doors actually have. Flow mode needs no reserve — it centres
            // the doors in the band above the mascot.
            // The SAME inset on the right keeps the arc centred on each world's art (the planet, the
            // volcano) — a left-only reserve shifted it ~100px right, off Rummet's planet.
            ...(FOUR_DOORS && seated
              ? {
                  left: { xs: reserveFor(HOME_MASCOT.xs), sm: reserveFor(HOME_MASCOT.sm), md: reserveFor(HOME_MASCOT.md) },
                  right: { xs: reserveFor(HOME_MASCOT.xs), sm: reserveFor(HOME_MASCOT.sm), md: reserveFor(HOME_MASCOT.md) },
                }
              : {}),
            zIndex: 1,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            // In flow mode (phones) keep the band clear of the header (top) and the mascot + corner
            // gear (bottom) — the Min Bog shelf that used to claim the bottom band is gone.
            py: { xs: 'clamp(72px, 16vh, 120px)', md: 0 },
          }}
        >
          <Box sx={{ width: '100%', display: 'flex', justifyContent: 'center' }}>
          <Box sx={{ width: '100%', ...(!FOUR_DOORS && homeCards.length === 6 ? { '@media (orientation: portrait)': { maxWidth: 520 } } : {}) }}>
          <SceneObjectField
            items={sceneItems}
            anchors={seatSix ? anchors : undefined}
            frozen={frozen}
            burstMotion={burstMotion}
            attractKey={attractKey}
            float={darkScene}
            rows={doorRows}
            newSize="door"
          />
          </Box>
          </Box>
        </Box>
      )}

      <Container
        maxWidth="xl"
        sx={{
          flex: 1,
          display: 'flex',
          flexDirection: 'column',
          py: { xs: 2, md: 3 },
          position: 'relative',
          zIndex: 3,
          // Immersive: the middle is the world's seating area — let taps fall through to the objects
          // there; only the header row is interactive.
          pointerEvents: immersive ? 'none' : 'auto',
          [PHONE_LANDSCAPE]: { py: 0.75 },
        }}
      >
        {/* Header row: BRAND (left) · progress then WHO (right) — owner, 2026-09-05, after seeing both.
            The intermediate arrangement put the chip alone in the left corner and centred the brand;
            the owner asked for the wordmark back where an app's wordmark belongs and for identity at
            the outer right, past the ring.
            THIS RE-CREATES ADJACENCY, which the PRD named as the original defect — and it is fine now
            for the reason the PRD itself gave: *"a PILL, never a circle… shape alone carries 'these are
            different kinds of thing' for a child who cannot read either label."* What was wrong before
            was two IDENTICAL DISCS at the same size going to two different places. A 44×81 pill wearing
            a name beside a 52px circular gauge is not that, and `profileChip.test.ts` guards the shape
            rather than the distance. Identity is OUTERMOST, the way Khan Academy Kids and Netflix Kids
            place it, and it is the tappable one — so the far corner belongs to a real control again. */}
        <Box sx={{ position: 'relative', zIndex: 2, pointerEvents: 'auto', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 2, mb: { xs: 1.5, md: 2 }, [PHONE_LANDSCAPE]: { mb: 0.75 } }}>
          <motion.div initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.5 }} style={{ minWidth: 0 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: { xs: 1.25, md: 2 }, flex: '0 0 auto' }}>
              <Box
                component="img"
                src={appLogo}
                alt=""
                draggable={false}
                sx={{
                  width: { xs: 44, sm: 52, md: 60 },
                  height: { xs: 44, sm: 52, md: 60 },
                  borderRadius: '24%',
                  boxShadow: '0 4px 14px rgba(0,0,0,0.2)',
                  userSelect: 'none',
                  flexShrink: 0,
                  [PHONE_LANDSCAPE]: { width: 32, height: 32 },
                }}
              />
              <Typography
                variant="h1"
                sx={{
                  fontFamily: theme.titleFontFamily,
                  fontSize: { xs: '1.75rem', sm: '2.25rem', md: '2.75rem' },
                  fontWeight: 700,
                  [PHONE_LANDSCAPE]: { fontSize: '1.3rem' },
                  color: darkScene ? '#FFFFFF' : theme.decor.titleColor,
                  textShadow: darkScene
                    ? '0 0 18px rgba(120,170,255,0.6), 0 2px 10px rgba(0,0,0,0.55)'
                    : immersive
                      ? '0 1px 0 rgba(255,255,255,0.7), 0 0 16px rgba(255,255,255,0.5), 0 3px 8px rgba(0,30,50,0.35)'
                      : `2px 2px 8px ${alpha(theme.decor.titleColor, 0.25)}`,
                  letterSpacing: '0.02em',
                }}
              >
                Børnelæring
              </Typography>
            </Box>
          </motion.div>

          {/* The NEXT REWARD, exactly as the section menus and every game header show it — same object,
              same corner, on every screen. Tapping it OPENS MIN BOG: the ring is the door (D3), which
              is why the tap no longer just speaks the count. The count is spoken on ARRIVAL in the book
              instead, where the numeral is actually on screen while it is read aloud. */}
          <motion.div initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.5, delay: 0.15 }} style={{ minWidth: 0 }}>
            {/* THE GAP IS LOAD-BEARING, not spacing (owner, 2026-09-05: *"there needs to be a bit more
                distance… be sure it does not look like they are related somehow"*). At the 14px it
                shipped with, the chip's haze plate almost touched the ring and the two read as one
                compound control — the same reading the original two-disc corner produced, and shape
                alone was not enough to break it at that distance. 28px (`gap: 3.5`) is twice the
                widest gap INSIDE either control, which is what makes the pair read as two objects
                rather than one: the eye groups by relative proximity, so the separator has to beat
                the internal spacing, not merely exist. Phone landscape keeps 20 — the row is 844 wide
                there and 28 starts pushing the title. */}
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: { xs: 2.5, md: 3.5 }, minWidth: 0, [PHONE_LANDSCAPE]: { gap: 2.5 } }}>
            {/* SHRINK THE RING WITH `size`, NEVER WITH `sx`. `size` is the ring's ONE dimension: the
                svg, the badge geometry and the centre art are all derived from it, and only the outer
                box takes `sx`. A phone-landscape `sx={{width:36,height:36}}` therefore left a 48–52px
                svg and a 25–27px silhouette inside a 36px box — the silhouette landed 7.5px LEFT of
                the ring's own centre (measured), which is the "sticker not centered" the owner
                reported from an iPhone. Same shape as GameShell's header ring. */}
            <RewardRing
              compact={phoneLandscape}
              size={phoneLandscape ? 36 : immersive ? 52 : 48}
              onTap={() => navigateWithTransition('/album')}
              ariaLabel={`Min Bog — ${rewardsOwned} klistermærker`}
            />
            {/* WHO IS PLAYING, OUTERMOST — past the ring, in the corner (owner, 2026-09-05). It shares
                this ONE entrance animation rather than owning motion of its own: the chip is static by
                construction, and two staggered fades in one corner reads as a wobble. */}
            <ProfileChip />
            {/* "Send feedback", outermost past the pill (Feedback Door PRD-01 §2.3). */}
            <FeedbackButton size={phoneLandscape ? 22 : 26} />
            </Box>
          </motion.div>
        </Box>

        {/* FLAT skins keep the original frosted card grid (no world to seat objects in). */}
        {!immersive && (
          <Box sx={{ position: 'relative', zIndex: 1, flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', minHeight: 0 }}>
            <Box
              sx={{
                mb: { xs: 2, md: 3 },
                width: '100%',
                display: 'grid',
                gridTemplateColumns: { xs: 'repeat(2, minmax(0, 270px))', md: 'repeat(3, minmax(0, 270px))' },
                gridAutoRows: 'auto',
                gap: '16px',
                justifyContent: 'center',
                alignItems: 'center',
                '@media (orientation: landscape)': { gridTemplateColumns: 'repeat(3, minmax(0, 270px))' },
                // 6 objects wrap 3+3 on a phone in landscape, never 5+1 (Krea PRD-01 §4.1).
                [PHONE_LANDSCAPE]: { gap: '10px', gridTemplateColumns: `repeat(${homeItems.length === 6 ? 3 : homeItems.length}, minmax(0, 150px))`, mb: 1 },
              }}
            >
              {homeItems.map((item, index) => {
                const cat = theme.categories[item.key]
                const card = allHomeCards.find((c) => c.id === item.key)
                return (
                  <motion.div
                    key={item.key}
                    initial={card?.initial ?? { opacity: 0, y: 30 }}
                    animate={{ opacity: 1, x: 0, y: 0 }}
                    transition={{ duration: 0.6, delay: index * 0.1 }}
                    whileHover={{ scale: 1.02 }}
                    style={{ width: '100%' }}
                  >
                    <LivingCard
                      index={index}
                      frozen={frozen}
                      attract={attractOn && attractIndex === index}
                      burstMotion={burstMotion}
                      onActivate={() => navigateWithTransition(item.route)}
                      sx={{ width: '100%' }}
                    >
                      <Card
                        sx={{
                          width: '100%',
                          aspectRatio: '16 / 10',
                          border: '2px solid',
                          borderColor: cat.border,
                          display: 'flex',
                          flexDirection: 'column',
                          background: cat.cardSurface,
                          backdropFilter: cat.cardBlur,
                          WebkitBackdropFilter: cat.cardBlur,
                          '&:hover': {
                            borderColor: cat.hoverBorder,
                            boxShadow: `0 8px 32px ${alpha(cat.accent, 0.3)}`,
                            transform: 'translateY(-2px)',
                          },
                          transition: 'all 0.3s ease',
                        }}
                      >
                        <CardContent
                          sx={{
                            p: { xs: 1, md: 1.5 },
                            height: '100%',
                            display: 'flex',
                            flexDirection: 'column',
                            alignItems: 'center',
                            justifyContent: 'center',
                            textAlign: 'center',
                            gap: { xs: 0.5, md: 0.75 },
                          }}
                        >
                          <Box
                            component="img"
                            src={item.art}
                            alt=""
                            draggable={false}
                            sx={{
                              display: 'block',
                              width: { xs: 42, sm: 48, md: 56 },
                              height: { xs: 42, sm: 48, md: 56 },
                              objectFit: 'contain',
                              filter: 'drop-shadow(0 4px 8px rgba(0,0,0,0.22))',
                              userSelect: 'none',
                            }}
                          />
                          <Typography sx={{ fontWeight: 700, fontSize: 'clamp(0.85rem, 2.4vh, 1.2rem)', lineHeight: 1.1, color: cat.onCard }}>
                            {item.label}
                          </Typography>
                        </CardContent>
                      </Card>
                    </LivingCard>
                  </motion.div>
                )
              })}
            </Box>
          </Box>
        )}

        {/* Immersive: a flexible spacer fills the middle (the world's seating area shows through). */}
        {immersive && <Box sx={{ flex: 1, minHeight: 0 }} />}

      </Container>

      {/* Per-world mascot — rendered INSIDE the page (flicker-safe). Idle-attract nudges it. */}
      <ThemeMascot
        attract={attractOn}
        sx={{
          // The BOX sits in the corner; ThemeMascot shifts each pose by its measured ink box so the
          // figure stands MASCOT_INK_INSET of its size in from the left AND the bottom (mascotCorner.ts).
          left: 'env(safe-area-inset-left)',
          bottom: 'env(safe-area-inset-bottom)',
          width: HOME_MASCOT,
          height: HOME_MASCOT,
          [PHONE_ANY]: { width: 64, height: 64 },
        }}
      />
    </Box>
  )
}

export default HomePage
