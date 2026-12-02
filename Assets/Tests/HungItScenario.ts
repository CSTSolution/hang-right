// Done criterion 5: pinching "Hung it" marks the frame hung, plays a chime and
// moves the crosshair to the next frame; after the third frame the "Wall done"
// card appears.

import {DefaultLeafInteractor} from "Leaf.lspkg/Interactors/interactor/DefaultLeafInteractor"
import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {findSceneObjectByName, sleep} from "Leaf.lspkg/Utils/common/Utils"
import {controller, fmt, press, startHanging} from "./HangRightLeaf"

function chimePlaying(): boolean {
  const so = findSceneObjectByName("HangRight")
  const audio = so.getComponents("Component.AudioComponent") as AudioComponent[]
  return audio.some((a) => a.audioTrack && a.audioTrack.name.indexOf("HungChime") >= 0 && a.isPlaying())
}

function checkVisible(frame: number): boolean {
  const f = findSceneObjectByName(`FrameOutline_${frame}`)
  for (let i = 0; i < f.getChildrenCount(); i++) {
    if (f.getChild(i).name === "HungCheck") return f.getChild(i).enabled
  }
  return false
}

@component
export class HungItScenario extends Scenario {
  async run(): Promise<void> {
    const interactor = new DefaultLeafInteractor()
    const c = await startHanging(interactor)
    const order = [0, 1, 2] // left to right
    expect(c.getActiveFrameIndex()).toBe(order[0])

    for (let k = 0; k < 3; k++) {
      const chimes = c.chimeCount
      const active = c.getActiveFrameIndex()
      await press(interactor, "HungItButton")
      const playing = chimePlaying()
      print(`[LEAF] Hung it #${k + 1}: frame ${active} hung=${c.isHung(active)} chime#=${c.chimeCount} ` +
        `playing=${playing} next=${c.getActiveFrameIndex()} nail=${c.isNailVisible() ? fmt(c.getNailWallLocal()) : "hidden"}`)
      expect(c.isHung(active)).toBe(true)
      expect(checkVisible(active)).toBe(true)
      expect(c.chimeCount).toBe(chimes + 1)
      expect(playing).toBe(true)
      if (k < 2) {
        const next = order[k + 1]
        expect(c.getActiveFrameIndex()).toBe(next)
        expect(c.getNailWallLocal().x).toBe(c.getFrameCenter(next).x)
        expect(c.getNailWallLocal().y).toBe(c.getFrameCenter(next).y + c.getFrameSize(next).y / 2 - c.getDrop())
      }
      await sleep(200)
    }

    expect(controller().getState()).toBe("done")
    expect(c.isNailVisible()).toBe(false)
    expect(c.isDoneCardVisible()).toBe(true)
    expect(findSceneObjectByName("WallDoneCard").enabled).toBe(true)
    expect(c.getDoneText()).toBe("3 of 3 hung · level")
  }
}
