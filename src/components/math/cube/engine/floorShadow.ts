import { DirectionalLight, Group, Mesh, PlaneGeometry, ShadowMaterial } from 'three'
import { HOME_VIEW, type View } from '../cubeView.ts'

// The cube's shadow on the table (owner, 2026-12-26). It is CAST, by the pieces themselves, so it turns with a
// spun cube and a turning side sticks out of it as it does in life. Drawn only when a frame is drawn at all.
//
// The cube is held a little above the table on every screen ("like having it in the hands"): standing, a side
// could not be turned, its corners reach 0.62 below the bottom.

/** How far the cube is held above the table: a turning corner clears it. */
const HELD = 0.68
const TIPPED = 0.5
const INK = 0x3a200c
/** The floor stays well inside what the lamp sees, or the edge of its picture draws a line across the table. */
const SIZE = 8
const LAMP_SEES = 6.5

export class FloorShadow {
  readonly group = new Group()
  /** Shines on nothing; it only throws the shadow. High up by the window, so the shadow falls a little to the right. */
  private readonly lamp = new DirectionalLight(0xffffff, 0.0001)
  private readonly fall = new ShadowMaterial({ color: INK, opacity: 0.4, transparent: true, depthWrite: false })

  constructor() {
    const floor = new Mesh(new PlaneGeometry(SIZE, SIZE), this.fall)
    floor.receiveShadow = true
    floor.rotation.x = -Math.PI / 2
    floor.position.y = -1.5
    this.lamp.position.set(-3, 9, -1.4)
    this.lamp.target.position.set(0, -1.5, 0)
    this.lamp.castShadow = true
    const { shadow } = this.lamp
    shadow.mapSize.set(256, 256)
    Object.assign(shadow.camera, { left: -LAMP_SEES, right: LAMP_SEES, top: LAMP_SEES, bottom: -LAMP_SEES, near: 2, far: 18 })
    shadow.radius = 6
    shadow.blurSamples = 16
    this.group.add(floor, this.lamp, this.lamp.target)
  }

  /**
   * The table lies as `view` sees it. To show its underside the CUBE is tipped, in the hand; the table stays where it
   * is, and a tipped cube is held a little higher, for it reaches further down.
   */
  place(view: View): void {
    const t = (Math.max(view.el, HOME_VIEW.el) * Math.PI) / 180
    const held = HELD + TIPPED * Math.min(1, Math.max(0, (HOME_VIEW.el - view.el) / (2 * HOME_VIEW.el)))
    this.group.rotation.x = t
    this.group.position.set(0, -held * Math.cos(t), -held * Math.sin(t))
  }

  dispose(): void {
    this.fall.dispose()
    this.lamp.dispose()
  }
}
