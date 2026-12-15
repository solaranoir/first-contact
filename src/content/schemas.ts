import { z } from 'zod';
import { LocationSchema, MissionStepSchema } from '../domain/index.ts';

export const ItemDefinitionSchema = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/),
  name: z.string().min(1),
  shortLabel: z.string().min(1),
  category: z.enum(['tool', 'component', 'quest', 'reward']),
  nonconsumable: z.boolean(),
  description: z.string().min(1),
  icon: z.string().min(1),
});
export type ItemDefinition = z.infer<typeof ItemDefinitionSchema>;

export const BadgeDefinitionSchema = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/),
  name: z.string().min(1),
  profession: z.string().min(1),
  description: z.string().min(1),
  criteria: z.string().min(1),
  iconPath: z.string().min(1),
});
export type BadgeDefinition = z.infer<typeof BadgeDefinitionSchema>;

export const DiscoveryDefinitionSchema = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/),
  title: z.string().min(1),
  location: LocationSchema,
  summary: z.string().min(1),
  detail: z.string().min(1),
});
export type DiscoveryDefinition = z.infer<typeof DiscoveryDefinitionSchema>;

export const MissionStepGuideSchema = z.object({
  step: MissionStepSchema,
  beatNumber: z.number().int().min(1).max(12),
  title: z.string().min(1),
  objective: z.string().min(1),
  locationHint: z.string().min(1),
  hints: z.array(z.string().min(1)).min(1),
});
export type MissionStepGuide = z.infer<typeof MissionStepGuideSchema>;

export const SurveyPostContentSchema = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/),
  name: z.string().min(1),
  sectorLabel: z.string().min(1),
  bearing: z.string().min(1),
  signalNote: z.string().min(1),
  clue: z.string().min(1),
  mapCoord: z.object({ xPct: z.number(), yPct: z.number() }),
});
export type SurveyPostContent = z.infer<typeof SurveyPostContentSchema>;

export const TerritoryCardSchema = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/),
  name: z.string().min(1),
  subtitle: z.string().min(1),
  playableLocation: LocationSchema.nullable(),
  description: z.string().min(1),
  lockedReason: z.string().min(1),
  coordinatesLabel: z.string().min(1),
  mapPosition: z.object({ xPct: z.number(), yPct: z.number() }),
});
export type TerritoryCard = z.infer<typeof TerritoryCardSchema>;

export const RectColliderSchema = z.object({
  id: z.string().min(1),
  x: z.number(),
  y: z.number(),
  width: z.number().positive(),
  height: z.number().positive(),
  kind: z.enum(['wall', 'building', 'rock', 'prop']),
  label: z.string().optional(),
});
export type RectCollider = z.infer<typeof RectColliderSchema>;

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
]);
export type InteractableKind = z.infer<typeof InteractableKindSchema>;

export const MapInteractableSchema = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/),
  kind: InteractableKindSchema,
  name: z.string().min(1),
  actionLabel: z.string().min(1),
  x: z.number().finite(),
  y: z.number().finite(),
  approachX: z.number().finite(),
  approachY: z.number().finite(),
  description: z.string().min(1),
  targetLocation: LocationSchema.optional(),
  sourceId: z.string().optional(),
  postId: z.string().optional(),
});
export type MapInteractable = z.infer<typeof MapInteractableSchema>;

export const MapPropSchema = z.object({
  id: z.string().min(1),
  kind: z.enum([
    'joshua-tree',
    'boulder',
    'cactus',
    'solar-array',
    'crate-stack',
    'milestone',
    'console-desk',
    'dish-shadow',
    'moon-window',
  ]),
  x: z.number(),
  y: z.number(),
  scale: z.number().positive().default(1),
});
export type MapProp = z.infer<typeof MapPropSchema>;

export const MapDefinitionSchema = z.object({
  id: LocationSchema,
  name: z.string().min(1),
  regionLabel: z.string().min(1),
  ambientDescription: z.string().min(1),
  cols: z.number().int().positive(),
  rows: z.number().int().positive(),
  spawn: z.object({ x: z.number(), y: z.number() }),
  palette: z.object({
    ground: z.string(),
    groundAlt: z.string(),
    path: z.string(),
    cliff: z.string(),
    accent: z.string(),
  }),
  paths: z.array(
    z.object({
      x: z.number(),
      y: z.number(),
      width: z.number().positive(),
      height: z.number().positive(),
    }),
  ),
  colliders: z.array(RectColliderSchema),
  interactables: z.array(MapInteractableSchema),
  props: z.array(MapPropSchema),
});
export type MapDefinition = z.infer<typeof MapDefinitionSchema>;
