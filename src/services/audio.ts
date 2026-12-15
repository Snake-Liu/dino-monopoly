/**
 * Procedural Web Audio API synthesizer for SFX and cheerful festive BGM.
 * Zero external audio assets required.
 */
export class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;
  private bgmTimer: number | null = null;
  private bgmStep = 0;

  // Cheerful C-major pentatonic festive adventure melody (Hz)
  private readonly melody = [
    523.25, 659.25, 783.99, 659.25, 880.0, 783.99, 659.25, 587.33,
    523.25, 587.33, 659.25, 783.99, 659.25, 587.33, 523.25, 0,
  ];

  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    if (this.muted) {
      this.stopBgm();
    } else {
      this.startBgm();
    }
    return this.muted;
  }

  public startBgm(): void {
    if (this.muted || this.bgmTimer !== null) return;
    this.ensureContext();
    this.bgmTimer = window.setInterval(() => {
      if (this.muted) return;
      const freq = this.melody[this.bgmStep % this.melody.length];
      this.bgmStep += 1;
      if (freq > 0) {
        this.playTone(freq, 0.22, 'triangle', 0.035);
      }
    }, 340);
  }

  public stopBgm(): void {
    if (this.bgmTimer !== null) {
      clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
  }

  public dispose(): void {
    this.stopBgm();
    if (this.ctx) {
      void this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }

  private playTone(
    freq: number,
    duration: number,
    type: OscillatorType = 'sine',
    gainLevel = 0.12,
    endFreq?: number
  ): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);
    }

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(gainLevel, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  public playDiceRoll(): void {
    for (let i = 0; i < 5; i++) {
      window.setTimeout(() => {
        this.playTone(260 + Math.random() * 240, 0.05, 'square', 0.06);
      }, i * 65);
    }
  }

  public playHop(stepIndex = 0): void {
    const pitch = 380 + (stepIndex % 6) * 45;
    this.playTone(pitch, 0.11, 'sine', 0.1, pitch * 1.35);
  }

  public playBoost(): void {
    this.playTone(440, 0.18, 'triangle', 0.13, 880);
    window.setTimeout(() => this.playTone(660, 0.22, 'triangle', 0.13, 1175), 110);
  }

  public playMud(): void {
    this.playTone(220, 0.28, 'sawtooth', 0.09, 95);
  }

  public playChance(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, i) => {
      window.setTimeout(() => this.playTone(n, 0.16, 'triangle', 0.11), i * 70);
    });
  }

  public playFate(): void {
    // Playful low dinosaur rumble + alert chord
    this.playTone(135, 0.35, 'sawtooth', 0.11, 72);
    window.setTimeout(() => this.playTone(311, 0.2, 'triangle', 0.09, 260), 160);
  }

  public playVictory(): void {
    const fanfare = [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5];
    const times = [0, 120, 240, 360, 560, 680];
    fanfare.forEach((n, i) => {
      window.setTimeout(() => this.playTone(n, 0.28, 'triangle', 0.15), times[i]);
    });
  }
}
