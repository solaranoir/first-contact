import { MissionStepSchema, type GameState, type MissionStep } from '../schemas.ts';
import { FIRST_CONTACT_QUEST_ID } from './firstContact.ts';

/**
 * First Contact's current stage, read from the quest log. The rest of the game reads the
 * mission step through this; only the quest engine writes it.
 */
export function missionStep(state: Pick<GameState, 'quests'>): MissionStep {
  const parsed = MissionStepSchema.safeParse(state.quests[FIRST_CONTACT_QUEST_ID]?.stage);
  return parsed.success ? parsed.data : 'arrival';
}

/** A copy of `state` with First Contact at `step`. For tests, tools and save repair. */
export function withMissionStep<S extends Pick<GameState, 'quests'>>(state: S, step: MissionStep): S {
  return { ...state, quests: { ...state.quests, [FIRST_CONTACT_QUEST_ID]: { stage: step } } };
}
