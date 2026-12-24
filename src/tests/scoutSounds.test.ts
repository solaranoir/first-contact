import { afterEach, describe, expect, it, vi } from 'vitest';
import { EXPRESSION_CUE, SCOUT_CUES, SCOUT_CUE_NAMES, reunionCue, scoutCueForDialogue } from '../audio/scout.ts';
import { SoundAdapter } from '../audio/soundAdapter.ts';
import { getGreenhouseDialogue, getRanchRadioIntroDialogue, type DialoguePayload } from '../content/dialogue.ts';
import { PORTRAIT_EXPRESSIONS } from '../content/assets/portraits.ts';
import { createInitialState } from '../domain/index.ts';
import { GameSettingsSchema } from '../persistence/settingsRepository.ts';

/** GUG-073: Scout's context-sensitive cues and their volume. */

class Param {
  value = 1;
  setValueAtTime(v: number) { this.value = v; }
  linearRampToValueAtTime(v: number) { this.value = v; }
  exponentialRampToValueAtTime(v: number) { this.value = v; }
  setTargetAtTime(v: number) { this.value = v; }
}
class Node {
  targets: unknown[] = [];
  connect(t: unknown) { this.targets.push(t); }
  disconnect() { this.targets = []; }
}
class Src extends Node {
  frequency = new Param();
  buffer: unknown = null;
  type = 'sine';
  onended: (() => void) | null = null;
  start() {}
  stop() {}
  addEventListener() {}
}
class Gain extends Node { gain = new Param(); }
class Ctx {
  state: AudioContextState = 'running';
  currentTime = 0;
  sampleRate = 100;
  destination = new Node();
  gains: Gain[] = [];
  createGain() { const g = new Gain(); this.gains.push(g); return g; }
  createBiquadFilter() { return Object.assign(new Node(), { type: 'lowpass', frequency: new Param(), Q: new Param() }); }
  createOscillator() { return new Src(); }
  createBufferSource() { return new Src(); }
  createBuffer(_: number, n: number) { return { getChannelData: () => new Float32Array(n) }; }
  resume() { return Promise.resolve(); }
  close() { return Promise.resolve(); }
}

afterEach(() => vi.unstubAllGlobals());

describe('GUG-073 Scout cues', () => {
  it('has a cue for every expression Scout can be shown with', () => {
    for (const expression of PORTRAIT_EXPRESSIONS.scout) expect(SCOUT_CUE_NAMES).toContain(EXPRESSION_CUE[expression]);
    expect(EXPRESSION_CUE.sniffing).toBe('scoutSniff');
    expect(EXPRESSION_CUE.happy).toBe('scoutWag');
  });

  it('plays the cue for the first line that shows Scout, and none when he isn’t shown', () => {
    const state = createInitialState();
    const radio = getRanchRadioIntroDialogue(state);
    const first = radio.lines.find((l) => l.kind === 'action' && l.who === 'scout');
    expect(first).toBeDefined();
    expect(scoutCueForDialogue(radio)).toBe(EXPRESSION_CUE[(first as { expression: keyof typeof EXPRESSION_CUE }).expression]);
    const noScout: DialoguePayload = { ...getGreenhouseDialogue(state), lines: [{ kind: 'narration', text: 'Dust.' } as DialoguePayload['lines'][number]] };
    expect(scoutCueForDialogue(noScout)).toBeNull();
  });

  it('huffs only when Scout gets back after falling behind', () => {
    expect(reunionCue('catching-up', 'beside')).toBe('scoutHuff');
    expect(reunionCue('catching-up', 'following')).toBe('scoutHuff');
    expect(reunionCue('following', 'beside')).toBeNull();
    expect(reunionCue('beside', 'catching-up')).toBeNull();
  });

  it('synthesizes every cue', () => {
    const ctx = new Ctx() as unknown as BaseAudioContext;
    for (const name of SCOUT_CUE_NAMES) expect(SCOUT_CUES[name](ctx, new Node() as unknown as AudioNode, 0).length).toBeGreaterThan(0);
  });
});

describe('GUG-073 Companion Volume', () => {
  it('defaults to 100% and repairs bad values', () => {
    expect(GameSettingsSchema.parse({}).companionVolume).toBe(1);
    expect(GameSettingsSchema.parse({ companionVolume: 7 }).companionVolume).toBe(1);
    expect(GameSettingsSchema.parse({ companionVolume: 0.3 }).companionVolume).toBe(0.3);
  });

  it('routes Scout’s cues and paws through their own gain, under the effects volume', () => {
    vi.stubGlobal('AudioContext', Ctx);
    const audio = new SoundAdapter();
    audio.updateSettings({ muted: false, musicVolume: 0.5, sfxVolume: 0.6, companionVolume: 0.25 });
    audio.unlock();
    const ctx = (audio as unknown as { ctx: Ctx }).ctx;
    const companion = (audio as unknown as { companionGain: Gain }).companionGain;
    const sfx = (audio as unknown as { sfxGain: Gain }).sfxGain;
    expect(companion.gain.value).toBe(0.25);
    expect(companion.targets).toContain(sfx);
    const before = ctx.gains.length;
    audio.play('scoutWag');
    // Every envelope gain the cue made feeds the companion bus.
    const made = ctx.gains.slice(before);
    expect(made.length).toBeGreaterThan(0);
    expect(made.every((g) => g.targets.includes(companion))).toBe(true);
    const beforeSteps = ctx.gains.length;
    audio.footstep('dirt', 'scout');
    expect(ctx.gains.slice(beforeSteps).every((g) => g.targets.includes(companion))).toBe(true);
    const beforePlayer = ctx.gains.length;
    audio.footstep('dirt', 'player');
    expect(ctx.gains.slice(beforePlayer).some((g) => g.targets.includes(sfx))).toBe(true);
    audio.dispose();
  });
});
