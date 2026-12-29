// Synthesized Web Audio API sound engine for Tenika 7x7 live simulation.
// Zero external asset dependencies — works offline and on GitHub Pages.

class MatchAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private recordDest: MediaStreamAudioDestinationNode | null = null;
  private crowdGain: GainNode | null = null;
  private crowdFilter: BiquadFilterNode | null = null;
  private crowdRunning = false;
  private enabled = true;
  private noiseBuffer: AudioBuffer | null = null;

  public isEnabled(): boolean {
    return this.enabled;
  }

  public setEnabled(next: boolean): void {
    this.enabled = next;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(next ? 0.72 : 0, this.ctx.currentTime, 0.08);
    }
  }

  public unlock(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.enabled ? 0.72 : 0;
      this.masterGain.connect(this.ctx.destination);
      try {
        this.recordDest = this.ctx.createMediaStreamDestination();
        this.masterGain.connect(this.recordDest);
      } catch {
        this.recordDest = null;
      }
      this.noiseBuffer = this.buildNoiseBuffer(this.ctx, 3.0);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    this.ensureCrowdAmbience();
    return this.ctx;
  }

  public getRecordingAudioTrack(): MediaStreamTrack | null {
    if (!this.recordDest) return null;
    return this.recordDest.stream.getAudioTracks()[0] ?? null;
  }

  private buildNoiseBuffer(ctx: AudioContext, seconds: number): AudioBuffer {
    const len = Math.floor(ctx.sampleRate * seconds);
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      // Soft pink-ish noise so crowd sounds natural and warm instead of harsh static
      data[i] = (last + 0.045 * white) / 1.045;
      last = data[i];
      data[i] *= 2.8;
    }
    return buffer;
  }

  private ensureCrowdAmbience(): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer || this.crowdRunning) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 420;
    filter.Q.value = 0.65;

    const gain = this.ctx.createGain();
    gain.gain.value = 0.01;

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    src.start();

    this.crowdFilter = filter;
    this.crowdGain = gain;
    this.crowdRunning = true;
  }

  /** Adjusts continuous home-crowd roar intensity based on home team dominance (0..1) and active play. */
  public updateCrowdAmbience(active: boolean, homeDominance: number, celebrating: boolean): void {
    if (!this.ctx || !this.crowdGain || !this.crowdFilter) return;
    const t = this.ctx.currentTime;
    if (!active || !this.enabled) {
      this.crowdGain.gain.setTargetAtTime(0, t, 0.25);
      return;
    }
    const clamped = Math.max(0, Math.min(1, homeDominance));
    // Strong surge when home team dominates (>0.55) or during goal celebration
    const domBoost = clamped > 0.5 ? Math.pow((clamped - 0.5) * 2, 1.15) : 0;
    const targetGain = celebrating ? 0.36 : 0.045 + domBoost * 0.2;
    const targetFreq = celebrating ? 760 : 380 + domBoost * 340;
    this.crowdGain.gain.setTargetAtTime(targetGain, t, 0.28);
    this.crowdFilter.frequency.setTargetAtTime(targetFreq, t, 0.35);
  }

  private playWhistleBurst(startOffset: number, duration: number, freq = 2780, volume = 0.22): void {
    const ctx = this.unlock();
    if (!ctx || !this.masterGain || !this.enabled) return;
    const t0 = ctx.currentTime + startOffset;

    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    const g = ctx.createGain();

    osc1.type = 'sine';
    osc2.type = 'triangle';
    osc1.frequency.setValueAtTime(freq, t0);
    osc2.frequency.setValueAtTime(freq * 1.075, t0);

    // Classic referee pea-whistle trill
    lfo.frequency.setValueAtTime(34, t0);
    lfoGain.gain.setValueAtTime(85, t0);
    lfo.connect(lfoGain);
    lfoGain.connect(osc1.frequency);

    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(volume, t0 + 0.018);
    g.gain.setValueAtTime(volume * 0.9, t0 + duration - 0.03);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);

    osc1.connect(g);
    osc2.connect(g);
    g.connect(this.masterGain);

    osc1.start(t0);
    osc2.start(t0);
    lfo.start(t0);
    osc1.stop(t0 + duration + 0.02);
    osc2.stop(t0 + duration + 0.02);
    lfo.stop(t0 + duration + 0.02);
  }

  public playFoulWhistle(): void {
    this.playWhistleBurst(0, 0.22, 2820, 0.2);
    this.playWhistleBurst(0.28, 0.14, 2760, 0.18);
  }

  public playRedCardWhistle(): void {
    this.playWhistleBurst(0, 0.34, 2900, 0.24);
    this.playWhistleBurst(0.4, 0.22, 2820, 0.21);
    this.playWhistleBurst(0.68, 0.42, 2660, 0.24);
  }

  public playHalftimeWhistle(): void {
    this.playWhistleBurst(0, 0.24, 2720, 0.22);
    this.playWhistleBurst(0.32, 0.24, 2720, 0.22);
    this.playWhistleBurst(0.64, 0.58, 2580, 0.25);
  }

  public playFulltimeWhistle(): void {
    this.playWhistleBurst(0, 0.28, 2760, 0.24);
    this.playWhistleBurst(0.36, 0.28, 2720, 0.24);
    this.playWhistleBurst(0.74, 0.72, 2520, 0.27);
  }

  public playKickSound(): void {
    const ctx = this.unlock();
    if (!ctx || !this.masterGain || !this.enabled) return;
    const t0 = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(160, t0);
    osc.frequency.exponentialRampToValueAtTime(48, t0 + 0.11);
    g.gain.setValueAtTime(0.32, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.13);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(t0);
    osc.stop(t0 + 0.14);
  }

  public playPenaltyMiss(): void {
    const ctx = this.unlock();
    if (!ctx || !this.masterGain || !this.noiseBuffer || !this.enabled) return;
    const t0 = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(520, t0);
    filter.frequency.exponentialRampToValueAtTime(220, t0 + 0.9);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, t0);
    g.gain.linearRampToValueAtTime(0.28, t0 + 0.12);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + 1.0);
    src.connect(filter);
    filter.connect(g);
    g.connect(this.masterGain);
    src.start(t0);
    src.stop(t0 + 1.05);
  }

  public playGoalCelebration(): void {
    const ctx = this.unlock();
    if (!ctx || !this.masterGain || !this.noiseBuffer || !this.enabled) return;
    const t0 = ctx.currentTime;

    // 1) Massive stadium roar swell
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(420, t0);
    filter.frequency.exponentialRampToValueAtTime(980, t0 + 0.65);
    filter.frequency.exponentialRampToValueAtTime(580, t0 + 4.8);
    filter.Q.value = 0.55;

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, t0);
    g.gain.linearRampToValueAtTime(0.55, t0 + 0.25);
    g.gain.setValueAtTime(0.48, t0 + 2.5);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + 5.2);
    src.connect(filter);
    filter.connect(g);
    g.connect(this.masterGain);
    src.start(t0);
    src.stop(t0 + 5.3);

    // 2) Stadium goal horn / fanfare chord (C5 + E5 + G5)
    [261.63, 329.63, 392.0].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const hg = ctx.createGain();
      const hf = ctx.createBiquadFilter();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, t0 + i * 0.04);
      hf.type = 'lowpass';
      hf.frequency.setValueAtTime(1100, t0);
      hg.gain.setValueAtTime(0.0001, t0 + i * 0.04);
      hg.gain.linearRampToValueAtTime(0.085, t0 + i * 0.04 + 0.08);
      hg.gain.setValueAtTime(0.075, t0 + 0.85);
      hg.gain.exponentialRampToValueAtTime(0.0001, t0 + 1.45);
      osc.connect(hf);
      hf.connect(hg);
      hg.connect(this.masterGain!);
      osc.start(t0 + i * 0.04);
      osc.stop(t0 + 1.5);
    });

    // Quick double fanfare hit
    [329.63, 392.0, 523.25].forEach((freq) => {
      const osc = ctx.createOscillator();
      const hg = ctx.createGain();
      const hf = ctx.createBiquadFilter();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, t0 + 1.58);
      hf.type = 'lowpass';
      hf.frequency.setValueAtTime(1350, t0 + 1.58);
      hg.gain.setValueAtTime(0.0001, t0 + 1.58);
      hg.gain.linearRampToValueAtTime(0.095, t0 + 1.66);
      hg.gain.exponentialRampToValueAtTime(0.0001, t0 + 2.65);
      osc.connect(hf);
      hf.connect(hg);
      hg.connect(this.masterGain!);
      osc.start(t0 + 1.58);
      osc.stop(t0 + 2.7);
    });
  }
}

export const matchAudio = new MatchAudioEngine();
