import React, { useRef } from 'react';
import { STORY_ART_DISPLAY_WIDTH, STORY_ART_SIZE, storyText, type StoryPanel } from '../content/storyPanels.ts';
import { ModalFrame } from './ModalFrame.tsx';
import { storyArtUrl } from './storyArtUrls.ts';

interface Names {
  playerName: string;
  dogName: string;
}

/**
 * GUG-054: one story panel, the picture with its caption. The caption is always shown, so the
 * moment reads in full without the picture; `alt` describes the picture. Without art the panel
 * is its caption alone. A slow drift across the picture, off under reduced motion.
 */
export const StoryPanelFigure: React.FC<{
  panel: StoryPanel;
  names: Names;
  reducedMotion: boolean;
  /** Thumbnails in the Journal: smaller, still, title shown by the caller. */
  compact?: boolean;
}> = ({ panel, names, reducedMotion, compact = false }) => {
  const url = storyArtUrl(panel.id);
  return (
    <figure className={`story-figure${compact ? ' story-figure-compact' : ''}`} data-testid={`story-figure-${panel.id}`} data-has-art={url ? 'true' : 'false'}>
      {url && (
        <div className="story-art-frame" style={{ maxWidth: compact ? 260 : STORY_ART_DISPLAY_WIDTH }}>
          <img
            src={url}
            width={STORY_ART_SIZE.width}
            height={STORY_ART_SIZE.height}
            alt={storyText(panel.alt, names)}
            className={`story-art${reducedMotion || compact ? '' : ' story-art-drift'}`}
            loading={compact ? 'lazy' : 'eager'}
            decoding="async"
            data-testid={`story-art-${panel.id}`}
          />
        </div>
      )}
      <figcaption className="story-caption" data-testid={`story-caption-${panel.id}`}>
        {storyText(panel.caption, names)}
      </figcaption>
    </figure>
  );
};

/** GUG-054: a story panel as its own moment: pauses the world, Continue or Esc returns. */
export const StoryPanelDialog: React.FC<{
  panel: StoryPanel;
  names: Names;
  reducedMotion: boolean;
  onClose: () => void;
  /** "2 of 3" when several moments are waiting. */
  queueLabel?: string;
}> = ({ panel, names, reducedMotion, onClose, queueLabel }) => {
  const continueRef = useRef<HTMLButtonElement>(null);
  return (
    <ModalFrame
      title={panel.title}
      subtitle={queueLabel ? `Story · ${queueLabel}` : 'Story'}
      onClose={onClose}
      closeLabel="Continue"
      testId="story-panel"
      describedBy={`story-caption-${panel.id}`}
      initialFocusRef={continueRef}
      footer={
        <button ref={continueRef} type="button" className="btn btn-solar" onClick={onClose} data-testid="story-continue-btn">
          Continue
        </button>
      }
    >
      <StoryPanelFigure panel={panel} names={names} reducedMotion={reducedMotion} />
    </ModalFrame>
  );
};
