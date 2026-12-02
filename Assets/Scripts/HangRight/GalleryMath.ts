// GalleryMath.ts — the pure geometry behind Hang Right. No scene objects here,
// only numbers, so the layout, snapping and nail rules are easy to read and test.
//
// Coordinates are WALL-LOCAL centimetres: x runs along the wall (0 = wall centre),
// y is height above the floor. A frame is described by its centre.

export type FrameSpec = {
  label: string
  w: number // cm
  h: number // cm
}

// Stand-in wall (replaced by world-query wall + floor detection on real glasses).
export const WALL_W = 300
export const WALL_H = 260
export const WALL_DIST = 120 // cm in front of the user

// Gallery rules (design brief defaults).
export const CENTER_LINE_CM = 145 // common gallery hanging height
export const START_GAP_CM = 8
export const SNAP_CM = 2
export const EQUAL_GAP_TOLERANCE_CM = 0.25
export const DEFAULT_DROP_CM = 5
export const MAX_DROP_CM = 15

// Starting set, left to right: two 30 x 40 cm frames either side of a 50 x 70 cm one.
export const FRAME_SPECS: FrameSpec[] = [
  {label: "30 × 40 cm", w: 30, h: 40},
  {label: "50 × 70 cm", w: 50, h: 70},
  {label: "30 × 40 cm", w: 30, h: 40},
]

/** Centres for the starting layout: frames side by side with equal gaps, centred on the wall. */
export function defaultLayout(specs: FrameSpec[], gap = START_GAP_CM, centerY = CENTER_LINE_CM): vec2[] {
  const total = specs.reduce((s, f) => s + f.w, 0) + gap * (specs.length - 1)
  let x = -total / 2
  return specs.map((f) => {
    const c = new vec2(x + f.w / 2, centerY)
    x += f.w + gap
    return c
  })
}

/** Nail point = top centre of the frame minus the hanger drop. Returns height above floor. */
export function nailHeight(centerY: number, frameH: number, dropCm: number): number {
  return centerY + frameH / 2 - dropCm
}

/** Keep a frame fully on the wall. */
export function clampToWall(c: vec2, f: FrameSpec): vec2 {
  const x = Math.max(-WALL_W / 2 + f.w / 2, Math.min(WALL_W / 2 - f.w / 2, c.x))
  const y = Math.max(f.h / 2, Math.min(WALL_H - f.h / 2, c.y))
  return new vec2(x, y)
}

export type GapInfo = {
  left: number // index of the left frame
  right: number // index of the right frame
  x0: number // left frame's right edge
  x1: number // right frame's left edge
  y: number // height to draw the spacing guide at
  gap: number // cm
  equal: boolean // matches another gap in the gallery
}

export type SnapResult = {
  pos: vec2
  levelSnapped: boolean
  gapSnapped: boolean
  gaps: GapInfo[]
}

function gapBetween(a: vec2, fa: FrameSpec, b: vec2, fb: FrameSpec): number {
  return b.x - fb.w / 2 - (a.x + fa.w / 2)
}

/** Adjacent gaps, left to right, with the "equal" flag set when a gap matches another. */
export function computeGaps(centers: vec2[], specs: FrameSpec[]): GapInfo[] {
  const order = centers.map((_, i) => i).sort((a, b) => centers[a].x - centers[b].x)
  const gaps: GapInfo[] = []
  for (let k = 0; k + 1 < order.length; k++) {
    const l = order[k]
    const r = order[k + 1]
    gaps.push({
      left: l,
      right: r,
      x0: centers[l].x + specs[l].w / 2,
      x1: centers[r].x - specs[r].w / 2,
      y: (centers[l].y + centers[r].y) / 2,
      gap: gapBetween(centers[l], specs[l], centers[r], specs[r]),
      equal: false,
    })
  }
  for (let i = 0; i < gaps.length; i++) {
    for (let j = 0; j < gaps.length; j++) {
      if (i !== j && Math.abs(gaps[i].gap - gaps[j].gap) <= EQUAL_GAP_TOLERANCE_CM) gaps[i].equal = true
    }
  }
  return gaps
}

/**
 * Snap a dragged frame. `raw` is where the hand puts the centre; the result is
 * where the frame is drawn. Level: centre within SNAP_CM of the centre line.
 * Spacing: a gap to a neighbour within SNAP_CM of another gap in the gallery
 * (or, between two neighbours, within SNAP_CM of equal gaps on both sides).
 */
export function snapFrame(raw: vec2, index: number, centers: vec2[], specs: FrameSpec[]): SnapResult {
  const f = specs[index]
  let x = raw.x
  let y = raw.y

  const levelSnapped = Math.abs(y - CENTER_LINE_CM) <= SNAP_CM
  if (levelSnapped) y = CENTER_LINE_CM

  // Neighbours by x, using the raw position for the dragged frame.
  const pos = centers.map((c, i) => (i === index ? new vec2(x, y) : c))
  const order = pos.map((_, i) => i).sort((a, b) => pos[a].x - pos[b].x)
  const k = order.indexOf(index)
  const L = k > 0 ? order[k - 1] : -1
  const R = k + 1 < order.length ? order[k + 1] : -1

  // Reference gaps: real (positive) gaps between adjacent pairs that do not
  // involve the dragged frame. Stacked frames (a grid column) overlap in x and
  // are not spacing references.
  const refs: number[] = []
  for (let j = 0; j + 1 < order.length; j++) {
    const a = order[j]
    const b = order[j + 1]
    if (a === index || b === index) continue
    const g = gapBetween(pos[a], specs[a], pos[b], specs[b])
    if (g > 0.5) refs.push(g)
  }

  const targets: number[] = []
  for (const g of refs) {
    if (L >= 0) targets.push(pos[L].x + specs[L].w / 2 + g + f.w / 2)
    if (R >= 0) targets.push(pos[R].x - specs[R].w / 2 - g - f.w / 2)
  }
  if (L >= 0 && R >= 0) {
    targets.push((pos[L].x + specs[L].w / 2 + (pos[R].x - specs[R].w / 2)) / 2)
  }

  let best = Number.POSITIVE_INFINITY
  let bestX = x
  for (const t of targets) {
    const d = Math.abs(t - x)
    if (d <= SNAP_CM && d < best) {
      best = d
      bestX = t
    }
  }
  const gapSnapped = best !== Number.POSITIVE_INFINITY
  x = bestX

  const snapped = clampToWall(new vec2(x, y), f)
  const finalCenters = centers.map((c, i) => (i === index ? snapped : c))
  return {pos: snapped, levelSnapped, gapSnapped, gaps: computeGaps(finalCenters, specs)}
}

/**
 * "Level" gallery: every frame lines up with the centre line or with another
 * frame along its centre, top or bottom edge (within 0.5 cm). A single row is
 * level when all centres match; a grid or salon wall is level when its rows
 * and edges line up.
 */
export function isLevel(centers: vec2[], specs?: FrameSpec[]): boolean {
  const n = centers.length
  if (n === 0) return true
  if (!specs) {
    let lo = Number.POSITIVE_INFINITY
    let hi = Number.NEGATIVE_INFINITY
    for (const c of centers) {
      lo = Math.min(lo, c.y)
      hi = Math.max(hi, c.y)
    }
    return hi - lo <= 0.5
  }
  const lines = (i: number) => [centers[i].y, centers[i].y + specs[i].h / 2, centers[i].y - specs[i].h / 2]
  for (let i = 0; i < n; i++) {
    const li = lines(i)
    if (Math.abs(li[0] - CENTER_LINE_CM) <= 0.5) continue
    let ok = false
    for (let j = 0; j < n && !ok; j++) {
      if (j === i) continue
      const lj = lines(j)
      for (let a = 0; a < 3 && !ok; a++) if (Math.abs(li[a] - lj[a]) <= 0.5) ok = true
    }
    if (!ok) return false
  }
  return true
}

// ─── Version 2: presets, tray, sofa ─────────────────────────────────────────

export type PresetName = "row" | "grid" | "salon"
export type Preset = {specs: FrameSpec[]; centers: vec2[]}

export const MAX_FRAMES = 6
export const TRAY_SIZES: FrameSpec[] = [
  {label: "20 × 25 cm", w: 20, h: 25},
  {label: "30 × 40 cm", w: 30, h: 40},
  {label: "40 × 50 cm", w: 40, h: 50},
  {label: "50 × 70 cm", w: 50, h: 70},
]

function spec(w: number, h: number): FrameSpec {
  return {label: `${w} × ${h} cm`, w, h}
}

/** Layout presets in wall-local cm (8 cm gaps, around the 145 cm centre line). */
export function presetLayout(name: PresetName): Preset {
  switch (name) {
    case "row":
      return {specs: FRAME_SPECS.map((f) => ({...f})), centers: defaultLayout(FRAME_SPECS)}
    case "grid": {
      // 2 x 2 of 40 x 50 cm, 8 cm gaps, block centred on 145 cm.
      const dx = 20 + START_GAP_CM / 2
      const dy = 25 + START_GAP_CM / 2
      const s = [spec(40, 50), spec(40, 50), spec(40, 50), spec(40, 50)]
      return {specs: s, centers: [
        new vec2(-dx, CENTER_LINE_CM + dy), new vec2(dx, CENTER_LINE_CM + dy),
        new vec2(-dx, CENTER_LINE_CM - dy), new vec2(dx, CENTER_LINE_CM - dy),
      ]}
    }
    case "salon": {
      // Anchor piece on the eye-line, smaller pieces stacked either side with
      // 8 cm gaps; tops and bottoms line up so the wall still reads level.
      const s = [spec(50, 70), spec(40, 50), spec(30, 40), spec(30, 40), spec(20, 25)]
      return {specs: s, centers: [
        new vec2(0, 145), // 50 x 70: y 110..180
        new vec2(-53, 160), // 40 x 50 left top: y 135..185
        new vec2(48, 165), // 30 x 40 right top: y 145..185
        new vec2(48, 117), // 30 x 40 right bottom: y 97..137
        new vec2(-53, 109.5), // 20 x 25 left bottom: y 97..122
      ]}
    }
  }
}

/** Where a new frame of size `f` lands: beside the gallery on the centre line. */
export function besideGallery(centers: vec2[], specs: FrameSpec[], f: FrameSpec): vec2 {
  let right = Number.NEGATIVE_INFINITY
  let left = Number.POSITIVE_INFINITY
  centers.forEach((c, i) => {
    right = Math.max(right, c.x + specs[i].w / 2)
    left = Math.min(left, c.x - specs[i].w / 2)
  })
  if (centers.length === 0) return new vec2(0, CENTER_LINE_CM)
  const xr = right + START_GAP_CM + f.w / 2
  if (xr + f.w / 2 <= WALL_W / 2) return new vec2(xr, CENTER_LINE_CM)
  const xl = left - START_GAP_CM - f.w / 2
  if (xl - f.w / 2 >= -WALL_W / 2) return new vec2(xl, CENTER_LINE_CM)
  return clampToWall(new vec2(0, CENTER_LINE_CM + 60), f)
}

// Stand-in sofa (real size) and the "20-25 cm above furniture" rule.
export const SOFA = {w: 200, seat: 45, back: 85, depth: 90, arm: 18, armH: 62, backDepth: 22}
export const SOFA_BAND = {lo: SOFA.back + 20, hi: SOFA.back + 25}

export function lowestBottom(centers: vec2[], specs: FrameSpec[]): number {
  let lo = Number.POSITIVE_INFINITY
  centers.forEach((c, i) => (lo = Math.min(lo, c.y - specs[i].h / 2)))
  return lo
}

export function inSofaBand(bottom: number): boolean {
  return bottom >= SOFA_BAND.lo - 0.01 && bottom <= SOFA_BAND.hi + 0.01
}
