import { createContext } from 'react';

/**
 * GUG-064: how an open panel sits over the world.
 * - 'modal': a centred dialog over a dimmed backdrop. The world pauses and focus stays inside.
 * - 'contextual': a panel docked beside the world. The world keeps running, the player can walk
 *   and Tab can leave the panel. Esc and the panel's Close button still close it.
 */
export type PanelPresentation = 'modal' | 'contextual';

/** Set by the modal layer for the one open panel; ModalFrame reads it. */
export const PanelPresentationContext = createContext<PanelPresentation>('modal');
