import React, { useState } from 'react';
import { SURVEY_POSTS, SURVEY_POST_BY_ID } from '../../content/index.ts';
import { evaluateSurvey, type GameState } from '../../domain/index.ts';
import { ModalFrame } from '../ModalFrame.tsx';

interface SurveyPanelProps {
  state: GameState;
  activePostId: string | null;
  onSamplePost: (postId: string) => { ok: boolean; reason?: string };
  onClose: () => void;
}

export const SurveyPanel: React.FC<SurveyPanelProps> = ({
  state,
  activePostId,
  onSamplePost,
  onClose,
}) => {
  const [feedback, setFeedback] = useState<string | null>(null);
  const evaluation = evaluateSurvey(state.surveyPosts);
  const focusedPost = activePostId ? SURVEY_POST_BY_ID[activePostId] : null;
  const alreadySampledFocused = activePostId ? state.surveyPosts.includes(activePostId) : false;

  const handleSample = (postId: string) => {
    const res = onSamplePost(postId);
    if (res.ok) {
      setFeedback(
        'Bearing logged to your journal! Inspect all three canyon posts to pinpoint the signal source.',
      );
    } else {
      setFeedback(res.reason ?? 'Could not sample this survey post.');
    }
  };

  return (
    <ModalFrame
      title={focusedPost ? focusedPost.name : 'Redshift Canyon Survey Map'}
      subtitle={`7.1130 MHz Bearing Triangulation · ${evaluation.sampledCount} / ${evaluation.totalRequired} Sampled`}
      onClose={onClose}
      testId="survey-panel"
      footer={
        <>
          {focusedPost && (
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => handleSample(focusedPost.id)}
              data-testid={`sample-${focusedPost.id}`}
            >
              {alreadySampledFocused ? 'Bearing Already Logged' : `Record ${focusedPost.name} Sample`}
            </button>
          )}
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            Close Survey
          </button>
        </>
      }
    >
      {/* Visual canyon bearing overlay */}
      <svg
        viewBox="0 0 560 180"
        className="sector-map-svg"
        role="img"
        aria-label={`Canyon survey map showing ${evaluation.sampledCount} of 3 survey posts sampled`}
      >
        <rect width="560" height="180" fill="#231614" />
        {/* Bearing rays from sampled posts toward northeast observatory shelf */}
        {SURVEY_POSTS.map((post) => {
          const sampled = state.surveyPosts.includes(post.id);
          const x = (post.mapCoord.xPct / 100) * 560;
          const y = (post.mapCoord.yPct / 100) * 180;
          return (
            <g key={post.id}>
              {sampled && (
                <line
                  x1={x}
                  y1={y}
                  x2={455}
                  y2={42}
                  stroke="#D6A050"
                  strokeWidth="2"
                  strokeDasharray="5 4"
                />
              )}
              <circle
                cx={x}
                cy={y}
                r="8"
                fill={sampled ? '#929F87' : '#AD5035'}
                stroke="#EADCC3"
                strokeWidth="2"
              />
              <text x={x + 12} y={y + 4} fill="#EADCC3" fontSize="11" fontFamily="sans-serif">
                {post.name}
              </text>
            </g>
          );
        })}

        {/* Observatory source marker once all 3 sampled */}
        {evaluation.allSampled && (
          <g>
            <circle cx={455} cy={42} r="14" fill="rgba(214,160,80,0.28)" stroke="#D6A050" strokeWidth="2" />
            <circle cx={455} cy={42} r="5" fill="#D6A050" />
            <text x={455} y={70} textAnchor="middle" style={{ fill: 'var(--status-warn-text)' }} fontSize="11" fontWeight="bold">
              SOURCE LOCATED: NE RIDGE
            </text>
          </g>
        )}
      </svg>

      {evaluation.allSampled ? (
        <div className="feedback-note success" role="status" data-testid="survey-source-located">
          <strong>Source Located — Signal Wrangler Badge Awarded!</strong> All three bearings
          converge on the northeast sandstone shelf. Walk to the <strong>Buried Conduit Mound</strong>{' '}
          and ask {state.dogName} to investigate the cable.
        </div>
      ) : (
        <div className="feedback-note hint" role="status">
          {evaluation.statusText} Sample each marked post in Redshift Badlands to reveal the source.
        </div>
      )}

      {feedback && (
        <div className="feedback-note success" role="status">
          {feedback}
        </div>
      )}

      <div className="card-list">
        {SURVEY_POSTS.map((post) => {
          const sampled = state.surveyPosts.includes(post.id);
          return (
            <div key={post.id} className="item-card">
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                  <strong>{post.name}</strong>
                  <span style={{ fontSize: '0.76rem', fontFamily: 'var(--font-mono)', color: 'var(--text-muted-on-dark)' }}>
                    {post.sectorLabel}
                  </span>
                  <span className={`status-chip ${sampled ? 'ok' : 'warn'}`}>
                    {sampled ? `✓ BEARING ${post.bearing}` : 'UNSAMPLED'}
                  </span>
                </div>
                {sampled ? (
                  <>
                    <p style={{ margin: '0.3rem 0 0', fontSize: '0.86rem' }}>{post.signalNote}</p>
                    <p style={{ margin: '0.2rem 0 0', fontSize: '0.84rem', color: 'var(--color-solar-bright)' }}>
                      Clue: {post.clue}
                    </p>
                  </>
                ) : (
                  <p style={{ margin: '0.3rem 0 0', fontSize: '0.84rem', color: 'var(--text-muted-on-dark)' }}>
                    Approach this post in the canyon and sample its 7.113 MHz carrier reading.
                  </p>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </ModalFrame>
  );
};
