// v2 done criterion 9: "Sofa" shows the stand-in sofa and the 20-25 cm guide
// band; the band turns green when the lowest frame's bottom edge is inside it.

import {DefaultLeafInteractor} from "Leaf.lspkg/Interactors/interactor/DefaultLeafInteractor"
import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {findSceneObjectByName} from "Leaf.lspkg/Utils/common/Utils"
import {dragUntil, placeWall, tap} from "./HangRightLeaf"

@component
export class SofaGuideScenario extends Scenario {
  async run(): Promise<void> {
    const interactor = new DefaultLeafInteractor()
    const c = await placeWall(interactor)
    expect(c.isSofaOn()).toBe(false)

    await tap(interactor, "LookTabButton")
    await tap(interactor, "SofaButton")
    const sofa = findSceneObjectByName("StandInSofa")
    const band = c.getSofaBand()
    print(`[LEAF] sofa on=${c.isSofaOn()} band ${band.x}-${band.y} cm; lowest bottom ${c.getLowestFrameBottom()}; green=${c.isSofaBandGreen()}`)
    expect(c.isSofaOn()).toBe(true)
    expect(sofa.isEnabledInHierarchy).toBe(true)
    expect(findSceneObjectByName("SofaBand").isEnabledInHierarchy).toBe(true)
    expect(band.x).toBe(105) // sofa back 85 cm + 20
    expect(band.y).toBe(110) // + 25
    // Real size: the seat block + arms span 200 cm.
    const armL = findSceneObjectByName("ArmL")
    const armR = findSceneObjectByName("ArmR")
    expect(armL !== null && armR !== null).toBe(true)

    // Lift the 50 x 70 frame out of the band: not green.
    await dragUntil(interactor, "FrameOutline_1", () => new vec3(0, 0.6, 0), () => c.getLowestFrameBottom() > 114)
    print(`[LEAF] lifted: lowest bottom ${c.getLowestFrameBottom().toFixed(2)} green=${c.isSofaBandGreen()}`)
    expect(c.isSofaBandGreen()).toBe(false)

    // Bring it back down until its bottom edge sits inside 105-110 cm: green.
    await dragUntil(interactor, "FrameOutline_1",
      () => new vec3(0, c.getLowestFrameBottom() > 107.5 ? -0.12 : 0.12, 0),
      () => c.getLowestFrameBottom() >= 105 && c.getLowestFrameBottom() <= 110, 60)
    print(`[LEAF] lowered: lowest bottom ${c.getLowestFrameBottom().toFixed(2)} green=${c.isSofaBandGreen()}`)
    expect(c.isSofaBandGreen()).toBe(true)

    await tap(interactor, "SofaButton")
    expect(c.isSofaOn()).toBe(false)
  }
}
