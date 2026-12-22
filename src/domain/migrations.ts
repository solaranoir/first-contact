import { GAME_STATE_VERSION, type GameState, type GameStateV1 } from './schemas.ts';
import { FIRST_CONTACT_QUEST_ID } from './quests/firstContact.ts';

/**
 * GUG-008: version 1 kept First Contact's progress in `step`. Version 2 keeps it in the quest
 * log. Nothing else changes; the result still goes through the GUG-003 repair on restore.
 */
export function migrateV1State(v1: GameStateV1): GameState {
  const { step, ...rest } = v1;
  return { ...rest, schemaVersion: GAME_STATE_VERSION, quests: { [FIRST_CONTACT_QUEST_ID]: { stage: step } } };
}
