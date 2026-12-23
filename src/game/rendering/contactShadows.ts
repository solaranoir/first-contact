import type { RenderItem } from '../../world/index.ts';

/**
 * GUG-047: contact shadows, computed as plain shapes so they can be tested without Phaser. The
 * light comes from the upper left, so shadows fall down and to the right of an object's base.
 * Shadows are render-only: they read visual rects and never feed back into collision.
 */
export type ShadowShape = { readonly source: string } & (
  | {
      kind: 'ellipse';
      color: number;
      alpha: number;
      cx: number;
      cy: number;
      width: number;
      height: number;
    }
  | {
      kind: 'rounded';
      color: number;
      alpha: number;
      x: number;
      y: number;
      width: number;
      height: number;
      radius: number;
    });

/** Maps whose outdoor art receives contact shadows. The observatory interior is lit differently. */
export const SHADOWED_MAPS: ReadonlySet<string> = new Set(['ranch', 'canyon']);

/** Assets that represent ground decals, fences, or overlays and should never cast a separate shadow. */
export function shouldCastContactShadow(
  assetId: string,
  layer: string,
): boolean {
  if (layer !== 'world-object') return false;
  if (assetId === 'art.landing-pad') return false;
  if (assetId.startsWith('art.fence-')) return false;
  if (assetId.startsWith('art.pennant-')) return false;
  if (assetId.startsWith('art.kit-cable-run')) return false;
  if (assetId.startsWith('art.kit-ground-patch')) return false;
  if (assetId.startsWith('art.kit-grass-')) return false;
  if (assetId === 'art.kit-light-dome') return false;
  if (assetId.startsWith('art.v3-gravel-')) return false;
  if (assetId.startsWith('art.v3-sand-')) return false;
  if (assetId === 'art.v3-workshop-apron') return false;
  if (assetId.startsWith('art.v3-footprints-')) return false;
  if (assetId.startsWith('art.v3-conn-')) return false;
  if (assetId.startsWith('art.canyon-wash-')) return false;
  if (assetId.startsWith('art.canyon-patch-')) return false;
  if (assetId.startsWith('art.canyon-conduit-')) return false;
  if (assetId.startsWith('art.canyon-pass-')) return false;
  if (assetId.startsWith('art.canyon-grass-')) return false;
  if (assetId.startsWith('art.canyon-v2-sediment-')) return false;
  if (assetId.startsWith('art.canyon-v2-talus-')) return false;
  if (assetId.startsWith('art.canyon-v2-wash-')) return false;
  if (assetId === 'art.canyon-v2-landing-clearing') return false;
  if (assetId === 'art.canyon-v2-leg-marks') return false;
  if (assetId.startsWith('art.canyon-v3-sediment-')) return false;
  if (assetId === 'art.canyon-v3-clearing') return false;
  if (assetId === 'art.canyon-v3-trans-slope') return false;
  if (assetId === 'art.canyon-v3-trans-channel') return false;
  if (assetId === 'art.canyon-v3-trans-sweep') return false;
  if (assetId.startsWith('art.canyon-v3-wash-')) return false;
  if (assetId.startsWith('art.canyon-v3-escarpment-')) return false;
  if (assetId === 'art.canyon-v3-cliff-junction') return false;
  if (assetId.startsWith('art.canyon-v4-pass-')) return false;
  if (assetId === 'art.canyon-v4-cliff-junction-b') return false;
  return true;
}

export function contactShadowShapes(
  mapId: string,
  plan: readonly RenderItem[],
): ShadowShape[] {
  if (!SHADOWED_MAPS.has(mapId)) return [];
  const shapes: ShadowShape[] = [];
  let color = 0x1c1712;
  let alpha = 0.1;
  let source = '';
  const style = (c: number, a: number) => {
    color = c;
    alpha = a;
  };
  const ellipse = (cx: number, cy: number, width: number, height: number) =>
    shapes.push({ source, kind: 'ellipse', color, alpha, cx, cy, width, height });
  const rounded = (
    x: number,
    y: number,
    width: number,
    height: number,
    radius: number,
  ) =>
    shapes.push({ source, kind: 'rounded', color, alpha, x, y, width, height, radius });

  for (const item of plan) {
    if (item.kind !== 'visual') continue;
    if (!shouldCastContactShadow(item.assetId, item.layer)) continue;
    source = item.key;

    const { x, y, width, height } = item.rect;
    const cx = x + width * 0.5;
    const bottomY = y + height;

    if (item.assetId === 'art.ranch-cabin' || item.assetId === 'art.workshop') {
      const padX = width * 0.05;
      const footH = item.assetId === 'art.ranch-cabin' ? 42 : 34;
      const footY = bottomY - footH + 4;
      style(0x1c1712, 0.1);
      rounded(x + padX + 8, footY + 4, width - padX * 2 + 4, footH + 4, 14);
      style(0x1c1712, 0.16);
      rounded(x + padX + 4, footY + 1, width - padX * 2 - 2, footH - 2, 10);
    } else if (
      item.assetId.startsWith('art.canyon-mesa-') ||
      item.assetId.startsWith('art.canyon-v2-cliff-') ||
      item.assetId.startsWith('art.canyon-v2-pass-')
    ) {
      // Soft tucked organic footing shadow beneath Badlands mesas (no protruding rectangular bars)
      const footH = Math.max(16, Math.min(28, height * 0.13));
      const footY = bottomY - footH * 0.45;
      style(0x1c1210, 0.09);
      ellipse(cx + 8, footY + 3, width * 0.78, footH * 1.15);
      style(0x1c1210, 0.14);
      ellipse(cx + 4, footY, width * 0.64, footH * 0.78);
    } else if (item.assetId === 'art.canyon-arch') {
      // Twin sandstone pillar footing shadows (leaving sunlit canyon ground beneath the arch opening)
      style(0x1c1210, 0.16);
      ellipse(x + width * 0.2, bottomY - 6, width * 0.3, 16);
      ellipse(x + width * 0.8, bottomY - 6, width * 0.3, 16);
    } else if (item.assetId === 'art.greenhouse') {
      style(0x1c1712, 0.1);
      rounded(x + 14, bottomY - 26, width - 16, 30, 14);
      style(0x1c1712, 0.16);
      rounded(x + 18, bottomY - 22, width - 26, 22, 10);
    } else if (item.assetId === 'art.ironwood-trunk') {
      const baseX = cx + 10;
      const baseY = bottomY - 12;
      const lobes = [
        { dx: -44, dy: -6, rx: 56, ry: 24, a: 0.065 },
        { dx: 36, dy: -2, rx: 62, ry: 26, a: 0.07 },
        { dx: -12, dy: 12, rx: 68, ry: 22, a: 0.065 },
        { dx: 18, dy: -16, rx: 52, ry: 22, a: 0.055 },
        { dx: -26, dy: 4, rx: 40, ry: 18, a: 0.06 },
      ];
      for (const l of lobes) {
        style(0x1c1712, l.a);
        ellipse(baseX + l.dx, baseY + l.dy, l.rx * 2, l.ry * 2);
      }
      style(0x1c1712, 0.17);
      ellipse(cx + 3, bottomY - 16, 34, 12);
    } else if (
      item.assetId.startsWith('art.mast-') ||
      item.assetId === 'art.canyon-beacon-tower' ||
      item.assetId.startsWith('art.canyon-v4-rig-')
    ) {
      style(0x1c1712, 0.14);
      ellipse(
        cx + 4,
        bottomY - 5,
        item.assetId.startsWith('art.canyon-v4-rig-') ? width * 0.64 : 48,
        15,
      );
      style(0x1c1712, 0.22);
      ellipse(
        cx + 2,
        bottomY - 6,
        item.assetId.startsWith('art.canyon-v4-rig-') ? width * 0.46 : 34,
        10,
      );
    } else if (
      item.assetId === 'art.wayfarer-ship' ||
      item.assetId === 'art.canyon-wayfarer-ship'
    ) {
      style(0x1c1712, 0.13);
      ellipse(cx + 8, bottomY - 14, width * 0.72, 30);
      style(0x1c1712, 0.17);
      ellipse(cx + 4, bottomY - 15, width * 0.58, 20);
    } else if (
      item.assetId.startsWith('art.yucca-') ||
      item.assetId.startsWith('art.barrel-cactus-') ||
      item.assetId.startsWith('art.sage-shrub-') ||
      item.assetId.startsWith('art.kit-desert-shrub') ||
      item.assetId === 'art.kit-rock-agave' ||
      item.assetId === 'art.canyon-joshua' ||
      item.assetId === 'art.canyon-yucca-bloom' ||
      item.assetId === 'art.canyon-ocotillo' ||
      item.assetId === 'art.canyon-prickly-pear' ||
      item.assetId === 'art.canyon-plant-cluster' ||
      item.assetId.startsWith('art.canyon-v2-flora-')
    ) {
      style(0x1c1712, 0.085);
      ellipse(cx + 4, bottomY - 3, width * 0.62, Math.max(7, height * 0.14));
      ellipse(cx - 4, bottomY - 1, width * 0.44, Math.max(6, height * 0.11));
    } else if (
      item.assetId.startsWith('art.outcrop-') ||
      item.assetId.startsWith('art.kit-rock-scatter') ||
      item.assetId === 'art.canyon-boulders' ||
      item.assetId === 'art.canyon-gravel-mound' ||
      item.assetId === 'art.canyon-rock-cluster' ||
      item.assetId.startsWith('art.canyon-v2-shelf-') ||
      item.assetId === 'art.canyon-v3-trans-ledge'
    ) {
      style(0x1c1712, 0.11);
      rounded(x + 8, bottomY - 12, width - 8, 14, 7);
      style(0x1c1712, 0.16);
      rounded(x + 12, bottomY - 9, width - 18, 9, 5);
    } else if (item.assetId === 'art.kit-ranch-gate') {
      style(0x1c1712, 0.16);
      ellipse(x + 26, bottomY - 5, 34, 12);
      ellipse(x + width - 22, bottomY - 5, 34, 12);
    } else {
      const pad = Math.min(6, width * 0.08);
      const sh = Math.max(6, Math.min(14, height * 0.2));
      style(0x1c1712, 0.11);
      rounded(
        x + pad + 3,
        bottomY - sh + 2,
        width - pad * 2 + 2,
        sh + 1,
        sh * 0.45,
      );
      style(0x1c1712, 0.18);
      rounded(
        x + pad + 1,
        bottomY - sh * 0.72 + 1,
        width - pad * 2 - 2,
        sh * 0.7,
        sh * 0.35,
      );
    }
  }
  return shapes;
}
