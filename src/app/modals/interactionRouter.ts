import {
  getAntennaDialogue,
  getBuriedCableDialogue,
  getGreenhouseDialogue,
  getRanchRadioIntroDialogue,
  getStarChartDialogue,
  type MapInteractable,
} from '../../content/index.ts';
import { missionStep, type Command, type GameState } from '../../domain/index.ts';
import type { OpenModal } from './activeModal.ts';

/**
 * What pressing interact on a world object does. Pure: the caller opens the modal,
 * dispatches the command (showing its failure reason as a warning) or shows the notice.
 */
export type InteractionOutcome =
  | { kind: 'modal'; modal: OpenModal }
  | { kind: 'dispatch'; command: Command }
  | { kind: 'notice'; text: string };

export function routeInteraction(interactable: MapInteractable, state: GameState): InteractionOutcome {
  const modal = (m: OpenModal): InteractionOutcome => ({ kind: 'modal', modal: m });

  switch (interactable.kind) {
    case 'radio':
      return missionStep(state) === 'arrival'
        ? modal({ type: 'dialogue', payload: getRanchRadioIntroDialogue(state) })
        : modal({ type: 'radio' });
    case 'locker':
      return modal({ type: 'locker' });
    case 'wayfarer':
    case 'observatory-exit':
      return modal({ type: 'navigation' });
    case 'workshop':
      return modal({ type: 'workshop' });
    case 'greenhouse':
      return modal({ type: 'dialogue', payload: getGreenhouseDialogue(state) });
    case 'antenna':
      return modal({ type: 'dialogue', payload: getAntennaDialogue(state) });
    case 'survey-post':
      return modal({ type: 'survey', postId: interactable.postId ?? null });
    case 'buried-cable':
      return modal({ type: 'dialogue', payload: getBuriedCableDialogue(state) });
    case 'observatory-gate':
      return state.cableFound
        ? { kind: 'dispatch', command: { type: 'TRAVEL', destination: interactable.targetLocation ?? 'observatory' } }
        : {
            kind: 'notice',
            text: `The rockfall hides the trail. Finish the canyon survey and investigate the buried cable with ${state.dogName} first.`,
          };
    case 'wayfarer-hatch':
      return { kind: 'dispatch', command: { type: 'TRAVEL', destination: interactable.targetLocation ?? 'wayfarer' } };
    case 'wayfarer-exit':
      return { kind: 'dispatch', command: { type: 'TRAVEL', destination: interactable.targetLocation ?? 'ranch' } };
    case 'ship-fitting':
      return { kind: 'notice', text: interactable.description };
    case 'salvage-crate': {
      const sourceId = interactable.sourceId ?? 'observatory-salvage-crate';
      return state.collectedSources.includes(sourceId)
        ? { kind: 'notice', text: 'Salvage crate is empty — Shielded Feeder Cable already packed.' }
        : { kind: 'dispatch', command: { type: 'COLLECT', sourceId } };
    }
    case 'power-junction':
      return modal({ type: 'power' });
    case 'relay-rack':
      return modal({ type: 'relay' });
    case 'observatory-console':
      return modal({ type: 'console' });
    case 'star-chart':
      return modal({ type: 'dialogue', payload: getStarChartDialogue(state) });
  }
}
