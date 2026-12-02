// v2 done criterion 8: "Preview art" fills every frame with artwork and turns
// it off again; "Shuffle art" changes the artwork.

import {DefaultLeafInteractor} from "Leaf.lspkg/Interactors/interactor/DefaultLeafInteractor"
import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {placeWall, tap} from "./HangRightLeaf"

@component
export class ArtPreviewScenario extends Scenario {
  async run(): Promise<void> {
    const interactor = new DefaultLeafInteractor()
    const c = await placeWall(interactor)
    const n = c.getFrameCount()
    for (let i = 0; i < n; i++) expect(c.isArtVisible(i)).toBe(false)

    await tap(interactor, "LookTabButton")
    await tap(interactor, "PreviewArtButton")
    const before: string[] = []
    for (let i = 0; i < n; i++) {
      expect(c.isArtVisible(i)).toBe(true)
      before.push(c.getArtName(i))
    }
    print(`[LEAF] art on: ${before.join(", ")}`)
    for (const name of before) expect(name.length > 0).toBe(true)
    expect(new Set(before).size).toBe(n) // a different print in every frame

    await tap(interactor, "ShuffleArtButton")
    const after: string[] = []
    for (let i = 0; i < n; i++) after.push(c.getArtName(i))
    print(`[LEAF] shuffled: ${after.join(", ")}`)
    for (let i = 0; i < n; i++) expect(after[i] !== before[i]).toBe(true)
    expect(c.isArtOn()).toBe(true)

    await tap(interactor, "PreviewArtButton")
    for (let i = 0; i < n; i++) expect(c.isArtVisible(i)).toBe(false)
    expect(c.isArtOn()).toBe(false)
  }
}
