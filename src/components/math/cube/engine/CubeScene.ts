// Professorterning's 3D scene (cube PRD §4.1) — three.js, imperative, OUTSIDE React. The 54-letter string
// (`cubeModel.ts`) is the truth; this only draws it, so a lost GPU context rebuilds from it.
//
// The same lifecycle rules as Byggeklodser's `BlockScene` (its header says why each exists):
//   - ONE renderer per mount, a fresh canvas per mount, created in an effect.
//   - RENDER ON DEMAND: `requestRender` draws one frame, and `tick` runs only while something moves. The
//     waiting arrow is a DOM overlay, so a child thinking costs nothing (`data-cube-frames`).
//   - DPR capped; dispose() drops everything, the shared DFG lookup included, and the canvas goes 0×0.
//
// A turn is only an ANIMATION: the 9 pieces swing about the side's normal, and when they arrive every
// piece snaps home and the stickers are recoloured from the new string. Nothing can drift.

import {
  AmbientLight, Color, Group, HemisphereLight, Matrix4, Mesh, MeshStandardMaterial, PerspectiveCamera, PointLight,
  Quaternion, Raycaster, SRGBColorSpace, Scene, Shape, ShapeGeometry, VSMShadowMap, Vector2, Vector3, WebGLRenderer, type Texture,
} from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { CUBE_COLORS, CUBE_LOOK, FACES, type Face } from '../../../../config/cube/cubeColors.ts'
import { ALL_HOLDS, FACELETS, NORMAL, SOLVED, heldFaces, tangentPair, type CubeState, type Hold, type Vec } from '../cubeModel.ts'
import { HOME_VIEW, ribbon, tangentsOf, type ArrowKind, type View } from '../cubeView.ts'
import { FloorShadow } from './floorShadow.ts'

/** 1.5, not the iPad's 2: fill rate is the A10X's limit (measured in Byggeklodser). */
export const DPR_CAP = 1.5
/** As seen from a chair, some seven cube widths away: nearer, its front corner swells and it looks like a house. */
const FOV = 16
/** What must fit: the cube corner-on (√3 × 1.5 ≈ 2.6) plus its arrows, and table to stand on all round. */
const FIT_RADIUS = 2.86
/** One side straight on, no arrows, to be tapped. */
const NEAR_RADIUS = 2.4
/**
 * With room to spare it is the size of a thing on a table, beside the books, and stands further in on the wood
 * (owner, 2026-12-26). A small stage keeps it large: the stickers are touched.
 */
const ROOMY = { from: 480, radius: 4.1, near: 3.15, drop: 0.035 }
const EDGES = 'linear-gradient(to right, #000 91%, transparent) intersect, linear-gradient(to bottom, #000 90%, transparent)'
const BODY = 0.985
const STICKER = 0.83
const STICKER_ROUND = 0.13

const v3 = (v: Vec) => new Vector3(v[0], v[1], v[2])

function stickerShape(): ShapeGeometry {
  const h = STICKER / 2, r = STICKER_ROUND, s = new Shape()
  s.moveTo(-h + r, -h)
  s.lineTo(h - r, -h); s.quadraticCurveTo(h, -h, h, -h + r)
  s.lineTo(h, h - r); s.quadraticCurveTo(h, h, h - r, h)
  s.lineTo(-h + r, h); s.quadraticCurveTo(-h, h, -h, h - r)
  s.lineTo(-h, -h + r); s.quadraticCurveTo(-h, -h, -h + r, -h)
  return new ShapeGeometry(s, 5)
}

/** Colour space → held space: the held right / up / front become x / y / z. */
function holdQuaternion(hold: Hold): Quaternion {
  const held = heldFaces(hold)
  const r = NORMAL[held.R], u = NORMAL[held.U], f = NORMAL[held.F]
  return new Quaternion().setFromRotationMatrix(new Matrix4().set(
    r[0], r[1], r[2], 0, u[0], u[1], u[2], 0, f[0], f[1], f[2], 0, 0, 0, 0, 1))
}
const viewQuaternion = ({ az, el }: View): Quaternion =>
  new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), (el * Math.PI) / 180)
    .multiply(new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), (-az * Math.PI) / 180))

const easeInOut = (t: number) => (t < 0.5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2)

interface Piece { group: Group; home: Vector3 }
interface Anim { start: number; ms: number; step: (t: number) => void; done?: () => void }
export interface Picked { face: Face; pos: Vec; index: number }
export interface Point { x: number; y: number }

export interface ArrowOnScreen {
  line: Point[]
  edge: Point[]
  /** The side's own plane → the screen, and in that plane where the tail fades in (`cubeView.ribbon`). */
  matrix: readonly number[]
  fade: readonly [number, number, number, number]
}

export interface CubeSceneOptions {
  canvas: HTMLCanvasElement
  onContextLost: () => void
  onContextRestored: () => void
  /** The view came to rest (or the stage changed size): the arrows can be placed again. */
  onSettle: () => void
  /** How far right of the stage's middle the middle of the SCREEN is, in CSS px: the cube goes there. */
  toMiddle: () => number
  /** Its stickers are tapped one by one: nearer, so each is a good size for a finger. */
  near?: boolean
}

export class CubeScene {
  private readonly renderer: WebGLRenderer
  private readonly scene = new Scene()
  private readonly camera = new PerspectiveCamera(FOV, 1, 10, 80)
  private readonly root = new Group()
  private readonly floor = new FloorShadow()
  private readonly pieces: Piece[] = []
  private readonly stickers: Mesh[] = []
  private readonly bodyMat = new MeshStandardMaterial({ color: CUBE_LOOK.body, roughness: 0.45, metalness: 0 })
  private readonly mats = new Map<string, MeshStandardMaterial>()
  private readonly raycaster = new Raycaster()
  private state: CubeState = SOLVED
  private dimmed: ReadonlySet<number> | null = null
  private hold: Hold = { up: 'U', front: 'F' }
  private view: View = HOME_VIEW
  private width = 1
  private height = 1
  private pending = 0
  private ticking = 0
  private readonly anims = new Map<string, Anim>()
  /** The side standing away from home, and how far. */
  private swung: { side: Face; angle: number } | null = null
  private disposed = false
  private lost = false
  frames = 0

  constructor(private readonly opts: CubeSceneOptions) {
    this.renderer = new WebGLRenderer({ canvas: opts.canvas, antialias: true, alpha: true, powerPreference: 'default' })
    this.renderer.outputColorSpace = SRGBColorSpace
    this.renderer.setClearColor(0x000000, 0)
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.type = VSMShadowMap

    // The room's light: a warm window up to the left, and the table's glow from below. A side's COLOUR is the
    // information, so most of it is even and no side falls into shadow. The lamp is NEAR: each side gets a slope.
    this.scene.add(new AmbientLight(0xffffff, 1.95), new HemisphereLight(0xffffff, 0xf6dcb8, 0.7))
    const key = new PointLight(0xfff6e8, 1.15, 0, 0)
    key.position.set(-4.5, 5.5, 5)
    this.scene.add(key, this.floor.group, this.root)

    const letters = [...FACES, '?']
    for (const c of letters) {
      const hex = c === '?' ? CUBE_LOOK.unknown : CUBE_COLORS[c as Face].hex
      this.mats.set(c, new MeshStandardMaterial({ color: hex, roughness: 0.55, metalness: 0 }))
      const faded = new Color(hex).lerp(new Color(CUBE_LOOK.dim), CUBE_LOOK.dimAmount)
      this.mats.set(`${c}~`, new MeshStandardMaterial({ color: faded, roughness: 0.7, metalness: 0 }))
    }

    const body = new RoundedBoxGeometry(BODY, BODY, BODY, 3, 0.09)
    const sticker = stickerShape()
    const byPos = new Map<string, Group>()
    for (const f of FACELETS) {
      const id = f.pos.join()
      let group = byPos.get(id)
      if (!group) {
        group = new Group()
        const block = new Mesh(body, this.bodyMat)
        block.castShadow = true
        group.add(block)
        const home = v3(f.pos)
        group.position.copy(home)
        byPos.set(id, group)
        this.pieces.push({ group, home })
        this.root.add(group)
      }
      const mesh = new Mesh(sticker, this.mats.get('U'))
      const n = v3(f.normal)
      mesh.quaternion.setFromUnitVectors(new Vector3(0, 0, 1), n)
      mesh.position.copy(n).multiplyScalar(BODY / 2 + 0.012)
      mesh.userData.index = f.index
      group.add(mesh)
      this.stickers[f.index] = mesh
    }
    this.paint()
    this.root.quaternion.copy(this.poseQuaternion())
    opts.canvas.addEventListener('webglcontextlost', this.onLost, false)
    opts.canvas.addEventListener('webglcontextrestored', this.onRestored, false)
  }

  private readonly onLost = (e: Event) => {
    e.preventDefault()
    this.lost = true
    this.opts.onContextLost()
  }
  private readonly onRestored = () => {
    this.lost = false
    this.opts.onContextRestored()
    this.requestRender()
  }

  // ----- the cube -------------------------------------------------------------------------------------

  private paint(): void {
    this.stickers.forEach((mesh, i) => {
      mesh.material = this.mats.get(this.state[i] + (this.dimmed?.has(i) ? '~' : '')) ?? this.mats.get('?')!
    })
  }

  /** Show this cube, at rest. Also ends any turn in progress. */
  setCube(state: CubeState, dimmed: ReadonlySet<number> | null = this.dimmed): void {
    this.anims.delete('turn')
    this.swung = null
    this.state = state
    this.dimmed = dimmed
    for (const p of this.pieces) {
      p.group.position.copy(p.home)
      p.group.quaternion.identity()
    }
    this.paint()
    this.requestRender()
  }

  /** Swing one side by `angle` radians clockwise from home, without changing the cube (a finger pulling). */
  swing(side: Face, angle: number): void {
    this.swung = { side, angle }
    const n = v3(NORMAL[side])
    const q = new Quaternion().setFromAxisAngle(n, -angle)
    for (const p of this.pieces) {
      const on = p.home.dot(n) > 0.5
      p.group.position.copy(p.home)
      if (on) p.group.position.applyQuaternion(q)
      if (on) p.group.quaternion.copy(q)
      else p.group.quaternion.identity()
    }
    this.requestRender()
  }

  /** Swing a side from one angle to another over `ms`, then `done`. The caller sets the new cube there. */
  animateSwing(side: Face, from: number, to: number, ms: number, done: () => void): void {
    this.animate('turn', ms, (t) => this.swing(side, from + (to - from) * easeInOut(t)), done)
  }

  /** How far a side stands from home now. */
  angleOf(side: Face): number { return this.swung?.side === side ? this.swung.angle : 0 }

  // ----- the view -------------------------------------------------------------------------------------

  private poseQuaternion(hold = this.hold, view = this.view): Quaternion {
    return viewQuaternion(view).multiply(holdQuaternion(hold))
  }

  /** Turn the whole cube to this hold and view; `ms` 0 jumps. */
  setPose(hold: Hold, view: View, ms: number): void {
    this.hold = hold
    this.view = view
    const from = this.root.quaternion.clone()
    const to = this.poseQuaternion()
    if (ms <= 0 || from.angleTo(to) < 0.01) {
      this.anims.delete('pose')
      this.root.quaternion.copy(to)
      this.requestRender()
      this.opts.onSettle()
      return
    }
    this.animate('pose', ms, (t) => { this.root.quaternion.slerpQuaternions(from, to, easeInOut(t)) }, this.opts.onSettle)
  }

  /** Turn the whole cube under a finger. */
  spin(dx: number, dy: number): void {
    this.anims.delete('pose')
    const k = 0.0095
    const q = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), dx * k)
      .multiply(new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), dy * k))
    this.root.quaternion.premultiply(q)
    this.requestRender()
  }

  /** The hold nearest to how the cube is lying now — where a free spin comes to rest. */
  nearestHold(): Hold {
    const now = this.root.quaternion
    return ALL_HOLDS.reduce((best, h) =>
      (this.poseQuaternion(h, HOME_VIEW).angleTo(now) < this.poseQuaternion(best, HOME_VIEW).angleTo(now) ? h : best))
  }

  get moving(): boolean { return this.anims.size > 0 }
  /** Something is on the screen. The first picture can take a while, and an arrow must not stand in an empty room. */
  get drawn(): boolean { return this.frames > 0 }

  // ----- screen ↔ cube --------------------------------------------------------------------------------

  resize(cssW: number, cssH: number): void {
    this.width = Math.max(1, Math.round(cssW))
    this.height = Math.max(1, Math.round(cssH))
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, DPR_CAP))
    this.renderer.setSize(this.width, this.height, false)
    this.camera.aspect = this.width / this.height
    const half = (FOV * Math.PI) / 360
    const narrow = Math.min(half, Math.atan(Math.tan(half) * this.camera.aspect))
    const least = Math.min(this.width, this.height), roomy = least >= ROOMY.from
    this.camera.position.set(0, 0, (this.opts.near ? (roomy ? ROOMY.near : NEAR_RADIUS) : roomy ? ROOMY.radius : FIT_RADIUS) / Math.sin(narrow))
    // As far as the stage allows: the buttons beside it keep their room.
    const slack = Math.max(0, this.width / 2 - least * (roomy ? 0.4 : 0.52)), side = Math.max(-slack, Math.min(slack, this.opts.toMiddle()))
    this.camera.setViewOffset(this.width, this.height, -side, roomy ? -least * ROOMY.drop : 0, this.width, this.height)
    // On a small stage the shadow reaches the edge of the picture: it fades there instead of being cut.
    this.opts.canvas.style.mask = roomy ? '' : EDGES
    this.camera.updateProjectionMatrix()
    this.requestRender()
    this.opts.onSettle()
  }

  /** A cube-space point in the stage's CSS px. */
  project(p: Vec): Point {
    this.root.updateMatrixWorld()
    this.camera.updateMatrixWorld()
    const v = v3(p).applyMatrix4(this.root.matrixWorld).project(this.camera)
    return { x: ((v.x + 1) / 2) * this.width, y: ((1 - v.y) / 2) * this.height }
  }

  /** The sticker under a stage point. */
  pick(x: number, y: number): Picked | null {
    this.root.updateMatrixWorld()
    this.camera.updateMatrixWorld()
    this.raycaster.setFromCamera(new Vector2((x / this.width) * 2 - 1, 1 - (y / this.height) * 2), this.camera)
    const hit = this.raycaster.intersectObject(this.root, true)[0]
    if (!hit) return null
    if (typeof hit.object.userData.index === 'number') {
      const f = FACELETS[hit.object.userData.index as number]
      return { face: f.face, pos: f.pos, index: f.index }
    }
    // The black between stickers still belongs to the nearest one on the side that was touched.
    const p = this.root.worldToLocal(hit.point.clone())
    const axis = [p.x, p.y, p.z].map(Math.abs).reduce((b, a, i, all) => (a > all[b] ? i : b), 0)
    const near = FACELETS.filter((f) => Math.sign(f.normal[axis]) === Math.sign([p.x, p.y, p.z][axis]) && f.normal[axis] !== 0)
      .reduce((b, f) => (v3(f.pos).distanceTo(p) < v3(b.pos).distanceTo(p) ? f : b))
    return { face: near.face, pos: near.pos, index: near.index }
  }

  /** The four directions along a side, as screen vectors per cube unit at `pos`. */
  tangents(face: Face, pos: Vec): { along: Vec; dx: number; dy: number }[] {
    const a = this.project(pos)
    return tangentsOf(face).map((along) => {
      const b = this.project([pos[0] + along[0], pos[1] + along[1], pos[2] + along[2]])
      return { along, dx: b.x - a.x, dy: b.y - a.y }
    })
  }

  /** A sticker's four corners, as stage points. */
  sticker(index: number): Point[] {
    const f = FACELETS[index]
    const [a, b] = tangentPair(f.face)
    const h = STICKER / 2
    return [[-h, -h], [h, -h], [h, h], [-h, h]].map(([i, j]) => this.project([0, 1, 2].map((d) =>
      f.pos[d] + f.normal[d] * 0.5 + a[d] * i + b[d] * j) as unknown as Vec))
  }

  /** A curved arrow lying on a side, as stage points, laid out from where that side is highest on screen. */
  arrow(side: Face, quarters: 1 | 2 | 3, kind: ArrowKind): ArrowOnScreen {
    const top = this.tangents(side, NORMAL[side]).reduce((b, t) => (t.dy < b.dy ? t : b)).along
    const { line, edge, plane, fade } = ribbon(side, quarters, top, kind)
    const [o, a, b] = plane.map((p) => this.project(p))
    return {
      line: line.map((p) => this.project(p)), edge: edge.map((p) => this.project(p)), fade,
      matrix: [a.x - o.x, a.y - o.y, b.x - o.x, b.y - o.y, o.x, o.y],
    }
  }

  // ----- frames ---------------------------------------------------------------------------------------

  /** Ask for ONE frame. Many asks inside one frame collapse to one draw. */
  requestRender(): void {
    if (this.pending || this.disposed || this.lost) return
    this.pending = requestAnimationFrame(() => {
      this.pending = 0
      this.render()
    })
  }

  private animate(id: string, ms: number, step: (t: number) => void, done?: () => void): void {
    this.anims.set(id, { start: performance.now(), ms: Math.max(1, ms), step, done })
    if (!this.ticking) this.tick()
  }

  /** Runs while something moves, and stops with it. */
  private readonly tick = (): void => {
    if (this.disposed) return
    const now = performance.now()
    for (const [id, a] of [...this.anims]) {
      const t = Math.min(1, (now - a.start) / a.ms)
      a.step(t)
      if (t >= 1 && this.anims.get(id) === a) {
        this.anims.delete(id)
        a.done?.()
      }
    }
    this.requestRender()
    this.ticking = this.anims.size > 0 ? requestAnimationFrame(this.tick) : 0
  }

  /** The current view as a picture, for the feedback screenshot (no preserved drawing buffer). */
  snapshot(): string | null {
    if (this.disposed || this.lost) return null
    try {
      this.render()
      return this.opts.canvas.toDataURL('image/png')
    } catch {
      return null
    }
  }

  private render(): void {
    if (this.disposed || this.lost) return
    this.floor.place(this.view)
    this.renderer.render(this.scene, this.camera)
    this.frames++
    this.opts.canvas.dataset.cubeFrames = String(this.frames)
    if (this.frames === 1) this.opts.onSettle()
  }

  dispose(): void {
    if (this.disposed) return
    this.disposed = true
    cancelAnimationFrame(this.pending)
    cancelAnimationFrame(this.ticking)
    this.anims.clear()
    this.opts.canvas.removeEventListener('webglcontextlost', this.onLost, false)
    this.opts.canvas.removeEventListener('webglcontextrestored', this.onRestored, false)
    // three's module-level DFG lookup keeps a listener per renderer: without this every closed game leaks.
    const props = this.renderer.properties.get(this.bodyMat) as { uniforms?: { dfgLUT?: { value?: Texture | null } } }
    props.uniforms?.dfgLUT?.value?.dispose()
    this.scene.traverse((o) => { (o as Mesh).geometry?.dispose() })
    this.bodyMat.dispose()
    this.floor.dispose()
    for (const m of this.mats.values()) m.dispose()
    this.renderer.dispose()
    this.renderer.forceContextLoss()
    this.opts.canvas.width = 0
    this.opts.canvas.height = 0
  }
}
