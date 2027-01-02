import type { SfxName } from '../../audio/soundAdapter.ts';
import type { Command, DomainEvent, GameState } from '../../domain/index.ts';

/** The player-facing reaction to one committed domain event. */
export interface EventFeedback {
  sound?: SfxName;
  notice?: string;
  /** Installing the antenna upgrade completes the mission and shows the ending. */
  openEnding?: boolean;
}

const titleCase = (id: string) => id.replace(/-/g, ' ');

export function feedbackForEvent(evt: DomainEvent, state: GameState): EventFeedback {
  switch (evt.type) {
    case 'MISSION_STARTED':
      return { sound: 'signalLock', notice: 'Mission logged: First Contact — The Last Broadcast.' };
    case 'SIGNAL_IDENTIFIED':
      return { sound: 'signalLock', notice: '7.1130 MHz distress beacon logged! Pack supplies at the Ranch Locker.' };
    case 'ITEM_COLLECTED':
      return { sound: 'collect', notice: `Collected ${titleCase(evt.itemId)} into your utility pack.` };
    case 'TRAVELED':
      // GUG-044: boarding and leaving the Wayfarer's cabin are steps, not flights.
      if (evt.to === 'wayfarer') return { sound: 'travel', notice: 'You step aboard the Wayfarer.' };
      if (evt.from === 'wayfarer') return { sound: 'travel', notice: 'You step off the Wayfarer onto the pad.' };
      return { sound: 'travel', notice: `Wayfarer landed safely at ${evt.to}.` };
    case 'POST_SAMPLED':
      return { sound: 'samplePost' };
    case 'CABLE_DISCOVERED':
      return { sound: 'dogCue', notice: `${state.dogName} uncovered the observatory conduit route!` };
    case 'POWER_PART_INSTALLED':
      // GUG-071: the fuse snaps home; the cable uncoils and clicks into its terminal.
      return { sound: evt.part === 'fuse' ? 'fuseSeat' : 'cableUncoil' };
    case 'POWER_SWITCH_CHANGED':
      // Restoring power has its own cue (POWER_RESTORED); otherwise the switch just clunks.
      return evt.powered ? {} : { sound: 'machinery' };
    case 'POWER_RESTORED':
      return { sound: 'powerSwitch', notice: 'Observatory bus energized! Diagnose the east Relay Rack next.' };
    case 'RELAY_SOLVED':
      return { sound: 'relaySuccess' };
    case 'RECORDING_DECODED':
    case 'DECISION_MADE':
      return { sound: 'signalLock' };
    case 'BADGE_AWARDED':
      return { sound: 'badge', notice: `Mission Patch Awarded: ${titleCase(evt.badgeId).toUpperCase()}!` };
    case 'UPGRADE_INSTALLED':
      return { sound: 'upgrade', openEnding: true };
    case 'PENNANT_CHANGED':
      return { sound: 'uiClick' };
    default:
      return {};
  }
}

/** Every committed command autosaves, except position checkpoints that changed nothing. */
export function shouldAutosave(command: Command, events: readonly DomainEvent[]): boolean {
  return command.type !== 'CHECKPOINT_POSITION' || events.length > 0;
}
