import { missionStep, type GameState } from '../domain/index.ts';

/**
 * Pure selector returning the interactable IDs that correspond to the player's
 * active mission step, used by diegetic world markers for subtle objective highlighting.
 */
export function objectiveInteractableIds(state: GameState): ReadonlySet<string> {
  const ids = new Set<string>();
  switch (missionStep(state)) {
    case 'arrival':
    case 'tune':
      ids.add('ranch-radio');
      break;
    case 'prepare':
      ids.add('ranch-locker');
      break;
    case 'depart':
      ids.add('ranch-wayfarer');
      break;
    case 'survey':
      if (state.location === 'ranch') {
        ids.add('ranch-wayfarer');
      } else {
        for (const post of ['survey-post-north', 'survey-post-ridge', 'survey-post-basin']) {
          if (!state.surveyPosts.includes(post)) ids.add(post);
        }
      }
      break;
    case 'companion':
      ids.add(state.location === 'ranch' ? 'ranch-wayfarer' : 'canyon-buried-cable');
      break;
    case 'power':
      if (state.location === 'ranch') {
        ids.add('ranch-wayfarer');
      } else if (state.location === 'canyon') {
        ids.add('canyon-observatory-gate');
      } else {
        if (!state.collectedSources.includes('observatory-salvage-crate')) {
          ids.add('observatory-salvage-crate');
        }
        ids.add('observatory-power');
      }
      break;
    case 'relay':
      ids.add(state.location === 'observatory' ? 'observatory-relay' : 'ranch-wayfarer');
      break;
    case 'decode':
    case 'decide':
      ids.add(state.location === 'observatory' ? 'observatory-console' : 'ranch-wayfarer');
      break;
    case 'return':
      ids.add(
        state.location === 'ranch'
          ? 'ranch-workshop'
          : state.location === 'observatory'
            ? 'observatory-exit'
            : 'canyon-wayfarer',
      );
      break;
    case 'complete':
      break;
  }
  return ids;
}
