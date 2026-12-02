// Done criterion 3: pinching "Start hanging" highlights the first frame and
// shows an orange nail crosshair 5 cm below its top centre, labelled with its
// height from the floor in cm.

import {DefaultLeafInteractor} from "Leaf.lspkg/Interactors/interactor/DefaultLeafInteractor"
import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {findSceneObjectByName} from "Leaf.lspkg/Utils/common/Utils"
import {fmt, near, startHanging} from "./HangRightLeaf"

@component
export class StartHangingScenario extends Scenario {
  async run(): Promise<void> {
    const interactor = new DefaultLeafInteractor()
    const c = await startHanging(interactor)

    // First frame = leftmost; it turns cyan, the others dim to 40%.
    const active = c.getActiveFrameIndex()
    expect(active).toBe(0)
    const col = c.getOutlineColor(active)
    expect(col.z > 0.9 && col.y > 0.85 && col.x < 0.4).toBe(true)
    expect(near(c.getOutlineColor(1).w, 0.4, 0.01)).toBe(true)
    expect(near(c.getOutlineColor(2).w, 0.4, 0.01)).toBe(true)

    // Crosshair: top centre minus the 5 cm hanger drop.
    const center = c.getFrameCenter(active)
    const size = c.getFrameSize(active)
    const nail = c.getNailWallLocal()
    print(`[LEAF] frame ${active} centre ${fmt(center)} size ${fmt(size)} -> nail ${fmt(nail)} "${c.getNailLabel()}"`)
    expect(c.getDrop()).toBe(5)
    expect(c.isNailVisible()).toBe(true)
    expect(findSceneObjectByName("NailCrosshair").enabled).toBe(true)
    expect(near(nail.x, center.x, 0.001)).toBe(true)
    expect(near(nail.y, center.y + size.y / 2 - 5, 0.001)).toBe(true)
    expect(c.getNailLabel()).toBe(`Nail: ${Math.round(center.y + size.y / 2 - 5)} cm from floor`)
  }
}
