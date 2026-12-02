// Reachability check (inverse kinematics): a simulated arm presses the dock's
// buttons the way a real user would. The dock sits ~55 cm away, 30 cm below
// eye level and a little left, so the left hand reaches for it. A reach that
// fails to converge would be a real placement finding.

import {createIKInteractor} from "Leaf.lspkg/Interactors/interactor/ik/visualizer/BitmojiAvatar"
import {findInteractableByName} from "Leaf.lspkg/Interactors/InteractableUtils"
import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {sleep, waitUntil} from "Leaf.lspkg/Utils/common/Utils"
import {STEP_SETTLE_MS, controller} from "./HangRightLeaf"

@component
export class DockReachIKScenario extends Scenario {
  async run(): Promise<void> {
    await sleep(1500)
    const ik = createIKInteractor()
    const c = controller()

    const wallFound = findInteractableByName("WallFoundButton", undefined, true)
    if (!wallFound) throw new Error("WallFoundButton not found")
    await ik.trigger(wallFound, "left")
    await waitUntil(() => c.getState() === "arrange", 4000, () => `state=${c.getState()}`)
    await sleep(STEP_SETTLE_MS)

    const start = findInteractableByName("StartHangingButton", undefined, true)
    if (!start) throw new Error("StartHangingButton not found")
    await ik.trigger(start, "left")
    await waitUntil(() => c.getState() === "hang", 4000, () => `state=${c.getState()}`)
    await sleep(STEP_SETTLE_MS)

    const hung = findInteractableByName("HungItButton", undefined, true)
    if (!hung) throw new Error("HungItButton not found")
    await ik.trigger(hung, "left")
    await sleep(400)
    print(`[LEAF] IK reach: state=${c.getState()} hung0=${c.isHung(0)}`)
    expect(c.isHung(0)).toBe(true)
  }
}
