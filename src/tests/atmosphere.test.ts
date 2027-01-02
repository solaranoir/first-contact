import { describe, expect, it } from 'vitest';
import { ASSET_REGISTRY } from '../content/index.ts';
import { WORLD_MAPS } from '../content/maps/index.ts';
import { LOCATION_IDS } from '../domain/index.ts';
import { ATMOSPHERE_PROFILES, MACHINERY_GLOWS, STILL_ALPHA, glowLevel, type GlowMode } from '../game/rendering/atmosphere.ts';
import { buildRenderPlan } from '../world/index.ts';

/** GUG-052: atmospheric animation rules. */

const P = (id: string) => ATMOSPHERE_PROFILES[id]!;
const MODES: GlowMode[] = ['smooth', 'blink', 'flicker'];

describe('GUG-052 atmosphere', () => {
  it('gives every map dust, the outdoor maps wind, and the observatory still indoor air', () => {
    for (const id of LOCATION_IDS) expect(P(id).dust.count).toBeGreaterThan(0);
    expect(P('ranch').wisps?.count).toBeGreaterThan(0);
    expect(P('canyon').wisps?.count).toBeGreaterThan(0);
    expect(P('observatory').wisps).toBeNull();
    expect(P('wayfarer').wisps).toBeNull(); // GUG-044: the cabin is indoors too
    // Indoor dust rises slowly rather than blowing across.
    const obs = P('observatory').dust;
    expect(obs.driftX).toBeLessThan(P('ranch').dust.driftX);
    expect(obs.driftY + 2 * obs.riseStep).toBeLessThan(0);
  });

  it('keeps the ranch and Badlands dust and Badlands wind exactly as before', () => {
    expect(P('ranch').dust).toEqual({ count: 12, color: 0xf4ead6, driftX: 7, driftY: -1.2, riseStep: 1.2 });
    expect(P('canyon').dust).toEqual({ count: 15, color: 0xf2d4a8, driftX: 10, driftY: -1.2, riseStep: 1.2 });
    expect(P('canyon').wisps).toEqual({ count: 7, color: 0xf1d4ae, speed: 22, alpha: 0.065 });
  });

  it('anchors machinery lights only to real art placed in the observatory, on the art', () => {
    const plan = buildRenderPlan(WORLD_MAPS.observatory!, []);
    const placed = new Set(plan.flatMap((i) => (i.kind === 'visual' ? [i.assetId] : [])));
    for (const [assetId, glows] of Object.entries(MACHINERY_GLOWS)) {
      expect(ASSET_REGISTRY.has(assetId), assetId).toBe(true);
      expect(placed.has(assetId), assetId).toBe(true);
      for (const g of glows) {
        expect(g.fx).toBeGreaterThanOrEqual(0);
        expect(g.fx).toBeLessThanOrEqual(1);
        expect(g.fy).toBeGreaterThanOrEqual(0);
        expect(g.fy).toBeLessThanOrEqual(1);
        expect(g.alpha).toBeLessThanOrEqual(0.75);
      }
    }
  });

  it('follows the story: fault lights while dark, status lights once restored or repaired', () => {
    expect(MACHINERY_GLOWS['art.obs-emergency-light']!.every((g) => g.when?.key === 'power-restored' && g.when.equals === false)).toBe(true);
    // The rest ride on state-specific art (dark/powered console, damaged/repaired junction, faulty/online rack).
    for (const id of ['art.obs-junction-damaged', 'art.obs-junction-repaired', 'art.obs-relay-rack', 'art.obs-relay-rack-online', 'art.obs-console-powered']) {
      expect(MACHINERY_GLOWS[id]).toBeDefined();
    }
  });

  it('holds every light steady under reduced motion', () => {
    for (const mode of MODES) {
      const levels = [0, 0.4, 1.7, 9.3].map((t) => glowLevel(mode, t, 1.3, 0.7, true));
      expect(new Set(levels).size).toBe(1);
    }
    expect(glowLevel('flicker', 3, 1, 0, true)).toBeLessThan(glowLevel('smooth', 3, 1, 0, true));
    expect(STILL_ALPHA).toBeGreaterThan(0);
    expect(STILL_ALPHA).toBeLessThan(1);
  });

  it('moves gently otherwise, within 0–1, and never flashes more than 3 times a second', () => {
    for (const mode of MODES) {
      let flashes = 0;
      let prev = glowLevel(mode, 0, 1, 0, false);
      let rising = false;
      const levels: number[] = [];
      // 10 s sampled at 240 Hz; count local maxima with a real swing (a "flash").
      for (let i = 1; i <= 2400; i++) {
        const v = glowLevel(mode, i / 240, 1, 0, false);
        levels.push(v);
        if (v > prev) rising = true;
        else if (rising && v < prev) {
          flashes++;
          rising = false;
        }
        prev = v;
      }
      expect(Math.min(...levels)).toBeGreaterThanOrEqual(0);
      expect(Math.max(...levels)).toBeLessThanOrEqual(1);
      expect(flashes / 10).toBeLessThanOrEqual(3);
      expect(new Set(levels.map((v) => v.toFixed(3))).size).toBeGreaterThan(10);
    }
  });
});
