import { mapFor } from '../../content/index.ts';
import type { Location } from '../../domain/index.ts';
import type { OpenModal } from './activeModal.ts';

export type ShortcutAction = { kind: 'open'; modal: OpenModal } | { kind: 'toggle-camera' };

const OPENERS: Record<string, OpenModal> = {
  j: { type: 'journal' },
  m: { type: 'navigation' },
  i: { type: 'inventory' },
  l: { type: 'directory' },
};

/** The camera view toggle applies where the map's camera profile offers Overview (the outdoor maps). */
export function cameraToggleAvailable(location: Location): boolean {
  return mapFor(location).definition.camera.overview;
}

/**
 * Global in-game keys (Esc, J, M, I, L, V). Returns null when the key does nothing,
 * so the caller leaves the event alone. Esc only opens Pause: an open modal closes
 * itself on Esc (ModalFrame), and no shortcut fires while one is open.
 */
export function shortcutFor(key: string, modalOpen: boolean, location: Location): ShortcutAction | null {
  if (modalOpen) return null;
  if (key === 'Escape') return { kind: 'open', modal: { type: 'pause' } };
  const lower = key.toLowerCase();
  const modal = OPENERS[lower];
  if (modal) return { kind: 'open', modal };
  if (lower === 'v' && cameraToggleAvailable(location)) return { kind: 'toggle-camera' };
  return null;
}

/** Typing into a form field never triggers a shortcut. */
export function isTextEntryTarget(target: EventTarget | null): boolean {
  const tag = (target as HTMLElement | null)?.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
}
