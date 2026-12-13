// A reset waiting to reach the side store (accounts PRD-03 W4, D5).
//
// `progressStore.resetAll()` wipes this child's Krea pieces, ledger and newSeen on THIS device, and the v4
// document carries the reset to the server through its own `sync.epoch`. The side rows need their own
// marker: without it the server still holds the old pieces and the next pull brings them straight back,
// and an OFFLINE iPad that still holds them pushes them back too. So the reset time is recorded here,
// network-free (progressStore must stay that way), and `profileDataSync` sends it as `meta/reset` — first
// in its next push — then clears it on the ack. The server drops every row older than it, refuses older
// rows from then on, and every device drops its own older copies when it pulls the reset.
//
// Recorded only for a child that syncs (the policy profileDataSync sets): a guest's reset leaves no key.

const PREFIX = 'bl-profile-reset:'

const storage = (): Storage | null => {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage
  } catch {
    return null
  }
}

let syncs: () => boolean = () => false

export const pendingReset = {
  setSyncPolicy(fn: () => boolean): void {
    syncs = fn
  },

  /** The child was reset at `at` (ms). A later reset replaces an earlier pending one. */
  mark(profileId: string | null, at: number): void {
    if (!profileId || !syncs()) return
    try {
      const prev = this.read(profileId)
      storage()?.setItem(`${PREFIX}${profileId}`, String(Math.max(prev, at)))
    } catch {
      /* quota → the next resetAll records it; the v4 epoch still resets the book */
    }
  },

  /** The pending reset time, or 0. */
  read(profileId: string | null): number {
    if (!profileId) return 0
    try {
      const n = Number(storage()?.getItem(`${PREFIX}${profileId}`))
      return Number.isSafeInteger(n) && n > 0 ? n : 0
    } catch {
      return 0
    }
  },

  /** The server confirmed a reset at or after `at`. A newer pending one (a second reset) stays. */
  confirm(profileId: string | null, at: number): void {
    if (!profileId) return
    try {
      if (this.read(profileId) <= at) storage()?.removeItem(`${PREFIX}${profileId}`)
    } catch {
      /* ignore */
    }
  },

  /** A deleted child: nothing to send any more. */
  forget(profileId: string): void {
    try {
      storage()?.removeItem(`${PREFIX}${profileId}`)
    } catch {
      /* ignore */
    }
  },
}
