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
  art('obs-wall-north', 'placeholder.wall', 1920, 192, 'S1: north wall composed of corner, utility, station and moon-window pieces; east half from the structure atlas (lamp module, star panel).'),
  art('obs-wall-south', 'placeholder.wall', 1920, 128, 'S2: south guard rails either side of the airlock portal.'),
  art('obs-wall-side', 'placeholder.wall', 160, 1216, 'S3: steel wall strip, one 520 px source repeat tiled down the wall; the east wall is flipped.'),
  art('obs-pillar-north', 'placeholder.structure', 192, 184, 'S4: narrow support column from the structure atlas, 96 wide to match its footprint.'),
  art('obs-pillar-south', 'placeholder.structure', 256, 164, 'S5: buttressed support column from the structure atlas, 128 wide to match its footprint.'),
  art('obs-feeder-broken', 'placeholder.blank', 320, 72, 'I4: feeder cable channel, cut (before power is restored).'),
  art('obs-feeder-spliced', 'placeholder.blank', 320, 72, 'I4: feeder cable channel, spliced (after power is restored).'),
  art('obs-exterior-dark', 'placeholder.structure', 288, 252, 'E1: the observatory seen from the Badlands, unlit, at three-quarter scale. Peeks over the north-east canyon wall behind Observatory Pass.'),
  art('obs-exterior-lit', 'placeholder.structure', 288, 252, 'E1: the same, lit once power is restored; registered to obs-exterior-dark.'),
  art('obs-grime-north', 'placeholder.blank', 376, 44, 'T6: grey wall-base grime, wall edge at the top (north wall).'),
  art('obs-grime-south', 'placeholder.blank', 376, 44, 'T6: grey wall-base grime, wall edge at the bottom (south wall).'),
  art('obs-grime-side', 'placeholder.blank', 44, 224, 'T6: grey wall-base grime, wall edge on the right (east wall; flipped for west).'),
  art('obs-grime-rust', 'placeholder.blank', 376, 40, 'T6: rust-red sand grime along the airlock wall.'),
  art('obs-emergency-glow', 'placeholder.blank', 192, 70, 'Red emergency-light pool on the floor, dormant state only.'),
  art('obs-console-dark', 'placeholder.console-desk', 320, 176, 'I1: telemetry console, unpowered.'),
  art('obs-console-powered', 'placeholder.console-desk', 320, 176, 'I1: telemetry console, powered (amber displays).'),
  art('obs-telescope', 'placeholder.structure', 152, 148, 'Observatory telescope aimed at the moon window (owner-approved addition).'),
  art('obs-relay-rack', 'placeholder.structure', 132, 208, 'I3: relay rack, fault state: dim indicators, loose patch cables. Pair registered with obs-relay-rack-online.'),
  art('obs-relay-rack-online', 'placeholder.structure', 132, 208, 'I3: relay rack, routed: amber indicators, patch cables seated. Shown once the relay is solved.'),
  art('obs-star-chart', 'placeholder.structure', 192, 150, 'I5: Meridian star chart plotting table.'),
  art('obs-junction-damaged', 'placeholder.structure', 112, 156, 'I2: main power junction, damaged (before power is restored).'),
  art('obs-junction-repaired', 'placeholder.structure', 112, 156, 'I2: main power junction, repaired and energised.'),
  art('obs-battery-lit', 'placeholder.structure', 168, 120, 'Backup battery bank, powered (amber cells).'),
  art('obs-battery-dark', 'placeholder.structure', 168, 120, 'Backup battery bank, unpowered (derived: amber cells dimmed).'),
  art('obs-workbench', 'placeholder.structure', 192, 168, 'O4: electronics maintenance workbench.'),
  art('obs-trolley', 'placeholder.crate-block', 104, 112, 'O4: rolling instrument trolley.'),
  art('obs-utility-shelf', 'placeholder.structure', 160, 156, 'O4: utility shelving with spare components.'),
  art('obs-equipment-cases', 'placeholder.crate-block', 96, 76, 'I6: salvage crate (O5 scientific equipment transit cases).'),
  art('obs-toolbox', 'placeholder.crate-block', 64, 56, 'P1: open repair toolbox (O5).'),
  art('obs-cable-bundle', 'placeholder.blank', 72, 60, 'O5: disconnected feeder cable bundle, shown until power is restored.'),
  art('obs-diagnostic-instrument', 'placeholder.blank', 52, 56, 'O5: portable diagnostic instrument beside the relay rack.'),
  art('obs-emergency-light', 'placeholder.blank', 48, 62, 'O6: caged emergency wall light.'),
  art('obs-floor-hatch', 'placeholder.blank', 144, 72, 'O6: recessed maintenance floor hatch.'),
  art('obs-sand-a', 'placeholder.blank', 176, 110, 'T3: red sand drifted in from the airlock (matte keyed out).'),
  art('obs-sand-b', 'placeholder.blank', 192, 92, 'T3: red sand drift, long (matte keyed out).'),
  art('obs-sand-c', 'placeholder.blank', 192, 92, 'T3: red sand drift, scattered (matte keyed out).'),
  art('obs-scuff-patch', 'placeholder.blank', 224, 88, 'T5: floor wear patch (matte keyed out).'),
  art('obs-scuff-grid', 'placeholder.blank', 192, 88, 'T5: grid-tread scuffs (matte keyed out).'),
  art('obs-light-pool-large', 'placeholder.blank', 480, 216, 'O6: amber light pool, large (powered state; matte keyed out).'),
  art('obs-light-pool-medium', 'placeholder.blank', 176, 82, 'O6: amber light pool, medium (powered state; matte keyed out).'),
  art('obs-window-light', 'placeholder.blank', 288, 128, 'O6: daylight through the moon window, falling on the floor (matte keyed out).'),
];
