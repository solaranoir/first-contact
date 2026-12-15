import type { NavigationFailureReason, NavigationIntent } from '../../world/index.ts';

/** Player-facing copy for navigation outcomes (GUG-001 §4). Concise and non-technical. */
export const NAVIGATION_MESSAGES = Object.freeze({
  noRoute: 'No clear route to that location.',
  blocked: 'The passage is blocked.',
  approach: 'Try approaching from another direction.',
  landmark: 'This landmark is not currently accessible.',
  invalidOrigin: 'No clear route from here. Step into open ground and try again.',
  guidedCancelled: 'Guided travel cancelled.',
});

export function failureMessage(reason: NavigationFailureReason, intent: NavigationIntent | null): string {
  if (intent?.kind === 'interaction' && reason !== 'invalid-origin') return NAVIGATION_MESSAGES.landmark;
  switch (reason) {
    case 'blocked-destination':
      return NAVIGATION_MESSAGES.approach;
    case 'stalled':
      return NAVIGATION_MESSAGES.blocked;
    case 'invalid-origin':
      return NAVIGATION_MESSAGES.invalidOrigin;
    case 'interaction-unavailable':
      return NAVIGATION_MESSAGES.landmark;
    case 'outside-map':
    case 'unreachable':
    case 'search-limit':
      return NAVIGATION_MESSAGES.noRoute;
  }
}
