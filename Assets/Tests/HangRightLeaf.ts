// HangRightLeaf.ts — shared helpers for the Hang Right LEAF scenarios.
// Every scenario starts from a fresh Lens (the preview runner resets it), so
// each one drives the real UI from "Wall found" onward.

import {DefaultLeafInteractor} from "Leaf.lspkg/Interactors/interactor/DefaultLeafInteractor"
import {findInteractableByName} from "Leaf.lspkg/Interactors/InteractableUtils"
import {findSceneObjectByName, sleep, waitUntil} from "Leaf.lspkg/Utils/common/Utils"
import {HangRightController} from "../Scripts/HangRight/HangRightController"

// The dock ignores presses for 0.6 s after it changes page, and a different
// button for 1 s after a press (one gesture = one button); wait longer than that.
export const STEP_SETTLE_MS = 1200

export function controller(): HangRightController {
  const so = findSceneObjectByName("HangRight")
  if (!so) throw new Error("HangRight scene object not found")
  const c = so.getComponent(HangRightController.getTypeName()) as HangRightController
  if (!c) throw new Error("HangRightController component not found")
  return c
}

export async function press(interactor: DefaultLeafInteractor, name: string): Promise<void> {
  const it = findInteractableByName(name, undefined, true)
  if (!it) throw new Error(`Button "${name}" not found or not enabled`)
  await interactor.trigger(it)
  await sleep(300)
}

export async function placeWall(interactor: DefaultLeafInteractor): Promise<HangRightController> {
  await sleep(1500) // let InteractionKit / UIKit finish initialising
  const c = controller()
  await press(interactor, "WallFoundButton")
  await waitUntil(() => c.getState() === "arrange", 3000, () => `state=${c.getState()}`)
  await sleep(STEP_SETTLE_MS)
  return c
}

export async function startHanging(interactor: DefaultLeafInteractor): Promise<HangRightController> {
  const c = await placeWall(interactor)
  await press(interactor, "StartHangingButton")
  await waitUntil(() => c.getState() === "hang", 3000, () => `state=${c.getState()}`)
  await sleep(STEP_SETTLE_MS)
  return c
}

/** Drag a frame by small steps until `done()` holds (LEAF drags are per-frame deltas, not exact). */
export async function dragUntil(interactor: DefaultLeafInteractor, frameName: string, step: () => vec3,
    done: () => boolean, maxSteps = 40): Promise<number> {
  for (let i = 0; i < maxSteps; i++) {
    if (done()) return i
    const it = findInteractableByName(frameName, undefined, true)
    if (!it) throw new Error(`Frame "${frameName}" not found or not enabled`)
    const p0 = it.getSceneObject().getTransform().getLocalPosition()
    await interactor.drag(it, step(), 150)
    await sleep(60)
    const p1 = it.getSceneObject().getTransform().getLocalPosition()
    if (i < 3 || i % 10 === 0) print(`[LEAF] drag ${i}: ${fmt(p0)} -> ${fmt(p1)}`)
  }
  if (done()) return maxSteps
  throw new Error(`dragUntil gave up after ${maxSteps} drags on ${frameName}`)
}

export function near(a: number, b: number, tol: number): boolean {
  return Math.abs(a - b) <= tol
}

export function fmt(v: vec2 | vec3): string {
  return v instanceof vec3 ? `(${v.x.toFixed(2)}, ${v.y.toFixed(2)}, ${v.z.toFixed(2)})`
    : `(${v.x.toFixed(2)}, ${v.y.toFixed(2)})`
}

/** Press a dock button and wait out the dock's one-gesture cooldown. */
export async function tap(interactor: DefaultLeafInteractor, name: string): Promise<void> {
  await press(interactor, name)
  await sleep(STEP_SETTLE_MS)
}

export function sizes(c: HangRightController): string[] {
  const out: string[] = []
  for (let i = 0; i < c.getFrameCount(); i++) {
    const s = c.getFrameSize(i)
    out.push(`${s.x}x${s.y}`)
  }
  return out
}

export async function waitGlide(c: HangRightController): Promise<void> {
  await waitUntil(() => !c.isGliding(), 3000, () => "frames still gliding")
  await sleep(100)
}
