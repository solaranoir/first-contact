import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CARRIER_HZ, PULSE_CYCLE_S, ReceiverVoice } from '../audio/receiver.ts';
import { SoundAdapter } from '../audio/soundAdapter.ts';
import { RADIO_TARGET_HZ, createInitialState, evaluateRadioSignal, receiverMix, type ReceiverMix } from '../domain/index.ts';
import { RadioPanel } from '../ui/panels/RadioPanel.tsx';

/** GUG-072: receiver audio tied to the simulated receiver, with a visual equivalent. */

afterEach(() => cleanup());

describe('GUG-072 receiver mix', () => {
  it('thins the static and raises the tone as the dial reaches the beacon', () => {
    const far = receiverMix(evaluateRadioSignal(7_108_000));
    const near = receiverMix(evaluateRadioSignal(RADIO_TARGET_HZ));
    expect(far.carrier).toBe(0);
    expect(far.pattern).toBeNull();
    expect(near.pattern).toBe('three-pulse');
    expect(near.carrier).toBeGreaterThan(0.8);
    expect(near.static).toBeLessThan(far.static);
  });

  it('gives each decoy carrier its own pattern', () => {
    expect(receiverMix(evaluateRadioSignal(7_104_500)).pattern).toBe('steady');
    expect(receiverMix(evaluateRadioSignal(7_121_000)).pattern).toBe('warble');
  });

  it('buries the beacon at gain 1 and overloads at gain 5, as the readout says', () => {
    const low = receiverMix(evaluateRadioSignal(RADIO_TARGET_HZ, undefined, 1));
    const normal = receiverMix(evaluateRadioSignal(RADIO_TARGET_HZ, undefined, 3));
    const high = receiverMix(evaluateRadioSignal(RADIO_TARGET_HZ, undefined, 5));
    expect(low.carrier).toBeLessThan(normal.carrier / 2);
    expect(low.overload).toBe(false);
    expect(high.overload).toBe(true);
    expect(normal.overload).toBe(false);
  });

  it('plays only static outside the band', () => {
    expect(receiverMix(evaluateRadioSignal(7_200_000))).toMatchObject({ carrier: 0, pattern: null });
  });
});

class Param {
  value = 0;
  setValueAtTime(v: number) { this.value = v; }
  linearRampToValueAtTime(v: number) { this.value = v; }
  exponentialRampToValueAtTime(v: number) { this.value = v; }
  setTargetAtTime(v: number) { this.value = v; }
  cancelScheduledValues() {}
}
class Node {
  connect() {}
  disconnect() {}
}
class Source extends Node {
  frequency = new Param();
  buffer: unknown = null;
  loop = false;
  type = 'sine';
  stopped = false;
  onended: (() => void) | null = null;
  start() {}
  stop() { this.stopped = true; }
}
class Ctx {
  state: AudioContextState = 'running';
  currentTime = 0;
  sampleRate = 100;
  destination = new Node();
  createGain() { return Object.assign(new Node(), { gain: new Param() }); }
  createBiquadFilter() { return Object.assign(new Node(), { type: 'lowpass', frequency: new Param(), Q: new Param() }); }
  createWaveShaper() { return Object.assign(new Node(), { curve: null as unknown }); }
  createOscillator() { return new Source(); }
  createBufferSource() { return new Source(); }
  createBuffer(_: number, n: number) { return { getChannelData: () => new Float32Array(n) }; }
  resume() { return Promise.resolve(); }
  close() { return Promise.resolve(); }
}

describe('GUG-072 receiver voice', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  const mix = (over: Partial<ReceiverMix>): ReceiverMix => ({ static: 0.5, carrier: 0.5, pattern: null, overload: false, ...over });

  it('pulses in threes only for the beacon, and stops cleanly', () => {
    const voice = new ReceiverVoice(new Ctx() as unknown as BaseAudioContext, new Node() as unknown as AudioNode, { track: () => {} });
    voice.update(mix({ pattern: 'steady' }));
    expect(voice.pulsing).toBe(false);
    voice.update(mix({ pattern: 'three-pulse' }));
    expect(voice.pulsing).toBe(true);
    vi.advanceTimersByTime(PULSE_CYCLE_S * 3000);
    voice.update(mix({ pattern: 'warble' }));
    expect(voice.pulsing).toBe(false);
    voice.update(mix({ pattern: 'three-pulse' }));
    voice.stop();
    expect(voice.pulsing).toBe(false);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('uses a distinct pitch for each carrier', () => {
    expect(new Set(Object.values(CARRIER_HZ)).size).toBe(3);
  });
});

describe('GUG-072 adapter', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('remembers an open receiver until unlock, then sounds it; closing stops it', () => {
    vi.stubGlobal('AudioContext', Ctx);
    const audio = new SoundAdapter();
    const m: ReceiverMix = { static: 0.9, carrier: 0, pattern: null, overload: false };
    audio.openReceiver(m);
    expect(audio.getDiagnostics().receiver).toEqual({ open: true, sounding: false, mix: m });
    audio.unlock();
    expect(audio.getDiagnostics().receiver.sounding).toBe(true);
    audio.closeReceiver();
    expect(audio.getDiagnostics().receiver).toEqual({ open: false, sounding: false, mix: null });
    audio.dispose();
  });
});

describe('GUG-072 radio panel', () => {
  it('opens the speaker, follows the gain and closes it, and shows what it plays in words', () => {
    const audio = { open: vi.fn(), update: vi.fn(), close: vi.fn() };
    const state = { ...createInitialState(), radioIdentified: true };
    const { unmount } = render(
      <RadioPanel state={state} reducedMotion onIdentify={vi.fn()} onStepSound={vi.fn()} onClose={vi.fn()} receiverAudio={audio} />,
    );
    expect(audio.open).toHaveBeenCalledTimes(1);
    expect(audio.open.mock.calls[0]![0]).toMatchObject({ pattern: 'three-pulse' });
    expect(screen.getByTestId('radio-speaker').textContent).toMatch(/light static · tone pulsing in threes/);
    for (let i = 0; i < 2; i += 1) fireEvent.click(screen.getByTestId('radio-gain-up'));
    expect(audio.update).toHaveBeenLastCalledWith(expect.objectContaining({ overload: true }));
    expect(screen.getByTestId('radio-speaker').textContent).toMatch(/overloaded, distorted/);
    unmount();
    expect(audio.close).toHaveBeenCalledTimes(1);
  });
});
