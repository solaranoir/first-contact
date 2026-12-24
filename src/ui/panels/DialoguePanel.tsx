import React, { useId, useRef, useState } from 'react';
import type { DialogueLine, DialoguePayload } from '../../content/index.ts';
import type { Appearance } from '../../domain/index.ts';
import { ModalFrame } from '../ModalFrame.tsx';
import { Portrait } from '../Portrait.tsx';

interface DialoguePanelProps {
  dialogue: DialoguePayload;
  /** Conversations seen earlier this session, oldest first (GUG-063). */
  earlier?: readonly DialoguePayload[];
  playerName: string;
  dogName: string;
  appearance: Appearance;
  onAction: (actionKind: DialoguePayload['actionKind']) => void;
  onClose: () => void;
}

interface Voices {
  playerName: string;
  dogName: string;
  appearance: Appearance;
}

/**
 * One line. The player's speech sits in a bubble beside her portrait; what she or Scout does sits
 * beside the portrait without one; narration stands alone. Every portrait line names who it is,
 * so the portrait itself is decorative (GUG-050).
 */
const DialogueBeat: React.FC<{ line: DialogueLine; voices: Voices; compact?: boolean }> = ({ line, voices, compact }) => {
  if (line.kind === 'narration') {
    return (
      <li className="dialogue-beat dialogue-beat--narration">
        <p className="dialogue-narration">{line.text}</p>
      </li>
    );
  }
  const name = line.who === 'player' ? voices.playerName : voices.dogName;
  const portrait =
    line.who === 'player' ? (
      <Portrait name={name} character="cowgirl" expression={line.expression} appearance={voices.appearance} />
    ) : (
      <Portrait name={name} character="scout" expression={line.expression} />
    );
  return (
    <li
      className={`dialogue-beat dialogue-beat--${line.kind}${compact ? ' dialogue-beat--compact' : ''}`}
      data-who={line.who}
      data-kind={line.kind}
    >
      {portrait}
      <div className={line.kind === 'speech' ? 'dialogue-bubble' : 'dialogue-action'}>
        <span className="dialogue-who">{name}</span>
        <p>{line.text}</p>
      </div>
    </li>
  );
};

export const DialoguePanel: React.FC<DialoguePanelProps> = ({
  dialogue,
  earlier = [],
  playerName,
  dogName,
  appearance,
  onAction,
  onClose,
}) => {
  const threadId = useId();
  const historyId = useId();
  const actionRef = useRef<HTMLButtonElement>(null);
  const [historyOpen, setHistoryOpen] = useState(false);
  const voices: Voices = { playerName, dogName, appearance };
  // Newest first beneath the current conversation.
  const past = earlier.filter((d) => d !== dialogue).reverse();

  return (
    <ModalFrame
      title={dialogue.speaker}
      subtitle={dialogue.role}
      onClose={onClose}
      testId={`dialogue-${dialogue.id}`}
      describedBy={threadId}
      initialFocusRef={dialogue.actionLabel ? actionRef : undefined}
      footer={
        <>
          {dialogue.actionLabel && (
            <button
              ref={actionRef}
              type="button"
              className="btn btn-primary"
              onClick={() => onAction(dialogue.actionKind)}
              data-testid="dialogue-action-btn"
            >
              {dialogue.actionLabel}
            </button>
          )}
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            Close
          </button>
        </>
      }
    >
      <ol className="dialogue-thread" id={threadId} aria-label="Conversation" data-testid="dialogue-thread">
        {dialogue.lines.map((line, index) => (
          <DialogueBeat key={index} line={line} voices={voices} />
        ))}
      </ol>

      {past.length > 0 && (
        <div className="dialogue-history">
          <button
            type="button"
            className="btn btn-secondary btn-sm dialogue-history-toggle"
            aria-expanded={historyOpen}
            aria-controls={historyId}
            onClick={() => setHistoryOpen((open) => !open)}
            data-testid="dialogue-history-toggle"
          >
            {historyOpen ? 'Hide' : 'Show'} earlier conversations ({past.length})
          </button>
          <div id={historyId} hidden={!historyOpen} data-testid="dialogue-history">
            {past.map((entry, index) => (
              <section key={`${entry.id}-${index}`} className="dialogue-history-entry" aria-label={`${entry.speaker} · ${entry.role}`}>
                <h3 className="dialogue-history-title">
                  {entry.speaker} <span>· {entry.role}</span>
                </h3>
                <ol className="dialogue-thread">
                  {entry.lines.map((line, i) => (
                    <DialogueBeat key={i} line={line} voices={voices} compact />
                  ))}
                </ol>
              </section>
            ))}
          </div>
        </div>
      )}
    </ModalFrame>
  );
};
