"""Cut the Sound Reason logo into layers: SR disc, crown, wordmark.

Usage: python3 tools/prep_logo.py <logo-image> <out-dir>
Writes disc.png, crown.png, wordmark.png (RGBA) and logo.json (disc geometry).
"""
import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

src, out = Path(sys.argv[1]), Path(sys.argv[2])
out.mkdir(parents=True, exist_ok=True)
im = Image.open(src).convert("RGB")
a = np.asarray(im).astype(np.float32)
H, W, _ = a.shape
lum = a.mean(axis=2)
R, G, B = a[..., 0], a[..., 1], a[..., 2]

# Disc: the big black circle. Close the cream specks, then find rows/cols that
# contain a long dark run (the thin dashed rays only make short runs).
redish = (R - (G + B) / 2) > 30
dark = ((lum < 90) & ~redish).astype(np.float32)
closed = np.asarray(Image.fromarray((dark * 255).astype(np.uint8)).filter(ImageFilter.BoxBlur(4))) > 100


def max_run(line):
    best = cur = 0
    for v in line:
        cur = cur + 1 if v else 0
        best = max(best, cur)
    return best


row_ok = np.array([max_run(closed[y]) > 120 for y in range(H)])
col_ok = np.array([max_run(closed[:, x]) > 120 for x in range(W)])
ys, xs = np.where(row_ok)[0], np.where(col_ok)[0]
y0, y1, x0, x1 = ys.min(), ys.max(), xs.min(), xs.max()
cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
r = min(y1 - y0, x1 - x0) / 2
print(f"disc centre=({cx:.1f},{cy:.1f}) r={r:.1f} rows {y0}-{y1} cols {x0}-{x1}")

rr = r - 3  # trim the rough paper edge
pad = int(np.ceil(rr))
box = (int(cx - pad), int(cy - pad), int(cx + pad), int(cy + pad))
disc = im.crop(box).convert("RGBA")
ss = 4
mask = Image.new("L", (disc.width * ss, disc.height * ss), 0)
ImageDraw.Draw(mask).ellipse([0, 0, disc.width * ss - 1, disc.height * ss - 1], fill=255)
disc.putalpha(mask.resize(disc.size, Image.LANCZOS))
disc.save(out / "disc.png")


def red_layer(y_from, y_to, name):
    """Extract red ink between two rows as a flat-colour RGBA cutout."""
    redness = np.clip((R - (G + B) / 2 - 60) / 45, 0, 1)
    band = np.zeros_like(redness)
    band[y_from:y_to] = redness[y_from:y_to]
    ys, xs = np.where(band > 0.6)
    bx0, bx1 = max(xs.min() - 4, 0), min(xs.max() + 5, W)
    by0, by1 = max(ys.min() - 4, 0), min(ys.max() + 5, H)
    alpha = (band[by0:by1, bx0:bx1] * 255).astype(np.uint8)
    rgba = np.zeros((by1 - by0, bx1 - bx0, 4), np.uint8)
    rgba[..., 0], rgba[..., 1], rgba[..., 2] = 178, 58, 36  # logo vermilion
    rgba[..., 3] = alpha
    img = Image.fromarray(rgba, "RGBA").filter(ImageFilter.SMOOTH)
    img.save(out / f"{name}.png")
    print(f"{name}: box x{bx0}-{bx1} y{by0}-{by1}")
    return [int(bx0), int(by0), int(bx1), int(by1)]


crown_box = red_layer(0, int(cy - r) - 5, "crown")
word_box = red_layer(int(cy + r) + 5, H, "wordmark")

json.dump({"size": [W, H], "disc": {"cx": cx, "cy": cy, "r": rr},
           "crown": crown_box, "wordmark": word_box},
          open(out / "logo.json", "w"), indent=2)
