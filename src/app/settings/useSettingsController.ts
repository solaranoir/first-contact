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
 * user gesture (never autoplay).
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

  useEffect(() => {
    const unlockOnce = () => {
      soundAdapter.unlock();
      soundAdapter.updateSettings(settingsRef.current);
    };
    window.addEventListener('pointerdown', unlockOnce, { once: true });
    window.addEventListener('keydown', unlockOnce, { once: true });
    return () => {
      window.removeEventListener('pointerdown', unlockOnce);
      window.removeEventListener('keydown', unlockOnce);
    };
  }, []);

  return { settings, updateSettings, toggleCameraView };
}
