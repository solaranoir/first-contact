import { z } from 'zod';
import { LocationSchema, MissionStepSchema } from '../domain/index.ts';

export const ItemDefinitionSchema = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/),
  name: z.string().min(1),
  shortLabel: z.string().min(1),
  category: z.enum(['tool', 'component', 'quest', 'reward']),
  nonconsumable: z.boolean(),
  description: z.string().min(1),
  /** GUG-049: the item's icon asset ID (src/content/assets/itemIcons.ts). */
  icon: z.string().regex(/^item-[a-z0-9-]+$/),
  /** What the icon shows, for screen readers. Describes the picture; the name is shown beside it. */
  iconAlt: z.string().min(1),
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
  /**
   * GUG-016: the story beat this step is, numbered 1–11 as in the lore bible ("11 story beats
   * plus completion state"). Null for the completion state, which is not a beat.
   */
  beatNumber: z.number().int().min(1).nullable(),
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
