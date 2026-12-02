// v2 done criterion 6: pinching Grid or Salon moves the gallery into that
// layout (4 or 5 frames at the listed sizes, centred on 145 cm); pinching Row
// restores v1's three frames.

import {DefaultLeafInteractor} from "Leaf.lspkg/Interactors/interactor/DefaultLeafInteractor"
import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {findSceneObjectByName} from "Leaf.lspkg/Utils/common/Utils"
import {near, placeWall, sizes, tap, waitGlide} from "./HangRightLeaf"

@component
export class PresetsScenario extends Scenario {
  async run(): Promise<void> {
    const interactor = new DefaultLeafInteractor()
    const c = await placeWall(interactor)
    await tap(interactor, "LayoutTabButton")

    // Grid: four 40 x 50 cm, 2 x 2, 8 cm gaps, block centred on 145 cm.
    await tap(interactor, "PresetGridButton")
    await waitGlide(c)
    print(`[LEAF] grid: ${sizes(c).join(",")} preset=${c.getPreset()}`)
    expect(c.getPreset()).toBe("grid")
    expect(sizes(c).join(",")).toBe("40x50,40x50,40x50,40x50")
    let top = -1e9
    let bottom = 1e9
    for (let i = 0; i < 4; i++) {
      const p = c.getFrameWallLocal(i)
      top = Math.max(top, p.y + 25)
      bottom = Math.min(bottom, p.y - 25)
      expect(near(Math.abs(p.x), 24, 0.01)).toBe(true) // 40 cm wide + 8 cm gap
    }
    expect(near((top + bottom) / 2, 145, 0.01)).toBe(true)
    expect(near(top - bottom, 108, 0.01)).toBe(true) // 50 + 8 + 50
    expect(findSceneObjectByName("FrameOutline_3") !== null).toBe(true)

    // Salon: five mixed frames; the 50 x 70 anchor sits on the 145 cm line.
    await tap(interactor, "PresetSalonButton")
    await waitGlide(c)
    print(`[LEAF] salon: ${sizes(c).join(",")}`)
    expect(c.getFrameCount()).toBe(5)
    expect(sizes(c).join(",")).toBe("50x70,40x50,30x40,30x40,20x25")
    expect(near(c.getFrameWallLocal(0).y, 145, 0.01)).toBe(true)
    for (let i = 0; i < 5; i++) expect(Math.abs(c.getFrameWallLocal(i).y - 145) <= 45).toBe(true)

    // Row: back to v1's three frames on the level line.
    await tap(interactor, "PresetRowButton")
    await waitGlide(c)
    print(`[LEAF] row: ${sizes(c).join(",")}`)
    expect(sizes(c).join(",")).toBe("30x40,50x70,30x40")
    const xs = [-48, 0, 48]
    for (let i = 0; i < 3; i++) {
      const p = c.getFrameWallLocal(i)
      expect(near(p.x, xs[i], 0.01)).toBe(true)
      expect(near(p.y, 145, 0.01)).toBe(true)
    }
    expect(findSceneObjectByName("FrameOutline_3")).toBeNull()
  }
}
