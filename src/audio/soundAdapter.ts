import type { GameSettings } from '../persistence/settingsRepository.ts';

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
  | 'upgrade';

class SoundAdapter {
  private ctx: AudioContext | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private ambientInterval: number | null = null;
  private chordIndex = 0;
  private unlocked = false;
  private settings: Pick<GameSettings, 'muted' | 'musicVolume' | 'sfxVolume'> = {
    muted: false,
    musicVolume: 0.45,
    sfxVolume: 0.7,
  };

  unlock(): void {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AudioCtor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtor) return;
      try {
        this.ctx = new AudioCtor();
        this.musicGain = this.ctx.createGain();
        this.sfxGain = this.ctx.createGain();
        this.musicGain.connect(this.ctx.destination);
        this.sfxGain.connect(this.ctx.destination);
        this.applyVolumes();
      } catch {
        this.ctx = null;
        return;
      }
    }

    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    this.unlocked = true;
    this.startAmbientLoop();
  }

  updateSettings(next: Pick<GameSettings, 'muted' | 'musicVolume' | 'sfxVolume'>): void {
    this.settings = { ...next };
    this.applyVolumes();
  }

  private applyVolumes(): void {
    if (!this.ctx || !this.musicGain || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const musicTarget = this.settings.muted ? 0 : this.settings.musicVolume * 0.14;
    const sfxTarget = this.settings.muted ? 0 : this.settings.sfxVolume * 0.35;
    this.musicGain.gain.setTargetAtTime(musicTarget, now, 0.08);
    this.sfxGain.gain.setTargetAtTime(sfxTarget, now, 0.04);
  }

  private startAmbientLoop(): void {
    if (this.ambientInterval !== null || typeof window === 'undefined') return;
    // Warm cosmic Americana desert fifths (D2/A2/E3 -> G2/D3/A3 -> A2/E3/B3 -> F#2/C#3/A3)
    const chords: number[][] = [
      [146.83, 220.0, 329.63],
      [196.0, 293.66, 440.0],
      [164.81, 246.94, 329.63],
      [146.83, 220.0, 293.66],
    ];

    const triggerPad = () => {
      if (!this.ctx || !this.musicGain || !this.unlocked || this.settings.muted || this.settings.musicVolume <= 0.01) {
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
        osc.start(now);
        osc.stop(now + 4.5);
      }
    };

    triggerPad();
    this.ambientInterval = window.setInterval(triggerPad, 4400);
  }

  play(name: SfxName): void {
    if (!this.unlocked || !this.ctx || !this.sfxGain) return;
    if (this.settings.muted || this.settings.sfxVolume <= 0.01) return;
    if (this.ctx.state !== 'running') return;

    const now = this.ctx.currentTime;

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
      case 'dogCue':
        tone(460, 0.08, 'triangle', 0, 620, 0.4);
        tone(520, 0.09, 'triangle', 0.11, 700, 0.4);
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

  dispose(): void {
    if (this.ambientInterval !== null && typeof window !== 'undefined') {
      window.clearInterval(this.ambientInterval);
      this.ambientInterval = null;
    }
    if (this.ctx) {
      void this.ctx.close().catch(() => {});
      this.ctx = null;
    }
    this.unlocked = false;
  }
}

export const soundAdapter = new SoundAdapter();
