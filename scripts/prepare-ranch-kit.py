#!/usr/bin/env python3
"""
Slices docs/design-bible/reference/r13-ranch-equipment-atlas.png into runtime @2x textures
under src/assets/art/ranch/kit-*.png following GUG-036 sprite standards (exact 2x texel density,
even whole-pixel texture dimensions).
"""
import os
from PIL import Image

SRC = "docs/design-bible/reference/r13-ranch-equipment-atlas.png"
OUT = "src/assets/art/ranch"

# (id, crop [x, y, w, h], world displaySize [w, h]) -> output texture is [2*w, 2*h]
KIT_ASSETS = [
    # Row 0: terrain scatter, dry grass tufts, desert shrubs
    ("kit-rock-scatter-a", [12, 10, 240, 121], [64, 32]),
    ("kit-rock-scatter-b", [264, 15, 235, 115], [58, 28]),
    ("kit-rock-scatter-c", [510, 10, 207, 119], [52, 30]),
    ("kit-rock-agave", [730, 25, 180, 101], [48, 27]),
    ("kit-grass-wide", [926, 21, 157, 100], [42, 27]),
    ("kit-grass-tuft-a", [1091, 35, 99, 81], [28, 23]),
    ("kit-grass-tuft-b", [1198, 26, 88, 91], [26, 27]),
    ("kit-desert-shrub-a", [1300, 11, 121, 108], [44, 39]),
    ("kit-desert-shrub-b", [1432, 26, 91, 93], [34, 35]),
    # Row 1: crates, cable reels, coiled cable, open toolbox
    ("kit-crates-pair", [9, 163, 161, 95], [46, 27]),
    ("kit-crates-stack", [183, 158, 189, 102], [52, 28]),
    ("kit-crates-tarp", [386, 146, 185, 114], [54, 33]),
    ("kit-crates-tall", [584, 168, 134, 89], [40, 27]),
    ("kit-cable-reel-a", [730, 145, 146, 114], [44, 34]),
    ("kit-cable-reel-b", [892, 145, 150, 115], [44, 34]),
    ("kit-cable-reel-spool", [1056, 145, 211, 105], [54, 27]),
    ("kit-cable-coil", [1276, 173, 133, 77], [34, 20]),
    ("kit-toolbox-open", [1417, 176, 112, 78], [30, 21]),
    # Row 2: growing beds & ranch entrance gate
    ("kit-bed-greens", [8, 300, 247, 122], [68, 34]),
    ("kit-bed-tomatoes", [264, 290, 263, 128], [72, 35]),
    ("kit-bed-sage", [537, 281, 222, 131], [62, 37]),
    ("kit-bed-succulents", [770, 297, 228, 108], [64, 30]),
    ("kit-ranch-gate", [1029, 259, 501, 185], [196, 72]),
    # Row 3: landing guidance lights, bench, work table, Scout's water bowl
    ("kit-light-dome", [357, 494, 115, 55], [26, 13]),
    ("kit-light-amber", [488, 478, 93, 69], [24, 18]),
    ("kit-light-beacon", [599, 431, 94, 119], [26, 33]),
    ("kit-bench", [728, 461, 306, 101], [76, 25]),
    ("kit-work-table", [1055, 466, 239, 95], [62, 25]),
    ("kit-scout-bowl", [1314, 457, 208, 105], [44, 22]),
    # Row 4: radio bench, workshop & courtyard dressing
    ("kit-radio-bench", [14, 573, 230, 145], [62, 39]),
    ("kit-tool-chest", [257, 588, 173, 130], [48, 36]),
    ("kit-storage-rack", [442, 573, 134, 135], [40, 40]),
    ("kit-parts-crate", [817, 599, 145, 110], [38, 29]),
    ("kit-service-cart", [998, 581, 150, 131], [42, 37]),
    ("kit-gas-tanks", [1172, 576, 108, 137], [32, 41]),
    ("kit-toolbox-closed", [1298, 621, 127, 76], [32, 19]),
    ("kit-courtyard-lantern", [1438, 580, 84, 117], [24, 33]),
    # Row 5: utility cable ground decals & desert soil patches
    ("kit-cable-run-a", [11, 718, 332, 76], [96, 22]),
    ("kit-cable-run-b", [369, 722, 264, 69], [78, 20]),
    ("kit-ground-patch-a", [659, 730, 208, 60], [62, 18]),
    ("kit-ground-patch-b", [912, 720, 240, 68], [68, 19]),
    ("kit-cable-run-corner", [1173, 716, 357, 92], [104, 27]),
    # Row 6: ranch sign, electrical boxes, windsock, dish, barrels, weather post
    ("kit-ranch-sign", [7, 798, 473, 214], [118, 53]),
    ("kit-elec-box", [494, 840, 103, 166], [30, 48]),
    ("kit-sensor-post", [706, 810, 81, 196], [24, 58]),
    ("kit-windsock", [812, 810, 138, 194], [42, 59]),
    ("kit-ground-dish", [1038, 826, 116, 178], [38, 58]),
    ("kit-fuel-barrels", [1163, 870, 210, 136], [52, 34]),
    ("kit-weather-post", [1395, 833, 115, 174], [30, 46]),
]

def main():
    os.makedirs(OUT, exist_ok=True)
    im = Image.open(SRC).convert("RGBA")
    for asset_id, (x, y, w, h), (dw, dh) in KIT_ASSETS:
        tw, th = dw * 2, dh * 2
        assert tw % 2 == 0 and th % 2 == 0, f"{asset_id} must have even texel dims"
        cropped = im.crop((x, y, x + w, y + h))
        resized = cropped.resize((tw, th), Image.Resampling.LANCZOS)
        # Normalize near-opaque pixels to full opacity (matches prepare-ranch-art.mjs)
        px = resized.load()
        for py in range(th):
            for px_x in range(tw):
                r, g, b, a = px[px_x, py]
                if a >= 248:
                    px[px_x, py] = (r, g, b, 255)
                elif a < 10:
                    px[px_x, py] = (0, 0, 0, 0)
        out_path = os.path.join(OUT, f"{asset_id}.png")
        resized.save(out_path, optimize=True)
    print(f"Prepared {len(KIT_ASSETS)} @2x ranch equipment kit assets in {OUT}")

if __name__ == "__main__":
    main()
