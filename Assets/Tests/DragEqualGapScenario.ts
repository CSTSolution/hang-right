// Done criterion 2 (spacing): dropping a frame so its gap to a neighbour is
// within 2 cm of an equal gap snaps it, and the spacing guide turns green.

import {DefaultLeafInteractor} from "Leaf.lspkg/Interactors/interactor/DefaultLeafInteractor"
import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {dragUntil, fmt, near, placeWall} from "./HangRightLeaf"

@component
export class DragEqualGapScenario extends Scenario {
  async run(): Promise<void> {
    const interactor = new DefaultLeafInteractor()
    const c = await placeWall(interactor)
    const ref = c.getGaps()[1].gap // gap between the middle and right frames (8 cm)
    print(`[LEAF] reference gap ${ref.toFixed(2)} cm`)

    // 1) Pull the left frame well away (> 2 cm past the equal gap).
    await dragUntil(interactor, "FrameOutline_0", () => new vec3(-0.8, 0, 0), () => c.getGaps()[0].gap >= ref + 5)
    const wide = c.getGaps()[0]
    print(`[LEAF] widened gap ${wide.gap.toFixed(2)} equal=${wide.equal}`)
    expect(wide.equal).toBe(false)

    // 2) Ease it back in small steps until it lands within 2 cm and snaps to the equal gap.
    await dragUntil(interactor, "FrameOutline_0",
      () => new vec3(c.getGaps()[0].gap > ref ? 0.12 : -0.12, 0, 0),
      () => c.gapSnapped && c.getGaps()[0].equal, 60)
    const g = c.getGaps()[0]
    print(`[LEAF] snapped gap ${g.gap.toFixed(3)} cm, frame 0 at ${fmt(c.getFrameWallLocal(0))}`)
    expect(near(g.gap, ref, 0.01)).toBe(true)
    expect(g.equal).toBe(true) // the spacing tick draws green when equal
    expect(c.getFrameCenter(0).y).toBe(145) // still on the level line
  }
}
