import { STATIONS, STATION_IDS, type StationId } from '../../content/stations.ts';
import React, { useEffect, useState } from 'react';
import { missionStep, type GameState } from '../../domain/index.ts';
import { zoomLabel } from '../cameraZoom.ts';
import { TIME_OF_DAY_LABELS, TIME_OF_DAY_SETTINGS } from '../../content/timeOfDay.ts';
import { HUD_SCALES, TEXT_SCALES, type GameSettings, type KeyBindings, CAMERA_ZOOMS } from '../../persistence/settingsRepository.ts';
import { GAMEPAD_LABELS, type GamepadAction } from '../../app/input/gamepad.ts';
import { ModalFrame } from '../ModalFrame.tsx';

interface PauseSettingsPanelProps {
  inGame: boolean;
  state: GameState;
  settings: GameSettings;
  onUpdateSettings: (next: GameSettings) => void;
  onManualSave?: () => { ok: boolean; text: string };
  /** GUG-012: another tab saved over this session's save, so autosave is paused. */
  autosavePaused?: boolean;
  onResolveSaveConflict?: () => void;
  onExportSave?: () => string;
  onImportSave?: (raw: string) => { ok: boolean; text: string };
  onUpdateNames?: (playerName: string, dogName: string) => void;
  onReturnToTitle?: () => void;
  /** GUG-067: opens photo mode in place of this panel. */
  onOpenPhotoMode?: () => void;
  onClose: () => void;
}

const CONTROLLER_ROWS: readonly [GamepadAction, string][] = [
  ['confirm', 'Interact / Select'],
  ['back', 'Back / Close'],
  ['pause', 'Pause'],
  ['map', 'Map'],
  ['satchel', 'Satchel'],
  ['journal', 'Journal'],
  ['landmarks', 'Landmarks'],
  ['camera', 'Overview'],
];

const KEY_LABELS: Record<keyof KeyBindings, string> = {
  moveUp: 'Move Up',
  moveDown: 'Move Down',
  moveLeft: 'Move Left',
  moveRight: 'Move Right',
  interact: 'Interact',
};

export const PauseSettingsPanel: React.FC<PauseSettingsPanelProps> = ({
  inGame,
  state,
  settings,
  onUpdateSettings,
  onManualSave,
  autosavePaused = false,
  onResolveSaveConflict,
  onExportSave,
  onImportSave,
  onUpdateNames,
  onReturnToTitle,
  onOpenPhotoMode,
  onClose,
}) => {
  const [feedback, setFeedback] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);
  const [importText, setImportText] = useState('');
  const [showImport, setShowImport] = useState(false);
  const [listeningKey, setListeningKey] = useState<keyof KeyBindings | null>(null);
  const [playerName, setPlayerName] = useState(state.playerName);
  const [dogName, setDogName] = useState(state.dogName);

  useEffect(() => {
    if (!listeningKey) return;
    const handler = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (e.code === 'Escape') {
        setListeningKey(null);
        return;
      }
      onUpdateSettings({
        ...settings,
        keyBindings: {
          ...settings.keyBindings,
          [listeningKey]: e.code,
        },
      });
      setListeningKey(null);
      setFeedback({ kind: 'success', text: `Bound ${KEY_LABELS[listeningKey]} to ${e.code}.` });
    };
    window.addEventListener('keydown', handler, true);
    return () => window.removeEventListener('keydown', handler, true);
  }, [listeningKey, onUpdateSettings, settings]);

  const handleSaveNow = () => {
    if (!onManualSave) return;
    const res = onManualSave();
    setFeedback({ kind: res.ok ? 'success' : 'error', text: res.text });
  };

  const handleDownloadJson = () => {
    if (!onExportSave) return;
    const json = onExportSave();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `giddy-up-galaxy-save-${missionStep(state)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setFeedback({ kind: 'success', text: 'Exported save JSON file.' });
  };

  const handleImportSubmit = () => {
    if (!onImportSave) return;
    const res = onImportSave(importText);
    setFeedback({ kind: res.ok ? 'success' : 'error', text: res.text });
    if (res.ok) {
      setShowImport(false);
      setImportText('');
    }
  };

  return (
    <ModalFrame
      title={inGame ? 'Pause & Settings' : 'Settings & Accessibility'}
      subtitle="Audio · Controls · Reduced Motion · Local Saves"
      onClose={onClose}
      closeLabel={inGame ? 'Resume' : 'Close'}
      testId="pause-settings-panel"
      footer={
        <>
          {inGame && onReturnToTitle && (
            <button type="button" className="btn btn-secondary" onClick={onReturnToTitle}>
              Title Screen
            </button>
          )}
          {inGame && onOpenPhotoMode && (
            <button type="button" className="btn btn-secondary" onClick={onOpenPhotoMode} data-testid="open-photo-mode-btn">
              Photo Mode
            </button>
          )}
          <button type="button" className="btn btn-primary" onClick={onClose}>
            {inGame ? 'Resume Adventure' : 'Done'}
          </button>
        </>
      }
    >
      {inGame && (
        <div className="instrument-box">
          <h3 style={{ fontSize: '1rem', color: 'var(--color-solar-bright)', marginBottom: '0.55rem' }}>
            Frontier Log &amp; Saves
          </h3>
          {autosavePaused && (
            <div className="feedback-note error" role="alert" data-testid="autosave-paused-note">
              <strong>Autosave paused:</strong> this expedition was saved in another tab or window.{' '}
              {onResolveSaveConflict && (
                <button type="button" className="btn btn-secondary btn-sm" onClick={onResolveSaveConflict}>
                  Choose Which Progress to Keep
                </button>
              )}
            </div>
          )}
          <div className="step-controls-row">
            <button type="button" className="btn btn-solar btn-sm" onClick={handleSaveNow} data-testid="manual-save-btn">
              Save Progress Now
            </button>
            <button type="button" className="btn btn-secondary btn-sm" onClick={handleDownloadJson}>
              Export Save JSON
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => setShowImport((v) => !v)}
            >
              {showImport ? 'Cancel Import' : 'Import Save JSON'}
            </button>
          </div>
          {showImport && (
            <div style={{ marginTop: '0.65rem', display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
              <label htmlFor="import-json-area" className="field-label">
                Paste exported Giddy Up Galaxy save JSON:
              </label>
              <textarea
                id="import-json-area"
                rows={4}
                className="field-input"
                value={importText}
                onChange={(e) => setImportText(e.target.value)}
              />
              <button type="button" className="btn btn-primary btn-sm" onClick={handleImportSubmit}>
                Validate &amp; Load JSON
              </button>
            </div>
          )}
        </div>
      )}

      <div className="instrument-box">
        <h3 style={{ fontSize: '1rem', color: 'var(--color-solar-bright)', marginBottom: '0.55rem' }}>
          Text &amp; HUD Size
        </h3>
        <div className="customizer-grid">
          <div className="field-group">
            <label htmlFor="text-scale-select" className="field-label">
              Text Size
            </label>
            <select
              id="text-scale-select"
              className="field-select"
              value={settings.textScale}
              onChange={(e) =>
                onUpdateSettings({ ...settings, textScale: Number(e.target.value) as GameSettings['textScale'] })
              }
              data-testid="setting-text-scale"
            >
              {TEXT_SCALES.map((scale) => (
                <option key={scale} value={scale}>
                  {Math.round(scale * 100)}%{scale === 1 ? ' (Standard)' : ''}
                </option>
              ))}
            </select>
          </div>
          <div className="field-group">
            <label htmlFor="hud-scale-select" className="field-label">
              HUD Size
            </label>
            <select
              id="hud-scale-select"
              className="field-select"
              value={settings.hudScale}
              onChange={(e) =>
                onUpdateSettings({ ...settings, hudScale: Number(e.target.value) as GameSettings['hudScale'] })
              }
              data-testid="setting-hud-scale"
            >
              {HUD_SCALES.map((scale) => (
                <option key={scale} value={scale}>
                  {Math.round(scale * 100)}%{scale === 1 ? ' (Standard)' : scale < 1 ? ' (Compact)' : ''}
                </option>
              ))}
            </select>
          </div>
        </div>
        <p className="field-hint" style={{ margin: '0.5rem 0 0' }}>
          Text size multiplies your browser&rsquo;s own text setting. Both are saved on this device.
        </p>
      </div>

      <div className="instrument-box">
        <h3 style={{ fontSize: '1rem', color: 'var(--color-solar-bright)', marginBottom: '0.55rem' }}>
          Audio &amp; Accessibility
        </h3>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
          <label style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={settings.muted}
              onChange={(e) => onUpdateSettings({ ...settings, muted: e.target.checked })}
              data-testid="setting-mute"
            />
            Mute all synthesized music &amp; sound effects
          </label>

          <div className="customizer-grid">
            {/* GUG-078: scales every volume below. */}
            <div className="field-group">
              <label htmlFor="master-vol-slider" className="field-label">
                Master Volume ({Math.round(settings.masterVolume * 100)}%)
              </label>
              <input
                id="master-vol-slider"
                data-testid="setting-master-vol"
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={settings.masterVolume}
                onChange={(e) =>
                  onUpdateSettings({ ...settings, masterVolume: Number(e.target.value) })
                }
              />
            </div>

            <div className="field-group">
              <label htmlFor="music-vol-slider" className="field-label">
                Ambient Music Volume ({Math.round(settings.musicVolume * 100)}%)
              </label>
              <input
                id="music-vol-slider"
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={settings.musicVolume}
                onChange={(e) =>
                  onUpdateSettings({ ...settings, musicVolume: Number(e.target.value) })
                }
              />
            </div>

            {/* GUG-078: wind, hum and territory sounds (GUG-070). */}
            <div className="field-group">
              <label htmlFor="ambience-vol-slider" className="field-label">
                Soundscape Volume ({Math.round(settings.ambienceVolume * 100)}%)
              </label>
              <input
                id="ambience-vol-slider"
                data-testid="setting-ambience-vol"
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={settings.ambienceVolume}
                onChange={(e) =>
                  onUpdateSettings({ ...settings, ambienceVolume: Number(e.target.value) })
                }
              />
            </div>

            <div className="field-group">
              <label htmlFor="sfx-vol-slider" className="field-label">
                Analog Effects Volume ({Math.round(settings.sfxVolume * 100)}%)
              </label>
              <input
                id="sfx-vol-slider"
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={settings.sfxVolume}
                onChange={(e) =>
                  onUpdateSettings({ ...settings, sfxVolume: Number(e.target.value) })
                }
              />
            </div>

            {/* GUG-078: the receiver speaker; later, stations and recorded dialogue. */}
            <div className="field-group">
              <label htmlFor="radio-vol-slider" className="field-label">
                Radio &amp; Dialogue Volume ({Math.round(settings.radioVolume * 100)}%)
              </label>
              <input
                id="radio-vol-slider"
                data-testid="setting-radio-vol"
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={settings.radioVolume}
                onChange={(e) =>
                  onUpdateSettings({ ...settings, radioVolume: Number(e.target.value) })
                }
              />
            </div>

            {/* GUG-073: Scout's sounds, relative to the effects volume. */}
            <div className="field-group">
              <label htmlFor="companion-vol-slider" className="field-label">
                Companion ({state.dogName}) Volume ({Math.round(settings.companionVolume * 100)}%)
              </label>
              <input
                id="companion-vol-slider"
                data-testid="setting-companion-volume"
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={settings.companionVolume}
                onChange={(e) =>
                  onUpdateSettings({ ...settings, companionVolume: Number(e.target.value) })
                }
              />
            </div>
          </div>

          {/* GUG-076: the ranch radio's station, saved as a preference. */}
          <div className="field-group">
            <label htmlFor="station-select" className="field-label">
              Ranch Radio Station
            </label>
            <select
              id="station-select"
              data-testid="setting-station"
              value={settings.radioStation}
              aria-describedby="station-identity"
              onChange={(e) => onUpdateSettings({ ...settings, radioStation: e.target.value as StationId })}
            >
              {STATION_IDS.map((id) => (
                <option key={id} value={id}>
                  {STATIONS[id].name}
                </option>
              ))}
            </select>
            <p id="station-identity" className="field-hint" data-testid="station-identity" style={{ margin: '0.3rem 0 0' }}>
              {STATIONS[settings.radioStation].identity} Plays while you&rsquo;re at the ranch, in place of the
              ranch music.
            </p>
          </div>

          <label style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={settings.reducedMotion}
              onChange={(e) => onUpdateSettings({ ...settings, reducedMotion: e.target.checked })}
              data-testid="setting-reduced-motion"
            />
            Reduced Motion (disables walking bob, ambient breeze, pulsing beacons, and waterfall animation)
          </label>

          <label style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={settings.persistentLabels}
              onChange={(e) => onUpdateSettings({ ...settings, persistentLabels: e.target.checked })}
              data-testid="setting-persistent-labels"
            />
            Show persistent landmark labels in world (Navigation Assistance)
          </label>

          <div className="customizer-grid">
            <div className="field-group">
              <label htmlFor="camera-view-select" className="field-label">
                Ranch Camera Framing
              </label>
              <select
                id="camera-view-select"
                className="field-select"
                value={settings.cameraView}
                onChange={(e) =>
                  onUpdateSettings({
                    ...settings,
                    cameraView: e.target.value as GameSettings['cameraView'],
                  })
                }
                data-testid="setting-camera-view"
              >
                <option value="closeup">Close-up (1.5× — Recommended)</option>
                <option value="overview">Full Ranch Overview (1.0×)</option>
              </select>
            </div>

            {/* GUG-053: time-of-day lighting on the ranch and in the Badlands. */}
            <div className="field-group">
              <label htmlFor="time-of-day-select" className="field-label">
                Time of Day
              </label>
              <select
                id="time-of-day-select"
                className="field-select"
                value={settings.timeOfDay}
                onChange={(e) => onUpdateSettings({ ...settings, timeOfDay: e.target.value as GameSettings['timeOfDay'] })}
                aria-describedby="time-of-day-hint"
                data-testid="setting-time-of-day"
              >
                {TIME_OF_DAY_SETTINGS.map((t) => (
                  <option key={t} value={t}>
                    {TIME_OF_DAY_LABELS[t]}
                  </option>
                ))}
              </select>
              <span id="time-of-day-hint" className="field-hint">
                Lights the ranch and the Badlands. Markers, prompts and lamps stay just as clear at night. The observatory is lamp-lit indoors.
              </span>
            </div>

            {/* GUG-068: zoom while following, bounded so the view never leaves the map. */}
            <div className="field-group">
              <label htmlFor="camera-zoom-select" className="field-label">
                Camera Zoom (− and + keys)
              </label>
              <select
                id="camera-zoom-select"
                className="field-select"
                value={settings.cameraZoom}
                onChange={(e) => onUpdateSettings({ ...settings, cameraZoom: Number(e.target.value) as GameSettings['cameraZoom'] })}
                aria-describedby="camera-zoom-hint"
                data-testid="setting-camera-zoom"
              >
                {CAMERA_ZOOMS.map((z) => (
                  <option key={z} value={z}>
                    {zoomLabel(z)}
                  </option>
                ))}
              </select>
              <span id="camera-zoom-hint" className="field-hint">
                Applies while following. Zooming out stops at the map's edge or at its designed framing, whichever comes first.
              </span>
            </div>

            <div className="field-group">
              <label htmlFor="landmark-travel-select" className="field-label">
                Landmark Directory Travel
              </label>
              <select
                id="landmark-travel-select"
                className="field-select"
                value={settings.landmarkTravel}
                onChange={(e) =>
                  onUpdateSettings({
                    ...settings,
                    landmarkTravel: e.target.value as GameSettings['landmarkTravel'],
                  })
                }
                data-testid="setting-landmark-travel"
              >
                <option value="direct">Direct (go straight to the landmark)</option>
                <option value="guided">Guided walk (walk there on foot)</option>
              </select>
            </div>
          </div>

          <div className="field-group" style={{ maxWidth: 260 }}>
            <label htmlFor="touch-mode-select" className="field-label">
              On-Screen Touch Directional Pad
            </label>
            <select
              id="touch-mode-select"
              className="field-select"
              value={settings.touchControls}
              onChange={(e) =>
                onUpdateSettings({
                  ...settings,
                  touchControls: e.target.value as GameSettings['touchControls'],
                })
              }
            >
              <option value="auto">Auto (Small / Touch Screens)</option>
              <option value="always">Always Visible</option>
              <option value="off">Hidden</option>
            </select>
          </div>
        </div>
      </div>

      <div className="instrument-box">
        <h3 style={{ fontSize: '1rem', color: 'var(--color-solar-bright)', marginBottom: '0.55rem' }}>
          Remappable Controls
        </h3>
        <div className="step-controls-row">
          {(Object.keys(KEY_LABELS) as (keyof KeyBindings)[]).map((action) => (
            <button
              key={action}
              type="button"
              className={listeningKey === action ? 'btn btn-solar btn-sm' : 'btn btn-secondary btn-sm'}
              onClick={() => setListeningKey(action)}
            >
              {KEY_LABELS[action]}:{' '}
              <strong>
                {listeningKey === action ? 'Press any key…' : settings.keyBindings[action]}
              </strong>
            </button>
          ))}
        </div>
      </div>

      {/* GUG-066: controller defaults (fixed; documented in ACCESSIBILITY.md). */}
      <div className="instrument-box" data-testid="controller-defaults">
        <h3 style={{ fontSize: '1rem', color: 'var(--color-solar-bright)', marginBottom: '0.55rem' }}>
          Controller
        </h3>
        <table className="controller-table">
          <thead>
            <tr>
              <th scope="col">Action</th>
              <th scope="col">Xbox-style</th>
              <th scope="col">PlayStation</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <th scope="row">Move</th>
              <td>Left stick or D-pad</td>
              <td>Left stick or D-pad</td>
            </tr>
            {CONTROLLER_ROWS.map(([action, label]) => (
              <tr key={action}>
                <th scope="row">{label}</th>
                <td>{GAMEPAD_LABELS.xbox[action]}</td>
                <td>{GAMEPAD_LABELS.playstation[action]}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="field-hint">In menus the D-pad moves between controls, and left and right change sliders and lists.</p>
      </div>

      {inGame && onUpdateNames && (
        <div className="instrument-box">
          <h3 style={{ fontSize: '1rem', color: 'var(--color-solar-bright)', marginBottom: '0.55rem' }}>
            Rename Cowgirl &amp; Companion
          </h3>
          <div className="customizer-grid">
            <div className="field-group">
              <label htmlFor="pause-player-name" className="field-label">
                Player Name
              </label>
              <input
                id="pause-player-name"
                className="field-input"
                maxLength={32}
                value={playerName}
                onChange={(e) => setPlayerName(e.target.value)}
              />
            </div>
            <div className="field-group">
              <label htmlFor="pause-dog-name" className="field-label">
                Dog Name
              </label>
              <input
                id="pause-dog-name"
                className="field-input"
                maxLength={24}
                value={dogName}
                onChange={(e) => setDogName(e.target.value)}
              />
            </div>
          </div>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            style={{ marginTop: '0.6rem' }}
            onClick={() => {
              onUpdateNames(playerName.trim() || state.playerName, dogName.trim() || state.dogName);
              setFeedback({ kind: 'success', text: 'Updated frontier roster names.' });
            }}
          >
            Update Names
          </button>
        </div>
      )}

      {feedback && (
        <div
          className={`feedback-note ${feedback.kind === 'error' ? 'error' : 'success'}`}
          role="status"
        >
          {feedback.text}
        </div>
      )}
    </ModalFrame>
  );
};
