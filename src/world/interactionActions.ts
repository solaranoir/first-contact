import type { InteractableKind } from './schemas.ts';

/**
 * GUG-051: what kind of thing interacting with an object does, so each gets a distinct icon.
 * The four the ticket names, plus `collect` for picking up supplies:
 * - inspect: look closely or take a reading (notes, survey posts, the buried cable, the star chart);
 * - repair: fix or fit equipment (power junction, relay rack, workshop bench);
 * - talk: communications (the ranch radio and the observatory's telemetry console);
 * - travel: leave for somewhere else (the Wayfarer, the observatory gate and exit);
 * - collect: take supplies (the locker, the salvage crate).
 * The icon never stands alone: the action word or the object's action label is always beside it.
 */
export type InteractionAction = 'inspect' | 'repair' | 'talk' | 'travel' | 'collect';

export const INTERACTION_ACTIONS: readonly InteractionAction[] = ['inspect', 'repair', 'talk', 'travel', 'collect'];

export const INTERACTION_ACTION: Readonly<Record<InteractableKind, InteractionAction>> = {
  greenhouse: 'inspect',
  antenna: 'inspect',
  'survey-post': 'inspect',
  'buried-cable': 'inspect',
  'star-chart': 'inspect',
  workshop: 'repair',
  'power-junction': 'repair',
  'relay-rack': 'repair',
  radio: 'talk',
  'observatory-console': 'talk',
  wayfarer: 'travel',
  'observatory-gate': 'travel',
  'observatory-exit': 'travel',
  'wayfarer-hatch': 'travel',
  'wayfarer-exit': 'travel',
  'ship-fitting': 'inspect',
  locker: 'collect',
  'salvage-crate': 'collect',
};

/** The text alternative for each icon. */
export const INTERACTION_ACTION_LABEL: Readonly<Record<InteractionAction, string>> = {
  inspect: 'Inspect',
  repair: 'Repair',
  talk: 'Talk',
  travel: 'Travel',
  collect: 'Collect',
};

/**
 * Icon outlines on a 24-unit grid, drawn as 2-unit round strokes: one consistent stroke and
 * optical size (bible §9). Used as SVG in the interface and drawn onto canvas for the world.
 */
export const INTERACTION_ICON_PATHS: Readonly<Record<InteractionAction, readonly string[]>> = {
  // Magnifying glass.
  inspect: ['M10.5 4a6.5 6.5 0 1 1 0 13a6.5 6.5 0 1 1 0-13z', 'M15.4 15.4L20 20'],
  // Spanner.
  repair: ['M15.2 3.6a4.9 4.9 0 0 0-5.9 6.4L3.9 15.4a2.3 2.3 0 0 0 3.2 3.2l5.4-5.4a4.9 4.9 0 0 0 6.4-5.9l-3 3-2.8-.5-.5-2.8z'],
  // Speech bubble.
  talk: ['M5 5.5h14a1.5 1.5 0 0 1 1.5 1.5v7.5a1.5 1.5 0 0 1-1.5 1.5h-7l-4.5 3.5V16H5a1.5 1.5 0 0 1-1.5-1.5V7A1.5 1.5 0 0 1 5 5.5z', 'M8.5 10.8h.01', 'M12 10.8h.01', 'M15.5 10.8h.01'],
  // Arrow to a gate post.
  travel: ['M3.5 12h13', 'M12 7l5 5-5 5', 'M20.5 4.5v15'],
  // Supply crate.
  collect: ['M4 8l8-4 8 4v8.5l-8 4-8-4z', 'M4 8l8 4 8-4', 'M12 12v8.5'],
};

export function interactionAction(kind: InteractableKind): InteractionAction {
  return INTERACTION_ACTION[kind];
}
