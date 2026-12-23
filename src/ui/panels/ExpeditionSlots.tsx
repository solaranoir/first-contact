import React, { useState } from 'react';
import { MISSION_STEP_MAP, mapFor } from '../../content/index.ts';
import { missionStep } from '../../domain/index.ts';
import { EXPEDITION_NAME_MAX, slotHoldsSave, slotNumber, type SaveSlotId, type SlotSummary } from '../../persistence/saveSlots.ts';

function savedAtLabel(iso: string): string {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? '' : date.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
}

interface ExpeditionSlotsProps {
  slots: readonly SlotSummary[];
  activeSlot: SaveSlotId;
  onPlay: (slot: SaveSlotId) => void;
  onNew: (slot: SaveSlotId) => void;
  onRename?: (slot: SaveSlotId, name: string) => { ok: boolean; text: string };
  onDelete?: (slot: SaveSlotId) => { ok: boolean; text: string };
}

/**
 * GUG-014: the expedition slots on the title screen. Each slot is independent: play it, start a
 * new expedition in an empty one, rename it, or delete it (with confirmation).
 */
export const ExpeditionSlots: React.FC<ExpeditionSlotsProps> = ({ slots, activeSlot, onPlay, onNew, onRename, onDelete }) => {
  const [renaming, setRenaming] = useState<SaveSlotId | null>(null);
  const [draftName, setDraftName] = useState('');
  const [confirmDelete, setConfirmDelete] = useState<SaveSlotId | null>(null);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  return (
    <section className="instrument-box" aria-labelledby="expedition-slots-heading" data-testid="expedition-slots">
      <h2 id="expedition-slots-heading" style={{ fontSize: '1rem', marginBottom: '0.6rem', color: 'var(--color-solar-bright)' }}>
        Expeditions
      </h2>
      {message && (
        <div className={`feedback-note ${message.ok ? 'hint' : 'error'}`} role="status" style={{ marginBottom: '0.6rem' }}>
          {message.text}
        </div>
      )}
      <ul className="card-list" style={{ listStyle: 'none', margin: 0, padding: 0 }}>
        {slots.map(({ slot, status, name }) => {
          const n = slotNumber(slot);
          const readable = status.status === 'ok' || status.status === 'recovered';
          const isActive = slot === activeSlot;
          return (
            <li key={slot} className="item-card" data-testid={`slot-${slot}`} style={{ padding: '0.6rem 0.8rem', display: 'block' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.5rem', flexWrap: 'wrap' }}>
                <div>
                  <strong data-testid={`slot-name-${slot}`}>
                    Slot {n} · {readable ? name : status.status === 'empty' ? 'Empty' : status.status === 'newer_version' ? 'Newer version save' : status.status === 'corrupt' ? 'Damaged save' : 'Unavailable'}
                  </strong>
                  {isActive && readable && (
                    <span className="status-chip neutral" style={{ marginLeft: '0.5rem' }}>
                      LAST PLAYED
                    </span>
                  )}
                  {readable && (
                    <div style={{ fontSize: '0.82rem', color: 'var(--color-stardust)' }}>
                      {mapFor(status.envelope.state.location).name} ·{' '}
                      {MISSION_STEP_MAP[missionStep(status.envelope.state)]?.title ?? missionStep(status.envelope.state)}
                      {savedAtLabel(status.envelope.savedAt) && ` · Saved ${savedAtLabel(status.envelope.savedAt)}`}
                    </div>
                  )}
                  {status.status === 'newer_version' && (
                    <div style={{ fontSize: '0.82rem', color: 'var(--color-stardust)' }}>
                      Written by a newer version of the game (schema v{status.detectedVersion}). It is left untouched.
                    </div>
                  )}
                  {status.status === 'corrupt' && (
                    <div style={{ fontSize: '0.82rem', color: 'var(--color-stardust)' }}>This save could not be read and has no usable backup.</div>
                  )}
                </div>

                {renaming !== slot && confirmDelete !== slot && (
                  <div className="step-controls-row" style={{ gap: '0.4rem' }}>
                    {readable && (
                      <button type="button" className="btn btn-solar" data-testid={`slot-play-${slot}`} onClick={() => onPlay(slot)} aria-label={`Play slot ${n}: ${name ?? ''}`}>
                        Play
                      </button>
                    )}
                    {status.status === 'empty' && (
                      <button type="button" className="btn btn-primary" data-testid={`slot-new-${slot}`} onClick={() => onNew(slot)} aria-label={`New expedition in slot ${n}`}>
                        New Expedition
                      </button>
                    )}
                    {readable && onRename && (
                      <button
                        type="button"
                        className="btn btn-secondary"
                        data-testid={`slot-rename-${slot}`}
                        aria-label={`Rename slot ${n}`}
                        onClick={() => {
                          setMessage(null);
                          setConfirmDelete(null);
                          setDraftName(status.envelope.name ?? '');
                          setRenaming(slot);
                        }}
                      >
                        Rename
                      </button>
                    )}
                    {slotHoldsSave(status) && onDelete && (
                      <button
                        type="button"
                        className="btn btn-secondary"
                        data-testid={`slot-delete-${slot}`}
                        aria-label={`Delete slot ${n}`}
                        onClick={() => {
                          setMessage(null);
                          setRenaming(null);
                          setConfirmDelete(slot);
                        }}
                      >
                        Delete
                      </button>
                    )}
                  </div>
                )}
              </div>

              {renaming === slot && onRename && (
                <form
                  className="step-controls-row"
                  style={{ marginTop: '0.5rem', gap: '0.4rem' }}
                  onSubmit={(e) => {
                    e.preventDefault();
                    setMessage(onRename(slot, draftName));
                    setRenaming(null);
                  }}
                >
                  <label htmlFor={`rename-${slot}`} className="field-label" style={{ alignSelf: 'center' }}>
                    Name
                  </label>
                  <input
                    id={`rename-${slot}`}
                    data-testid={`slot-rename-input-${slot}`}
                    className="field-input"
                    type="text"
                    maxLength={EXPEDITION_NAME_MAX}
                    placeholder={readable ? `${status.envelope.state.playerName} & ${status.envelope.state.dogName}` : ''}
                    value={draftName}
                    onChange={(e) => setDraftName(e.target.value)}
                    autoFocus
                  />
                  <button type="submit" className="btn btn-primary" data-testid={`slot-rename-save-${slot}`}>
                    Save Name
                  </button>
                  <button type="button" className="btn btn-secondary" onClick={() => setRenaming(null)}>
                    Cancel
                  </button>
                </form>
              )}

              {confirmDelete === slot && onDelete && (
                <div role="alertdialog" aria-labelledby={`delete-${slot}-title`} style={{ marginTop: '0.5rem' }}>
                  <p id={`delete-${slot}-title`} style={{ margin: '0 0 0.4rem', fontSize: '0.86rem' }}>
                    Delete the expedition in slot {n}? Its save and backup are removed from this browser, and this can’t be undone.
                  </p>
                  <div className="step-controls-row" style={{ gap: '0.4rem' }}>
                    <button
                      type="button"
                      className="btn btn-primary"
                      data-testid={`slot-delete-confirm-${slot}`}
                      onClick={() => {
                        setMessage(onDelete(slot));
                        setConfirmDelete(null);
                      }}
                    >
                      Delete Expedition
                    </button>
                    <button type="button" className="btn btn-secondary" onClick={() => setConfirmDelete(null)}>
                      Keep It
                    </button>
                  </div>
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
};
