import { SURVEY_POST_IDS, isPowerRestored, type GameState } from '../domain/index.ts';
import type { StateCondition, StateRef } from './schemas.ts';

/**
 * Declarative world-state keys (GUG-010 §14). Content references these by ID; it never embeds
 * functions. Every value derives from authoritative domain state, so the rendering layer
 * duplicates no quest logic.
 */
type StateValue = boolean | string;

interface StateKeyDefinition {
  description: string;
  /** Allowed `arg` values, when the key is parameterized. */
  args?: readonly string[];
  /** Possible values, used to validate `equals` in conditions. */
  values: readonly StateValue[];
  read: (state: GameState, arg?: string) => StateValue;
}

export const WORLD_STATE_KEYS = {
  'cable-found': {
    description: 'Companion has located the buried conduit.',
    values: [true, false],
    read: (s) => s.cableFound,
  },
  'power-restored': {
    description: 'Observatory fuse, cable and breaker restored.',
    values: [true, false],
    read: (s) => isPowerRestored(s.power),
  },
  'upgrade-installed': {
    description: 'Wideband pre-amp installed on the ranch mast.',
    values: [true, false],
    read: (s) => s.upgradeInstalled,
  },
  'relay-solved': {
    description: 'Relay routed through the healthy channel.',
    values: [true, false],
    read: (s) => s.relaySolved,
  },
  'recording-decoded': {
    description: 'Recording fragments decoded in order.',
    values: [true, false],
    read: (s) => s.recordingDecoded,
  },
  pennant: {
    description: 'Chosen homestead pennant colour.',
    values: ['rust', 'sage', 'gold'],
    read: (s) => s.pennant,
  },
  decision: {
    description: 'Ending decision, or "none" before it is made.',
    values: ['none', 'reconnect', 'isolate'],
    read: (s) => s.decision ?? 'none',
  },
  'survey-post-sampled': {
    description: 'The survey post named by `arg` has been sampled.',
    args: SURVEY_POST_IDS,
    values: [true, false],
    read: (s, arg) => (arg ? s.surveyPosts.includes(arg) : false),
  },
} as const satisfies Record<string, StateKeyDefinition>;

export type WorldStateKey = keyof typeof WORLD_STATE_KEYS;

function definitionFor(key: string): StateKeyDefinition | undefined {
  return (WORLD_STATE_KEYS as Record<string, StateKeyDefinition>)[key];
}

/** Returns a human-readable reason when the reference is invalid, otherwise null. */
export function checkStateRef(ref: StateRef): string | null {
  const def = definitionFor(ref.key);
  if (!def) return `unknown world-state key "${ref.key}"`;
  if (def.args && (!ref.arg || !def.args.includes(ref.arg))) {
    return `state key "${ref.key}" requires arg in [${def.args.join(', ')}], got "${ref.arg ?? ''}"`;
  }
  if (!def.args && ref.arg !== undefined) return `state key "${ref.key}" takes no arg`;
  return null;
}

export function checkStateCondition(cond: StateCondition): string | null {
  const refProblem = checkStateRef(cond);
  if (refProblem) return refProblem;
  const def = definitionFor(cond.key);
  if (def && !def.values.includes(cond.equals)) {
    return `state key "${cond.key}" can never equal ${JSON.stringify(cond.equals)}`;
  }
  return null;
}

export function readWorldState(state: GameState, ref: StateRef): StateValue {
  const def = definitionFor(ref.key);
  if (!def) throw new Error(`Unknown world-state key "${ref.key}"`);
  return def.read(state, ref.arg);
}

export function stateRefKey(ref: StateRef): string {
  return ref.arg ? `${ref.key}:${ref.arg}` : ref.key;
}

/**
 * Evaluates a collider condition. Without game state (static validation, tooling) conditional
 * colliders are treated as solid, which is the conservative choice for spawn and anchor checks.
 */
export function evaluateCondition(state: GameState | null, cond: StateCondition): boolean {
  if (!state) return true;
  return readWorldState(state, cond) === cond.equals;
}
