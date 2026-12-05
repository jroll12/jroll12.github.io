"""Render both deliverables: full-song 16:9 and a 30 s 9:16 short.

Usage: python3 tools/render_all.py [wide|tall ...]   (default: both)

Fan-out: each video is split into frame ranges rendered by parallel processes.
Reduce: ranges are concatenated losslessly, then the audio is muxed in.
"""
import json
import subprocess
import sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parent.parent
AUDIO = ROOT / "audio/three-days-later.mp3"
RENDERS = ROOT / "renders"
WORKERS = 4
SHORT_START = 220.78   # "Three days later" of the final chorus starts at 220.86 s
SHORT_LEN = 30.0

F = np.load(ROOT / "data/features.npz")
FPS = int(F["fps"])
NSONG = len(F["bass"])

JOBS = {
    "wide": dict(frames=NSONG, extra=[], out="three-days-later_16x9.mp4",
                 audio=["-i", str(AUDIO)], afilter=None),
    "tall": dict(frames=int(round(SHORT_LEN * FPS)),
                 extra=["--song-offset", str(SHORT_START), "--length", str(SHORT_LEN)],
                 out="three-days-later_9x16_short.mp4",
                 audio=["-ss", str(SHORT_START), "-t", str(SHORT_LEN), "-i", str(AUDIO)],
                 afilter=f"afade=t=in:d=0.08,afade=t=out:st={SHORT_LEN - 1.5}:d=1.5"),
}


def run(cmd):
    print("+", " ".join(cmd), flush=True)
    subprocess.run(cmd, check=True)


def build(fmt):
    job = JOBS[fmt]
    n = job["frames"]
    seg_dir = RENDERS / f"segments_{fmt}"
    seg_dir.mkdir(parents=True, exist_ok=True)
    bounds = np.linspace(0, n, WORKERS + 1).astype(int)
    segs = []
    cmds = []
    for k in range(WORKERS):
        seg = seg_dir / f"seg{k}.mp4"
        segs.append(seg)
        cmds.append([sys.executable, "-I", str(ROOT / "tools/render.py"), "--format", fmt,
                     "--from", str(bounds[k]), "--to", str(bounds[k + 1]), "--out", str(seg)]
                    + job["extra"])
    with ThreadPoolExecutor(WORKERS) as ex:
        list(ex.map(run, cmds))

    lst = seg_dir / "list.txt"
    lst.write_text("".join(f"file '{s}'\n" for s in segs))
    silent = seg_dir / "video.mp4"
    run(["ffmpeg", "-v", "error", "-y", "-f", "concat", "-safe", "0", "-i", str(lst),
         "-c", "copy", str(silent)])
    out = RENDERS / job["out"]
    cmd = ["ffmpeg", "-v", "error", "-y", "-i", str(silent)] + job["audio"]
    if job["afilter"]:
        cmd += ["-af", job["afilter"]]
    cmd += ["-map", "0:v", "-map", "1:a", "-c:v", "copy", "-c:a", "aac", "-b:a", "256k",
            "-shortest", "-movflags", "+faststart", str(out)]
    run(cmd)
    print(f"done: {out}", flush=True)


if __name__ == "__main__":
    for fmt in (sys.argv[1:] or ["wide", "tall"]):
        build(fmt)
