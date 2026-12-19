#!/usr/bin/env python3
"""
Prepares V3 Ranch assets at exact 2x texel density (GUG-036 sprite standards):
1. Approved R2 Cowgirl directional sprites (south/east/north/west) from r2-cowgirl-turnaround.png
2. Approved R3 Scout directional sprites (south/east/north/west) from r3-scout-turnaround.png
3. V3 Ground Decals & Workshop/Garden props from r14-desert-ground-decals.png
"""
import os
from PIL import Image

REF = "docs/design-bible/reference"
OUT_RANCH = "src/assets/art/ranch"
OUT_CHAR = "src/assets/art/characters"

def normalize_alpha(im: Image.Image) -> Image.Image:
    px = im.load()
    w, h = im.size
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            if a >= 248:
                px[x, y] = (r, g, b, 255)
            elif a < 8:
                px[x, y] = (0, 0, 0, 0)
    return im

def fit_character(src: Image.Image, crop, target_w: int, target_h: int) -> Image.Image:
    """Crops character pose, scales cleanly preserving aspect ratio to fill target_h, bottom-centered."""
    x, y, w, h = crop
    sub = src.crop((x, y, x + w, y + h))
    # Leave 2px bottom pad so boots/paws never clip and scale cleanly inside target canvas
    usable_h = target_h - 2
    scale = min((target_w - 4) / w, usable_h / h)
    nw = max(2, round(w * scale))
    nh = max(2, round(h * scale))
    resized = sub.resize((nw, nh), Image.Resampling.LANCZOS)
    canvas = Image.new("RGBA", (target_w, target_h), (0, 0, 0, 0))
    ox = (target_w - nw) // 2
    oy = target_h - nh - 1
    canvas.paste(resized, (ox, oy), resized)
    return normalize_alpha(canvas)

def main():
    os.makedirs(OUT_RANCH, exist_ok=True)
    os.makedirs(OUT_CHAR, exist_ok=True)

    # 1. R2 Cowgirl (32x48 world -> 64x96 @2x texels; shared canvas across all 4 directions)
    cowgirl_im = Image.open(os.path.join(REF, "r2-cowgirl-turnaround.png")).convert("RGBA")
    cowgirl_poses = [
        ("cowgirl-front", [110, 74, 318, 712]),
        ("cowgirl-right", [520, 72, 311, 714]),
        ("cowgirl-back",  [936, 77, 324, 709]),
        ("cowgirl-left",  [1388, 74, 297, 712]),
    ]
    for name, crop in cowgirl_poses:
        out = fit_character(cowgirl_im, crop, 64, 96)
        out.save(os.path.join(OUT_CHAR, f"{name}.png"), optimize=True)

    # 2. R3 Scout (36x28 world -> 72x56 @2x texels; shared canvas across all 4 directions)
    scout_im = Image.open(os.path.join(REF, "r3-scout-turnaround.png")).convert("RGBA")
    scout_poses = [
        ("scout-front", [106, 291, 238, 390]),
        ("scout-right", [367, 283, 471, 398]),
        ("scout-back",  [901, 291, 233, 390]),
        ("scout-left",  [1215, 283, 471, 398]),
    ]
    for name, crop in scout_poses:
        out = fit_character(scout_im, crop, 72, 56)
        out.save(os.path.join(OUT_CHAR, f"{name}.png"), optimize=True)

    # 3. V3 Ground Decals & Workshop/Garden Props (r14-desert-ground-decals.png)
    decal_im = Image.open(os.path.join(REF, "r14-desert-ground-decals.png")).convert("RGBA")
    decals = [
        # Irregular gravel scatter (48x32 world -> 96x64 @2x)
        ("v3-gravel-a", [177, 24, 323, 151], [48, 32]),
        ("v3-gravel-b", [593, 26, 322, 149], [48, 32]),
        ("v3-gravel-c", [1045, 28, 300, 147], [48, 32]),
        # Windblown sand ripples (96x64 world -> 192x128 @2x)
        ("v3-sand-a", [18, 178, 490, 234], [96, 64]),
        ("v3-sand-b", [512, 178, 490, 234], [96, 64]),
        ("v3-sand-c", [1028, 178, 490, 234], [96, 64]),
        # Worn workshop ground apron (160x96 world -> 320x192 @2x)
        ("v3-workshop-apron", [37, 415, 843, 350], [160, 96]),
        # Small garden edging pieces
        ("v3-edge-wood-straight", [926, 444, 276, 92], [36, 14]),
        ("v3-edge-wood-corner", [1204, 420, 154, 114], [20, 16]),
        ("v3-edge-wood-post", [1372, 434, 86, 100], [12, 16]),
        ("v3-edge-stone-straight", [937, 540, 268, 102], [36, 16]),
        ("v3-edge-stone-corner", [1217, 554, 135, 88], [20, 16]),
        ("v3-edge-stone-single", [1373, 565, 86, 76], [14, 14]),
        # Hose & cable connector ends
        ("v3-conn-hose-a", [912, 700, 180, 68], [24, 10]),
        ("v3-conn-hose-elbow", [1130, 694, 118, 80], [18, 14]),
        ("v3-conn-elec-a", [910, 812, 176, 66], [24, 10]),
        ("v3-conn-elec-elbow", [1132, 812, 137, 80], [20, 14]),
        # Boot footprint trail decals (32x64 world -> 64x128 @2x)
        ("v3-footprints-a", [112, 768, 190, 250], [32, 64]),
        ("v3-footprints-b", [371, 768, 182, 248], [32, 64]),
        ("v3-footprints-c", [635, 768, 181, 248], [32, 64]),
    ]
    soft_decals = {
        "v3-gravel-a", "v3-gravel-b", "v3-gravel-c",
        "v3-sand-a", "v3-sand-b", "v3-sand-c",
        "v3-workshop-apron",
        "v3-footprints-a", "v3-footprints-b", "v3-footprints-c",
    }
    for asset_id, (x, y, w, h), (dw, dh) in decals:
        tw, th = dw * 2, dh * 2
        cropped = decal_im.crop((x, y, x + w, y + h))
        resized = cropped.resize((tw, th), Image.Resampling.LANCZOS)
        # Keep soft feathered alphas for ground decals; gently fade perimeter so no box edge appears
        px = resized.load()
        is_soft = asset_id in soft_decals
        margin_x = max(6, int(tw * 0.12))
        margin_y = max(6, int(th * 0.12))
        for py in range(th):
            fy = 1.0
            if is_soft:
                dy = min(py, th - 1 - py)
                if dy < margin_y:
                    fy = dy / margin_y
            for px_x in range(tw):
                r, g, b, a = px[px_x, py]
                if a < 6:
                    px[px_x, py] = (0, 0, 0, 0)
                    continue
                if is_soft:
                    dx = min(px_x, tw - 1 - px_x)
                    fx = (dx / margin_x) if dx < margin_x else 1.0
                    # Smoothstep fade near border
                    f = fx * fy
                    f = f * f * (3.0 - 2.0 * f)
                    if asset_id.startswith("v3-footprints-"):
                        # Key out pale cream sheet halo so only warm dark boot-tread impressions remain
                        lum = 0.299 * r + 0.587 * g + 0.114 * b
                        tread = max(0.0, min(1.0, (214.0 - lum) / 56.0))
                        # Darken slightly toward compacted earth brown so treads read naturally on paths
                        r = int(r * 0.78)
                        g = int(g * 0.74)
                        b = int(b * 0.68)
                        na = int(round(a * f * tread))
                    else:
                        na = int(round(a * f))
                    if na < 4:
                        px[px_x, py] = (0, 0, 0, 0)
                    else:
                        px[px_x, py] = (r, g, b, na)
        resized.save(os.path.join(OUT_RANCH, f"{asset_id}.png"), optimize=True)

    print(f"Prepared 4 Cowgirl + 4 Scout + {len(decals)} V3 ground/prop @2x assets.")

if __name__ == "__main__":
    main()
