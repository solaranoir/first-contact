import React from 'react';
import { BADGES } from '../../content/index.ts';
import type { GameState } from '../../domain/index.ts';
import { reachedStoryPanels } from '../../content/storyPanels.ts';
import { ModalFrame } from '../ModalFrame.tsx';
import { StoryPanelFigure } from '../StoryPanelView.tsx';

interface EndingPanelProps {
  state: GameState;
  /** GUG-054: still story art under reduced motion. */
  reducedMotion?: boolean;
  onContinueExploring: () => void;
  onReturnToTitle: () => void;
}

export const EndingPanel: React.FC<EndingPanelProps> = ({
  state,
  reducedMotion = false,
  onContinueExploring,
  onReturnToTitle,
}) => {
  const isReconnect = state.decision === 'reconnect';
  const endingPanel = reachedStoryPanels(state).find((p) => p.shownIn === 'ending');

  return (
    <ModalFrame
      title="First Contact Complete — Keep the Signal Alive"
      subtitle={
        isReconnect
          ? 'Ending Branch · Meridian Line Reconnected'
          : 'Ending Branch · Redshift Observatory Isolated'
      }
      onClose={onContinueExploring}
      closeLabel="Keep Exploring"
      testId="ending-panel"
      footer={
        <>
          <button type="button" className="btn btn-secondary" onClick={onReturnToTitle}>
            Title Screen
          </button>
          <button
            type="button"
            className="btn btn-solar"
            onClick={onContinueExploring}
            data-testid="continue-postgame-btn"
          >
            Continue Free Exploration
          </button>
        </>
      }
    >
      {/* GUG-054: the ending's illustrated moment, with its caption. */}
      {endingPanel && <StoryPanelFigure panel={endingPanel} names={state} reducedMotion={reducedMotion} />}

      <div className="instrument-box">
        <h3 style={{ fontSize: '1.15rem', color: 'var(--color-solar-bright)' }}>
          {isReconnect
            ? 'Three Settlements Light Up — And a New Voice Answers'
            : 'A Quiet Frontier — And a Preserved Archive'}
        </h3>
        <p style={{ margin: '0.55rem 0 0', lineHeight: 1.6 }}>
          {isReconnect
            ? `Back at Standing Wave Ranch, ${state.playerName} bolts the Wideband Meridian Pre-Amp onto the mast while ${state.dogName} watches the rust horizon. Across your console, three outer settlement lamps—Copper Meridian, Dry Creek, and Solitude—glow green for the first time in years. Beneath their greetings hums a calm, unmapped carrier drifting in from the Silent Expanse.`
            : `Back at Standing Wave Ranch, ${state.playerName} bolts the Wideband Meridian Pre-Amp onto the mast while ${state.dogName} curls beside the warm receiver deck. Redshift Observatory remains safely offline, your recovered magnetic tape reel is archived cleanly at home, and a quiet research marker pulses on your private chart for when the frontier is ready to listen.`}
        </p>

        <div className="step-controls-row" style={{ marginTop: '0.85rem' }}>
          {isReconnect ? (
            <>
              <span className="status-chip ok">● COPPER MERIDIAN: ONLINE</span>
              <span className="status-chip ok">● DRY CREEK: ONLINE</span>
              <span className="status-chip ok">● SOLITUDE OUTPOST: ONLINE</span>
              <span className="status-chip warn">✦ NEW UNKNOWN SIGNAL DETECTED</span>
            </>
          ) : (
            <>
              <span className="status-chip neutral">○ REDSHIFT STATION: OFFLINE</span>
              <span className="status-chip ok">✓ LOCAL RECORDING PRESERVED</span>
              <span className="status-chip warn">✦ PRIVATE RESEARCH MARKER LOGGED</span>
            </>
          )}
        </div>
      </div>

      <div>
        <h3 style={{ fontSize: '0.98rem', marginBottom: '0.55rem', color: 'var(--color-stardust-light)' }}>
          Earned Frontier Mission Patches ({state.badges.length} / {BADGES.length})
        </h3>
        <div className="badge-grid">
          {BADGES.filter((b) => state.badges.includes(b.id)).map((badge) => (
            <div key={badge.id} className="badge-card">
              <img src={badge.iconPath} alt={badge.name} className="badge-icon" width={72} height={72} />
              <strong>{badge.name}</strong>
              <span style={{ fontSize: '0.8rem', color: 'var(--color-stardust)' }}>
                {badge.profession}
              </span>
            </div>
          ))}
        </div>
      </div>

      <div className="instrument-box" style={{ fontSize: '0.86rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
          <span>
            <strong>Discoveries Logged:</strong> {state.discoveries.length}
          </span>
          <span>
            <strong>Ranch Receiver:</strong> Wideband Upgraded
          </span>
          <span>
            <strong>Antenna Pennant:</strong> {state.pennant.toUpperCase()}
          </span>
        </div>
        <hr style={{ borderColor: 'rgba(86,119,126,0.4)', margin: '0.75rem 0' }} />
        <p style={{ margin: 0, color: 'var(--color-stardust)' }}>
          <strong>Next Frontier Teaser:</strong> Beyond First Contact lie the orbital markets of{' '}
          <em>Copper Meridian</em>, the spore canyons of <em>Verdant Reach</em>, the zero-g lanes of{' '}
          <em>The Drift</em>, and whatever awaits across the <em>Silent Expanse</em>.
        </p>
        <p style={{ margin: '0.45rem 0 0', fontSize: '0.8rem', color: 'var(--text-muted-on-dark)' }}>
          Credits: Giddy Up Galaxy — First Contact · Original Cosmic Frontier Modernism Art,
          Story, Simulation, &amp; Synthesized Audio · Ride far. Stay curious. Keep the signal alive.
        </p>
      </div>
    </ModalFrame>
  );
};
