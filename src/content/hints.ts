/**
 * GUG-018: escalating, player-requested hints for the First Contact puzzles.
 *
 * Every ladder runs from a nudge, to the method, to the answer. Nothing here is shown until the
 * player asks, and each tier is revealed one at a time (see `ui/HintLadder.tsx`). The answer is
 * always the last tier, so a player who wants it can always get it. That is the accessible fallback.
 */
export interface PuzzleHintLadder {
  /** Heading shown above the revealed tiers, e.g. "Tuning Hints". */
  readonly title: string;
  readonly tiers: readonly string[];
}

/** Radio tuning (beat 2). The middle tier is replaced at runtime with the dial's live direction. */
export const RADIO_HINTS: PuzzleHintLadder = {
  title: 'Tuning Hints',
  tiers: [
    'Sweep the dial and watch Signal Strength and the Signal Readout. More than one carrier is out there: the distress beacon is the one that pulses in threes on the spectrum and waterfall, and it reads strongest.',
    'A lock needs at least 85% strength within ±200 Hz of the beacon, with the gain between 2 and 4 (the default, 3, is fine). Use the 100 Hz steps to fine-tune once the readout turns strong.',
    'The beacon is at 7.1130 MHz (7,113,000 Hz).',
  ],
};

/** Power junction (beat 7). */
export const POWER_HINTS: PuzzleHintLadder = {
  title: 'Engineering Hints',
  tiers: [
    'The breaker will not hold until the circuit is whole. Check each faulted part on the schematic.',
    'Two parts are damaged: the fuse and the feeder cable. The cable comes from the Salvage Crate in the west storage bay. Invalid attempts never waste your supplies.',
    'Replace the Blown Fuse and the Severed Cable, then press Close Breaker Switch.',
  ],
};

/** Relay rack (beat 8). */
export const RELAY_HINTS: PuzzleHintLadder = {
  title: 'Relay Hints',
  tiers: [
    'Inspect every channel before routing: each inspection reads out its state.',
    'One channel is an open circuit and one is swamped with noise. Route only through the channel that is neither.',
    'Channel A is open and Channel C is noisy. Select Channel B and confirm.',
  ],
};

/** Recording fragments (beat 9). */
export const DECODE_HINTS: PuzzleHintLadder = {
  title: 'Decoding Hints',
  tiers: [
    'Each fragment carries a timestamp. The broadcast plays from start to finish.',
    'Put the earliest timestamp at the top and the latest at the bottom.',
    'The order is FRAG-01, FRAG-02, FRAG-03: “Meridian control...”, then “The signal is not coming...”, then “Something beyond the line is answering.”',
  ],
};
