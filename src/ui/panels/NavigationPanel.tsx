import React, { useState } from 'react';
import { TERRITORIES } from '../../content/index.ts';
import { canTravelToLocation, type GameState, type Location } from '../../domain/index.ts';
import { ModalFrame } from '../ModalFrame.tsx';

interface NavigationPanelProps {
  state: GameState;
  onTravel: (destination: Location) => { ok: boolean; reason?: string };
  onClose: () => void;
}

export const NavigationPanel: React.FC<NavigationPanelProps> = ({ state, onTravel, onClose }) => {
  const [feedback, setFeedback] = useState<string | null>(null);

  const handleLaunch = (dest: Location) => {
    const res = onTravel(dest);
    if (!res.ok) {
      setFeedback(res.reason ?? 'Cannot travel to this destination yet.');
    } else {
      onClose();
    }
  };

  return (
    <ModalFrame
      title="Wayfarer Navigation Console"
      subtitle="Outer Meridian Sector Chart · No Fuel Restrictions"
      onClose={onClose}
      testId="navigation-panel"
      footer={
        <button type="button" className="btn btn-secondary" onClick={onClose}>
          Close Chart
        </button>
      }
    >
      {/* Vintage cosmic frontier sector chart */}
      <svg
        viewBox="0 0 640 200"
        className="sector-map-svg"
        role="img"
        aria-label="Outer Meridian Sector Chart showing Standing Wave Ranch, Redshift Badlands, Redshift Observatory, and future frontier territories"
      >
        <defs>
          <pattern id="navDots" width="24" height="24" patternUnits="userSpaceOnUse">
            <circle cx="12" cy="12" r="0.9" fill="#56777E" opacity="0.4" />
          </pattern>
        </defs>
        <rect width="640" height="200" fill="#101c22" />
        <rect width="640" height="200" fill="url(#navDots)" />

        {/* Meridian Line arc */}
        <path
          d="M 40 165 Q 260 110 530 34"
          fill="none"
          stroke="#D6A050"
          strokeWidth="1.5"
          strokeDasharray="6 4"
          opacity="0.7"
        />
        <text x="435" y="25" fill="#D6A050" fontSize="10" fontFamily="monospace">
          MERIDIAN LINE
        </text>

        {TERRITORIES.map((t) => {
          const cx = (t.mapPosition.xPct / 100) * 640;
          const cy = (t.mapPosition.yPct / 100) * 200;
          const isHere = t.playableLocation === state.location;
          const canGo =
            t.playableLocation !== null &&
            (isHere || canTravelToLocation(state, t.playableLocation).allowed);
          const fill = isHere
            ? '#D6A050'
            : canGo
              ? '#929F87'
              : t.playableLocation !== null
                ? '#AD5035'
                : '#56777E';
          return (
            <g key={t.id}>
              {isHere && (
                <circle cx={cx} cy={cy} r="12" fill="none" stroke="#D6A050" strokeWidth="2" />
              )}
              <circle cx={cx} cy={cy} r="6.5" fill={fill} stroke="#EADCC3" strokeWidth="1.5" />
              <text
                x={cx}
                y={cy + 18}
                textAnchor="middle"
                fill="#EADCC3"
                fontSize="10"
                fontFamily="sans-serif"
              >
                {t.name}
              </text>
            </g>
          );
        })}
      </svg>

      {feedback && (
        <div className="feedback-note error" role="alert">
          {feedback}
        </div>
      )}

      <div className="card-list">
        {TERRITORIES.map((territory) => {
          const isCurrent = territory.playableLocation === state.location;
          const travelCheck =
            territory.playableLocation !== null
              ? canTravelToLocation(state, territory.playableLocation)
              : { allowed: false, reason: territory.lockedReason };

          return (
            <div key={territory.id} className="item-card">
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                  <strong>{territory.name}</strong>
                  <span style={{ fontSize: '0.76rem', fontFamily: 'var(--font-mono)', color: 'var(--text-muted-on-dark)' }}>
                    {territory.coordinatesLabel}
                  </span>
                  {isCurrent ? (
                    <span className="status-chip ok">● CURRENT LOCATION</span>
                  ) : territory.playableLocation === null ? (
                    <span className="status-chip neutral">FUTURE SECTOR</span>
                  ) : travelCheck.allowed ? (
                    <span className="status-chip warn">READY TO LAUNCH</span>
                  ) : (
                    <span className="status-chip fault">LOCKED</span>
                  )}
                </div>
                <p style={{ margin: '0.3rem 0 0', fontSize: '0.86rem', color: 'var(--color-stardust)' }}>
                  {territory.description}
                </p>
                {!isCurrent && !travelCheck.allowed && (
                  <p style={{ margin: '0.3rem 0 0', fontSize: '0.8rem', color: 'var(--text-muted-on-dark)' }}>
                    <em>{travelCheck.reason ?? territory.lockedReason}</em>
                  </p>
                )}
              </div>

              {territory.playableLocation !== null && (
                <button
                  type="button"
                  className={travelCheck.allowed ? 'btn btn-solar btn-sm' : 'btn btn-secondary btn-sm'}
                  disabled={isCurrent || !travelCheck.allowed}
                  onClick={() => handleLaunch(territory.playableLocation!)}
                  data-testid={`travel-${territory.playableLocation}`}
                >
                  {isCurrent ? 'Docked Here' : `Fly to ${territory.name.split(' ')[0]}`}
                </button>
              )}
            </div>
          );
        })}
      </div>
    </ModalFrame>
  );
};
