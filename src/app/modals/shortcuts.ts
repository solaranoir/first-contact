import { mapFor } from '../../content/index.ts';
import type { Location } from '../../domain/index.ts';
import type { ActiveModal, OpenModal } from './activeModal.ts';
import { layerOf } from './presentation.ts';

export type ShortcutAction =
  | { kind: 'open'; modal: OpenModal }
  | { kind: 'close' }
  | { kind: 'toggle-camera' }
  | { kind: 'zoom'; direction: 1 | -1 };

/** GUG-068: zoom keys. Not letters, so they never clash with remappable movement keys. */
const ZOOM_KEYS: Record<string, 1 | -1> = { '=': 1, '+': 1, '-': -1, _: -1 };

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
 * Global in-game keys (Esc, J, M, I, L, V, and GUG-068's - and + for zoom). Returns null when the key does nothing,
 * so the caller leaves the event alone.
 *
 * - Nothing open: Esc opens Pause; J, M, I and L open their panels; V toggles the camera.
 * - A modal open: nothing fires. The modal closes itself on Esc (ModalFrame).
 * - A contextual panel open (GUG-064): Esc is left to the panel, which closes itself. The
 *   panel's own key closes it again; another panel key opens that panel in its place. V works.
 */
export function shortcutFor(key: string, open: ActiveModal, location: Location): ShortcutAction | null {
  const layer = layerOf(open);
  if (layer === 'modal') return null;
  if (key === 'Escape') return layer === 'none' ? { kind: 'open', modal: { type: 'pause' } } : null;
  const lower = key.toLowerCase();
  const modal = OPENERS[lower];
  if (modal) return open?.type === modal.type ? { kind: 'close' } : { kind: 'open', modal };
  if (lower === 'v' && cameraToggleAvailable(location)) return { kind: 'toggle-camera' };
  const zoom = ZOOM_KEYS[key];
  if (zoom) return { kind: 'zoom', direction: zoom };
  return null;
}

/** Typing into a form field never triggers a shortcut. */
export function isTextEntryTarget(target: EventTarget | null): boolean {
  const tag = (target as HTMLElement | null)?.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
}
