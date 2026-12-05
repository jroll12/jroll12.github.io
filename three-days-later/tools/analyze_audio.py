"""Per-frame audio features for the visualizer.

Usage: python3 tools/analyze_audio.py <audio> <out.npz> [--fps 30]

Everything is precomputed for the whole song, including the smoothing, so the
renderer can draw any frame on its own and chunks can render in parallel with
no seams.
"""
import subprocess
import sys

import numpy as np

src, out = sys.argv[1], sys.argv[2]
FPS = int(sys.argv[sys.argv.index("--fps") + 1]) if "--fps" in sys.argv else 30
SR = 22050

pcm = subprocess.run(["ffmpeg", "-v", "error", "-i", src, "-ac", "1", "-ar", str(SR),
                      "-f", "f32le", "-"], capture_output=True, check=True).stdout
x = np.frombuffer(pcm, np.float32)
dur = len(x) / SR
N = int(np.ceil(dur * FPS))

WIN = 2048
win = np.hanning(WIN).astype(np.float32)
xp = np.pad(x, (WIN, WIN))
centres = (np.arange(N) / FPS * SR).astype(int) + WIN
frames = np.stack([xp[c - WIN // 2:c + WIN // 2] for c in centres]) * win
mag = np.abs(np.fft.rfft(frames, axis=1)) ** 2
freqs = np.fft.rfftfreq(WIN, 1 / SR)

# 64 log-spaced bands, 40 Hz to 10 kHz
NB = 64
edges = np.geomspace(40, 10000, NB + 1)
bands = np.zeros((N, NB), np.float32)
for b in range(NB):
    sel = (freqs >= edges[b]) & (freqs < edges[b + 1])
    if not sel.any():  # very narrow low bands: take nearest bin
        sel = np.zeros_like(freqs, bool)
        sel[np.argmin(np.abs(freqs - np.sqrt(edges[b] * edges[b + 1])))] = True
    bands[:, b] = mag[:, sel].mean(axis=1)
db = 10 * np.log10(bands + 1e-10)

# Normalise each band to its own range so highs move as much as lows.
lo = np.percentile(db, 8, axis=0)
hi = np.percentile(db, 99.5, axis=0)
spec = np.clip((db - lo) / (hi - lo + 1e-6), 0, 1) ** 1.6


def envelope(v, attack, release):
    o = np.zeros_like(v)
    s = 0.0
    for i, val in enumerate(v):
        k = attack if val > s else release
        s += (val - s) * k
        o[i] = s
    return o


spec_s = np.stack([envelope(spec[:, b], 0.65, 0.18) for b in range(NB)], axis=1)

# Bass: 30-140 Hz power, normalised to song range.
bsel = (freqs >= 30) & (freqs < 140)
bass_db = 10 * np.log10(mag[:, bsel].mean(axis=1) + 1e-10)
bl, bh = np.percentile(bass_db, 10), np.percentile(bass_db, 99.5)
bass_raw = np.clip((bass_db - bl) / (bh - bl), 0, 1)
bass = envelope(bass_raw ** 2.2, 0.7, 0.12)

# Kick hits: positive jumps in bass power, decaying flash.
flux = np.maximum(0, np.diff(bass_db, prepend=bass_db[0]))
thr = np.percentile(flux, 93)
kick = np.zeros(N, np.float32)
last = -99
for i in range(N):
    if flux[i] > thr and i - last > 6:
        kick[i] = min(1.0, flux[i] / (thr * 2.0))
        last = i
kick_env = envelope(kick, 1.0, 0.16)

# Overall loudness, slow.
rms = np.sqrt((frames ** 2).mean(axis=1))
rdb = 20 * np.log10(rms + 1e-9)
rl, rh = np.percentile(rdb, 5), np.percentile(rdb, 99.5)
energy = envelope(np.clip((rdb - rl) / (rh - rl), 0, 1), 0.05, 0.02)

# Particle travel: integrates bass so dust surges on hits.
travel = np.cumsum(0.35 + 1.6 * bass) / FPS

np.savez_compressed(out, fps=FPS, dur=dur, spec=spec_s.astype(np.float32),
                    bass=bass.astype(np.float32), kick=kick_env.astype(np.float32),
                    energy=energy.astype(np.float32), travel=travel.astype(np.float32))
print(f"frames={N} dur={dur:.2f}s kicks={int((kick > 0).sum())} "
      f"bass mean={bass.mean():.2f} spec mean={spec_s.mean():.2f}")
