// ControlDock.ts — the small UI Kit panel that holds only the buttons for the
// current step. It sits about 55 cm from the user, 30 cm below eye level and a
// little to the left, so it is in reach but never covers the wall, and it
// follows lazily if the user walks.
//
// v2: Arrange has small tabs that open their own pages, so no page is crowded:
//   arrange -> "Layout" (Row / Grid / Salon, Add frame, Remove)
//           -> "tray"   (four real frame sizes)
//           -> "Art & sofa" (Preview art, Shuffle art, Sofa guide)

import {Button} from "UIKit.lspkg/Scripts/Components/Button/Button"
import {Frame} from "UIKit.lspkg/Scripts/Components/Frame/Frame"
import {Slider} from "UIKit.lspkg/Scripts/Components/Slider/Slider"
import {DEFAULT_DROP_CM, FrameSpec, MAX_DROP_CM, MAX_FRAMES, PresetName, TRAY_SIZES} from "./GalleryMath"
import {obj, text} from "./ShapeKit"

export type DockStep = "start" | "arrange" | "layout" | "tray" | "look" | "hang" | "done"

const WHITE = new vec4(1, 1, 1, 1)
const DIM = new vec4(1, 1, 1, 0.65)
const ORANGE = new vec4(1, 0.62, 0.2, 1)

// Layout (cm).
const PANEL_W = 22
const INNER_W = PANEL_W - 2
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
// One gesture must press one button: a hand pulling back from a near-field
// press can brush the neighbouring buttons, so presses right after a press
// are ignored too.
const OTHER_BUTTON_COOLDOWN_S = 1.0
const SAME_BUTTON_COOLDOWN_S = 0.3

type Row = {so: SceneObject; h: number}
type BtnDef = {name: string; label: string; cb: () => void}

const SUBPAGE_STATUS: {[k: string]: [string, string]} = {
  layout: ["Layout & frames", "Pick a layout, or add your own sizes"],
  tray: ["Add a frame", "Pick its real size"],
  look: ["Art & sofa", "Preview the finished wall"],
}

export class ControlDock {
  readonly root: SceneObject
  onWallFound: () => void = () => {}
  onStartHanging: () => void = () => {}
  onHungIt: () => void = () => {}
  onBack: () => void = () => {}
  onEditLayout: () => void = () => {}
  onDropChange: (cm: number) => void = () => {}
  // v2
  onPreset: (name: PresetName) => void = () => {}
  onAddFrame: (spec: FrameSpec) => void = () => {}
  onRemoveFrame: () => void = () => {}
  onToggleArt: () => void = () => {}
  onShuffleArt: () => void = () => {}
  onToggleSofa: () => void = () => {}

  private frame: Frame
  private frameReady = false
  private pendingInner: vec2 | null = null
  private content: SceneObject
  private rows: {[k: string]: Row} = {}
  private labels: {[k: string]: Text} = {}
  private statusText: Text
  private hintText: Text
  private dropText: Text
  private slider: Slider
  private following = false
  private step: DockStep = "start"
  private mainStatus: [string, string] = ["", ""]
  private frameCount = 0
  // A pinch that changes the step must not also press the button that appears
  // in the same spot for the next step: ignore presses briefly after a change.
  private stepChangedAt = -10
  private lastPressAt = -10
  private lastPressed = ""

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

    const title = this.row("Title", TITLE_H)
    text(title.so, "TitleText", "HANG RIGHT", 30, INNER_W, HorizontalAlignment.Center, ORANGE, vec3.zero(), 700)
    const status = this.row("Status", STATUS_H)
    this.statusText = text(status.so, "StatusText", "", 38, INNER_W, HorizontalAlignment.Center, WHITE,
      vec3.zero(), 600)
    const hint = this.row("Hint", HINT_H)
    this.hintText = text(hint.so, "HintText", "", 30, INNER_W, HorizontalAlignment.Center, DIM, vec3.zero(), 500)

    // Start / Arrange / Hang (v1).
    this.buttons("WallFoundRow", BIG_BTN_H, [{name: "WallFoundButton", label: "Wall found", cb: () => this.onWallFound()}])
    this.buttons("StartHangingRow", BIG_BTN_H,
      [{name: "StartHangingButton", label: "Start hanging", cb: () => this.onStartHanging()}])
    this.buttons("TabsRow", BTN_H, [
      {name: "LayoutTabButton", label: "Layout", cb: () => this.setStep("layout")},
      {name: "LookTabButton", label: "Art & sofa", cb: () => this.setStep("look")},
    ])
    this.buttons("HungItRow", BIG_BTN_H, [{name: "HungItButton", label: "Hung it", cb: () => this.onHungIt()}])
    this.buttons("BackEditRow", BTN_H, [
      {name: "BackButton", label: "Back", cb: () => this.onBack()},
      {name: "EditLayoutButton", label: "Edit layout", cb: () => this.onEditLayout()},
    ])

    // Layout page.
    this.buttons("PresetRow", BTN_H, [
      {name: "PresetRowButton", label: "Row", cb: () => this.onPreset("row")},
      {name: "PresetGridButton", label: "Grid", cb: () => this.onPreset("grid")},
      {name: "PresetSalonButton", label: "Salon", cb: () => this.onPreset("salon")},
    ])
    this.buttons("FrameEditRow", BTN_H, [
      {name: "AddFrameButton", label: "Add frame", cb: () => {
        if (this.frameCount < MAX_FRAMES) this.setStep("tray")
      }},
      {name: "RemoveFrameButton", label: "Remove", cb: () => this.onRemoveFrame()},
    ])
    this.buttons("LayoutDoneRow", BTN_H, [{name: "LayoutDoneButton", label: "Done", cb: () => this.setStep("arrange")}])

    // Tray page: the four real sizes, as big 2 x 2 targets.
    const pick = (s: FrameSpec) => () => {
      this.onAddFrame(s)
      this.setStep("layout")
    }
    const tn = (s: FrameSpec) => `Tray_${s.w}x${s.h}`
    const tl = (s: FrameSpec) => `${s.w} × ${s.h}`
    this.buttons("TrayRowA", BTN_H, [
      {name: tn(TRAY_SIZES[0]), label: tl(TRAY_SIZES[0]), cb: pick(TRAY_SIZES[0])},
      {name: tn(TRAY_SIZES[1]), label: tl(TRAY_SIZES[1]), cb: pick(TRAY_SIZES[1])},
    ])
    this.buttons("TrayRowB", BTN_H, [
      {name: tn(TRAY_SIZES[2]), label: tl(TRAY_SIZES[2]), cb: pick(TRAY_SIZES[2])},
      {name: tn(TRAY_SIZES[3]), label: tl(TRAY_SIZES[3]), cb: pick(TRAY_SIZES[3])},
    ])
    this.buttons("TrayCancelRow", BTN_H, [{name: "TrayCancelButton", label: "Cancel", cb: () => this.setStep("layout")}])

    // Art & sofa page.
    this.buttons("ArtRow", BTN_H, [
      {name: "PreviewArtButton", label: "Preview art", cb: () => this.onToggleArt()},
      {name: "ShuffleArtButton", label: "Shuffle art", cb: () => this.onShuffleArt()},
    ])
    this.buttons("SofaRow", BTN_H, [{name: "SofaButton", label: "Sofa guide: off", cb: () => this.onToggleSofa()}])
    this.buttons("LookDoneRow", BTN_H, [{name: "LookDoneButton", label: "Done", cb: () => this.setStep("arrange")}])

    // Hanger drop slider (Hang).
    const sliderRow = this.row("SliderRow", SLIDER_ROW_H)
    const labelW = 10
    this.dropText = text(sliderRow.so, "DropText", "", 32, labelW, HorizontalAlignment.Left, WHITE,
      new vec3(-INNER_W / 2, 0, 0), 600)
    const sliderW = INNER_W - labelW - 1
    const sliderHost = obj(sliderRow.so, "HangerDropSlider", new vec3(INNER_W / 2 - sliderW / 2, 0, 0))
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
      // The dock is not draggable, so its backing collider only gets in the way
      // of a reaching hand (and the buttons have their own colliders).
      if (this.frame.collider) this.frame.collider.enabled = false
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
    this.mainStatus = [status, hint]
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

  setFrameCount(n: number): void {
    this.frameCount = n
    this.labels["AddFrameButton"].text = n >= MAX_FRAMES ? `Full · ${MAX_FRAMES}` : "Add frame"
    if (this.step === "tray" && n >= MAX_FRAMES) this.setStep("layout")
    else this.layout()
  }

  setArtOn(on: boolean): void {
    this.labels["PreviewArtButton"].text = on ? "Hide art" : "Preview art"
  }

  setSofaOn(on: boolean): void {
    this.labels["SofaButton"].text = on ? "Sofa guide: on" : "Sofa guide: off"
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
    const r = {so: obj(this.content, name), h}
    this.rows[name] = r
    return r
  }

  /** A row of equal-width buttons spanning the panel. */
  private buttons(rowName: string, h: number, defs: BtnDef[]): void {
    const r = this.row(rowName, h)
    const w = (INNER_W - GAP * (defs.length - 1)) / defs.length
    defs.forEach((d, i) => {
      const x = -INNER_W / 2 + w / 2 + i * (w + GAP)
      this.button(r.so, d.name, d.label, w, h, x, d.cb)
    })
  }

  private button(parent: SceneObject, name: string, label: string, w: number, h: number, x: number,
      cb: () => void): Button {
    const host = obj(parent, name, new vec3(x, 0, 0))
    const b = host.createComponent(Button.getTypeName()) as Button
    b.size = new vec3(w, h, 1) // before init: the visual is built from it
    this.labels[name] = text(host, "Label", label, h >= BIG_BTN_H ? 44 : (w < 7.5 ? 32 : 36), w - 0.8,
      HorizontalAlignment.Center, WHITE, new vec3(0, 0, LIFT_LABEL), 700)
    // UIKit Elements fire onTriggerUp on a completed press.
    b.onTriggerUp.add(() => {
      const now = getTime()
      const cooldown = name === this.lastPressed ? SAME_BUTTON_COOLDOWN_S : OTHER_BUTTON_COOLDOWN_S
      if (now - this.stepChangedAt < STEP_DEBOUNCE_S || now - this.lastPressAt < cooldown) {
        print(`[HangRight] ignored ${name} (just pressed / page changed)`)
        return
      }
      this.lastPressAt = now
      this.lastPressed = name
      print(`[HangRight] pressed ${name}`)
      cb()
    })
    return b
  }

  private rowsFor(step: DockStep): string[] {
    switch (step) {
      case "start":
        return ["Title", "Status", "Hint", "WallFoundRow"]
      case "arrange":
        return ["Title", "Status", "Hint", "StartHangingRow", "TabsRow"]
      case "layout":
        return ["Title", "Status", "Hint", "PresetRow", "FrameEditRow", "LayoutDoneRow"]
      case "tray":
        return ["Title", "Status", "Hint", "TrayRowA", "TrayRowB", "TrayCancelRow"]
      case "look":
        return ["Title", "Status", "Hint", "ArtRow", "SofaRow", "LookDoneRow"]
      case "hang":
        return ["Title", "Status", "HungItRow", "BackEditRow", "SliderRow"]
      case "done":
        return ["Title", "Status", "Hint"]
    }
  }

  private layout(): void {
    const sub = SUBPAGE_STATUS[this.step]
    let [status, hint] = sub ?? this.mainStatus
    if (this.step === "tray") status = `Add a frame (${this.frameCount} of ${MAX_FRAMES})`
    this.statusText.text = status
    this.hintText.text = hint
    const names = this.rowsFor(this.step).filter((n) => n !== "Hint" || hint !== "")
    for (const k in this.rows) this.rows[k].so.enabled = names.indexOf(k) >= 0
    const rows = names.map((n) => this.rows[n])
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
