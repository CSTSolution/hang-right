// LeafIndex.ts — registers the Hang Right LEAF scenarios (one per done criterion,
// plus an inverse-kinematics reachability check for the control dock).

import {scenariosIndex} from "Leaf.lspkg/Scenarios/decorator/ScenarioIndexDecorator"
import {ScenarioMetadata} from "Leaf.lspkg/Scenarios/scenario/ScenarioMetadata"
import {DockReachIKScenario} from "./DockReachIKScenario"
import {DragEqualGapScenario} from "./DragEqualGapScenario"
import {DragLevelSnapScenario} from "./DragLevelSnapScenario"
import {HangerDropSliderScenario} from "./HangerDropSliderScenario"
import {HungItScenario} from "./HungItScenario"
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
    {id: "ik-dock-reach", typename: DockReachIKScenario.getTypeName()},
  ]
}
