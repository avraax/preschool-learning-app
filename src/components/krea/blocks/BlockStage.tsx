import React, { useEffect, useImperativeHandle, useRef, useState } from 'react'
import { Box } from '@mui/material'
import { TAP_SLOP_DISTANCE } from '../../common/dnd/dragActivation'
import { BlockScene, type FaceArt, type GhostPiece } from './engine/BlockScene'
import type { BlockKind } from './blockKinds'
import { CAMERA, clampPose, dragTurn, homePose, pinchZoom, type Pose } from './cameraRig'
import type { Block, Cell, Target } from './blockWorld'
import { AFTER_CAPTURE_EVENT, BEFORE_CAPTURE_EVENT } from '../../../services/captureExclude'

// The 3D stage (Krea PRD-03 §4.4): one canvas, one BlockScene, and the gesture split on it.
//
//   - One pointer: down → once it has moved more than TAP_SLOP_DISTANCE it is a TURN for the rest of the
//     gesture. On up, a gesture that never became a turn is a TAP — and the tap acts on POINTER-UP, never
//     on down, or every turn would start by placing a block.
//   - While the finger is down and still a tap, `onPreview` shows WHERE the block will land (owner,
//     JYJ5F: "difficult to see where to put the blocks"); lifting places it, turning cancels it. A mouse
//     previews on hover.
//   - Two pointers → pinch ZOOM, a PAN (the two fingers grab the ground and slide it) and a TWIST that turns
//     the view — on EVERY level (owner 2026-11-29, after research: Apple's standard 3D camera is one finger
//     orbit / two fingers pan / pinch zoom; a twist turns a map; one rule on every level). The twist starts
//     only past TWIST_START, so a pinch or a slide never turns by accident. The pending tap is cancelled and
//     nothing places until every finger lifts. A mouse pans with the right button (desktop testing).
//   - Every level turns and zooms the same way (owner 2026-11-06); levels differ only by plate size.
//   - PRESS AND HOLD (HOLD_MS, finger still): on a block it MOVES the block (`onHoldStart`); elsewhere, with
//     `paintMode` on, it starts a PAINT stroke - the finger then paints where it drags. A plain one-finger
//     drag ALWAYS turns and tilts the view (owner 2026-11-29: "I really miss the one finger rotate" -
//     drag-to-paint had taken it whenever a surface, fence, hedge or the eraser was in hand).
//
// `touch-action: none` + non-passive touchmove/gesture* preventDefault (iOS page zoom), as in the Krea
// canvas. The scene is created in the EFFECT, never in render (StrictMode's double mount, §4.1).

export interface BlockStageHandle {
  /** What a CLIENT point lands on (for the drag drop), or null. `ignore`: cells to see through. */
  pickClient: (clientX: number, clientY: number, ignore?: Cell[]) => Target | null
  /** What a STAGE point lands on (the hold-to-move drag), seeing through `ignore`. */
  pickStage: (x: number, y: number, ignore?: Cell[]) => Target | null
  /** A cell point's CLIENT position (probe aid). */
  projectClient: (cell: Cell, fy?: number) => { x: number; y: number } | null
  /** Probe aid: a floater's drift from its rest right now (cells), or null. */
  driftOf: (cell: Cell) => { dx: number; dz: number; settled: boolean } | null
  /** Probe aid: the client point of a model piece's visible middle, as drawn now. */
  aimClient: (cell: Cell) => { x: number; y: number } | null
  /** Probe aid: floaters roam (or not); `soon` makes every one due now. */
  setRoaming: (on: boolean, soon?: boolean) => void
  /** Show a piece as a see-through ghost in `tint` (its own shape, PRD-04), or hide it (null). */
  setGhost: (piece: GhostPiece | null, tint: string | null, halo?: boolean) => void
  /** Pop a placed piece in, or spin a turned one (bounded frames). */
  animatePiece: (anchor: Cell, kind: 'pop' | 'spin') => void
  /** Chip pictures of pieces, rendered by the scene (empty until it is ready, or without WebGL). */
  thumbnails: (items: { kind: BlockKind; color: string }[], px?: number) => Record<string, string>
  /** The block being moved floats above its cells (null: put down). */
  setLifted: (cells: Cell[] | null) => void
  getPose: () => Pose
  setPose: (p: Pose) => void
  animateTo: (p: Pose, done?: () => void) => void
}

export interface BlockStageProps {
  islandSize: number
  heightCap: number
  faces: FaceArt
  /** Svær: the horizon ground, panned with two fingers. */
  horizon?: boolean
  /** CSS px of the stage covered by floating controls; the plate centres in what is left. */
  insets: { top: number; right: number; bottom: number; left: number }
  blocks: { cell: Cell; block: Block }[]
  /** A tap that stayed a tap. `target` is null over the studio. */
  onTap: (target: Target | null) => void
  /** What a finger (or a hovering mouse) is over right now, for the preview ghost; null = none. */
  onPreview?: (target: Target | null) => void
  /**
   * Press and HOLD on a block (owner T59B2): return true to start moving it — the finger then drags it
   * (`onHoldMove`, stage px) and lifting drops it (`onHoldEnd`); no tap and no turn happen in that gesture.
   */
  onHoldStart?: (target: Target) => boolean
  onHoldMove?: (p: { x: number; y: number }) => void
  onHoldEnd?: (p: { x: number; y: number } | null) => void
  /** HOLD TO PAINT (PRD-05, owner 2026-11-29): when on, a still finger held HOLD_MS (not on a movable block) starts a
   * paint stroke and the finger paints where it then drags; a plain drag still turns the view. */
  paintMode?: boolean
  onPaint?: (target: Target | null, phase: 'start' | 'move' | 'end') => void
  /** The scene is up (mount, or the GPU came back): the chip pictures can be drawn now. */
  onReady?: () => void
  /** A floater swims to the water cell next to it: move it in the world, answer whether it did. */
  onSwim?: (from: Cell, to: Cell) => boolean
  /** The camera moved by a gesture (for buttons that grey out at a clamp). */
  onPose?: (p: Pose) => void
  disabled?: boolean
}

type Pt = { x: number; y: number }

/** How long a still finger on a block waits before it picks the block up (T59B2). Longer than a tap,
 * short enough not to feel stuck. */
export const HOLD_MS = 450
/** A two-finger twist turns the view only past this angle, then 1:1 (a pinch's wobble never turns it). */
export const TWIST_START = (10 * Math.PI) / 180

const BlockStage = React.forwardRef<BlockStageHandle, BlockStageProps>(function BlockStage(
  { islandSize, heightCap, faces, horizon, insets, blocks, onTap, onPreview, onHoldStart, onHoldMove, onHoldEnd, onPose, onReady, onSwim, paintMode, onPaint, disabled },
  ref,
) {
  const hostRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const sceneRef = useRef<BlockScene | null>(null)
  const blocksRef = useRef(blocks)
  blocksRef.current = blocks
  const insetsRef = useRef(insets)
  insetsRef.current = insets
  const [lost, setLost] = useState(false)
  const onPoseRef = useRef(onPose)
  onPoseRef.current = onPose
  const onReadyRef = useRef(onReady)
  onReadyRef.current = onReady
  const onSwimRef = useRef(onSwim)
  onSwimRef.current = onSwim
  const paintRef = useRef({ paintMode, onPaint })
  paintRef.current = { paintMode, onPaint }
  const disabledRef = useRef(disabled)
  disabledRef.current = disabled
  const onPreviewRef = useRef(onPreview)
  onPreviewRef.current = onPreview
  const holdRef = useRef({ onHoldStart, onHoldMove, onHoldEnd })
  holdRef.current = { onHoldStart, onHoldMove, onHoldEnd }

  // ----- the scene: ONE per mount (and per plate size), disposed on the way out -------------------------
  useEffect(() => {
    const host = hostRef.current
    if (!host) return
    // A FRESH canvas per mount, made here. dispose() force-loses its context, and StrictMode's dev
    // double mount would otherwise hand the second renderer that same, already-lost context (three then
    // dies on a null shader-precision format) — the Farvelæg 0×0 trap in a new shape (§4.1).
    const canvas = document.createElement('canvas')
    Object.assign(canvas.style, { position: 'absolute', inset: '0', width: '100%', height: '100%', display: 'block' })
    canvasRef.current = canvas
    host.appendChild(canvas)
    let scene: BlockScene
    try {
      scene = new BlockScene({
        canvas,
        islandSize,
        heightCap,
        faces,
        horizon,
        onContextLost: () => setLost(true),
        onSwim: (from, to) => onSwimRef.current?.(from, to) ?? false,
        // Rebuild from the pure world: the GPU held nothing that isn't also there.
        onContextRestored: () => {
          setLost(false)
          scene.setBlocks(blocksRef.current)
          onReadyRef.current?.()
        },
      })
    } catch (err) {
      // No WebGL at all (blocked, or a GPU-less browser): the studio colour stays, the app does not crash.
      console.warn('[Byggeklodser] WebGL unavailable', err)
      canvas.remove()
      setLost(true)
      return
    }
    setLost(false)
    sceneRef.current = scene
    const r = host.getBoundingClientRect()
    scene.resize(r.width, r.height)
    scene.setInsets(insetsRef.current)
    scene.setPose(homePose(horizon))
    scene.setBlocks(blocksRef.current)
    onPoseRef.current?.(scene.getPose())
    onReadyRef.current?.()
    const ro = new ResizeObserver((entries) => {
      const box = entries[0]?.contentRect
      if (box) scene.resize(box.width, box.height)
    })
    ro.observe(host)
    // The feedback screenshot: the renderer keeps no drawing buffer (perf), so the clone would read an
    // empty canvas (F6FB9). For the capture, a still of the current view stands in the canvas's place.
    let still: HTMLImageElement | null = null
    const beforeCapture = () => {
      const src = scene.snapshot()
      if (!src) return
      still?.remove()
      still = document.createElement('img')
      still.src = src
      still.alt = ''
      Object.assign(still.style, { position: 'absolute', inset: '0', width: '100%', height: '100%', display: 'block', pointerEvents: 'none' })
      host.appendChild(still)
      canvas.style.visibility = 'hidden'
    }
    const afterCapture = () => {
      still?.remove()
      still = null
      canvas.style.visibility = ''
    }
    window.addEventListener(BEFORE_CAPTURE_EVENT, beforeCapture)
    window.addEventListener(AFTER_CAPTURE_EVENT, afterCapture)
    return () => {
      window.removeEventListener(BEFORE_CAPTURE_EVENT, beforeCapture)
      window.removeEventListener(AFTER_CAPTURE_EVENT, afterCapture)
      afterCapture()
      ro.disconnect()
      scene.dispose()
      canvas.remove()
      sceneRef.current = null
      canvasRef.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [islandSize, heightCap, horizon])

  useEffect(() => {
    sceneRef.current?.setBlocks(blocks)
  }, [blocks])

  useEffect(() => {
    sceneRef.current?.setInsets(insets)
  }, [insets])

  useImperativeHandle(ref, () => ({
    pickClient: (cx, cy, ignore) => {
      const host = hostRef.current
      const scene = sceneRef.current
      if (!host || !scene) return null
      const r = host.getBoundingClientRect()
      if (cx < r.left || cy < r.top || cx > r.right || cy > r.bottom) return null
      return scene.pick(cx - r.left, cy - r.top, ignore)
    },
    pickStage: (x, y, ignore) => sceneRef.current?.pick(x, y, ignore) ?? null,
    driftOf: (cell) => sceneRef.current?.driftOf(cell) ?? null,
    setRoaming: (on, soon) => sceneRef.current?.setRoaming(on, soon),
    aimClient: (cell) => {
      const scene = sceneRef.current
      const host = hostRef.current
      const p = scene?.aimAt(cell)
      if (!p || !host) return null
      const r = host.getBoundingClientRect()
      return { x: r.left + p.x, y: r.top + p.y }
    },
    projectClient: (cell, fy) => {
      const host = hostRef.current
      const scene = sceneRef.current
      if (!host || !scene) return null
      const r = host.getBoundingClientRect()
      const p = scene.project(cell, fy)
      return { x: r.left + p.x, y: r.top + p.y }
    },
    setGhost: (piece, tint, halo) => sceneRef.current?.setGhost(piece, tint, halo),
    animatePiece: (anchor, kind) => sceneRef.current?.animatePiece(anchor, kind),
    thumbnails: (items, px) => sceneRef.current?.thumbnails(items, px) ?? {},
    setLifted: (cells) => sceneRef.current?.setLifted(cells),
    getPose: () => sceneRef.current?.getPose() ?? { ...CAMERA.home },
    setPose: (p) => {
      sceneRef.current?.setPose(p)
      onPoseRef.current?.(p)
    },
    animateTo: (p, done) => {
      sceneRef.current?.animateTo(p, CAMERA.stepMs, () => {
        onPoseRef.current?.(p)
        done?.()
      })
    },
  }))

  // ----- gestures ----------------------------------------------------------------------------------------
  const pointers = useRef(new Map<number, Pt>())
  const gesture = useRef<{ start: Pt; pose: Pose; turning: boolean; multi: boolean; pinchD: number; pinchPose: Pose; mid: Pt; mousePan: boolean; holding: boolean; holdMoved: boolean; angle0: number; painting: boolean; last: Pt } | null>(null)
  const hoverRaf = useRef(0)
  /** The press-and-hold timer (a still finger on a block for HOLD_MS picks it up). */
  const holdTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const clearHold = () => {
    if (holdTimer.current) clearTimeout(holdTimer.current)
    holdTimer.current = null
  }
  useEffect(() => () => {
    cancelAnimationFrame(hoverRaf.current)
    clearHold()
  }, [])

  // iOS: block page zoom/scroll while a finger is on the stage (non-passive, so preventDefault holds).
  useEffect(() => {
    const host = hostRef.current
    if (!host) return
    const stop = (e: Event) => e.preventDefault()
    host.addEventListener('touchmove', stop, { passive: false })
    host.addEventListener('gesturestart', stop, { passive: false })
    host.addEventListener('gesturechange', stop, { passive: false })
    // No zoom buttons (owner 2026-11-07): a pinch zooms on touch, the wheel (or a trackpad pinch) with a mouse.
    const wheel = (e: WheelEvent) => {
      e.preventDefault()
      const scene = sceneRef.current
      if (!scene || disabledRef.current) return
      const p = scene.getPose()
      const next = clampPose({ ...p, zoom: p.zoom * Math.exp(Math.max(-60, Math.min(60, e.deltaY)) * 0.004) })
      scene.setPose(next)
      scene.settleShadow()
      onPoseRef.current?.(next)
    }
    host.addEventListener('wheel', wheel, { passive: false })
    return () => {
      host.removeEventListener('wheel', wheel)
      host.removeEventListener('touchmove', stop)
      host.removeEventListener('gesturestart', stop)
      host.removeEventListener('gesturechange', stop)
    }
  }, [])

  const local = (e: React.PointerEvent): Pt => {
    const r = hostRef.current!.getBoundingClientRect()
    return { x: e.clientX - r.left, y: e.clientY - r.top }
  }
  const dist = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.y - b.y)
  const preview = (p: Pt | null) => onPreviewRef.current?.(p && sceneRef.current ? sceneRef.current.pick(p.x, p.y) : null)

  const onPointerDown = (e: React.PointerEvent) => {
    if (disabled) return
    const mousePan = e.pointerType === 'mouse' && e.button === 2
    if (e.pointerType === 'mouse' && e.button !== 0 && !mousePan) return
    const scene = sceneRef.current
    if (!scene) return
    try {
      ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
    } catch {
      /* a synthetic or already-gone pointer: capture is a nicety, not the gesture */
    }
    const p = local(e)
    pointers.current.set(e.pointerId, p)
    if (pointers.current.size === 1) {
      gesture.current = { start: p, pose: scene.getPose(), turning: false, multi: mousePan, pinchD: 0, pinchPose: scene.getPose(), mid: p, mousePan, holding: false, holdMoved: false, angle0: 0, painting: false, last: p }
      if (!mousePan) {
        preview(p)
        clearHold()
        if (holdRef.current.onHoldStart || paintRef.current.paintMode) {
          holdTimer.current = setTimeout(() => {
            holdTimer.current = null
            const g = gesture.current
            const sc = sceneRef.current
            if (!g || g.turning || g.multi || !sc || pointers.current.size !== 1) return
            const t = sc.pick(g.start.x, g.start.y)
            // A block under the finger moves (when the game takes it); otherwise, with a paint piece or the
            // eraser in hand, the hold starts a PAINT stroke from the press point.
            if (t?.on === 'block' && holdRef.current.onHoldStart?.(t)) {
              g.holding = true
              preview(null)
              return
            }
            const { paintMode: pm, onPaint: op } = paintRef.current
            if (!pm || !op) return
            preview(null)
            g.painting = true
            g.last = g.start
            op(null, 'start')
            op(t, 'move')
          }, HOLD_MS)
        }
      }
    } else if (gesture.current) {
      // A second finger: this is a pinch, never a tap — and never a move (a held block goes back), and a
      // paint stroke ends where it got to.
      clearHold()
      if (gesture.current.painting) {
        gesture.current.painting = false
        paintRef.current.onPaint?.(null, 'end')
      }
      if (gesture.current.holding) {
        gesture.current.holding = false
        holdRef.current.onHoldEnd?.(null)
      }
      const [a, b] = [...pointers.current.values()]
      gesture.current.multi = true
      gesture.current.pinchD = Math.max(1, dist(a, b))
      gesture.current.pinchPose = scene.getPose()
      gesture.current.mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }
      gesture.current.angle0 = Math.atan2(b.y - a.y, b.x - a.x)
      preview(null)
    }
  }

  const onPointerMove = (e: React.PointerEvent) => {
    const g = gesture.current
    const scene = sceneRef.current
    // A mouse with no button down: hover preview, at most once a frame.
    if (!g && e.pointerType === 'mouse' && !disabled) {
      const p = local(e)
      if (!hoverRaf.current) hoverRaf.current = requestAnimationFrame(() => {
        hoverRaf.current = 0
        preview(p)
      })
      return
    }
    if (!g || !scene || !pointers.current.has(e.pointerId)) return
    const p = local(e)
    pointers.current.set(e.pointerId, p)
    if (g.holding) {
      // Still within the slop: the finger hasn't moved the block yet.
      if (!g.holdMoved && dist(p, g.start) <= TAP_SLOP_DISTANCE) return
      g.holdMoved = true
      holdRef.current.onHoldMove?.(p)
      return
    }
    if (g.mousePan) {
      const next = scene.pan(g.mid, p)
      g.mid = p
      onPoseRef.current?.(next)
      return
    }
    if (g.multi) {
      if (pointers.current.size < 2) return
      const [a, b] = [...pointers.current.values()]
      // Zoom from the pinch's start, but keep wherever the pan has got to.
      const zoom = pinchZoom(g.pinchPose, dist(a, b) / g.pinchD).zoom
      // The TWIST: the view turns with the fingers (a clockwise twist turns the build clockwise), past a
      // dead zone so a pinch never turns it by accident.
      let d = Math.atan2(b.y - a.y, b.x - a.x) - g.angle0
      d = Math.atan2(Math.sin(d), Math.cos(d))
      const turn = Math.abs(d) > TWIST_START ? d - Math.sign(d) * TWIST_START : 0
      scene.setPose({ ...scene.getPose(), zoom, azimuth: g.pinchPose.azimuth + turn })
      const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }
      const next = scene.pan(g.mid, mid)
      g.mid = mid
      onPoseRef.current?.(next)
      return
    }
    if (g.painting) {
      // Every point the finger crossed since the last move, every ~10 px — a fast finger leaves no gap.
      const steps = Math.max(1, Math.ceil(dist(p, g.last) / 10))
      for (let i = 1; i <= steps; i++) {
        const q = { x: g.last.x + ((p.x - g.last.x) * i) / steps, y: g.last.y + ((p.y - g.last.y) * i) / steps }
        paintRef.current.onPaint?.(scene.pick(q.x, q.y), 'move')
      }
      g.last = p
      return
    }
    if (!g.turning && dist(p, g.start) > TAP_SLOP_DISTANCE) {
      clearHold()
      g.turning = true
      preview(null)
      // Measure the turn from HERE, so the view doesn't jump by the slop.
      g.start = p
      g.pose = scene.getPose()
    }
    if (g.turning) {
      const next = dragTurn(g.pose, p.x - g.start.x, p.y - g.start.y)
      scene.setPose(next)
      onPoseRef.current?.(next)
    }
  }

  const end = (e: React.PointerEvent, cancelled: boolean) => {
    const g = gesture.current
    const had = pointers.current.delete(e.pointerId)
    if (!g || !had) return
    if (pointers.current.size > 0) return
    gesture.current = null
    clearHold()
    if (g.multi || g.mousePan) sceneRef.current?.settleShadow()
    if (g.painting) {
      paintRef.current.onPaint?.(null, 'end')
      return
    }
    if (g.holding) {
      // A hold that never moved puts the block back where it was (no 1-cell nudge from the release).
      holdRef.current.onHoldEnd?.(cancelled || !g.holdMoved ? null : local(e))
      return
    }
    if (e.pointerType !== 'mouse') preview(null)
    if (cancelled || g.multi || g.turning || disabled) return
    const scene = sceneRef.current
    if (!scene) return
    const p = local(e)
    onTap(scene.pick(p.x, p.y))
    if (e.pointerType === 'mouse') preview(p)
  }

  return (
    <Box
      ref={hostRef}
      data-blocks-stage
      data-blocks-lost={lost ? '1' : undefined}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={(e) => end(e, false)}
      onPointerCancel={(e) => end(e, true)}
      onContextMenu={(e) => e.preventDefault()}
      onPointerLeave={(e) => {
        if (e.pointerType === 'mouse' && !gesture.current) preview(null)
      }}
      sx={{ position: 'absolute', inset: 0, touchAction: 'none', userSelect: 'none', WebkitUserSelect: 'none', cursor: 'grab' }}
    >
      {/* The canvas is appended by the effect above. If the GPU is lost, the stage's studio colour shows. */}
    </Box>
  )
})

export default BlockStage
