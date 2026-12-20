// THE SCREEN every Natur sort game is (owner, 2026-12-20: one red line through all of them). It owns what
// used to be copied four times: the GameShell, the calm wash over the skin's own world, the SortBoard
// wiring from `useSortGame`, the zones' common padding (clear of the floating header), the tray band with
// Hør igen, the tray item frame (one size, the picked halo, the boing) and the placed-item tap. A game
// passes its zones' layout, how a zone looks, and its pictures.
import React, { useLayoutEffect, useRef } from 'react'
import { hasItemRect, takeItemRect } from './flight'
import { Box } from '@mui/material'
import { alpha, useTheme } from '@mui/material/styles'
import GameShell from '../../common/GameShell'
import { NaturRepeatButton } from '../../common/RepeatButton'
import { TapBounce } from '../../common/TapBounce'
import { playTapBounce } from '../../common/tapBounceMotion'
import { SortBoard } from './SortBoard'
import { PICKED_HALO, ZONES_PAD } from './zoneFeedback'
import type { SortItem, SortZone } from './sortModel'
import type { useSortGame } from './useSortGame'
import { PHONE_LANDSCAPE, PHONE_PORTRAIT } from '../../../theme/phoneMedia'

type Game<T extends SortItem> = ReturnType<typeof useSortGame<T>>

// THE TRAY ITEM SIZE — one size for every item (owner, 2026-12-19: "the same size and fill as much as
// possible"), bounded by the band's height (22vh, capped 190px) and by its width shared among the slots
// (`--slots`; 240px is the Hør igen pill + margins). Phone portrait stacks the pill ABOVE the row, and is
// bounded by the stacked band's height too (measured at 375×667).
const TRAY_ITEM = 'min(calc(min(22vh, 190px) * 0.8), calc((100vw - 240px) / var(--slots) - 12px), 160px)'
const TRAY_ITEM_PHONE = 'min(78px, calc((100vw - 200px) / var(--slots) - 8px))'
const TRAY_ITEM_PHONE_PORTRAIT = 'min(100px, calc((100vw - 24px) / var(--slots) - 8px), calc(26vh - 74px))'

/** An item's picture: contained, undraggable, with the shared soft shadow. */
export const ItemImg: React.FC<{ src: string; alt: string; size: string }> = ({ src, alt, size }) => (
  <Box
    component="img"
    src={src}
    alt={alt}
    draggable={false}
    sx={{ width: size, height: size, objectFit: 'contain', display: 'block', pointerEvents: 'none', userSelect: 'none', filter: 'drop-shadow(0 6px 8px rgba(0,0,0,0.25))' }}
  />
)

/**
 * A PLACED item (or Livet's pre-placed stage): a tap SAYS its line and is consumed here, so it can never
 * also reach the zone underneath and place the selected item. Settles in when just placed.
 */
export const PlacedItem: React.FC<{
  id: string
  justPlaced: boolean
  reduce: boolean
  onSay: () => void
  /** A game's own keyframe animation (Livet's life pulse) — wins over the settle. */
  animation?: string
  sx?: object
  children: React.ReactNode
}> = ({ id, justPlaced, reduce, onSay, animation, sx, children }) => {
  const ref = useRef<HTMLDivElement | null>(null)
  // A just-placed item FLIES from where it was (FLIP, one-shot WAAPI on this non-draggable box, a small arc);
  // with no recorded rect (a re-mount, a pre-placed stage) it keeps the settle. Read during render so the
  // CSS settle stands down for a flight (two animations would fight over the transform).
  const flies = justPlaced && !reduce && hasItemRect(id)
  useLayoutEffect(() => {
    if (!justPlaced) return
    const from = takeItemRect(id)
    const el = ref.current
    if (!from || !el || reduce) return
    const to = el.getBoundingClientRect()
    if (!to.width || !to.height) return
    const dx = from.left + from.width / 2 - (to.left + to.width / 2)
    const dy = from.top + from.height / 2 - (to.top + to.height / 2)
    const k = Math.max(0.4, Math.min(2.5, from.width / to.width))
    if (Math.hypot(dx, dy) < 6) return
    const lift = Math.min(80, Math.hypot(dx, dy) * 0.25)
    el.animate(
      [
        { transform: `translate(${dx}px, ${dy}px) scale(${k})` },
        { transform: `translate(${dx * 0.45}px, ${dy * 0.45 - lift}px) scale(${(k + 1) / 2})`, offset: 0.45 },
        { transform: 'translate(0, 0) scale(1)' },
      ],
      { duration: 460, easing: 'cubic-bezier(0.33, 0, 0.25, 1)' },
    )
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  return (
  <Box
    ref={ref}
    data-placed={id}
    onPointerDown={(e) => e.stopPropagation()}
    onClick={(e) => {
      e.stopPropagation()
      // The bounce goes on the picture's own layer, not this box (the settle owns this one).
      playTapBounce(e.currentTarget.firstElementChild as HTMLElement | null, 'boing', reduce)
      onSay()
    }}
    sx={[
      {
        cursor: 'pointer',
        '@keyframes naturSettle': {
          '0%': { transform: 'translateY(-22px) scale(0.6)', opacity: 0 },
          '50%': { transform: 'translateY(4px) scale(1.05)', opacity: 1 },
          '100%': { transform: 'translateY(0) scale(1)', opacity: 1 },
        },
        '@keyframes naturFadeIn': { from: { opacity: 0 }, to: { opacity: 1 } },
        animation: animation ?? (justPlaced && !flies ? (reduce ? 'naturFadeIn 0.3s ease-out' : 'naturSettle 0.8s ease-out') : 'none'),
      },
      sx ?? {},
    ]}
  >
    {children}
  </Box>
  )
}

export interface NaturSortScreenProps<T extends SortItem> {
  game: Game<T>
  title: string
  intro: string
  /** The tray's slot count (sizes every item the same). */
  slots: number
  /** Each item's picture. */
  art: (item: T) => string
  alt: (item: T) => string
  /** The zones' layout — added to the shared padding. */
  zonesSx: object
  zonesRef: React.Ref<HTMLDivElement>
  /** `items`: the draggables riding IN this zone (PRD-03: the object in the water, on a seat). */
  renderZone: (zone: SortZone, ctx: { over: boolean; glowing: boolean; shake: boolean; items: React.ReactNode[] }) => React.ReactNode
  /** Extra board state (`false` keeps the board un-answerable, e.g. during Livet's life animation). */
  enabled?: boolean
  /** Data attributes on the board root (probes read them). */
  boardData?: Record<string, string | undefined>
  /** A layer drawn over the board under the zones (Livet's arrows), and the adult-only aria names. */
  overlay?: React.ReactNode
  ariaNames?: string
  /**
   * False when nothing ever waits in the tray (Synker eller flyder?: the object hangs on the stage and the
   * answer is a tap): the band shrinks to Hør igen alone, and the zones get the room.
   */
  trayItems?: boolean
}

export function NaturSortScreen<T extends SortItem>(props: NaturSortScreenProps<T>) {
  const { game, title, intro, slots, art, alt, zonesSx, zonesRef, renderZone, enabled = true, boardData, overlay, ariaNames, trayItems = true } = props
  const { reduce, leaving, gameReady, guideReaction, celebration, litZones, shakeZone, pulseOf, boardProps } = game
  // The board stands on the app's OWN world, in the active skin, under a calm wash of that skin's own
  // background colour (~90%), so only a hint of the theme shows and the play carries the focus.
  const wash = useTheme().palette.background.default
  const dataAttrs = Object.fromEntries(Object.entries(boardData ?? {}).map(([k, v]) => [`data-${k}`, v]))
  return (
    <GameShell
      categoryId="natur"
      title={title}
      fullBleed
      lightScene
      guide={false}
      guideReaction={guideReaction}
      celebration={{ show: celebration.showCelebration, intensity: celebration.celebrationIntensity, duration: celebration.celebrationDuration, onComplete: celebration.stopCelebration }}
    >
      <Box
        data-natur-board
        {...dataAttrs}
        sx={{
          position: 'absolute',
          inset: 0,
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
          background: `linear-gradient(180deg, ${alpha(wash, 0.86)} 0%, ${alpha(wash, 0.94)} 100%)`,
        }}
      >
        {overlay}
        <SortBoard<T>
          {...boardProps}
          enabled={gameReady && !leaving && enabled}
          zonesRef={zonesRef}
          zonesSx={{ ...ZONES_PAD, ...zonesSx }}
          renderZone={(zone, { over, items }) => (
            <TapBounce pulse={pulseOf(`zone:${zone.id}`)} kind="press" reduce={reduce} sx={{ flex: 1, display: 'flex', minWidth: 0 }}>
              {renderZone(zone, { over, glowing: !!litZones?.includes(zone.id), shake: shakeZone === zone.id, items })}
            </TapBounce>
          )}
          renderItem={(item, { selected, riding }) => (
            <Box
              data-tray-slot={riding ? 'riding' : selected ? 'selected' : 'idle'}
              sx={{
                position: 'relative',
                // In the tray: the one shared size. Riding in a zone (PRD-03): the box the zone gives it.
                ...(riding
                  ? { width: '100%', height: '100%' }
                  : {
                      width: TRAY_ITEM,
                      height: TRAY_ITEM,
                      [PHONE_LANDSCAPE]: { width: TRAY_ITEM_PHONE, height: TRAY_ITEM_PHONE },
                      [PHONE_PORTRAIT]: { width: TRAY_ITEM_PHONE_PORTRAIT, height: TRAY_ITEM_PHONE_PORTRAIT },
                    }),
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                // The SELECTED item's spotlight (after a tap): a soft warm pool UNDER it — never a
                // transform on the draggable. Every item is equally movable otherwise.
                '&::before': selected && !riding ? PICKED_HALO : undefined,
              }}
            >
              <TapBounce pulse={pulseOf(`item:${item.id}`)} kind="boing" reduce={reduce} sx={{ position: 'relative', zIndex: 1, width: '100%', height: '100%' }}>
                <ItemImg src={art(item)} alt={alt(item)} size="100%" />
              </TapBounce>
            </Box>
          )}
          renderTray={(items) => (
            <Box
              data-natur-tray
              style={{ ['--slots' as string]: String(slots) }}
              sx={{
                flex: '0 0 auto',
                position: 'relative',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: { xs: 1.5, md: 3 },
                height: 'clamp(112px, 22vh, 190px)',
                pb: 'env(safe-area-inset-bottom)',
                px: 'max(12px, env(safe-area-inset-left))',
                background: 'linear-gradient(180deg, rgba(244,236,214,0.92) 0%, rgba(226,212,178,0.98) 100%)',
                boxShadow: '0 -6px 18px rgba(60,40,10,0.18)',
                borderTop: '3px solid rgba(255,255,255,0.7)',
                [PHONE_LANDSCAPE]: { height: '96px' },
                [PHONE_PORTRAIT]: { flexDirection: 'column', gap: '6px', justifyContent: 'center', height: 'clamp(140px, 26vh, 220px)' },
                transition: reduce ? 'opacity 0.2s' : 'opacity 0.35s ease',
                opacity: leaving ? 0.4 : 1,
                ...(trayItems
                  ? {}
                  : {
                      height: 'auto',
                      py: '10px',
                      [PHONE_LANDSCAPE]: { height: 'auto', py: '6px' },
                      [PHONE_PORTRAIT]: { flexDirection: 'row', height: 'auto', py: '8px' },
                    }),
              }}
            >
              {/* In flow, not absolute: the item row centres in what is LEFT, so it can never run under it. */}
              <Box sx={{ flex: '0 0 auto' }}>
                {/* Hør igen repeats the game's INTRO — the line the arrival speaks (owner, 2026-12-19); the
                    per-item question belongs to a tap on the item itself. */}
                <NaturRepeatButton onClick={() => game.sayIntro(intro)} disabled={false} />
              </Box>
              {trayItems && <Box sx={{ flex: '1 1 auto', minWidth: 0, display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '12px', [PHONE_LANDSCAPE]: { gap: '8px' }, [PHONE_PORTRAIT]: { flex: '0 0 auto', width: '100%', gap: '8px' } }}>
                {items}
              </Box>}
            </Box>
          )}
        />
        {ariaNames && (
          // The places' names for the adult reading along (aria), never spoken as a giveaway.
          <Box component="span" sx={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)' }}>
            {ariaNames}
          </Box>
        )}
      </Box>
    </GameShell>
  )
}

export default NaturSortScreen
