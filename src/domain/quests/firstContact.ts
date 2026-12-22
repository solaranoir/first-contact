import type { MissionStep } from '../schemas.ts';
import { MISSION_STEP_ORDER } from '../worldRules.ts';
import type { QuestDefinition } from './types.ts';

export const FIRST_CONTACT_QUEST_ID = 'last-broadcast';

const hasSupplies: NonNullable<QuestDefinition['transitions'][number]['when']> = (state) =>
  (state.inventory['repair-kit'] ?? 0) >= 1 && (state.inventory['spare-fuse'] ?? 0) >= 1;

/**
 * First Contact: The Last Broadcast, migrated to the quest engine (GUG-008). The stages are the
 * twelve v1.0 mission steps, unchanged, and each transition is the event that used to advance
 * the step in the reducer.
 */
export const FIRST_CONTACT_QUEST: QuestDefinition<MissionStep> = {
  id: FIRST_CONTACT_QUEST_ID,
  title: 'First Contact: The Last Broadcast',
  stages: MISSION_STEP_ORDER,
  start: { on: 'new-game' },
  transitions: [
    { from: 'arrival', to: 'tune', on: 'MISSION_STARTED' },
    { from: 'tune', to: 'prepare', on: 'SIGNAL_IDENTIFIED' },
    { from: 'prepare', to: 'depart', on: 'ITEM_COLLECTED', when: hasSupplies },
    { from: 'depart', to: 'survey', on: 'TRAVELED', when: (_s, e) => e.type === 'TRAVELED' && e.to === 'canyon' },
    { from: 'survey', to: 'companion', on: 'SOURCE_LOCATED' },
    { from: 'companion', to: 'power', on: 'CABLE_DISCOVERED' },
    { from: 'power', to: 'relay', on: 'POWER_RESTORED' },
    { from: 'relay', to: 'decode', on: 'RELAY_SOLVED' },
    { from: 'decode', to: 'decide', on: 'RECORDING_DECODED' },
    { from: 'decide', to: 'return', on: 'DECISION_MADE' },
    { from: 'return', to: 'complete', on: 'UPGRADE_INSTALLED' },
  ],
};
