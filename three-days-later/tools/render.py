"""Sound Reason audio visualizer: renders frames and pipes them to ffmpeg.

Usage:
  python3 tools/render.py --format wide|tall --from F0 --to F1 --out seg.mp4
                          [--song-offset SECONDS] [--length SECONDS] [--still frame.png]

Frame i of the output shows song time (song_offset + i / fps). Every frame is a
pure function of its index and the precomputed features, so ranges can be
rendered in parallel and concatenated without seams.
"""
import argparse
import json
import math
import subprocess
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont, ImageChops

ROOT = Path(__file__).resolve().parent.parent
ap = argparse.ArgumentParser()
ap.add_argument("--format", choices=["wide", "tall"], default="wide")
ap.add_argument("--from", dest="f0", type=int, default=0)
ap.add_argument("--to", dest="f1", type=int, default=None)
ap.add_argument("--out", default=None)
ap.add_argument("--song-offset", type=float, default=0.0)
ap.add_argument("--length", type=float, default=None, help="output length in s (tall)")
ap.add_argument("--still", default=None, help="write one PNG of frame --from")
args = ap.parse_args()

F = np.load(ROOT / "data/features.npz")
FPS = int(F["fps"])
SPEC, BASS, KICK, ENERGY, TRAVEL = F["spec"], F["bass"], F["kick"], F["energy"], F["travel"]
NSONG = len(BASS)
OUT_LEN = args.length if args.length else (NSONG / FPS - args.song_offset)
NOUT = int(round(OUT_LEN * FPS))
if args.f1 is None:
    args.f1 = NOUT

# ---------------------------------------------------------------- palette
INK = (14, 12, 11)
CREAM = (241, 230, 207)
VERMILION = (178, 58, 36)
ORANGE = (214, 104, 48)
GOLD = (226, 168, 66)
LAYER_COLS = [VERMILION, ORANGE, GOLD, CREAM]

WIDE = args.format == "wide"
W, H = (1920, 1080) if WIDE else (1080, 1920)
CX, CY = (960, 515) if WIDE else (540, 860)
RD = 178 if WIDE else 205           # disc radius
R0 = RD + 14                        # wing base radius
AMP = 250 if WIDE else 265          # wing max extension
FONT = str(ROOT / "assets/fonts/BebasNeue-Regular.ttf")
HORIZON = 0.74 if WIDE else 0.85
rng = np.random.default_rng(7)


def ease_out_back(x, s=1.6):
    x = min(max(x, 0.0), 1.0) - 1
    return 1 + (s + 1) * x ** 3 + s * x ** 2


def smoothstep(a, b, x):
    t = min(max((x - a) / (b - a), 0.0), 1.0)
    return t * t * (3 - 2 * t)


# ---------------------------------------------------------------- static background
def make_background():
    ys = np.linspace(0, 1, H)[:, None]
    xs = np.linspace(0, 1, W)[None, :]
    horizon = HORIZON
    # sky: ink at top, warm ember near the horizon
    t = np.clip((ys / horizon) ** 2.2, 0, 1)
    sky = np.zeros((H, W, 3), np.float32)
    top, low = np.array([12, 10, 10]), np.array([92, 34, 20])
    sky[:] = top + (low - top) * t[..., None]
    # radial glow behind the logo
    d = np.sqrt(((xs - CX / W) * (W / H)) ** 2 + (ys - CY / H) ** 2)
    glow = np.exp(-(d / 0.42) ** 2)[..., None]
    sky += glow * np.array([70, 30, 16])
    # horizon haze
    hz = np.exp(-((ys - horizon) / 0.05) ** 2)[..., None]
    sky += hz * np.array([60, 30, 18])
    img = Image.fromarray(np.clip(sky, 0, 255).astype(np.uint8), "RGB")

    # mirrored walled city: draw the left half, flip for the right
    half = Image.new("L", (W // 2 + 2, H), 0)
    hills = Image.new("L", (W // 2 + 2, H), 0)
    dh, dc = ImageDraw.Draw(hills), ImageDraw.Draw(half)
    gy = int(H * horizon) + (40 if WIDE else 60)
    sc = 1.0 if WIDE else 1.25
    pts = [(0, H)]
    for x in range(0, W // 2 + 3, 6):
        y = gy - 70 * sc - 40 * sc * math.sin(x / 160) - 25 * sc * math.sin(x / 57 + 1.3)
        pts.append((x, y))
    pts.append((W // 2 + 2, H))
    dh.polygon(pts, fill=255)
    r = np.random.default_rng(11)
    x = 0
    while x < W // 2 + 2:
        w = int(r.integers(22, 64) * sc)
        h = int(r.integers(20, 95) * sc)
        dc.rectangle([x, gy - h, x + w, H], fill=255)
        kind = r.random()
        if kind < 0.22:      # dome
            dc.ellipse([x + 2, gy - h - w * 0.55, x + w - 2, gy - h + w * 0.45], fill=255)
        elif kind < 0.34:    # tower
            tw = max(10, w // 3)
            th = int(r.integers(60, 150 if WIDE else 110) * sc)
            dc.rectangle([x + w // 2 - tw // 2, gy - h - th, x + w // 2 + tw // 2, gy - h], fill=255)
            dc.polygon([(x + w // 2 - tw // 2 - 3, gy - h - th), (x + w // 2, gy - h - th - tw * 1.4),
                        (x + w // 2 + tw // 2 + 3, gy - h - th)], fill=255)
        x += w - int(r.integers(0, 10))
    # city wall with crenellations
    wall_top = gy - int(18 * sc)
    dc.rectangle([0, wall_top, W // 2 + 2, H], fill=255)
    for cx_ in range(0, W // 2 + 2, int(18 * sc)):
        dc.rectangle([cx_, wall_top - int(9 * sc), cx_ + int(9 * sc), wall_top], fill=255)
    # cypress trees on the outer edges
    for tx in (60, 150, 230):
        tx = int(tx * sc)
        th = int(r.integers(170, 260) * sc) * (1.0 if WIDE else 0.75)
        prof = []
        for k in range(21):           # spindle: widest low, tapering to a point
            tt = k / 20
            hw_ = 14 * sc * math.sin(math.pi * min(1.0, tt * 1.15)) ** 0.5 * (1 - tt) ** 0.35
            prof.append((tx + hw_, gy + 40 - th * tt))
        prof += [(2 * tx - x_, y_) for x_, y_ in reversed(prof)]
        dc.polygon(prof, fill=255)
    full_hills = Image.new("L", (W, H))
    full_city = Image.new("L", (W, H))
    full_hills.paste(hills, (0, 0))
    full_hills.paste(hills.transpose(Image.FLIP_LEFT_RIGHT), (W // 2 - 2, 0))
    full_city.paste(half, (0, 0))
    full_city.paste(half.transpose(Image.FLIP_LEFT_RIGHT), (W // 2 - 2, 0))
    img.paste((34, 18, 15), (0, 0, W, H), full_hills.filter(ImageFilter.GaussianBlur(1.5)))
    # thin warm rim light on the city edge, then the silhouette itself
    rim = full_city.filter(ImageFilter.GaussianBlur(3))
    img.paste((120, 52, 28), (0, -2, W, H - 2), rim.point(lambda v: int(v * 0.35)))
    img.paste((10, 8, 8), (0, 0, W, H), full_city)
    # vignette
    v = np.asarray(img).astype(np.float32)
    vig = 1 - 0.55 * np.clip((np.sqrt(((xs - 0.5) * (W / H)) ** 2 + (ys - 0.5) ** 2) - 0.25) / 0.75, 0, 1) ** 1.4
    v *= vig[..., None]
    return Image.fromarray(np.clip(v, 0, 255).astype(np.uint8), "RGB")


def make_rays(size):
    """Dashed sunburst like the logo, drawn once at 2x and rotated per frame."""
    S = size * 2
    im = Image.new("L", (S, S), 0)
    d = ImageDraw.Draw(im)
    c = S / 2
    n = 40
    rr = np.random.default_rng(3)
    for k in range(n):
        a = 2 * math.pi * k / n + rr.uniform(-0.03, 0.03)
        r_in = (RD + 120) * 2 + rr.uniform(0, 60)
        r_out = S / 2 * rr.uniform(0.78, 1.0)
        seg = rr.uniform(26, 60)
        gap = rr.uniform(14, 30)
        r_ = r_in
        while r_ < r_out:
            r2 = min(r_ + seg * rr.uniform(0.6, 1.4), r_out)
            d.line([(c + r_ * math.sin(a), c - r_ * math.cos(a)),
                    (c + r2 * math.sin(a), c - r2 * math.cos(a))], fill=255, width=7)
            r_ = r2 + gap
    im = im.resize((size, size), Image.LANCZOS)
    # fade the rays toward the outside
    yy, xx = np.mgrid[0:size, 0:size]
    dist = np.sqrt((xx - size / 2) ** 2 + (yy - size / 2) ** 2) / (size / 2)
    fade = np.clip(1.1 - dist, 0, 1) ** 0.8
    return Image.fromarray((np.asarray(im) * fade).astype(np.uint8), "L")


BG_PAD = 1.06
_y = np.linspace(0, 1, H)[:, None]
SKY_MASK = Image.fromarray((np.clip((HORIZON + 0.02 - _y) / 0.12, 0, 1) * 255
                            * np.ones((1, W))).astype(np.uint8), "L")
bg_base = make_background()
bg_big = bg_base.resize((int(W * BG_PAD), int(H * BG_PAD)), Image.BICUBIC)
RAY_SIZE = int(max(W, H) * 1.25)
rays = make_rays(RAY_SIZE)

disc_src = Image.open(ROOT / "assets/logo/disc.png").convert("RGBA")
crown_src = Image.open(ROOT / "assets/logo/crown.png").convert("RGBA")
word_src = Image.open(ROOT / "assets/logo/wordmark.png").convert("RGBA")


def recolor(img, rgb):
    out = Image.new("RGBA", img.size, rgb + (0,))
    out.putalpha(img.getchannel("A"))
    return out


crown_img = recolor(crown_src, VERMILION)
word_cream = recolor(word_src, CREAM)

# grain tiles
# soft, half-resolution grain: reads as film, costs far fewer bits than pixel noise
GRAIN = [Image.fromarray(np.clip(128 + rng.normal(0, 5, (H // 2, W // 2)), 0, 255).astype(np.uint8), "L")
         .resize((W, H), Image.BILINEAR) for _ in range(4)]

# particles
NP = 240 if WIDE else 260
P_ANG = rng.uniform(0, 2 * math.pi, NP)
P_PH = rng.uniform(0, 1, NP)
P_SPD = rng.uniform(0.05, 0.16, NP)
P_SIZE = rng.uniform(1.2, 3.6, NP)
P_GOLD = rng.random(NP) < 0.25
P_MAXR = math.hypot(W, H) * 0.55


# ---------------------------------------------------------------- text layers
def text_layer():
    lay = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(lay)

    def spaced(text, size, y, fill, track):
        f = ImageFont.truetype(FONT, size)
        widths = [d.textlength(ch, font=f) for ch in text]
        total = sum(widths) + track * (len(text) - 1)
        x = (W - total) / 2
        for ch, w in zip(text, widths):
            d.text((x, y), ch, font=f, fill=fill)
            x += w + track
        return total

    if WIDE:
        spaced("THREE DAYS LATER", 78, 905, CREAM + (255,), 10)
        wm = word_cream.resize((int(word_cream.width * 0.42), int(word_cream.height * 0.42)), Image.LANCZOS)
        wm = wm.crop((0, 0, wm.width, int(wm.height * 0.62)))  # drop the underline
        lay.alpha_composite(wm, ((W - wm.width) // 2, 995))
    else:
        wm = word_cream.resize((int(word_cream.width * 0.8), int(word_cream.height * 0.8)), Image.LANCZOS)
        wm = wm.crop((0, 0, wm.width, int(wm.height * 0.62)))
        lay.alpha_composite(wm, ((W - wm.width) // 2, 190))
        spaced("THREE DAYS LATER", 104, 1205, CREAM + (255,), 11)
    return lay


TEXT = text_layer()


def cta_pill(scale=1.0, label="FULL SONG ON THE CHANNEL"):
    """'FULL SONG ON THE CHANNEL' pill for the tall cut."""
    f = ImageFont.truetype(FONT, int(50 * scale))
    tmp = ImageDraw.Draw(Image.new("L", (1, 1)))
    tw = sum(tmp.textlength(c, font=f) for c in label) + 5 * scale * (len(label) - 1)
    pw, ph = int(tw + 90 * scale), int(86 * scale)
    pill = Image.new("RGBA", (pw, ph), (0, 0, 0, 0))
    d = ImageDraw.Draw(pill)
    d.rounded_rectangle([0, 0, pw - 1, ph - 1], radius=ph // 2, fill=VERMILION + (255,))
    x = 45 * scale
    for c in label:
        d.text((x, ph / 2 - 30 * scale), c, font=f, fill=CREAM + (255,))
        x += tmp.textlength(c, font=f) + 5 * scale
    return pill


PILL = cta_pill() if not WIDE else None


def end_card():
    lay = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(lay)

    def centered(text, size, y, fill, track):
        f = ImageFont.truetype(FONT, size)
        widths = [d.textlength(ch, font=f) for ch in text]
        total = sum(widths) + track * (len(text) - 1)
        x = (W - total) / 2
        for ch, w in zip(text, widths):
            d.text((x, y), ch, font=f, fill=fill)
            x += w + track

    centered("WANT THE", 96, 610, CREAM + (255,), 10)
    centered("FULL SONG?", 190, 700, CREAM + (255,), 12)
    big = cta_pill(1.25, "LISTEN ON THE CHANNEL")
    lay.alpha_composite(big, ((W - big.width) // 2, 960))
    centered("THREE DAYS LATER  /  FULL 4:34 VERSION", 46, 1110, GOLD + (255,), 6)
    return lay


END = end_card() if not WIDE else None


# ---------------------------------------------------------------- per-frame pieces
THETA = np.linspace(0.04, math.pi * 0.97, 220)   # 0 = top, pi = bottom (right side)


def wing_radius(fi, gain):
    s = SPEC[max(fi, 0)]
    # low bands at the top of the ring, highs toward the bottom
    u = (THETA - THETA[0]) / (THETA[-1] - THETA[0])
    bands = np.interp(u ** 0.85 * 60, np.arange(len(s)), s)
    k = np.exp(-0.5 * (np.arange(-9, 10) / 3.2) ** 2)
    k /= k.sum()
    v = np.convolve(np.pad(bands, 9, mode="edge"), k, mode="valid")
    taper = 0.22 + 0.78 * np.clip(np.cos(u * math.pi * 0.5), 0, 1) ** 1.3
    e = 0.55 + 0.45 * ENERGY[max(fi, 0)]
    return R0 + AMP * gain * e * (v ** 2.0) * taper


def wing_polygon(r, cx, cy):
    right = [(cx + rr * math.sin(t), cy - rr * math.cos(t)) for t, rr in zip(THETA, r)]
    left = [(2 * cx - x, y) for (x, y) in right][::-1]   # mirror image
    return right + left


WS = int(2 * (R0 + AMP + 40))   # wing canvas size


def draw_wings(fi, bass):
    """Concentric colour bands: cream core, then gold, orange, vermilion.
    Outer bands also hold the shape from a few frames back, so peaks leave
    a coloured trail as they fall."""
    lay = Image.new("RGBA", (WS, WS), (0, 0, 0, 0))
    c = WS / 2
    core = wing_radius(fi, 0.82)
    band = 13 + 10 * bass
    for li, col in enumerate(LAYER_COLS):
        k = 3 - li                           # 3 = outermost
        r = np.maximum(core, wing_radius(fi - 2 * k, 0.82)) + band * k
        mask = Image.new("L", (WS, WS), 0)
        ImageDraw.Draw(mask).polygon(wing_polygon(r, c, c), fill=255)
        mask = mask.filter(ImageFilter.GaussianBlur(1.1))
        lay.paste(col + (255,), (0, 0, WS, WS), mask)
    return lay


def draw_particles(fi, layer, cx, cy):
    d = ImageDraw.Draw(layer)
    tr = TRAVEL[fi]
    for i in range(NP):
        p = (P_PH[i] + P_SPD[i] * tr) % 1.0
        rad = RD * 0.9 + p ** 1.6 * P_MAXR
        a = P_ANG[i] + 0.15 * math.sin(tr * 0.2 + i)
        x, y = cx + rad * math.cos(a), cy + rad * math.sin(a)
        if not (-10 < x < W + 10 and -10 < y < H + 10):
            continue
        alpha = smoothstep(0.0, 0.12, p) * (1 - smoothstep(0.75, 1.0, p))
        alpha *= 0.55 + 0.45 * BASS[fi]
        s = P_SIZE[i] * (0.6 + 1.4 * p)
        col = GOLD if P_GOLD[i] else CREAM
        d.ellipse([x - s, y - s, x + s, y + s], fill=col + (int(255 * alpha),))


def render(i):
    t_song = args.song_offset + i / FPS
    fi = min(int(round(t_song * FPS)), NSONG - 1)
    bass, kick, energy = float(BASS[fi]), float(KICK[fi]), float(ENERGY[fi])
    t_out = i / FPS
    intro = ease_out_back(t_out / 0.9) if (WIDE and args.song_offset == 0) else 1.0

    # camera: bass punch-in plus a kick shake
    zoom = 1.0 + 0.018 * bass + 0.012 * kick
    sx = 7 * kick * math.sin(fi * 2.3)
    sy = 6 * kick * math.cos(fi * 1.7)
    bw, bh = bg_big.size
    cw, ch = W * 1.03 / zoom, H * 1.03 / zoom      # keep a margin for the shake
    x0 = min(max((bw - cw) / 2 + sx, 0), bw - cw)
    y0 = min(max((bh - ch) / 2 + sy, 0), bh - ch)
    frame = bg_big.resize((W, H), Image.BILINEAR, box=(x0, y0, x0 + cw, y0 + ch)).convert("RGBA")
    cx, cy = CX + sx * 0.6, CY + sy * 0.6

    # rays
    ang = (fi / FPS) * 3.0
    rot = rays.rotate(ang, resample=Image.BILINEAR)
    rx, ry = int(cx - RAY_SIZE / 2), int(cy - RAY_SIZE / 2)
    ray_alpha = rot.point(lambda v, k=0.16 + 0.32 * bass + 0.2 * kick: int(v * k))
    ray_full = Image.new("L", (W, H), 0)
    ray_full.paste(ray_alpha, (rx, ry))
    ray_col = Image.new("RGBA", (W, H), CREAM + (255,))
    ray_col.putalpha(ImageChops.multiply(ray_full, SKY_MASK))
    frame.alpha_composite(ray_col)

    # particles behind the wings
    plyr = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    draw_particles(fi, plyr, cx, cy)
    frame.alpha_composite(plyr)

    # wings with glow
    wings = draw_wings(fi, bass)
    if intro < 1.0:
        sz = max(2, int(WS * max(intro, 0.02)))
        wings = wings.resize((sz, sz), Image.BILINEAR)
    small = wings.resize((wings.width // 4, wings.height // 4), Image.BILINEAR)
    glow = small.filter(ImageFilter.GaussianBlur(6 + 6 * bass)).resize(wings.size, Image.BILINEAR)
    ga = glow.getchannel("A").point(lambda v, k=0.75 + 0.5 * kick: min(255, int(v * k)))
    glow.putalpha(ga)
    wx, wy = int(cx - wings.width / 2), int(cy - wings.height / 2)
    frame.alpha_composite(glow, (wx, wy))
    frame.alpha_composite(wings, (wx, wy))

    # ink ring + disc
    s = (1.0 + 0.06 * bass + 0.035 * kick) * intro
    dr = max(4, int(RD * s))
    ring = Image.new("RGBA", (2 * dr + 40, 2 * dr + 40), (0, 0, 0, 0))
    ImageDraw.Draw(ring).ellipse([8, 8, 2 * dr + 32, 2 * dr + 32], fill=INK + (255,))
    frame.alpha_composite(ring, (int(cx - dr - 20), int(cy - dr - 20)))
    disc = disc_src.resize((2 * dr, 2 * dr), Image.BILINEAR)
    if kick > 0.15:
        ghost = recolor(disc, VERMILION)
        ghost.putalpha(ghost.getchannel("A").point(lambda v, k=kick: int(v * 0.55 * k)))
        off = int(10 * kick)
        frame.alpha_composite(ghost, (int(cx - dr) - off, int(cy - dr)))
        ghost2 = recolor(disc, GOLD)
        ghost2.putalpha(ghost2.getchannel("A").point(lambda v, k=kick: int(v * 0.4 * k)))
        frame.alpha_composite(ghost2, (int(cx - dr) + off, int(cy - dr)))
    frame.alpha_composite(disc, (int(cx - dr), int(cy - dr)))

    # crown floats above the disc
    cs = 0.62 if WIDE else 0.72
    cimg = crown_img.resize((int(crown_img.width * cs * s), int(crown_img.height * cs * s)), Image.BILINEAR) \
        if s > 0.05 else None
    if cimg is not None:
        frame.alpha_composite(cimg, (int(cx - cimg.width / 2), int(cy - dr - cimg.height - 18 - 14 * bass)))

    # text
    fade_in = smoothstep(0.6, 1.6, t_out) if args.song_offset == 0 else smoothstep(0.0, 0.4, t_out)
    if not WIDE:  # title steps aside for the end card
        fade_in *= 1 - smoothstep(OUT_LEN - 3.5, OUT_LEN - 3.0, t_out)
    if fade_in > 0:
        txt = TEXT if fade_in >= 1 else TEXT.copy()
        if fade_in < 1:
            txt.putalpha(txt.getchannel("A").point(lambda v, k=fade_in: int(v * k)))
        frame.alpha_composite(txt)

    if not WIDE:
        # CTA pill pulses on the beat, end card takes over for the last 3.5 s
        end_t = OUT_LEN - 3.5
        k = smoothstep(end_t, end_t + 0.5, t_out)
        ps = 1.0 + 0.05 * bass
        pill = PILL.resize((int(PILL.width * ps), int(PILL.height * ps)), Image.BILINEAR)
        if k < 1:
            if k > 0:
                pill.putalpha(pill.getchannel("A").point(lambda v, kk=k: int(v * (1 - kk))))
            frame.alpha_composite(pill, ((W - pill.width) // 2, int(1345 - (pill.height - PILL.height) / 2)))
        if k > 0:
            dim = Image.new("RGBA", (W, H), (8, 6, 6, int(205 * k)))
            frame.alpha_composite(dim)
            card = END.copy()
            card.putalpha(card.getchannel("A").point(lambda v, kk=k: int(v * kk)))
            frame.alpha_composite(card)

    out = frame.convert("RGB")
    # film grain
    out = ImageChops.overlay(out, GRAIN[(i // 3) % len(GRAIN)].convert("RGB"))
    # fades
    fade = 1.0
    if args.song_offset == 0:
        fade = min(fade, smoothstep(0.0, 0.6, t_out))
    fade = min(fade, 1 - smoothstep(OUT_LEN - 1.5, OUT_LEN, t_out))
    if fade < 1:
        out = Image.eval(out, lambda v, f=fade: int(v * f))
    return out


if args.still:
    render(args.f0).save(args.still)
    raise SystemExit

ff = subprocess.Popen(["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24",
                       "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-",
                       "-c:v", "libx264", "-preset", "medium", "-crf", "19",
                       "-pix_fmt", "yuv420p", "-r", str(FPS), args.out], stdin=subprocess.PIPE)
for i in range(args.f0, args.f1):
    ff.stdin.write(render(i).tobytes())
    if (i - args.f0) % 300 == 0:
        print(f"[{args.format} {args.f0}-{args.f1}] frame {i}", flush=True)
ff.stdin.close()
ff.wait()
