import React from 'react';
import type { DialoguePayload } from '../../content/index.ts';
import { ModalFrame } from '../ModalFrame.tsx';

interface DialoguePanelProps {
  dialogue: DialoguePayload;
  onAction: (actionKind: DialoguePayload['actionKind']) => void;
  onClose: () => void;
}

export const DialoguePanel: React.FC<DialoguePanelProps> = ({ dialogue, onAction, onClose }) => {
  return (
    <ModalFrame
      title={dialogue.speaker}
      subtitle={dialogue.role}
      onClose={onClose}
      testId={`dialogue-${dialogue.id}`}
      footer={
        <>
          {dialogue.actionLabel && (
            <button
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
      <div className="instrument-box">
        {dialogue.lines.map((line, index) => (
          <p
            key={index}
            style={{
              margin: index === 0 ? 0 : '0.75rem 0 0',
              fontSize: index === 0 ? '1.02rem' : '0.94rem',
              lineHeight: 1.6,
            }}
          >
            {line}
          </p>
        ))}
      </div>
    </ModalFrame>
  );
};
