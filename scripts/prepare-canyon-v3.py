#!/usr/bin/env python3
"""
Prepares Redshift Badlands V3 (B9.01–B9.05 + high-res dry washes, soft landing clearing,
and 15%-enlarged native-crisp B2 survey station anchors) at exact 2x texel density.

Every single V3 sprite is strictly DOWNSAMPLED from high-resolution native source artwork
(1536x1024 / 1774x887 RGBA & RGB) with zero upscaling, matching the Wayfarer & B1 mesa
sharpness benchmark (Review §9).
"""
import math
import os
from collections import deque
from PIL import Image, ImageChops, ImageEnhance

UPLOAD_DIR = os.environ.get(
    "BADLANDS_V3_ART_DIR",
    "/home/antigravity/upload/621cbcdf-a213-4bcf-ba8f-82e66c74e601",
)
OUT = "src/assets/art/canyon"


def make_seamless_tile(
    im_src: Image.Image,
    size: int = 512,
    desaturate: float = 1.0,
    brightness: float = 1.0,
    contrast: float = 1.0,
) -> Image.Image:
    """Downsamples a high-res texture to a seamlessly tiling 512x512 @2x tile with calm contrast."""
    im = im_src.convert("RGB")
    w, h = im.size
    side = min(w, h)
    im = im.crop(((w - side) // 2, (h - side) // 2, (w + side) // 2, (h + side) // 2))
    im = im.resize((size, size), Image.Resampling.LANCZOS)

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
            r = mr + (r - mr) * contrast
            g = mg + (g - mg) * contrast
            b = mb + (b - mb) * contrast
            lum = 0.299 * r + 0.587 * g + 0.114 * b
            r = (lum + (r - lum) * desaturate) * brightness
            g = (lum + (g - lum) * desaturate) * brightness
            b = (lum + (b - lum) * desaturate) * brightness
            px[x, y] = (int(max(0, min(255, r))), int(max(0, min(255, g))), int(max(0, min(255, b))))
    return blended.convert("RGBA")


def extract_rgba_islands(im: Image.Image, min_area: int = 8000, alpha_thresh: int = 12) -> list[Image.Image]:
    """
    Splits a multi-asset native RGBA image into pixel-perfect isolated component images,
    preserving soft feathered transparent edges and eliminating diagonal neighbor overlap.
    """
    rgba = im.convert("RGBA")
    w, h = rgba.size
    px = rgba.load()
    # Build connected components on a 2x downsampled mask (fast & bridges 1px anti-aliased wisps)
    sw, sh = (w + 1) // 2, (h + 1) // 2
    mask = bytearray(sw * sh)
    for y in range(h):
        sy = y // 2
        row = sy * sw
        for x in range(w):
            if px[x, y][3] > alpha_thresh:
                mask[row + (x // 2)] = 1

    labels = [0] * (sw * sh)
    comps: list[tuple[int, int, int, int, int, int]] = []  # (label, area, x0, y0, x1, y1)
    cur = 0
    for sy in range(sh):
        for sx in range(sw):
            idx = sy * sw + sx
            if mask[idx] and labels[idx] == 0:
                cur += 1
                q = deque([(sx, sy)])
                labels[idx] = cur
                x0 = x1 = sx
                y0 = y1 = sy
                area = 0
                while q:
                    cx, cy = q.popleft()
                    area += 1
                    if cx < x0:
                        x0 = cx
                    if cx > x1:
                        x1 = cx
                    if cy < y0:
                        y0 = cy
                    if cy > y1:
                        y1 = cy
                    for dx, dy in ((-1, 0), (1, 0), (0, -1), (0, 1)):
                        nx, ny = cx + dx, cy + dy
                        if 0 <= nx < sw and 0 <= ny < sh:
                            nidx = ny * sw + nx
                            if mask[nidx] and labels[nidx] == 0:
                                labels[nidx] = cur
                                q.append((nx, ny))
                if area * 4 >= min_area:
                    comps.append((cur, area * 4, x0 * 2, y0 * 2, min(w, (x1 + 1) * 2), min(h, (y1 + 1) * 2)))

    # Sort top-to-bottom (row buckets of 220px), then left-to-right
    comps.sort(key=lambda c: (c[3] // 220, c[2]))

    # Re-assign tiny floating pebble speckles (area < min_area) to their nearest large island
    # by computing bounding-box centroid distance, so pebbles around soft decals stay intact.
    major_ids = {c[0] for c in comps}
    results: list[Image.Image] = []
    for cid, _area, bx0, by0, bx1, by1 in comps:
        # Expand bounding box slightly by 16px to capture nearby feathered pebble specks belonging to this island
        px0 = max(0, bx0 - 16)
        py0 = max(0, by0 - 16)
        px1 = min(w, bx1 + 16)
        py1 = min(h, by1 + 16)
        cw, ch = px1 - px0, py1 - py0
        out = Image.new("RGBA", (cw, ch), (0, 0, 0, 0))
        opx = out.load()
        for y in range(py0, py1):
            sy = y // 2
            srow = sy * sw
            for x in range(px0, px1):
                lbl = labels[srow + (x // 2)]
                if lbl == cid:
                    opx[x - px0, y - py0] = px[x, y]
                elif lbl != 0 and lbl not in major_ids:
                    # Keep tiny unattached pebble if it's inside the main island's tight bbox
                    if bx0 <= x < bx1 and by0 <= y < by1:
                        opx[x - px0, y - py0] = px[x, y]
        bbox = out.getbbox()
        if bbox:
            out = out.crop(bbox)
        results.append(out)
    return results


def fit_2x(
    im: Image.Image,
    world_w: int,
    world_h: int,
    pad: int = 4,
    bottom_align: bool = True,
) -> Image.Image:
    """Downsamples cleanly into exact @2x canvas preserving aspect ratio and soft alpha."""
    tw, th = world_w * 2, world_h * 2
    rgba = im.convert("RGBA")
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
    return canvas


def build_soft_clearing(broad_sediment: Image.Image) -> Image.Image:
    """
    Creates an irregular, non-circular Wayfarer landing clearing from the native broad
    soft-edged sediment decal, subtly brightening & smoothing the central thruster zone.
    """
    fitted = fit_2x(broad_sediment, 280, 120, pad=4, bottom_align=False)
    w, h = fitted.size
    px = fitted.load()
    cx, cy = w * 0.5, h * 0.52
    rx, ry = w * 0.34, h * 0.32
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            if a == 0:
                continue
            dx = (x - cx) / rx
            dy = (y - cy) / ry
            d = math.hypot(dx, dy)
            # Subtle warm disturbed sediment lift in the middle, feathered smoothly to 0 at edges
            if d < 1.15:
                t = max(0.0, 1.0 - d / 1.15)
                lift = t * t * (3.0 - 2.0 * t)
                r = int(min(255, r + lift * 22))
                g = int(min(255, g + lift * 18))
                b = int(min(255, b + lift * 12))
            # Soften outer perimeter slightly so it melts naturally into dusty terracotta
            edge_fade = 1.0 - max(0.0, (d - 1.15) / 0.85) * 0.25
            na = int(max(0, min(255, a * edge_fade)))
            px[x, y] = (r, g, b, na)
    return fitted


def extract_crisp_survey_stations() -> list[tuple[str, Image.Image]]:
    """
    Re-extracts all 3 B2 survey stations from native 1536x1024 art/Giddy Up Galaxy Survey Stations.png
    at 15% larger world scale (120x110 -> 240x220 @2x, still downsampled ~2x from ~496x298 native)
    using the proven parchment (252, 239, 216) flood-fill and a crisp contrast/saturation lift.
    """
    src = Image.open("art/Giddy Up Galaxy Survey Stations.png").convert("RGBA")
    br, bg, bb = 252, 239, 216
    tol_hard, tol_soft = 28.0, 50.0
    specs = [
        ("canyon-v3-station-north", (18, 98, 514, 396), 200),
        ("canyon-v3-station-ridge", (526, 98, 1020, 396), 175),
        ("canyon-v3-station-basin", (1030, 98, 1518, 396), 195),
    ]
    out: list[tuple[str, Image.Image]] = []
    for name, box, seed_y in specs:
        rgba = src.crop(box).convert("RGBA")
        w, h = rgba.size
        px = rgba.load()
        vis = bytearray(w * h)
        state = bytearray(w * h)
        q: deque[tuple[int, int]] = deque()

        def dist(r: int, g: int, b: int) -> float:
            return math.sqrt((r - br) ** 2 + (g - bg) ** 2 + (b - bb) ** 2)

        def seed(x: int, y: int) -> None:
            idx = y * w + x
            if not vis[idx]:
                vis[idx] = 1
                q.append((x, y))

        for x in range(w):
            for y in (0, h - 1):
                if px[x, y][3] < 20 or dist(*px[x, y][:3]) <= tol_soft:
                    seed(x, y)
        for y in range(h):
            for x in (0, w - 1):
                if px[x, y][3] < 20 or dist(*px[x, y][:3]) <= tol_soft:
                    seed(x, y)
        for y in range(seed_y, h):
            for x in range(w):
                if px[x, y][3] >= 200 and dist(*px[x, y][:3]) <= 12.0:
                    seed(x, y)

        while q:
            cx, cy = q.popleft()
            r, g, b, a = px[cx, cy]
            d = dist(r, g, b)
            if a < 20 or d <= tol_hard:
                state[cy * w + cx] = 2
                for dx, dy in ((-1, 0), (1, 0), (0, -1), (0, 1)):
                    nx, ny = cx + dx, cy + dy
                    if 0 <= nx < w and 0 <= ny < h and not vis[ny * w + nx]:
                        nr, ng, nb, na = px[nx, ny]
                        if na < 20 or dist(nr, ng, nb) <= tol_soft:
                            vis[ny * w + nx] = 1
                            q.append((nx, ny))
            elif d <= tol_soft:
                state[cy * w + cx] = 1

        for y in range(h):
            for x in range(w):
                st = state[y * w + x]
                if st == 2:
                    px[x, y] = (0, 0, 0, 0)
                elif st == 1:
                    r, g, b, a = px[x, y]
                    t = max(0.0, min(1.0, (dist(r, g, b) - tol_hard) / (tol_soft - tol_hard)))
                    na = int(round(a * (t * t * (3.0 - 2.0 * t))))
                    px[x, y] = (r, g, b, na) if na >= 12 else (0, 0, 0, 0)

        rgb = rgba.convert("RGB")
        rgb = ImageEnhance.Contrast(rgb).enhance(1.08)
        rgb = ImageEnhance.Color(rgb).enhance(1.10)
        r_ch, g_ch, b_ch = rgb.split()
        a_ch = rgba.split()[3]
        boosted = Image.merge("RGBA", (r_ch, g_ch, b_ch, a_ch))
        out.append((name, fit_2x(boosted, 120, 110, pad=3, bottom_align=True)))
    return out


def main():
    os.makedirs(OUT, exist_ok=True)
    count = 0

    def save(name: str, im: Image.Image):
        nonlocal count
        w, h = im.size
        assert w % 2 == 0 and h % 2 == 0 and w <= 2048 and h <= 2048, f"{name} invalid size {w}x{h}"
        im.save(os.path.join(OUT, f"{name}.png"), optimize=True)
        count += 1

    # ── B9.01 Refined Low-Contrast Terracotta Ground (512x512 @2x from 1536x1024 native) ──
    ground_src = Image.open(os.path.join(UPLOAD_DIR, "Seamless_Terracotta_Desert_Ground_Texture.png"))
    save("canyon-v3-ground", make_seamless_tile(ground_src, 512, desaturate=0.88, brightness=1.02, contrast=0.70))

    # ── B9.02 Refined Compacted Sandstone Trail (512x512 @2x from 1536x1024 native) ──
    trail_src = Image.open(os.path.join(UPLOAD_DIR, "Seamless_Sandy_Sandstone_Trail_Texture.png"))
    save("canyon-v3-trail", make_seamless_tile(trail_src, 512, desaturate=0.82, brightness=1.12, contrast=0.76))

    # ── B9.03 Soft-Edged Sediment Blending Decals (3 large islands from Terrain_Sediment_Decal_Patches.png) ──
    sed_im = Image.open(os.path.join(UPLOAD_DIR, "Terrain_Sediment_Decal_Patches.png"))
    sed_islands = extract_rgba_islands(sed_im, min_area=12000)
    assert len(sed_islands) == 3, f"Expected 3 sediment islands, got {len(sed_islands)}"
    save("canyon-v3-sediment-broad", fit_2x(sed_islands[0], 240, 100, pad=4, bottom_align=False))
    save("canyon-v3-sediment-drift", fit_2x(sed_islands[1], 200, 100, pad=4, bottom_align=False))
    save("canyon-v3-sediment-rocky", fit_2x(sed_islands[2], 220, 104, pad=4, bottom_align=False))
    save("canyon-v3-clearing", build_soft_clearing(sed_islands[0]))

    # ── High-Res Blended Terrain Transition Decals (Desert_Sediment_Transition_Decals.png) ──
    trans_im = Image.open(os.path.join(UPLOAD_DIR, "Desert_Sediment_Transition_Decals.png"))
    trans_islands = extract_rgba_islands(trans_im, min_area=10000)
    assert len(trans_islands) == 6, f"Expected 6 transition islands, got {len(trans_islands)}"
    save("canyon-v3-trans-slope", fit_2x(trans_islands[0], 144, 88, pad=3, bottom_align=False))
    save("canyon-v3-trans-channel", fit_2x(trans_islands[1], 144, 92, pad=3, bottom_align=False))
    save("canyon-v3-trans-ledge", fit_2x(trans_islands[3], 152, 104, pad=3, bottom_align=True))
    save("canyon-v3-trans-sweep", fit_2x(trans_islands[5], 152, 92, pad=3, bottom_align=False))

    # ── B9.04 Large Irregular Boundary Escarpments (Sandstone_Canyon_Cliff_Terrain_Assets.png) ──
    esc_im = Image.open(os.path.join(UPLOAD_DIR, "Sandstone_Canyon_Cliff_Terrain_Assets.png"))
    esc_islands = extract_rgba_islands(esc_im, min_area=20000)
    assert len(esc_islands) == 2, f"Expected 2 escarpment islands, got {len(esc_islands)}"
    save("canyon-v3-escarpment-north", fit_2x(esc_islands[0], 560, 136, pad=4, bottom_align=True))
    save("canyon-v3-escarpment-ridge", fit_2x(esc_islands[1], 560, 176, pad=4, bottom_align=True))

    # ── B9.05 Hero Cliff Junction Blending Piece (Isometric_Desert_Cliff_Junction.png) ──
    junc_im = Image.open(os.path.join(UPLOAD_DIR, "Isometric_Desert_Cliff_Junction.png"))
    save("canyon-v3-cliff-junction", fit_2x(junc_im, 320, 204, pad=4, bottom_align=True))

    # ── High-Res Carved Dry Wash Erosion Channels (Desert_Washes_and_Sandstone_Channels.png) ──
    wash_im = Image.open(os.path.join(UPLOAD_DIR, "Desert_Washes_and_Sandstone_Channels.png"))
    wash_islands = extract_rgba_islands(wash_im, min_area=15000)
    assert len(wash_islands) == 3, f"Expected 3 wash islands, got {len(wash_islands)}"
    save("canyon-v3-wash-long", fit_2x(wash_islands[0], 200, 132, pad=4, bottom_align=False))
    save("canyon-v3-wash-fork", fit_2x(wash_islands[1], 180, 132, pad=4, bottom_align=False))
    save("canyon-v3-wash-bend", fit_2x(wash_islands[2], 210, 80, pad=4, bottom_align=False))

    # ── 15%-Enlarged Native-Crisp Survey Station Anchors (B2 master re-export) ──
    for name, im in extract_crisp_survey_stations():
        save(name, im)

    print(f"Prepared {count} Redshift Badlands V3 @2x assets in {OUT}/")


if __name__ == "__main__":
    main()
