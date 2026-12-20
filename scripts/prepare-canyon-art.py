#!/usr/bin/env python3
"""
Prepares Redshift Badlands production art at exact 2x texel density (GUG-035 / GUG-036)
from the art/ assets added on feat/redshift_assets.

Outputs crisp, transparent @2x PNGs into src/assets/art/canyon/ with:
- Exact even integer dimensions (<= 2048px)
- Zero checkerboard, labels, or matte fringe
- Seamlessly blended terrain tiles (512x512 @2x -> 256 world repeat)
- Paired state-variant registration for Survey Flags, Buried Conduit, and Observatory Pass
"""
import math
import os
from collections import deque
from PIL import Image, ImageChops, ImageFilter

ART = "art"
OUT = "src/assets/art/canyon"


def make_seamless_tile(src_path: str, size: int = 512, desaturate: float = 1.0, brightness: float = 1.0) -> Image.Image:
    """Converts a square texture into a seamlessly tiling 512x512 texture via toroidal edge crossfade."""
    im = Image.open(src_path).convert("RGB")
    # Center-crop square if needed
    w, h = im.size
    side = min(w, h)
    im = im.crop(((w - side) // 2, (h - side) // 2, (w + side) // 2, (h + side) // 2))
    im = im.resize((size, size), Image.Resampling.LANCZOS)

    # Create shifted copy (half-offset) and blend smoothly across borders so edges tile invisibly
    shifted = ImageChops.offset(im, size // 2, size // 2)
    mask = Image.new("L", (size, size), 0)
    mpx = mask.load()
    half = size / 2.0
    for y in range(size):
        ny = abs(y - half) / half  # 0 at center, 1 at border
        for x in range(size):
            nx = abs(x - half) / half
            # Smooth raised-cosine weight: 0 in center, 1 along edges
            wx = max(0.0, (nx - 0.58) / 0.42) if nx > 0.58 else 0.0
            wy = max(0.0, (ny - 0.58) / 0.42) if ny > 0.58 else 0.0
            w_edge = max(wx, wy)
            w_edge = w_edge * w_edge * (3.0 - 2.0 * w_edge)
            mpx[x, y] = int(round(w_edge * 255))
    blended = Image.composite(shifted, im, mask)

    if desaturate != 1.0 or brightness != 1.0:
        px = blended.load()
        for y in range(size):
            for x in range(size):
                r, g, b = px[x, y]
                lum = 0.299 * r + 0.587 * g + 0.114 * b
                r = int(max(0, min(255, (lum + (r - lum) * desaturate) * brightness)))
                g = int(max(0, min(255, (lum + (g - lum) * desaturate) * brightness)))
                b = int(max(0, min(255, (lum + (b - lum) * desaturate) * brightness)))
                px[x, y] = (r, g, b)
    return blended.convert("RGBA")


def flood_remove_bg(
    im: Image.Image,
    bg_rgb: tuple[int, int, int],
    tol_hard: float = 26.0,
    tol_soft: float = 46.0,
    feather_bottom_dust: bool = True,
    interior_seed_min_y: int | None = None,
) -> Image.Image:
    """
    Removes uniform or faintly-checkered light background from the outside border
    (and optional lower-region interior holes between legs/tables) via flood-fill.
    """
    rgba = im.convert("RGBA")
    w, h = rgba.size
    px = rgba.load()
    br, bg_g, bb = bg_rgb

    def dist(r: int, g: int, b: int) -> float:
        return math.sqrt((r - br) ** 2 + (g - bg_g) ** 2 + (b - bb) ** 2)

    visited = bytearray(w * h)
    is_bg = bytearray(w * h)
    q = deque()

    def seed(x: int, y: int):
        idx = y * w + x
        if not visited[idx]:
            visited[idx] = 1
            q.append((x, y))

    # Seed from all four borders
    for x in range(w):
        for y in (0, h - 1):
            r, g, b, a = px[x, y]
            if a < 20 or dist(r, g, b) <= tol_soft:
                seed(x, y)
    for y in range(h):
        for x in (0, w - 1):
            r, g, b, a = px[x, y]
            if a < 20 or dist(r, g, b) <= tol_soft:
                seed(x, y)

    # Optional interior parchment holes (e.g., open gaps between tripod legs / under field desks)
    if interior_seed_min_y is not None:
        for y in range(interior_seed_min_y, h):
            for x in range(w):
                r, g, b, a = px[x, y]
                if a >= 200 and dist(r, g, b) <= 12.0:
                    seed(x, y)

    while q:
        cx, cy = q.popleft()
        r, g, b, a = px[cx, cy]
        d = dist(r, g, b)
        if a < 20 or d <= tol_hard:
            is_bg[cy * w + cx] = 2  # hard transparent
            for dx, dy in ((-1, 0), (1, 0), (0, -1), (0, 1)):
                nx, ny = cx + dx, cy + dy
                if 0 <= nx < w and 0 <= ny < h:
                    nidx = ny * w + nx
                    if not visited[nidx]:
                        nr, ng, nb, na = px[nx, ny]
                        if na < 20 or dist(nr, ng, nb) <= tol_soft:
                            visited[nidx] = 1
                            q.append((nx, ny))
        elif d <= tol_soft:
            is_bg[cy * w + cx] = 1  # soft fringe
            if feather_bottom_dust and d <= (tol_hard + tol_soft) * 0.55:
                for dx, dy in ((-1, 0), (1, 0), (0, -1), (0, 1)):
                    nx, ny = cx + dx, cy + dy
                    if 0 <= nx < w and 0 <= ny < h:
                        nidx = ny * w + nx
                        if not visited[nidx]:
                            nr, ng, nb, na = px[nx, ny]
                            if na < 20 or dist(nr, ng, nb) <= tol_soft:
                                visited[nidx] = 1
                                q.append((nx, ny))

    # Apply transparency + de-fringe edge pixels
    for y in range(h):
        row = y * w
        for x in range(w):
            st = is_bg[row + x]
            if st == 2:
                px[x, y] = (0, 0, 0, 0)
            elif st == 1:
                r, g, b, a = px[x, y]
                d = dist(r, g, b)
                t = max(0.0, min(1.0, (d - tol_hard) / max(1.0, tol_soft - tol_hard)))
                alpha = int(round(a * (t * t * (3.0 - 2.0 * t))))
                px[x, y] = (r, g, b, alpha) if alpha >= 8 else (0, 0, 0, 0)
            else:
                r, g, b, a = px[x, y]
                if a > 0 and dist(r, g, b) < tol_soft * 1.3:
                    touches_bg = False
                    for dx, dy in ((-1, 0), (1, 0), (0, -1), (0, 1)):
                        nx, ny = x + dx, y + dy
                        if 0 <= nx < w and 0 <= ny < h and is_bg[ny * w + nx] == 2:
                            touches_bg = True
                            break
                    if touches_bg:
                        px[x, y] = (r, g, b, int(a * 0.35))
    return rgba


def keep_primary_cluster(im: Image.Image, min_ratio: float = 0.08) -> Image.Image:
    """Drops tiny stray neighbor sticker fragments along crop edges while keeping the main object + nearby pebbles."""
    rgba = im.convert("RGBA")
    w, h = rgba.size
    ds = 4
    sw, sh = max(1, w // ds), max(1, h // ds)
    small = rgba.resize((sw, sh), Image.Resampling.BOX)
    spx = small.load()
    vis = [[0] * sw for _ in range(sh)]
    comps = []
    cid = 0
    for y in range(sh):
        for x in range(sw):
            if spx[x, y][3] > 20 and vis[y][x] == 0:
                cid += 1
                stack = [(y, x)]
                vis[y][x] = cid
                cells = []
                while stack:
                    cy, cx = stack.pop()
                    cells.append((cx, cy))
                    for dy, dx in ((-1, 0), (1, 0), (0, -1), (0, 1), (-1, -1), (-1, 1), (1, -1), (1, 1)):
                        ny, nx = cy + dy, cx + dx
                        if 0 <= ny < sh and 0 <= nx < sw and spx[nx, ny][3] > 20 and vis[ny][nx] == 0:
                            vis[ny][nx] = cid
                            stack.append((ny, nx))
                comps.append((cid, len(cells)))
    if len(comps) <= 1:
        return rgba
    max_sz = max(sz for _, sz in comps)
    keep = {c for c, sz in comps if sz >= max_sz * min_ratio}
    px = rgba.load()
    for y in range(h):
        sy = min(sh - 1, y // ds)
        for x in range(w):
            sx = min(sw - 1, x // ds)
            c = vis[sy][sx]
            if c != 0 and c not in keep:
                px[x, y] = (0, 0, 0, 0)
    return rgba


def trim_and_fit(
    im: Image.Image,
    world_w: int,
    world_h: int,
    pad: int = 4,
    bottom_align: bool = True,
) -> Image.Image:
    """Strips near-zero alpha dust, trims transparent margin tightly, and scales cleanly into @2x canvas."""
    tw, th = world_w * 2, world_h * 2
    rgba = im.convert("RGBA")
    # Strip stray near-transparent corner dust (a < 22) BEFORE computing tight bbox
    rw, rh = rgba.size
    rpx = rgba.load()
    for y in range(rh):
        for x in range(rw):
            if rpx[x, y][3] < 22:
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
            if px[x, y][3] < 8:
                px[x, y] = (0, 0, 0, 0)
    return canvas


def feather_decal(im: Image.Image, world_w: int, world_h: int, elliptical: bool = False) -> Image.Image:
    """Prepares a ground-detail decal at @2x with soft perimeter feathering so no box edge appears."""
    tw, th = world_w * 2, world_h * 2
    rgba = im.convert("RGBA")
    rw, rh = rgba.size
    rpx = rgba.load()
    for y in range(rh):
        for x in range(rw):
            if rpx[x, y][3] < 16:
                rpx[x, y] = (0, 0, 0, 0)
    bbox = rgba.getbbox()
    if bbox:
        rgba = rgba.crop(bbox)
    resized = rgba.resize((tw, th), Image.Resampling.LANCZOS)
    px = resized.load()
    mx = max(10, int(tw * 0.14))
    my = max(10, int(th * 0.14))
    cx, cy = tw / 2.0, th / 2.0
    for y in range(th):
        dy = min(y, th - 1 - y)
        fy = (dy / my) if dy < my else 1.0
        for x in range(tw):
            r, g, b, a = px[x, y]
            if a < 6:
                px[x, y] = (0, 0, 0, 0)
                continue
            if elliptical:
                dist_n = math.sqrt(((x - cx) / (cx * 0.94)) ** 2 + ((y - cy) / (cy * 0.94)) ** 2)
                f = max(0.0, min(1.0, (1.0 - dist_n) / 0.28))
            else:
                dx = min(x, tw - 1 - x)
                fx = (dx / mx) if dx < mx else 1.0
                f = fx * fy
            f = f * f * (3.0 - 2.0 * f)
            na = int(round(a * f))
            px[x, y] = (r, g, b, na) if na >= 4 else (0, 0, 0, 0)
    return resized


def extract_b4_observatory_pass() -> tuple[Image.Image, Image.Image]:
    """
    Extracts Observatory Pass (B4) as paired locked/active transparent @2x sprites (384x288 -> 192x144).
    Removes the upper sky cleanly while preserving the sandstone canyon pass, Meridian arch/sign,
    utility box, distant observatory dome, and swaps the hanging lantern between Inactive and Active.
    """
    im = Image.open(os.path.join(ART, "Giddy Up Galaxy_ Observatory Pass Brief.png")).convert("RGBA")
    hero = im.crop((14, 96, 1004, 522)).copy()
    w, h = hero.size
    px = hero.load()

    visited = bytearray(w * h)
    sky = bytearray(w * h)
    q = deque()

    def is_sky_pixel(r: int, g: int, b: int) -> bool:
        lum = 0.299 * r + 0.587 * g + 0.114 * b
        if lum < 145:
            return False
        if b >= 165 and (r - b) < 42:
            return True
        if b >= 185 and (r - b) < 58:
            return True
        return False

    for x in range(w):
        for y in range(0, 6):
            r, g, b, _ = px[x, y]
            if is_sky_pixel(r, g, b):
                idx = y * w + x
                if not visited[idx]:
                    visited[idx] = 1
                    q.append((x, y))

    while q:
        cx, cy = q.popleft()
        sky[cy * w + cx] = 1
        if cy > 275:
            continue
        for dx, dy in ((-1, 0), (1, 0), (0, -1), (0, 1)):
            nx, ny = cx + dx, cy + dy
            if 0 <= nx < w and 0 <= ny < min(h, 280):
                nidx = ny * w + nx
                if not visited[nidx]:
                    nr, ng, nb, _ = px[nx, ny]
                    if is_sky_pixel(nr, ng, nb):
                        visited[nidx] = 1
                        q.append((nx, ny))

    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            if sky[y * w + x]:
                px[x, y] = (0, 0, 0, 0)
                continue
            fx = 1.0
            if x < 54:
                fx = x / 54.0
            elif x > w - 54:
                fx = (w - 1 - x) / 54.0
            fy = 1.0
            if y > h - 42:
                fy = (h - 1 - y) / 42.0
            if y < 28 and (x < 90 or x > w - 90):
                fy = min(fy, y / 28.0)
            f = fx * fy
            f = f * f * (3.0 - 2.0 * f)
            if y < 285:
                for dx, dy in ((-1, 0), (1, 0), (0, -1), (0, 1)):
                    nx, ny = x + dx, y + dy
                    if 0 <= nx < w and 0 <= ny < h and sky[ny * w + nx]:
                        f *= 0.65
                        break
            na = int(round(a * f))
            px[x, y] = (r, g, b, na) if na >= 4 else (0, 0, 0, 0)

    active_hero = hero.copy()
    locked_hero = hero.copy()
    lpx = locked_hero.load()
    for y in range(132, 194):
        for x in range(364, 412):
            r, g, b, a = lpx[x, y]
            if a < 10:
                continue
            if r > 175 and g > 130 and (r - b) > 55:
                lum = int((0.299 * r + 0.587 * g + 0.114 * b) * 0.44)
                lpx[x, y] = (int(lum * 0.85), int(lum * 0.94), min(255, int(lum * 1.08)), a)

    return locked_hero.resize((384, 288), Image.Resampling.LANCZOS), active_hero.resize((384, 288), Image.Resampling.LANCZOS)


def main():
    os.makedirs(OUT, exist_ok=True)
    count = 0

    def save(name: str, im: Image.Image):
        nonlocal count
        w, h = im.size
        assert w % 2 == 0 and h % 2 == 0 and w <= 2048 and h <= 2048, f"{name} invalid size {w}x{h}"
        im.save(os.path.join(OUT, f"{name}.png"), optimize=True)
        count += 1

    # ── 1. SEAMLESS TERRAIN & CLIFF TILES (512x512 @2x -> 256 tileSize) ──
    save("canyon-ground-rust", make_seamless_tile(os.path.join(ART, "Retro Rust Sandstone Swirls-1.png"), 512, desaturate=0.92, brightness=0.96))
    save("canyon-path-ochre", make_seamless_tile(os.path.join(ART, "Textured Ochre Trail Dirt Background-2.png"), 512, desaturate=0.84, brightness=0.98))
    save("canyon-cliff-rim", make_seamless_tile(os.path.join(ART, "Cosmic Frontier Marbled Rock Texture-3.png"), 512, desaturate=0.95, brightness=0.86))

    # ── 2. GROUND VARIATION & DRY WASH DECALS ──
    save("canyon-wash-a", feather_decal(Image.open(os.path.join(ART, "Eroded Desert Wash Tile-1.png")), 160, 100))
    save("canyon-wash-b", feather_decal(Image.open(os.path.join(ART, "Retro Desert Wash Terrain Decal.png")), 160, 100))
    save("canyon-patch-terracotta", feather_decal(Image.open(os.path.join(ART, "Vintage Terracotta Halftone Sandstone Texture-2.png")), 120, 80, elliptical=True))
    save("canyon-patch-soil", feather_decal(Image.open(os.path.join(ART, "Retro Sandy Desert Soil Texture.png")), 120, 80, elliptical=True))

    # ── 3. FIVE B1 MAJOR GEOLOGICAL FORMATIONS (Mesas & Spires) ──
    mesa_specs = [
        ("canyon-mesa-west", "West Mesa Production Art Brief.png", (16, 98, 978, 696), (249, 248, 248), 256, 224),
        ("canyon-mesa-red-butte", "Red Butte Production Art Brief.png", (16, 98, 956, 704), (249, 248, 245), 264, 260),
        ("canyon-mesa-south-rim", "South Rim Badlands Production Brief.png", (16, 98, 956, 704), (249, 249, 248), 304, 210),
        ("canyon-mesa-iron-wall", "Iron Wall Production Art Brief.png", (16, 98, 976, 704), (250, 250, 249), 480, 224),
        ("canyon-mesa-east-spire", "East Spire Production Art Brief.png", (16, 98, 956, 704), (245, 244, 242), 264, 280),
    ]
    for name, fname, box, bg, ww, wh in mesa_specs:
        raw = Image.open(os.path.join(ART, fname)).crop(box)
        clean = flood_remove_bg(raw, bg, tol_hard=30.0, tol_soft=54.0)
        save(name, trim_and_fit(clean, ww, wh, pad=4, bottom_align=True))

    # ── 4. B2 SURVEY STATIONS & PAIRED STATE FLAGS / PROPS ──
    survey_im = Image.open(os.path.join(ART, "Giddy Up Galaxy Survey Stations.png"))
    parchment = (252, 239, 216)
    station_crops = [
        ("canyon-station-north", (18, 98, 514, 396), 104, 96, 200),
        ("canyon-station-ridge", (526, 98, 1020, 396), 104, 96, 175),
        ("canyon-station-basin", (1030, 98, 1518, 396), 104, 96, 195),
    ]
    for name, box, ww, wh, seed_y in station_crops:
        clean = flood_remove_bg(survey_im.crop(box), parchment, tol_hard=28.0, tol_soft=50.0, interior_seed_min_y=seed_y)
        save(name, trim_and_fit(clean, ww, wh, pad=3, bottom_align=True))

    # Tight crops strictly inside the "Survey Markers & UI Props" panel (zero header bar or caption text)
    prop_crops = [
        ("canyon-flag-unsampled", (816, 540, 932, 668), 30, 52),
        ("canyon-flag-sampled", (948, 540, 1068, 668), 30, 52),
        ("canyon-datacase-closed", (1080, 554, 1208, 666), 32, 28),
        ("canyon-datacase-open", (1216, 540, 1384, 666), 38, 32),
        ("canyon-trail-beacon", (1396, 540, 1498, 666), 26, 44),
    ]
    for name, box, ww, wh in prop_crops:
        clean = flood_remove_bg(survey_im.crop(box), parchment, tol_hard=28.0, tol_soft=50.0)
        save(name, trim_and_fit(clean, ww, wh, pad=2, bottom_align=True))

    # ── 5. B3 BURIED CONDUIT DISCOVERY (PAIRED BEFORE / AFTER STATES) ──
    conduit_im = Image.open(os.path.join(ART, "Giddy Up Galaxy Conduit Discovery Brief.png"))
    conduit_hidden = flood_remove_bg(conduit_im.crop((14, 126, 510, 456)), parchment, tol_hard=28.0, tol_soft=52.0)
    conduit_exposed = flood_remove_bg(conduit_im.crop((512, 126, 1064, 456)), parchment, tol_hard=28.0, tol_soft=52.0)
    save("canyon-conduit-hidden", trim_and_fit(conduit_hidden, 144, 80, pad=3, bottom_align=True))
    save("canyon-conduit-exposed", trim_and_fit(conduit_exposed, 144, 80, pad=3, bottom_align=True))

    # ── 6. B4 OBSERVATORY PASS TRAILHEAD (PAIRED LOCKED / ACTIVE STATES) ──
    pass_locked, pass_active = extract_b4_observatory_pass()
    save("canyon-pass-locked", pass_locked)
    save("canyon-pass-active", pass_active)

    # ── 7. STANDALONE TRANSPARENT BADLANDS PROPS, FLORA & LANDMARKS ──
    standalone = [
        ("canyon-arch", "Retro Desert Arch in Halftone Ink.png", 160, 104),
        ("canyon-beacon-tower", "Retro Desert Beacon Tower.png", 72, 120),
        ("canyon-radio-camp", "Retro Desert Radio Outpost Gear.png", 136, 88),
        ("canyon-stargaze-camp", "Retro Stargazing Camp Setup.png", 136, 88),
        ("canyon-sat-relay", "Weathered Desert Satellite Relay.png", 92, 108),
        ("canyon-cairn", "Weathered Desert Survey Cairns.png", 56, 64),
        ("canyon-boulders", "Retro Sandstone Rock Formation.png", 104, 64),
        ("canyon-gravel-mound", "Retro Red Sandstone Gravel Mound.png", 112, 60),
        ("canyon-driftwood-sage", "Sun-Bleached Driftwood in the Sagebrush.png", 88, 56),
        ("canyon-driftwood-branch", "Twisted Desert Driftwood Branch-2.png", 80, 48),
        ("canyon-driftwood-grass", "Twisted Desert Driftwood with Dry Grass-3.png", 80, 52),
        ("canyon-plant-cluster", "Vintage Desert Plant Cluster.png", 96, 64),
        ("canyon-grass-rocks", "Desert Grass Tuft and Sandstone Rocks-4.png", 64, 46),
        ("canyon-grass-clump", "Dry Desert Grass Clump-6.png", 56, 44),
        ("canyon-grass-wind", "Wind-Bent Dry Grass Tuft-5.png", 56, 44),
    ]
    for name, fname, ww, wh in standalone:
        im = Image.open(os.path.join(ART, fname)).convert("RGBA")
        save(name, trim_and_fit(im, ww, wh, pad=3, bottom_align=True))

    # ── 8. BADLANDS PROP STICKER SHEET (TRANSPARENT ISLANDS, PRIMARY CLUSTER ONLY) ──
    sticker = Image.open(os.path.join(ART, "Desert Badlands Prop Sticker Sheet.png")).convert("RGBA")
    sticker_crops = [
        ("canyon-rock-cluster", (8, 160, 552, 440), 92, 56),
        ("canyon-rock-single", (556, 304, 756, 424), 44, 32),
        ("canyon-joshua", (648, 12, 994, 436), 68, 84),
        ("canyon-yucca-bloom", (982, 144, 1232, 440), 50, 62),
        ("canyon-ocotillo", (12, 460, 320, 668), 58, 44),
        ("canyon-prickly-pear", (480, 464, 692, 636), 46, 40),
        ("canyon-culvert", (8, 800, 480, 1000), 84, 48),
        ("canyon-solar-sensor", (468, 644, 684, 1000), 40, 64),
        ("canyon-cairn-low", (704, 796, 1024, 996), 52, 38),
        ("canyon-skull", (1036, 824, 1304, 996), 48, 32),
        ("canyon-wind-vane", (1312, 604, 1524, 1000), 42, 72),
    ]
    for name, box, ww, wh in sticker_crops:
        cleaned = keep_primary_cluster(sticker.crop(box), min_ratio=0.14)
        save(name, trim_and_fit(cleaned, ww, wh, pad=3, bottom_align=True))

    print(f"Prepared {count} Redshift Badlands @2x production assets in {OUT}/")


if __name__ == "__main__":
    main()
