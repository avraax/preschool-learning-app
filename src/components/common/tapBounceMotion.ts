// Touch feedback for a TAP (owner, 2026-12-19: "some sort of feedback to the touch"). One-shot, so it is
// WAAPI on transform only (GPU, no framer spring, no idle loop), retriggerable on every tap, and on a
// SIBLING layer — never on a dnd-kit draggable's own node, whose transform belongs to the drag.
//   boing — a picked-up thing: squash, stretch, settle, from its feet (an animal, a sticker).
//   press — a surface: a small sink and a spring back (a card, a board).
// Reduced motion: nothing moves; the narration that follows every tap is the feedback.
// The component form (a wrapper replayed by a counter) is `TapBounce.tsx`. Not named `tapBounce.ts`:
// on a case-insensitive disk `./TapBounce` would resolve to it (.ts is tried before .tsx).

export type TapBounceKind = 'boing' | 'press'

const FRAMES: Record<TapBounceKind, { frames: Keyframe[]; duration: number; origin: string }> = {
  boing: {
    frames: [
      { transform: 'scale(1, 1)' },
      { transform: 'scale(1.1, 0.88)', offset: 0.22 },
      { transform: 'scale(0.94, 1.1)', offset: 0.5 },
      { transform: 'scale(1.03, 0.97)', offset: 0.76 },
      { transform: 'scale(1, 1)' },
    ],
    duration: 420,
    origin: '50% 100%',
  },
  press: {
    frames: [
      { transform: 'scale(1)' },
      { transform: 'scale(0.96)', offset: 0.35 },
      { transform: 'scale(1.012)', offset: 0.72 },
      { transform: 'scale(1)' },
    ],
    duration: 300,
    origin: '50% 50%',
  },
}

/** Play the tap feedback on `el` now. Safe to call on every tap: a new one replaces the running one. */
export const playTapBounce = (el: HTMLElement | null, kind: TapBounceKind, reduce: boolean): void => {
  if (!el || reduce || typeof el.animate !== 'function') return
  const f = FRAMES[kind]
  el.style.transformOrigin = f.origin
  el.getAnimations?.().forEach((a) => { if (a.id === 'tap-bounce') a.cancel() })
  const anim = el.animate(f.frames, { duration: f.duration, easing: 'cubic-bezier(0.33, 1, 0.68, 1)' })
  anim.id = 'tap-bounce'
}
