// ControlDock.ts — the small UI Kit panel that holds only the buttons for the
// current step. It sits about 55 cm from the user, 30 cm below eye level and a
// little to the left, so it is in reach but never covers the wall, and it
// follows lazily if the user walks.

import {Button} from "UIKit.lspkg/Scripts/Components/Button/Button"
import {Frame} from "UIKit.lspkg/Scripts/Components/Frame/Frame"
import {Slider} from "UIKit.lspkg/Scripts/Components/Slider/Slider"
import {DEFAULT_DROP_CM, MAX_DROP_CM} from "./GalleryMath"
import {obj, text} from "./ShapeKit"

export type DockStep = "start" | "arrange" | "hang" | "done"

const WHITE = new vec4(1, 1, 1, 1)
const DIM = new vec4(1, 1, 1, 0.65)
const ORANGE = new vec4(1, 0.62, 0.2, 1)

// Layout (cm).
const PANEL_W = 22
const PAD = 1.2
const GAP = 0.9
const TITLE_H = 2.4
const STATUS_H = 3.0
const HINT_H = 2.4
const BIG_BTN_H = 5.5 // brief: buttons at least 4 cm tall
const BTN_H = 4.6
const SLIDER_ROW_H = 4.4
const LIFT_CONTENT = 0.6
const LIFT_LABEL = 0.5
const FRAME_CHROME = 8

// Placement relative to the user's head.
const DOCK_FORWARD = 55
const DOCK_DOWN = 30
const DOCK_LEFT = 6
const FOLLOW_START_CM = 25 // start moving when this far from its spot
const FOLLOW_STOP_CM = 2
const FOLLOW_RATE = 3 // 1/s
const STEP_DEBOUNCE_S = 0.6

type Row = {so: SceneObject; h: number}

export class ControlDock {
  readonly root: SceneObject
  onWallFound: () => void = () => {}
  onStartHanging: () => void = () => {}
  onHungIt: () => void = () => {}
  onBack: () => void = () => {}
  onEditLayout: () => void = () => {}
  onDropChange: (cm: number) => void = () => {}

  private frame: Frame
  private frameReady = false
  private pendingInner: vec2 | null = null
  private content: SceneObject
  private titleRow: Row
  private statusRow: Row
  private statusText: Text
  private hintRow: Row
  private hintText: Text
  private wallFoundRow: Row
  private startHangingRow: Row
  private hungItRow: Row
  private backEditRow: Row
  private sliderRow: Row
  private dropText: Text
  private slider: Slider
  private following = false
  private step: DockStep = "start"
  // A pinch that changes the step must not also press the button that appears
  // in the same spot for the next step: ignore presses briefly after a change.
  private stepChangedAt = -10

  constructor(parent: SceneObject, private camera: SceneObject) {
    this.root = obj(parent, "ControlDock")
    this.root.createComponent("Component.Canvas")

    // Frame first so the depth-first Canvas paints it underneath the content.
    this.frame = this.root.createComponent(Frame.getTypeName()) as Frame
    this.frame.autoShowHide = false
    this.frame.autoScaleContent = false
    this.frame.allowScaling = false
    this.frame.allowTranslation = false // the dock places itself; it follows lazily
    const bb = this.frame as unknown as {xAlways: boolean; yAlways: boolean; yBufferDegrees: number}
    bb.yAlways = true // turn toward the user
    bb.xAlways = true // and tilt up toward the eyes, since it sits below eye level
    bb.yBufferDegrees = 8

    this.content = obj(this.root, "Content", new vec3(0, 0, LIFT_CONTENT))

    this.titleRow = this.row("Title", TITLE_H)
    text(this.titleRow.so, "TitleText", "HANG RIGHT", 30, PANEL_W - 2, HorizontalAlignment.Center, ORANGE,
      vec3.zero(), 700)

    this.statusRow = this.row("Status", STATUS_H)
    this.statusText = text(this.statusRow.so, "StatusText", "", 38, PANEL_W - 2, HorizontalAlignment.Center,
      WHITE, vec3.zero(), 600)

    this.hintRow = this.row("Hint", HINT_H)
    this.hintText = text(this.hintRow.so, "HintText", "", 30, PANEL_W - 2, HorizontalAlignment.Center, DIM,
      vec3.zero(), 500)

    this.wallFoundRow = this.row("WallFoundRow", BIG_BTN_H)
    this.button(this.wallFoundRow.so, "WallFoundButton", "Wall found", PANEL_W - 2, BIG_BTN_H, 0,
      () => this.onWallFound())

    this.startHangingRow = this.row("StartHangingRow", BIG_BTN_H)
    this.button(this.startHangingRow.so, "StartHangingButton", "Start hanging", PANEL_W - 2, BIG_BTN_H, 0,
      () => this.onStartHanging())

    this.hungItRow = this.row("HungItRow", BIG_BTN_H)
    this.button(this.hungItRow.so, "HungItButton", "Hung it", PANEL_W - 2, BIG_BTN_H, 0, () => this.onHungIt())

    this.backEditRow = this.row("BackEditRow", BTN_H)
    const half = (PANEL_W - 2 - GAP) / 2
    this.button(this.backEditRow.so, "BackButton", "Back", half, BTN_H, -(half + GAP) / 2, () => this.onBack())
    this.button(this.backEditRow.so, "EditLayoutButton", "Edit layout", half, BTN_H, (half + GAP) / 2,
      () => this.onEditLayout())

    this.sliderRow = this.row("SliderRow", SLIDER_ROW_H)
    const labelW = 10
    this.dropText = text(this.sliderRow.so, "DropText", "", 32, labelW, HorizontalAlignment.Left, WHITE,
      new vec3(-(PANEL_W - 2) / 2, 0, 0), 600)
    const sliderW = PANEL_W - 2 - labelW - 1
    const sliderHost = obj(this.sliderRow.so, "HangerDropSlider", new vec3((PANEL_W - 2) / 2 - sliderW / 2, 0, 0))
    this.slider = sliderHost.createComponent(Slider.getTypeName()) as Slider
    // Element setters buffer pre-init; size must be set now (no post-init rebuild).
    this.slider.size = new vec3(sliderW, 3, 1)
    this.slider.numberOfSegments = MAX_DROP_CM + 1 // 0..15 cm in 1 cm steps
    this.slider.segmented = true
    this.slider.currentValue = DEFAULT_DROP_CM / MAX_DROP_CM // knob starts at 5 cm
    this.slider.onValueChange.add((v: number) => {
      const cm = Math.round(v * MAX_DROP_CM)
      this.setDropLabel(cm)
      this.onDropChange(cm)
    })

    this.frame.onInitialized.add(() => {
      this.frameReady = true
      if (this.pendingInner) this.applyInner(this.pendingInner)
    })

    this.snapToHome()
    this.setStep("start")
  }

  /** Set the slider (0..15 cm) without waiting for a hand. Fires onDropChange. */
  setDrop(cm: number): void {
    this.slider.currentValue = Math.max(0, Math.min(MAX_DROP_CM, cm)) / MAX_DROP_CM
    this.setDropLabel(cm)
  }

  setDropLabel(cm: number): void {
    this.dropText.text = `Hanger drop  ${cm} cm`
  }

  setStatus(status: string, hint = ""): void {
    this.statusText.text = status
    this.hintText.text = hint
    this.layout()
  }

  setStep(step: DockStep): void {
    if (step !== this.step) this.stepChangedAt = getTime()
    this.step = step
    this.layout()
  }

  getStep(): DockStep {
    return this.step
  }

  /** Lazy follow: stay put until the user walks or turns away, then glide back. */
  update(dt: number): void {
    const target = this.homePosition()
    const t = this.root.getTransform()
    const cur = t.getWorldPosition()
    const d = cur.distance(target)
    if (!this.following && d > FOLLOW_START_CM) this.following = true
    if (this.following) {
      const k = 1 - Math.exp(-FOLLOW_RATE * dt)
      t.setWorldPosition(vec3.lerp(cur, target, k))
      if (d < FOLLOW_STOP_CM) this.following = false
    }
  }

  snapToHome(): void {
    this.root.getTransform().setWorldPosition(this.homePosition())
  }

  private homePosition(): vec3 {
    const ct = this.camera.getTransform()
    const head = ct.getWorldPosition()
    // The camera looks down its local -Z, which Transform reports as `back`.
    // Flatten it to get a level forward.
    const look = ct.back
    let fwd = new vec3(look.x, 0, look.z)
    if (fwd.length < 1e-3) fwd = new vec3(0, 0, -1)
    fwd = fwd.normalize()
    const left = new vec3(fwd.z, 0, -fwd.x) // fwd rotated +90° about Y
    return head.add(fwd.uniformScale(DOCK_FORWARD)).add(left.uniformScale(DOCK_LEFT))
      .add(new vec3(0, -DOCK_DOWN, 0))
  }

  private row(name: string, h: number): Row {
    return {so: obj(this.content, name), h}
  }

  private button(parent: SceneObject, name: string, label: string, w: number, h: number, x: number,
      cb: () => void): Button {
    const host = obj(parent, name, new vec3(x, 0, 0))
    const b = host.createComponent(Button.getTypeName()) as Button
    b.size = new vec3(w, h, 1) // before init: the visual is built from it
    text(host, "Label", label, h >= BIG_BTN_H ? 44 : 36, w - 1, HorizontalAlignment.Center, WHITE,
      new vec3(0, 0, LIFT_LABEL), 700)
    // UIKit Elements fire onTriggerUp on a completed press.
    b.onTriggerUp.add(() => {
      if (getTime() - this.stepChangedAt < STEP_DEBOUNCE_S) return
      cb()
    })
    return b
  }

  private rowsFor(step: DockStep): Row[] {
    switch (step) {
      case "start":
        return [this.titleRow, this.statusRow, this.hintRow, this.wallFoundRow]
      case "arrange":
        return [this.titleRow, this.statusRow, this.hintRow, this.startHangingRow]
      case "hang":
        return [this.titleRow, this.statusRow, this.hungItRow, this.backEditRow, this.sliderRow]
      case "done":
        return [this.titleRow, this.statusRow, this.hintRow]
    }
  }

  private layout(): void {
    const all = [this.titleRow, this.statusRow, this.hintRow, this.wallFoundRow, this.startHangingRow,
      this.hungItRow, this.backEditRow, this.sliderRow]
    const rows = this.rowsFor(this.step).filter((r) => r !== this.hintRow || this.hintText.text !== "")
    for (const r of all) r.so.enabled = rows.indexOf(r) >= 0
    const innerH = rows.reduce((s, r) => s + r.h, 0) + GAP * (rows.length - 1) + PAD * 2
    let y = innerH / 2 - PAD
    for (const r of rows) {
      r.so.getTransform().setLocalPosition(new vec3(0, y - r.h / 2, 0))
      y -= r.h + GAP
    }
    const inner = new vec2(PANEL_W, innerH)
    if (this.frameReady) this.applyInner(inner)
    else this.pendingInner = inner
  }

  private applyInner(inner: vec2): void {
    this.frame.innerSize = inner
    this.frame.syncScaleBaseline()
  }

  /** Outer width including the Frame's chrome (for placing neighbours). */
  static get outerWidth(): number {
    return PANEL_W + FRAME_CHROME
  }
}
