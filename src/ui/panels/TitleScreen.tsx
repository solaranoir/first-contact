import React, { useState } from 'react';
import { missionStep, type Appearance } from '../../domain/index.ts';
import type { SaveLoadResult } from '../../persistence/saveRepository.ts';
import { MISSION_STEP_MAP, mapFor } from '../../content/index.ts';
import { BADGE_LABEL, OUTFIT_LABEL } from '../appearanceLabels.ts';

interface TitleScreenProps {
  saveStatus: SaveLoadResult;
  onContinue: () => void;
  onStartNewGame: (options: {
    playerName: string;
    dogName: string;
    appearance: Appearance;
    overwriteConfirmed: boolean;
  }) => void;
  onOpenSettings: () => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  saveStatus,
  onContinue,
  onStartNewGame,
  onOpenSettings,
}) => {
  const [showSetup, setShowSetup] = useState(false);
  const [confirmOverwrite, setConfirmOverwrite] = useState(false);
  const [playerName, setPlayerName] = useState('Juno');
  const [dogName, setDogName] = useState('Scout');
  const [outfit, setOutfit] = useState<Appearance['outfit']>('rust');
  const [hatBadge, setHatBadge] = useState<Appearance['hatBadge']>('star');

  const hasContinuableSave = saveStatus.status === 'ok' || saveStatus.status === 'recovered';
  const hasAnyProtectedSave =
    saveStatus.status === 'ok' ||
    saveStatus.status === 'recovered' ||
    saveStatus.status === 'newer_version' ||
    saveStatus.status === 'corrupt';

  const handleNewGameClick = () => {
    if (hasAnyProtectedSave) {
      setConfirmOverwrite(true);
    } else {
      setShowSetup(true);
    }
  };

  const handleLaunchNew = (e: React.FormEvent) => {
    e.preventDefault();
    onStartNewGame({
      playerName: playerName.trim() || 'Juno',
      dogName: dogName.trim() || 'Scout',
      appearance: { outfit, hatBadge },
      overwriteConfirmed: true,
    });
  };

  return (
    <main className="title-screen">
      <section className="title-card analog-surface" aria-labelledby="game-title">
        <div className="title-poster-wrap">
          <img
            src="./assets/poster-frontier.svg"
            alt="Vintage Cosmic Frontier travel poster depicting Standing Wave Ranch beneath a crescent moon, a desert radio tower, Joshua trees, a space cowgirl, and her Brittany spaniel"
            className="title-poster"
            width={720}
            height={420}
          />
          <p style={{ margin: 0, fontSize: '0.84rem', color: 'var(--text-muted-on-dark)' }}>
            2287 · Outer Meridian Frontier · Single-Player Exploration &amp; Radio Mystery
          </p>
        </div>

        <div className="title-actions">
          <div>
            <div className="title-kicker">First Release · First Contact</div>
            <h1 id="game-title" className="title-heading">
              Giddy Up Galaxy
            </h1>
            <p className="title-tagline">Ride far. Stay curious. Keep the signal alive.</p>
          </div>

          {saveStatus.status === 'recovered' && (
            <div className="feedback-note hint" role="status">
              <strong>Backup Recovered:</strong> {saveStatus.warning}
            </div>
          )}

          {saveStatus.status === 'newer_version' && (
            <div className="feedback-note error" role="alert">
              <strong>Newer Save Protected:</strong> {saveStatus.warning} Starting a new game
              requires explicit confirmation.
            </div>
          )}

          {saveStatus.status === 'corrupt' && (
            <div className="feedback-note error" role="alert">
              <strong>Save Recovery Needed:</strong> {saveStatus.warning}
            </div>
          )}

          {saveStatus.status === 'storage_error' && (
            <div className="feedback-note error" role="status">
              <strong>Storage Notice:</strong> {saveStatus.warning}
            </div>
          )}

          {hasContinuableSave && !showSetup && !confirmOverwrite && (
            <div className="title-meta-box">
              <div style={{ fontWeight: 700, color: 'var(--color-solar-bright)' }}>
                Saved Frontier Log — {saveStatus.envelope.state.playerName} &amp;{' '}
                {saveStatus.envelope.state.dogName}
              </div>
              <div style={{ fontSize: '0.84rem', color: 'var(--color-stardust)' }}>
                Location: {mapFor(saveStatus.envelope.state.location).name} · Beat:{' '}
                {MISSION_STEP_MAP[missionStep(saveStatus.envelope.state)]?.title ??
                  missionStep(saveStatus.envelope.state)}
              </div>
            </div>
          )}

          {confirmOverwrite ? (
            <div className="instrument-box" role="region" aria-label="Confirm New Game">
              <h2 style={{ fontSize: '1.05rem', color: 'var(--color-solar-bright)' }}>
                Replace Existing Frontier Save?
              </h2>
              <p style={{ fontSize: '0.88rem', margin: '0.5rem 0 0.85rem' }}>
                {saveStatus.status === 'newer_version'
                  ? `A save from schema v${saveStatus.detectedVersion} exists in this browser. Confirm only if you want to overwrite it with a fresh First Contact journey.`
                  : 'Starting a new game will replace your current saved progress in this browser.'}
              </p>
              <div className="step-controls-row">
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => {
                    setConfirmOverwrite(false);
                    setShowSetup(true);
                  }}
                >
                  Confirm Replace &amp; Customize
                </button>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setConfirmOverwrite(false)}
                >
                  Keep Existing Save
                </button>
              </div>
            </div>
          ) : showSetup ? (
            <form className="instrument-box" onSubmit={handleLaunchNew}>
              <h2 style={{ fontSize: '1.02rem', marginBottom: '0.65rem', color: 'var(--color-solar-bright)' }}>
                Trailhead Roster
              </h2>
              <div className="customizer-grid">
                <div className="field-group">
                  <label htmlFor="player-name-input" className="field-label">
                    Your Name
                  </label>
                  <input
                    id="player-name-input"
                    className="field-input"
                    type="text"
                    maxLength={32}
                    value={playerName}
                    onChange={(e) => setPlayerName(e.target.value)}
                  />
                </div>
                <div className="field-group">
                  <label htmlFor="dog-name-input" className="field-label">
                    Spaniel Companion
                  </label>
                  <input
                    id="dog-name-input"
                    className="field-input"
                    type="text"
                    maxLength={24}
                    value={dogName}
                    onChange={(e) => setDogName(e.target.value)}
                  />
                </div>
                <div className="field-group">
                  <label htmlFor="outfit-select" className="field-label">
                    Utility Jacket
                  </label>
                  <select
                    id="outfit-select"
                    className="field-select"
                    value={outfit}
                    onChange={(e) => setOutfit(e.target.value as Appearance['outfit'])}
                  >
                    {(Object.keys(OUTFIT_LABEL) as Appearance['outfit'][]).map((o) => (
                      <option key={o} value={o}>
                        {OUTFIT_LABEL[o]}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="field-group">
                  <label htmlFor="hat-badge-select" className="field-label">
                    Cowboy Hat Badge
                  </label>
                  <select
                    id="hat-badge-select"
                    className="field-select"
                    value={hatBadge}
                    onChange={(e) => setHatBadge(e.target.value as Appearance['hatBadge'])}
                  >
                    {(Object.keys(BADGE_LABEL) as Appearance['hatBadge'][]).map((b) => (
                      <option key={b} value={b}>
                        {BADGE_LABEL[b]}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="step-controls-row" style={{ marginTop: '0.85rem' }}>
                <button type="submit" className="btn btn-primary" data-testid="begin-expedition-btn">
                  Ride Out to Standing Wave Ranch
                </button>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setShowSetup(false)}
                >
                  Back
                </button>
              </div>
            </form>
          ) : (
            <div className="title-btn-stack">
              {hasContinuableSave && (
                <button
                  type="button"
                  className="btn btn-solar"
                  onClick={onContinue}
                  data-testid="continue-game-btn"
                >
                  Continue Frontier Log
                </button>
              )}
              <button
                type="button"
                className={hasContinuableSave ? 'btn btn-secondary' : 'btn btn-primary'}
                onClick={handleNewGameClick}
                data-testid="new-game-btn"
              >
                New Game
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={onOpenSettings}
                data-testid="title-settings-btn"
              >
                Settings &amp; Accessibility
              </button>
            </div>
          )}

          <p style={{ margin: 0, fontSize: '0.78rem', color: 'var(--text-muted-on-dark)' }}>
            Controls: WASD / Arrows move · E interact · J journal · M map · I inventory · Esc pause
            · Full keyboard &amp; touch support
          </p>
        </div>
      </section>
    </main>
  );
};
