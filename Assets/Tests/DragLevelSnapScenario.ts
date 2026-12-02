// Done criterion 2 (level): dragging a frame outline moves it along the wall
// only; dropping it near the level line snaps it and the guide turns green.

import {DefaultLeafInteractor} from "Leaf.lspkg/Interactors/interactor/DefaultLeafInteractor"
import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {sleep} from "Leaf.lspkg/Utils/common/Utils"
import {dragUntil, fmt, near, placeWall} from "./HangRightLeaf"

@component
export class DragLevelSnapScenario extends Scenario {
  async run(): Promise<void> {
    const interactor = new DefaultLeafInteractor()
    const c = await placeWall(interactor)
    const before = c.getFrameWallLocal(0)

    // 1) Pull up AND toward the user: the frame must move up the wall but stay on it.
    await dragUntil(interactor, "FrameOutline_0", () => new vec3(0, 0.5, 0.5), () => c.getFrameCenter(0).y >= 153)
    const moved = c.getFrameWallLocal(0)
    print(`[LEAF] frame 0 before ${fmt(before)} after pull ${fmt(moved)}`)
    expect(moved.y > before.y + 7).toBe(true)
    expect(near(moved.z, before.z, 0.001)).toBe(true) // never leaves the wall surface
    expect(c.levelSnapped).toBe(false)

    // 2) Bring it back down in small steps until it drops within 2 cm of 145 and snaps.
    const steps = await dragUntil(interactor, "FrameOutline_0",
      () => new vec3(0, c.getFrameCenter(0).y > 145 ? -0.12 : 0.12, 0),
      () => c.getFrameCenter(0).y === 145, 60)
    const snapped = c.getFrameWallLocal(0)
    print(`[LEAF] snapped after ${steps} small drags at ${fmt(snapped)}; guide green=${c.isLevelGuideGreen()}`)
    expect(snapped.y).toBe(145)
    expect(near(snapped.z, before.z, 0.001)).toBe(true)
    expect(c.levelSnapped).toBe(true)
    expect(c.isLevelGuideGreen()).toBe(true)
    expect(c.areGuidesVisible()).toBe(true)

    // 3) Guides fade about 1 s after release.
    await sleep(1800)
    expect(c.areGuidesVisible()).toBe(false)
  }
}
