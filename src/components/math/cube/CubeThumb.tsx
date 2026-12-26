import React, { useMemo } from 'react'
import { CUBE_COLORS, CUBE_LOOK, type Face } from '../../../config/cube/cubeColors'
import { FACELETS, NORMAL, heldFaces, tangentPair, type CubeState, type Hold, type Vec } from './cubeModel'
import { HOME_VIEW, eyeOf, facing, slotOf, type View } from './cubeView'

// A small picture of a cube, in SVG: for cards and the lesson path, where a WebGL context each would be
// the memory-crash path on the iPad. Same string, same hold, same view as the real one.

export interface CubeThumbProps {
  state: CubeState
  hold?: Hold
  view?: View
  dimmed?: ReadonlySet<number> | null
  size?: string | number
}

const HOLD: Hold = { up: 'U', front: 'F' }
const dot = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const mix = (a: string, b: string, k: number) => {
  const ch = (h: string, i: number) => parseInt(h.slice(1 + i * 2, 3 + i * 2), 16)
  return `rgb(${[0, 1, 2].map((i) => Math.round(ch(a, i) * (1 - k) + ch(b, i) * k)).join(',')})`
}

const CubeThumb: React.FC<CubeThumbProps> = ({ state, hold = HOLD, view = HOME_VIEW, dimmed = null, size = '100%' }) => {
  const { stickers, hull } = useMemo(() => {
    const held = heldFaces(hold)
    const eye = eyeOf(view)
    // The screen's own axes, from the eye: right is level, up completes it.
    const flat = Math.hypot(eye[0], eye[2]) || 1
    const right: Vec = [eye[2] / flat, 0, -eye[0] / flat]
    const up: Vec = [-eye[1] * eye[0] / flat, flat, -eye[1] * eye[2] / flat]
    const toHeld = (p: Vec): Vec => [dot(p, NORMAL[held.R]), dot(p, NORMAL[held.U]), dot(p, NORMAL[held.F])]
    const flatten = (p: Vec) => { const h = toHeld(p); return { x: dot(h, right), y: -dot(h, up) } }
    const seen = (side: Face) => facing(view, slotOf(hold, side)) > 0.05
    const quad = (centre: Vec, side: Face, half: number) => {
      const [a, b] = tangentPair(side)
      return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => flatten([
        centre[0] + (a[0] * i + b[0] * j) * half, centre[1] + (a[1] * i + b[1] * j) * half, centre[2] + (a[2] * i + b[2] * j) * half,
      ])).map((p) => `${p.x.toFixed(3)},${p.y.toFixed(3)}`).join(' ')
    }
    const lift = (pos: Vec, side: Face): Vec => [pos[0] + NORMAL[side][0] * 0.5, pos[1] + NORMAL[side][1] * 0.5, pos[2] + NORMAL[side][2] * 0.5]
    return {
      hull: (Object.keys(NORMAL) as Face[]).filter(seen).map((side) => quad([NORMAL[side][0] * 1.5, NORMAL[side][1] * 1.5, NORMAL[side][2] * 1.5], side, 1.46)),
      stickers: FACELETS.filter((f) => seen(f.face)).map((f) => ({ index: f.index, points: quad(lift(f.pos, f.face), f.face, 0.36) })),
    }
  }, [hold, view])
  return (
    <svg viewBox="-2.7 -2.7 5.4 5.4" width={size} height={size} aria-hidden style={{ display: 'block', overflow: 'visible' }}>
      {hull.map((points) => <polygon key={points} points={points} fill={CUBE_LOOK.body} stroke={CUBE_LOOK.body} strokeWidth={0.14} strokeLinejoin="round" />)}
      {stickers.map(({ index, points }) => {
        const hex = CUBE_COLORS[state[index] as Face]?.hex ?? CUBE_LOOK.unknown
        const fill = dimmed?.has(index) ? mix(hex, CUBE_LOOK.dim, CUBE_LOOK.dimAmount) : hex
        return <polygon key={index} points={points} fill={fill} stroke={fill} strokeWidth={0.12} strokeLinejoin="round" />
      })}
    </svg>
  )
}

export default CubeThumb
