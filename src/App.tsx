import React, { useEffect, Suspense } from 'react'
import { lazyWithReload as lazy } from './utils/lazyWithReload'
import { Routes, Route, Navigate, useNavigate, useLocation } from 'react-router-dom'
import { fourDoorsShown } from './utils/fourDoors'
import { logIOSIssue } from './utils/remoteConsole'
import { deviceInfo } from './utils/deviceDetection'
import { reportAppOpen, reportRoute } from './services/usagePing'
import { reminders } from './services/reminders'
import {
  Container,
  Button,
  Typography,
  Box
} from '@mui/material'
import { useTheme } from '@mui/material/styles'
import {
  Home
} from 'lucide-react'

// Route page components are lazy-loaded so the home screen ships a small initial
// bundle and each section's code loads on demand.
const AlphabetGame = lazy(() => import('./components/alphabet/AlphabetGame'))
const AlphabetSelection = lazy(() => import('./components/alphabet/AlphabetSelection'))
const AlphabetLearning = lazy(() => import('./components/alphabet/AlphabetLearning'))
const MathGame = lazy(() => import('./components/math/MathGame'))
const MathSelection = lazy(() => import('./components/math/MathSelection'))
const NumberLearning = lazy(() => import('./components/math/NumberLearning'))
const MathOperationGame = lazy(() => import('./components/math/MathOperationGame'))
const ComparisonGame = lazy(() => import('./components/math/ComparisonGame'))
const HvadManglerGame = lazy(() => import('./components/math/HvadManglerGame'))
// Professorterning (cube PRD): three.js, so lazy like Byggeklodser.
const ProfessorterningGame = lazy(() => import('./components/math/cube/ProfessorterningGame'))
const CubeLearn = lazy(() => import('./components/math/cube/CubeLearn'))
const CubeFree = lazy(() => import('./components/math/cube/CubeFree'))
const CubeOwn = lazy(() => import('./components/math/cube/CubeOwn'))
const FarverSelection = lazy(() => import('./components/farver/FarverSelection'))
const FarvejagtGame = lazy(() => import('./components/farver/FarvejagtGame'))
const RamFarvenGame = lazy(() => import('./components/farver/RamFarvenGame'))
const FarveQuizGame = lazy(() => import('./components/farver/FarveQuizGame'))
const NuancerGame = lazy(() => import('./components/farver/NuancerGame'))
const FarverLearning = lazy(() => import('./components/farver/FarverLearning'))
const EnglishSelection = lazy(() => import('./components/english/EnglishSelection'))
const EnglishListenGame = lazy(() => import('./components/english/EnglishListenGame'))
const EnglishWordGame = lazy(() => import('./components/english/EnglishWordGame'))
const EnglishLearning = lazy(() => import('./components/english/EnglishLearning'))
const OrdlegSelection = lazy(() => import('./components/ordleg/OrdlegSelection'))
const LaesOrdetGame = lazy(() => import('./components/ordleg/LaesOrdetGame'))
const SpellingGame = lazy(() => import('./components/ordleg/SpellingGame'))
const KreaSelection = lazy(() => import('./components/krea/KreaSelection'))
const FriTegningGame = lazy(() => import('./components/krea/FriTegningGame'))
const TegnMedMigGame = lazy(() => import('./components/krea/TegnMedMigGame'))
const FarvelaegGame = lazy(() => import('./components/krea/FarvelaegGame'))
const PerlepladeGame = lazy(() => import('./components/krea/PerlepladeGame'))
// three.js lives ONLY in this chunk (Krea PRD-03 §4.2; `blocksBundle.test.ts` reads dist/ for it).
const ByggeklodserGame = lazy(() => import('./components/krea/ByggeklodserGame'))
// Natur og videnskab (Natur PRD-01) — GATED: staging/dev/harness only until PRD-04's release stage.
const NaturSelection = lazy(() => import('./components/natur/NaturSelection'))
const HvorBorDyretGame = lazy(() => import('./components/natur/dyr/HvorBorDyretGame'))
const SorterAffaldetGame = lazy(() => import('./components/natur/affald/SorterAffaldetGame'))
const AarstidstraeetGame = lazy(() => import('./components/natur/aarstid/AarstidstraeetGame'))
const FraAegTilFroeGame = lazy(() => import('./components/natur/livet/FraAegTilFroeGame'))
const SynkerFlyderGame = lazy(() => import('./components/natur/flyder/SynkerFlyderGame'))
const LetTungGame = lazy(() => import('./components/natur/vaegt/LetTungGame'))
const MemoryGame = lazy(() => import('./components/learning/MemoryGame'))
const StickerAlbum = lazy(() => import('./components/hub/StickerAlbum'))
// The two public text pages (App Store PRD §3.5 / A2). Also mounted OUTSIDE the gate by AuthGate, so
// App Review can fetch them with no account — see components/legal/PublicPages.tsx.
const PrivacyPage = lazy(() => import('./components/legal/PrivacyPage'))
const SupportPage = lazy(() => import('./components/legal/SupportPage'))
// Hidden, off-menu internal tool — audition Danish TTS voices. Throwaway (tmp-prd-voicelab.md).
const VoiceLab = lazy(() => import('./components/voicelab/VoiceLab'))
// DEV-only screenshot-harness routes (never registered in production builds).
const DevMascot = lazy(() => import('./components/dev/DevRoutes').then((m) => ({ default: m.DevMascot })))
const DevScene = lazy(() => import('./components/dev/DevRoutes').then((m) => ({ default: m.DevScene })))
// DEV-only narration-audit harness (PRD-11) — plays every closed-set clip for a native-ear pass.
const AuditHarness = lazy(() => import('./components/audit/AuditHarness'))
import UpdateBanner from './components/common/UpdateBanner'
import AdultSurface from './components/adult/AdultSurface'
import FeedbackSurface from './components/feedback/FeedbackSurface'
import ReminderPrompt from './components/reminders/ReminderPrompt'
import PersistentWorld from './components/common/scene/PersistentWorld'
import RewardOverlay from './components/common/RewardOverlay'
import RewardWatcher from './components/common/RewardWatcher'
import HomePage from './components/home/HomePage'
import { TransitionProvider } from './components/common/transition/TransitionProvider'
import TransitionOverlay from './components/common/transition/TransitionOverlay'
// Legacy audio system removed - using SimplifiedAudioProvider only
import { useViewportHeight } from './hooks/useViewportHeight'

// Simplified Audio System imports
import { SimplifiedAudioProvider } from './contexts/SimplifiedAudioContext'
import AudioBlockedCue from './components/common/AudioBlockedCue'
import { useUpdateChecker } from './hooks/useUpdateChecker'
import { useNativeAppFeel } from './hooks/useNativeAppFeel'
import { sfx } from './services/sfxClient'
import { musicClient } from './services/musicClient'
import { recordRoute } from './services/diagnosticsBuffer'
import { simplifiedAudioController } from './utils/SimplifiedAudioController'

// 404 Not Found Component. Deliberately illustration-free since de-emoji PRD-01 W2: the animal
// emoji it used to animate (via LottieCharacter) and the balloon/thinking/magnifier glyphs were four
// flat glyphs on an off-happy-path screen, so they were deleted rather than commissioned as art (D4).
const NotFoundPage = () => {
  const navigate = useNavigate()
  const theme = useTheme()

  return (
    <Box
      sx={{
        height: 'calc(var(--vh, 1vh) * 100)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: theme.decor.notFoundBackground,
        overflow: 'hidden'
      }}
    >
      <Container maxWidth="sm" sx={{ textAlign: 'center' }}>
        <Typography variant="h4" sx={{ mb: 2, fontWeight: 700 }}>
          Hovsa!
        </Typography>
        <Typography variant="body1" sx={{ mb: 4, color: 'text.secondary', fontSize: '1.2rem' }}>
          Denne side findes ikke
        </Typography>
        <Button
          variant="contained"
          color="primary"
          size="large"
          startIcon={<Home size={24} />}
          onClick={() => navigate('/')}
          sx={{ py: 1.5, px: 3, fontSize: '1.1rem', borderRadius: 3 }}
        >
          Hjem
        </Button>
      </Container>
    </Box>
  )
}

// Simplified Navigation Audio Cleanup Component
const NavigationAudioCleanup: React.FC = () => {
  const location = useLocation()

  useEffect(() => {
    // Diagnostics breadcrumb (bug reports) — record the route trail the child followed.
    recordRoute(location.pathname)
    // Cleanup SimplifiedAudioController on route changes. This MUST run synchronously: a dynamic
    // import() here defers the stop by a microtask, so for the very navigation that mounts a game it
    // could land AFTER that game's entry welcome had already started — cancelling the title narration
    // (the engine has no queue; any stop kills the current clip). With a static import the cleanup
    // completes before the new route's mount effect fires, so the welcome always survives.
    simplifiedAudioController.triggerNavigationCleanup()
    // SFX is a separate short channel; quiet any lingering cues on navigation too.
    sfx.stopAll()
    // Background music is a menu/front-page bed only — fade it out on entering a game (or a
    // content/browse screen) and back in on returning to a menu. Music never routes through the
    // audio controller; this just tells the separate music channel where we are.
    musicClient.setRoute(location.pathname)
  }, [location.pathname])

  return null // This component only handles side effects
}

// Crash-test probe — visiting any route with ?crash-test=1 throws during render, exercising
// the AppErrorBoundary fallback AND the automatic crash upload end-to-end. Inert otherwise.
const CrashTestProbe: React.FC = () => {
  const location = useLocation()
  if (new URLSearchParams(location.search).get('crash-test') === '1') {
    throw new Error('Manuel crash-test (?crash-test=1)')
  }
  return null
}

function App() {
  const location = useLocation()
  // Initialize viewport height for iOS
  useViewportHeight()

  // Initialize update checker
  const updateStatus = useUpdateChecker()

  // Initialize native app feel optimizations
  useNativeAppFeel()

  // DEV MODE: Set to true to preview the update announcement pill without waiting for a real update.
  const DEV_SHOW_UPDATE_BANNER = false // Change to true to test the banner

  // Anonymous usage counter (`docs/usage-analytics.md` §6B). Keyed on `pathname` rather than hung off
  // the transition system, so it also catches a cold start, a deep link and the back gesture — all of
  // which enter a screen without going through `navigateWithTransition`. Unmapped paths report
  // nothing; see `src/config/usageEvents.ts`.
  useEffect(() => {
    reportAppOpen()
    // Weekly reminders (Re-engagement PRD-01): shell only — a no-op on the web build. Registers the
    // tap listener and re-anchors the "7 days after the last open" schedule on every start.
    void reminders.start()
  }, [])
  useEffect(() => {
    // The flag picks the four menu routes' event NAMES, because one build renders both front pages
    // and a row has to say which one the child was on (`PRE_DOOR_ROUTE_EVENTS`).
    reportRoute(location.pathname, fourDoorsShown())
  }, [location.pathname])

  useEffect(() => {
    // Initialize remote console and log device info

    // Log any iOS-specific initialization
    if (deviceInfo.isIOS) {
      logIOSIssue('App Initialization', 'iOS device detected, enhanced debugging active')
    }
  }, [])

  // Preload the SFX palette on the first user gesture (the same gesture that unlocks audio).
  useEffect(() => {
    const onFirstGesture = () => {
      sfx.preload()
      // Start ambient music now that a gesture has unlocked WebAudio (no-op if music is disabled).
      musicClient.resume()
      window.removeEventListener('pointerdown', onFirstGesture)
      window.removeEventListener('keydown', onFirstGesture)
    }
    window.addEventListener('pointerdown', onFirstGesture, { once: false })
    window.addEventListener('keydown', onFirstGesture, { once: false })
    return () => {
      window.removeEventListener('pointerdown', onFirstGesture)
      window.removeEventListener('keydown', onFirstGesture)
    }
  }, [])

  return (
    <SimplifiedAudioProvider>
      {/* Non-blocking "Tryk for lyd" chip — shown ONLY while the evidence-based verdict is `blocked`
          (Audio activation PRD-01). It replaced a full-screen modal that appeared on every cold launch
          and covered a board that was already talking. */}
      <AudioBlockedCue />
      {/* Themed route transitions (Liveliness PRD-02) — provides navigateWithTransition/goBack to
          the menus + games and drives the opaque wipe overlay below. */}
      <TransitionProvider>
        <>
        {/* Navigation Audio Cleanup - handles React Router navigation */}
        <NavigationAudioCleanup />

        {/* Update announcement — a dismissible bottom-centre pill that points the adult to the
            ⚙️ menu (PRD-09 P4). The actual apply-update is the PIN-gated menu item, never a
            child-tappable button. */}
        <UpdateBanner
          show={updateStatus.updateAvailable || DEV_SHOW_UPDATE_BANNER}
          onDismiss={updateStatus.dismissUpdate}
        />

        {/* "Indstillinger" — the gate + capture + the lazy AdultSettings surface (Barn / Læring /
            Lyd / Udseende / Konto + the support footer). It renders NOTHING until asked: the floating
            gear is gone, and so is the avatar-as-door that briefly replaced it. The trigger is now the
            "Indstillinger" ROW inside `WhoIsPlayingSheet`, which the `ProfileChip` name pill opens —
            two taps, and the child's own face no longer raises a keypad (Corner identity PRD-01 §2.6).
            It still reaches this through `adultSurfaceBus`. Owner, 2026-08-09 / 2026-09-05. */}
        <AdultSurface
          updateAvailable={updateStatus.updateAvailable || DEV_SHOW_UPDATE_BANNER}
          onApplyUpdate={updateStatus.applyUpdate}
        />

        {/* "Send feedback" from every screen (Feedback Door PRD-01): the header icon and the "Hvem
            spiller?" row open ONLY the form, ungated; the parental gate runs on Send. Renders nothing
            until asked; reached through `feedbackSurfaceBus`. */}
        <FeedbackSurface />

        {/* "Må vi minde jer om Børnelæring?" — once, on home, before iOS's one-shot permission dialog
            (Re-engagement PRD-01). Renders nothing off the shell. */}
        <ReminderPrompt />

        {/* The backend badge is NOT here. It is mounted in main.tsx, ABOVE AuthGate, because the gate
            renders the lock screen INSTEAD of <App /> — so a badge here is invisible on exactly the
            screen where you are about to hand credentials to a backend. See main.tsx. */}

        {/* Render-crash test hook for the global error boundary (?crash-test=1) */}
        <CrashTestProbe />

        {/* Full-viewport, no-scroll surface that hosts the persistent world + the routed pages.
            Relative so the world's ABSOLUTE layers (and mascot) position against it — absolute
            instead of fixed because Chrome blanks fixed layers during touch pan gestures. Height
            uses the SAME basis as #root/pages (--vh) — mixing 100dvh here left a sub-pixel seam
            at the bottom under fractional-DPR emulation. */}
        <Box sx={{ position: 'relative', height: 'calc(var(--vh, 1vh) * 100)', '@supports (height: 100dvh)': { height: '100dvh' }, overflow: 'hidden' }}>

        {/* App-wide immersive world: rendered once behind the router, so the parallax scene /
            ambient drift / mascot never unmount on navigation (no restart or flicker). Renders
            nothing for flat skins. */}
        <PersistentWorld />

        {/* The Reward Book (Reward Book PRD-01): the reward ceremony fires from any play context via
            rewardBus; the watcher is the reload/cross-tab/mid-game safety net. Both mounted once at
            app root, above the world layer. */}
        <RewardOverlay />
        <RewardWatcher />

        {/* Foreground pages render over the steady world. Positioned wrapper ABOVE the world
            layer (z-index:0). The themed wipe overlay (below) covers the page mount/unmount, so the
            page swaps instantly here — no per-page cross-fade (that promoted opacity layer painted
            white over the scene; see the flicker rules in PRD-02). */}
        <Box sx={{ position: 'relative', zIndex: 1 }}>
        <Box key={location.pathname}>
        <Suspense fallback={<Box sx={{ height: '100dvh' }} />}>
        <Routes location={location}>
        {/* Home Routes */}
        <Route path="/" element={<HomePage />} />

        {/* Alphabet Routes */}
        <Route path="/alphabet" element={<AlphabetSelection />} />
        <Route path="/alphabet/learn" element={<AlphabetLearning />} />
        <Route path="/alphabet/quiz" element={<AlphabetGame />} />

        {/* Math Routes */}
        <Route path="/math" element={<MathSelection />} />
        <Route path="/math/counting" element={<MathGame />} />
        <Route path="/math/numbers" element={<NumberLearning />} />
        <Route path="/math/addition" element={<MathOperationGame operation="addition" />} />
        <Route path="/math/subtraction" element={<MathOperationGame operation="subtraction" />} />
        <Route path="/math/comparison" element={<ComparisonGame />} />
        <Route path="/math/patterns" element={<HvadManglerGame />} />
        <Route path="/math/terning" element={<ProfessorterningGame />} />
        <Route path="/math/terning/laer" element={<CubeLearn />} />
        <Route path="/math/terning/fri" element={<CubeFree />} />
        <Route path="/math/terning/egen" element={<CubeOwn />} />
        {/* Fyld Båden was removed (owner, 2026-12-19): an old bookmark lands on the Tal menu, not a 404. */}
        <Route path="/math/boat" element={<Navigate to="/math" replace />} />

        {/* Farver Routes */}
        <Route path="/farver" element={<FarverSelection />} />
        <Route path="/farver/laer" element={<FarverLearning />} />
        <Route path="/farver/jagt" element={<FarvejagtGame />} />
        <Route path="/farver/quiz" element={<FarveQuizGame />} />
        <Route path="/farver/ram-farven" element={<RamFarvenGame />} />
        <Route path="/farver/nuancer" element={<NuancerGame />} />

        {/* English Routes */}
        <Route path="/english" element={<EnglishSelection />} />
        <Route path="/english/listen" element={<EnglishListenGame />} />
        <Route path="/english/word" element={<EnglishWordGame />} />
        <Route path="/english/learn" element={<EnglishLearning />} />

        {/* Ordleg Routes */}
        <Route path="/ordleg" element={<OrdlegSelection />} />
        <Route path="/ordleg/read" element={<LaesOrdetGame />} />
        <Route path="/ordleg/spelling" element={<SpellingGame />} />

        {/* Krea Routes — released in 1.3 (the staging gate `kreaGate.ts` is gone). */}
        <Route path="/krea" element={<KreaSelection />} />
        <Route path="/krea/tegn" element={<FriTegningGame />} />
        <Route path="/krea/tegnmedmig" element={<TegnMedMigGame />} />
        <Route path="/krea/farvelaeg" element={<FarvelaegGame />} />
        <Route path="/krea/perler" element={<PerlepladeGame />} />
        {/* Byggeklodser (Krea PRD-03) — released in 1.3.1 (the staging gate `blocksGate.ts` is gone). */}
        <Route path="/krea/klodser" element={<ByggeklodserGame />} />

        {/* Natur Routes (Natur PRD-01) — shown everywhere (owner, 2026-12-20: no gate). A /natur/* link
            to a game that isn't built yet falls back to the door menu. */}
        <Route path="/natur" element={<NaturSelection />} />
        <Route path="/natur/dyr" element={<HvorBorDyretGame />} />
        <Route path="/natur/affald" element={<SorterAffaldetGame />} />
        <Route path="/natur/flyder" element={<SynkerFlyderGame />} />
        <Route path="/natur/vaegt" element={<LetTungGame />} />
        <Route path="/natur/aarstider" element={<AarstidstraeetGame />} />
        <Route path="/natur/livet" element={<FraAegTilFroeGame />} />
        <Route path="/natur/*" element={<Navigate to="/natur" replace />} />

        {/* Learning Routes */}
        {/* One route per memory TYPE — the board size is the difficulty level now, not the URL
            (Difficulty PRD-01 W5). The `:size` segment is kept purely so old bookmarks and the
            pre-PRD menu tiles still land somewhere real; it is IGNORED. */}
        <Route path="/learning/memory/:type" element={<MemoryGame />} />
        <Route path="/learning/memory/:type/:size" element={<MemoryGame />} />

        {/* Sticker album / reward hub */}
        <Route path="/album" element={<StickerAlbum />} />

        {/* Public, account-free text pages — the two mandatory App Store Connect URLs. Registered
            here for a signed-in adult; AuthGate mounts the same components when the gate blocks. */}
        <Route path="/privatliv" element={<PrivacyPage />} />
        <Route path="/support" element={<SupportPage />} />

        {/* Hidden internal tool — not in any menu, reachable only by URL */}
        <Route path="/voicelab" element={<VoiceLab />} />

        {/* DEV-only screenshot-harness routes (stripped from production builds). */}
        {import.meta.env.DEV && <Route path="/dev/mascot" element={<DevMascot />} />}
        {import.meta.env.DEV && <Route path="/dev/scene" element={<DevScene />} />}
        {/* DEV-only narration-audit harness (PRD-11 §3) — never in production builds. */}
        {import.meta.env.DEV && <Route path="/audit" element={<AuditHarness />} />}

        {/* 404 Not Found */}
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
      </Suspense>
      </Box>
        </Box>

        {/* Themed OPAQUE wipe overlay — above pages (z1) + mascots (z6), below the level-up
            ceremony. Only paints while a transition is in flight; the world is never touched. */}
        <TransitionOverlay />
        </Box>
        </>
      </TransitionProvider>
    </SimplifiedAudioProvider>
  )
}

export default App
