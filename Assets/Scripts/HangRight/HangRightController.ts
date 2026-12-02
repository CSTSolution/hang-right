// HangRightController.ts — Hang Right, a gallery-wall coach for Specs.
//
// Flow: Start ("Wall found") -> Arrange (drag real-size outlines on the wall,
// snap level / equal gaps) -> Hang (orange nail crosshair + "Nail: N cm from
// floor" for one frame at a time, "Hung it" to advance) -> Done card.
//
// STAND-IN: the wall. On glasses the wall plane and floor come from SPECS world
// query; in Lens Studio's preview a virtual 300 x 260 cm wall named
// "StandInWall" is placed 120 cm ahead when the user pinches "Wall found".
// Everything on top of the wall is built for real and lives in WALL-LOCAL
// centimetres: x along the wall, y = height above the floor.

import {Interactable} from "InteractionKit.lspkg/Components/Interaction/Interactable/Interactable"
import {DragInteractorEvent} from "InteractionKit.lspkg/Core/Interactor/InteractorEvent"
import {Button} from "UIKit.lspkg/Scripts/Components/Button/Button"
import {System3} from "UIKit.lspkg/Scripts/Themes/System-3.0/System3"
import {ThemeService} from "UIKit.lspkg/Scripts/Themes/ThemeService"
import {RoundedRectangle} from "UIKit.lspkg/Scripts/Visuals/RoundedRectangle/RoundedRectangle"
import {ControlDock} from "./ControlDock"
import {
  CENTER_LINE_CM,
  DEFAULT_DROP_CM,
  FRAME_SPECS,
  FrameSpec,
  GapInfo,
  WALL_DIST,
  WALL_H,
  WALL_W,
  clampToWall,
  computeGaps,
  defaultLayout,
  isLevel,
  nailHeight,
  snapFrame,
} from "./GalleryMath"
import {
  bar,
  checkMark,
  getColor,
  getUnitTriangle,
  makeMat,
  makeRingMesh,
  meshObj,
  obj,
  rectOutline,
  setAlpha,
  setColor,
  text,
} from "./ShapeKit"

const HUNG_CHIME = requireAsset("../../GeneratedSFX/HungChime.wav") as AudioTrackAsset
const ATTENTION_PING = requireAsset("../../GeneratedSFX/AttentionPing.wav") as AudioTrackAsset
const WALL_DONE_SFX = requireAsset("../../GeneratedSFX/WallDone.wav") as AudioTrackAsset
const SNAP_CLICK = requireAsset("../../GeneratedSFX/SnapClick.wav") as AudioTrackAsset

// The preview's tracking origin is the user's eyes; the floor sits this far
// below. (On glasses this comes from world query's floor plane.)
const EYE_HEIGHT_CM = 160

// Layers in front of the wall surface (cm) and their render order.
const Z_FRAME = 0.4
const Z_GUIDE = 0.8
const Z_NAIL = 1.2
const Z_CARD = 1.6
const ORDER = {wall: 0, fill: 1, outline: 2, check: 3, guide: 4, tape: 5, nail: 6, text: 7, arrow: 20}

// Palette (additive display: light and saturated; "dim" = lower alpha).
const C = {
  wall: new vec4(0.86, 0.82, 0.76, 0.42),
  wallEdge: new vec4(0.98, 0.95, 0.9, 0.55),
  idle: new vec4(1, 1, 1, 1),
  hover: new vec4(1, 0.93, 0.55, 1),
  active: new vec4(0.2, 0.92, 1, 1),
  activeFill: new vec4(0.2, 0.92, 1, 0.16),
  dimmed: new vec4(1, 1, 1, 0.4),
  hung: new vec4(1, 0.97, 0.9, 0.9),
  hungFill: new vec4(1, 0.95, 0.84, 0.34),
  check: new vec4(0.45, 1, 0.55, 1),
  guide: new vec4(1, 1, 1, 0.85),
  green: new vec4(0.3, 1, 0.42, 1),
  orange: new vec4(1, 0.55, 0.1, 1),
  tape: new vec4(1, 0.66, 0.28, 0.6),
  label: new vec4(1, 0.97, 0.92, 1),
  caption: new vec4(1, 1, 1, 0.6),
  clear: new vec4(1, 1, 1, 0),
}

const GUIDE_HOLD_S = 1.0 // guides fade 1 s after release
const GUIDE_FADE_S = 0.4
const ARROW_DIST = 70 // cm in front of the eyes
const PING_COOLDOWN_S = 3

export type HangState = "start" | "arrange" | "hang" | "done"

type FrameView = {
  index: number
  spec: FrameSpec
  root: SceneObject
  interactable: Interactable
  outlineMat: Material
  fillMat: Material
  check: SceneObject
  center: vec2
  raw: vec2
  hovered: boolean
}

type TickView = {root: SceneObject; mat: Material; span: SceneObject; endL: SceneObject; endR: SceneObject}

@component
export class HangRightController extends BaseScriptComponent {
  // ─── Public state (read by LEAF scenarios) ────────────────────────────────
  chimeCount = 0
  attentionCount = 0
  levelSnapped = false
  gapSnapped = false

  private state: HangState = "start"
  private camObj!: SceneObject
  private cam!: Camera
  private dock!: ControlDock

  private wallRoot: SceneObject | null = null
  private frames: FrameView[] = []
  private guidesRoot!: SceneObject
  private levelGuide!: SceneObject
  private levelMat!: Material
  private ticks: TickView[] = []
  private guideAlpha = 0
  private guideTimer = -1
  private dragging = -1

  private nailRoot!: SceneObject
  private nailLabel!: Text
  private tapeDashes: SceneObject[] = []
  private doneCard!: SceneObject
  private doneText!: Text
  private arrow!: SceneObject
  private arrowShown = false
  private lastPing = -100
  private clock = 0

  private order: number[] = []
  private step = 0
  private hung: boolean[] = []
  private drop = DEFAULT_DROP_CM

  private sfx: {[k: string]: AudioComponent} = {}

  onAwake(): void {
    // Theme first: UIKit components read it while building their visuals.
    ThemeService.getInstance().setTheme(System3)

    this.camObj = this.findCamera()
    this.cam = this.camObj.getComponent("Component.Camera") as Camera

    this.addSfx("hung", HUNG_CHIME)
    this.addSfx("ping", ATTENTION_PING)
    this.addSfx("done", WALL_DONE_SFX)
    this.addSfx("snap", SNAP_CLICK)

    this.dock = new ControlDock(this.getSceneObject(), this.camObj)
    this.dock.onWallFound = () => this.placeWall()
    this.dock.onStartHanging = () => this.startHanging()
    this.dock.onHungIt = () => this.hungIt()
    this.dock.onBack = () => this.back()
    this.dock.onEditLayout = () => this.editLayout()
    this.dock.onDropChange = (cm) => this.setDrop(cm)
    this.dock.setDropLabel(this.drop)
    this.enter("start")

    this.buildArrow()

    // Device tracking moves the camera on the first frames; re-seat the dock then.
    this.createEvent("OnStartEvent").bind(() => this.dock.snapToHome())
    this.createEvent("UpdateEvent").bind(() => this.onUpdate(getDeltaTime()))
  }

  // ─── Read-only accessors for tests ────────────────────────────────────────
  getState(): HangState {
    return this.state
  }
  getFrameCount(): number {
    return this.frames.length
  }
  getFrameCenter(i: number): vec2 {
    return this.frames[i].center
  }
  getFrameSize(i: number): vec2 {
    return new vec2(this.frames[i].spec.w, this.frames[i].spec.h)
  }
  /** Frame position in wall-local cm read back from the scene (x, height, depth off the wall). */
  getFrameWallLocal(i: number): vec3 {
    return this.frames[i].root.getTransform().getLocalPosition()
  }
  getWallRoot(): SceneObject | null {
    return this.wallRoot
  }
  getCameraObject(): SceneObject {
    return this.camObj
  }
  isLevelGuideGreen(): boolean {
    const c = getColor(this.levelMat)
    return c.y > 0.9 && c.x < 0.5
  }
  areGuidesVisible(): boolean {
    return this.guidesRoot !== undefined && this.guidesRoot.enabled && this.guideAlpha > 0.01
  }
  getGaps(): GapInfo[] {
    return computeGaps(this.frames.map((f) => f.center), this.frames.map((f) => f.spec))
  }
  getActiveFrameIndex(): number {
    return this.state === "hang" ? this.order[this.step] : -1
  }
  getDrop(): number {
    return this.drop
  }
  getNailHeight(): number {
    const i = this.getActiveFrameIndex()
    if (i < 0) return -1
    return nailHeight(this.frames[i].center.y, this.frames[i].spec.h, this.drop)
  }
  getNailLabel(): string {
    return this.nailLabel ? this.nailLabel.text : ""
  }
  getNailWallLocal(): vec3 {
    return this.nailRoot.getTransform().getLocalPosition()
  }
  isNailVisible(): boolean {
    return this.nailRoot !== undefined && this.nailRoot.enabled
  }
  isHung(i: number): boolean {
    return this.hung[i] === true
  }
  isDoneCardVisible(): boolean {
    return this.doneCard !== undefined && this.doneCard.enabled
  }
  getDoneText(): string {
    return this.doneText ? this.doneText.text : ""
  }
  isArrowVisible(): boolean {
    return this.arrow.enabled
  }
  getOutlineColor(i: number): vec4 {
    return getColor(this.frames[i].outlineMat)
  }

  // ─── Flow ─────────────────────────────────────────────────────────────────
  private enter(s: HangState): void {
    this.state = s
    this.dock.setStep(s)
    const n = this.frames.length
    switch (s) {
      case "start":
        this.dock.setStatus("Face your wall", "Pinch “Wall found” to place it")
        break
      case "arrange":
        this.dock.setStatus("Arrange your gallery", "Pinch & drag a frame · it snaps level")
        break
      case "hang": {
        const f = this.frames[this.order[this.step]]
        this.dock.setStatus(`Frame ${this.step + 1} of ${n} · ${f.spec.label}`)
        break
      }
      case "done":
        this.dock.setStatus("Wall done", this.doneSummary())
        break
    }
    for (const f of this.frames) f.interactable.enabled = s === "arrange"
    this.refreshFrames()
    this.refreshNail()
    if (this.doneCard) this.doneCard.enabled = s === "done"
    if (s !== "hang") this.hideArrow()
  }

  /** STAND-IN for wall detection: put the virtual wall 120 cm ahead, on the floor. */
  private placeWall(): void {
    if (!this.wallRoot) this.buildWall()
    const ct = this.camObj.getTransform()
    const head = ct.getWorldPosition()
    const look = ct.back // the camera looks down its local -Z ("back")
    let fwd = new vec3(look.x, 0, look.z)
    if (fwd.length < 1e-3) fwd = new vec3(0, 0, -1)
    fwd = fwd.normalize()
    const floorY = head.y - EYE_HEIGHT_CM
    const wt = this.wallRoot!.getTransform()
    wt.setWorldPosition(new vec3(head.x + fwd.x * WALL_DIST, floorY, head.z + fwd.z * WALL_DIST))
    // Local +Z (the wall's front) faces the user.
    wt.setWorldRotation(quat.lookAt(fwd.uniformScale(-1), vec3.up()))
    this.wallRoot!.enabled = true
    this.resetLayout()
    this.enter("arrange")
  }

  private startHanging(): void {
    if (this.state !== "arrange") return
    this.order = this.frames.map((f) => f.index).sort((a, b) => this.frames[a].center.x - this.frames[b].center.x)
    this.step = 0
    this.hung = this.frames.map(() => false)
    this.arrowShown = false
    this.enter("hang")
  }

  private hungIt(): void {
    if (this.state !== "hang") return
    this.hung[this.order[this.step]] = true
    this.play("hung")
    this.chimeCount += 1
    this.step += 1
    this.arrowShown = false
    if (this.step >= this.frames.length) {
      this.doneText.text = this.doneSummary()
      this.placeDoneCard()
      this.enter("done")
      this.play("done")
    } else {
      this.enter("hang")
    }
  }

  private back(): void {
    if (this.state !== "hang" || this.step === 0) return
    this.step -= 1
    this.hung[this.order[this.step]] = false
    this.arrowShown = false
    this.enter("hang")
  }

  private editLayout(): void {
    this.hung = this.frames.map(() => false)
    this.enter("arrange")
  }

  private startOver(): void {
    this.hung = this.frames.map(() => false)
    this.resetLayout()
    this.enter("arrange")
  }

  private setDrop(cm: number): void {
    this.drop = cm
    this.refreshNail()
  }

  private doneSummary(): string {
    const n = this.frames.length
    const done = this.hung.filter((h) => h).length
    const level = isLevel(this.frames.map((f) => f.center))
    return `${done} of ${n} hung · ${level ? "level" : "not level"}`
  }

  // ─── Building ─────────────────────────────────────────────────────────────
  private buildWall(): void {
    // Named so it is obvious in the hierarchy what to replace with world query.
    const wall = obj(this.getSceneObject(), "StandInWall")
    this.wallRoot = wall
    bar(wall, "WallSurface", 0, WALL_H / 2, WALL_W, WALL_H, 0, makeMat(C.wall), ORDER.wall)
    rectOutline(wall, "WallEdge", WALL_W, WALL_H, 0.6, 0.05, makeMat(C.wallEdge), ORDER.wall)
      .getTransform().setLocalPosition(new vec3(0, WALL_H / 2, 0.05))
    text(wall, "StandInCaption", "STAND-IN WALL · on glasses, world query finds your real wall + floor", 48, 280,
      HorizontalAlignment.Left, C.caption, new vec3(-WALL_W / 2 + 4, 6, 0.2), 500, ORDER.text)

    const framesRoot = obj(wall, "Frames")
    FRAME_SPECS.forEach((spec, i) => this.frames.push(this.buildFrame(framesRoot, spec, i)))
    this.hung = this.frames.map(() => false)

    this.buildGuides(wall)
    this.buildNail(wall)
    this.buildDoneCard(wall)
  }

  private buildFrame(parent: SceneObject, spec: FrameSpec, index: number): FrameView {
    const root = obj(parent, `FrameOutline_${index}`, new vec3(0, CENTER_LINE_CM, Z_FRAME))
    const fillMat = makeMat(C.clear)
    const outlineMat = makeMat(C.idle)
    bar(root, "Fill", 0, 0, spec.w, spec.h, 0, fillMat, ORDER.fill)
    rectOutline(root, "Outline", spec.w, spec.h, 1, 0.05, outlineMat, ORDER.outline)
    text(root, "SizeLabel", spec.label, 44, spec.w, HorizontalAlignment.Center, C.caption,
      new vec3(0, -spec.h / 2 + 3.5, 0.1), 500, ORDER.text)
    const check = checkMark(root, "HungCheck", 9, 1.4, 0.15, makeMat(C.check), ORDER.check)
    check.enabled = false

    // Collider covers the whole frame, so a pinch anywhere inside grabs it.
    const collider = root.createComponent("Physics.ColliderComponent") as ColliderComponent
    const box = Shape.createBoxShape()
    box.size = new vec3(spec.w, spec.h, 2)
    collider.shape = box
    const it = root.createComponent(Interactable.getTypeName()) as Interactable
    // Respond to the first millimetres of hand motion: fine positioning from
    // 1.2 m away needs every small nudge, not a dead zone.
    it.enableInstantDrag = true

    const view: FrameView = {
      index, spec, root, interactable: it, outlineMat, fillMat, check,
      center: new vec2(0, CENTER_LINE_CM), raw: new vec2(0, CENTER_LINE_CM), hovered: false,
    }
    it.onHoverEnter.add(() => {
      view.hovered = true
      this.refreshFrames()
    })
    it.onHoverExit.add(() => {
      view.hovered = false
      this.refreshFrames()
    })
    it.onDragStart.add((e: DragInteractorEvent) => this.beginDrag(view, e))
    it.onDragUpdate.add((e: DragInteractorEvent) => this.updateDrag(view, e))
    it.onDragEnd.add(() => this.endDrag(view))
    return view
  }

  private buildGuides(wall: SceneObject): void {
    this.guidesRoot = obj(wall, "GalleryGuides")
    this.levelMat = makeMat(C.guide)
    this.levelGuide = bar(this.guidesRoot, "LevelGuide", 0, CENTER_LINE_CM, WALL_W, 0.5, Z_GUIDE, this.levelMat,
      ORDER.guide)
    for (let i = 0; i + 1 < FRAME_SPECS.length; i++) {
      const root = obj(this.guidesRoot, `SpacingTick_${i}`, new vec3(0, 0, Z_GUIDE))
      const mat = makeMat(C.guide)
      this.ticks.push({
        root, mat,
        span: bar(root, "Span", 0, 0, 1, 0.4, 0, mat, ORDER.guide),
        endL: bar(root, "EndL", 0, 0, 0.4, 5, 0, mat, ORDER.guide),
        endR: bar(root, "EndR", 0, 0, 0.4, 5, 0, mat, ORDER.guide),
      })
    }
    this.guidesRoot.enabled = false
  }

  private buildNail(wall: SceneObject): void {
    this.nailRoot = obj(wall, "NailMarker", new vec3(0, 0, Z_NAIL))
    const cross = obj(this.nailRoot, "NailCrosshair")
    const orange = makeMat(C.orange)
    // 6 cm across, open in the middle so the real wall (and the nail) show through.
    meshObj(cross, "Ring", makeRingMesh(2.75, 0.5), vec3.zero(), vec3.one(), orange, ORDER.nail)
    bar(cross, "ArmUp", 0, 1.9, 0.4, 2.2, 0, orange, ORDER.nail)
    bar(cross, "ArmDown", 0, -1.9, 0.4, 2.2, 0, orange, ORDER.nail)
    bar(cross, "ArmLeft", -1.9, 0, 2.2, 0.4, 0, orange, ORDER.nail)
    bar(cross, "ArmRight", 1.9, 0, 2.2, 0.4, 0, orange, ORDER.nail)
    this.nailLabel = text(this.nailRoot, "NailLabel", "", 92, 48, HorizontalAlignment.Left, C.label,
      new vec3(4.5, 0, 0.1), 800, ORDER.text) // ~3 cm line height
    // Ghost tape measure: dashes from the floor up to the crosshair.
    const tape = obj(this.nailRoot, "GhostTape")
    const tapeMat = makeMat(C.tape)
    for (let i = 0; i < 40; i++) this.tapeDashes.push(bar(tape, `Dash_${i}`, 0, 0, 0.4, 4, 0, tapeMat, ORDER.tape))
    this.nailRoot.enabled = false
  }

  private buildDoneCard(wall: SceneObject): void {
    const card = obj(wall, "WallDoneCard", new vec3(0, 215, Z_CARD))
    card.createComponent("Component.Canvas")
    const plate = card.createComponent(RoundedRectangle.getTypeName()) as RoundedRectangle
    plate.size = new vec2(92, 42)
    plate.cornerRadius = 3
    plate.backgroundColor = new vec4(0.08, 0.1, 0.12, 0.9)
    const content = obj(card, "Content", new vec3(0, 0, 0.6))
    text(content, "DoneTitle", "Wall done", 130, 88, HorizontalAlignment.Center, C.check, new vec3(0, 11, 0), 800)
    this.doneText = text(content, "DoneSummary", "", 84, 88, HorizontalAlignment.Center, C.label,
      new vec3(0, 0.5, 0), 600)
    const host = obj(content, "StartOverButton", new vec3(0, -11, 0))
    const b = host.createComponent(Button.getTypeName()) as Button
    b.size = new vec3(36, 10, 1)
    text(host, "Label", "Start over", 76, 34, HorizontalAlignment.Center, C.idle, new vec3(0, 0, 0.5), 700)
    b.onTriggerUp.add(() => this.startOver())
    card.enabled = false
    this.doneCard = card
  }

  private buildArrow(): void {
    this.arrow = obj(this.camObj, "EdgeArrow", new vec3(0, 0, -ARROW_DIST))
    const mat = makeMat(C.orange)
    meshObj(this.arrow, "Head", getUnitTriangle(), new vec3(1.2, 0, 0), new vec3(3, 3.4, 1), mat, ORDER.arrow)
    bar(this.arrow, "Tail", -1.4, 0, 2.6, 1.1, 0, mat, ORDER.arrow)
    this.arrow.enabled = false
  }

  // ─── Arrange: drag + snap ─────────────────────────────────────────────────
  private resetLayout(): void {
    const centers = defaultLayout(this.frames.map((f) => f.spec))
    this.frames.forEach((f, i) => {
      f.center = centers[i]
      f.raw = centers[i]
      this.applyFramePos(f)
    })
    this.levelSnapped = false
    this.gapSnapped = false
    setColor(this.levelMat, C.guide)
  }

  private applyFramePos(f: FrameView): void {
    f.root.getTransform().setLocalPosition(new vec3(f.center.x, f.center.y, Z_FRAME))
  }

  private beginDrag(f: FrameView, e: DragInteractorEvent): void {
    if (this.state !== "arrange") return
    this.dragging = f.index
    f.raw = f.center
    this.guideTimer = -1
    this.guideAlpha = 1
    this.guidesRoot.enabled = true
    this.moveBy(f, e)
  }

  private updateDrag(f: FrameView, e: DragInteractorEvent): void {
    if (this.state !== "arrange" || this.dragging !== f.index) return
    this.moveBy(f, e)
  }

  private endDrag(f: FrameView): void {
    if (this.dragging !== f.index) return
    this.dragging = -1
    f.raw = f.center
    this.guideTimer = GUIDE_HOLD_S
  }

  /** Move along the wall only: project the hand's motion into wall-local x/y. */
  private moveBy(f: FrameView, e: DragInteractorEvent): void {
    const world = e.planecastDragVector ?? e.dragVector
    if (!world) return
    const local = this.wallRoot!.getTransform().getInvertedWorldTransform().multiplyDirection(world)
    f.raw = clampToWall(new vec2(f.raw.x + local.x, f.raw.y + local.y), f.spec)
    const res = snapFrame(f.raw, f.index, this.frames.map((v) => v.center), this.frames.map((v) => v.spec))
    if ((res.levelSnapped && !this.levelSnapped) || (res.gapSnapped && !this.gapSnapped)) this.play("snap")
    this.levelSnapped = res.levelSnapped
    this.gapSnapped = res.gapSnapped
    f.center = res.pos
    this.applyFramePos(f)
    setColor(this.levelMat, res.levelSnapped ? C.green : C.guide)
    this.drawTicks(res.gaps)
  }

  private drawTicks(gaps: GapInfo[]): void {
    this.ticks.forEach((t, i) => {
      const g = gaps[i]
      t.root.enabled = g !== undefined && g.gap > 0.5
      if (!t.root.enabled) return
      const w = g.x1 - g.x0
      t.root.getTransform().setLocalPosition(new vec3((g.x0 + g.x1) / 2, g.y, Z_GUIDE))
      t.span.getTransform().setLocalScale(new vec3(w, 0.4, 1))
      t.endL.getTransform().setLocalPosition(new vec3(-w / 2 + 0.2, 0, 0))
      t.endR.getTransform().setLocalPosition(new vec3(w / 2 - 0.2, 0, 0))
      setColor(t.mat, g.equal ? C.green : C.guide)
    })
    this.applyGuideAlpha()
  }

  private applyGuideAlpha(): void {
    const a = this.guideAlpha
    setAlpha(this.levelMat, (this.isLevelGuideGreen() ? 1 : C.guide.w) * a)
    for (const t of this.ticks) {
      const c = getColor(t.mat)
      setAlpha(t.mat, (c.y > 0.9 && c.x < 0.5 ? 1 : C.guide.w) * a)
    }
  }

  // ─── Hang: frame looks, nail marker ───────────────────────────────────────
  private refreshFrames(): void {
    const active = this.getActiveFrameIndex()
    for (const f of this.frames) {
      let outline = C.idle
      let fill = C.clear
      if (this.state === "arrange" && f.hovered) {
        outline = C.hover
        fill = new vec4(1, 0.93, 0.55, 0.08)
      } else if (this.state === "hang" || this.state === "done") {
        if (this.hung[f.index]) {
          outline = C.hung
          fill = C.hungFill
        } else if (f.index === active) {
          outline = C.active
          fill = C.activeFill
        } else {
          outline = C.dimmed // 40% in Hang mode
        }
      }
      setColor(f.outlineMat, outline)
      setColor(f.fillMat, fill)
      f.check.enabled = this.hung[f.index] === true
    }
  }

  private refreshNail(): void {
    if (!this.nailRoot) return
    const i = this.getActiveFrameIndex()
    this.nailRoot.enabled = i >= 0
    if (i < 0) return
    const f = this.frames[i]
    const y = nailHeight(f.center.y, f.spec.h, this.drop)
    this.nailRoot.getTransform().setLocalPosition(new vec3(f.center.x, y, Z_NAIL))
    this.nailLabel.text = `Nail: ${formatCm(y)} cm from floor`
    // Dashes: 4 cm on, 3 cm off, from the floor (local -y) up to just below the ring.
    const top = -3.4
    let d = 0
    for (const dash of this.tapeDashes) {
      const y0 = -y + d * 7
      const y1 = Math.min(y0 + 4, top)
      dash.enabled = y1 - y0 > 0.3
      if (dash.enabled) {
        dash.getTransform().setLocalPosition(new vec3(0, (y0 + y1) / 2, 0))
        dash.getTransform().setLocalScale(new vec3(0.4, y1 - y0, 1))
      }
      d += 1
    }
  }

  private placeDoneCard(): void {
    const top = Math.max(...this.frames.map((f) => f.center.y + f.spec.h / 2))
    const y = Math.min(WALL_H - 23, top + 26)
    this.doneCard.getTransform().setLocalPosition(new vec3(0, y, Z_CARD))
  }

  // ─── Per-frame ────────────────────────────────────────────────────────────
  private onUpdate(dt: number): void {
    this.clock += dt
    this.dock.update(dt)

    if (this.guideTimer >= 0 && this.dragging < 0) {
      this.guideTimer -= dt
      if (this.guideTimer < 0) {
        this.guideAlpha = Math.max(0, this.guideAlpha - dt / GUIDE_FADE_S)
        this.guideTimer = this.guideAlpha > 0 ? 0 : -1
        if (this.guideAlpha <= 0) this.guidesRoot.enabled = false
      }
      this.applyGuideAlpha()
    }

    if (this.state === "hang") this.updateArrow()
  }

  /** Point at the nail spot when it is outside the view; chime once when it first goes out. */
  private updateArrow(): void {
    const target = this.nailRoot.getTransform().getWorldPosition()
    if (this.cam.isSphereVisible(target, 3)) {
      this.hideArrow()
      return
    }
    const p = this.camObj.getTransform().getInvertedWorldTransform().multiplyPoint(target)
    let dx = p.x
    let dy = p.y
    if (p.z > 0 && Math.abs(dx) < 1 && Math.abs(dy) < 1) dx = 1 // straight behind: point sideways
    const len = Math.sqrt(dx * dx + dy * dy) || 1
    dx /= len
    dy /= len
    const halfH = ARROW_DIST * Math.tan(this.cam.fov / 2) * 0.72
    const halfW = halfH * this.cam.aspect
    const s = 1 / Math.sqrt((dx / halfW) * (dx / halfW) + (dy / halfH) * (dy / halfH))
    const t = this.arrow.getTransform()
    t.setLocalPosition(new vec3(dx * s, dy * s, -ARROW_DIST))
    t.setLocalRotation(quat.fromEulerAngles(0, 0, Math.atan2(dy, dx)))
    if (!this.arrow.enabled) {
      this.arrow.enabled = true
      if (!this.arrowShown && this.clock - this.lastPing > PING_COOLDOWN_S) {
        this.play("ping")
        this.attentionCount += 1
        this.lastPing = this.clock
      }
      this.arrowShown = true
    }
  }

  private hideArrow(): void {
    if (this.arrow) this.arrow.enabled = false
  }

  // ─── Helpers ──────────────────────────────────────────────────────────────
  private addSfx(key: string, track: AudioTrackAsset): void {
    const a = this.getSceneObject().createComponent("Component.AudioComponent") as AudioComponent
    a.audioTrack = track
    a.volume = 0.8
    this.sfx[key] = a
  }

  private play(key: string): void {
    const a = this.sfx[key]
    if (!a) return
    if (a.isPlaying()) a.stop(false)
    a.play(1)
  }

  private findCamera(): SceneObject {
    const n = global.scene.getRootObjectsCount()
    for (let i = 0; i < n; i++) {
      const found = this.findCameraIn(global.scene.getRootObject(i))
      if (found) return found
    }
    throw new Error("HangRight: no Camera in the scene")
  }

  private findCameraIn(so: SceneObject): SceneObject | null {
    if (so.getComponent("Component.Camera")) return so
    for (let i = 0; i < so.getChildrenCount(); i++) {
      const f = this.findCameraIn(so.getChild(i))
      if (f) return f
    }
    return null
  }
}

function formatCm(v: number): string {
  const r = Math.round(v * 2) / 2
  return Math.abs(r - Math.round(r)) < 0.01 ? `${Math.round(r)}` : r.toFixed(1)
}
