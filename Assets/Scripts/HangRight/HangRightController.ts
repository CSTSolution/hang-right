// HangRightController.ts — Hang Right, a gallery-wall coach for Specs.
//
// Flow: Start ("Wall found") -> Arrange (drag real-size outlines on the wall,
// snap level / equal gaps) -> Hang (orange nail crosshair + "Nail: N cm from
// floor" for one frame at a time, "Hung it" to advance) -> Done card.
//
// v2 extras (v1 stays the default): layout presets (Row / Grid / Salon), a
// frame tray (add / remove, up to six), art preview + shuffle, a stand-in sofa
// with the 20-25 cm guide band, and a gallery-opening celebration.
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
  FrameSpec,
  GapInfo,
  MAX_FRAMES,
  PresetName,
  SOFA_BAND,
  WALL_DIST,
  WALL_H,
  WALL_W,
  besideGallery,
  clampToWall,
  computeGaps,
  inSofaBand,
  isLevel,
  lowestBottom,
  nailHeight,
  presetLayout,
  snapFrame,
} from "./GalleryMath"
import {SofaGuide, SparkleBurst, artFor, makeArtMat} from "./GalleryExtras"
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
const SNAP_CLICK = requireAsset("../../GeneratedSFX/SnapClick.wav") as AudioTrackAsset
const SPARKLE_SFX = requireAsset("../../GeneratedSFX/HangSparkle.wav") as AudioTrackAsset
const FANFARE = requireAsset("../../GeneratedSFX/GalleryFanfare.wav") as AudioTrackAsset

// The preview's tracking origin is the user's eyes; the floor sits this far
// below. (On glasses this comes from world query's floor plane.)
const EYE_HEIGHT_CM = 160

// Layers in front of the wall surface (cm) and their render order.
const Z_FRAME = 0.4
const Z_GUIDE = 0.8
const Z_NAIL = 1.2
const Z_CARD = 1.6
const ORDER = {wall: 0, art: 1, fill: 2, outline: 3, check: 4, guide: 5, tape: 6, nail: 7, text: 8, arrow: 20}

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
  selected: new vec4(1, 0.78, 0.35, 1),
  wallWarm: new vec4(1, 0.86, 0.64, 0.55),
  glow: new vec4(1, 0.84, 0.32, 1),
  glowFill: new vec4(1, 0.86, 0.5, 0.42),
  sparkle: new vec4(1, 0.95, 0.6, 1),
}

const GUIDE_HOLD_S = 1.0 // guides fade 1 s after release
const GUIDE_FADE_S = 0.4
const ARROW_DIST = 70 // cm in front of the eyes
const PING_COOLDOWN_S = 3
const GLIDE_S = 0.5 // preset glide
const DROP_S = 0.4 // a new frame drops onto the wall
const BOUNCE_S = 0.6 // settle-bounce after "Hung it"
const GLOW_START_S = 0.4 // gallery opening: first frame glows
const GLOW_STEP_S = 0.35 // ... then one by one
const WALL_WARM_S = 1.2

export type HangState = "start" | "arrange" | "hang" | "done"

type FrameView = {
  index: number
  spec: FrameSpec
  root: SceneObject
  interactable: Interactable
  outlineMat: Material
  fillMat: Material
  check: SceneObject
  art: SceneObject
  artMat: Material
  artTex: Texture | null
  sizeLabel: SceneObject
  center: vec2
  raw: vec2
  hovered: boolean
  bounceT: number // < 0 when idle
  glow: boolean
}

type Tween = {view: FrameView; from: vec2; to: vec2; t: number; dur: number}

type TickView = {root: SceneObject; mat: Material; span: SceneObject; endL: SceneObject; endR: SceneObject}

@component
export class HangRightController extends BaseScriptComponent {
  // ─── Public state (read by LEAF scenarios) ────────────────────────────────
  chimeCount = 0
  attentionCount = 0
  levelSnapped = false
  gapSnapped = false
  sparkleCount = 0
  glowCount = 0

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

  // v2
  private framesRoot!: SceneObject
  private wallMat!: Material
  private preset: PresetName = "row"
  private selected = -1
  private artOn = false
  private artDeal = 0
  private sofa!: SofaGuide
  private tweens: Tween[] = []
  private nailSparkle!: SparkleBurst
  private glowSparkles: SparkleBurst[] = []
  private celebrateT = -1
  private doneTitle!: Text
  private doneDetail!: Text

  onAwake(): void {
    // Theme first: UIKit components read it while building their visuals.
    ThemeService.getInstance().setTheme(System3)

    this.camObj = this.findCamera()
    this.cam = this.camObj.getComponent("Component.Camera") as Camera

    this.addSfx("hung", HUNG_CHIME)
    this.addSfx("ping", ATTENTION_PING)
    this.addSfx("snap", SNAP_CLICK)
    this.addSfx("sparkle", SPARKLE_SFX)
    this.addSfx("fanfare", FANFARE)

    this.dock = new ControlDock(this.getSceneObject(), this.camObj)
    this.dock.onWallFound = () => this.placeWall()
    this.dock.onStartHanging = () => this.startHanging()
    this.dock.onHungIt = () => this.hungIt()
    this.dock.onBack = () => this.back()
    this.dock.onEditLayout = () => this.editLayout()
    this.dock.onDropChange = (cm) => this.setDrop(cm)
    this.dock.onPreset = (name) => this.applyPreset(name)
    this.dock.onAddFrame = (spec) => this.addFrame(spec)
    this.dock.onRemoveFrame = () => this.removeFrame()
    this.dock.onToggleArt = () => this.setArt(!this.artOn)
    this.dock.onShuffleArt = () => this.shuffleArt()
    this.dock.onToggleSofa = () => this.setSofa(!this.sofa.isVisible())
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
  // v2 accessors
  getPreset(): PresetName {
    return this.preset
  }
  isGliding(): boolean {
    return this.tweens.length > 0
  }
  getSelectedIndex(): number {
    return this.selected
  }
  isArtOn(): boolean {
    return this.artOn
  }
  isArtVisible(i: number): boolean {
    return this.frames[i].art.enabled && this.frames[i].art.isEnabledInHierarchy
  }
  getArtName(i: number): string {
    const t = this.frames[i].artTex
    return t ? t.name : ""
  }
  isSofaOn(): boolean {
    return this.sofa !== undefined && this.sofa.isVisible()
  }
  isSofaBandGreen(): boolean {
    return this.sofa !== undefined && this.sofa.isGreen()
  }
  getSofaBand(): vec2 {
    return new vec2(SOFA_BAND.lo, SOFA_BAND.hi)
  }
  getLowestFrameBottom(): number {
    return lowestBottom(this.frames.map((f) => f.center), this.frames.map((f) => f.spec))
  }
  getDoneTitle(): string {
    return this.doneTitle ? this.doneTitle.text : ""
  }
  getDoneDetail(): string {
    return this.doneDetail ? this.doneDetail.text : ""
  }
  isCelebrating(): boolean {
    return this.celebrateT >= 0
  }
  getWallColor(): vec4 {
    return getColor(this.wallMat)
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
        this.dock.setStatus("Your gallery is open", this.doneSummary())
        break
    }
    for (const f of this.frames) f.interactable.enabled = s === "arrange"
    this.dock.setFrameCount(this.frames.length)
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
    const f = this.frames[this.order[this.step]]
    this.hung[f.index] = true
    this.play("hung")
    this.chimeCount += 1
    // A little celebration for every frame: sparkle at the nail + settle-bounce.
    this.nailSparkle.fire(new vec3(f.center.x, nailHeight(f.center.y, f.spec.h, this.drop), Z_NAIL + 0.3))
    this.play("sparkle")
    this.sparkleCount += 1
    f.bounceT = 0
    this.step += 1
    this.arrowShown = false
    if (this.step >= this.frames.length) {
      this.doneText.text = this.doneSummary()
      this.doneTitle.text = "Wall done"
      this.doneDetail.text = ""
      this.placeDoneCard()
      this.enter("done")
      this.startCelebration()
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
    this.endCelebration()
    this.hung = this.frames.map(() => false)
    this.enter("arrange")
    this.applyPreset(this.preset)
  }

  private setDrop(cm: number): void {
    this.drop = cm
    this.refreshNail()
  }

  private doneSummary(): string {
    const n = this.frames.length
    const done = this.hung.filter((h) => h).length
    return `${done} of ${n} hung · ${this.galleryLevel() ? "level" : "not level"}`
  }

  private galleryLevel(): boolean {
    return isLevel(this.frames.map((f) => f.center), this.frames.map((f) => f.spec))
  }

  // ─── v2: presets, tray, art, sofa ─────────────────────────────────────────
  /** Rebuild the gallery as a preset; frames glide from where they were (~0.5 s). */
  private applyPreset(name: PresetName): void {
    if (this.state !== "arrange" || !this.wallRoot) return
    const p = presetLayout(name)
    const old = this.frames.map((f) => f.center)
    for (const f of this.frames) f.root.destroy()
    this.frames = []
    this.tweens = []
    p.specs.forEach((spec, i) => {
      const v = this.buildFrame(this.framesRoot, spec, i)
      v.center = old[i] ?? new vec2(0, CENTER_LINE_CM)
      this.applyFramePos(v)
      this.frames.push(v)
      this.tweens.push({view: v, from: v.center, to: p.centers[i], t: 0, dur: GLIDE_S})
    })
    this.preset = name
    this.afterFramesChanged()
  }

  private addFrame(spec: FrameSpec): void {
    if (this.state !== "arrange" || this.frames.length >= MAX_FRAMES) return
    const s = {...spec}
    const at = besideGallery(this.frames.map((f) => f.center), this.frames.map((f) => f.spec), s)
    const v = this.buildFrame(this.framesRoot, s, this.frames.length)
    v.center = new vec2(at.x, Math.min(WALL_H - s.h / 2, at.y + 25))
    this.applyFramePos(v)
    this.frames.push(v)
    this.tweens.push({view: v, from: v.center, to: at, t: 0, dur: DROP_S})
    this.selected = v.index
    this.afterFramesChanged()
  }

  private removeFrame(): void {
    if (this.state !== "arrange" || this.frames.length <= 1) return
    const i = this.selected >= 0 && this.selected < this.frames.length ? this.selected : this.frames.length - 1
    const v = this.frames[i]
    this.tweens = this.tweens.filter((t) => t.view !== v)
    v.root.destroy()
    this.frames.splice(i, 1)
    this.frames.forEach((f, k) => {
      f.index = k
      f.root.name = `FrameOutline_${k}`
    })
    this.selected = -1
    this.afterFramesChanged()
  }

  private afterFramesChanged(): void {
    this.hung = this.frames.map(() => false)
    if (this.selected >= this.frames.length) this.selected = -1
    for (const f of this.frames) f.interactable.enabled = this.state === "arrange"
    this.dock.setFrameCount(this.frames.length)
    this.refreshArt()
    this.refreshFrames()
    this.refreshSofa()
  }

  private setArt(on: boolean): void {
    this.artOn = on
    this.dock.setArtOn(on)
    this.refreshArt()
    this.refreshFrames()
  }

  /** Deal a new set: every frame gets a different print than before. */
  private shuffleArt(): void {
    this.artDeal += 1 + Math.floor(Math.random() * 7)
    if (!this.artOn) this.setArt(true)
    else this.refreshArt()
  }

  private refreshArt(): void {
    this.frames.forEach((f, i) => {
      f.artTex = artFor(this.artDeal, i)
      f.artMat.mainPass.baseTex = f.artTex
      f.art.enabled = this.artOn
      f.sizeLabel.enabled = !this.artOn
    })
  }

  private setSofa(on: boolean): void {
    if (!this.sofa) return
    this.sofa.setVisible(on)
    this.dock.setSofaOn(on)
    this.refreshSofa()
  }

  private refreshSofa(): void {
    if (!this.sofa || !this.sofa.isVisible()) return
    this.sofa.setGreen(inSofaBand(this.getLowestFrameBottom()))
  }

  // ─── v2: gallery opening ──────────────────────────────────────────────────
  private startCelebration(): void {
    this.celebrateT = 0
    this.glowCount = 0
    for (const f of this.frames) f.glow = false
    this.play("fanfare")
  }

  private endCelebration(): void {
    this.celebrateT = -1
    for (const f of this.frames) f.glow = false
    if (this.wallMat) setColor(this.wallMat, C.wall)
  }

  private updateCelebration(dt: number): void {
    if (this.celebrateT < 0) return
    this.celebrateT += dt
    const t = this.celebrateT
    // The wall's light warms up.
    const k = Math.min(1, t / WALL_WARM_S)
    setColor(this.wallMat, vec4.lerp(C.wall, C.wallWarm, k * k * (3 - 2 * k)))
    // Frames glow in one by one, left to right, each with a sparkle.
    const order = this.frames.map((f) => f.index).sort((a, b) => this.frames[a].center.x - this.frames[b].center.x)
    while (this.glowCount < order.length && t >= GLOW_START_S + this.glowCount * GLOW_STEP_S) {
      const f = this.frames[order[this.glowCount]]
      f.glow = true
      const sp = this.glowSparkles[this.glowCount % this.glowSparkles.length]
      sp.fire(new vec3(f.center.x, f.center.y + f.spec.h / 2, Z_NAIL + 0.3))
      this.glowCount += 1
      this.refreshFrames()
    }
    const allDone = GLOW_START_S + order.length * GLOW_STEP_S + 0.2
    if (t >= allDone && this.doneTitle.text !== "Your gallery is open") {
      this.doneTitle.text = "Your gallery is open"
      const n = this.frames.length
      this.doneDetail.text = `${n} nail${n === 1 ? "" : "s"} marked · ${this.galleryLevel() ? "all level" : "check level"}`
    }
    if (t >= Math.max(allDone, WALL_WARM_S) + 0.1) this.celebrateT = -1 // stays warm and glowing
  }

  // ─── Building ─────────────────────────────────────────────────────────────
  private buildWall(): void {
    // Named so it is obvious in the hierarchy what to replace with world query.
    const wall = obj(this.getSceneObject(), "StandInWall")
    this.wallRoot = wall
    this.wallMat = makeMat(C.wall)
    bar(wall, "WallSurface", 0, WALL_H / 2, WALL_W, WALL_H, 0, this.wallMat, ORDER.wall)
    rectOutline(wall, "WallEdge", WALL_W, WALL_H, 0.6, 0.05, makeMat(C.wallEdge), ORDER.wall)
      .getTransform().setLocalPosition(new vec3(0, WALL_H / 2, 0.05))
    text(wall, "StandInCaption", "STAND-IN WALL · on glasses, world query finds your real wall + floor", 48, 280,
      HorizontalAlignment.Left, C.caption, new vec3(-WALL_W / 2 + 4, 6, 0.2), 500, ORDER.text)

    this.sofa = new SofaGuide(wall, Z_GUIDE)

    this.framesRoot = obj(wall, "Frames")
    presetLayout("row").specs.forEach((spec, i) => this.frames.push(this.buildFrame(this.framesRoot, spec, i)))
    this.hung = this.frames.map(() => false)

    this.buildGuides(wall)
    this.buildNail(wall)
    this.buildDoneCard(wall)
    this.nailSparkle = new SparkleBurst(wall, "HungSparkle", C.sparkle)
    for (let i = 0; i < MAX_FRAMES; i++) this.glowSparkles.push(new SparkleBurst(wall, `GlowSparkle_${i}`, C.glow, 10))
  }

  private buildFrame(parent: SceneObject, spec: FrameSpec, index: number): FrameView {
    const root = obj(parent, `FrameOutline_${index}`, new vec3(0, CENTER_LINE_CM, Z_FRAME))
    const fillMat = makeMat(C.clear)
    const outlineMat = makeMat(C.idle)
    // Art sits inside a light mat border, like a framed print.
    const artMat = makeArtMat()
    const m = Math.min(spec.w, spec.h) * 0.12
    const art = bar(root, "Art", 0, 0, spec.w - 2 * m, spec.h - 2 * m, 0.02, artMat, ORDER.art)
    art.enabled = false
    bar(root, "Fill", 0, 0, spec.w, spec.h, 0.04, fillMat, ORDER.fill)
    rectOutline(root, "Outline", spec.w, spec.h, 1, 0.06, outlineMat, ORDER.outline)
    const sizeLabel = text(root, "SizeLabel", spec.label, 44, spec.w, HorizontalAlignment.Center, C.caption,
      new vec3(0, -spec.h / 2 + 3.5, 0.1), 500, ORDER.text).getSceneObject()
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
      index, spec, root, interactable: it, outlineMat, fillMat, check, art, artMat, artTex: null, sizeLabel,
      center: new vec2(0, CENTER_LINE_CM), raw: new vec2(0, CENTER_LINE_CM), hovered: false, bounceT: -1, glow: false,
    }
    it.onTriggerStart.add(() => {
      if (this.state !== "arrange") return
      this.selected = view.index
      this.refreshFrames()
    })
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
    for (let i = 0; i + 1 < MAX_FRAMES; i++) {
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
    plate.size = new vec2(96, 46)
    plate.cornerRadius = 3
    plate.backgroundColor = new vec4(0.08, 0.1, 0.12, 0.9)
    const content = obj(card, "Content", new vec3(0, 0, 0.6))
    this.doneTitle = text(content, "DoneTitle", "Wall done", 120, 88, HorizontalAlignment.Center, C.check,
      new vec3(0, 13, 0), 800)
    this.doneText = text(content, "DoneSummary", "", 76, 88, HorizontalAlignment.Center, C.label,
      new vec3(0, 4, 0), 600)
    this.doneDetail = text(content, "DoneDetail", "", 60, 88, HorizontalAlignment.Center, C.caption,
      new vec3(0, -3, 0), 600)
    const host = obj(content, "StartOverButton", new vec3(0, -12.5, 0))
    const b = host.createComponent(Button.getTypeName()) as Button
    b.size = new vec3(34, 8.5, 1)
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
    const centers = presetLayout(this.preset).centers
    this.frames.forEach((f, i) => {
      f.center = centers[i]
      f.raw = centers[i]
      this.applyFramePos(f)
    })
    this.levelSnapped = false
    this.gapSnapped = false
    setColor(this.levelMat, C.guide)
    this.refreshSofa()
  }

  private applyFramePos(f: FrameView): void {
    let dy = 0
    let s = 1
    if (f.bounceT >= 0) {
      // Settle-bounce: a small dip and a soft overshoot that dies away.
      const t = f.bounceT
      const env = Math.exp(-6 * t)
      dy = -0.9 * Math.sin(11 * t) * env
      s = 1 + 0.045 * Math.sin(13 * t) * env
    }
    const tr = f.root.getTransform()
    tr.setLocalPosition(new vec3(f.center.x, f.center.y + dy, Z_FRAME))
    tr.setLocalScale(new vec3(s, s, 1))
  }

  private beginDrag(f: FrameView, e: DragInteractorEvent): void {
    if (this.state !== "arrange") return
    this.tweens = this.tweens.filter((t) => t.view !== f)
    this.dragging = f.index
    this.selected = f.index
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
    this.refreshSofa()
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
      let art = 1
      if (this.state === "arrange" && f.hovered) {
        outline = C.hover
        fill = new vec4(1, 0.93, 0.55, 0.08)
      } else if (this.state === "arrange" && f.index === this.selected && this.frames.length > 1) {
        outline = C.selected
      } else if (this.state === "hang" || this.state === "done") {
        if (f.glow) {
          outline = C.glow
          fill = this.artOn ? new vec4(1, 0.86, 0.5, 0.12) : C.glowFill
        } else if (this.hung[f.index]) {
          outline = C.hung
          fill = this.artOn ? C.clear : C.hungFill
        } else if (f.index === active) {
          outline = C.active
          fill = C.activeFill
        } else {
          outline = C.dimmed // 40% in Hang mode
          art = 0.45
        }
      }
      setColor(f.outlineMat, outline)
      setColor(f.fillMat, fill)
      setAlpha(f.artMat, art)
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
    this.updateTweens(dt)
    this.updateCelebration(dt)
    if (this.nailSparkle) {
      this.nailSparkle.update(dt)
      for (const sp of this.glowSparkles) sp.update(dt)
    }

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

  private updateTweens(dt: number): void {
    if (this.tweens.length > 0) {
      for (const tw of this.tweens) {
        tw.t = Math.min(tw.dur, tw.t + dt)
        const k = tw.t / tw.dur
        const e = k * k * (3 - 2 * k) // ease in-out
        tw.view.center = new vec2(tw.from.x + (tw.to.x - tw.from.x) * e, tw.from.y + (tw.to.y - tw.from.y) * e)
        tw.view.raw = tw.view.center
        this.applyFramePos(tw.view)
      }
      this.tweens = this.tweens.filter((tw) => tw.t < tw.dur)
      this.refreshSofa()
    }
    for (const f of this.frames) {
      if (f.bounceT < 0) continue
      f.bounceT += dt
      if (f.bounceT >= BOUNCE_S) f.bounceT = -1
      this.applyFramePos(f)
    }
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
