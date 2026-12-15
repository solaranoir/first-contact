import type { PowerState, RelayChannel } from '../schemas.ts';

export interface PowerEvaluation {
  fuseInstalled: boolean;
  cableInstalled: boolean;
  switchClosed: boolean;
  powered: boolean;
  faults: string[];
  statusLabel: string;
  summary: string;
}

export function isPowerRestored(power: PowerState): boolean {
  return power.fuseInstalled && power.cableInstalled && power.switchClosed;
}

export function evaluatePowerCircuit(power: PowerState): PowerEvaluation {
  const faults: string[] = [];
  if (!power.fuseInstalled) {
    faults.push('Main 30A cartridge fuse is blown (requires Spare Fuse + Repair Kit).');
  }
  if (!power.cableInstalled) {
    faults.push('Feeder cable to observatory bus is severed (requires Replacement Cable + Repair Kit).');
  }
  if (!power.switchClosed) {
    faults.push('Main breaker switch is currently OPEN.');
  }

  const powered = isPowerRestored(power);
  let statusLabel: string;
  let summary: string;

  if (powered) {
    statusLabel = 'BUS ENERGIZED — NOMINAL';
    summary = 'Battery → Fuse → Switch → Observatory Bus circuit is complete and delivering steady voltage.';
  } else if (power.fuseInstalled && power.cableInstalled && !power.switchClosed) {
    statusLabel = 'READY TO ENERGIZE';
    summary = 'All hardware faults repaired. Close the main breaker switch to power the observatory console.';
  } else {
    statusLabel = 'CIRCUIT FAULT — OFFLINE';
    summary = 'Repair the hardware faults on the line before closing the main breaker switch.';
  }

  return {
    fuseInstalled: power.fuseInstalled,
    cableInstalled: power.cableInstalled,
    switchClosed: power.switchClosed,
    powered,
    faults,
    statusLabel,
    summary,
  };
}

export interface RelayChannelInspection {
  channel: RelayChannel;
  healthy: boolean;
  statusCode: 'open-circuit' | 'healthy' | 'noisy';
  statusLabel: string;
  diagnostic: string;
}

export const RELAY_CHANNELS: Record<RelayChannel, RelayChannelInspection> = {
  A: {
    channel: 'A',
    healthy: false,
    statusCode: 'open-circuit',
    statusLabel: 'OPEN CIRCUIT',
    diagnostic: 'Continuity test failed: fractured copper trace along relay bus A. Zero signal throughput.',
  },
  B: {
    channel: 'B',
    healthy: true,
    statusCode: 'healthy',
    statusLabel: 'HEALTHY',
    diagnostic: 'Impedance nominal, low noise floor (-94 dBm). Clean path for observatory signal routing.',
  },
  C: {
    channel: 'C',
    healthy: false,
    statusCode: 'noisy',
    statusLabel: 'NOISY / DEGRADED',
    diagnostic: 'Severe harmonic interference from failing filter capacitors. Telemetry unreadable.',
  },
};

export function evaluateRelaySelection(channel: RelayChannel): {
  ok: boolean;
  inspection: RelayChannelInspection;
  reason?: string;
} {
  const inspection = RELAY_CHANNELS[channel];
  if (inspection.healthy) {
    return { ok: true, inspection };
  }
  return {
    ok: false,
    inspection,
    reason:
      channel === 'A'
        ? 'Channel A is an open circuit and carries no signal. Inspect the diagnostics and choose a healthy channel.'
        : 'Channel C is swamped with harmonic noise. Choose the clean channel to preserve the recording.',
  };
}

export interface RecordingFragment {
  id: number;
  code: string;
  timestamp: string;
  text: string;
}

export const CANONICAL_RECORDING_FRAGMENTS: readonly RecordingFragment[] = [
  {
    id: 1,
    code: 'FRAG-01',
    timestamp: 'T+00:00',
    text: 'Meridian control, this is Redshift Observatory.',
  },
  {
    id: 2,
    code: 'FRAG-02',
    timestamp: 'T+00:14',
    text: 'The signal is not coming from our transmitter.',
  },
  {
    id: 3,
    code: 'FRAG-03',
    timestamp: 'T+00:29',
    text: 'Something beyond the line is answering.',
  },
] as const;

export function evaluateRecordingOrder(order: readonly number[]): {
  ok: boolean;
  reason?: string;
} {
  if (order.length !== 3) {
    return {
      ok: false,
      reason: 'All three numbered recording fragments must be placed in sequence.',
    };
  }
  const unique = new Set(order);
  if (unique.size !== 3 || !unique.has(1) || !unique.has(2) || !unique.has(3)) {
    return {
      ok: false,
      reason: 'Sequence must contain fragments 1, 2, and 3 exactly once.',
    };
  }
  if (order[0] === 1 && order[1] === 2 && order[2] === 3) {
    return { ok: true };
  }
  return {
    ok: false,
    reason:
      'Tape cadence is out of order. Check each fragment’s call-and-response phrasing and timestamp index (1 → 2 → 3).',
  };
}
