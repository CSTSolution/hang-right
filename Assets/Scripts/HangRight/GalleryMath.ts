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

  // Reference gaps: adjacent pairs that do not involve the dragged frame.
  const refs: number[] = []
  for (let j = 0; j + 1 < order.length; j++) {
    const a = order[j]
    const b = order[j + 1]
    if (a === index || b === index) continue
    refs.push(gapBetween(pos[a], specs[a], pos[b], specs[b]))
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

/** True when every frame centre sits on the same line (within 0.5 cm). */
export function isLevel(centers: vec2[]): boolean {
  let lo = Number.POSITIVE_INFINITY
  let hi = Number.NEGATIVE_INFINITY
  for (const c of centers) {
    lo = Math.min(lo, c.y)
    hi = Math.max(hi, c.y)
  }
  return hi - lo <= 0.5
}
