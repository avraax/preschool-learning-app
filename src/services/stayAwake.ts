/**
 * The screen stays on while a game is played that nobody touches (Professorterning: both hands are on a real cube). An
 * iPad locks by itself after two minutes without a finger on it, and WebKit does not count a silent camera picture as
 * something being watched (`HTMLMediaElement::shouldDisableSleep`).
 *
 * It is the browser's own wake lock; in the app WebKit hands it on to `UIApplication`, so there is nothing native to add.
 * Safari only gives it a few seconds after a tap, so it is asked for as soon as the game opens, and with the next tap
 * when that was too late. An iPad that lies there forgotten may sleep: it is let go when nothing has happened for long.
 */

const FORGOTTEN_MS = 180_000

interface Lock { release: () => Promise<void>; addEventListener: (type: 'release', then: () => void) => void }
interface Giver { request: (type: 'screen') => Promise<Lock> }
type Doc = Pick<Document, 'hidden' | 'addEventListener' | 'removeEventListener'>

export class StayAwake {
  private lock: Lock | null = null
  private asking = false
  private until: number
  private open = true
  private readonly giver: Giver | undefined
  private readonly doc: Doc
  constructor(now: number, giver: Giver | undefined = (navigator as { wakeLock?: Giver }).wakeLock, doc: Doc = document) {
    this.giver = giver
    this.doc = doc
    this.until = now + FORGOTTEN_MS
    doc.addEventListener('visibilitychange', this.ask)
    doc.addEventListener('pointerup', this.touched)
    this.ask()
  }

  /** Somebody is playing (`busy`), or just another moment has gone. */
  tick(now: number, busy: boolean): void {
    if (busy) {
      const slept = now > this.until
      this.until = now + FORGOTTEN_MS
      if (slept) this.ask()
    } else if (now > this.until) this.letGo()
  }

  close(): void {
    this.open = false
    this.doc.removeEventListener('visibilitychange', this.ask)
    this.doc.removeEventListener('pointerup', this.touched)
    this.letGo()
  }

  private readonly touched = (e: Event): void => { this.until = Math.max(this.until, e.timeStamp + FORGOTTEN_MS); this.ask() }

  private readonly ask = (): void => {
    if (!this.giver || !this.open || this.lock || this.asking || this.doc.hidden) return
    this.asking = true
    this.giver.request('screen').then((lock) => {
      this.asking = false
      if (!this.open) { void lock.release().catch(() => {}); return }
      this.lock = lock
      // Hidden, or the battery is low: the system takes it back by itself.
      lock.addEventListener('release', () => { if (this.lock === lock) this.lock = null })
    }, () => { this.asking = false })
  }

  private letGo(): void {
    const lock = this.lock
    this.lock = null
    void lock?.release().catch(() => {})
  }
}
