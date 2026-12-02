// GalleryExtras.ts — Version 2 pieces that sit around the gallery:
//  * SofaGuide: a real-size STAND-IN sofa against the wall plus the
//    "hang 20-25 cm above furniture" band, green when the lowest frame is in it.
//  * ART: bright sample prints for "Preview art" (light, colourful — black
//    would vanish on the additive display).
//  * SparkleBurst: a tiny celebratory burst of light marks.
// All coordinates are wall-local cm (x along the wall, y above the floor,
// z out from the wall toward the user).

import {SOFA, SOFA_BAND} from "./GalleryMath"
import {bar, getUnitQuad, makeMat, obj, setAlpha, setColor, text} from "./ShapeKit"

// ─── Art ────────────────────────────────────────────────────────────────────
// Generated locally (Lens Studio was signed out, so CLAD's Snap text-to-image
// returned not_signed_in); swap these files for Snap-generated prints any time.
export const ART: Texture[] = [
  requireAsset("../../GeneratedImages/Art_Sunrise.png") as Texture,
  requireAsset("../../GeneratedImages/Art_Bauhaus.png") as Texture,
  requireAsset("../../GeneratedImages/Art_Botanic.png") as Texture,
  requireAsset("../../GeneratedImages/Art_Arches.png") as Texture,
  requireAsset("../../GeneratedImages/Art_Waves.png") as Texture,
  requireAsset("../../GeneratedImages/Art_Confetti.png") as Texture,
  requireAsset("../../GeneratedImages/Art_Peaks.png") as Texture,
  requireAsset("../../GeneratedImages/Art_Citrus.png") as Texture,
]
const ART_MAT = requireAsset("../../Materials/HR_ArtUnlit.mat") as Material

export function makeArtMat(): Material {
  const m = ART_MAT.clone()
  m.mainPass.baseColor = new vec4(1, 1, 1, 1)
  return m
}

/** Frame i's print for a given deal; stepping by 3 (coprime with 8) keeps up to 8 frames unique. */
export function artFor(deal: number, i: number): Texture {
  return ART[(((deal + i * 3) % ART.length) + ART.length) % ART.length]
}

// ─── Sofa guide ─────────────────────────────────────────────────────────────
const SOFA_TOP = new vec4(0.74, 0.88, 0.84, 1)
const SOFA_FRONT = new vec4(0.56, 0.74, 0.72, 1)
const SOFA_SIDE = new vec4(0.46, 0.64, 0.64, 1)
const BAND_IDLE = new vec4(1, 1, 1, 0.22)
const BAND_GREEN = new vec4(0.3, 1, 0.42, 0.45)
const EDGE_IDLE = new vec4(1, 1, 1, 0.8)
const EDGE_GREEN = new vec4(0.3, 1, 0.42, 1)

export class SofaGuide {
  readonly root: SceneObject
  readonly sofa: SceneObject
  readonly band: SceneObject
  private bandMat: Material
  private edgeMat: Material
  private label: Text
  private green = false

  constructor(wall: SceneObject, zGuide: number) {
    this.root = obj(wall, "SofaGuide")
    // Named so it is obvious this is not real furniture detection.
    this.sofa = obj(this.root, "StandInSofa")
    const top = makeMat(SOFA_TOP)
    const front = makeMat(SOFA_FRONT)
    const side = makeMat(SOFA_SIDE)
    // The preview's simulated room has its own furniture right where this
    // stand-in sits and would hide it, so the sofa is drawn without depth
    // testing, in painter's order: sides, then tops, then fronts.
    for (const m of [top, front, side]) {
      m.mainPass.depthTest = false
      m.mainPass.depthWrite = false
    }
    const W = SOFA.w / 2
    const A = SOFA.arm
    // Seat block, back, two arms — real size, against the wall (z = 0).
    this.box("Seat", -W + A, W - A, 0, SOFA.seat, 0, SOFA.depth, top, front, side)
    this.box("Back", -W + A, W - A, SOFA.seat, SOFA.back, 0, SOFA.backDepth, top, front, side)
    this.box("ArmL", -W, -W + A, 0, SOFA.armH, 0, SOFA.depth, top, front, side)
    this.box("ArmR", W - A, W, 0, SOFA.armH, 0, SOFA.depth, top, front, side)
    text(this.sofa, "SofaCaption", "STAND-IN SOFA · 200 cm", 52, 120, HorizontalAlignment.Center,
      new vec4(1, 1, 1, 0.9), new vec3(0, SOFA.seat * 0.5, SOFA.depth + 0.3), 600, 9)
      .depthTest = false

    // Guide band 20-25 cm above the sofa back, drawn on the wall.
    this.band = obj(this.root, "SofaBand", new vec3(0, 0, zGuide))
    this.bandMat = makeMat(BAND_IDLE)
    this.edgeMat = makeMat(EDGE_IDLE)
    const mid = (SOFA_BAND.lo + SOFA_BAND.hi) / 2
    bar(this.band, "BandFill", 0, mid, SOFA.w, SOFA_BAND.hi - SOFA_BAND.lo, 0, this.bandMat, 5)
    bar(this.band, "BandLow", 0, SOFA_BAND.lo, SOFA.w, 0.4, 0.05, this.edgeMat, 5)
    bar(this.band, "BandHigh", 0, SOFA_BAND.hi, SOFA.w, 0.4, 0.05, this.edgeMat, 5)
    this.label = text(this.band, "BandLabel", "lowest frame 20–25 cm above the sofa", 40, 90,
      HorizontalAlignment.Left, new vec4(1, 1, 1, 0.85), new vec3(-SOFA.w / 2, SOFA_BAND.lo - 3.2, 0.1), 600, 9)
    this.root.enabled = false
  }

  setVisible(on: boolean): void {
    this.root.enabled = on
  }

  isVisible(): boolean {
    return this.root.enabled
  }

  setGreen(on: boolean): void {
    this.green = on
    setColor(this.bandMat, on ? BAND_GREEN : BAND_IDLE)
    setColor(this.edgeMat, on ? EDGE_GREEN : EDGE_IDLE)
    this.label.textFill.color = on ? new vec4(0.55, 1, 0.6, 1) : new vec4(1, 1, 1, 0.85)
  }

  isGreen(): boolean {
    return this.green
  }

  /** An axis-aligned box as four visible faces (front, top, left, right). */
  private box(name: string, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number,
      top: Material, front: Material, side: Material): void {
    const b = obj(this.sofa, name)
    const cx = (x0 + x1) / 2
    const cy = (y0 + y1) / 2
    const cz = (z0 + z1) / 2
    // Deeper boxes draw later (the seat and arms in front of the back).
    const o = 1 + (z1 > 50 ? 3 : 0)
    this.face(b, "Left", new vec3(x0, cy, cz), new vec3(z1 - z0, y1 - y0, 1),
      quat.fromEulerAngles(0, -Math.PI / 2, 0), side, o)
    this.face(b, "Right", new vec3(x1, cy, cz), new vec3(z1 - z0, y1 - y0, 1),
      quat.fromEulerAngles(0, Math.PI / 2, 0), side, o)
    this.face(b, "Top", new vec3(cx, y1, cz), new vec3(x1 - x0, z1 - z0, 1),
      quat.fromEulerAngles(-Math.PI / 2, 0, 0), top, o + 1)
    this.face(b, "Front", new vec3(cx, cy, z1), new vec3(x1 - x0, y1 - y0, 1), quat.quatIdentity(), front, o + 2)
  }

  private face(parent: SceneObject, name: string, pos: vec3, scale: vec3, rot: quat, mat: Material,
      order: number): void {
    const so = obj(parent, name, pos)
    const t = so.getTransform()
    t.setLocalRotation(rot)
    t.setLocalScale(scale)
    const rmv = so.createComponent("Component.RenderMeshVisual") as RenderMeshVisual
    rmv.mesh = getUnitQuad()
    rmv.mainMaterial = mat
    rmv.setRenderOrder(order)
  }
}

// ─── Sparkle ────────────────────────────────────────────────────────────────
type Spark = {so: SceneObject; dir: vec2; spin: number}

/** A short burst of little light diamonds that fly out and fade. */
export class SparkleBurst {
  private root: SceneObject
  private sparks: Spark[] = []
  private mat: Material
  private t = -1
  private readonly dur = 0.7

  constructor(parent: SceneObject, name: string, color: vec4, count = 12) {
    this.root = obj(parent, name)
    this.mat = makeMat(color)
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + (i % 2) * 0.25
      const so = bar(this.root, `Spark_${i}`, 0, 0, 1.2, 1.2, 0, this.mat, 9)
      so.getTransform().setLocalRotation(quat.fromEulerAngles(0, 0, Math.PI / 4))
      this.sparks.push({so, dir: new vec2(Math.cos(a), Math.sin(a)).uniformScale(i % 2 ? 9 : 13), spin: a})
    }
    this.root.enabled = false
  }

  fire(at: vec3): void {
    this.root.getTransform().setLocalPosition(at)
    this.root.enabled = true
    this.t = 0
  }

  update(dt: number): void {
    if (this.t < 0) return
    this.t += dt
    const k = Math.min(1, this.t / this.dur)
    const ease = 1 - (1 - k) * (1 - k)
    for (const s of this.sparks) {
      s.so.getTransform().setLocalPosition(new vec3(s.dir.x * ease, s.dir.y * ease, 0))
      const sz = 1.2 * (1 - k * 0.6)
      s.so.getTransform().setLocalScale(new vec3(sz, sz, 1))
    }
    setAlpha(this.mat, 1 - k)
    if (k >= 1) {
      this.t = -1
      this.root.enabled = false
    }
  }
}
