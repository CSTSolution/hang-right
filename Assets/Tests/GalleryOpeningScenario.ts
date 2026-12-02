// v2 done criterion 10: hanging every frame plays the gallery-opening moment
// and shows "Your gallery is open" with the right number of frames hung.
// Uses the Salon layout (five frames) so the count is not v1's default.

import {DefaultLeafInteractor} from "Leaf.lspkg/Interactors/interactor/DefaultLeafInteractor"
import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {findSceneObjectByName, sleep, waitUntil} from "Leaf.lspkg/Utils/common/Utils"
import {placeWall, press, tap, waitGlide} from "./HangRightLeaf"

function playing(track: string): boolean {
  const so = findSceneObjectByName("HangRight")
  const audio = so.getComponents("Component.AudioComponent") as AudioComponent[]
  return audio.some((a) => a.audioTrack && a.audioTrack.name.indexOf(track) >= 0 && a.isPlaying())
}

@component
export class GalleryOpeningScenario extends Scenario {
  async run(): Promise<void> {
    const interactor = new DefaultLeafInteractor()
    const c = await placeWall(interactor)
    await tap(interactor, "LayoutTabButton")
    await tap(interactor, "PresetSalonButton")
    await waitGlide(c)
    await tap(interactor, "LayoutDoneButton")
    await tap(interactor, "StartHangingButton")
    expect(c.getState()).toBe("hang")
    const n = c.getFrameCount()
    const wall0 = c.getWallColor()

    for (let k = 0; k < n; k++) {
      const sparkles = c.sparkleCount
      await press(interactor, "HungItButton")
      // Every frame: a sparkle (+ sound) and the chime.
      expect(c.sparkleCount).toBe(sparkles + 1)
      if (k === 0) expect(playing("HangSparkle")).toBe(true)
      await sleep(250)
    }

    expect(c.getState()).toBe("done")
    expect(c.isCelebrating() || c.glowCount > 0).toBe(true)
    expect(playing("GalleryFanfare")).toBe(true)
    await waitUntil(() => c.getDoneTitle() === "Your gallery is open", 6000, () => `title="${c.getDoneTitle()}"`)
    const wall1 = c.getWallColor()
    print(`[LEAF] opening: title="${c.getDoneTitle()}" summary="${c.getDoneText()}" detail="${c.getDoneDetail()}" ` +
      `glow=${c.glowCount}/${n} wall ${wall0.toString()} -> ${wall1.toString()}`)
    expect(c.isDoneCardVisible()).toBe(true)
    expect(c.getDoneText()).toBe(`${n} of ${n} hung · level`)
    expect(c.getDoneDetail()).toBe(`${n} nails marked · all level`)
    expect(c.glowCount).toBe(n)
    expect(wall1.x >= wall0.x && wall1.z < wall0.z).toBe(true) // warmer light
  }
}
