import type { PanelPresentation } from '../../ui/panelPresentation.ts';
import type { ActiveModal, OpenModal } from './activeModal.ts';

/**
 * GUG-064: ordinary interactions open as contextual panels beside the world. Reading a note,
 * checking the satchel or journal, emptying the locker and sampling a survey post don't need
 * the world to stop.
 *
 * The rest stay modal: the instrument consoles (radio, power, relay, observatory console,
 * workshop), travel (chart and landmark directory), pause and settings, the save conflict and
 * the ending. Each is a decision or a focused task that the world shouldn't run on past.
 */
export const CONTEXTUAL_PANELS: ReadonlySet<OpenModal['type']> = new Set<OpenModal['type']>([
  'dialogue',
  'locker',
  'survey',
  'journal',
  'inventory',
]);

export function presentationOf(modal: OpenModal): PanelPresentation {
  return CONTEXTUAL_PANELS.has(modal.type) ? 'contextual' : 'modal';
}

/** What is open over the world now: nothing, a contextual panel, or a modal. */
export type PanelLayer = 'none' | PanelPresentation;

export function layerOf(modal: ActiveModal): PanelLayer {
  return modal === null ? 'none' : presentationOf(modal);
}
