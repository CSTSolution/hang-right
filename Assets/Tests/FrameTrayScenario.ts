// v2 done criterion 7: "Add frame" then a size adds a frame of that real size
// to the wall; "Remove" deletes the selected frame; the count never exceeds six.

import {DefaultLeafInteractor} from "Leaf.lspkg/Interactors/interactor/DefaultLeafInteractor"
import {findInteractableByName} from "Leaf.lspkg/Interactors/InteractableUtils"
import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {findSceneObjectByName} from "Leaf.lspkg/Utils/common/Utils"
import {fmt, placeWall, sizes, tap, waitGlide} from "./HangRightLeaf"

@component
export class FrameTrayScenario extends Scenario {
  async run(): Promise<void> {
    const interactor = new DefaultLeafInteractor()
    const c = await placeWall(interactor)
    await tap(interactor, "LayoutTabButton")
    const n0 = c.getFrameCount()

    // Add a 20 x 25 cm frame from the tray.
    await tap(interactor, "AddFrameButton")
    await tap(interactor, "Tray_20x25")
    await waitGlide(c)
    const n1 = c.getFrameCount()
    const added = n1 - 1
    const p = c.getFrameWallLocal(added)
    const fill = findSceneObjectByName(`FrameOutline_${added}`)
    print(`[LEAF] added frame ${added}: ${sizes(c)[added]} at ${fmt(p)}; count ${n0} -> ${n1}`)
    expect(n1).toBe(n0 + 1)
    expect(sizes(c)[added]).toBe("20x25")
    expect(fill !== null).toBe(true)
    expect(Math.abs(p.x) + 10 <= 150).toBe(true) // fully on the 300 cm wall
    expect(p.y).toBe(145) // dropped on the centre line beside the gallery
    expect(c.getSelectedIndex()).toBe(added)

    // Remove deletes the selected (new) frame.
    await tap(interactor, "RemoveFrameButton")
    print(`[LEAF] after remove: ${sizes(c).join(",")}`)
    expect(c.getFrameCount()).toBe(n0)
    expect(sizes(c).join(",")).toBe("30x40,50x70,30x40")

    // Fill up to six; the seventh add is refused.
    const picks = ["Tray_50x70", "Tray_40x50", "Tray_30x40", "Tray_20x25"]
    let k = 0
    while (c.getFrameCount() < 6) {
      await tap(interactor, "AddFrameButton")
      await tap(interactor, picks[k++ % picks.length])
      await waitGlide(c)
    }
    print(`[LEAF] full: ${c.getFrameCount()} frames ${sizes(c).join(",")}`)
    expect(c.getFrameCount()).toBe(6)
    await tap(interactor, "AddFrameButton")
    // Still on the Layout page (no tray), and still six.
    expect(findInteractableByName("Tray_20x25", undefined, true)).toBe(undefined)
    expect(c.getFrameCount()).toBe(6)
    const btn = findSceneObjectByName("AddFrameButton")
    let label = ""
    for (let i = 0; i < btn.getChildrenCount(); i++) {
      if (btn.getChild(i).name === "Label") label = (btn.getChild(i).getComponent("Component.Text") as Text).text
    }
    print(`[LEAF] add button label at six: "${label}"`)
    expect(label.indexOf("Full") >= 0).toBe(true)
  }
}
