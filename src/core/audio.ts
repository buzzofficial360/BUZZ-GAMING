class BuzzAudioEngine {
  private ctx: AudioContext | null = null;
  private muted = false;

  setMuted(muted: boolean) {
    this.muted = muted;
  }

  isMuted() {
    return this.muted;
  }

  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      try {
        this.ctx = new AudioCtx();
      } catch {
        return null;
      }
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private tone(
    freq: number,
    endFreq: number,
    duration: number,
    type: OscillatorType = 'sine',
    gainPeak = 0.12,
    delay = 0,
  ) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  click() {
    this.tone(620, 420, 0.06, 'triangle', 0.07);
  }

  hover() {
    this.tone(440, 560, 0.04, 'sine', 0.025);
  }

  tunnel() {
    this.tone(90, 620, 0.65, 'sawtooth', 0.08);
    this.tone(180, 980, 0.72, 'sine', 0.09, 0.04);
    this.tone(880, 1320, 0.28, 'triangle', 0.07, 0.5);
  }

  hit(strength = 1) {
    const s = Math.min(1.5, Math.max(0.4, strength));
    this.tone(240 * s, 95, 0.09, 'triangle', 0.12 * Math.min(1, s));
  }

  bounce(pitch = 1) {
    this.tone(360 * pitch, 200 * pitch, 0.07, 'sine', 0.08);
  }

  coin() {
    this.tone(987, 987, 0.08, 'sine', 0.09, 0);
    this.tone(1318, 1318, 0.18, 'sine', 0.1, 0.06);
  }

  flip() {
    this.tone(320, 520, 0.055, 'triangle', 0.06);
  }

  pop(combo = 1) {
    const mul = Math.min(2, 1 + (combo - 1) * 0.12);
    this.tone(480 * mul, 740 * mul, 0.1, 'sine', 0.1);
  }

  crash() {
    this.tone(160, 42, 0.26, 'sawtooth', 0.14);
    this.tone(120, 55, 0.22, 'square', 0.07, 0.02);
  }

  boost() {
    this.tone(180, 740, 0.28, 'sawtooth', 0.07);
    this.tone(360, 1080, 0.24, 'sine', 0.07, 0.03);
  }

  buzz() {
    this.tone(190, 140, 0.22, 'sawtooth', 0.09);
  }

  win() {
    this.tone(523.25, 523.25, 0.12, 'triangle', 0.11, 0);
    this.tone(659.25, 659.25, 0.12, 'triangle', 0.11, 0.09);
    this.tone(783.99, 783.99, 0.14, 'triangle', 0.12, 0.18);
    this.tone(1046.5, 1046.5, 0.32, 'triangle', 0.13, 0.28);
  }

  lose() {
    this.tone(349.23, 330, 0.18, 'triangle', 0.1, 0);
    this.tone(293.66, 261.63, 0.28, 'triangle', 0.1, 0.14);
  }
}

export const buzzAudio = new BuzzAudioEngine();
