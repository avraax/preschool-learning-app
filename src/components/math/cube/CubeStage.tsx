import React, { useCallback, useEffect, useId, useImperativeHandle, useRef, useState } from 'react'
import { Box } from '@mui/material'
import { CUBE_LOOK, type Face } from '../../../config/cube/cubeColors'
import { useReducedMotion } from '../../../hooks/useReducedMotion'
import { AFTER_CAPTURE_EVENT, BEFORE_CAPTURE_EVENT } from '../../../services/captureExclude'
import { sfx } from '../../../services/sfxClient'
import { FACELETS, SOLVED, makeTurn, turnCube, turnFace, turnQuarters, type CubeState, type Hold, type Turn, type Vec } from './cubeModel'
import { HOME_VIEW, dragRow, facing, slotOf, type View } from './cubeView'
import { CubeScene, type ArrowOnScreen, type Point } from './engine/CubeScene'

// The cube on screen (cube PRD §4.1): one canvas, one CubeScene, and every way to turn it.
//
//   - DRAG a row along: that side follows the finger and clicks into place on release.
//   - TAP a side: two fat curved arrows appear on it; tap one.
//   - TAP the hint arrow.
//   All of them end in ONE `applyTurn()` — the demos too — so sound, queueing and the string agree.
//   - Anywhere else (the background, a centre, a middle row) a drag turns the WHOLE cube round. With
//     `freeView` it stays where it is let go (nearest hold); in a lesson it springs back, or "op" and the
//     arrows would stop being true.
//
// Drag direction is read off the projected cube, never off screen left/right. While a side is turning at
// most ONE more turn is remembered; a child's burst of taps must not play itself out for ten seconds.
//
// The arrows are an SVG overlay with a CSS pulse, so a cube waiting for the child draws no frames.

export interface CubeStageHandle {
  /** Turn a side as the app (a demo): not counted as the child's. False when a turn is still landing. */
  play: (turn: Turn, ms: number, done?: () => void) => boolean
  /** Show this cube at rest, now. */
  setCube: (state: CubeState) => void
  /** A turn is on its way to its place. */
  isTurning: () => boolean
  getCube: () => CubeState
  /** Show once more what the hint arrow means (Hør igen). */
  showHow: () => void
}

export interface CubeStageProps {
  /** The cube on mount; afterwards the stage owns it (`setCube` replaces it). */
  initial?: CubeState
  hold: Hold
  view?: View
  /** The arrow to follow, or none. */
  hint?: Turn | null
  /** Each new hint is shown first: its side sets off and goes back, and then the arrow waits. */
  preview?: boolean
  /** Stickers that fade back while something else is being taught — asked afresh after every turn. */
  dimmed?: ((state: CubeState) => ReadonlySet<number> | null) | null
  /** The child can turn sides. */
  enabled?: boolean
  /** The whole cube stays where it is let go; `onHold` reports how it is now held. */
  freeView?: boolean
  onHold?: (hold: Hold) => void
  /** Not `freeView`: the cube was swung so far that this other side is in front. It springs back unless `hold` follows. */
  onSwipe?: (front: Face) => void
  /** A turn begins — where its word is spoken, so voice and hand go together. */
  onStart?: (turn: Turn, by: 'child' | 'demo') => void
  /** A turn has landed. `by` tells the child's own from a demo's. */
  onTurn?: (turn: Turn, after: CubeState, by: 'child' | 'demo') => void
  /** The child touched the cube (cancels a pending hint, counts as playing). */
  onTouch?: () => void
  /** Stickers that blink: the ones to look at again. */
  marked?: ReadonlySet<number> | null
  /** Which colour stands on each side, for a cube with its colours in other places. */
  layout?: Readonly<Record<Face, Face>> | null
  /** With the child's turning off, the hint arrow is a button (own cube: "I have done it"). */
  onHintTap?: () => void
  /** Tapping one sticker instead of turning (own cube, filling in colours). */
  onSticker?: (index: number) => void
  sx?: object
}

/** A child's quarter turn, and turning the whole cube. */
export const TURN_MS = 420
export const VIEW_MS = 420
const SLOP = 9
/** Pull a row past this and it goes; less, and it falls back. */
const COMMIT_ANGLE = (24 * Math.PI) / 180
const QUARTER = Math.PI / 2
/** Showing the next turn: so far, out and back. Clearly not a turn, clearly which way. */
const PREVIEW = { angle: (34 * Math.PI) / 180, half: (52 * Math.PI) / 180, out: 520, home: 380 }

interface Gesture {
  id: number
  x: number
  y: number
  mode: 'undecided' | 'row' | 'spin'
  picked: ReturnType<CubeScene['pick']>
  side?: Face
  sign?: 1 | -1
  /** Screen direction of the pull, px per cube unit. */
  dx?: number
  dy?: number
  angle: number
  lastX: number
  lastY: number
  moved: number
}

interface Arrow extends ArrowOnScreen { turn: Turn; hint: boolean }

const CubeStage = React.forwardRef<CubeStageHandle, CubeStageProps>(function CubeStage(
  { initial = SOLVED, hold, view = HOME_VIEW, hint = null, preview = false, dimmed = null, enabled = true, freeView = false, onHold, onSwipe, onStart, onTurn, onTouch, onSticker, marked = null, layout = null, onHintTap, sx },
  ref,
) {
  const reduce = useReducedMotion()
  const hostRef = useRef<HTMLDivElement>(null)
  const sceneRef = useRef<CubeScene | null>(null)
  const cube = useRef<CubeState>(initial)
  const turning = useRef(false)
  const queued = useRef<Turn | null>(null)
  const gesture = useRef<Gesture | null>(null)
  /** The turn being shown, and which step was shown last: each once. */
  const showing = useRef<Turn | null>(null)
  const shownFor = useRef('')
  const [lost, setLost] = useState(false)
  const [busy, setBusy] = useState(false)
  const [chosen, setChosen] = useState<Face | null>(null)
  const [rev, setRev] = useState(0)
  const [arrows, setArrows] = useState<Arrow[]>([])
  const [blinks, setBlinks] = useState<{ index: number; points: string }[]>([])

  const live = useRef({ layout, hold, view, enabled, freeView, dimmed, onHold, onSwipe, onStart, onTurn, onTouch, onSticker, reduce })
  live.current = { layout, hold, view, enabled, freeView, dimmed, onHold, onSwipe, onStart, onTurn, onTouch, onSticker, reduce }

  const paint = useCallback((scene: CubeScene) => {
    const names = live.current.layout
    const colors = names ? [...cube.current].map((c) => names[c as Face] ?? c).join('') : cube.current
    scene.setCube(colors, live.current.dimmed?.(cube.current) ?? null)
  }, [])

  // ----- the scene: one per mount, in an effect (StrictMode mounts twice) -----------------------------
  useEffect(() => {
    const host = hostRef.current
    if (!host) return
    const canvas = document.createElement('canvas')
    Object.assign(canvas.style, { position: 'absolute', inset: '0', width: '100%', height: '100%', display: 'block' })
    host.appendChild(canvas)
    let scene: CubeScene
    try {
      scene = new CubeScene({
        canvas,
        onContextLost: () => setLost(true),
        onContextRestored: () => { setLost(false); paint(scene) },
        onSettle: () => setRev((n) => n + 1),
        near: !!live.current.onSticker,
        toMiddle: () => {
          // Only when the stage fills its place: beside the camera's picture it has a middle of its own.
          const place = host.closest<HTMLElement>('[data-cube-place]'), screen = place?.parentElement
          if (!place || !screen || host.offsetWidth < place.offsetWidth - 2) return 0
          return screen.offsetWidth / 2 - (place.offsetLeft - screen.offsetLeft + place.offsetWidth / 2)
        },
      })
    } catch (err) {
      console.warn('[Professorterning] WebGL unavailable', err)
      canvas.remove()
      setLost(true)
      return
    }
    setLost(false)
    sceneRef.current = scene
    const box = host.getBoundingClientRect()
    scene.resize(box.width, box.height)
    scene.setPose(live.current.hold, live.current.view, 0)
    paint(scene)
    const ro = new ResizeObserver(([e]) => { if (e) scene.resize(e.contentRect.width, e.contentRect.height) })
    ro.observe(host)
    // The feedback screenshot reads the canvas later than it was drawn: a still stands in for it.
    let still: HTMLImageElement | null = null
    const after = () => { still?.remove(); still = null; canvas.style.visibility = '' }
    const before = () => {
      after()
      const src = scene.snapshot()
      if (!src) return
      still = document.createElement('img')
      still.src = src
      still.alt = ''
      Object.assign(still.style, { position: 'absolute', inset: '0', width: '100%', height: '100%', pointerEvents: 'none' })
      host.appendChild(still)
      canvas.style.visibility = 'hidden'
    }
    window.addEventListener(BEFORE_CAPTURE_EVENT, before)
    window.addEventListener(AFTER_CAPTURE_EVENT, after)
    return () => {
      window.removeEventListener(BEFORE_CAPTURE_EVENT, before)
      window.removeEventListener(AFTER_CAPTURE_EVENT, after)
      after()
      ro.disconnect()
      scene.dispose()
      canvas.remove()
      sceneRef.current = null
      turning.current = false
      queued.current = null
    }
  }, [paint])

  useEffect(() => {
    if (turning.current || !sceneRef.current) return
    showing.current = null
    paint(sceneRef.current)
    setRev((n) => n + 1)
  }, [dimmed, layout, paint])

  const poseKey = `${hold.up}${hold.front}${view.az},${view.el}`
  useEffect(() => {
    sceneRef.current?.setPose(live.current.hold, live.current.view, live.current.reduce ? 0 : VIEW_MS)
  }, [poseKey])

  // ----- THE turn: every gesture and every demo comes through here -----------------------------------
  const applyTurn = useCallback((turn: Turn, by: 'child' | 'demo', opts: { from?: number; ms?: number; done?: () => void } = {}): boolean => {
    const scene = sceneRef.current
    if (turning.current) {
      if (by === 'child') queued.current = turn
      return false
    }
    turning.current = true
    // A finger still pulling a row lets go: two turns on one cube would leave neither finished.
    if (gesture.current?.mode === 'row') gesture.current = null
    // Being shown: the real turn goes on from where the side is.
    const shownTo = showing.current ? scene?.angleOf(turnFace(turn)) ?? 0 : 0
    showing.current = null
    setBusy(true)
    setChosen(null)
    const q = turnQuarters(turn)
    const to = (q === 3 ? -1 : q) * QUARTER
    const from = opts.from ?? shownTo
    const quarters = Math.abs(to - from) / QUARTER
    const ms = live.current.reduce ? 1 : Math.max(60, (opts.ms ?? TURN_MS) * (opts.ms ? 1 : quarters))
    live.current.onStart?.(turn, by)
    sfx.play('block-place', { rate: by === 'child' ? 1.25 : 1.1 })
    const land = () => {
      cube.current = turnCube(cube.current, turn)
      turning.current = false
      setBusy(false)
      if (sceneRef.current) paint(sceneRef.current)
      live.current.onTurn?.(turn, cube.current, by)
      opts.done?.()
      const next = queued.current
      queued.current = null
      if (next && live.current.enabled && !turning.current) applyTurn(next, 'child')
    }
    if (scene) scene.animateSwing(turnFace(turn), from, to, ms, land)
    else land() // no WebGL: the cube still turns, unseen
    return true
  }, [paint])

  useImperativeHandle(ref, () => ({
    isTurning: () => turning.current,
    play: (turn, ms, done) => applyTurn(turn, 'demo', { ms, done }),
    setCube: (state) => {
      cube.current = state
      turning.current = false
      queued.current = null
      showing.current = null
      setBusy(false)
      setChosen(null)
      if (sceneRef.current) paint(sceneRef.current)
    },
    getCube: () => cube.current,
    showHow: () => { if (!showing.current) { shownFor.current = ''; setRev((n) => n + 1) } },
  }), [applyTurn, paint])

  // ----- the next turn, shown: not a turn, and any real one or a finger ends it --------------------------
  const endShowing = useCallback(() => {
    if (!showing.current) return
    showing.current = null
    if (sceneRef.current) paint(sceneRef.current)
    setRev((n) => n + 1)
  }, [paint])
  useEffect(() => {
    const scene = sceneRef.current
    if (showing.current && (showing.current !== hint || !preview)) endShowing()
    if (!scene?.drawn || !preview || !hint || busy || chosen || gesture.current || scene.moving) return
    const step = `${cube.current}${hint}${poseKey}`
    if (shownFor.current === step) return
    shownFor.current = step
    if (live.current.reduce) return
    showing.current = hint
    const q = turnQuarters(hint), side = turnFace(hint)
    const to = (q === 3 ? -1 : 1) * (q === 2 ? PREVIEW.half : PREVIEW.angle)
    scene.animateSwing(side, 0, to, PREVIEW.out, () =>
      scene.animateSwing(side, to, 0, PREVIEW.home, () => { showing.current = null; setRev((n) => n + 1) }))
  }, [hint, preview, busy, chosen, rev, poseKey, endShowing])

  // ----- the arrows ------------------------------------------------------------------------------------
  useEffect(() => {
    const scene = sceneRef.current
    if (!scene?.drawn || busy || scene.moving) { setArrows([]); return }
    const list: Arrow[] = []
    const add = (turn: Turn, isHint: boolean) =>
      list.push({ turn, hint: isHint, ...scene.arrow(turnFace(turn), turnQuarters(turn), isHint ? 'hint' : 'choice') })
    if (enabled && chosen) for (const q of [1, 3] as const) add(makeTurn(chosen, q), false)
    else if (hint) add(hint, true)
    setArrows(list)
  }, [hint, preview, chosen, busy, enabled, rev, poseKey])

  useEffect(() => { setChosen(null) }, [poseKey, enabled])

  useEffect(() => {
    const scene = sceneRef.current
    if (!scene?.drawn || !marked?.size || scene.moving) { setBlinks([]); return }
    setBlinks([...marked].filter((i) => facing(view, slotOf(hold, FACELETS[i].face)) > 0.2)
      .map((index) => ({ index, points: scene.sticker(index).map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ') })))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [marked, rev, poseKey])

  // ----- gestures --------------------------------------------------------------------------------------
  const at = (e: React.PointerEvent): Point => {
    const r = hostRef.current!.getBoundingClientRect()
    return { x: e.clientX - r.left, y: e.clientY - r.top }
  }

  const onPointerDown = (e: React.PointerEvent) => {
    const scene = sceneRef.current
    if (!scene || gesture.current || (e.pointerType === 'mouse' && e.button !== 0)) return
    live.current.onTouch?.()
    endShowing()
    const p = at(e)
    try {
      (e.currentTarget as Element).setPointerCapture(e.pointerId)
    } catch {
      /* the pointer is already gone: the gesture simply ends */
    }
    gesture.current = { id: e.pointerId, x: p.x, y: p.y, lastX: p.x, lastY: p.y, mode: 'undecided', picked: scene.pick(p.x, p.y), angle: 0, moved: 0 }
  }

  /** The row a pull takes hold of, or a spin of the whole cube. */
  const decide = (g: Gesture, scene: CubeScene, dx: number, dy: number): void => {
    g.mode = 'spin'
    if (!g.picked || !live.current.enabled || turning.current || live.current.onSticker) return
    const { face, pos } = g.picked
    const best = scene.tangents(face, pos)
      .map((t) => ({ ...t, fit: (t.dx * dx + t.dy * dy) / (Math.hypot(t.dx, t.dy) || 1) }))
      .reduce((a, b) => (b.fit > a.fit ? b : a))
    const row = dragRow(pos as Vec, face, best.along)
    if (!row) return
    Object.assign(g, { mode: 'row', side: row.side, sign: row.sign, dx: best.dx, dy: best.dy })
    setChosen(null)
    setBusy(true)
  }

  const onPointerMove = (e: React.PointerEvent) => {
    const g = gesture.current, scene = sceneRef.current
    if (!g || !scene || e.pointerId !== g.id) return
    const p = at(e)
    const dx = p.x - g.x, dy = p.y - g.y
    g.moved = Math.max(g.moved, Math.hypot(dx, dy))
    if (g.mode === 'undecided') {
      if (g.moved < SLOP) return
      decide(g, scene, dx, dy)
      setArrows([])
      setChosen(null)
    }
    if (g.mode === 'row') {
      const len2 = g.dx! * g.dx! + g.dy! * g.dy!
      // One cube width of pull is a quarter turn.
      const units = (dx * g.dx! + dy * g.dy!) / (len2 || 1)
      g.angle = Math.max(-QUARTER, Math.min(QUARTER, (units / 2.4) * QUARTER * g.sign!))
      scene.swing(g.side!, g.angle)
    } else if (g.mode === 'spin') scene.spin(p.x - g.lastX, p.y - g.lastY)
    g.lastX = p.x
    g.lastY = p.y
  }

  const onPointerUp = (e: React.PointerEvent) => {
    const g = gesture.current, scene = sceneRef.current
    if (!g || e.pointerId !== g.id) return
    gesture.current = null
    if (!scene) return
    const cancelled = e.type === 'pointercancel'
    if (g.mode === 'row') {
      const turn = makeTurn(g.side!, g.angle > 0 ? 1 : 3)
      if (!cancelled && live.current.enabled && Math.abs(g.angle) >= COMMIT_ANGLE) applyTurn(turn, 'child', { from: g.angle })
      else if (!turning.current) scene.animateSwing(g.side!, g.angle, 0, 140, () => setBusy(false))
      return
    }
    if (g.mode === 'spin') {
      const front = scene.nearestHold().front
      if (!live.current.freeView && live.current.onSwipe && !cancelled && front !== live.current.hold.front) { live.current.onSwipe(front); return }
      const next = live.current.freeView ? scene.nearestHold() : live.current.hold
      if (next.up === live.current.hold.up && next.front === live.current.hold.front) scene.setPose(next, live.current.view, VIEW_MS)
      else live.current.onHold?.(next)
      return
    }
    if (cancelled || !g.picked) { setChosen(null); return }
    if (live.current.onSticker) { live.current.onSticker(g.picked.index); return }
    if (!live.current.enabled) return
    sfx.play('tap')
    const side = g.picked.face
    setChosen((c) => (c === side ? null : side))
  }

  const tapArrow = (turn: Turn) => (e: React.PointerEvent) => {
    e.stopPropagation()
    live.current.onTouch?.()
    if (live.current.enabled) applyTurn(turn, 'child')
    else onHintTap?.()
  }

  const shown = arrows.filter((a) => facing(view, slotOf(hold, turnFace(a.turn))) > 0)
  return (
    <Box
      ref={hostRef}
      data-cube-stage
      data-cube-state={cube.current}
      data-cube-busy={busy || undefined}
      data-cube-hint={hint ?? undefined}
      data-cube-lost={lost || undefined}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      sx={{ position: 'relative', width: '100%', height: '100%', touchAction: 'none', userSelect: 'none', WebkitUserSelect: 'none', WebkitTapHighlightColor: 'transparent', ...sx }}
    >
      <Box
        component="svg"
        aria-hidden
        sx={{
          position: 'absolute', inset: 0, width: '100%', height: '100%', overflow: 'visible', pointerEvents: 'none', zIndex: 1,
          // On the whole layer, so the pulse is the compositor's work.
          animation: !reduce && shown.some((a) => a.hint) ? 'blCubeArrow 1.6s ease-in-out infinite' : undefined,
          '@keyframes blCubeArrow': { '0%, 100%': { opacity: 1 }, '50%': { opacity: 0.62 } },
        }}
      >
        {shown.map((a) => <ArrowShape key={a.turn + a.hint} arrow={a} onPress={enabled || onHintTap ? tapArrow(a.turn) : undefined} />)}
        {blinks.map((b) => (
          <Box component="polygon" key={b.index} data-cube-mark={b.index} points={b.points} sx={{ fill: 'none', stroke: CUBE_LOOK.arrow, strokeWidth: 7, strokeLinejoin: 'round', animation: reduce ? undefined : 'blCubeArrow 1.1s ease-in-out infinite' }} />
        ))}
      </Box>
    </Box>
  )
})

const pathOf = (points: readonly Point[]) => `M${points.map((p) => `${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join('L')}`

/** A slim ribbon lying on the side, its tail fading in; a thin white rim and a little shade read on all six colours. */
const ArrowShape: React.FC<{ arrow: Arrow; onPress?: (e: React.PointerEvent) => void }> = ({ arrow, onPress }) => {
  const id = `cube-arrow-${useId().replace(/\W/g, '')}`
  const across = (k: 'x' | 'y') => Math.max(...arrow.edge.map((p) => p[k])) - Math.min(...arrow.edge.map((p) => p[k]))
  const rim = Math.max(2.4, Math.min(5, (across('x') + across('y')) * 0.014))
  const edge = `${pathOf(arrow.edge)}Z`
  const [x1, y1, x2, y2] = arrow.fade
  // No filter for the shade: a blur would be drawn again for every frame of the pulse.
  const layers = [
    ['shade', CUBE_LOOK.arrowShade, rim * 3.4, 0.14], ['near', CUBE_LOOK.arrowShade, rim * 2.4, 0.2],
    ['rim', CUBE_LOOK.arrowCasing, rim * 1.7, 1], ['ink', CUBE_LOOK.arrow, 0.8, 1],
  ] as const
  return (
    <Box
      component="g"
      data-cube-arrow={arrow.turn}
      data-cube-arrow-kind={arrow.hint ? 'hint' : 'choice'}
      onPointerDown={onPress}
      sx={{ pointerEvents: onPress ? 'auto' : 'none', cursor: onPress ? 'pointer' : undefined }}
    >
      {/* The finger's target: at least 48 px wide whatever the drawn width. */}
      <path d={pathOf(arrow.line)} fill="none" stroke="transparent" strokeWidth={48} strokeLinecap="round" />
      {layers.map(([name, color, width, opacity]) => (
        <React.Fragment key={name}>
          <linearGradient id={`${id}-${name}`} gradientUnits="userSpaceOnUse" gradientTransform={`matrix(${arrow.matrix.join(' ')})`} x1={x1} y1={y1} x2={x2} y2={y2}>
            <stop offset="0" stopColor={color} stopOpacity={0} />
            <stop offset="1" stopColor={color} stopOpacity={opacity} />
          </linearGradient>
          <path d={edge} fill={opacity === 1 ? `url(#${id}-${name})` : 'none'} stroke={`url(#${id}-${name})`} strokeWidth={width} strokeLinejoin="round" />
        </React.Fragment>
      ))}
    </Box>
  )
}

export default CubeStage
