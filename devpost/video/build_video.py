#!/usr/bin/env python3
"""Build the Hang Right demo video (1920x1080, YouTube) from script.json.

Each segment is either a title card drawn by ffmpeg or a clip recorded from the
Lens Studio preview (clips/<id>.mp4). Narration comes from macOS `say`; each
segment lasts as long as its narration plus a short beat. A clip shorter than
its narration holds its last frame; a longer one is trimmed. A missing clip
renders as a labelled placeholder so the timing can be checked early.

    python3 build_video.py            # writes hang-right-demo.mp4 next to this file
"""
import json
import re
import shutil
import subprocess
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
W, H, FPS = 1920, 1080, 30
FONT = "/System/Library/Fonts/Avenir Next.ttc"
BG = "0x14171d"
ACCENT = "0xff9a3c"   # the nail-crosshair orange


def run(args):
    p = subprocess.run(args, capture_output=True, text=True)
    if p.returncode != 0:
        sys.exit(f"command failed: {' '.join(map(str, args[:8]))}...\n{p.stderr[-2000:]}")
    return p.stdout


def esc(t):
    return (t.replace("\\", r"\\").replace(":", r"\:").replace("'", "’")
             .replace("%", r"\%").replace(",", r"\,"))


def wrap(t, n):
    words, lines, cur = t.split(), [], ""
    for w in words:
        if cur and len(cur) + len(w) + 1 > n:
            lines.append(cur)
            cur = w
        else:
            cur = f"{cur} {w}".strip()
    if cur:
        lines.append(cur)
    return "\n".join(lines)


def duration(path):
    return float(run(["ffprobe", "-v", "error", "-show_entries", "format=duration",
                      "-of", "csv=p=0", str(path)]).strip())


def narrate(spec, seg, audio_dir):
    gap = int(spec.get("sentence_gap_ms", 400))
    parts = [s.strip() for s in re.split(r"(?<=[.!?])\s+", seg["say"]) if s.strip()]
    text = f" [[slnc {gap}]] ".join(parts)
    aiff, m4a = audio_dir / f"{seg['id']}.aiff", audio_dir / f"{seg['id']}.m4a"
    subprocess.run(["say", "-v", spec.get("voice", "Samantha"), "-r", str(spec.get("rate", 165)),
                    "-o", str(aiff), text], check=True)
    run(["ffmpeg", "-y", "-loglevel", "error", "-i", str(aiff), "-ar", "48000", "-ac", "2", str(m4a)])
    aiff.unlink()
    return m4a, duration(m4a)


def caption_filter(caption):
    if not caption:
        return ""
    cap = esc(wrap(caption, 64))
    return (f",drawbox=x=0:y=ih-150:w=iw:h=150:color=0x0b0d11@0.82:t=fill,"
            f"drawbox=x=0:y=ih-150:w=10:h=150:color={ACCENT}:t=fill,"
            f"drawtext=fontfile='{FONT}':text='{cap}':fontcolor=white:fontsize=50:"
            f"line_spacing=10:x=70:y=h-150+(150-text_h)/2")


def side_filter(caption):
    """Portrait preview clip on the left, caption in a panel on the right."""
    cap = esc(wrap(caption, 24))
    return (f",drawbox=x=1090:y=0:w=8:h=ih:color={ACCENT}@0.0:t=fill,"
            f"drawtext=fontfile='{FONT}':text='LENS STUDIO PREVIEW · SPECS 27':fontcolor={ACCENT}:fontsize=30:"
            f"x=1130:y=330,"
            f"drawbox=x=1130:y=380:w=90:h=6:color={ACCENT}:t=fill,"
            f"drawtext=fontfile='{FONT}':text='{cap}':fontcolor=white:fontsize=64:line_spacing=18:"
            f"x=1130:y=420")


def card_filter(title, sub):
    t, s = esc(title), esc(wrap(sub, 52))
    return (f"drawbox=x=(iw-120)/2:y=330:w=120:h=8:color={ACCENT}:t=fill,"
            f"drawtext=fontfile='{FONT}':text='{t}':fontcolor=white:fontsize=128:"
            f"x=(w-text_w)/2:y=380,"
            f"drawtext=fontfile='{FONT}':text='{s}':fontcolor=0xd9dee8:fontsize=52:"
            f"line_spacing=16:x=(w-text_w)/2:y=580")


def main():
    spec = json.load(open(HERE / "script.json"))
    work, audio = HERE / "work", HERE / "work" / "audio"
    audio.mkdir(parents=True, exist_ok=True)
    clips, total = [], 0.0
    for seg in spec["segments"]:
        sid = seg["id"]
        m4a, said = narrate(spec, seg, audio)
        dur = round(said + 1.2, 2)
        out = work / f"{sid}.mp4"
        src = HERE / "clips" / f"{sid}.mp4"
        common = ["-c:v", "libx264", "-preset", "medium", "-crf", "18", "-pix_fmt", "yuv420p",
                  "-r", str(FPS), "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-ac", "2",
                  "-t", str(dur), "-movflags", "+faststart", str(out)]
        audio_in = ["-itsoffset", "0.5", "-i", str(m4a)]
        if seg["type"] == "clip" and src.exists():
            # Preview recordings come at about 10 fps: interpolate to 30, and let the clip
            # run its full length (up to 6 s past the narration) so the action finishes.
            dur = round(max(dur, min(duration(src), said + 6)), 2)
            common[common.index("-t") + 1] = str(dur)
            vf = (f"[0:v]minterpolate=fps={FPS}:mi_mode=mci:mc_mode=aobmc:vsbmc=1,"
                  f"scale=-2:{H}:flags=lanczos,setsar=1,"
                  f"pad={W}:{H}:180:0:color={BG},"
                  f"tpad=stop_mode=clone:stop_duration={dur}{side_filter(seg['caption'])}[v];"
                  f"[1:a]apad[a]")
            run(["ffmpeg", "-y", "-loglevel", "error", "-i", str(src), *audio_in,
                 "-filter_complex", vf, "-map", "[v]", "-map", "[a]", *common])
            kind = "clip"
        else:
            if seg["type"] == "card":
                vf = card_filter(seg["title"], seg["sub"])
                kind = "card"
            else:
                vf = card_filter(f"[ {sid} ]", "preview clip goes here") + caption_filter(seg["caption"])
                kind = "PLACEHOLDER"
            run(["ffmpeg", "-y", "-loglevel", "error", "-f", "lavfi",
                 "-i", f"color=c={BG}:s={W}x{H}:r={FPS}", *audio_in,
                 "-filter_complex", f"[0:v]{vf}[v];[1:a]apad[a]", "-map", "[v]", "-map", "[a]", *common])
        clips.append(out)
        total += dur
        print(f"  {sid:12} {dur:6.2f}s  {kind}")

    lst = work / "list.txt"
    lst.write_text("".join(f"file '{c}'\n" for c in clips))
    final = HERE / "hang-right-demo.mp4"
    run(["ffmpeg", "-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", str(lst),
         "-c", "copy", "-movflags", "+faststart", str(final)])
    print(f"\n  {final.name}: {duration(final):.1f}s, {final.stat().st_size / 1e6:.1f} MB")
    if duration(final) >= 180:
        print("  WARNING: 3 minutes or longer; judges may stop at 3:00. Shorten the script.")
    shutil.rmtree(work, ignore_errors=True)


if __name__ == "__main__":
    main()
