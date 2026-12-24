import { useEffect, useState } from 'react';
import type { DialoguePayload } from '../../content/index.ts';
import type { ActiveModal } from '../modals/activeModal.ts';

/** GUG-063: how many earlier conversations the dialogue panel keeps. */
export const DIALOGUE_HISTORY_LIMIT = 12;

/**
 * Adds a conversation to the history, newest last, keeping at most the limit. Reopening the same
 * note with the same words doesn't add a copy; reopening it after its words changed does.
 */
export function appendDialogueHistory(
  history: readonly DialoguePayload[],
  entry: DialoguePayload,
  limit = DIALOGUE_HISTORY_LIMIT,
): readonly DialoguePayload[] {
  const sameWords = (a: DialoguePayload) =>
    a.id === entry.id && a.lines.length === entry.lines.length && a.lines.every((l, i) => l.text === entry.lines[i]?.text);
  const kept = history.filter((h) => !sameWords(h));
  return [...kept, entry].slice(-limit);
}

/**
 * The conversations seen this session, recorded as each dialogue opens. It lasts while the world
 * is on screen and is cleared on returning to the title; it is not saved.
 */
export function useDialogueHistory(modal: ActiveModal, playing: boolean): readonly DialoguePayload[] {
  const [history, setHistory] = useState<readonly DialoguePayload[]>([]);
  const payload = modal?.type === 'dialogue' ? modal.payload : null;

  useEffect(() => {
    if (payload) setHistory((h) => appendDialogueHistory(h, payload));
  }, [payload]);

  useEffect(() => {
    if (!playing) setHistory([]);
  }, [playing]);

  return history;
}
