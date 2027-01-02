import React, { useState } from 'react';
import {
  BADGES,
  DISCOVERIES,
  MISSION_STEPS,
  MISSION_TITLE,
  CORRESPONDENTS,
  letterText,
  receivedLetters,
  BROADCAST_BY_ID,
  broadcastText,
  onAirBroadcasts,
  reachedStoryPanels,
  COLLECTIBLE_DISPLAY,
  PATCHES,
  POSTCARDS,
  POSTCARD_BACK_ID,
  STAMPS,
  isEarned,
  type Collectible,
} from '../../content/index.ts';
import { COLLECTIBLE_URLS } from '../collectibleUrls.ts';
import { StoryPanelFigure } from '../StoryPanelView.tsx';
import { STATIONS } from '../../content/stations.ts';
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
  /** GUG-077: broadcasts heard in this journey (oldest first), and this session's unread ones. */
  heardBroadcasts?: readonly string[];
  unreadBroadcasts?: readonly string[];
  onReadBroadcasts?: () => void;
  /** GUG-054: still story art under reduced motion. */
  reducedMotion?: boolean;
}

type JournalTab = 'mission' | 'discoveries' | 'letters' | 'broadcasts' | 'story' | 'badges' | 'collection';

export const JournalPanel: React.FC<JournalPanelProps> = ({
  state,
  onClose,
  unreadLetters = [],
  onReadLetters,
  heardBroadcasts = [],
  unreadBroadcasts = [],
  onReadBroadcasts,
  reducedMotion = false,
}) => {
  const [tab, setTab] = useState<JournalTab>('mission');
  const [seenUnread] = useState<readonly string[]>(unreadLetters);
  const letters = receivedLetters(state).reverse();
  // Newest first.
  const storyPanels = [...reachedStoryPanels(state)].reverse();
  const [seenUnreadBroadcasts] = useState<readonly string[]>(unreadBroadcasts);
  // Newest first; only broadcasts this build knows (a renamed id is skipped, not shown blank).
  const broadcasts = [...heardBroadcasts].reverse().flatMap((id) => {
    const b = BROADCAST_BY_ID.get(id);
    return b ? [b] : [];
  });
  const stillOnAir = onAirBroadcasts(state).filter((b) => !heardBroadcasts.includes(b.id)).length;
  const openBroadcasts = () => {
    setTab('broadcasts');
    onReadBroadcasts?.();
  };
  const openLetters = () => {
    setTab('letters');
    onReadLetters?.();
  };

  const step = missionStep(state);
  const currentIdx = stepIndex(step);
  const collectionTotal = PATCHES.length + STAMPS.length + POSTCARDS.length;
  const collectionCount = [...PATCHES, ...STAMPS, ...POSTCARDS].filter((c) => isEarned(c, state)).length;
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
          aria-selected={tab === 'story'}
          className="tab-btn"
          data-testid="journal-tab-story"
          onClick={() => setTab('story')}
        >
          Story ({storyPanels.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'broadcasts'}
          className="tab-btn"
          data-testid="journal-tab-broadcasts"
          onClick={openBroadcasts}
        >
          Broadcasts ({broadcasts.length}){unreadBroadcasts.length > 0 ? ` · ${unreadBroadcasts.length} new` : ''}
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
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'collection'}
          className="tab-btn"
          data-testid="journal-tab-collection"
          onClick={() => setTab('collection')}
        >
          Collection ({collectionCount}/{collectionTotal})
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

      {/* GUG-077: broadcasts heard on the ranch radio's stations, newest first, with transcripts. */}
      {tab === 'broadcasts' && (
        <div role="tabpanel" aria-label="Broadcasts" className="card-list" data-testid="journal-broadcasts">
          <div className="feedback-note" data-testid="broadcasts-hint">
            {stillOnAir > 0
              ? `${stillOnAir} more ${stillOnAir === 1 ? 'broadcast is' : 'broadcasts are'} on air now. Choose a station in Pause and listen at the ranch.`
              : 'Nothing new on air right now. Stations change what they carry as your journey goes on.'}
          </div>
          {broadcasts.map((b) => (
            <article key={b.id} className="item-card" data-testid={`broadcast-${b.id}`} aria-labelledby={`broadcast-${b.id}-title`}>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                  <strong id={`broadcast-${b.id}-title`}>{b.title}</strong>
                  <span className="status-chip neutral">{STATIONS[b.station].name}</span>
                  {seenUnreadBroadcasts.includes(b.id) && <span className="status-chip warn">NEW</span>}
                </div>
                <div className="broadcast-transcript" style={{ fontFamily: 'IBM Plex Mono, ui-monospace, monospace', fontSize: '0.86rem', marginTop: '0.35rem' }}>
                  {broadcastText(b, state).map((line) => (
                    <p key={line} style={{ margin: '0.2rem 0' }}>
                      {line}
                    </p>
                  ))}
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* GUG-054: every story moment reached, newest first, to revisit with its caption. */}
      {tab === 'story' && (
        <div role="tabpanel" aria-label="Story" className="card-list" data-testid="journal-story">
          {storyPanels.map((p) => (
            <article key={p.id} className="item-card" data-testid={`story-${p.id}`} aria-labelledby={`story-${p.id}-title`}>
              <div>
                <strong id={`story-${p.id}-title`}>{p.title}</strong>
                <StoryPanelFigure panel={p} names={state} reducedMotion={reducedMotion} compact />
              </div>
            </article>
          ))}
        </div>
      )}

      {tab === 'badges' && (
        <div role="tabpanel" aria-label="Badges" className="badge-grid">
          {BADGES.map((badge) => {
            const earned = state.badges.includes(badge.id);
            return (
              <div key={badge.id} className={`badge-card ${earned ? '' : 'locked'}`}>
                {/* GUG-055: the embroidered patch replaces the placeholder icon where there is one. */}
                <img src={COLLECTIBLE_URLS[`patch-${badge.id}`] ?? badge.iconPath} alt={badge.name} className="badge-icon" width={76} height={76} />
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

      {/* GUG-055: patches, discovery stamps and postcards earned so far. */}
      {tab === 'collection' && (
        <div role="tabpanel" aria-label="Collection" data-testid="journal-collection">
          <CollectionGroup title="Patches" items={PATCHES} state={state} />
          <CollectionGroup title="Stamps" items={STAMPS} state={state} />
          <CollectionGroup title="Postcards" items={POSTCARDS} state={state} />
        </div>
      )}
    </ModalFrame>
  );
};

/** One set: each earned piece shows its art and name; a locked one only says how it is earned. */
const CollectionGroup: React.FC<{ title: string; items: readonly Collectible[]; state: GameState }> = ({ title, items, state }) => {
  const earned = items.filter((c) => isEarned(c, state)).length;
  return (
    <section className="collection-group" aria-labelledby={`collection-${title}`}>
      <h3 id={`collection-${title}`} className="collection-heading">
        {title} ({earned}/{items.length})
      </h3>
      <ul className={`collection-grid collection-${items[0]?.kind}`}>
        {items.map((c) => (
          <li key={c.id}>
            <CollectibleCard item={c} earned={isEarned(c, state)} />
          </li>
        ))}
      </ul>
    </section>
  );
};

const CollectibleCard: React.FC<{ item: Collectible; earned: boolean }> = ({ item, earned }) => {
  const [flipped, setFlipped] = useState(false);
  const size = COLLECTIBLE_DISPLAY[item.kind];
  const box = { width: size.width, height: size.height };
  if (!earned) {
    return (
      <div className="collectible locked" data-testid={`collectible-${item.id}`} data-earned="false">
        <div className="collectible-slot" style={box} aria-hidden="true" />
        <span className="collectible-name">Not yet earned</span>
        <span className="collectible-hint">{item.hint}</span>
      </div>
    );
  }
  const showBack = item.kind === 'postcard' && flipped;
  const src = COLLECTIBLE_URLS[showBack ? POSTCARD_BACK_ID : item.id];
  return (
    <div className="collectible earned" data-testid={`collectible-${item.id}`} data-earned="true">
      <div className="collectible-art" style={box}>
        {src && <img src={src} alt={showBack ? `The back of the postcard: ${item.name}` : item.alt} width={size.width} height={size.height} />}
        {showBack && <span className="postcard-caption">{item.name}</span>}
      </div>
      <span className="collectible-name">{item.name}</span>
      {item.kind === 'postcard' && (
        <button type="button" className="btn btn-sm" aria-pressed={flipped} onClick={() => setFlipped((f) => !f)}>
          {flipped ? 'Show the picture' : 'Turn over'}
        </button>
      )}
    </div>
  );
};
