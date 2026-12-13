#!/usr/bin/env python3
"""Generate the original 'Art Directions' visual set for /frames/.

No stock, no scraped assets: every frame is drawn procedurally with Pillow so the
studio owns the output outright. Output: media/art/*.webp (1280x800).

Usage: python3 scripts/generate-art.py
"""
from __future__ import annotations

import math
import random
from pathlib import Path

from PIL import Image, ImageChops, ImageDraw, ImageFilter

W, H = 1280, 800
OUT = Path(__file__).resolve().parent.parent / "media" / "art"
OUT.mkdir(parents=True, exist_ok=True)

VOID = (7, 7, 11)
VIOLET = (158, 91, 255)
ACID = (179, 255, 106)
EMBER = (255, 122, 61)
GOLD = (245, 185, 66)
CYAN = (89, 225, 255)
PEARL = (246, 243, 234)


def canvas() -> Image.Image:
    return Image.new("RGB", (W, H), VOID)


def radial_mask(size: tuple[int, int], gamma: float = 1.6) -> Image.Image:
    """Bright in the middle, exactly zero at the bounding box (no rectangular seams)."""
    m = Image.radial_gradient("L").point(lambda v: max(0, int(255 - v * 255 / 181)))
    if gamma != 1:
        m = m.point(lambda v: int(255 * (v / 255) ** gamma))
    return m.resize(size, Image.Resampling.LANCZOS)


def add_blob(img: Image.Image, cx: float, cy: float, rx: float, ry: float,
             color: tuple[int, int, int], strength: float = 1.0,
             gamma: float = 1.6, blur: int = 90) -> None:
    w, h = int(rx * 2), int(ry * 2)
    mask = radial_mask((max(8, w), max(8, h)), gamma)
    if blur:
        mask = mask.filter(ImageFilter.GaussianBlur(min(blur, 16)))
    full = Image.new("L", (W, H), 0)
    full.paste(mask, (int(cx - rx), int(cy - ry)))
    if strength != 1.0:
        full = full.point(lambda v: min(255, int(v * strength * 1.3)))
    tint = Image.new("RGB", (W, H), color)
    layer = ImageChops.multiply(tint, Image.merge("RGB", (full, full, full)))
    img.paste(ImageChops.screen(img, layer))


def add_layer(img: Image.Image, layer: Image.Image, blur: float = 0, opacity: float = 1.0) -> None:
    if blur:
        layer = layer.filter(ImageFilter.GaussianBlur(blur))
    if opacity < 1.0:
        layer.putalpha(layer.getchannel("A").point(lambda v: int(v * opacity)))
    img.paste(layer, (0, 0), layer)


def lerp(a, b, t):
    return tuple(int(a[k] + (b[k] - a[k]) * t) for k in range(3))


def finish(img: Image.Image, grain: int = 26, scan: bool = False) -> Image.Image:
    glow = img.filter(ImageFilter.GaussianBlur(18))
    img = ImageChops.screen(img, glow.point(lambda v: int(v * 0.26)))
    noise = Image.effect_noise((W, H), grain).convert("RGB")
    img = Image.blend(img, ImageChops.overlay(img, noise), 0.16)
    v = Image.radial_gradient("L").resize((W, H), Image.Resampling.LANCZOS)
    v = v.point(lambda p: int(242 - (p / 255) * 92))
    img = ImageChops.multiply(img, Image.merge("RGB", (v, v, v)))
    if scan:
        layer = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        d = ImageDraw.Draw(layer)
        for y in range(0, H, 3):
            d.line([(0, y), (W, y)], fill=(0, 0, 0, 14))
        img.paste(layer, (0, 0), layer)
    return img


def save(img: Image.Image, name: str) -> None:
    path = OUT / name
    img.convert("RGB").save(path, "WEBP", quality=82, method=5)
    print("wrote", path.name, path.stat().st_size // 1024, "KB")


# --------------------------------------------------------------------------- #
# 01 — Liquid chrome: thick metal ribbons with specular edges
# --------------------------------------------------------------------------- #
def liquid_chrome() -> Image.Image:
    img = canvas()
    add_blob(img, W * 0.28, H * 0.3, 400, 330, VIOLET, 0.72, blur=120)
    add_blob(img, W * 0.78, H * 0.72, 360, 300, ACID, 0.22, blur=130)
    add_blob(img, W * 0.6, H * 0.16, 260, 210, CYAN, 0.18, blur=120)

    layer = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    bands = 9
    for i in range(bands):
        t = i / (bands - 1)
        base = H * (0.1 + 0.8 * t)
        amp = 90 * math.sin(math.pi * (0.25 + 0.75 * t))
        phase = i * 0.85
        pts_top, pts_mid, pts_bot = [], [], []
        for x in range(-40, W + 40, 6):
            y = (base
                 + amp * math.sin(x / 250 + phase)
                 + 0.42 * amp * math.sin(x / 96 - phase * 1.6))
            thick = 9 + 26 * math.sin(math.pi * t) * (0.6 + 0.4 * math.sin(x / 220 + phase))
            pts_top.append((x, y - thick))
            pts_mid.append((x, y))
            pts_bot.append((x, y + thick * 0.8))
        col = lerp(VIOLET, CYAN, t) if t < 0.55 else lerp(CYAN, ACID, (t - 0.55) / 0.45)
        d.polygon(pts_top + pts_bot[::-1], fill=col + (95,))
        # dark underside + bright specular ridge = metal
        d.line(pts_bot, fill=(2, 2, 6, 170), width=5)
        d.line(pts_mid, fill=lerp(col, PEARL, 0.45) + (135,), width=2)
        d.line(pts_top, fill=(255, 255, 255, 150), width=2)
    add_layer(img, layer, blur=0.8)

    # pinpoint specular bloom
    spec = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(spec)
    for cx, cy, r in [(W * 0.3, H * 0.34, 5), (W * 0.52, H * 0.5, 3), (W * 0.72, H * 0.66, 4)]:
        d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=(255, 255, 255, 220))
    add_layer(img, spec, blur=1.2)
    return finish(img)


# --------------------------------------------------------------------------- #
# 02 — Neon monsoon: skyline + wet street
# --------------------------------------------------------------------------- #
def neon_monsoon() -> Image.Image:
    random.seed(22)
    img = canvas()
    horizon = int(H * 0.58)
    add_blob(img, W * 0.5, horizon - 40, 560, 240, VIOLET, 0.7, blur=110)
    add_blob(img, W * 0.22, H * 0.86, 340, 180, CYAN, 0.22, blur=110)
    add_blob(img, W * 0.8, H * 0.84, 300, 180, ACID, 0.14, blur=120)

    # skyline silhouette with lit windows
    city = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(city)
    x = -30
    while x < W + 30:
        bw = random.randint(38, 105)
        bh = random.randint(60, 230)
        top = horizon - bh
        d.rectangle([x, top, x + bw, horizon], fill=(4, 4, 9, 255))
        # window grid
        for wy in range(top + 10, horizon - 8, 13):
            for wx in range(x + 7, x + bw - 5, 11):
                if random.random() < 0.22:
                    col = random.choice([VIOLET, ACID, CYAN, GOLD])
                    d.rectangle([wx, wy, wx + 3, wy + 4], fill=col + (random.randint(90, 190),))
        x += bw + random.randint(4, 18)
    add_layer(img, city, blur=0.4)

    # wet road
    road = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(road)
    d.polygon([(W * 0.44, horizon), (W * 0.56, horizon), (W * 0.78, H), (W * 0.22, H)],
              fill=(6, 7, 12, 210))
    d.line([(W * 0.5, horizon), (W * 0.5, H)], fill=(220, 235, 255, 60), width=2)
    add_layer(img, road, blur=1)

    layer = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    # vertical neon reflections in the road
    for i in range(70):
        x = random.gauss(W * random.choice([0.3, 0.5, 0.7]), W * 0.15)
        top = horizon + random.randint(0, 40)
        length = random.randint(40, 260)
        col = random.choice([VIOLET, ACID, CYAN, EMBER, GOLD])
        for k in range(length // 3):
            y = top + k * 3
            a = int(140 * (1 - k / (length / 3)) ** 1.5)
            d.line([(x + k * 0.5, y), (x + k * 0.5, y + 2)], fill=col + (a,), width=random.choice([1, 1, 2]))
    # bokeh
    for _ in range(22):
        cx, cy = random.uniform(0, W), random.uniform(0, horizon - 20)
        r = random.uniform(5, 26)
        col = random.choice([VIOLET, CYAN, ACID, PEARL])
        d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=col + (random.randint(16, 42),))
    # rain
    for _ in range(260):
        x, y = random.uniform(-40, W), random.uniform(0, H)
        ln = random.uniform(8, 34)
        d.line([(x, y), (x - ln * 0.24, y + ln)], fill=(230, 240, 255, random.randint(12, 30)), width=1)
    add_layer(img, layer, blur=0.9)
    return finish(img, grain=32, scan=True)


# --------------------------------------------------------------------------- #
# 03 — Solar dust
# --------------------------------------------------------------------------- #
def solar_dust() -> Image.Image:
    random.seed(33)
    img = canvas()
    add_blob(img, W * 0.5, H * 0.62, 520, 320, EMBER, 0.5, blur=130)
    add_blob(img, W * 0.4, H * 0.5, 300, 230, GOLD, 0.62, blur=100)
    add_blob(img, W * 0.72, H * 0.32, 220, 180, GOLD, 0.34, blur=110)
    add_blob(img, W * 0.18, H * 0.82, 260, 200, VIOLET, 0.12, blur=120)
    layer = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    for _ in range(1100):
        x, y = random.uniform(0, W), random.uniform(0, H)
        dist = math.hypot((x - W * 0.44) / W, (y - H * 0.5) / H)
        if random.random() > max(0.06, 1 - dist * 1.45):
            continue
        r = random.choice([0.5, 0.5, 0.8, 1, 1.4, 2])
        a = random.randint(30, 150)
        col = random.choice([GOLD, EMBER, PEARL, ACID])
        d.ellipse([x, y, x + r, y + r], fill=col + (a,))
    add_layer(img, layer, blur=0.5)
    arcs = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(arcs)
    for i in range(4):
        b = [W * 0.08, H * (0.16 + i * 0.1), W * 0.94, H * (0.82 + i * 0.03)]
        d.arc(b, 200, 342, fill=(255, 216, 150, 70), width=1)
    add_layer(img, arcs, blur=1.2)
    return finish(img, grain=22)


# --------------------------------------------------------------------------- #
# 04 — Glass typology
# --------------------------------------------------------------------------- #
def glass_typology() -> Image.Image:
    random.seed(44)
    img = canvas()
    add_blob(img, W * 0.5, H * 0.42, 480, 310, VIOLET, 0.55, blur=130)
    add_blob(img, W * 0.7, H * 0.72, 280, 220, ACID, 0.2, blur=120)
    add_blob(img, W * 0.18, H * 0.7, 240, 190, CYAN, 0.16, blur=120)

    # caustic beams behind the glass
    beams = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(beams)
    for i in range(5):
        x = W * (0.1 + i * 0.19)
        col = [VIOLET, CYAN, ACID][i % 3]
        d.polygon([(x, 0), (x + 46, 0), (x + 230, H), (x + 150, H)], fill=col + (34,))
    add_layer(img, beams, blur=14)

    layer = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    slabs = [(0.18, 0.28, 0.44, 0.62), (0.4, 0.18, 0.68, 0.56),
             (0.54, 0.42, 0.83, 0.78), (0.28, 0.5, 0.57, 0.85)]
    for i, (x0, y0, x1, y1) in enumerate(slabs):
        box = [x0 * W, y0 * H, x1 * W, y1 * H]
        d.rounded_rectangle(box, radius=14, fill=(230, 225, 255, 22 + i * 5),
                            outline=(255, 255, 255, 110), width=1)
        d.rounded_rectangle([box[0] + 2, box[1] + 2, box[2] - 2, box[3] - 2],
                            radius=12, outline=(255, 255, 255, 28), width=1)
        d.line([(box[0] + 24, box[3] - 12), (box[2] - 34, box[3] - 12)],
               fill=(*[VIOLET, ACID, CYAN][i % 3], 190), width=2)
        # corner tick
        d.line([(box[0] + 14, box[1] + 14), (box[0] + 44, box[1] + 14)], fill=(255, 255, 255, 120), width=1)
        d.line([(box[0] + 14, box[1] + 14), (box[0] + 14, box[1] + 44)], fill=(255, 255, 255, 120), width=1)
    add_layer(img, layer, blur=0.7)

    gloss = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(gloss)
    for i in range(4):
        y = H * (0.3 + i * 0.13)
        d.line([(W * 0.16, y), (W * 0.82, y - H * 0.055)], fill=(255, 255, 255, 90), width=2)
    add_layer(img, gloss, blur=3)
    return finish(img, grain=20)


# --------------------------------------------------------------------------- #
# 05 — Ink bloom
# --------------------------------------------------------------------------- #
def ink_bloom() -> Image.Image:
    random.seed(55)
    img = canvas()
    add_blob(img, W * 0.52, H * 0.5, 300, 280, VIOLET, 0.5, blur=100)
    add_blob(img, W * 0.46, H * 0.54, 190, 190, ACID, 0.26, blur=80)

    layer = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)

    def branch(x, y, ang, length, depth, col):
        if depth <= 0 or length < 3:
            return
        x2 = x + math.cos(ang) * length
        y2 = y + math.sin(ang) * length
        d.line([(x, y), (x2, y2)], fill=col + (random.randint(80, 180),),
               width=max(1, depth // 2))
        for _ in range(2):
            branch(x2, y2, ang + random.uniform(-0.65, 0.65),
                   length * random.uniform(0.6, 0.82), depth - 1, col)

    for _ in range(9):
        ang = random.uniform(0, math.tau)
        branch(W * 0.5 + random.uniform(-30, 30), H * 0.5 + random.uniform(-30, 30),
               ang, random.uniform(70, 120), 8, random.choice([VIOLET, ACID, CYAN]))

    ink = layer.filter(ImageFilter.GaussianBlur(1.4))
    add_layer(img, ink, blur=0)
    # diffused cloud
    cloud = layer.filter(ImageFilter.GaussianBlur(16))
    add_layer(img, cloud, opacity=0.5)

    core = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(core)
    d.ellipse([W * 0.48, H * 0.47, W * 0.56, H * 0.55], fill=(230, 220, 255, 60))
    add_layer(img, core, blur=22)
    halo = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(halo)
    d.ellipse([W * 0.3, H * 0.28, W * 0.7, H * 0.72], outline=(179, 255, 106, 60), width=2)
    add_layer(img, halo, blur=5)
    return finish(img, grain=24)


# --------------------------------------------------------------------------- #
# 06 — Terrain wire
# --------------------------------------------------------------------------- #
def terrain_wire() -> Image.Image:
    img = canvas()
    add_blob(img, W * 0.5, H * 0.28, 600, 240, VIOLET, 0.5, blur=130)
    add_blob(img, W * 0.5, H * 0.8, 480, 200, ACID, 0.18, blur=120)

    # horizon sun
    sun = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(sun)
    d.ellipse([W * 0.44, H * 0.19, W * 0.56, H * 0.3], fill=(220, 200, 255, 90))
    add_layer(img, sun, blur=18)

    layer = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    horizon = H * 0.33
    for i in range(52):
        t = i / 51
        y = horizon + (H - horizon) * (t ** 1.72)
        amp = 4 + 54 * t
        pts = []
        for x in range(0, W + 12, 10):
            n = (math.sin(x / 150 + t * 2.4) * math.sin(x / 57 + t)
                 + 0.4 * math.sin(x / 31) + 0.2 * math.sin(x / 13 + t * 3))
            pts.append((x, y + amp * n))
        alpha = int(45 + 150 * t)
        col = lerp(VIOLET, ACID, t)
        d.line(pts, fill=col + (alpha,), width=1 + int(2.2 * t))
    for i in range(26):
        x = i / 25 * W
        d.line([(W / 2 + (x - W / 2) * 0.12, horizon), (x, H)],
               fill=(158, 91, 255, 55), width=1)
    add_layer(img, layer, blur=0.5)
    return finish(img, grain=26)


# --------------------------------------------------------------------------- #
# 07 — Chromatic silk
# --------------------------------------------------------------------------- #
def chromatic_silk() -> Image.Image:
    img = canvas()
    add_blob(img, W * 0.5, H * 0.5, 520, 320, VIOLET, 0.5, blur=140)
    add_blob(img, W * 0.34, H * 0.62, 300, 240, ACID, 0.18, blur=120)
    layer = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    for band in range(9):
        pts_top, pts_bot, pts_mid = [], [], []
        phase = band * 0.7
        for x in range(-20, W + 20, 8):
            y = H * 0.5 + 150 * math.sin(x / 330 + phase) + 55 * math.sin(x / 120 - phase * 1.7)
            thick = 30 + 14 * math.sin(x / 200 + phase)
            pts_top.append((x, y - thick))
            pts_mid.append((x, y))
            pts_bot.append((x, y + thick))
        t = band / 8
        col = lerp(VIOLET, CYAN, t / 0.55) if t < 0.55 else lerp(CYAN, ACID, (t - 0.55) / 0.45)
        d = ImageDraw.Draw(layer)
        d.polygon(pts_top + pts_bot[::-1], fill=col + (52,))
        d.line(pts_bot, fill=(0, 0, 0, 90), width=2)
        d.line(pts_mid, fill=lerp(col, PEARL, 0.5) + (80,), width=1)
    add_layer(img, layer, blur=1.6)
    # bright fabric threads
    threads = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(threads)
    for band in range(9):
        pts = []
        phase = band * 0.7
        for x in range(-20, W + 20, 8):
            y = H * 0.5 + 150 * math.sin(x / 330 + phase) + 55 * math.sin(x / 120 - phase * 1.7)
            pts.append((x, y - 6))
        d.line(pts, fill=(255, 255, 255, 105), width=1)
    add_layer(img, threads, blur=1.2)
    return finish(img, grain=22)


# --------------------------------------------------------------------------- #
# 08 — Portal
# --------------------------------------------------------------------------- #
def portal() -> Image.Image:
    img = canvas()
    cx, cy = W * 0.5, H * 0.46
    add_blob(img, cx, cy, 320, 320, VIOLET, 0.55, blur=120)
    add_blob(img, cx, cy + 30, 240, 220, ACID, 0.16, blur=100)
    layer = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    for i in range(34):
        t = i / 33
        r = 140 + t * 78
        col = lerp(VIOLET, ACID, t)
        d.ellipse([cx - r, cy - r * 0.82, cx + r, cy + r * 0.82],
                  outline=col + (int(205 * (1 - t) + 26),), width=1 + int(2 * (1 - t)))
    add_layer(img, layer, blur=1.2)
    core = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(core)
    d.ellipse([cx - 34, cy - 34, cx + 34, cy + 34], fill=(240, 232, 255, 120))
    add_layer(img, core, blur=26)
    # floating dust
    random.seed(88)
    dust = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(dust)
    for _ in range(90):
        a = random.uniform(0, math.tau)
        r = random.uniform(60, 420)
        x, y = cx + math.cos(a) * r, cy + math.sin(a) * r * 0.7
        if 0 < x < W and 0 < y < H:
            d.ellipse([x, y, x + 1.4, y + 1.4], fill=(220, 225, 255, random.randint(40, 130)))
    add_layer(img, dust, blur=0.6)
    # floor reflection
    refl = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(refl)
    d.line([(0, H * 0.76), (W, H * 0.76)], fill=(255, 255, 255, 40), width=1)
    for i in range(16):
        r = 150 + i * 6
        d.arc([cx - r, H * 0.76 - r * 0.22, cx + r, H * 0.76 + r * 0.22], 8, 172,
              fill=(158, 91, 255, max(10, 70 - i * 4)), width=1)
    add_layer(img, refl, blur=4)
    return finish(img, grain=24)


# --------------------------------------------------------------------------- #
# 09 — Halftone aurora
# --------------------------------------------------------------------------- #
def halftone_aurora() -> Image.Image:
    img = canvas()
    add_blob(img, W * 0.3, H * 0.4, 420, 300, VIOLET, 0.55, blur=130)
    add_blob(img, W * 0.7, H * 0.62, 380, 280, ACID, 0.2, blur=130)
    add_blob(img, W * 0.55, H * 0.3, 260, 200, CYAN, 0.16, blur=120)
    layer = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    step = 17
    for gy in range(0, H, step):
        for gx in range(0, W, step):
            v = (math.exp(-(((gx - W * 0.3) / 300) ** 2 + ((gy - H * 0.4) / 240) ** 2))
                 + 0.55 * math.exp(-(((gx - W * 0.7) / 260) ** 2 + ((gy - H * 0.64) / 230) ** 2)))
            r = max(0.4, 7.4 * v)
            col = lerp(VIOLET, ACID, min(1, v))
            d.ellipse([gx - r, gy - r, gx + r, gy + r], fill=col + (int(28 + 150 * min(1, v)),))
    add_layer(img, layer, blur=0.5)
    return finish(img, grain=18)


# --------------------------------------------------------------------------- #
# 10 — Prism bars
# --------------------------------------------------------------------------- #
def prism_bars() -> Image.Image:
    img = canvas()
    add_blob(img, W * 0.5, H * 0.55, 540, 330, VIOLET, 0.52, blur=140)
    add_blob(img, W * 0.2, H * 0.3, 260, 220, CYAN, 0.14, blur=120)
    layer = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    for i in range(12):
        x = -180 + i * 145
        skew = 210
        t = i / 11
        col = lerp(VIOLET, CYAN, t / 0.5) if t < 0.5 else lerp(CYAN, ACID, (t - 0.5) / 0.5)
        d.polygon([(x, H), (x + 72, H), (x + 72 + skew, 0), (x + skew, 0)],
                  fill=col + (46 + int(22 * math.sin(t * math.pi)),))
    add_layer(img, layer, blur=1.8)
    edges = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(edges)
    for i in range(12):
        x = -180 + i * 145
        d.line([(x + 72, H), (x + 72 + 210, 0)], fill=(255, 255, 255, 115), width=1)
        d.line([(x, H), (x + 210, 0)], fill=(0, 0, 0, 90), width=2)
    add_layer(img, edges, blur=0.8)
    sweep = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(sweep)
    d.polygon([(W * 0.1, H), (W * 0.34, H), (W * 0.74, 0), (W * 0.56, 0)], fill=(255, 255, 255, 16))
    add_layer(img, sweep, blur=20)
    return finish(img, grain=20)


# --------------------------------------------------------------------------- #
# 11 — Orbital chant
# --------------------------------------------------------------------------- #
def orbitals() -> Image.Image:
    img = canvas()
    cx, cy = W * 0.5, H * 0.5
    add_blob(img, cx, cy, 360, 280, VIOLET, 0.55, blur=110)
    add_blob(img, cx - 90, cy - 60, 170, 150, CYAN, 0.15, blur=100)
    # glowing core
    core = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(core)
    d.ellipse([cx - 46, cy - 46, cx + 46, cy + 46], fill=(236, 230, 255, 105))
    d.ellipse([cx - 16, cy - 16, cx + 16, cy + 16], fill=(255, 255, 255, 210))
    add_layer(img, core, blur=18)

    layer = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    for i in range(13):
        rx = 80 + i * 44
        ry = 28 + i * 20
        col = VIOLET if i % 2 == 0 else ACID
        alpha = max(40, 190 - i * 10)
        d.arc([cx - rx, cy - ry, cx + rx, cy + ry], 0, 360, fill=col + (alpha,), width=1 + (1 if i % 3 == 0 else 0))
        a = math.radians(-24 - i * 11)
        px, py = cx + math.cos(a) * rx, cy + math.sin(a) * ry
        pr = 2.6 if i % 3 == 0 else 1.8
        d.ellipse([px - pr, py - pr, px + pr, py + pr], fill=(255, 255, 255, 220))
    add_layer(img, layer, blur=0.7)
    trails = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(trails)
    for i in range(13):
        rx = 80 + i * 44
        ry = 28 + i * 20
        d.arc([cx - rx, cy - ry, cx + rx, cy + ry], 196, 330, fill=(255, 255, 255, 55), width=1)
    add_layer(img, trails, blur=3)
    return finish(img, grain=22)


# --------------------------------------------------------------------------- #
# 12 — Ember grid
# --------------------------------------------------------------------------- #
def ember_grid() -> Image.Image:
    img = canvas()
    horizon = H * 0.56
    add_blob(img, W * 0.5, H * 0.72, 460, 250, EMBER, 0.5, blur=120)
    add_blob(img, W * 0.5, horizon, 230, 160, GOLD, 0.45, blur=90)
    add_blob(img, W * 0.5, H * 0.2, 360, 160, VIOLET, 0.1, blur=120)

    sun = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(sun)
    d.ellipse([W * 0.43, horizon - 92, W * 0.57, horizon + 10], fill=(255, 205, 130, 120))
    add_layer(img, sun, blur=26)

    layer = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    for i in range(34):
        x = i / 33 * W
        d.line([(W / 2 + (x - W / 2) * 0.06, horizon), (x, H)],
               fill=(255, 190, 120, 60), width=1)
    for i in range(26):
        t = i / 25
        y = horizon + (H - horizon) * (t ** 1.85)
        d.line([(0, y), (W, y)], fill=(255, 195, 125, int(26 + 130 * t)), width=1)
    d.line([(0, horizon), (W, horizon)], fill=(255, 216, 150, 190), width=2)
    add_layer(img, layer, blur=0.7)

    heat = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(heat)
    for i in range(6):
        pts = [(x, horizon - 8 - i * 7 + 3 * math.sin(x / 40 + i)) for x in range(0, W + 8, 8)]
        d.line(pts, fill=(255, 190, 120, 30), width=1)
    add_layer(img, heat, blur=2)
    return finish(img, grain=26)


JOBS = [
    ("01-liquid-chrome", liquid_chrome),
    ("02-neon-monsoon", neon_monsoon),
    ("03-solar-dust", solar_dust),
    ("04-glass-typology", glass_typology),
    ("05-ink-bloom", ink_bloom),
    ("06-terrain-wire", terrain_wire),
    ("07-chromatic-silk", chromatic_silk),
    ("08-portal", portal),
    ("09-halftone-aurora", halftone_aurora),
    ("10-prism-bars", prism_bars),
    ("11-orbital-chant", orbitals),
    ("12-ember-grid", ember_grid),
]

if __name__ == "__main__":
    for name, fn in JOBS:
        save(fn(), name + ".webp")
