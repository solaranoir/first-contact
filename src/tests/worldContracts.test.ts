import { describe, expect, it } from 'vitest';
import {
  ASSET_REGISTRY,
  GEOMETRY_KIT_ASSETS,
  MAPS,
  PREVIEW_IRONWOOD,
  applyGeometryKitPreview,
  assetValidationView,
  worldMapFor,
  worldMapInputFor,
} from '../content/index.ts';
import { createInitialState, type GameState } from '../domain/index.ts';
import {
  LAYER_BASE,
  PLAYER_FOOTPRINT,
  WorldMapDefinitionSchema,
  actorDepth,
  buildRenderPlan,
  evaluateCondition,
  collidersAt,
  createWorldGeometryQueries,
  depthFor,
  findNearestInteractable,
  formatDiagnostic,
  geometryStateSignature,
  isPositionClear,
  isSegmentClear,
  isWithinBounds,
  occluderTargetOpacity,
  resolveInteractables,
  resolveWorldGeometry,
  selectApproachAnchor,
  stepAutomaticTransitions,
  validateWorldMap,
  validateWorldSet,
  visualRect,
  type OccluderRenderItem,
  type VisualRenderItem,
  type WorldMapDefinition,
  type WorldMapInput,
  type WorldObjectInput,
} from '../world/index.ts';

// ---------- fixtures ----------

const ASSETS = assetValidationView(new Map([...ASSET_REGISTRY, ...GEOMETRY_KIT_ASSETS.map((a) => [a.id, a] as const)]));

function mapInput(objects: WorldObjectInput[], extra: Partial<WorldMapInput> = {}): WorldMapInput {
  return {
    id: 'ranch',
    name: 'Fixture Yard',
    regionLabel: 'Test',
    ambientDescription: 'Fixture',
    bounds: { width: 400, height: 300 },
    terrain: { palette: { ground: '#000000', groundAlt: '#000000', path: '#000000', cliff: '#000000', accent: '#000000' }, paths: [] },
    spawns: [{ id: 'default', purpose: 'default', position: { x: 40, y: 40 } }],
    objects,
    ...extra,
  };
}
const parse = (input: WorldMapInput): WorldMapDefinition => WorldMapDefinitionSchema.parse(input);
const ctxMaps = (m: WorldMapInput) => ({ ranch: m, canyon: { spawns: [{ id: 'default' }] }, observatory: { spawns: [{ id: 'default' }] }, wayfarer: { spawns: [{ id: 'default' }] } }) as never;
const validate = (input: WorldMapInput) => validateWorldMap(input, { assets: ASSETS, maps: ctxMaps(input) });
const reasons = (input: WorldMapInput) => validate(input).diagnostics.map(formatDiagnostic);

const box: WorldObjectInput = {
  id: 'shed',
  position: { x: 200, y: 200 },
  visuals: [{ assetId: 'placeholder.structure', displaySize: { width: 100, height: 60 } }],
  colliders: [{ id: 'body', kind: 'rectangle', offset: { x: -50, y: -60 }, width: 100, height: 60 }],
};
const F = PLAYER_FOOTPRINT; // 22 x 20, centred

// ---------- geometry ----------

describe('geometry: collision and footprints', () => {
  const geo = resolveWorldGeometry(parse(mapInput([box])));

  it('converts local collider offsets into world coordinates', () => {
    expect(geo.colliders).toEqual([{ objectId: 'shed', shapeId: 'body', x: 150, y: 140, width: 100, height: 60 }]);
  });

  it('uses open-rectangle semantics with actor footprints', () => {
    expect(isPositionClear(geo, { x: 150 - 11, y: 170 }, F)).toBe(true); // footprint edge touches collider edge
    expect(isPositionClear(geo, { x: 150 - 10.9, y: 170 }, F)).toBe(false); // overlaps by 0.1
    expect(isPositionClear(geo, { x: 200, y: 200 + 10 }, F)).toBe(true); // just below footprint
  });

  it('enforces closed map bounds for the footprint', () => {
    expect(isWithinBounds(geo, { x: 11, y: 10 }, F)).toBe(true);
    expect(isWithinBounds(geo, { x: 10.9, y: 10 }, F)).toBe(false);
    expect(isWithinBounds(geo, { x: 389, y: 290 }, F)).toBe(true);
    expect(isWithinBounds(geo, { x: 389.1, y: 290 }, F)).toBe(false);
  });

  it('supports multiple shapes per object, collision-free decorations and invisible colliders', () => {
    const geo2 = resolveWorldGeometry(
      parse(
        mapInput([
          {
            id: 'rocks',
            position: { x: 100, y: 100 },
            colliders: [
              { id: 'a', kind: 'rectangle', offset: { x: -40, y: -20 }, width: 30, height: 20 },
              { id: 'b', kind: 'rectangle', offset: { x: 10, y: -20 }, width: 30, height: 20 },
            ],
          },
          { id: 'grass', position: { x: 300, y: 100 }, visuals: [{ assetId: 'placeholder.cactus', displaySize: { width: 24, height: 30 } }] },
          { id: 'fence-line', position: { x: 300, y: 250 }, colliders: [{ id: 'bar', kind: 'rectangle', offset: { x: -50, y: -5 }, width: 100, height: 5 }] },
        ]),
      ),
    );
    expect(geo2.colliders.map((c) => `${c.objectId}/${c.shapeId}`)).toEqual(['rocks/a', 'rocks/b', 'fence-line/bar']);
    expect(isPositionClear(geo2, { x: 100, y: 90 }, { width: 10, height: 10 })).toBe(true); // gap between rocks
    expect(isPositionClear(geo2, { x: 300, y: 85 }, F)).toBe(true); // decoration never blocks
    expect(isPositionClear(geo2, { x: 300, y: 247 }, F)).toBe(false); // invisible collider blocks
  });

  it('is unaffected by visual offsets, origins and resizing', () => {
    const resized = { ...box, visuals: [{ assetId: 'placeholder.structure', displaySize: { width: 300, height: 260 }, offset: { x: 40, y: -10 }, origin: { x: 0.2, y: 0.9 } }] };
    expect(resolveWorldGeometry(parse(mapInput([resized])))).toEqual(geo);
  });

  it('is deterministic and frozen', () => {
    const again = resolveWorldGeometry(parse(mapInput([box])));
    expect(again).toEqual(geo);
    expect(again.revision).toBe(geo.revision);
    expect(Object.isFrozen(geo) && Object.isFrozen(geo.colliders) && Object.isFrozen(geo.colliders[0])).toBe(true);
  });

  it('changes revision when traversable space changes', () => {
    const moved = { ...box, colliders: [{ id: 'body', kind: 'rectangle' as const, offset: { x: -50, y: -61 }, width: 100, height: 60 }] };
    expect(resolveWorldGeometry(parse(mapInput([moved]))).revision).not.toBe(geo.revision);
  });
});

describe('geometry: swept segment clearance (GUG-001 contract)', () => {
  const geo = resolveWorldGeometry(parse(mapInput([box])));
  it('detects a segment passing through a collider even when both endpoints are clear', () => {
    expect(isPositionClear(geo, { x: 120, y: 170 }, F) && isPositionClear(geo, { x: 280, y: 170 }, F)).toBe(true);
    expect(isSegmentClear(geo, { x: 120, y: 170 }, { x: 280, y: 170 }, F)).toBe(false);
  });
  it('accounts for the swept footprint, not just the centre line', () => {
    // Centre line passes 5px above the collider; the 20px-tall footprint does not.
    expect(isSegmentClear(geo, { x: 120, y: 135 }, { x: 280, y: 135 }, F)).toBe(false);
    expect(isSegmentClear(geo, { x: 120, y: 130 }, { x: 280, y: 130 }, F)).toBe(true); // grazing edge = clear
  });
  it('agrees with isPositionClear for zero-length segments', () => {
    for (const p of [{ x: 200, y: 170 }, { x: 40, y: 40 }]) {
      expect(isSegmentClear(geo, p, p, F)).toBe(isPositionClear(geo, p, F));
    }
  });
  it('rejects segments that leave the map', () => {
    expect(isSegmentClear(geo, { x: 40, y: 40 }, { x: -40, y: 40 }, F)).toBe(false);
  });
});

describe('geometry: conditional colliders and invalidation', () => {
  const gate: WorldObjectInput = {
    id: 'gate',
    position: { x: 300, y: 100 },
    colliders: [
      { id: 'closed', kind: 'rectangle', offset: { x: -60, y: -10 }, width: 120, height: 10, activeWhen: { key: 'cable-found', equals: false } },
      { id: 'post-l', kind: 'rectangle', offset: { x: -60, y: -10 }, width: 12, height: 10 },
    ],
  };
  const def = parse(mapInput([gate]));
  const locked: GameState = { ...createInitialState(), cableFound: false };
  const open: GameState = { ...locked, cableFound: true };

  it('opens a doorway only through explicit state, changing the revision', () => {
    const a = resolveWorldGeometry(def, locked);
    const b = resolveWorldGeometry(def, open);
    expect(a.colliders.map((c) => c.shapeId)).toEqual(['closed', 'post-l']);
    expect(b.colliders.map((c) => c.shapeId)).toEqual(['post-l']);
    expect(a.revision).not.toBe(b.revision);
    expect(geometryStateSignature(def, locked)).not.toBe(geometryStateSignature(def, open));
  });

  it('caches geometry and only recomputes when geometry-affecting state changes', () => {
    let state: GameState = locked;
    const queries = createWorldGeometryQueries({ ranch: def, canyon: def, observatory: def }, () => state);
    const first = queries.getGeometry('ranch');
    state = { ...locked, pennant: 'gold', upgradeInstalled: true }; // visual-only change
    expect(queries.getGeometry('ranch')).toBe(first);
    state = open;
    const second = queries.getGeometry('ranch');
    expect(second).not.toBe(first);
    expect(queries.isPositionClear('ranch', { x: 330, y: 92 }, F)).toBe(true);
  });

  it('treats conditional colliders as solid when no state is supplied (conservative validation)', () => {
    expect(resolveWorldGeometry(def).colliders).toHaveLength(2);
  });
});

// ---------- interactions ----------

describe('interaction definitions', () => {
  const machine: WorldObjectInput = {
    ...box,
    interaction: {
      interactionId: 'shed-bench',
      kind: 'workshop',
      name: 'Bench',
      actionLabel: 'Use Bench',
      description: 'Bench',
      focus: { x: 60, y: -20 },
      anchors: [
        { id: 'east', position: { x: 70, y: -20 } },
        { id: 'south', position: { x: 0, y: 20 } },
      ],
      activationRange: 48,
    },
  };

  it('resolves multiple anchors into world coordinates with stable IDs', () => {
    const [it0] = resolveInteractables(parse(mapInput([machine])));
    expect(it0?.anchors).toEqual([
      { id: 'east', x: 270, y: 180 },
      { id: 'south', x: 200, y: 220 },
    ]);
    expect(it0?.id).toBe('shed-bench');
    expect(selectApproachAnchor(it0!, { x: 190, y: 290 }).id).toBe('south');
    expect(selectApproachAnchor(it0!, { x: 390, y: 170 }).id).toBe('east');
  });

  it('selects within each interaction’s own activation range', () => {
    const [it0] = resolveInteractables(parse(mapInput([machine])));
    expect(findNearestInteractable({ x: 200, y: 260 }, [it0!])).not.toBeNull(); // 40 from south anchor
    expect(findNearestInteractable({ x: 200, y: 270 }, [it0!])).toBeNull(); // 50 > 48
    const wide = { ...it0!, activationRange: 60 };
    expect(findNearestInteractable({ x: 200, y: 270 }, [wide])).not.toBeNull();
  });

  it('keeps anchors and interaction behaviour unchanged when artwork is replaced', () => {
    const replaced = { ...machine, visuals: [{ assetId: 'kit.workshop-basic', displaySize: { width: 264, height: 176 }, origin: { x: 0.5, y: 0.94 } }] };
    expect(resolveInteractables(parse(mapInput([replaced])))).toEqual(resolveInteractables(parse(mapInput([machine]))));
  });

  it('rejects anchors inside colliders, outside bounds, missing anchors and invalid ranges', () => {
    const inside = { ...machine, interaction: { ...machine.interaction!, anchors: [{ id: 'bad', position: { x: 0, y: -30 } }] } };
    expect(reasons(mapInput([inside])).join('\n')).toMatch(/anchor blocked .* by shed\/body[\s\S]*no usable approach anchor/);
    const outside = { ...machine, interaction: { ...machine.interaction!, anchors: [{ id: 'far', position: { x: 195, y: 0 } }] } };
    expect(reasons(mapInput([outside])).join('\n')).toMatch(/anchor outside map bounds/);
    const none = { ...machine, interaction: { ...machine.interaction!, anchors: [] } };
    expect(reasons(mapInput([none])).join('\n')).toMatch(/at least one approach anchor/);
    const range0 = { ...machine, interaction: { ...machine.interaction!, activationRange: 0 } };
    expect(reasons(mapInput([range0])).join('\n')).toMatch(/activationRange/);
    const huge = { ...machine, interaction: { ...machine.interaction!, activationRange: 999 } };
    expect(reasons(mapInput([huge])).join('\n')).toMatch(/activationRange/);
  });

  it('every live interaction has a usable anchor for the player footprint', () => {
    for (const map of Object.values(MAPS)) {
      for (const it of map.interactables) {
        expect(it.anchors.some((a) => isPositionClear(map.geometry, a, F)), `${map.id}/${it.id}`).toBe(true);
      }
    }
  });
});

// ---------- content validation ----------

describe('content validation diagnostics', () => {
  it('names map, object, component, reference and reason', () => {
    const dup = reasons(mapInput([box, box]));
    expect(dup).toContain('map "ranch" › object "shed" › id: duplicate object id');
  });

  it('reports invalid coordinates and dimensions per object', () => {
    const bad = { ...box, colliders: [{ id: 'body', kind: 'rectangle' as const, offset: { x: Number.NaN, y: 0 }, width: -4, height: 10 }] };
    const msgs = reasons(mapInput([bad]));
    expect(msgs.some((m) => m.startsWith('map "ranch" › object "shed" › colliders.0.offset.x'))).toBe(true);
    expect(msgs.some((m) => m.startsWith('map "ranch" › object "shed" › colliders.0.width'))).toBe(true);
  });

  it('rejects unsupported collision shapes explicitly', () => {
    const circle = { ...box, colliders: [{ id: 'c', kind: 'circle', offset: { x: 0, y: 0 }, radius: 5 }] } as unknown as WorldObjectInput;
    expect(reasons(mapInput([circle]))).toContain(
      'map "ranch" › object "shed" › colliders.0.kind: unsupported collision shape "circle"; only "rectangle" is supported',
    );
  });

  it('rejects missing assets, invalid layers and unknown state references', () => {
    const missing = { ...box, visuals: [{ assetId: 'nope.asset', displaySize: { width: 4, height: 4 } }] };
    expect(reasons(mapInput([missing]))).toContain('map "ranch" › object "shed" › visuals[0] (nope.asset): unknown asset id (not in asset registry)');
    const layer = { ...box, depth: { layer: 'sky' } } as unknown as WorldObjectInput;
    expect(reasons(mapInput([layer])).join('\n')).toMatch(/object "shed" › depth.layer/);
    const binding = { ...box, stateBindings: [{ key: 'weather', target: 'visual' as const }] };
    expect(reasons(mapInput([binding]))).toContain('map "ranch" › object "shed" › stateBindings (weather): unknown world-state key "weather"');
    const arg = { ...box, stateBindings: [{ key: 'survey-post-sampled', arg: 'survey-post-moon', target: 'marker' as const }] };
    expect(reasons(mapInput([arg])).join('\n')).toMatch(/requires arg in/);
    const cond = { ...box, colliders: [{ ...box.colliders![0]!, activeWhen: { key: 'pennant', equals: 'violet' } }] };
    expect(reasons(mapInput([cond])).join('\n')).toMatch(/can never equal "violet"/);
  });

  it('rejects colliders outside bounds, blocked spawns and bad transitions', () => {
    const outside = { ...box, position: { x: 390, y: 200 } };
    expect(reasons(mapInput([outside])).join('\n')).toMatch(/collider extends outside map bounds/);
    const blocked = mapInput([box], { spawns: [{ id: 'default', purpose: 'default', position: { x: 200, y: 180 } }] });
    expect(reasons(blocked).join('\n')).toMatch(/spawns \(default at 200,180\): spawn blocked by shed\/body/);
    const noDefault = mapInput([box], { spawns: [{ id: 'entry', purpose: 'entry', position: { x: 40, y: 40 } }] });
    expect(reasons(noDefault).join('\n')).toMatch(/exactly one spawn with purpose "default"/);
    const t = (over: object) => mapInput([box], {
      transitions: [{ id: 'exit', region: { x: 0, y: 0, width: 20, height: 20 }, destinationMapId: 'canyon', destinationSpawnId: 'default', activationMode: 'automatic', ...over }],
    });
    expect(reasons(t({}))).toEqual([]);
    expect(reasons(t({ destinationSpawnId: 'ledge' })).join('\n')).toMatch(/destination spawn "ledge" not found/);
    expect(reasons(t({ destinationMapId: 'moon' })).join('\n')).toMatch(/transitions.0.destinationMapId/);
    expect(reasons(t({ activationMode: 'interaction' })).join('\n')).toMatch(/needs interactionId/);
    expect(reasons(t({ activationMode: 'interaction', interactionId: 'ghost' })).join('\n')).toMatch(/unknown interactionId "ghost"/);
  });

  it('detects duplicate interaction IDs across maps and arrival spawns inside automatic transitions', () => {
    const a = parse(mapInput([{ ...box, interaction: { interactionId: 'x', kind: 'radio', name: 'X', actionLabel: 'X', description: 'X', focus: { x: 0, y: 20 }, anchors: [{ id: 'a', position: { x: 0, y: 20 } }], activationRange: 48 } }], {
      transitions: [{ id: 'go', region: { x: 0, y: 0, width: 10, height: 10 }, destinationMapId: 'canyon', destinationSpawnId: 'default', activationMode: 'automatic' }],
    }));
    const b = parse({ ...mapInput([...a.objects]), id: 'canyon', transitions: [{ id: 'back', region: { x: 0, y: 0, width: 100, height: 100 }, destinationMapId: 'ranch', destinationSpawnId: 'default', activationMode: 'automatic' }] });
    const msgs = validateWorldSet([a, b]).map(formatDiagnostic).join('\n');
    expect(msgs).toMatch(/duplicate interaction id \(also in ranch\/shed\)/);
    expect(msgs).toMatch(/arrival spawn "default" lies inside automatic transition/);
  });
});

// ---------- transitions ----------

describe('automatic transitions', () => {
  const def = parse(mapInput([], {
    transitions: [{ id: 'door', region: { x: 100, y: 100, width: 40, height: 40 }, destinationMapId: 'canyon', destinationSpawnId: 'default', activationMode: 'automatic' }],
  }));
  it('fire once on entry and never repeatedly while inside', () => {
    let inside = new Set<string>();
    const first = stepAutomaticTransitions(def, { x: 120, y: 120 }, F, inside);
    expect(first.triggered?.id).toBe('door');
    inside = first.inside;
    expect(stepAutomaticTransitions(def, { x: 121, y: 121 }, F, inside).triggered).toBeNull();
    const left = stepAutomaticTransitions(def, { x: 300, y: 250 }, F, inside);
    expect(left.inside.size).toBe(0);
  });
  it('does not fire when arriving inside the region', () => {
    const arrival = new Set(['door']);
    expect(stepAutomaticTransitions(def, { x: 120, y: 120 }, F, arrival).triggered).toBeNull();
  });
});

// ---------- rendering plan ----------

describe('render plan: depth, occlusion and artwork replacement', () => {
  it('orders layers: terrain < ground-detail < world-object (y-sorted) < foreground', () => {
    expect(depthFor('terrain', 999)).toBeLessThan(depthFor('ground-detail', 0));
    expect(depthFor('ground-detail', 999)).toBeLessThan(depthFor('world-object', 0));
    expect(depthFor('world-object', 5000)).toBeLessThan(LAYER_BASE.foreground);
    expect(actorDepth(300)).toBe(depthFor('world-object', 300));
  });

  it('renders actors behind objects they stand north of, and in front when south', () => {
    const tower: WorldObjectInput = {
      id: 'tower',
      position: { x: 200, y: 200 },
      visuals: [{ assetId: 'placeholder.structure', displaySize: { width: 40, height: 180 } }], // tall art
      colliders: [{ id: 'base', kind: 'rectangle', offset: { x: -10, y: -8 }, width: 20, height: 8 }], // small base
    };
    const [visual] = buildRenderPlan(parse(mapInput([tower])), []) as VisualRenderItem[];
    expect(visual!.rect).toEqual({ x: 180, y: 20, width: 40, height: 180 });
    expect(actorDepth(170)).toBeLessThan(visual!.depth); // behind: actor's feet north of the tower's ground point
    expect(actorDepth(230)).toBeGreaterThan(visual!.depth); // in front
    // The tall art does not widen the footprint: the actor can stand where the art is drawn.
    expect(isPositionClear(resolveWorldGeometry(parse(mapInput([tower]))), { x: 200, y: 100 }, F)).toBe(true);
  });

  it('draws a label at its visual centre, or moved by labelOffset (GUG-046)', () => {
    const desk = { id: 'desk', label: 'Desk', position: { x: 200, y: 200 }, visuals: [{ assetId: 'placeholder.console-desk', displaySize: { width: 160, height: 80 } }] };
    const labelAt = (o: WorldObjectInput) => buildRenderPlan(parse(mapInput([o])), []).find((i) => i.kind === 'label') as { at: { x: number; y: number } };
    expect(labelAt(desk).at).toEqual({ x: 200, y: 160 });
    expect(labelAt({ ...desk, labelOffset: { x: 0, y: -52 } }).at).toEqual({ x: 200, y: 108 });
  });

  it('keeps ground decoration beneath actors', () => {
    const def = parse(mapInput([{ id: 'decal', position: { x: 200, y: 290 }, visuals: [{ assetId: 'placeholder.stone-block', displaySize: { width: 28, height: 24 }, layer: 'ground-detail' }] }]));
    const [decal] = buildRenderPlan(def, []);
    expect(decal!.depth).toBeLessThan(actorDepth(0));
  });

  it('orders equal depths by authoring order, deterministically', () => {
    const a = { id: 'b-obj', position: { x: 100, y: 150 }, visuals: [{ assetId: 'placeholder.cactus', displaySize: { width: 4, height: 4 } }] };
    const b = { ...a, id: 'a-obj' };
    const keys = (objs: WorldObjectInput[]) => buildRenderPlan(parse(mapInput(objs)), []).map((i) => i.key);
    expect(keys([a, b])).toEqual(['b-obj#visual-0', 'a-obj#visual-0']);
    expect(keys([b, a])).toEqual(['a-obj#visual-0', 'b-obj#visual-0']);
    expect(keys([a, b])).toEqual(keys([a, b]));
  });

  it('renders the ironwood canopy above actors without collision, fading only when overlapped', () => {
    const def = parse(mapInput([{ ...PREVIEW_IRONWOOD, position: { x: 200, y: 250 } }], { bounds: { width: 600, height: 400 } }));
    const plan = buildRenderPlan(def, []);
    const canopy = plan.find((i): i is OccluderRenderItem => i.kind === 'occluder')!;
    expect(canopy.depth).toBeGreaterThan(actorDepth(10_000));
    const geo = resolveWorldGeometry(def);
    expect(geo.colliders).toEqual([{ objectId: 'preview-ironwood', shapeId: 'trunk', x: 188, y: 240, width: 24, height: 10 }]);
    expect(isPositionClear(geo, { x: 200, y: 150 }, F)).toBe(true); // under the canopy
    expect(occluderTargetOpacity(canopy, { x: 180, y: 120, width: 40, height: 48 })).toBe(0.45);
    expect(occluderTargetOpacity(canopy, { x: 400, y: 300, width: 40, height: 48 })).toBe(1);
  });

  it('computes visual rects from size, origin and offset', () => {
    expect(visualRect({ x: 100, y: 100 }, { assetId: 'a', displaySize: { width: 40, height: 20 }, offset: { x: 5, y: -5 }, origin: { x: 0.25, y: 1 }, flipX: false, opacity: 1, sortOffset: 0 })).toEqual({
      x: 95,
      y: 75,
      width: 40,
      height: 20,
    });
  });
});

// ---------- required demonstration ----------

describe('artwork replacement demonstration (ranch workshop, geometry kit)', () => {
  const original = worldMapFor('ranch');
  const preview = parse(applyGeometryKitPreview(worldMapInputFor('ranch')));
  const workshop = (def: WorldMapDefinition) => def.objects.find((o) => o.id === 'ranch-workshop')!;

  it('uses replacement art with different visual dimensions', () => {
    const before = visualRect(workshop(original).position, workshop(original).visuals[0]!);
    const after = visualRect(workshop(preview).position, workshop(preview).visuals[0]!);
    // Since GUG-037 the canonical workshop is itself production art (R7), drawn larger than its
    // 192 x 128 footprint; the kit preview still swaps in art of different dimensions.
    expect([before.width, before.height]).toEqual([230, 110]);
    expect(after.width).toBeGreaterThan(before.width);
    expect(after.y).toBeLessThan(before.y); // roof overhang extends beyond the footprint
  });

  it('leaves the workshop collider, anchors, IDs and interaction behaviour unchanged', () => {
    expect(workshop(preview).colliders).toEqual(workshop(original).colliders);
    const find = (def: WorldMapDefinition) => resolveInteractables(def).find((i) => i.id === 'ranch-workshop');
    expect(find(preview)).toEqual(find(original));
    const g0 = resolveWorldGeometry(original);
    const g1 = resolveWorldGeometry(preview);
    expect(g1.colliders.filter((c) => c.objectId !== 'preview-ironwood')).toEqual(g0.colliders);
    for (const p of [{ x: 456, y: 752 }, { x: 320, y: 690 }, { x: 320, y: 845 }]) {
      expect(collidersAt(g1, p, F).filter((c) => c.objectId === 'ranch-workshop')).toEqual(collidersAt(g0, p, F));
    }
  });

  it('remains valid content (the preview is validated like any map)', () => {
    expect(validate(applyGeometryKitPreview(worldMapInputFor('ranch'))).diagnostics.map(formatDiagnostic)).toEqual([]);
  });

  it('records provenance and a procedural fallback for every fixture image', () => {
    for (const asset of GEOMETRY_KIT_ASSETS) {
      expect(asset.kind).toBe('image');
      if (asset.kind === 'image') {
        expect(asset.provenance.source).toMatch(/geometry-kit|Geometry-Kit/i);
        expect(ASSETS.get(asset.id)?.hasFallback).toBe(true);
      }
    }
  });
});

// ---------- GUG-037: state-selected visual layers ----------

describe('visibleWhen on visuals (GUG-037)', () => {
  const layered: WorldObjectInput = {
    ...box,
    visuals: [
      { assetId: 'placeholder.structure', displaySize: { width: 100, height: 60 }, visibleWhen: { key: 'upgrade-installed', equals: false } },
      { assetId: 'placeholder.structure', displaySize: { width: 100, height: 60 }, visibleWhen: { key: 'pennant', equals: 'sage' } },
    ],
  };

  it('carries the condition into the render plan and binds its state key, so changes repaint', () => {
    const plan = buildRenderPlan(parse(mapInput([layered])), []);
    const visuals = plan.filter((i) => i.kind === 'visual');
    expect(visuals.map((v) => v.visibleWhen)).toEqual([
      { key: 'upgrade-installed', equals: false },
      { key: 'pennant', equals: 'sage' },
    ]);
    expect(visuals[0]!.bindings).toEqual([{ key: 'upgrade-installed' }]);
    expect(visuals[1]!.bindings).toEqual([{ key: 'pennant' }]);
  });

  it('rejects unknown keys and impossible values', () => {
    const bad: WorldObjectInput = {
      ...box,
      visuals: [{ assetId: 'placeholder.structure', displaySize: { width: 100, height: 60 }, visibleWhen: { key: 'pennant', equals: 'plaid' } }],
    };
    expect(reasons(mapInput([bad])).some((r) => r.includes('visibleWhen'))).toBe(true);
  });

  it('shows exactly one mast and one pennant on the ranch for every state', () => {
    const plan = buildRenderPlan(worldMapFor('ranch'), []).filter((i) => i.kind === 'visual' && i.objectId === 'ranch-antenna');
    for (const upgraded of [false, true]) {
      for (const pennant of ['rust', 'sage', 'gold'] as const) {
        const state = { ...createInitialState(), upgradeInstalled: upgraded, pennant };
        const shown = plan.filter((i) => i.kind === 'visual' && (!i.visibleWhen || evaluateCondition(state, i.visibleWhen)));
        expect(shown.map((i) => (i.kind === 'visual' ? i.assetId : '')).sort()).toEqual(
          [upgraded ? 'art.mast-upgraded' : 'art.mast-basic', `art.pennant-${pennant}`].sort(),
        );
      }
    }
  });

  it('shows exactly one relay rack and one Badlands exterior for every state (GUG-046)', () => {
    const shownAssets = (mapId: 'observatory' | 'canyon', objectId: string, state: ReturnType<typeof createInitialState>) =>
      buildRenderPlan(worldMapFor(mapId), [])
        .filter((i) => i.kind === 'visual' && i.objectId === objectId && (!i.visibleWhen || evaluateCondition(state, i.visibleWhen)))
        .map((i) => (i.kind === 'visual' ? i.assetId : ''));
    const on = { fuseInstalled: true, cableInstalled: true, switchClosed: true };
    for (const relaySolved of [false, true]) {
      const state = { ...createInitialState(), power: on, relaySolved };
      expect(shownAssets('observatory', 'observatory-relay', state)).toEqual([relaySolved ? 'art.obs-relay-rack-online' : 'art.obs-relay-rack']);
    }
    for (const restored of [false, true]) {
      const state = { ...createInitialState(), ...(restored ? { power: on } : {}) };
      expect(shownAssets('canyon', 'canyon-observatory-exterior', state)).toEqual([restored ? 'art.obs-exterior-lit' : 'art.obs-exterior-dark']);
    }
  });
});

describe('terrain textures (GUG-037)', () => {
  const terrain = (assetId: string) => ({
    palette: { ground: '#000000', groundAlt: '#000000', path: '#000000', cliff: '#000000', accent: '#000000' },
    paths: [],
    pathTexture: { assetId, tileSize: 256 },
  });

  it('accepts a registered texture and defaults its opacity to 1', () => {
    expect(reasons(mapInput([box], { terrain: terrain('art.path-dirt') }))).toEqual([]);
    expect(parse(mapInput([box], { terrain: terrain('art.path-dirt') })).terrain.pathTexture?.opacity).toBe(1);
  });

  it('rejects an unknown texture', () => {
    expect(reasons(mapInput([box], { terrain: terrain('art.nope') })).some((r) => r.includes('terrain.pathTexture'))).toBe(true);
    const ground = { ...terrain('art.path-dirt'), groundTexture: { assetId: 'art.nope', tileSize: 256 } };
    expect(reasons(mapInput([box], { terrain: ground })).some((r) => r.includes('terrain.groundTexture'))).toBe(true);
  });
});
