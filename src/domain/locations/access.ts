import type { GameState } from '../schemas.ts';
import { isKnownStage, isQuestAtLeast } from '../quests/engine.ts';
import { QUEST_REGISTRY } from '../quests/registry.ts';
import type { QuestDefinition } from '../quests/types.ts';
import { LOCATION_REGISTRY } from './registry.ts';
import type { LocationAccess, LocationDefinition, LocationId } from './types.ts';

export interface TravelCheck {
  allowed: boolean;
  reason?: string;
}

/** Whether an access rule is met in this state. */
export function isAccessOpen(
  access: LocationAccess,
  state: GameState,
  quests: readonly QuestDefinition[] = QUEST_REGISTRY,
): boolean {
  switch (access.kind) {
    case 'always':
      return true;
    case 'quest-stage': {
      const quest = quests.find((q) => q.id === access.questId);
      return quest !== undefined && isQuestAtLeast(quest, state.quests, access.atLeast);
    }
    case 'flag':
      return state[access.flag] === true;
  }
}

/** Whether the player may travel from where they are to `destination`, and why not. */
export function canTravelToLocation(
  state: GameState,
  destination: LocationId,
  locations: readonly LocationDefinition[] = LOCATION_REGISTRY,
  quests: readonly QuestDefinition[] = QUEST_REGISTRY,
): TravelCheck {
  const def = locations.find((l) => l.id === destination);
  if (!def) return { allowed: false, reason: 'Unknown destination.' };
  if (state.location === destination) return { allowed: false, reason: 'Already at this location.' };
  if (isAccessOpen(def.access, state, quests)) return { allowed: true };
  return { allowed: false, reason: def.access.kind === 'always' ? 'Destination unavailable.' : def.access.lockedReason };
}

/** Locations whose access rule is met, in registry order (the current one included). */
export function selectUnlockedLocations(
  state: GameState,
  locations: readonly LocationDefinition[] = LOCATION_REGISTRY,
  quests: readonly QuestDefinition[] = QUEST_REGISTRY,
): LocationId[] {
  return locations.filter((l) => isAccessOpen(l.access, state, quests)).map((l) => l.id);
}

/** Access rules that name a quest or stage that does not exist. */
export function validateLocationAccess(
  locations: readonly LocationDefinition[],
  quests: readonly QuestDefinition[],
): string[] {
  const errors: string[] = [];
  for (const loc of locations) {
    const access = loc.access;
    if (access.kind !== 'quest-stage') continue;
    const quest = quests.find((q) => q.id === access.questId);
    if (!quest) errors.push(`location "${loc.id}": access names unknown quest "${access.questId}"`);
    else if (!isKnownStage(quest, access.atLeast)) {
      errors.push(`location "${loc.id}": access names unknown stage "${access.atLeast}" of quest "${access.questId}"`);
    }
  }
  return errors;
}
