import { describe, expect, it } from 'vitest';
import {
  getAntennaDialogue,
  getBuriedCableDialogue,
  getGreenhouseDialogue,
  getRanchRadioIntroDialogue,
  getStarChartDialogue,
  mapFor,
  validateContentRegistry,
} from '../content/index.ts';
import { createInitialState } from '../domain/index.ts';
import { ScoutCompanion } from '../game/companion/scoutCompanion.ts';
import {
  INTERACTION_RANGE_PX,
  findNearestInteractable,
  isPositionWalkable,
  resolveMovement,
} from '../game/collision.ts';

describe('Content registry cross-reference validation', () => {
  it('validates all items, badges, discoveries, mission steps, survey posts, territories, and maps with zero errors', () => {
    const report = validateContentRegistry();
    expect(report.errors).toEqual([]);
    expect(report.valid).toBe(true);
  });

  it('produces canonical authored dialogue across narrative states', () => {
    const base = createInitialState({ playerName: 'Juno', dogName: 'Scout' });
    expect(getRanchRadioIntroDialogue(base).lines[0]!.text).toContain('Forty-three years out of service.');
    expect(getGreenhouseDialogue(base).lines.length).toBeGreaterThan(0);
    expect(getGreenhouseDialogue({ ...base, upgradeInstalled: true }).lines[1]!.text).toContain('Scout');
    expect(getAntennaDialogue(base).lines[0]!.text).toContain('Redshift Rust');
    expect(getAntennaDialogue({ ...base, pennant: 'sage', upgradeInstalled: true, decision: 'reconnect' }).lines[1]!.text).toContain('Three revived');
    expect(getAntennaDialogue({ ...base, pennant: 'gold', upgradeInstalled: true, decision: 'isolate' }).lines[1]!.text).toContain('passive mode');
    expect(getBuriedCableDialogue(base).id).toBe('buried-cable-early');
    expect(
      getBuriedCableDialogue({
        ...base,
        surveyPosts: ['survey-post-north', 'survey-post-ridge', 'survey-post-basin'],
      }).id,
    ).toBe('buried-cable-investigate');
    expect(getBuriedCableDialogue({ ...base, cableFound: true }).id).toBe('buried-cable-found');
    expect(getStarChartDialogue(base).lines[1]!.text).toContain('forty-three years ago');
    expect(getStarChartDialogue({ ...base, recordingDecoded: true }).lines[1]!.text).toContain('It listened.');
  });
});

describe('Map collision, interaction range, and dog companion rules (A02, A06)', () => {
  it('prevents player from escaping bounds or clipping into walls across all three maps', () => {
    for (const loc of ['ranch', 'canyon', 'observatory'] as const) {
      const map = mapFor(loc);
      expect(isPositionWalkable(map.spawn.x, map.spawn.y, map.geometry)).toBe(true);

      // Push hard north for 100 steps -> must never escape wall
      let pos = { ...map.spawn };
      for (let i = 0; i < 100; i++) {
        pos = resolveMovement(pos, 0, -24, map.geometry);
      }
      expect(pos.y).toBeGreaterThanOrEqual(64);
      expect(isPositionWalkable(pos.x, pos.y, map.geometry)).toBe(true);
    }
  });

  it('selects nearest interactable within 48px with deterministic ID tie-break', () => {
    const objs = [
      {
        id: 'zeta-post',
        kind: 'survey-post' as const,
        name: 'Zeta',
        actionLabel: 'Use Zeta',
        x: 120,
        y: 100,
        approachX: 120,
        approachY: 100,
        description: 'Z',
      },
      {
        id: 'alpha-post',
        kind: 'survey-post' as const,
        name: 'Alpha',
        actionLabel: 'Use Alpha',
        x: 80,
        y: 100,
        approachX: 80,
        approachY: 100,
        description: 'A',
      },
    ];
    // Equidistant at (100, 100): distance 20px <= 48px -> 'alpha-post' wins lexicographically
    expect(findNearestInteractable({ x: 100, y: 100 }, objs)?.id).toBe('alpha-post');
    // Beyond 48px -> null
    expect(findNearestInteractable({ x: 100, y: 100 + INTERACTION_RANGE_PX + 10 }, objs)).toBeNull();
  });

  it('recovers Scout beside the player, on clear ground, when he is far away', () => {
    const map = mapFor('ranch');
    const playerPos = { x: 608, y: 544 };
    const scout = new ScoutCompanion({ x: 608, y: 544 }, map.geometry);
    scout.placeBeside({ x: 100, y: 100 }, map.geometry);
    const res = scout.step(playerPos, map.geometry, 0.016);
    expect(res.recovered).toBe('separated');
    expect(Math.hypot(res.state.position.x - playerPos.x, res.state.position.y - playerPos.y)).toBeLessThan(60);
    expect(isPositionWalkable(res.state.position.x, res.state.position.y, map.geometry)).toBe(true);
  });
});
