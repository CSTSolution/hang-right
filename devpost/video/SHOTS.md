# Hang Right demo: shot list

Video: 1920x1080, under 3 minutes (draft timing 1:58), public on YouTube. Narration is macOS `say` (Samantha) and the captions are burned in, so the video reads with the sound off. No music.

Every clip is a real recording of the Lens running in Lens Studio's Interactive Preview (SPECS 27 device), captured with the Preview panel's `recordVideo` (up to 30 s per take) while pinches and drags are injected with `PreviewInteractTool` / `InjectPreviewGesture`. Clips go in `clips/<id>.mp4`; `build_video.py` trims or holds each one to its narration.

| Clip | Start state | Action during the take | Must be visible |
|---|---|---|---|
| `03-wall` | Lens just started, "Wall found" button in view | pinch Wall found | stand-in wall appears, three outlines at 145 cm |
| `04-presets` | Arrange mode, Row layout | pinch Grid, then Salon; open the tray, add a 20 x 25 frame | frames gliding between layouts |
| `05-art` | Salon layout | toggle Preview art, then Shuffle art | frames fill with bright art, then change |
| `06-arrange` | Row layout, art off | drag the right frame away and back until it snaps | level line and gap guide turn green |
| `07-sofa` | Row layout | toggle Sofa; drag the gallery down into the band | sofa at real size, band turns green |
| `08-nail` | Arrange done | pinch Start hanging; move the hanger-drop slider 5 to 8 cm | crosshair + "Nail: N cm from floor" moves |
| `09-hung` | Hang mode, frame 1 | pinch Hung it twice; turn so the next nail is off view | check mark + chime, arrow toward the next frame |
| `10-open` | Hang mode, last frame | pinch Hung it; step back (S) to see the whole wall | gallery-opening glow + "Your gallery is open" |

Framing: start ~120 cm from the wall like a real user. For `04`, `05`, `07` and `10`, step back so the whole gallery fits; the SPECS view is narrow (about 87 cm of wall at 120 cm).
