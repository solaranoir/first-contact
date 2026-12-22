import { soundAdapter } from '../../audio/soundAdapter.ts';
import { gameStore, type Command, type CommandResult } from '../../domain/index.ts';

/** Result shape the panels accept from a command handler. */
export type PanelResult = { ok: true } | { ok: false; reason: string };

/** Dispatch a command; a rejected command plays the error sound. */
export function dispatchWithFeedback(command: Command): CommandResult {
  const res = gameStore.dispatch(command);
  if (!res.ok) soundAdapter.play('error');
  return res;
}

export function dispatchForPanel(command: Command): PanelResult {
  const res = dispatchWithFeedback(command);
  return res.ok ? { ok: true } : { ok: false, reason: res.reason };
}
