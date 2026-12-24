import React, { useState } from 'react';
import {
  BADGES,
  DISCOVERIES,
  MISSION_STEPS,
  MISSION_TITLE,
  CORRESPONDENTS,
  letterText,
  receivedLetters,
} from '../../content/index.ts';
import { missionStep, selectMissionProgressPercent, stepIndex, type GameState } from '../../domain/index.ts';
import { HintLadder } from '../HintLadder.tsx';
import { ModalFrame } from '../ModalFrame.tsx';

interface JournalPanelProps {
  state: GameState;
  onClose: () => void;
  /** GUG-092: letters that arrived this session and haven't been read yet. */
  unreadLetters?: readonly string[];
  /** Called when the Letters tab is opened. */
  onReadLetters?: () => void;
}

type JournalTab = 'mission' | 'discoveries' | 'letters' | 'badges';

export const JournalPanel: React.FC<JournalPanelProps> = ({ state, onClose, unreadLetters = [], onReadLetters }) => {
  const [tab, setTab] = useState<JournalTab>('mission');
  const [seenUnread] = useState<readonly string[]>(unreadLetters);
  const letters = receivedLetters(state).reverse();
  const openLetters = () => {
    setTab('letters');
    onReadLetters?.();
  };

  const step = missionStep(state);
  const currentIdx = stepIndex(step);
  const currentGuide = MISSION_STEPS[currentIdx] ?? MISSION_STEPS[0]!;
  const pct = selectMissionProgressPercent(state);

  return (
    <ModalFrame
      title="Frontier Field Journal"
      subtitle={`${MISSION_TITLE} · ${pct}% Complete`}
      onClose={onClose}
      testId="journal-panel"
      footer={
        <button type="button" className="btn btn-secondary" onClick={onClose}>
          Close Journal
        </button>
      }
    >
      <div className="tab-bar" role="tablist" aria-label="Journal sections">
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'mission'}
          className="tab-btn"
          onClick={() => setTab('mission')}
        >
          Mission
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'discoveries'}
          className="tab-btn"
          onClick={() => setTab('discoveries')}
        >
          Discoveries ({state.discoveries.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'letters'}
          className="tab-btn"
          data-testid="journal-tab-letters"
          onClick={openLetters}
        >
          Letters ({letters.length}){unreadLetters.length > 0 ? ` · ${unreadLetters.length} new` : ''}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'badges'}
          className="tab-btn"
          onClick={() => setTab('badges')}
        >
          Badges ({state.badges.length}/{BADGES.length})
        </button>
      </div>

      {tab === 'mission' && (
        <div role="tabpanel" aria-label="Mission log">
          <div className="instrument-box" style={{ marginBottom: '0.85rem' }}>
            <div className="readout-label">
              {currentGuide.beatNumber === null ? 'Mission Complete' : 'Current Objective'}
            </div>
            <h3 style={{ marginTop: '0.25rem', color: 'var(--color-solar-bright)' }}>
              {currentGuide.title}
            </h3>
            <p style={{ margin: '0.35rem 0' }}>{currentGuide.objective}</p>
            <div style={{ fontSize: '0.82rem', color: 'var(--text-muted-on-dark)' }}>
              Location: {currentGuide.locationHint}
            </div>
            {/* GUG-018: field hints escalate one at a time, only when asked; reset per beat. */}
            <HintLadder
              key={currentGuide.step}
              title="Field Hints"
              tiers={currentGuide.hints}
              testId="journal-hints"
            />
          </div>

          <div className="card-list">
            {MISSION_STEPS.map((beat, idx) => {
              const done = idx < currentIdx || step === 'complete';
              const active = idx === currentIdx && step !== 'complete';
              return (
                <div key={beat.step} className="item-card" style={{ padding: '0.6rem 0.8rem' }}>
                  <div>
                    <strong>
                      {beat.beatNumber === null ? beat.title : `${beat.beatNumber}. ${beat.title}`}
                    </strong>
                    <div style={{ fontSize: '0.84rem', color: 'var(--color-stardust)' }}>
                      {beat.objective}
                    </div>
                  </div>
                  <span className={`status-chip ${done ? 'ok' : active ? 'warn' : 'neutral'}`}>
                    {done ? '✓ DONE' : active ? '● ACTIVE' : 'UPCOMING'}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {tab === 'discoveries' && (
        <div role="tabpanel" aria-label="Discoveries" className="card-list">
          {state.discoveries.length === 0 ? (
            <div className="feedback-note">
              No discoveries recorded yet. Walk to the Ranch Radio Console to begin logging signals.
            </div>
          ) : (
            DISCOVERIES.filter((d) => state.discoveries.includes(d.id)).map((disc) => (
              <div key={disc.id} className="item-card">
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                    <strong>{disc.title}</strong>
                    <span className="status-chip neutral">{disc.location}</span>
                  </div>
                  <p style={{ margin: '0.3rem 0 0', fontSize: '0.88rem', color: 'var(--color-solar-bright)' }}>
                    {disc.summary}
                  </p>
                  <p style={{ margin: '0.3rem 0 0', fontSize: '0.84rem', color: 'var(--color-stardust)' }}>
                    {disc.detail}
                  </p>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* GUG-092: letters from the radio correspondents, newest first; each is its own transcript. */}
      {tab === 'letters' && (
        <div role="tabpanel" aria-label="Letters" className="card-list" data-testid="journal-letters">
          {letters.length === 0 ? (
            <div className="feedback-note">
              No letters yet. Once the ranch receiver is working, travellers on the frontier may write.
            </div>
          ) : (
            letters.map((letter) => {
              const from = CORRESPONDENTS[letter.from];
              return (
                <article key={letter.id} className="item-card letter-card" data-testid={`letter-${letter.id}`} aria-labelledby={`letter-${letter.id}-subject`}>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                      <strong id={`letter-${letter.id}-subject`}>{letter.subject}</strong>
                      {seenUnread.includes(letter.id) && <span className="status-chip warn">NEW</span>}
                    </div>
                    <div style={{ fontSize: '0.84rem', color: 'var(--color-stardust)' }}>
                      From {from.name} · {from.role}, {from.territory}
                    </div>
                    {letterText(letter, state).map((paragraph) => (
                      <p key={paragraph} style={{ margin: '0.4rem 0 0', fontSize: '0.9rem', color: 'var(--color-solar-bright)' }}>
                        {paragraph}
                      </p>
                    ))}
                    <p style={{ margin: '0.4rem 0 0', fontSize: '0.88rem', fontStyle: 'italic' }}>— {from.name}</p>
                  </div>
                </article>
              );
            })
          )}
        </div>
      )}

      {tab === 'badges' && (
        <div role="tabpanel" aria-label="Badges" className="badge-grid">
          {BADGES.map((badge) => {
            const earned = state.badges.includes(badge.id);
            return (
              <div key={badge.id} className={`badge-card ${earned ? '' : 'locked'}`}>
                <img src={badge.iconPath} alt={badge.name} className="badge-icon" width={76} height={76} />
                <span className={`status-chip ${earned ? 'ok' : 'neutral'}`}>
                  {earned ? '★ EARNED' : 'LOCKED'}
                </span>
                <h3 style={{ fontSize: '1.02rem' }}>{badge.name}</h3>
                <p style={{ margin: 0, fontSize: '0.84rem', color: 'var(--color-stardust)' }}>
                  {earned ? badge.description : badge.criteria}
                </p>
              </div>
            );
          })}
        </div>
      )}
    </ModalFrame>
  );
};
