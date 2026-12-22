import { validateQuestRegistry } from './engine.ts';
import { FIRST_CONTACT_QUEST } from './firstContact.ts';
import type { QuestDefinition } from './types.ts';

/** Every quest in the game. New quests are added here. */
export const QUEST_REGISTRY: readonly QuestDefinition[] = [FIRST_CONTACT_QUEST];

export const QUEST_BY_ID: Readonly<Record<string, QuestDefinition>> = Object.fromEntries(
  QUEST_REGISTRY.map((q) => [q.id, q]),
);

// Fail at startup, not mid-game, if a definition is broken.
const registryErrors = validateQuestRegistry(QUEST_REGISTRY);
if (registryErrors.length) throw new Error(`Invalid quest registry:\n${registryErrors.join('\n')}`);
