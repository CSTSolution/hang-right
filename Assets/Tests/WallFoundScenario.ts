// Done criterion 1: pinching "Wall found" places a 300 x 260 cm wall about
// 120 cm ahead, with three real-size outlines (50 x 70 cm and two 30 x 40 cm)
// centred on a level line 145 cm above the floor.

import {DefaultLeafInteractor} from "Leaf.lspkg/Interactors/interactor/DefaultLeafInteractor"
import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {findSceneObjectByName} from "Leaf.lspkg/Utils/common/Utils"
import {fmt, near, placeWall} from "./HangRightLeaf"

function child(parent: SceneObject, name: string): SceneObject | null {
  for (let i = 0; i < parent.getChildrenCount(); i++) {
    if (parent.getChild(i).name === name) return parent.getChild(i)
  }
  return null
}

@component
export class WallFoundScenario extends Scenario {
  async run(): Promise<void> {
    const interactor = new DefaultLeafInteractor()
    const c = await placeWall(interactor)

    expect(c.getState()).toBe("arrange")
    const wall = c.getWallRoot()
    expect(wall !== null && wall.enabled).toBe(true)

    // ~120 cm ahead of the user, facing them.
    const cam = c.getCameraObject().getTransform().getWorldPosition()
    const wt = wall!.getTransform()
    const wp = wt.getWorldPosition()
    const flat = new vec3(wp.x - cam.x, 0, wp.z - cam.z)
    print(`[LEAF] wall at ${fmt(wp)}, camera at ${fmt(cam)}, horizontal distance ${flat.length.toFixed(2)} cm`)
    expect(near(flat.length, 120, 1)).toBe(true)
    const towardUser = flat.uniformScale(-1).normalize()
    expect(wt.forward.dot(towardUser) > 0.99).toBe(true)
    // Stand-in floor: 160 cm below the eyes; the wall's bottom edge sits on it.
    expect(near(wp.y, cam.y - 160, 0.5)).toBe(true)

    // 300 x 260 cm surface, bottom edge on the floor.
    const surface = findSceneObjectByName("WallSurface")
    const s = surface.getTransform().getWorldScale()
    const sl = surface.getTransform().getLocalPosition()
    print(`[LEAF] wall surface scale ${fmt(s)}, centre height ${sl.y}`)
    expect(near(s.x, 300, 0.01)).toBe(true)
    expect(near(s.y, 260, 0.01)).toBe(true)
    expect(near(sl.y, 130, 0.01)).toBe(true)

    // Three real-size outlines on the 145 cm level line.
    expect(c.getFrameCount()).toBe(3)
    const sizes: string[] = []
    for (let i = 0; i < 3; i++) {
      const frame = findSceneObjectByName(`FrameOutline_${i}`)
      expect(frame.enabled).toBe(true)
      const fill = child(frame, "Fill")!.getTransform().getWorldScale()
      const local = frame.getTransform().getLocalPosition()
      sizes.push(`${Math.round(fill.x)}x${Math.round(fill.y)}`)
      print(`[LEAF] FrameOutline_${i}: ${fill.x.toFixed(1)} x ${fill.y.toFixed(1)} cm at wall ${fmt(local)}`)
      expect(near(local.y, 145, 0.01)).toBe(true)
      expect(near(local.z, 0.4, 0.01)).toBe(true) // flat on the wall
    }
    expect(sizes.join(",")).toBe("30x40,50x70,30x40")

    const level = findSceneObjectByName("LevelGuide").getTransform().getLocalPosition()
    expect(near(level.y, 145, 0.01)).toBe(true)
  }
}
