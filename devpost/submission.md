# Devpost submission draft: Hang Right

Fill into Devpost project 1330556. Numbers marked TODO get confirmed after the v2 build and the video upload.

## Project name
Hang Right

## Elevator pitch (max 200 characters)
A SPECS Lens that draws your gallery wall at real size on the wall itself, snaps it level, then marks every nail spot, so your hands stay on the hammer and your eyes on the wall.

## About the project

### Inspiration
Hanging a gallery wall is a small job that goes wrong in big ways: a tape measure, a pencil, a level, a paper template, and still a few extra holes. Renters get one shot at each nail. Phone AR apps can show a frame on a wall, but you can't hold a phone up while you hammer. Glasses can put the mark exactly where the nail goes and leave both hands free.

### What it does
- **Wall found**: one pinch places the plan on your wall. In Lens Studio's preview, a 300 x 260 cm stand-in wall replaces real wall detection.
- **Real-size frames**: outlines at true size, centred on the 145 cm gallery line.
- **Layouts in one pinch**: Row, Grid or Salon. Add or remove frames in real sizes (20 x 25 to 50 x 70 cm), up to six.
- **Preview art**: fill every frame with bright sample art before you drill, and shuffle it.
- **Arrange with guides**: drag frames along the wall; they snap to the level line and to equal gaps, and the guide turns green.
- **Sofa guide**: a real-size stand-in sofa with a band 20 to 25 cm above it that turns green when the art sits right.
- **Hang mode**: an orange crosshair on the wall marks the exact nail spot with its height from the floor; a slider sets the hanger's drop and the mark follows. Pinch "Hung it" and the next frame lights up; if it's out of view, a chime and an arrow point to it.
- **Gallery opening**: after the last frame, the wall warms up, the frames glow in one by one, and "Your gallery is open".

### Why it belongs on glasses
- **Draws in the world**: the plan and the nail mark live on the wall, at real size.
- **Leaves your body free**: both hands for hammer, nail and frame; eyes stay on the wall, not on a screen.
- **Shares your view**: the layout sits on the wall you're looking at, from where you stand.

### How we built it
1. Planned with the Devpost Learn **plan-lens** skill, which produced `devpost/design-brief.md` (one spatial moment, placement in cm, hands, when things show, done criteria).
2. Built in **Lens Studio 5.25.1** from the SPECS Base Template by a coding agent (Claude Code) with Snap's **CLAD** plugin, working through the **Lens Studio MCP**: the SPECS experience builder, InteractionKit and UIKit for every interaction, CLAD's image generator for the sample art, and its local synth for every sound (no licensed audio).
3. Checked with **LEAF**: one scenario per done criterion, run in the preview. TODO: final count, e.g. "10 of 10 criterion tests pass".
4. Iterated with design notes, not code: a v2 pass added layouts, the frame tray, art preview, the sofa guide and the gallery-opening moment.

### Challenges we ran into
- **No real wall in the preview**: we kept the stand-in honest and obvious (a "Wall found" button and a labelled virtual wall) and built everything after it for real.
- **Narrow view**: SPECS shows about 87 cm of wall from 1.2 m, so Hang mode focuses on one frame at a time and points to the next when it's out of view.
- **Additive display**: black is transparent, so every outline, label and artwork is light and bright.
- **One pinch, two buttons**: a pinch on "Wall found" also pressed the button that appeared in the same spot. Buttons now ignore presses for a moment after the step changes.

### Accomplishments that we're proud of
- The nail moment: the mark sits on the wall, the height label is readable, and the drop slider moves it live.
- Every done criterion is a LEAF test that passes in the preview.

### What we learned
Designing for glasses is mostly about where things live and when they appear: one task in view, big targets, and getting out of the way while your hands work.

### What's next for Hang Right
- Real wall and floor detection with SPECS world query, and testing the mark's accuracy on a real wall.
- Measure your own frames by holding them up to the camera.
- Save a layout and come back to it later.

## Built with
lens-studio, snap-specs, clad, lens-studio-mcp, interactionkit, uikit, leaf, typescript, claude-code

## Try it out
- Repo: https://github.com/sonhoang/hang-right (currently private: make public, or share with testing@devpost.com and jholmes@devpost.com, before the deadline)

## Video
TODO: YouTube link (public), under 3 minutes.

## Disclosure (pre-existing work)
Snap's SPECS Base Template and packages (InteractionKit, UIKit, Icons, Motion, Leaf), the CLAD plugin and the Devpost Learn skill pack. Everything in `Assets/` was made during the submission period. See README.
