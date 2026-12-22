import type { GameState, Location } from './schemas.ts';
import { MISSION_STEP_ORDER, SURVEY_POST_IDS, isStepAtLeast, stepIndex } from './worldRules.ts';
import { canTravelToLocation } from './reducer.ts';
import { isPowerRestored } from './puzzles/engineering.ts';
import { missionStep } from './quests/missionProgress.ts';

export { isPowerRestored, canTravelToLocation };

export function selectHasSupplies(state: GameState): boolean {
  return (state.inventory['repair-kit'] ?? 0) >= 1 && (state.inventory['spare-fuse'] ?? 0) >= 1;
}

export function selectUnlockedLocations(state: GameState): Location[] {
  const unlocked: Location[] = ['ranch'];
  if (isStepAtLeast(missionStep(state), 'depart')) {
    unlocked.push('canyon');
  }
  if (state.cableFound) {
    unlocked.push('observatory');
  }
  return unlocked;
}

export function selectMissionProgressPercent(state: GameState): number {
  const idx = stepIndex(missionStep(state));
  const maxIdx = MISSION_STEP_ORDER.length - 1;
  return Math.round((idx / maxIdx) * 100);
}

export function selectSurveyProgress(state: GameState): { sampled: number; total: number; complete: boolean } {
  const sampled = SURVEY_POST_IDS.filter((id) => state.surveyPosts.includes(id)).length;
  return {
    sampled,
    total: SURVEY_POST_IDS.length,
    complete: sampled === SURVEY_POST_IDS.length,
  };
}

export function selectIsMissionComplete(state: GameState): boolean {
  return missionStep(state) === 'complete' && state.upgradeInstalled;
}
