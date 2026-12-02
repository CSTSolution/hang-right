// Done criterion 4: moving the hanger-drop slider moves the crosshair and
// updates the height label live.

import {DefaultLeafInteractor} from "Leaf.lspkg/Interactors/interactor/DefaultLeafInteractor"
import {findInteractableByName} from "Leaf.lspkg/Interactors/InteractableUtils"
import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {findSceneObjectByName, sleep} from "Leaf.lspkg/Utils/common/Utils"
import {startHanging} from "./HangRightLeaf"

@component
export class HangerDropSliderScenario extends Scenario {
  async run(): Promise<void> {
    const interactor = new DefaultLeafInteractor()
    const c = await startHanging(interactor)
    const top = c.getFrameCenter(0).y + c.getFrameSize(0).y / 2
    const drop0 = c.getDrop()
    const y0 = c.getNailWallLocal().y
    const label0 = c.getNailLabel()

    const slider = findInteractableByName("HangerDropSlider", undefined, true)
    if (!slider) throw new Error("HangerDropSlider not found or not enabled")

    // Drag the knob to the right (more drop) until the value changes.
    for (let i = 0; i < 10 && c.getDrop() <= drop0; i++) {
      await interactor.drag(slider, new vec3(0.25, 0, 0), 250)
      await sleep(150)
    }
    const drop1 = c.getDrop()
    const y1 = c.getNailWallLocal().y
    const dropText = (findSceneObjectByName("DropText").getComponent("Component.Text") as Text).text
    print(`[LEAF] drop ${drop0} -> ${drop1} cm; nail y ${y0} -> ${y1}; "${label0}" -> "${c.getNailLabel()}"; "${dropText}"`)
    expect(drop1 > drop0).toBe(true)
    expect(y1).toBe(top - drop1)
    expect(y1 < y0).toBe(true)
    expect(c.getNailLabel()).toBe(`Nail: ${top - drop1} cm from floor`)
    expect(c.getNailLabel() !== label0).toBe(true)
    expect(dropText).toBe(`Hanger drop  ${drop1} cm`)

    // And back the other way: less drop raises the crosshair again.
    for (let i = 0; i < 10 && c.getDrop() >= drop1; i++) {
      await interactor.drag(slider, new vec3(-0.25, 0, 0), 250)
      await sleep(150)
    }
    const drop2 = c.getDrop()
    print(`[LEAF] drop back to ${drop2} cm; nail y ${c.getNailWallLocal().y}`)
    expect(drop2 < drop1).toBe(true)
    expect(c.getNailWallLocal().y).toBe(top - drop2)
  }
}
