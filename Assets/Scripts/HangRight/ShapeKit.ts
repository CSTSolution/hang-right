// ShapeKit.ts — tiny drawing kit for flat, real-size marks on a wall.
// Everything is built from one unit quad (scaled per bar), a ring and a
// triangle, all sharing one transparent Unlit material that is cloned per
// colour group so a whole outline can change colour or fade in one write.
//
// ADDITIVE display: black is transparent. Every colour here is light or
// saturated so it reads on glasses; "dim" means lower alpha, never darker.

const BASE_MAT = requireAsset("../../Materials/HR_Unlit.mat") as Material

let unitQuad: RenderMesh | null = null
let unitTri: RenderMesh | null = null

function newBuilder(): MeshBuilder {
  const b = new MeshBuilder([
    {name: "position", components: 3},
    {name: "normal", components: 3, normalized: true},
    {name: "texture0", components: 2},
  ])
  b.topology = MeshTopology.Triangles
  b.indexType = MeshIndexType.UInt16
  return b
}

/** 1 x 1 cm quad in the XY plane, centred, facing +Z (toward the viewer). */
export function getUnitQuad(): RenderMesh {
  if (unitQuad) return unitQuad
  const b = newBuilder()
  b.appendVerticesInterleaved([
    -0.5, -0.5, 0, 0, 0, 1, 0, 0,
    0.5, -0.5, 0, 0, 0, 1, 1, 0,
    0.5, 0.5, 0, 0, 0, 1, 1, 1,
    -0.5, 0.5, 0, 0, 0, 1, 0, 1,
  ])
  b.appendIndices([0, 1, 2, 0, 2, 3])
  b.updateMesh()
  unitQuad = b.getMesh()
  return unitQuad
}

/** Unit triangle pointing along +X (tip at x = 0.5), for arrows. */
export function getUnitTriangle(): RenderMesh {
  if (unitTri) return unitTri
  const b = newBuilder()
  b.appendVerticesInterleaved([
    0.5, 0, 0, 0, 0, 1, 1, 0.5,
    -0.5, 0.5, 0, 0, 0, 1, 0, 1,
    -0.5, -0.5, 0, 0, 0, 1, 0, 0,
  ])
  b.appendIndices([0, 1, 2])
  b.updateMesh()
  unitTri = b.getMesh()
  return unitTri
}

/** A flat ring (annulus) mesh in the XY plane. */
export function makeRingMesh(radius: number, thickness: number, segments = 48): RenderMesh {
  const b = newBuilder()
  const r0 = radius - thickness / 2
  const r1 = radius + thickness / 2
  const data: number[] = []
  const idx: number[] = []
  for (let i = 0; i <= segments; i++) {
    const a = (i / segments) * Math.PI * 2
    const c = Math.cos(a)
    const s = Math.sin(a)
    data.push(c * r0, s * r0, 0, 0, 0, 1, i / segments, 0)
    data.push(c * r1, s * r1, 0, 0, 0, 1, i / segments, 1)
    if (i < segments) {
      const v = i * 2
      idx.push(v, v + 1, v + 3, v, v + 3, v + 2)
    }
  }
  b.appendVerticesInterleaved(data)
  b.appendIndices(idx)
  b.updateMesh()
  return b.getMesh()
}

/** Clone the shared transparent material with its own colour. */
export function makeMat(color: vec4): Material {
  const m = BASE_MAT.clone()
  m.mainPass.baseColor = color
  return m
}

export function setAlpha(m: Material, a: number): void {
  const c = m.mainPass.baseColor as vec4
  m.mainPass.baseColor = new vec4(c.x, c.y, c.z, a)
}

export function setColor(m: Material, c: vec4): void {
  m.mainPass.baseColor = c
}

export function getColor(m: Material): vec4 {
  return m.mainPass.baseColor as vec4
}

export function obj(parent: SceneObject | null, name: string, pos?: vec3): SceneObject {
  const so = global.scene.createSceneObject(name)
  if (parent) so.setParent(parent)
  if (pos) so.getTransform().setLocalPosition(pos)
  return so
}

/** A w x h bar centred at (cx, cy), lifted z cm off its parent's surface. */
export function bar(parent: SceneObject, name: string, cx: number, cy: number, w: number, h: number,
    z: number, mat: Material, order: number): SceneObject {
  const so = obj(parent, name, new vec3(cx, cy, z))
  so.getTransform().setLocalScale(new vec3(w, h, 1))
  const rmv = so.createComponent("Component.RenderMeshVisual") as RenderMeshVisual
  rmv.mesh = getUnitQuad()
  rmv.mainMaterial = mat
  rmv.setRenderOrder(order)
  return so
}

/** Rectangle outline whose OUTER edge is exactly w x h, line `line` cm wide. */
export function rectOutline(parent: SceneObject, name: string, w: number, h: number, line: number,
    z: number, mat: Material, order: number): SceneObject {
  const root = obj(parent, name, new vec3(0, 0, z))
  bar(root, "Top", 0, h / 2 - line / 2, w, line, 0, mat, order)
  bar(root, "Bottom", 0, -h / 2 + line / 2, w, line, 0, mat, order)
  bar(root, "Left", -w / 2 + line / 2, 0, line, h - 2 * line, 0, mat, order)
  bar(root, "Right", w / 2 - line / 2, 0, line, h - 2 * line, 0, mat, order)
  return root
}

export function meshObj(parent: SceneObject, name: string, mesh: RenderMesh, pos: vec3, scale: vec3,
    mat: Material, order: number): SceneObject {
  const so = obj(parent, name, pos)
  so.getTransform().setLocalScale(scale)
  const rmv = so.createComponent("Component.RenderMeshVisual") as RenderMeshVisual
  rmv.mesh = mesh
  rmv.mainMaterial = mat
  rmv.setRenderOrder(order)
  return so
}

/** A check mark (two bars) about `size` cm wide, centred on the parent. */
export function checkMark(parent: SceneObject, name: string, size: number, line: number, z: number,
    mat: Material, order: number): SceneObject {
  const root = obj(parent, name, new vec3(0, 0, z))
  const short = bar(root, "Short", -size * 0.22, -size * 0.12, size * 0.42, line, 0, mat, order)
  short.getTransform().setLocalRotation(quat.fromEulerAngles(0, 0, -Math.PI / 4))
  const long = bar(root, "Long", size * 0.14, size * 0.05, size * 0.75, line, 0, mat, order)
  long.getTransform().setLocalRotation(quat.fromEulerAngles(0, 0, Math.PI / 3.2))
  return root
}

// ─── Text ───────────────────────────────────────────────────────────────────
// Text size is em-height calibrated for ~110 cm (the Specs focal plane):
// size 48 is about 3 cm tall. A rect must be tall enough for its glyphs.
const GLYPH_CM_PER_SIZE = 3.0 / 48

export function text(parent: SceneObject, name: string, s: string, size: number, w: number,
    align: HorizontalAlignment, color: vec4, pos: vec3, weight = 600, order = 0): Text {
  const host = obj(parent, name, pos)
  const t = host.createComponent("Component.Text") as Text
  t.text = s
  t.depthTest = true
  t.size = size
  t.weight = weight
  const h = size * GLYPH_CM_PER_SIZE * 1.3
  t.layoutRect = Rect.create(align === HorizontalAlignment.Left ? 0 : -w / 2,
    align === HorizontalAlignment.Left ? w : w / 2, -h / 2, h / 2)
  t.horizontalOverflow = HorizontalOverflow.Overflow
  t.horizontalAlignment = align
  t.verticalAlignment = VerticalAlignment.Center
  t.textFill.mode = TextFillMode.Solid
  t.textFill.color = color
  t.setRenderOrder(order)
  return t
}
