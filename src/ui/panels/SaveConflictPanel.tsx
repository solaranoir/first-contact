import React from 'react';
import { ModalFrame } from '../ModalFrame.tsx';

interface SaveConflictPanelProps {
  /** Discard this tab's unsaved progress and load the newer save. */
  onLoadLatest: () => void;
  /** Overwrite the other tab's save with this tab's progress. */
  onKeepThisTab: () => void;
  /** Decide later: keep playing with autosave paused. */
  onClose: () => void;
}

/** GUG-012: shown when another tab or window saved over this session's save. */
export const SaveConflictPanel: React.FC<SaveConflictPanelProps> = ({ onLoadLatest, onKeepThisTab, onClose }) => (
  <ModalFrame
    title="Saved in another tab"
    subtitle="Autosave is paused here"
    onClose={onClose}
    closeLabel="Decide later"
    testId="save-conflict-panel"
    footer={
      <>
        <button type="button" className="btn btn-primary" onClick={onLoadLatest} data-testid="save-conflict-load">
          Load Newer Save
        </button>
        <button type="button" className="btn btn-secondary" onClick={onKeepThisTab} data-testid="save-conflict-keep">
          Keep This Tab’s Progress
        </button>
      </>
    }
  >
    <div className="instrument-box">
      <p style={{ margin: 0, lineHeight: 1.6 }}>
        This expedition was saved from another tab or window after this one last saved. To protect that progress,
        this tab has stopped saving.
      </p>
      <ul style={{ margin: '0.75rem 0 0', paddingLeft: '1.2rem', lineHeight: 1.6 }}>
        <li>
          <strong>Load Newer Save</strong> switches this tab to the other tab’s progress. Anything done here since the
          last save is lost.
        </li>
        <li>
          <strong>Keep This Tab’s Progress</strong> saves this tab’s progress over the other one and turns autosave
          back on.
        </li>
        <li>
          <strong>Decide later</strong> keeps playing without saving. You can choose from Pause at any time.
        </li>
      </ul>
    </div>
  </ModalFrame>
);
