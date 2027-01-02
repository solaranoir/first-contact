import type { AssetDefinition } from './assetRegistry.ts';

/**
 * GUG-044 Wayfarer interior art, in engine for the owner's review.
 *
 * Prepared by `scripts/prepare-wayfarer-art.mjs` from the owner's asset sheet in
 * docs/design-bible/reference/wayfarer/ at exactly 2× the world display size (S-5). The sheet
 * draws the furniture larger than the brief's 640 × 448 room assumed, so the cabin is compact
 * (12 × 9 tiles) with every piece at one scale (0.34 world units per sheet pixel; the seat is 59
 * tall against her 46). The exterior (`art.wayfarer-ship`) is unchanged. Every asset names a
 * procedural fallback, so gameplay never depends on image loading.
 */
const provenance = {
  creatorOrTool: 'Owner-generated Wayfarer interior artwork (GUG-044 art brief)',
  date: '2027-01-02',
  licenseOrUsageRights: 'Created for this project by the repository owner',
  source: 'docs/design-bible/reference/wayfarer/wayfarer-asset-sheet.png, prepared at 2x texel density by scripts/prepare-wayfarer-art.mjs',
};

const art = (id: string, width: number, height: number, description: string): AssetDefinition => ({
  id: `art.${id}`,
  kind: 'image',
  fallbackAssetId: 'placeholder.blank',
  sourceSize: { width, height },
  provenance,
  status: 'in-engine-review',
  description,
});

export const WAYFARER_ART_ASSETS: readonly AssetDefinition[] = [
  art('wayfarer-rug', 60, 120, 'W-T2: worn red runner rug down the walkway.'),
  art('wayfarer-wall-base', 124, 20, 'W-T4: wall-base strip where the deck meets the bulkhead.'),
  art('wayfarer-bow', 358, 132, 'W-S1: bow wall with the cockpit canopy and its windows.'),
  art('wayfarer-stern', 306, 112, 'W-S2: stern wall with the boarding hatch (the exit).'),
  art('wayfarer-bulkhead-west', 64, 122, 'W-S3: cream and rust side bulkhead, west end of the bow wall.'),
  art('wayfarer-bulkhead-east', 64, 122, 'W-S3: cream and rust side bulkhead, east end of the bow wall.'),
  art('wayfarer-rib-west', 92, 124, 'W-S4: curved structural rib, west.'),
  art('wayfarer-rib-east', 90, 124, 'W-S4: curved structural rib, east.'),
  art('wayfarer-sky-day', 466, 66, 'W-S5: canopy sky by day (registered for the time-of-day switch).'),
  art('wayfarer-sky-night', 466, 68, 'W-S5: canopy sky by night (registered for the time-of-day switch).'),
  art('wayfarer-helm', 194, 112, 'W-I1: helm console with flight controls; screens left blank.'),
  art('wayfarer-seat', 86, 118, 'W-I2: pilot seat, mended with a patch.'),
  art('wayfarer-chart-table', 186, 108, 'W-I3: chart table under a brass dome.'),
  art('wayfarer-rack-dark', 76, 126, 'W-I4: radio and comm rack, dark.'),
  art('wayfarer-rack-lit', 82, 128, 'W-I4: radio and comm rack, lit.'),
  art('wayfarer-bunk', 204, 118, 'W-I5: bunk with a patchwork quilt.'),
  art('wayfarer-galley', 192, 154, 'W-I6: galley nook: sink, stove, kettle, mugs and jars.'),
  art('wayfarer-locker', 62, 152, 'W-I7: storage locker.'),
  art('wayfarer-bench', 202, 150, 'W-I8: repair bench with a work lamp, tool rack and coiled cable.'),
  art('wayfarer-dog-bed', 116, 74, 'W-I9: the dog bed, with a bone.'),
  art('wayfarer-mug-cream', 36, 32, 'W-P1: cream enamel mug.'),
  art('wayfarer-mug-blue', 40, 34, 'W-P1: blue enamel mug.'),
  art('wayfarer-lantern', 38, 60, 'W-P1: brass lantern, lit.'),
  art('wayfarer-tool-roll', 56, 36, 'W-P1: canvas tool roll.'),
  art('wayfarer-charts', 58, 46, 'W-P1: rolled charts.'),
  art('wayfarer-boot', 48, 48, 'W-P1: a boot.'),
  art('wayfarer-plant', 46, 62, 'W-P1: a plant in a can.'),
  art('wayfarer-pennant', 116, 44, 'W-P2: hand-stitched pennant, no lettering.'),
  art('wayfarer-glow', 124, 108, 'W-L1: warm lamp glow, soft edges.'),
  art('wayfarer-canopy-light', 242, 96, 'W-L2: light from the canopy falling across the deck, soft edges.'),
  art('wayfarer-scuff', 106, 84, 'W-T3: scuff and wear decal, soft edges.'),
  art('wayfarer-floor', 192, 192, 'W-T1: riveted steel deck plating, 3 × 3 plates of 32 units (96 repeat).'),
];
