#!/usr/bin/env python3
"""
Prepares Redshift Badlands V4 finishing artwork (B9.05 variant, B9.06 Observatory Pass
integrated canyon walls, B9.07 southern/SE foreground canyon framing pieces, and B9.08
high-contrast orbital-blue/steel/amber survey antenna rigs) at exact 2x texel density.

Every V4 asset is strictly DOWNSAMPLED (1.85x–5.2x) from individual high-resolution
native transparent RGBA artwork, matching the Wayfarer & B1 mesa rendering benchmark.
"""
import math
import os
from PIL import Image

UPLOAD_DIR = os.environ.get(
    "BADLANDS_V4_ART_DIR",
    "/home/antigravity/upload/a7d9d625-51b0-4ecc-84f5-85ca63f964b0",
)
OUT = "src/assets/art/canyon"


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


def feather_cropped_frame(im: Image.Image, side: str) -> Image.Image:
    """
    Softly feathers straight canvas-cropped borders on B9.07 foreground canyon framing
    pieces (left+top+bottom for 'left', right+top+bottom for 'right') with subtle organic
    wobble so they blend seamlessly into the canyon rim in Overview mode as well as
    framing the basin in Exploration mode.
    """
    rgba = im.convert("RGBA")
    w, h = rgba.size
    px = rgba.load()

    def smoothstep(t: float) -> float:
        t = max(0.0, min(1.0, t))
        return t * t * (3.0 - 2.0 * t)

    for y in range(h):
        ny = y / max(1, h - 1)
        wobble_x = 0.015 * math.sin(ny * 19.0) + 0.008 * math.cos(ny * 37.0)
        for x in range(w):
            r, g, b, a = px[x, y]
            if a == 0:
                continue
            nx = x / max(1, w - 1)
            wobble_y = 0.018 * math.sin(nx * 23.0) + 0.010 * math.cos(nx * 41.0)
            factor = 1.0
            # Soften straight bottom ground cut
            bottom_dist = (1.0 - ny) + wobble_y
            if bottom_dist < 0.14:
                factor *= smoothstep(bottom_dist / 0.14)
            # Soften straight outer cliff cut AND opposite lower-corner rock cut
            left_dist = nx + wobble_x
            right_dist = (1.0 - nx) + wobble_x
            if left_dist < 0.10:
                factor *= smoothstep(left_dist / 0.10)
            if right_dist < 0.10:
                factor *= smoothstep(right_dist / 0.10)
            if side == "left" and nx < 0.42:
                top_dist = ny + wobble_y
                if top_dist < 0.09:
                    factor *= smoothstep(top_dist / 0.09)
            elif side == "right" and nx > 0.58:
                top_dist = ny + wobble_y
                if top_dist < 0.09:
                    factor *= smoothstep(top_dist / 0.09)
            if factor < 1.0:
                px[x, y] = (r, g, b, int(round(a * factor)))
    return rgba


def main():
    os.makedirs(OUT, exist_ok=True)
    count = 0

    def save(name: str, im: Image.Image):
        nonlocal count
        w, h = im.size
        assert w % 2 == 0 and h % 2 == 0 and w <= 2048 and h <= 2048, f"{name} invalid size {w}x{h}"
        im.save(os.path.join(OUT, f"{name}.png"), optimize=True)
        count += 1

    # ── B9.08 High-Contrast Survey Station Silhouettes (downsampled ~5.1x from native RGBA) ──
    yagi = Image.open(os.path.join(UPLOAD_DIR, "Weathered_Desert_Yagi_Survey_Rig-1.png"))
    save("canyon-v4-rig-yagi", fit_2x(yagi, 116, 128, pad=4, bottom_align=True))

    loop = Image.open(os.path.join(UPLOAD_DIR, "Vintage_Steampunk_Cross-Loop_Antenna-2.png"))
    save("canyon-v4-rig-loop", fit_2x(loop, 116, 124, pad=4, bottom_align=True))

    solar = Image.open(os.path.join(UPLOAD_DIR, "Weathered_Mid-Century_Sci-Fi_Antenna_Rig-3.png"))
    save("canyon-v4-rig-solar", fit_2x(solar, 116, 128, pad=4, bottom_align=True))

    # ── B9.06 Purpose-Built Observatory Pass Opposing Canyon Walls (downsampled 2.46x from 1774x887) ──
    pass_left = Image.open(os.path.join(UPLOAD_DIR, "Desert_Canyon_Observatory_Pass.png"))
    save("canyon-v4-pass-left", fit_2x(pass_left, 360, 180, pad=4, bottom_align=True))

    pass_right = Image.open(os.path.join(UPLOAD_DIR, "Observatory_Pass_Canyon_Wall.png"))
    save("canyon-v4-pass-right", fit_2x(pass_right, 360, 180, pad=4, bottom_align=True))

    # ── B9.07 Large Southern/SE Foreground Canyon Framing Pieces (feathered cut edges, downsampled 1.95x) ──
    fg_left = feather_cropped_frame(
        Image.open(os.path.join(UPLOAD_DIR, "Sunlit_Desert_Canyon_Overlook.png")),
        side="left",
    )
    save("canyon-v4-fg-left", fit_2x(fg_left, 440, 220, pad=4, bottom_align=True))

    fg_right = feather_cropped_frame(
        Image.open(os.path.join(UPLOAD_DIR, "Layered_Red_Sandstone_Canyon_Frame.png")),
        side="right",
    )
    save("canyon-v4-fg-right", fit_2x(fg_right, 440, 220, pad=4, bottom_align=True))

    # ── B9.05 Second Distinct Stepped Cliff Junction Variant (downsampled 2.4x from 1536x1024) ──
    junction_b = Image.open(os.path.join(UPLOAD_DIR, "Red_Sandstone_Canyon_Cliff_Junction_(1).png"))
    save("canyon-v4-cliff-junction-b", fit_2x(junction_b, 320, 204, pad=4, bottom_align=True))

    print(f"Prepared {count} Redshift Badlands V4 @2x assets in {OUT}/")


if __name__ == "__main__":
    main()
