import type { AssetDefinition } from './assetRegistry.ts';

/**
 * GUG-046 Redshift Observatory art, first batch, in engine for the owner's review.
 *
 * Prepared by `scripts/prepare-observatory-art.mjs` from the originals in
 * docs/design-bible/reference/observatory/ at exact 2× world display size (S-1/S-5). Every asset
 * names a procedural fallback, so gameplay and collision never depend on image loading.
 * "Derived" assets are built from another piece until their own art is drawn.
 */
const provenance = {
  creatorOrTool: 'Owner-generated Cosmic Frontier Modernism artwork (GUG-046 observatory sets)',
  date: '2026-12-22',
  licenseOrUsageRights: 'Created for this project by the repository owner',
  source: 'docs/design-bible/reference/observatory/, prepared at 2x texel density by scripts/prepare-observatory-art.mjs',
};

const art = (id: string, fallbackAssetId: string, width: number, height: number, description: string): AssetDefinition => ({
  id: `art.${id}`,
  kind: 'image',
  fallbackAssetId,
  sourceSize: { width, height },
  provenance,
  status: 'in-engine-review',
  description,
});

export const OBSERVATORY_ART_ASSETS: readonly AssetDefinition[] = [
  art('obs-floor', 'placeholder.blank', 512, 512, 'T1: seamless slate-teal riveted deck plates (256 repeat).'),
  art('obs-walkway', 'placeholder.blank', 96, 512, 'T2: worn crosswalk plating between the hazard stripes, 48 × 256 repeat.'),
  art('obs-wall-north', 'placeholder.wall', 1920, 192, 'S1: north wall composed of corner, utility, station and moon-window pieces; east half mirrored.'),
  art('obs-wall-south', 'placeholder.wall', 1920, 128, 'S2: south guard rails either side of the airlock portal.'),
  art('obs-wall-side', 'placeholder.wall', 160, 1216, 'S3 (derived): the utility wall steel post repeated down the side walls, until S3 is drawn.'),
  art('obs-pillar-north', 'placeholder.structure', 192, 268, 'S4: support pillar on a plinth (derived from the pillar base) as wide as the collider.'),
  art('obs-pillar-south', 'placeholder.structure', 256, 268, 'S5 (derived): the S4 pillar on a wider plinth, until S5 is drawn.'),
  art('obs-console-dark', 'placeholder.console-desk', 320, 176, 'I1: telemetry console, unpowered.'),
  art('obs-console-powered', 'placeholder.console-desk', 320, 176, 'I1: telemetry console, powered (amber displays).'),
  art('obs-telescope', 'placeholder.structure', 152, 148, 'Observatory telescope aimed at the moon window (owner-approved addition).'),
  art('obs-relay-rack', 'placeholder.structure', 142, 208, 'I3: Meridian relay rack, channels A–C, fault state (routed state to come).'),
  art('obs-star-chart', 'placeholder.structure', 192, 150, 'I5: Meridian star chart plotting table.'),
  art('obs-junction-damaged', 'placeholder.structure', 112, 156, 'I2: main power junction, damaged (before power is restored).'),
  art('obs-junction-repaired', 'placeholder.structure', 112, 156, 'I2: main power junction, repaired and energised.'),
  art('obs-battery-lit', 'placeholder.structure', 168, 120, 'Backup battery bank, powered (amber cells).'),
  art('obs-battery-dark', 'placeholder.structure', 168, 120, 'Backup battery bank, unpowered (derived: amber cells dimmed).'),
];
