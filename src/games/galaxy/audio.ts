/** Original procedural Web Audio cosmic music + immersive SFX synthesizer */
class GalaxyAudioEngine {
  private ctx: AudioContext | null = null;
  private musicTimer: number | null = null;
  private musicMuted = false;
  private sfxMuted = false;
  private musicVolume = 0.35;
  private sfxVolume = 0.72;
  private rootHz = 220;
  private mood: 'serene' | 'electric' | 'epic' | 'mystery' | 'radiant' = 'serene';
  private chordStep = 0;

  private ensureCtx(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public configure(opts: {
    musicMuted: boolean;
    sfxMuted: boolean;
    musicVolume: number;
    sfxVolume: number;
  }) {
    this.musicMuted = opts.musicMuted;
    this.sfxMuted = opts.sfxMuted;
    this.musicVolume = Math.max(0, Math.min(1, opts.musicVolume));
    this.sfxVolume = Math.max(0, Math.min(1, opts.sfxVolume));
    if (this.musicMuted) {
      this.stopMusic();
    }
  }

  public setGalaxyMood(rootHz: number, mood: 'serene' | 'electric' | 'epic' | 'mystery' | 'radiant') {
    this.rootHz = rootHz;
    this.mood = mood;
  }

  public startMusic() {
    if (this.musicMuted || this.musicTimer !== null) return;
    const playBar = () => {
      if (this.musicMuted) return;
      const ctx = this.ensureCtx();
      if (!ctx || ctx.state !== 'running') return;
      const now = ctx.currentTime;
      const intervals =
        this.mood === 'electric'
          ? [0, 3, 7, 10]
          : this.mood === 'epic'
            ? [0, 7, 12, 15]
            : this.mood === 'mystery'
              ? [0, 3, 6, 10]
              : this.mood === 'radiant'
                ? [0, 4, 7, 11]
                : [0, 4, 7, 14];
      const rootShift = [0, 5, -2, 3][this.chordStep % 4];
      this.chordStep++;
      const vol = this.musicVolume * 0.065;

      // Soft evolving cosmic pad chord
      intervals.forEach((semi, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        const filter = ctx.createBiquadFilter();
        osc.type = idx === 0 ? 'sine' : 'triangle';
        const freq = this.rootHz * Math.pow(2, (rootShift + semi - 12) / 12);
        osc.frequency.setValueAtTime(freq, now);
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(idx === 0 ? 340 : 880, now);
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(vol * (idx === 0 ? 1.2 : 0.65), now + 1.1);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 4.4);
        osc.connect(filter);
        filter.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 4.5);
      });

      // Shimmering high arpeggio notes
      for (let i = 0; i < 4; i++) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        const semi = intervals[i % intervals.length] + 12;
        osc.type = 'sine';
        osc.frequency.setValueAtTime(this.rootHz * Math.pow(2, (rootShift + semi) / 12), now + i * 0.9);
        gain.gain.setValueAtTime(0.0001, now + i * 0.9);
        gain.gain.linearRampToValueAtTime(vol * 0.55, now + i * 0.9 + 0.08);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.9 + 1.2);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + i * 0.9);
        osc.stop(now + i * 0.9 + 1.25);
      }
    };

    playBar();
    this.musicTimer = window.setInterval(playBar, 4000);
  }

  public stopMusic() {
    if (this.musicTimer !== null) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }

  private playTone(
    freqStart: number,
    freqEnd: number,
    duration: number,
    type: OscillatorType,
    volume: number,
    delay = 0,
  ) {
    if (this.sfxMuted) return;
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(40, freqStart), now);
    if (freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), now + duration);
    }
    const peak = Math.max(0.001, volume * this.sfxVolume * 0.25);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(peak, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.04);
  }

  public click() {
    this.playTone(540, 720, 0.07, 'triangle', 0.45);
  }

  public swap() {
    this.playTone(280, 460, 0.11, 'sine', 0.55);
  }

  public invalid() {
    this.playTone(210, 140, 0.16, 'sawtooth', 0.3);
  }

  public match(comboStep: number) {
    const base = 360 * Math.pow(1.09, Math.min(12, comboStep));
    this.playTone(base, base * 1.25, 0.18, 'triangle', 0.68);
    this.playTone(base * 1.5, base * 2, 0.22, 'sine', 0.48, 0.04);
  }

  public beam() {
    this.playTone(1200, 180, 0.28, 'sawtooth', 0.55);
    this.playTone(620, 1480, 0.16, 'square', 0.25, 0.02);
  }

  public supernova() {
    this.playTone(240, 52, 0.52, 'sawtooth', 0.72);
    this.playTone(760, 190, 0.42, 'triangle', 0.6, 0.04);
    this.playTone(1320, 260, 0.34, 'sine', 0.4, 0.08);
  }

  public blackHole() {
    this.playTone(320, 48, 0.65, 'sine', 0.8);
    this.playTone(160, 580, 0.35, 'triangle', 0.35, 0.15);
  }

  public warp() {
    this.playTone(110, 920, 0.9, 'sawtooth', 0.45);
    this.playTone(220, 1480, 1.0, 'sine', 0.4, 0.08);
  }

  public victory() {
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      this.playTone(f, f * 1.01, 0.36, 'triangle', 0.62, i * 0.11);
    });
  }

  public defeat() {
    [330, 277.2, 220, 174.6].forEach((f, i) => {
      this.playTone(f, f * 0.96, 0.3, 'triangle', 0.5, i * 0.12);
    });
  }

  public chest() {
    [440, 554.4, 659.25, 880, 1108.7].forEach((f, i) => {
      this.playTone(f, f, 0.3, 'sine', 0.6, i * 0.07);
    });
  }

  public dispose() {
    this.stopMusic();
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}

export const galaxyAudio = new GalaxyAudioEngine();
