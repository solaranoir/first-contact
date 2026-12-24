import { useEffect } from 'react';
import type { GameSettings } from '../../persistence/settingsRepository.ts';

/**
 * GUG-065: applies the text and HUD sizes to the page. Interface text is sized in rem, so the
 * text size sets the root font size as a percentage (it multiplies the browser's own setting
 * rather than replacing it). The HUD size is a CSS variable that the HUD cards zoom by.
 */
export function applyDisplayScale(root: HTMLElement, settings: Pick<GameSettings, 'textScale' | 'hudScale'>): void {
  root.style.fontSize = settings.textScale === 1 ? '' : `${settings.textScale * 100}%`;
  root.style.setProperty('--hud-scale', String(settings.hudScale));
  root.dataset.textScale = String(settings.textScale);
  // Larger than standard overall: layouts that assume standard sizes (the phone's one-row tool
  // rack) relax.
  root.dataset.uiEnlarged = String(settings.textScale * settings.hudScale > 1);
}

export function useDisplayScale(settings: GameSettings): void {
  const { textScale, hudScale } = settings;
  useEffect(() => {
    applyDisplayScale(document.documentElement, { textScale, hudScale });
  }, [textScale, hudScale]);
}
