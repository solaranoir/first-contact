#!/usr/bin/env python3
"""
Prepares Redshift Badlands V2 (B8.01–B8.14) production art at exact 2x texel density
from the three commissioned V2 atlases in docs/design-bible/reference/:
  - b8-canyon-terrain-sheet-1.png
  - b8-canyon-pack-2.png
  - b8-canyon-atlas-3.png

Also creates an expedition-scaled canyon Wayfarer sprite (256x176 world -> 512x352 @2x)
from the approved R5 wayfarer-ship.png so West Mesa and surrounding cliffs dominate the scale.
"""
import math
import os
from collections import deque
from PIL import Image, ImageChops

REF = "docs/design-bible/reference"
OUT = "src/assets/art/canyon"


def make_seamless_tile(
    im_crop: Image.Image,
    size: int = 512,
    desaturate: float = 1.0,
    brightness: float = 1.0,
    contrast: float = 1.0,
) -> Image.Image:
    """Converts a square texture crop into a seamlessly tiling 512x512 texture."""
    im = im_crop.convert("RGB")
    w, h = im.size
    side = min(w, h)
    im = im.crop(((w - side) // 2, (h - side) // 2, (w + side) // 2, (h + side) // 2))
    im = im.resize((size, size), Image.Resampling.LANCZOS)

    # Toroidal half-offset crossfade for zero tile seams
    shifted = ImageChops.offset(im, size // 2, size // 2)
    mask = Image.new("L", (size, size), 0)
    mpx = mask.load()
    half = size / 2.0
    for y in range(size):
        ny = abs(y - half) / half
        for x in range(size):
            nx = abs(x - half) / half
            wx = max(0.0, (nx - 0.56) / 0.44) if nx > 0.56 else 0.0
            wy = max(0.0, (ny - 0.56) / 0.44) if ny > 0.56 else 0.0
            w_edge = max(wx, wy)
            w_edge = w_edge * w_edge * (3.0 - 2.0 * w_edge)
            mpx[x, y] = int(round(w_edge * 255))
    blended = Image.composite(shifted, im, mask)

    px = blended.load()
    # Compute mean for gentle contrast softening
    sr = sg = sb = 0
    for y in range(size):
        for x in range(size):
            r, g, b = px[x, y]
            sr += r
            sg += g
            sb += b
    n = size * size
    mr, mg, mb = sr / n, sg / n, sb / n

    for y in range(size):
        for x in range(size):
            r, g, b = px[x, y]
            # Soften internal contrast around tile mean
            r = mr + (r - mr) * contrast
            g = mg + (g - mg) * contrast
            b = mb + (b - mb) * contrast
            # Desaturate + lighten
            lum = 0.299 * r + 0.587 * g + 0.114 * b
            r = (lum + (r - lum) * desaturate) * brightness
            g = (lum + (g - lum) * desaturate) * brightness
            b = (lum + (b - lum) * desaturate) * brightness
            px[x, y] = (int(max(0, min(255, r))), int(max(0, min(255, g))), int(max(0, min(255, b))))
    return blended.convert("RGBA")


def flood_remove_checkerboard(
    im: Image.Image,
    tol_hard: float = 22.0,
    tol_soft: float = 46.0,
    interior_seed: bool = False,
) -> Image.Image:
    """
    Removes white/light-grey checkerboard background (r,g,b ~238..255, low saturation)
    from borders (and optionally enclosed gaps such as rock arch openings) via flood-fill.
    """
    rgba = im.convert("RGBA")
    w, h = rgba.size
    px = rgba.load()

    def bg_dist(r: int, g: int, b: int) -> float:
        # Distance from neutral light checkerboard (~248, 248, 248) with extra penalty for warm chroma
        chroma = max(r, g, b) - min(r, g, b)
        lum_gap = max(0.0, 248.0 - (0.299 * r + 0.587 * g + 0.114 * b))
        return math.sqrt(lum_gap * lum_gap + (chroma * 1.45) ** 2)

    visited = bytearray(w * h)
    state = bytearray(w * h)
    q = deque()

    def seed(x: int, y: int):
        idx = y * w + x
        if not visited[idx]:
            visited[idx] = 1
            q.append((x, y))

    for x in range(w):
        for y in (0, h - 1):
            r, g, b, a = px[x, y]
            if a < 20 or bg_dist(r, g, b) <= tol_soft:
                seed(x, y)
    for y in range(h):
        for x in (0, w - 1):
            r, g, b, a = px[x, y]
            if a < 20 or bg_dist(r, g, b) <= tol_soft:
                seed(x, y)

    if interior_seed:
        # Seed pure neutral checkerboard holes inside arches or between footprints
        for y in range(h):
            for x in range(w):
                r, g, b, a = px[x, y]
                if a >= 200 and bg_dist(r, g, b) <= 10.0:
                    seed(x, y)

    while q:
        cx, cy = q.popleft()
        r, g, b, a = px[cx, cy]
        d = bg_dist(r, g, b)
        if a < 20 or d <= tol_hard:
            state[cy * w + cx] = 2
            for dx, dy in ((-1, 0), (1, 0), (0, -1), (0, 1)):
                nx, ny = cx + dx, cy + dy
                if 0 <= nx < w and 0 <= ny < h:
                    nidx = ny * w + nx
                    if not visited[nidx]:
                        nr, ng, nb, na = px[nx, ny]
                        if na < 20 or bg_dist(nr, ng, nb) <= tol_soft:
                            visited[nidx] = 1
                            q.append((nx, ny))
        elif d <= tol_soft:
            state[cy * w + cx] = 1
            if d <= (tol_hard + tol_soft) * 0.55:
                for dx, dy in ((-1, 0), (1, 0), (0, -1), (0, 1)):
                    nx, ny = cx + dx, cy + dy
                    if 0 <= nx < w and 0 <= ny < h:
                        nidx = ny * w + nx
                        if not visited[nidx]:
                            nr, ng, nb, na = px[nx, ny]
                            if na < 20 or bg_dist(nr, ng, nb) <= tol_soft:
                                visited[nidx] = 1
                                q.append((nx, ny))

    for y in range(h):
        row = y * w
        for x in range(w):
            st = state[row + x]
            if st == 2:
                px[x, y] = (0, 0, 0, 0)
            elif st == 1:
                r, g, b, a = px[x, y]
                d = bg_dist(r, g, b)
                t = max(0.0, min(1.0, (d - tol_hard) / max(1.0, tol_soft - tol_hard)))
                alpha = int(round(a * (t * t * (3.0 - 2.0 * t))))
                px[x, y] = (r, g, b, alpha) if alpha >= 8 else (0, 0, 0, 0)
            else:
                r, g, b, a = px[x, y]
                if a > 0 and bg_dist(r, g, b) < tol_soft * 1.25:
                    for dx, dy in ((-1, 0), (1, 0), (0, -1), (0, 1)):
                        nx, ny = x + dx, y + dy
                        if 0 <= nx < w and 0 <= ny < h and state[ny * w + nx] == 2:
                            px[x, y] = (r, g, b, int(a * 0.35))
                            break
    return rgba


def trim_and_fit(
    im: Image.Image,
    world_w: int,
    world_h: int,
    pad: int = 4,
    bottom_align: bool = True,
) -> Image.Image:
    """Strips alpha dust, crops tightly, and fits cleanly into exact @2x canvas preserving aspect ratio."""
    tw, th = world_w * 2, world_h * 2
    rgba = im.convert("RGBA")
    rw, rh = rgba.size
    rpx = rgba.load()
    for y in range(rh):
        for x in range(rw):
            if rpx[x, y][3] < 18:
                rpx[x, y] = (0, 0, 0, 0)
    bbox = rgba.getbbox()
    if bbox:
        rgba = rgba.crop(bbox)
    cw, ch = rgba.size
    avail_w = max(2, tw - pad * 2)
    avail_h = max(2, th - pad * 2)
    scale = min(avail_w / cw, avail_h / ch)
    nw = max(2, int(round(cw * scale)))
    nh = max(2, int(round(ch * scale)))
    resized = rgba.resize((nw, nh), Image.Resampling.LANCZOS)
    canvas = Image.new("RGBA", (tw, th), (0, 0, 0, 0))
    ox = (tw - nw) // 2
    oy = (th - nh - pad) if bottom_align else (th - nh) // 2
    canvas.paste(resized, (ox, oy), resized)
    px = canvas.load()
    for y in range(th):
        for x in range(tw):
            if px[x, y][3] < 6:
                px[x, y] = (0, 0, 0, 0)
    return canvas


def main():
    os.makedirs(OUT, exist_ok=True)
    sheet1 = Image.open(os.path.join(REF, "b8-canyon-terrain-sheet-1.png")).convert("RGBA")
    pack2 = Image.open(os.path.join(REF, "b8-canyon-pack-2.png")).convert("RGBA")
    atlas3 = Image.open(os.path.join(REF, "b8-canyon-atlas-3.png")).convert("RGBA")

    count = 0

    def save(name: str, im: Image.Image):
        nonlocal count
        w, h = im.size
        assert w % 2 == 0 and h % 2 == 0 and w <= 2048 and h <= 2048, f"{name} invalid size {w}x{h}"
        im.save(os.path.join(OUT, f"{name}.png"), optimize=True)
        count += 1

    # ── B8.01 Muted Dusty Terracotta Desert Ground (512x512 @2x, desaturated ~28%, lighter, softer contrast) ──
    save(
        "canyon-v2-ground",
        make_seamless_tile(sheet1.crop((22, 18, 228, 224)), 512, desaturate=0.72, brightness=1.10, contrast=0.76),
    )

    # ── B8.02 Pale Compacted Weathered Sandstone Trail (512x512 @2x from Pack 2 T2 uniform sandstone) ──
    save(
        "canyon-v2-trail",
        make_seamless_tile(pack2.crop((200, 138, 364, 282)), 512, desaturate=0.84, brightness=1.04, contrast=0.86),
    )

    # ── B8.03 Exposed Stratified Sandstone Ground (512x512 @2x from Sheet 1 T3) ──
    save(
        "canyon-v2-sandstone",
        make_seamless_tile(sheet1.crop((476, 18, 678, 224)), 512, desaturate=0.78, brightness=1.02, contrast=0.84),
    )

    def clear_local(im: Image.Image, x0: int, y0: int, x1: int, y1: int) -> Image.Image:
        out = im.copy()
        px = out.load()
        w, h = out.size
        for yy in range(max(0, y0), min(h, y1)):
            for xx in range(max(0, x0), min(w, x1)):
                px[xx, yy] = (0, 0, 0, 0)
        return out

    # ── B8.04 Irregular Sediment Transition Decals (4 variants from Sheet 1 top-right) ──
    sediments = [
        ("canyon-v2-sediment-a", (694, 28, 912, 224), 144, 96, None),
        ("canyon-v2-sediment-b", (910, 40, 1122, 216), 144, 96, None),
        ("canyon-v2-sediment-c", (1116, 40, 1326, 212), 144, 96, (176, 132, 210, 172)),
        ("canyon-v2-sediment-d", (1294, 38, 1528, 230), 144, 96, (0, 0, 44, 108)),
    ]
    for name, box, ww, wh, mask_box in sediments:
        crop = sheet1.crop(box)
        if mask_box:
            crop = clear_local(crop, *mask_box)
        clean = flood_remove_checkerboard(crop, tol_hard=22.0, tol_soft=44.0, interior_seed=True)
        save(name, trim_and_fit(clean, ww, wh, pad=4, bottom_align=False))

    # ── B8.05 Mesa-Base Talus Transition Decals (3 variants from Sheet 1 row 2) ──
    talus = [
        ("canyon-v2-talus-a", (112, 246, 476, 352), 180, 64),
        ("canyon-v2-talus-b", (476, 236, 826, 354), 180, 64),
        ("canyon-v2-talus-c", (838, 232, 1330, 356), 220, 72),
    ]
    for name, box, ww, wh in talus:
        clean = flood_remove_checkerboard(sheet1.crop(box), tol_hard=24.0, tol_soft=48.0)
        save(name, trim_and_fit(clean, ww, wh, pad=3, bottom_align=True))

    # ── B8.06 Continuous Cliff Extension Modules (4 variants from Sheet 1 row 3) ──
    cliffs = [
        ("canyon-v2-cliff-ext-a", (2, 348, 398, 488), 240, 108),
        ("canyon-v2-cliff-ext-b", (394, 350, 766, 488), 240, 108),
        ("canyon-v2-cliff-ext-c", (766, 348, 1140, 490), 240, 108),
        ("canyon-v2-cliff-ext-d", (1140, 346, 1534, 490), 240, 108),
    ]
    for name, box, ww, wh in cliffs:
        clean = flood_remove_checkerboard(sheet1.crop(box), tol_hard=24.0, tol_soft=48.0)
        save(name, trim_and_fit(clean, ww, wh, pad=3, bottom_align=True))

    # ── B8.07 Cliff Termination & Corner Modules (4 variants from Sheet 1 row 4 left) ──
    cliff_ends = [
        ("canyon-v2-cliff-end-a", (0, 490, 224, 676), 132, 116),
        ("canyon-v2-cliff-end-b", (224, 496, 440, 668), 132, 112),
        ("canyon-v2-cliff-end-c", (440, 494, 654, 662), 132, 112),
        ("canyon-v2-cliff-end-d", (654, 496, 834, 664), 120, 116),
    ]
    for name, box, ww, wh in cliff_ends:
        clean = flood_remove_checkerboard(sheet1.crop(box), tol_hard=24.0, tol_soft=48.0)
        save(name, trim_and_fit(clean, ww, wh, pad=3, bottom_align=True))

    # ── B8.08 Low-Profile Sandstone Shelves (3 variants from Sheet 1 row 4 right) ──
    shelves = [
        ("canyon-v2-shelf-a", (838, 544, 1108, 636), 152, 60),
        ("canyon-v2-shelf-b", (1108, 544, 1314, 632), 128, 60),
        ("canyon-v2-shelf-c", (1314, 554, 1528, 630), 128, 52),
    ]
    for name, box, ww, wh in shelves:
        clean = flood_remove_checkerboard(sheet1.crop(box), tol_hard=24.0, tol_soft=48.0)
        save(name, trim_and_fit(clean, ww, wh, pad=3, bottom_align=True))

    # ── B8.09 Flat Dry Wash Ground Decals (3 variants from Pack 2 ground-only row, no raised boulders) ──
    washes = [
        ("canyon-v2-wash-a", (720, 560, 982, 648), 160, 72),
        ("canyon-v2-wash-b", (972, 558, 1246, 646), 160, 72),
        ("canyon-v2-wash-c", (1216, 534, 1502, 650), 176, 84),
    ]
    for name, box, ww, wh in washes:
        clean = flood_remove_checkerboard(pack2.crop(box), tol_hard=22.0, tol_soft=46.0, interior_seed=True)
        save(name, trim_and_fit(clean, ww, wh, pad=3, bottom_align=False))

    # ── B8.10 Informal Wayfarer Landing Clearing (replaces concrete pad in Badlands, Sheet 1 row 5) ──
    clearing = flood_remove_checkerboard(sheet1.crop((694, 658, 1184, 860)), tol_hard=24.0, tol_soft=48.0)
    save("canyon-v2-landing-clearing", trim_and_fit(clearing, 300, 140, pad=3, bottom_align=False))

    # ── B8.11 Landing-Leg Impression Overlays (circular thruster-foot marks from Atlas 3) ──
    leg_marks = flood_remove_checkerboard(atlas3.crop((1096, 600, 1530, 760)), tol_hard=22.0, tol_soft=46.0, interior_seed=True)
    save("canyon-v2-leg-marks", trim_and_fit(leg_marks, 224, 96, pad=4, bottom_align=False))

    # ── B8.12 Observatory Pass Canyon Extensions (2 flanking cliff wings from Atlas 3 bottom-left) ──
    pass_w = flood_remove_checkerboard(atlas3.crop((8, 796, 232, 972)), tol_hard=24.0, tol_soft=48.0)
    pass_e = flood_remove_checkerboard(atlas3.crop((226, 796, 460, 968)), tol_hard=24.0, tol_soft=48.0)
    save("canyon-v2-pass-west", trim_and_fit(pass_w, 168, 136, pad=3, bottom_align=True))
    save("canyon-v2-pass-east", trim_and_fit(pass_e, 168, 136, pad=3, bottom_align=True))

    # ── B8.13 Foreground Rock Occlusion Pieces (3 overhanging rocks from Atlas 3 bottom-center) ──
    occluders = [
        ("canyon-v2-occluder-a", (468, 804, 706, 970), 144, 108, True, (206, 112, 238, 166)),
        ("canyon-v2-occluder-b", (676, 824, 882, 972), 136, 96, False, (0, 0, 38, 56)),
        ("canyon-v2-occluder-c", (882, 812, 1106, 972), 144, 108, True, None),
    ]
    for name, box, ww, wh, seed_in, mask_box in occluders:
        crop = atlas3.crop(box)
        if mask_box:
            crop = clear_local(crop, *mask_box)
        clean = flood_remove_checkerboard(crop, tol_hard=24.0, tol_soft=48.0, interior_seed=seed_in)
        save(name, trim_and_fit(clean, ww, wh, pad=3, bottom_align=True))

    # ── B8.14 Small Sparse Desert Vegetation (3 compact flora variants from Sheet 1 bottom-right) ──
    flora = [
        ("canyon-v2-flora-a", (1214, 896, 1320, 988), 48, 44),
        ("canyon-v2-flora-b", (1322, 900, 1420, 988), 46, 44),
        ("canyon-v2-flora-c", (1422, 882, 1514, 988), 44, 52),
    ]
    for name, box, ww, wh in flora:
        clean = flood_remove_checkerboard(sheet1.crop(box), tol_hard=24.0, tol_soft=48.0, interior_seed=True)
        save(name, trim_and_fit(clean, ww, wh, pad=2, bottom_align=True))

    # ── Expedition-scale Canyon Wayfarer (256x176 world -> 512x352 @2x from approved R5 wayfarer-ship) ──
    ship_src = Image.open("src/assets/art/ranch/wayfarer-ship.png").convert("RGBA")
    save("canyon-wayfarer-ship", ship_src.resize((512, 352), Image.Resampling.LANCZOS))

    print(f"Prepared {count} Redshift Badlands V2 @2x assets in {OUT}/")


if __name__ == "__main__":
    main()
