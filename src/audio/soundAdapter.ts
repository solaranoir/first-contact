import type { GameSettings } from '../persistence/settingsRepository.ts';
import { SCOUT_CUES, type ScoutCue } from './scout.ts';
import type { ReceiverMix } from '../domain/index.ts';
import { ReceiverVoice } from './receiver.ts';
import { FOLEY, FOOTSTEP_VARIANT_COUNT, footstep, nextVariant, type FoleyName, type Surface, type Walker } from './foley.ts';
import { AmbienceEngine, type AmbienceKey } from './ambience.ts';

export type SfxName =
  | 'uiClick'
  | 'radioStep'
  | 'signalLock'
  | 'collect'
  | 'travel'
  | 'samplePost'
  | 'dogCue'
  | 'powerSwitch'
  | 'relaySuccess'
  | 'error'
  | 'badge'
  | 'upgrade'
  | ScoutCue
  | FoleyName;

/** GUG-074: the adapter's lifecycle, as tests and `__GUG_DIAGNOSTICS__` see it. */
export interface AudioDiagnostics {
  /** The AudioContext state, or 'none' before the first gesture and after dispose. */
  context: AudioContextState | 'none';
  unlocked: boolean;
  /** Oscillators still sounding or scheduled. Each is disconnected when it ends. */
  activeVoices: number;
  /** Whether the ambient pad loop is scheduled (at most one, ever). */
  ambientLoop: boolean;
  /** Document listeners the adapter holds (only `visibilitychange`). */
  listeners: number;
  /** Sounds skipped because the same one had just played, or too many were sounding. */
  skipped: number;
  /** GUG-072: the receiver speaker: open (panel showing), sounding (a voice exists), what it plays. */
  receiver: { open: boolean; sounding: boolean; mix: ReceiverMix | null };
  /** GUG-071: footsteps the scene reported (feet landed), by walker, whether or not they sounded. */
  footsteps: Record<Walker, number>;
  /** GUG-071: footsteps that actually sounded (unlocked, running, unmuted, under the voice cap). */
  footstepsPlayed: Record<Walker, number>;
  /** GUG-070: the territory soundscape playing (or wanted, before unlock), beds sounding, spot timers. */
  ambience: { key: AmbienceKey | null; beds: number; timers: number };
}

/** GUG-078: the volumes audio reads: a master, one per bus, and Scout's. */
type AudioSettings = Pick<GameSettings, 'muted' | 'masterVolume' | 'musicVolume' | 'ambienceVolume' | 'sfxVolume' | 'radioVolume'> & {
  /** GUG-073: Scout's sounds, relative to the effects volume; optional for callers that predate it. */
  companionVolume?: number;
};
/** Callers may leave out the GUG-078 volumes; ambience then follows music and the radio effects, as before. */
type AudioSettingsInput = Pick<AudioSettings, 'muted' | 'musicVolume' | 'sfxVolume'> & Partial<AudioSettings>;

/** The same sound requested again within this many milliseconds is dropped (two calls, one event). */
export const SFX_REPEAT_GAP_MS = 45;
/** No more than this many oscillators at once; extra effects are dropped rather than stacked. */
export const MAX_VOICES = 32;
const PAD_INTERVAL_MS = 4400;
/**
 * Ambience sits under the music (style guide §6: beds 4 dB below music). Measured in Chromium at the
 * default music volume: beds −47 to −50 dBFS RMS against the pad's −44.
 */
const AMBIENCE_BUS = 0.18;
/** GUG-078: the receiver kept the level it had on the effects bus (0.35 × volume). */
const RADIO_BUS = 0.35;

type AudioWindow = Window & { webkitAudioContext?: typeof AudioContext };

export class SoundAdapter {
  private ctx: AudioContext | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private companionGain: GainNode | null = null;
  private receiver: ReceiverVoice | null = null;
  private receiverMix: ReceiverMix | null = null;
  /** GUG-070: the territory soundscape bus. Follows the music volume until #78 adds its own. */
  private ambienceGain: GainNode | null = null;
  private masterGain: GainNode | null = null;
  private radioGain: GainNode | null = null;
  private ambience: AmbienceEngine | null = null;
  private wantedAmbience: AmbienceKey | null = null;
  private ambientInterval: number | null = null;
  private chordIndex = 0;
  private unlocked = false;
  /** A modal has paused the game: the pad stops; interface clicks still sound (GUG-074). */
  private paused = false;
  private visibilityAttached = false;
  private readonly voices = new Set<AudioScheduledSourceNode>();
  private readonly lastPlayed = new Map<SfxName, number>();
  private readonly lastStep: Record<Walker, number> = { player: -1, scout: -1 };
  private readonly footstepCount: Record<Walker, number> = { player: 0, scout: 0 };
  private readonly footstepPlayed: Record<Walker, number> = { player: 0, scout: 0 };
  private skipped = 0;
  private settings: AudioSettings = {
    muted: false,
    masterVolume: 1,
    musicVolume: 0.45,
    ambienceVolume: 0.45,
    sfxVolume: 0.7,
    radioVolume: 0.7,
  };

  /**
   * Creates the context on the first user gesture (never autoplay) and resumes it on later ones,
   * in case the browser suspended it. Safe to call on every gesture: it never adds a second loop.
   */
  unlock(): void {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AudioCtor = window.AudioContext || (window as AudioWindow).webkitAudioContext;
      if (!AudioCtor) return;
      try {
        this.ctx = new AudioCtor();
        this.musicGain = this.ctx.createGain();
        this.sfxGain = this.ctx.createGain();
        this.ambienceGain = this.ctx.createGain();
        // GUG-078: every bus feeds the master, which feeds the speakers.
        this.masterGain = this.ctx.createGain();
        this.radioGain = this.ctx.createGain();
        this.masterGain.connect(this.ctx.destination);
        this.musicGain.connect(this.masterGain);
        this.sfxGain.connect(this.masterGain);
        this.ambienceGain.connect(this.masterGain);
        this.radioGain.connect(this.masterGain);
        // GUG-073: Scout's sounds (cues and paws) under the effects volume, with their own level.
        this.companionGain = this.ctx.createGain();
        this.companionGain.connect(this.sfxGain);
        this.ambience = new AmbienceEngine(this.ctx, this.ambienceGain, {
          audible: () => this.ambienceAudible(),
          track: (source, chain) => this.track(source, chain),
        });
        this.applyVolumes();
      } catch {
        this.ctx = null;
        return;
      }
    }
    this.attachVisibility();
    if (this.documentHidden()) return;
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    this.unlocked = true;
    this.startAmbientLoop();
    if (this.receiverMix && !this.receiver) this.openReceiver(this.receiverMix);
    this.ambience?.set(this.wantedAmbience);
  }

  /**
   * GUG-070: the territory soundscape to play (null on the title screen). Remembered until audio
   * unlocks; a change crossfades. Calling it again with the same key does nothing.
   */
  setAmbience(key: AmbienceKey | null): void {
    this.wantedAmbience = key;
    if (this.unlocked) this.ambience?.set(key);
  }

  /** GUG-078: Mute, or the master volume at zero, silences every bus. */
  private silent(): boolean {
    return this.settings.muted || this.settings.masterVolume <= 0.01;
  }

  private ambienceAudible(): boolean {
    return this.ctx?.state === 'running' && !this.silent() && this.settings.ambienceVolume > 0.01;
  }

  updateSettings(next: AudioSettingsInput): void {
    this.settings = {
      masterVolume: 1,
      ambienceVolume: next.musicVolume,
      radioVolume: next.sfxVolume,
      ...next,
    };
    this.applyVolumes();
  }

  /** Follows the game's pause: the ambient pad stops while a modal is open and returns after. */
  setPaused(paused: boolean): void {
    if (this.paused === paused) return;
    this.paused = paused;
    if (paused) this.stopAmbientLoop();
    else this.startAmbientLoop();
  }

  /**
   * GUG-072: the receiver's speaker while the radio panel is open. `updateReceiver` follows the
   * dial and gain; nothing sounds before unlock, and Mute and the effects volume apply.
   */
  openReceiver(mix: ReceiverMix): void {
    this.receiverMix = mix;
    if (!this.receiver && this.ctx && this.sfxGain && this.unlocked) {
      this.receiver = new ReceiverVoice(this.ctx, this.radioGain ?? this.sfxGain, { track: (s, chain) => this.track(s, chain) });
    }
    this.receiver?.update(mix);
  }

  updateReceiver(mix: ReceiverMix): void {
    this.receiverMix = mix;
    this.receiver?.update(mix);
  }

  closeReceiver(): void {
    this.receiver?.stop();
    this.receiver = null;
    this.receiverMix = null;
  }

  getDiagnostics(): AudioDiagnostics {
    return {
      context: this.ctx?.state ?? 'none',
      unlocked: this.unlocked,
      activeVoices: this.voices.size,
      ambientLoop: this.ambientInterval !== null,
      listeners: this.visibilityAttached ? 1 : 0,
      skipped: this.skipped,
      receiver: { open: this.receiverMix !== null, sounding: this.receiver !== null, mix: this.receiverMix },
      footsteps: { ...this.footstepCount },
      footstepsPlayed: { ...this.footstepPlayed },
      ambience: {
        key: this.ambience?.key ?? this.wantedAmbience,
        beds: this.ambience?.beds ?? 0,
        timers: this.ambience?.timers ?? 0,
      },
    };
  }

  private documentHidden(): boolean {
    return typeof document !== 'undefined' && document.visibilityState === 'hidden';
  }

  private attachVisibility(): void {
    if (this.visibilityAttached || typeof document === 'undefined') return;
    document.addEventListener('visibilitychange', this.onVisibilityChange);
    this.visibilityAttached = true;
  }

  /** A hidden tab is silent: the loop stops and the context suspends; both return on show. */
  private readonly onVisibilityChange = (): void => {
    if (!this.ctx) return;
    if (this.documentHidden()) {
      this.stopAmbientLoop();
      if (this.ctx.state === 'running') void this.ctx.suspend().catch(() => {});
      return;
    }
    if (!this.unlocked) return;
    if (this.ctx.state === 'suspended') void this.ctx.resume().catch(() => {});
    this.startAmbientLoop();
  };

  private applyVolumes(): void {
    if (!this.ctx || !this.musicGain || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const musicTarget = this.settings.muted ? 0 : this.settings.musicVolume * 0.14;
    const sfxTarget = this.settings.muted ? 0 : this.settings.sfxVolume * 0.35;
    this.musicGain.gain.setTargetAtTime(musicTarget, now, 0.08);
    this.sfxGain.gain.setTargetAtTime(sfxTarget, now, 0.04);
    this.companionGain?.gain.setTargetAtTime(this.settings.companionVolume ?? 1, now, 0.04);
    this.ambienceGain?.gain.setTargetAtTime(this.settings.muted ? 0 : this.settings.ambienceVolume * AMBIENCE_BUS, now, 0.08);
    this.radioGain?.gain.setTargetAtTime(this.settings.muted ? 0 : this.settings.radioVolume * RADIO_BUS, now, 0.04);
    this.masterGain?.gain.setTargetAtTime(this.settings.muted ? 0 : this.settings.masterVolume, now, 0.04);
  }

  /** Tracks a source and disconnects it and its chain when it ends, so nothing piles up. */
  private track(source: AudioScheduledSourceNode, chain: AudioNode[]): void {
    this.voices.add(source);
    source.onended = () => {
      this.voices.delete(source);
      source.disconnect();
      for (const node of chain) node.disconnect();
    };
  }

  private stopAmbientLoop(): void {
    if (this.ambientInterval === null || typeof window === 'undefined') return;
    window.clearInterval(this.ambientInterval);
    this.ambientInterval = null;
  }

  private startAmbientLoop(): void {
    if (this.ambientInterval !== null || typeof window === 'undefined') return;
    if (!this.unlocked || this.paused || this.documentHidden()) return;
    // Warm cosmic Americana desert fifths (D2/A2/E3 -> G2/D3/A3 -> A2/E3/B3 -> F#2/C#3/A3)
    const chords: number[][] = [
      [146.83, 220.0, 329.63],
      [196.0, 293.66, 440.0],
      [164.81, 246.94, 329.63],
      [146.83, 220.0, 293.66],
    ];

    const triggerPad = () => {
      if (!this.ctx || !this.musicGain || !this.unlocked || this.silent() || this.settings.musicVolume <= 0.01) {
        return;
      }
      if (this.ctx.state !== 'running') return;

      const freqs = chords[this.chordIndex % chords.length] ?? chords[0]!;
      this.chordIndex += 1;
      const now = this.ctx.currentTime;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(620, now);
      filter.connect(this.musicGain);

      for (const freq of freqs) {
        const osc = this.ctx.createOscillator();
        const env = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now);
        env.gain.setValueAtTime(0.0001, now);
        env.gain.linearRampToValueAtTime(0.22, now + 1.2);
        env.gain.exponentialRampToValueAtTime(0.0001, now + 4.4);
        osc.connect(env);
        env.connect(filter);
        // The filter is shared by the chord's voices; the last one to end releases it.
        this.track(osc, freq === freqs[freqs.length - 1] ? [env, filter] : [env]);
        osc.start(now);
        osc.stop(now + 4.5);
      }
    };

    triggerPad();
    this.ambientInterval = window.setInterval(triggerPad, PAD_INTERVAL_MS);
  }

  play(name: SfxName): void {
    if (!this.unlocked || !this.ctx || !this.sfxGain) return;
    if (this.silent() || this.settings.sfxVolume <= 0.01) return;
    if (this.ctx.state !== 'running') return;
    // One event, one sound: a second call for the same sound straight away is dropped, and
    // effects never stack past the voice cap (GUG-074).
    const stamp = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const last = this.lastPlayed.get(name);
    if ((last !== undefined && stamp - last < SFX_REPEAT_GAP_MS) || this.voices.size >= MAX_VOICES) {
      this.skipped += 1;
      return;
    }
    this.lastPlayed.set(name, stamp);

    const now = this.ctx.currentTime;
    // GUG-073: Scout's cues, on the Scout volume bus.
    if (name in SCOUT_CUES && this.companionGain) {
      for (const source of SCOUT_CUES[name as ScoutCue](this.ctx, this.companionGain, now)) this.track(source, []);
      return;
    }
    // GUG-071: equipment and handling cues.
    if (name in FOLEY) {
      for (const source of FOLEY[name as FoleyName](this.ctx, this.sfxGain, now)) this.track(source, []);
      return;
    }

    const tone = (
      freq: number,
      duration: number,
      type: OscillatorType = 'sine',
      delay = 0,
      endFreq?: number,
      vol = 0.5,
    ) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const env = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now + delay);
      if (endFreq !== undefined) {
        osc.frequency.exponentialRampToValueAtTime(endFreq, now + delay + duration);
      }
      env.gain.setValueAtTime(0.0001, now + delay);
      env.gain.linearRampToValueAtTime(vol, now + delay + 0.015);
      env.gain.exponentialRampToValueAtTime(0.0001, now + delay + duration);
      osc.connect(env);
      env.connect(this.sfxGain);
      this.track(osc, [env]);
      osc.start(now + delay);
      osc.stop(now + delay + duration + 0.02);
    };

    switch (name) {
      case 'uiClick':
        tone(540, 0.05, 'triangle', 0, 420, 0.35);
        break;
      case 'radioStep':
        tone(760, 0.035, 'sine', 0, 720, 0.25);
        break;
      case 'signalLock':
        tone(587.33, 0.14, 'sine', 0, undefined, 0.45);
        tone(880.0, 0.24, 'sine', 0.12, undefined, 0.45);
        break;
      case 'collect':
        tone(440, 0.1, 'triangle', 0, 660, 0.4);
        tone(660, 0.14, 'triangle', 0.09, 880, 0.35);
        break;
      case 'travel':
        tone(180, 0.4, 'sawtooth', 0, 460, 0.22);
        tone(360, 0.35, 'triangle', 0.12, 620, 0.28);
        break;
      case 'samplePost':
        tone(523.25, 0.1, 'sine', 0, undefined, 0.4);
        tone(659.25, 0.1, 'sine', 0.1, undefined, 0.4);
        tone(783.99, 0.18, 'sine', 0.2, undefined, 0.45);
        break;
      case 'powerSwitch':
        tone(160, 0.08, 'square', 0, 95, 0.3);
        tone(320, 0.22, 'triangle', 0.08, 480, 0.35);
        break;
      case 'relaySuccess':
        tone(440, 0.12, 'sine', 0, undefined, 0.4);
        tone(554.37, 0.12, 'sine', 0.1, undefined, 0.4);
        tone(659.25, 0.22, 'sine', 0.2, undefined, 0.45);
        break;
      case 'error':
        tone(220, 0.14, 'sawtooth', 0, 175, 0.28);
        break;
      case 'badge':
        tone(523.25, 0.12, 'triangle', 0, undefined, 0.45);
        tone(659.25, 0.12, 'triangle', 0.11, undefined, 0.45);
        tone(783.99, 0.14, 'triangle', 0.22, undefined, 0.45);
        tone(1046.5, 0.3, 'triangle', 0.34, undefined, 0.5);
        break;
      case 'upgrade':
        tone(293.66, 0.15, 'triangle', 0, undefined, 0.4);
        tone(440.0, 0.15, 'triangle', 0.12, undefined, 0.4);
        tone(587.33, 0.18, 'triangle', 0.24, undefined, 0.45);
        tone(880.0, 0.35, 'sine', 0.38, undefined, 0.5);
        break;
    }
  }

  /**
   * GUG-071: one footstep. Varied every time, never the same variant twice running, and quiet;
   * skipped when muted, silent, hidden or at the voice cap.
   */
  footstep(surface: Surface, walker: Walker): void {
    this.footstepCount[walker] += 1;
    if (!this.unlocked || !this.ctx || !this.sfxGain) return;
    if (this.silent() || this.settings.sfxVolume <= 0.01) return;
    if (this.ctx.state !== 'running' || this.voices.size >= MAX_VOICES) return;
    const variant = nextVariant(this.lastStep[walker], FOOTSTEP_VARIANT_COUNT);
    this.lastStep[walker] = variant;
    this.footstepPlayed[walker] += 1;
    const out = walker === 'scout' && this.companionGain ? this.companionGain : this.sfxGain;
    for (const source of footstep(this.ctx, out, this.ctx.currentTime, surface, walker, variant)) this.track(source, []);
  }

  /** Stops everything and releases the context and listeners. A later gesture starts afresh. */
  dispose(): void {
    this.stopAmbientLoop();
    this.receiver?.stop();
    this.receiver = null;
    this.receiverMix = null;
    if (this.visibilityAttached && typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', this.onVisibilityChange);
    }
    this.visibilityAttached = false;
    for (const voice of this.voices) {
      voice.onended = null;
      try {
        voice.stop();
      } catch {
        // Already stopped.
      }
      voice.disconnect();
    }
    this.voices.clear();
    this.ambience?.dispose();
    this.ambience = null;
    this.ambienceGain?.disconnect();
    this.ambienceGain = null;
    this.companionGain?.disconnect();
    this.companionGain = null;
    this.radioGain?.disconnect();
    this.radioGain = null;
    this.masterGain?.disconnect();
    this.masterGain = null;
    this.musicGain?.disconnect();
    this.sfxGain?.disconnect();
    this.musicGain = null;
    this.sfxGain = null;
    if (this.ctx) {
      void this.ctx.close().catch(() => {});
      this.ctx = null;
    }
    this.lastPlayed.clear();
    this.unlocked = false;
    this.paused = false;
  }
}

export const soundAdapter = new SoundAdapter();
