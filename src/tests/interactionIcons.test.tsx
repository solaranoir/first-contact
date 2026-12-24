import { cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type Phaser from 'phaser';
import { mapFor } from '../content/index.ts';
import { createInitialState } from '../domain/index.ts';
import { ACTION_BADGE_DISPLAY, actionBadgeKey, ensureActionBadge, MARKER_COLORS } from '../game/rendering/actionBadges.ts';
import { InteractionIcon } from '../ui/InteractionIcon.tsx';
import { AreaDirectoryPanel } from '../ui/panels/AreaDirectoryPanel.tsx';
import {
  INTERACTION_ACTION,
  INTERACTION_ACTION_LABEL,
  INTERACTION_ACTIONS,
  INTERACTION_ICON_PATHS,
  InteractableKindSchema,
  interactionAction,
} from '../world/index.ts';

afterEach(() => cleanup());

describe('GUG-051 interaction actions', () => {
  it('gives every kind of interactable an action', () => {
    for (const kind of InteractableKindSchema.options) expect(INTERACTION_ACTIONS).toContain(INTERACTION_ACTION[kind]);
  });

  it('uses inspect, repair, talk and travel (plus collect), each with its own icon and word', () => {
    const used = new Set(Object.values(INTERACTION_ACTION));
    for (const action of ['inspect', 'repair', 'talk', 'travel'] as const) expect(used.has(action)).toBe(true);
    const outlines = INTERACTION_ACTIONS.map((a) => INTERACTION_ICON_PATHS[a].join(' '));
    expect(new Set(outlines).size).toBe(INTERACTION_ACTIONS.length);
    const words = INTERACTION_ACTIONS.map((a) => INTERACTION_ACTION_LABEL[a]);
    expect(new Set(words).size).toBe(INTERACTION_ACTIONS.length);
  });

  it('maps the objects the way players would expect', () => {
    expect(interactionAction('greenhouse')).toBe('inspect');
    expect(interactionAction('power-junction')).toBe('repair');
    expect(interactionAction('radio')).toBe('talk');
    expect(interactionAction('wayfarer')).toBe('travel');
    expect(interactionAction('locker')).toBe('collect');
  });
});

describe('GUG-051 InteractionIcon', () => {
  it('is a labelled image on its own', () => {
    render(<InteractionIcon action="repair" />);
    expect(screen.getByRole('img', { name: 'Repair' })).toBeTruthy();
  });

  it('is hidden from assistive tech where its word is written beside it', () => {
    const { container } = render(<InteractionIcon action="travel" decorative />);
    expect(container.querySelector('svg')!.getAttribute('aria-hidden')).toBe('true');
    expect(screen.queryByRole('img')).toBeNull();
  });
});

describe('GUG-051 landmark directory', () => {
  it('shows each landmark with its action icon and word', () => {
    const state = createInitialState();
    render(<AreaDirectoryPanel state={state} travelMode="direct" onSelectLandmark={() => {}} onClose={() => {}} />);
    for (const obj of mapFor(state.location).interactables) {
      const chip = screen.getByTestId(`landmark-action-${obj.id}`);
      const action = interactionAction(obj.kind);
      expect(chip.textContent).toBe(INTERACTION_ACTION_LABEL[action]);
      expect(within(chip).getByTestId(`interaction-icon-${action}`).getAttribute('aria-hidden')).toBe('true');
    }
  });
});

describe('GUG-051 world badges', () => {
  function fakeScene() {
    const made = new Set<string>();
    const ctx = {
      beginPath: vi.fn(), arc: vi.fn(), fill: vi.fn(), stroke: vi.fn(), save: vi.fn(), restore: vi.fn(),
      translate: vi.fn(), scale: vi.fn(),
    } as Record<string, unknown>;
    const createCanvas = vi.fn((key: string, w: number, h: number) => {
      made.add(key);
      return { key, width: w, height: h, getContext: () => ctx, refresh: vi.fn() };
    });
    const scene = { textures: { exists: (k: string) => made.has(k), createCanvas } } as unknown as Phaser.Scene;
    return { scene, createCanvas, ctx };
  }

  it('draws every action in every marker colour on first use, each at exactly 2× its display size', () => {
    vi.stubGlobal('Path2D', class {});
    const { scene, createCanvas, ctx } = fakeScene();
    const key = ensureActionBadge(scene, 'travel', 0xd6a050);
    expect(key).toBe(actionBadgeKey('travel', 0xd6a050));
    const all = INTERACTION_ACTIONS.length * MARKER_COLORS.length;
    expect(createCanvas).toHaveBeenCalledTimes(all);
    expect(createCanvas).toHaveBeenCalledWith(key, ACTION_BADGE_DISPLAY * 2, ACTION_BADGE_DISPLAY * 2);
    const strokes = MARKER_COLORS.length * INTERACTION_ACTIONS.reduce((n, a) => n + 1 + INTERACTION_ICON_PATHS[a].length, 0);
    expect((ctx.stroke as ReturnType<typeof vi.fn>).mock.calls.length).toBe(strokes);
    // Nothing more is drawn when the player moves on: texture memory stays put (GUG-015).
    ensureActionBadge(scene, 'collect', 0x929f87);
    expect(createCanvas).toHaveBeenCalledTimes(all);
    vi.unstubAllGlobals();
  });
});
