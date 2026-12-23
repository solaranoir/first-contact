import { z } from 'zod';
import { isLocationId } from './locations/registry.ts';
import type { LocationId } from './locations/types.ts';

/**
 * A registered location ID (GUG-009). Validated against LOCATION_REGISTRY rather than a fixed
 * enum, so a new location is added in one place. Saves store the same string as before.
 */
export const LocationSchema = z
  .string()
  .refine(isLocationId, (id) => ({ message: `Unknown location "${String(id)}"` }));
export type Location = LocationId;

export const DecisionSchema = z.enum(['reconnect', 'isolate']);
export type Decision = z.infer<typeof DecisionSchema>;

export const MissionStepSchema = z.enum([
  'arrival',
  'tune',
  'prepare',
  'depart',
  'survey',
  'companion',
  'power',
  'relay',
  'decode',
  'decide',
  'return',
  'complete',
]);
export type MissionStep = z.infer<typeof MissionStepSchema>;

export const PennantColorSchema = z.enum(['rust', 'sage', 'gold']);
export type PennantColor = z.infer<typeof PennantColorSchema>;

export const OutfitToneSchema = z.enum(['rust', 'sage', 'orbit']);
export type OutfitTone = z.infer<typeof OutfitToneSchema>;

export const HatBadgeSchema = z.enum(['star', 'crescent', 'sun']);
export type HatBadge = z.infer<typeof HatBadgeSchema>;

export const AppearanceSchema = z.object({
  outfit: OutfitToneSchema.default('rust'),
  hatBadge: HatBadgeSchema.default('star'),
});
export type Appearance = z.infer<typeof AppearanceSchema>;

export const PositionSchema = z.object({
  x: z.number().finite(),
  y: z.number().finite(),
});
export type Position = z.infer<typeof PositionSchema>;

export const PowerStateSchema = z.object({
  fuseInstalled: z.boolean(),
  cableInstalled: z.boolean(),
  switchClosed: z.boolean(),
});
export type PowerState = z.infer<typeof PowerStateSchema>;

/** GUG-008: each started quest's stage, keyed by quest ID. */
export const QuestLogSchema = z.record(z.string(), z.object({ stage: z.string().min(1) }));

export const GAME_STATE_VERSION = 2;

export const GameStateSchema = z.object({
  schemaVersion: z.literal(GAME_STATE_VERSION),
  playerName: z.string().trim().min(1).max(32),
  dogName: z.string().trim().min(1).max(24),
  location: LocationSchema,
  position: PositionSchema,
  quests: QuestLogSchema,
  inventory: z.record(z.string(), z.number().int().nonnegative()),
  collectedSources: z.array(z.string()),
  surveyPosts: z.array(z.string()),
  radioIdentified: z.boolean(),
  cableFound: z.boolean(),
  power: PowerStateSchema,
  relaySolved: z.boolean(),
  recordingDecoded: z.boolean(),
  decision: DecisionSchema.nullable(),
  upgradeInstalled: z.boolean(),
  badges: z.array(z.string()),
  discoveries: z.array(z.string()),
  pennant: PennantColorSchema,
  appearance: AppearanceSchema.default({ outfit: 'rust', hatBadge: 'star' }),
});

export type GameState = z.infer<typeof GameStateSchema>;

/**
 * Version 1 state (v1.0 to GUG-007): a single mission `step` instead of a quest log.
 * Read only, to upgrade old saves (see migrations.ts).
 */
export const GameStateV1Schema = GameStateSchema.omit({ schemaVersion: true, quests: true }).extend({
  schemaVersion: z.literal(1),
  step: MissionStepSchema,
});
export type GameStateV1 = z.infer<typeof GameStateV1Schema>;

export const RelayChannelSchema = z.enum(['A', 'B', 'C']);
export type RelayChannel = z.infer<typeof RelayChannelSchema>;

export const CommandSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('START_MISSION') }),
  z.object({
    type: z.literal('IDENTIFY_SIGNAL'),
    frequencyHz: z.number().finite(),
    /** GUG-019: the receiver's RF gain step (1–5). Optional and additive; omitted means the default, 3. */
    gain: z.number().int().min(1).max(5).optional(),
  }),
  z.object({ type: z.literal('COLLECT'), sourceId: z.string().min(1) }),
  z.object({ type: z.literal('TRAVEL'), destination: LocationSchema }),
  z.object({ type: z.literal('SAMPLE_POST'), postId: z.string().min(1) }),
  z.object({ type: z.literal('INVESTIGATE_CABLE') }),
  z.object({ type: z.literal('INSTALL_FUSE') }),
  z.object({ type: z.literal('INSTALL_CABLE') }),
  z.object({ type: z.literal('SET_SWITCH'), closed: z.boolean() }),
  z.object({ type: z.literal('SELECT_RELAY'), channel: RelayChannelSchema }),
  z.object({ type: z.literal('DECODE_RECORDING'), order: z.array(z.number().int()) }),
  z.object({ type: z.literal('CHOOSE_DECISION'), decision: DecisionSchema }),
  z.object({ type: z.literal('INSTALL_UPGRADE') }),
  z.object({ type: z.literal('SET_PENNANT'), color: PennantColorSchema }),
  z.object({ type: z.literal('CHECKPOINT_POSITION'), position: PositionSchema }),
  z.object({
    type: z.literal('UPDATE_PROFILE'),
    playerName: z.string().trim().min(1).max(32).optional(),
    dogName: z.string().trim().min(1).max(24).optional(),
    appearance: AppearanceSchema.optional(),
  }),
]);

export type Command = z.infer<typeof CommandSchema>;

export type DomainEvent =
  | { type: 'MISSION_STARTED' }
  | { type: 'SIGNAL_IDENTIFIED'; frequencyHz: number }
  | { type: 'ITEM_COLLECTED'; sourceId: string; itemId: string; quantity: number }
  | { type: 'TRAVELED'; from: Location; to: Location }
  | { type: 'POST_SAMPLED'; postId: string; totalSampled: number }
  | { type: 'SOURCE_LOCATED' }
  | { type: 'CABLE_DISCOVERED' }
  | { type: 'POWER_PART_INSTALLED'; part: 'fuse' | 'cable' }
  | { type: 'POWER_SWITCH_CHANGED'; closed: boolean; powered: boolean }
  | { type: 'POWER_RESTORED' }
  | { type: 'RELAY_SOLVED'; channel: 'B' }
  | { type: 'RECORDING_DECODED' }
  | { type: 'DECISION_MADE'; decision: Decision }
  | { type: 'UPGRADE_INSTALLED' }
  | { type: 'BADGE_AWARDED'; badgeId: string }
  | { type: 'PENNANT_CHANGED'; color: PennantColor }
  | { type: 'POSITION_CHECKPOINTED'; position: Position }
  | { type: 'PROFILE_UPDATED' }
  | { type: 'QUEST_STARTED'; questId: string; stage: string }
  | { type: 'QUEST_ADVANCED'; questId: string; from: string; to: string; completed: boolean };

export type CommandResult =
  | { ok: true; state: GameState; events: DomainEvent[] }
  | { ok: false; reason: string };
