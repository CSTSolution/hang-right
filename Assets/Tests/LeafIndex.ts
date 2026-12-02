// LeafIndex.ts — registers the Hang Right LEAF scenarios: c1-c5 (v1), c6-c10
// (v2), plus an inverse-kinematics reachability check for the control dock.

import {scenariosIndex} from "Leaf.lspkg/Scenarios/decorator/ScenarioIndexDecorator"
import {ScenarioMetadata} from "Leaf.lspkg/Scenarios/scenario/ScenarioMetadata"
import {ArtPreviewScenario} from "./ArtPreviewScenario"
import {DockReachIKScenario} from "./DockReachIKScenario"
import {DragEqualGapScenario} from "./DragEqualGapScenario"
import {DragLevelSnapScenario} from "./DragLevelSnapScenario"
import {FrameTrayScenario} from "./FrameTrayScenario"
import {GalleryOpeningScenario} from "./GalleryOpeningScenario"
import {HangerDropSliderScenario} from "./HangerDropSliderScenario"
import {HungItScenario} from "./HungItScenario"
import {PresetsScenario} from "./PresetsScenario"
import {SofaGuideScenario} from "./SofaGuideScenario"
import {StartHangingScenario} from "./StartHangingScenario"
import {WallFoundScenario} from "./WallFoundScenario"

@component
export class LeafIndex extends BaseScriptComponent {
  @scenariosIndex
  static scenariosIndex: ScenarioMetadata[] = [
    {id: "c1-wall-found", typename: WallFoundScenario.getTypeName()},
    {id: "c2a-drag-level-snap", typename: DragLevelSnapScenario.getTypeName()},
    {id: "c2b-drag-equal-gap", typename: DragEqualGapScenario.getTypeName()},
    {id: "c3-start-hanging-nail", typename: StartHangingScenario.getTypeName()},
    {id: "c4-hanger-drop-slider", typename: HangerDropSliderScenario.getTypeName()},
    {id: "c5-hung-it-done", typename: HungItScenario.getTypeName()},
    {id: "c6-layout-presets", typename: PresetsScenario.getTypeName()},
    {id: "c7-frame-tray", typename: FrameTrayScenario.getTypeName()},
    {id: "c8-art-preview", typename: ArtPreviewScenario.getTypeName()},
    {id: "c9-sofa-guide", typename: SofaGuideScenario.getTypeName()},
    {id: "c10-gallery-opening", typename: GalleryOpeningScenario.getTypeName()},
    {id: "ik-dock-reach", typename: DockReachIKScenario.getTypeName()},
  ]
}
