---
status: approved
---

# Design brief: Hang Right

<!-- Filled in by plan-lens. The learner (Son) chose the idea, "a gallery-wall coach: real-size frame outlines on the wall, drag to arrange, then mark each nail spot hands-free", and asked the agent to draft the rest. Every value Son didn't choose is marked (default). -->

## The one spatial moment
You stand about a metre from a bare wall with a hammer in one hand and a frame under your arm. The gallery you planned is drawn on the wall at real size; the frame you're hanging now glows, and a bright crosshair sits exactly where the nail goes, with "Nail: 168 cm from floor" next to it. You tap the nail in, pinch "Hung it", and the next frame lights up. (default: the exact numbers)

## Why it belongs on glasses
- Uses: draws in the world (real-size outlines and the nail spot on the wall itself), leaves your body free (both hands for hammer, nail and frame; eyes stay on the wall), shares your view (the plan sits on the wall you're looking at, from where you stand).
- Why it's better than the phone or laptop version: a phone AR app can show a frame on a wall, but you can't hold a phone up while you hammer, and a paper plan with a tape measure means measuring, marking and re-measuring every nail. On glasses the mark is already on the wall while your hands do the work.

## Product or overlay
- Type: overlay: it responds to a real wall.
- What the real version would sense: the wall plane and the floor (SPECS world query), so outlines sit flat on the real wall at true height.
- Stand-in for the preview: a virtual wall, 300 cm wide x 260 cm tall, light warm grey, standing on the preview floor 120 cm in front of the user (default). The Lens starts with one big "Wall found" button; pinching it places the wall and the gallery on it. This stands in for wall detection and is obvious in the scene. Everything after that is built for real.

## Where things live
- Where the user is looking during the main task: straight ahead at the wall, at 120-180 cm height, where the frames and the nail crosshair are.
- Virtual wall (stand-in): 300 x 260 cm, 120 cm in front of the start position, facing the user, bottom edge on the floor (default).
- Frame outlines: drawn flat on the wall at real size. Starting set (default): one 50 x 70 cm frame in the middle and two 30 x 40 cm frames either side, 8 cm apart, all centred on a gallery centre line 145 cm above the floor (default; common gallery hanging height). Outline: 1 cm bright white line; the active frame turns bright cyan with a soft fill.
- Gallery guides: a thin horizontal level line through the gallery centre (145 cm) and spacing ticks between neighbours. They show while dragging, then fade.
- Nail crosshair: bright orange, 6 cm across, on the wall at the nail point = top centre of the active frame minus the hanger drop (default drop 5 cm). Next to it, a label in 3 cm tall light text: "Nail: <height> cm from floor". A faint dashed line runs from the floor up to the crosshair like a ghost tape measure.
- Control dock: a small UI Kit panel about 55 cm from the user, 30 cm below eye level, slightly left, facing the user (default). It holds 2-3 large buttons at a time (at least 4 cm tall) and, in Hang mode, the hanger-drop slider. It follows lazily if the user walks, so it stays in reach but never covers the wall.

## Hands and input
- Place the wall (stand-in): pinch the "Wall found" button.
- Arrange: pinch and drag a frame outline (far-field ray pinch from where you stand). It moves only along the wall's surface. It snaps when its centre is within 2 cm of the level line or its gap to a neighbour is within 2 cm of an equal gap; the guide turns green when snapped.
- Start hanging: pinch "Start hanging" on the dock. Arranging locks.
- Hanger drop: a slider on the dock, 0-15 cm in 1 cm steps (default 5 cm). The crosshair moves live as it changes.
- Next frame: pinch "Hung it" on the dock. "Back" returns to the previous frame; "Edit layout" unlocks arranging.
- Targets are big and highlight when aimed at.
- Voice: none (default). Every action is a button.

## When things show
- "Wall found" button: shows at start, hides once the wall is placed.
- Frame outlines: show once the wall is placed; stay visible but dim to 40% in Hang mode, except the active frame.
- Gallery guides (level line, spacing ticks): show only while a frame is being dragged, fade 1 s after release.
- Nail crosshair, height label and ghost tape: only in Hang mode, only for the active frame.
- Dock buttons: only the buttons for the current step (Arrange: "Start hanging"; Hang: "Hung it", "Back", "Edit layout", slider).
- Hung frames: switch from outline to a filled, softly lit "hung" look with a small check mark.
- "Wall done" card: shows on the wall after the last frame, "3 of 3 hung · level", with a "Start over" button.
- If something needs attention out of view: when the next frame's nail spot is outside the user's view, a small orange arrow at the edge of view points toward it and a short chime plays.

## Done criteria
Each one can be checked in Lens Studio's preview.
1. Pinching "Wall found" places a 300 x 260 cm wall about 120 cm ahead, with three real-size outlines (50 x 70 cm and two 30 x 40 cm) centred on a level line 145 cm above the floor.
2. Dragging a frame outline moves it along the wall only; dropping it near the level line or an equal gap snaps it, and the guide turns green.
3. Pinching "Start hanging" highlights the first frame and shows an orange nail crosshair 5 cm below its top centre, labelled with its height from the floor in cm.
4. Moving the hanger-drop slider moves the crosshair and updates the height label live.
5. Pinching "Hung it" marks the frame hung, plays a chime and moves the crosshair to the next frame; after the third frame the "Wall done" card appears.

## Out of scope
- Real wall and floor detection (stand-in button and virtual wall).
- Recognising the user's actual frames or measuring them with the camera; frame sizes are a fixed starting set.
- Saving a layout between sessions.
- Choosing art or photos to preview inside the frames.
- More than one wall, or shared planning with another person.

## Risks and open questions
- Real accuracy is feel unproven: whether SPECS tracking holds the crosshair steady to within a few millimetres on a real wall can only be checked on the glasses.
- Hammering with glasses on: the Lens should never cover the nail spot with UI; the crosshair is an outline so the real wall shows through it.
- Dragging frames from about 1.2 m away relies on far-field pinch; on glasses, fine positioning may feel harder than in the preview (feel unproven).
- The stand-in wall is a fixed size; real walls vary.

## Version 2 additions
After trying v1, Son asked for "more feature, more rich, more fun" (Dec 2). The agent proposed these; all values are (default). v1 behaviour stays the default, so done criteria 1-5 keep passing.

- **Layout presets.** Three big chips on the dock in Arrange mode: Row (v1's three frames), Grid (four 40 x 50 cm frames, 2 x 2, 8 cm gaps) and Salon (five mixed frames: 50 x 70, 40 x 50, 30 x 40, 30 x 40, 20 x 25 cm, around the 145 cm centre line). Pinching a chip glides the frames to their new spots over about 0.5 s.
- **Frame tray.** "Add frame" opens a row of four real sizes (20 x 25, 30 x 40, 40 x 50, 50 x 70 cm). Pinching one drops that frame onto the wall beside the gallery, ready to drag. "Remove" deletes the selected frame. Up to six frames.
- **Art preview.** A "Preview art" toggle fills every frame with a bright sample artwork, so you see the finished gallery before you drill a hole. "Shuffle art" deals a new set. Art is generated with CLAD's free Snap image generator, kept light and colourful because black shows as transparent.
- **Sofa guide.** A "Sofa" toggle places a real-size stand-in sofa (about 200 cm wide, back 85 cm high) against the wall under the gallery, plus a guide band 20-25 cm above the sofa back. The band turns green when the lowest frame sits inside it. (Common rule: art hangs 20-25 cm above furniture.)
- **Gallery opening.** Each "Hung it" gives a short sparkle and a small settle-bounce of the frame. After the last frame the wall's light warms up, the frames glow in one by one with a short synthesised fanfare, and the "Wall done" card becomes "Your gallery is open", showing frames hung, nails marked and "all level".

Done criteria, v2 (each checkable in the preview):
6. Pinching Grid or Salon moves the gallery into that layout (4 or 5 frames at the listed sizes, centred on 145 cm); pinching Row restores v1's three frames.
7. "Add frame" then a size adds a frame of that real size to the wall; "Remove" deletes the selected frame; the count never exceeds six.
8. "Preview art" fills every frame with artwork and turns it off again; "Shuffle art" changes the artwork.
9. "Sofa" shows the stand-in sofa and the 20-25 cm guide band; the band turns green when the lowest frame's bottom edge is inside it.
10. Hanging every frame plays the gallery-opening moment and shows "Your gallery is open" with the right number of frames hung.

## Build notes for CLAD
- Build for SPECS so it runs and can be demonstrated in Lens Studio's preview. No SPECS device is available.
- Use Spectacles Interaction Kit (SIK) and UI Kit for all interactions, so they work with the mouse in Interactive Preview and with LEAF.
- Build any stand-in exactly as described above, and keep it obvious in the scene.
- Use real-world scale in centimeters. Keep content inside the user's view during the main task.
- The display is additive: black renders as transparent. Don't rely on black or very dark content to be seen; keep text light and readable from where the user stands.
- Get the basic flow working first, then add detail.
- Write LEAF scenarios for each done criterion, run them in preview, and report which pass. Say which criteria have no test.
- Don't record, identify, or follow people.

## After the build: judge it
This part is for you, after CLAD finishes.

1. **Does it work?** Ask your agent which LEAF tests passed and which done criteria have no test.
2. **Walk around it.** Open the preview in Interactive Preview. Use WASD to move, Q and E to go down and up, and right-drag (or hold Shift) to look around. Clicking acts as a pinch. Stand where a user would and look at the task.
3. **Ask the three questions.**
   - Does it use what I'm looking at?
   - Does it put something in my space, where it belongs?
   - Does it free my hands or let me keep my eyes up?
   - Would it be just as good on a phone? If so, what would make it need the glasses?
4. **Check comfort.**
   - Everything I need is in view while I do the task. Nothing sits at the edges, behind me, or stuck to my face.
   - Every control is within reach of someone standing there.
   - Text reads easily from where I stand. No dark UI disappearing.
   - Things show when needed and get out of the way.
5. **Label what you know.** Write "logic proven" next to anything the tests and preview show working, and "feel unproven" next to anything only real glasses could tell you (comfort over time, real hand tracking, real recognition).
6. **Fix with design notes, not code.** Tell your agent what to change in design terms, for example: "Move the step card 15 cm lower and next to the pan. Make the Next button twice as big. Re-run the tests." If a fix takes under a minute, like nudging a panel, do it yourself in the scene.
7. **Submit.** Record a video under 3 minutes of your Lens in the preview, public on YouTube. Make your repo public with your Lens Studio project and this `devpost/` folder. Details are on the hackathon site: https://learn-specs.devpost.com/resources
