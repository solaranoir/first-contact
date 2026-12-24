import { useCallback, useEffect, useRef, useState, type MutableRefObject } from 'react';
import { soundAdapter } from '../../audio/soundAdapter.ts';
import type { GameBridge } from '../../game/bridge.ts';
import { settingsRepository, type GameSettings } from '../../persistence/settingsRepository.ts';

export function toggledCameraView(settings: GameSettings): GameSettings {
  return { ...settings, cameraView: settings.cameraView === 'overview' ? 'closeup' : 'overview' };
}

/**
 * Settings controller: one place that applies a settings change to React state,
 * storage, audio and the running Phaser scene. Also unlocks Web Audio on the first
 * user gesture (never autoplay), and resumes it on later ones.
 */
export function useSettingsController(bridgeRef: MutableRefObject<GameBridge | null>) {
  const [settings, setSettings] = useState<GameSettings>(() => settingsRepository.load());
  const settingsRef = useRef(settings);
  settingsRef.current = settings;

  const updateSettings = useCallback(
    (next: GameSettings) => {
      settingsRef.current = next;
      setSettings(next);
      settingsRepository.save(next);
      soundAdapter.updateSettings(next);
      bridgeRef.current?.updateSettings(next);
    },
    [bridgeRef],
  );

  const toggleCameraView = useCallback(() => {
    updateSettings(toggledCameraView(settingsRef.current));
  }, [updateSettings]);

  // GUG-074: every gesture may unlock or resume audio (a browser can suspend it later, for example
  // after a phone call); unlock() is idempotent. Unmounting releases the context and its listeners.
  useEffect(() => {
    const unlock = () => {
      soundAdapter.updateSettings(settingsRef.current);
      soundAdapter.unlock();
    };
    window.addEventListener('pointerdown', unlock);
    window.addEventListener('keydown', unlock);
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
      soundAdapter.dispose();
    };
  }, []);

  return { settings, updateSettings, toggleCameraView };
}
