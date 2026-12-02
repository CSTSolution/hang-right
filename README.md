# Hang Right

A gallery-wall coach for Snap SPECS. Hang Right draws your frames on the wall at real size, helps you drag them into a level, evenly spaced layout, then marks the exact nail spot for each frame. Your hands stay on the hammer and your eyes stay on the wall.

Built for **Learn AR with SPECS** (Devpost Learn x Snap, Round 2), planned with the Devpost Learn skill pack and built with CLAD, Lens Studio and the Lens Studio MCP.

## Try it

1. Open `HangRight.esproj` in **Lens Studio 5.25.1** or later.
2. In the Preview panel, switch to Interactive Preview. Move with WASD, Q/E down/up, right-drag to look. A click is a pinch.
3. Pinch **Wall found**. The wall and three frames appear. Drag the frames, then pinch **Start hanging** and **Hung it**.

## What's in the repo

- `devpost/design-brief.md`: the plan written with the `plan-lens` skill (the source CLAD built from).
- `Assets/Scripts/HangRight/`: the Lens (`HangRightController.ts`, `ControlDock.ts`, `GalleryMath.ts`, `ShapeKit.ts`).
- `Assets/Tests/`: LEAF scenarios, one per done criterion.
- `Assets/GeneratedSFX/`: sounds synthesised locally by CLAD's sound tools.

## Stand-ins in the preview

The preview can't detect a real wall, so a **Wall found** button places a 300 x 260 cm virtual wall 120 cm ahead. On glasses this would be the real wall found by world query. The floor is assumed to be 160 cm below eye level.

## Pre-existing work used

- Snap's **SPECS Base Template** from Lens Studio, with Snap's packages: InteractionKit, UIKit, Icons, Motion, and Leaf (LEAF testing). The AiPreviewAgent and Bitmoji 3D packages were added by Lens Studio's preview tools and are not used by the Lens.
- **CLAD** (`ls-clad` plugin by Snap's Lens Studio team) and the **Devpost Learn skill pack** (`challengepost/learn-specs`) with Claude Code as the coding agent.

Everything in `Assets/` was created during the hackathon submission period (December 2026).
