import { ttsClient, TtsClient } from '../services/ttsClient'
import { isIOS } from './deviceDetection'
import {
  DANISH_PHRASES,
  getDanishNumberText,
  getDanishLetterName,
} from '../config/danish-phrases'
// Composed spoken lines come from ONE place so the prebake enumerator bakes the exact same strings
// (see src/config/gamePhrases.ts and the protocol in .claude/rules/audio-system.md).
import { mathPromptText, colorMixTargetText } from '../config/gamePhrases'
import { sfx } from '../services/sfxClient'
import { settleWithin, UNLOCK_TOTAL_TIMEOUT_MS, userActivationSupported } from './audioLiveness'
import { audioEverWorked } from './audioEverWorked'
// Entry pacing for the arrival narration (the lead-in + settle silences) — see entryPacing.ts.
import { EntryClaim, WELCOME_LEAD_IN_MS, WELCOME_SETTLE_MS } from './entryPacing'
// Remote console logging removed for production

/** One synchronous, honest reading of an AudioContext for the bug report — see getPermissionSnapshot. */
const readCtx = (ctx: AudioContext | null | undefined): { state: string; currentTime: number } | null => {
  if (!ctx) return null
  try {
    return { state: ctx.state as string, currentTime: Math.round(ctx.currentTime * 1000) / 1000 }
  } catch {
    return null
  }
}

// Production logging - only critical errors
const logError = (message: string, data?: any) => {
  console.error(`🎵 SimplifiedAudioController Error: ${message}`, data)
}

// Reference to the simplified audio context
let simplifiedAudioContextInstance: any = null

export const setSimplifiedAudioContext = (context: any) => {
  simplifiedAudioContextInstance = context
  // Audio context set
}

/**
 * Simplified AudioController with NO QUEUE - only one audio at a time
 * New audio always cancels current audio immediately
 */
export class SimplifiedAudioController {
  private ttsClient: TtsClient
  private isCurrentlyPlaying: boolean = false
  private currentAudioId: string | null = null
  // Claim-check for the entry pacing (entryPacing.ts). Anything that stops the channel releases it,
  // so a pending welcome silence knows it was superseded and simply doesn't speak.
  private entry = new EntryClaim()

  // Simplified event listeners
  private playingStateListeners: (() => void)[] = []
  private navigationCleanupCallbacks: (() => void)[] = []

  constructor() {
    this.ttsClient = ttsClient

    // When playback is blocked by a missing user gesture, re-prompt via the permission layer.
    this.ttsClient.onNeedsUserAction = () => this.notifyNeedsUserAction()

    // No startup preload burst — it used to trip the circuit breaker on launch (PRD §5.1).

    // Setup global navigation cleanup
    this.setupGlobalCleanup()
  }

  /** Ask the permission provider to re-prompt for a user gesture (iOS suspension recovery). */
  private notifyNeedsUserAction(): void {
    if (simplifiedAudioContextInstance?.markNeedsUserAction) {
      simplifiedAudioContextInstance.markNeedsUserAction()
    }
  }

  // ===== SIMPLIFIED STATE MANAGEMENT =====

  public isPlaying(): boolean {
    return this.isCurrentlyPlaying
  }

  public onPlayingStateChange(listener: () => void): () => void {
    this.playingStateListeners.push(listener)
    
    return () => {
      const index = this.playingStateListeners.indexOf(listener)
      if (index > -1) {
        this.playingStateListeners.splice(index, 1)
      }
    }
  }

  private notifyPlayingStateChange(): void {
    this.playingStateListeners.forEach(listener => {
      try {
        listener()
      } catch (error) {
        console.error('Error in playing state listener:', error)
      }
    })
  }

  // ===== SIMPLIFIED SINGLE AUDIO MANAGEMENT (NO QUEUE) =====

  private async playAudio(audioFunction: () => Promise<void>): Promise<string> {
    const audioId = `audio_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
    
    // ALWAYS stop current audio first - dead simple
    this.stopCurrentAudio('new_audio_requested')
    
    // Set current audio tracking
    this.currentAudioId = audioId
    this.isCurrentlyPlaying = true
    this.notifyPlayingStateChange()
    
    try {
      // Execute audio function
      await audioFunction()
      
    } catch (error) {
      logError('Audio playback error', { 
        audioId,
        error: error?.toString()
      })
      
      // For iOS, don't throw errors for common issues - just continue gracefully
      if (isIOS() && error instanceof Error && (
        error.message.includes('interrupted') || 
        error.message.includes('not supported') ||
        error.message.includes('suspended') ||
        error.message.includes('AbortError') ||
        error.message.includes('NotSupportedError')
      )) {
        // iOS audio error - continuing gracefully without throwing
      } else {
        throw error
      }
    } finally {
      // Only reset if this is still the current audio
      if (this.currentAudioId === audioId) {
        this.isCurrentlyPlaying = false
        this.currentAudioId = null
        this.notifyPlayingStateChange()
      }
    }
    
    return audioId
  }

  private stopCurrentAudio(_reason: string = 'new_audio_requested'): void {
    // Any new claim on the channel abandons a pending entry silence (see entryPacing.ts).
    this.entry.release()

    // The engine owns the single shared <audio> element + one speechSynthesis.cancel().
    // No page-wide <audio> teardown, no repeated cancel() spam (PRD §5.1 / §1.3).
    this.ttsClient.stopCurrentAudio()

    // Reset state immediately
    this.isCurrentlyPlaying = false
    this.currentAudioId = null
    this.notifyPlayingStateChange()
  }

  // ===== SIMPLIFIED PERMISSION MANAGEMENT =====

  /**
   * Audio readiness check. If audio isn't working yet, (re)initialize within the current gesture
   * and AWAIT the result rather than swallowing this tap — so the FIRST tap after load / after a
   * suspension actually produces audio instead of being silently dropped (PRD-06 §5 / P3).
   * initializeAudio de-dupes concurrent calls and resolves to whether audio is now working.
   */
  private async ensureAudioReady(): Promise<boolean> {
    const ctx = simplifiedAudioContextInstance
    if (!ctx) {
      // No simplified audio context available
      return false
    }

    if (ctx.state?.isWorking) return true

    // Not working — try to (re)unlock now (this call is on the tap's gesture stack) and use the
    // authoritative result. Previously we fired-and-forgot init and returned false, dropping the tap.
    //
    // **BOUNDED, and the timeout answers TRUE.** This is the second of two independent brakes on the
    // unlock (the first is inside `initializeAudio`, on `resume()` and the prime), deliberately OUTSIDE
    // it — the thing that wedged in report J62KA was inside it, and one hung unlock is cached in the
    // context's de-dupe promise, so every subsequent tap in the session awaited the same dead promise
    // and the app was permanently mute. `true` is the right answer on a timeout for the same reason
    // `isWorking` is permissive: attempting playback is how evidence gets gathered, so an unlock that
    // won't answer must not mute the app — it falls through to a real `play()`, which either sounds or
    // reports a failure that `narrationHealth` can see.
    try {
      const init = ctx.initializeAudio() as Promise<boolean>
      const outcome = await settleWithin(init, UNLOCK_TOTAL_TIMEOUT_MS)
      if (outcome === 'timeout') {
        console.warn('[audio-unlock] ensureAudioReady: unlock did not answer in',
          UNLOCK_TOTAL_TIMEOUT_MS, 'ms — attempting playback anyway')
        return true
      }
      return await init
    } catch {
      return false
    }
  }

  /**
   * Update user interaction in simplified context
   */
  updateUserInteraction(): void {
    if (simplifiedAudioContextInstance) {
      simplifiedAudioContextInstance.updateUserInteraction()
      // User interaction updated
    }
  }

  // ===== CORE AUDIO FUNCTIONS =====

  async speak(text: string, voiceType: 'primary' | 'backup' | 'male' = 'primary', useSSML: boolean = true, customSpeed?: number): Promise<string> {
    this.updateUserInteraction()
    
    // Speaking text

    return this.playAudio(async () => {
      if (!(await this.ensureAudioReady())) {
        // Audio not ready, skipping speak
        return
      }
      
      const customAudioConfig = customSpeed ? { speakingRate: customSpeed } : undefined
      await this.ttsClient.synthesizeAndPlay(text, voiceType, useSSML, customAudioConfig)
    })
  }

  // ===== SPECIALIZED DANISH AUDIO FUNCTIONS =====

  async speakLetter(letter: string): Promise<string> {
    // Speak the Danish letter NAME via the single-source map (PRD-11: bare glyph for most letters,
    // explicit respelling for X/Z — see DANISH_LETTER_NAMES). Same text the prebake/audit enumerate.
    return this.speak(getDanishLetterName(letter))
  }

  /**
   * Warm the prebaked clips for these letters so a TIMED letter sequence isn't paced by each file's
   * first fetch (see `ttsClient.prefetchPrebaked`). Fire-and-forget; plays nothing.
   */
  prefetchLetters(letters: string[]): void {
    this.ttsClient.prefetchPrebaked(letters.map(getDanishLetterName))
  }

  /**
   * Same for a timed NUMBER sequence. `speakingRate` must match what the run passes to `speakNumber`
   * (Lær Tal uses `NUMBER_BROWSE_RATE`) — the rate is part of the prebake key.
   */
  prefetchNumbers(numbers: number[], speakingRate?: number): void {
    this.ttsClient.prefetchPrebaked(numbers.map(getDanishNumberText), 'primary', speakingRate)
  }

  /**
   * Warm a line so it plays instantly when it's needed — for a sentence a game can compose in advance,
   * e.g. the math games' correct-answer fact, known the moment the problem is generated. Handles either
   * path (prebaked file fetch or live synth). Fire-and-forget; plays nothing, cancels nothing.
   */
  warmSpeech(text: string): void {
    this.ttsClient.warmDynamic(text)
  }

  /** How much of the current line is still to be SPOKEN, ms (0 = nothing/unknown). See `speechHoldMs`. */
  speechRemainingMs(): number {
    return this.ttsClient.speechRemainingMs()
  }

  async speakNumber(number: number, customSpeed?: number): Promise<string> {
    // Speaking number
    
    return this.playAudio(async () => {
      this.updateUserInteraction()
      
      if (!(await this.ensureAudioReady())) {
        return
      }
      
      const numberText = getDanishNumberText(number)
      const customAudioConfig = customSpeed ? { speakingRate: customSpeed } : undefined
      await this.ttsClient.synthesizeAndPlay(numberText, 'primary', true, customAudioConfig)
    })
  }

  // Reward-ceremony narration (Reward Book PRD-01 §9). The CALLER picks the one line for the moment
  // (reward / gold / chapter-done / book-done — see src/config/danish-phrases.ts), because there is a
  // single TTS channel with no queue: a ceremony must speak exactly ONE utterance or the beats cancel
  // each other. Routes through speak() so the cache key matches the prebaked Danish phrase path.
  async speakReward(text: string): Promise<string> {
    return this.speak(text)
  }

  /**
   * Speak text using the en-US Ava (multilingual) voice.
   * Used by the Engelsk section for target words. Danish instruction/feedback audio
   * still goes through speak()/the da-DK path. Plain text (no Danish SSML wrapper).
   */
  async speakEnglish(text: string): Promise<string> {
    return this.playAudio(async () => {
      this.updateUserInteraction()

      if (!(await this.ensureAudioReady())) {
        return
      }

      await this.ttsClient.synthesizeAndPlay(text, 'english', false)
    })
  }

  async speakQuizPromptWithRepeat(text: string, _repeatWord: string, voiceType: 'primary' | 'backup' | 'male' = 'primary'): Promise<string> {
    // Playing quiz prompt with repeat word
    
    return this.playAudio(async () => {
      this.updateUserInteraction()
      
      if (!(await this.ensureAudioReady())) {
        // Audio not ready for quiz prompt
        return
      }
      
      // Keep it simple - just speak the full text
      await this.ttsClient.synthesizeAndPlay(text, voiceType, false)
    })
  }

  async speakAdditionProblem(num1: number, num2: number, voiceType: 'primary' | 'backup' | 'male' = 'primary'): Promise<string> {
    // Playing addition problem
    
    return this.playAudio(async () => {
      this.updateUserInteraction()
      
      if (!(await this.ensureAudioReady())) {
        return
      }
      
      await this.ttsClient.synthesizeAndPlay(mathPromptText('addition', num1, num2), voiceType, true)
    })
  }

  async speakSubtractionProblem(num1: number, num2: number, voiceType: 'primary' | 'backup' | 'male' = 'primary'): Promise<string> {
    // Playing subtraction problem

    return this.playAudio(async () => {
      this.updateUserInteraction()

      if (!(await this.ensureAudioReady())) {
        return
      }

      await this.ttsClient.synthesizeAndPlay(mathPromptText('subtraction', num1, num2), voiceType, true)
    })
  }

  async announceScore(score: number, voiceType: 'primary' | 'backup' | 'male' = 'primary'): Promise<string> {
    // Announcing score
    
    return this.playAudio(async () => {
      this.updateUserInteraction()
      
      if (!(await this.ensureAudioReady())) {
        return
      }
      
      if (score === 0) {
        await this.ttsClient.synthesizeAndPlay(DANISH_PHRASES.score.noPoints, voiceType, true)
      } else if (score === 1) {
        await this.ttsClient.synthesizeAndPlay(DANISH_PHRASES.score.onePoint, voiceType, true)
      } else {
        const scoreText = `${DANISH_PHRASES.score.multiplePoints.prefix} ${getDanishNumberText(score)} ${DANISH_PHRASES.score.multiplePoints.suffix}`
        await this.ttsClient.synthesizeAndPlay(scoreText, voiceType, true)
      }
    })
  }

  // Centralized game welcome audio system
  async playGameWelcome(gameType: string, voiceType: 'primary' | 'backup' | 'male' = 'primary'): Promise<string> {
    // Playing game welcome
    
    this.updateUserInteraction()

    // The welcome simply narrates the game's TITLE — these MUST stay exactly the card titles in
    // src/config/categoryThemes.ts (categoryContent.*.games[].title), which are also the in-game
    // GameShell titles. Keep all three aligned; don't invent a deviation here.
    const GAME_WELCOME_MESSAGES = {
      alphabet: 'Bogstav Quiz',
      alphabetlearning: 'Lær Alfabetet',
      math: 'Tal Quiz',
      numberlearning: 'Lær Tal',
      addition: 'Plus Opgaver',
      subtraction: 'Minus Opgaver',
      spelling: 'Stav Ordet',
      comparison: 'Sammenlign Tal',
      memory: 'Vendespil',
      colors: 'Farver',
      farvejagt: 'Farvejagt',
      ramfarven: 'Ram Farven',
      farvelaer: 'Lær Farver',
      farvequiz: 'Hvilken Farve?',
      nuancer: 'Nuancer',
      englishlisten: 'Lyt og Find',
      englishword: 'Find det Engelske Ord',
      laesordet: 'Læs Ordet',
      patterns: 'Hvad Mangler?',
      kreadraw: 'Fri Tegning',
      kreaguide: 'Tegn med Mig',
      kreacolor: 'Farvelæg',
      kreabeads: 'Perleplade',
      kreablocks: 'Byggeklodser',
      naturdyr: 'Hvor bor dyret? Træk dyret hen til det sted, hvor det bor.',
      naturaffald: 'Sortér affaldet. Træk affaldet hen i den rigtige skraldespand.',
      naturaarstid: 'Årstidstræet. Træk tingene hen til den årstid, de hører til.',
      naturlivet: 'Fra æg til frø. Hvad kommer først, og hvad kommer så? Læg dem i rækkefølge.',
      naturflyder: 'Synker eller flyder? Prøv tingen i vandet, og læg den så på den rigtige hylde.',
      naturflydergaet: 'Synker eller flyder? Gæt først, og læg tingen på en hylde. Prøv den så i vandet.',
      naturvaegt: 'Let eller tung? Sæt tingene på vippen, og find den tunge.',
      naturvaegtgaet: 'Let eller tung? Gæt, hvilken der er tungest. Så prøver vi på vippen.',
      naturvaegtorden: 'Let eller tung? Vej tingene på vippen, og stil dem fra den letteste til den tungeste.'
    }
    
    const welcomeMessage = GAME_WELCOME_MESSAGES[gameType as keyof typeof GAME_WELCOME_MESSAGES]
    
    if (!welcomeMessage) {
      // No welcome message found for game type
      return Promise.resolve('')
    }
    
    try {
      // Lead-in: let the wipe finish and the board settle before the title is spoken. Abandoned if
      // the child taps in the meantime — their own audio has the channel and this must not cut it off.
      const leadToken = this.entry.claim()
      if (!(await this.entry.pause(WELCOME_LEAD_IN_MS, leadToken))) return ''

      const result = await this.speak(welcomeMessage, voiceType, true)

      // Settle: a breath before the caller voices the first prompt. `speak` took the channel (and so
      // bumped the token), so the tail re-claims it; callers all re-check their own interaction guard
      // after awaiting this, which is what suppresses the prompt if the child started playing.
      const tailToken = this.entry.claim()
      await this.entry.pause(WELCOME_SETTLE_MS, tailToken)
      return result
    } catch (error) {
      // For iOS, resolve gracefully instead of throwing
      if (isIOS() && error instanceof Error) {
        // iOS welcome audio error - continuing without audio
        return Promise.resolve(`ios_fallback_${Date.now()}`)
      }
      
      logError('playGameWelcome error', { gameType, error })
      throw error
    }
  }

  // ===== CLEANUP AND MANAGEMENT =====

  stopAll(): void {
    this.stopCurrentAudio()
    this.isCurrentlyPlaying = false
    this.notifyPlayingStateChange()
  }

  /**
   * Cancel any currently playing audio immediately (alias for stopCurrentAudio for external use)
   */
  cancelCurrentAudio(): void {
    // Cancelling current audio
    this.stopCurrentAudio('manual_cancellation')
  }

  private setupGlobalCleanup(): void {
    const cleanup = () => {
      this.triggerNavigationCleanup()
      this.stopAll()
    }

    window.addEventListener('beforeunload', cleanup)
    window.addEventListener('pagehide', cleanup)

    if (typeof window !== 'undefined') {
      window.addEventListener('popstate', cleanup)
    }

    // Backgrounding a standalone PWA mid-clip (visibilitychange:hidden) must cancel narration
    // cleanly so the stall timer is disarmed — otherwise it fires on return and the whole sentence
    // re-speaks (in the Web Speech voice) seconds later (PRD-06 §5 / P3). stopAll resolves the play
    // promise as a cancellation (not an error), so no Web Speech fallback is triggered.
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', () => {
        if (document.hidden) this.stopAll()
      })
    }
  }

  public registerNavigationCleanup(callback: () => void): () => void {
    this.navigationCleanupCallbacks.push(callback)
    
    return () => {
      const index = this.navigationCleanupCallbacks.indexOf(callback)
      if (index > -1) {
        this.navigationCleanupCallbacks.splice(index, 1)
      }
    }
  }

  public triggerNavigationCleanup(): void {
    // Navigation cleanup triggered - stopping all audio
    
    // Stop all audio immediately
    this.stopCurrentAudio('navigation')
    
    // Run all navigation cleanup callbacks
    this.navigationCleanupCallbacks.forEach((callback, index) => {
      try {
        callback()
      } catch (error) {
        logError(`Error in navigation cleanup callback ${index + 1}`, { error })
      }
    })
    
    // Final cleanup
    this.stopAll()
    
    // Navigation cleanup completed
  }

  // ===== COMPATIBILITY / LEARNING-MODE HELPERS =====

  async speakColorHuntInstructions(phrase: string): Promise<string> {
    return this.speak(phrase)
  }

  async speakColorMixingInstructions(targetColor: string): Promise<string> {
    return this.speak(colorMixTargetText(targetColor))
  }

  /**
   * Read-only permission/readiness snapshot for bug reports. The provider instance is
   * module-private (set via setSimplifiedAudioContext) — this is the only outside window into it.
   */
  /**
   * The audio-activation snapshot for a bug report (Audio activation PRD-01 §4.7). The field set is
   * chosen so ONE future report answers "was it blocked, was it muted, or was it silent?" without a
   * second round trip to the owner:
   *   * `readiness` + the evidence behind it (prime result, a clip that sounded, the clock),
   *   * `userActivationSupported` SEPARATELY from `hasBeenActive`, so an unsupported environment stays
   *     distinguishable from a genuinely untapped one (§3.1 — unsupported reads as `false`),
   *   * app-context and `Howler.ctx` liveness as two fields, because they routinely disagree,
   *   * `audioSessionType`, which is the "muted by the device switch" question (WebKit 237322),
   *   * `everWorked`, which separates "never worked on this device" from "worked and then stopped".
   *
   * `audioContextState` is kept for continuity with older reports, and is NOT a liveness signal —
   * WebKit 263627 has it read `running` with a frozen clock.
   */
  getPermissionSnapshot(): {
    available: boolean
    isWorking?: boolean
    needsUserAction?: boolean
    audioContextState?: string
    readiness?: string
    primeResult?: string
    playbackOkOnce?: boolean
    playbackFailures?: number
    hasBeenActive?: boolean
    userActivationSupported?: boolean
    ctxLive?: boolean
    appCtx?: { state: string; currentTime: number } | null
    howlerCtx?: { state: string; currentTime: number } | null
    audioSessionType?: string | null
    everWorked?: boolean
  } {
    if (!simplifiedAudioContextInstance) return { available: false }
    try {
      const state = simplifiedAudioContextInstance.state
      const evidence = state?.evidence
      return {
        available: true,
        isWorking: state?.isWorking,
        needsUserAction: state?.needsUserAction,
        audioContextState: simplifiedAudioContextInstance.globalAudioContext?.state,
        readiness: state?.readiness,
        primeResult: evidence?.primeResult,
        playbackOkOnce: evidence?.playbackOkOnce,
        playbackFailures: evidence?.playbackFailures,
        hasBeenActive: evidence?.hasBeenActive,
        userActivationSupported: userActivationSupported(),
        // `ctxLive` is the OR'd 120ms clock probe. The two per-context readings below are what a single
        // snapshot can honestly say — `state` plus the clock's value. `running` with `currentTime: 0` is
        // the WebKit-263627 signature, and the two contexts routinely disagree (Howler closes and
        // rebuilds its own inside the first touch on iPad).
        ctxLive: evidence?.ctxLive,
        appCtx: readCtx(simplifiedAudioContextInstance.globalAudioContext),
        howlerCtx: readCtx(sfx.getWebAudioContext()),
        audioSessionType: simplifiedAudioContextInstance.audioSessionType,
        everWorked: audioEverWorked(),
      }
    } catch {
      return { available: false }
    }
  }

  getTTSStatus(): {
    cacheStats: { size: number; oldestEntry: number; newestEntry: number }
    isPlaying: boolean
    currentAudioId: string | null
  } {
    return {
      cacheStats: this.ttsClient.getCacheStats(),
      isPlaying: this.isCurrentlyPlaying,
      currentAudioId: this.currentAudioId
    }
  }
}

// Export singleton instance
export const simplifiedAudioController = new SimplifiedAudioController()