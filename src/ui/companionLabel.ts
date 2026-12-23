import type { MissionStep } from '../domain/index.ts';
import type { CompanionStatus } from '../game/companion/companionStatus.ts';

/**
 * GUG-057: the HUD's words for Scout's status. During Scout's Lead the story status wins, unless
 * he is catching up.
 */
export function companionStatusLabel(status: CompanionStatus, step: MissionStep): string {
  if (status === 'catching-up') return 'Catching up';
  if (step === 'companion') return 'Has picked up a scent';
  return status === 'beside' ? 'At your side' : 'Following';
}
