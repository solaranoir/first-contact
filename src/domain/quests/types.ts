import type { DomainEvent, GameState } from '../schemas.ts';

export type DomainEventType = DomainEvent['type'];

/** A guard on a transition or a quest start. It sees the state after the command and the event. */
export type QuestCondition = (state: GameState, event: DomainEvent) => boolean;

/** A move from one stage to a later one, taken when `on` is emitted and `when` (if given) holds. */
export interface QuestTransition<Stage extends string = string> {
  readonly from: Stage;
  readonly to: Stage;
  readonly on: DomainEventType;
  readonly when?: QuestCondition;
}

/** How a quest begins: with every new game, or when an event is emitted. */
export type QuestStart = { readonly on: 'new-game' } | { readonly on: DomainEventType; readonly when?: QuestCondition };

/**
 * A quest as data (GUG-008). `stages` is the quest's stage order: the first stage is where it
 * starts, transitions only move forward in this order, and a stage with no outgoing transition
 * is terminal (the quest is complete there).
 */
export interface QuestDefinition<Stage extends string = string> {
  readonly id: string;
  readonly title: string;
  readonly stages: readonly Stage[];
  readonly start: QuestStart;
  readonly transitions: readonly QuestTransition<Stage>[];
}

/** One quest's saved progress. */
export interface QuestProgress {
  readonly stage: string;
}

/** Progress of every started quest, keyed by quest ID. Quests not yet started are absent. */
export type QuestLog = Readonly<Record<string, QuestProgress>>;
