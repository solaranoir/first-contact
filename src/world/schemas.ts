import { z } from 'zod';
import { LocationSchema } from '../domain/index.ts';

/**
 * GUG-010 world-content contracts.
 *
 * Coordinate convention (see docs/world/WORLD_CONTENT_AUTHORING.md):
 * - World units are logical pixels at camera zoom 1. Origin is the map's top-left corner,
 *   x grows right and y grows down. Units do not depend on screen size, zoom or device-pixel ratio.
 * - Every object has a `position`: its ground-contact point in world units.
 * - Collider offsets, visual offsets, interaction focus and anchors, and sort anchors are relative
 *   to that position. Collider offsets give the rectangle's top-left corner.
 */

const finite = z.number().finite();
const positive = z.number().finite().positive();
const kebabId = z.string().regex(/^[a-z0-9-]+$/, 'must be lowercase kebab-case');

export const WorldPointSchema = z.object({ x: finite, y: finite });
export type WorldPoint = z.infer<typeof WorldPointSchema>;

export const WorldSizeSchema = z.object({ width: positive, height: positive });
export type WorldSize = z.infer<typeof WorldSizeSchema>;

export const WorldRectSchema = z.object({ x: finite, y: finite, width: positive, height: positive });
export type WorldRect = z.infer<typeof WorldRectSchema>;

export const RENDER_LAYERS = [
  'background',
  'terrain',
  'ground-detail',
  'world-object',
  'foreground',
  'atmosphere',
] as const;
export const RenderLayerSchema = z.enum(RENDER_LAYERS);
export type RenderLayer = z.infer<typeof RenderLayerSchema>;

export const DirectionSchema = z.enum(['north', 'south', 'east', 'west']);
export type Direction = z.infer<typeof DirectionSchema>;

/** Reference to a declarative world-state key (see src/world/conditions.ts). Never a function. */
export const StateRefSchema = z.object({ key: z.string().min(1), arg: z.string().min(1).optional() });
export type StateRef = z.infer<typeof StateRefSchema>;

export const StateConditionSchema = StateRefSchema.extend({ equals: z.union([z.boolean(), z.string()]) });
export type StateCondition = z.infer<typeof StateConditionSchema>;

/**
 * Only axis-aligned rectangles are supported. Circles and polygons are deliberately not
 * declared: collision, validation and navigation (GUG-001) cannot yet consume them consistently.
 */
export const RectangleShapeSchema = z.object({
  id: z.string().min(1),
  kind: z.literal('rectangle'),
  offset: WorldPointSchema,
  width: positive,
  height: positive,
  /** Collider is solid only while the condition holds. Changing it changes the geometry revision. */
  activeWhen: StateConditionSchema.optional(),
});
export type RectangleShape = z.infer<typeof RectangleShapeSchema>;
export const CollisionShapeSchema = RectangleShapeSchema;
export type CollisionShape = RectangleShape;

export const VisualDefinitionSchema = z.object({
  assetId: z.string().min(1),
  displaySize: WorldSizeSchema,
  /** Offset of the visual's origin point from the object position. */
  offset: WorldPointSchema.default({ x: 0, y: 0 }),
  /** Normalized origin within the visual (0..1). Default bottom-centre (ground contact). */
  origin: z
    .object({ x: z.number().min(0).max(1), y: z.number().min(0).max(1) })
    .default({ x: 0.5, y: 1 }),
  flipX: z.boolean().default(false),
  opacity: z.number().min(0).max(1).default(1),
  variantId: z.string().min(1).optional(),
  /**
   * GUG-037: drawn only while the condition holds, e.g. one layer per pennant colour. The renderer
   * repaints when the condition's state changes. Never affects geometry or interaction.
   */
  visibleWhen: StateConditionSchema.optional(),
  /** Overrides the object's render layer for this visual, e.g. a ground shadow. */
  layer: RenderLayerSchema.optional(),
  /** Added to the sort value (world units for world-object, ordering offset for other layers). */
  sortOffset: finite.default(0),
});
export type VisualDefinition = z.infer<typeof VisualDefinitionSchema>;

export const DepthDefinitionSchema = z.object({
  layer: RenderLayerSchema.default('world-object'),
  /** Ground-contact sort point relative to the object position. Default: the position itself. */
  sortAnchor: WorldPointSchema.default({ x: 0, y: 0 }),
  sortOffset: finite.default(0),
});
export type DepthDefinition = z.infer<typeof DepthDefinitionSchema>;

/**
 * Foreground occlusion. `split-layer` is intentionally not declared: today a split asset is
 * expressed as a depth-sorted visual plus a foreground occluder (see the ironwood fixture).
 */
export const OcclusionDefinitionSchema = z.object({
  id: z.string().min(1),
  visual: VisualDefinitionSchema.optional(),
  /** Region (relative to object position) that triggers fading. Never affects collision. */
  region: RectangleShapeSchema.omit({ activeWhen: true }).optional(),
  behavior: z.enum(['foreground', 'fade-when-actor-behind']),
  minimumOpacity: z.number().min(0.2).max(1).default(0.45),
});
export type OcclusionDefinition = z.infer<typeof OcclusionDefinitionSchema>;

export const InteractableKindSchema = z.enum([
  'radio',
  'locker',
  'workshop',
  'wayfarer',
  'greenhouse',
  'antenna',
  'survey-post',
  'buried-cable',
  'observatory-gate',
  'salvage-crate',
  'power-junction',
  'relay-rack',
  'observatory-console',
  'star-chart',
  'observatory-exit',
  'wayfarer-hatch',
  'wayfarer-exit',
  'ship-fitting',
]);
export type InteractableKind = z.infer<typeof InteractableKindSchema>;

export const InteractionAnchorSchema = z.object({
  id: z.string().min(1),
  /** Relative to the object position. The actor's position (footprint centre) when interacting. */
  position: WorldPointSchema,
  approachDirection: DirectionSchema.optional(),
  preferredFacing: DirectionSchema.optional(),
});
export type InteractionAnchor = z.infer<typeof InteractionAnchorSchema>;

export const MAX_ACTIVATION_RANGE = 160;

export const InteractionDefinitionSchema = z.object({
  /** Stable, globally unique; used by UI test IDs, landmark directory and domain commands. */
  interactionId: kebabId,
  kind: InteractableKindSchema,
  name: z.string().min(1),
  actionLabel: z.string().min(1),
  description: z.string().min(1),
  /** Marker / prompt point, relative to the object position. Selectable within range, like anchors. */
  focus: WorldPointSchema,
  anchors: z.array(InteractionAnchorSchema).min(1, 'interaction needs at least one approach anchor'),
  activationRange: positive.max(MAX_ACTIVATION_RANGE),
  sourceId: z.string().optional(),
  postId: z.string().optional(),
});
export type InteractionDefinition = z.infer<typeof InteractionDefinitionSchema>;

export const WorldStateBindingSchema = StateRefSchema.extend({
  /** visual: redraw the object's visuals; marker: restyle its interaction marker. */
  target: z.enum(['visual', 'marker']),
});
export type WorldStateBinding = z.infer<typeof WorldStateBindingSchema>;

export const WorldObjectDefinitionSchema = z.object({
  id: kebabId,
  /** Optional in-world display label, drawn at the first visual's centre. Never baked into art. */
  label: z.string().min(1).optional(),
  /** GUG-046: moves the label from the first visual's centre, e.g. off a console's screens. */
  labelOffset: WorldPointSchema.optional(),
  position: WorldPointSchema,
  visuals: z.array(VisualDefinitionSchema).default([]),
  colliders: z.array(CollisionShapeSchema).default([]),
  depth: DepthDefinitionSchema.default({}),
  occlusion: z.array(OcclusionDefinitionSchema).default([]),
  interaction: InteractionDefinitionSchema.optional(),
  stateBindings: z.array(WorldStateBindingSchema).default([]),
});
export type WorldObjectDefinition = z.infer<typeof WorldObjectDefinitionSchema>;
export type WorldObjectInput = z.input<typeof WorldObjectDefinitionSchema>;

export const SpawnDefinitionSchema = z.object({
  id: kebabId,
  position: WorldPointSchema,
  facing: DirectionSchema.optional(),
  purpose: z.enum(['entry', 'default', 'recovery', 'landmark']),
});
export type SpawnDefinition = z.infer<typeof SpawnDefinitionSchema>;

export const TransitionDefinitionSchema = z.object({
  id: kebabId,
  /** World-space region. Never derived from artwork. */
  region: WorldRectSchema,
  destinationMapId: LocationSchema,
  destinationSpawnId: kebabId,
  activationMode: z.enum(['automatic', 'interaction']),
  /** Required for interaction-activated transitions. */
  interactionId: kebabId.optional(),
});
export type TransitionDefinition = z.infer<typeof TransitionDefinitionSchema>;

const TerrainTextureSchema = z.object({
  assetId: z.string(),
  tileSize: z.number().positive(),
  opacity: z.number().min(0).max(1).default(1),
});

export const OrganicPathElementSchema = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('spline'),
    points: z.array(WorldPointSchema).min(2),
    width: positive,
  }),
  z.object({
    kind: z.literal('courtyard'),
    x: finite,
    y: finite,
    rx: positive,
    ry: positive,
    rotation: finite.default(0),
  }),
]);
export type OrganicPathElement = z.infer<typeof OrganicPathElementSchema>;

export const TerrainDefinitionSchema = z.object({
  palette: z.object({
    ground: z.string(),
    groundAlt: z.string(),
    path: z.string(),
    cliff: z.string(),
    accent: z.string(),
  }),
  paths: z.array(WorldRectSchema),
  /** V2 organic footpaths & courtyards: when present, replaces rigid rectangle paths visually. */
  organicPaths: z.array(OrganicPathElementSchema).optional(),
  /**
   * GUG-037: a seamless image drawn inside the path shapes, over the flat path colour (which
   * stays as its fallback). tileSize is the world size of one repeat. Visual only.
   */
  pathTexture: TerrainTextureSchema.optional(),
  /** GUG-037: the same for the whole ground, under the paths; replaces the tile grain when drawn. */
  groundTexture: TerrainTextureSchema.optional(),
  /** GUG-046: corner radius of rectangle paths (default 18). Metal walkways use square corners. */
  pathCornerRadius: z.number().min(0).optional(),
  /** GUG-046: a painted band just inside the outline of the rectangle paths (hazard edging). */
  pathEdge: z
    .object({ color: z.string(), width: positive, inset: z.number().min(0), opacity: z.number().min(0).max(1).default(1) })
    .optional(),
});
export type TerrainDefinition = z.infer<typeof TerrainDefinitionSchema>;

/**
 * How the camera presents a map (GUG-009). Presentation only: no rule reads it.
 * - overview: the player may switch to the whole-map Overview (V).
 * - explorationZoom: zoom while following the player.
 * - inspection: the follow offset leans toward a nearby landmark, with the HUD-safe base offset.
 * - backdrop: colour beyond the map edge; defaults to the terrain's cliff colour.
 */
export const CameraProfileSchema = z.object({
  overview: z.boolean().default(false),
  explorationZoom: z.number().positive().max(4).default(1),
  inspection: z.boolean().default(false),
  backdrop: z.string().regex(/^#[0-9A-Fa-f]{6}$/).optional(),
});
export type CameraProfile = z.infer<typeof CameraProfileSchema>;

export const WorldMapDefinitionSchema = z.object({
  id: LocationSchema,
  name: z.string().min(1),
  regionLabel: z.string().min(1),
  ambientDescription: z.string().min(1),
  bounds: WorldSizeSchema,
  terrain: TerrainDefinitionSchema,
  objects: z.array(WorldObjectDefinitionSchema),
  spawns: z.array(SpawnDefinitionSchema).min(1),
  transitions: z.array(TransitionDefinitionSchema).default([]),
  camera: CameraProfileSchema.default({}),
});
export type WorldMapDefinition = z.infer<typeof WorldMapDefinitionSchema>;
export type WorldMapInput = z.input<typeof WorldMapDefinitionSchema>;
