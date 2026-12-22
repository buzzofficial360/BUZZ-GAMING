/**
 * Procedural Web Audio motorsport synthesizer for BUZZ Racing.
 * Zero external audio files — cleans up all nodes on dispose().
 */
export interface RaceAudioEngine {
  unlock: () => void;
  update: (params: {
    active: boolean;
    muted: boolean;
    speedKmh: number;
    rpmNorm: number;
    gear: number;
    throttle: number;
    brake: number;
    drift: number;
    offRoad: boolean;
    nitro: boolean;
    rain: boolean;
    pitchMult: number;
  }) => void;
  countdownBeep: (isGo: boolean) => void;
  shiftPop: (upshift: boolean) => void;
  checkpointChime: () => void;
  lapChime: (finalLap: boolean) => void;
  impact: (intensity: number) => void;
  horn: () => void;
  finishFanfare: (won: boolean) => void;
  dispose: () => void;
}

export function createRaceAudio(): RaceAudioEngine {
  let ctx: AudioContext | null = null;
  let master: GainNode | null = null;
  let engineGain: GainNode | null = null;
  let engineFilter: BiquadFilterNode | null = null;
  let oscMain: OscillatorNode | null = null;
  let oscHarm: OscillatorNode | null = null;
  let oscSub: OscillatorNode | null = null;
  let screechGain: GainNode | null = null;
  let screechFilter: BiquadFilterNode | null = null;
  let windGain: GainNode | null = null;
  let windFilter: BiquadFilterNode | null = null;
  let nitroGain: GainNode | null = null;
  let nitroFilter: BiquadFilterNode | null = null;
  let rainGain: GainNode | null = null;
  let initialized = false;
  let disposed = false;
  let lastGear = 1;
  let isMuted = false;

  const ensureNodes = (): AudioContext | null => {
    if (disposed || isMuted) return null;
    if (typeof window === 'undefined') return null;
    if (!ctx) {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return null;
      try {
        ctx = new AC();
      } catch {
        return null;
      }
    }
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    if (initialized) return ctx;
    initialized = true;

    master = ctx.createGain();
    master.gain.value = 0.28;
    master.connect(ctx.destination);

    // Noise buffer shared across screech, wind, nitro jet, and rain
    const len = ctx.sampleRate * 2;
    const noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;

    // 1. Multi-harmonic engine rig
    engineFilter = ctx.createBiquadFilter();
    engineFilter.type = 'lowpass';
    engineFilter.frequency.value = 280;
    engineFilter.Q.value = 2.1;

    engineGain = ctx.createGain();
    engineGain.gain.value = 0.0001;

    oscMain = ctx.createOscillator();
    oscMain.type = 'sawtooth';
    oscMain.frequency.value = 65;

    oscHarm = ctx.createOscillator();
    oscHarm.type = 'triangle';
    oscHarm.frequency.value = 130;

    oscSub = ctx.createOscillator();
    oscSub.type = 'sine';
    oscSub.frequency.value = 32.5;

    const mainG = ctx.createGain();
    mainG.gain.value = 0.55;
    const harmG = ctx.createGain();
    harmG.gain.value = 0.35;
    const subG = ctx.createGain();
    subG.gain.value = 0.45;

    oscMain.connect(mainG).connect(engineFilter);
    oscHarm.connect(harmG).connect(engineFilter);
    oscSub.connect(subG).connect(engineFilter);
    engineFilter.connect(engineGain).connect(master);

    oscMain.start();
    oscHarm.start();
    oscSub.start();

    // 2. Tire screech / gravel scrub loop
    const screechSrc = ctx.createBufferSource();
    screechSrc.buffer = noiseBuf;
    screechSrc.loop = true;
    screechFilter = ctx.createBiquadFilter();
    screechFilter.type = 'bandpass';
    screechFilter.frequency.value = 1400;
    screechFilter.Q.value = 4.2;
    screechGain = ctx.createGain();
    screechGain.gain.value = 0.0001;
    screechSrc.connect(screechFilter).connect(screechGain).connect(master);
    screechSrc.start();

    // 3. Wind rush loop
    const windSrc = ctx.createBufferSource();
    windSrc.buffer = noiseBuf;
    windSrc.loop = true;
    windFilter = ctx.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.frequency.value = 420;
    windFilter.Q.value = 0.9;
    windGain = ctx.createGain();
    windGain.gain.value = 0.0001;
    windSrc.connect(windFilter).connect(windGain).connect(master);
    windSrc.start();

    // 4. NOS jet / turbo whoosh
    const nitroSrc = ctx.createBufferSource();
    nitroSrc.buffer = noiseBuf;
    nitroSrc.loop = true;
    nitroFilter = ctx.createBiquadFilter();
    nitroFilter.type = 'bandpass';
    nitroFilter.frequency.value = 650;
    nitroFilter.Q.value = 2.0;
    nitroGain = ctx.createGain();
    nitroGain.gain.value = 0.0001;
    nitroSrc.connect(nitroFilter).connect(nitroGain).connect(master);
    nitroSrc.start();

    // 5. Rain ambience
    const rainSrc = ctx.createBufferSource();
    rainSrc.buffer = noiseBuf;
    rainSrc.loop = true;
    const rainFilter = ctx.createBiquadFilter();
    rainFilter.type = 'highpass';
    rainFilter.frequency.value = 1800;
    rainGain = ctx.createGain();
    rainGain.gain.value = 0.0001;
    rainSrc.connect(rainFilter).connect(rainGain).connect(master);
    rainSrc.start();

    return ctx;
  };

  const quickTone = (
    freq: number,
    endFreq: number,
    dur: number,
    type: OscillatorType,
    peak: number,
    delay = 0,
  ) => {
    const c = ensureNodes();
    if (!c || !master) return;
    const t = c.currentTime + delay;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (endFreq !== freq) osc.frequency.exponentialRampToValueAtTime(Math.max(25, endFreq), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(peak, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g).connect(master);
    osc.start(t);
    osc.stop(t + dur + 0.03);
  };

  return {
    unlock() {
      ensureNodes();
    },
    update(p) {
      isMuted = p.muted;
      if (disposed || p.muted) {
        if (master && ctx) master.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.06);
        return;
      }
      if (!ctx || !initialized || !master || !engineGain || !engineFilter || !oscMain || !oscHarm || !oscSub || !screechGain || !screechFilter || !windGain || !windFilter || !nitroGain || !nitroFilter || !rainGain) {
        return;
      }
      const now = ctx.currentTime;
      master.gain.setTargetAtTime(p.active ? 0.30 : 0.10, now, 0.08);

      const baseHz = (48 + p.rpmNorm * 145) * p.pitchMult;
      oscMain.frequency.setTargetAtTime(baseHz, now, 0.045);
      oscHarm.frequency.setTargetAtTime(baseHz * 2.01, now, 0.045);
      oscSub.frequency.setTargetAtTime(baseHz * 0.5, now, 0.05);

      const cutoff = 220 + p.rpmNorm * 1250 + p.throttle * 480 + (p.nitro ? 700 : 0);
      engineFilter.frequency.setTargetAtTime(cutoff, now, 0.06);
      const engVol = p.active ? 0.13 + p.throttle * 0.14 + (p.nitro ? 0.08 : 0) : 0.05;
      engineGain.gain.setTargetAtTime(engVol, now, 0.07);

      if (p.gear !== lastGear && p.active) {
        if (p.gear > lastGear && p.speedKmh > 30) {
          quickTone(140 * p.pitchMult, 48, 0.09, 'sawtooth', 0.22);
        }
        lastGear = p.gear;
      }

      // Tire screech / off-road gravel
      const slipAmt = p.active ? Math.min(1, p.drift + (p.brake > 0.7 && p.speedKmh > 65 ? 0.55 : 0)) : 0;
      const offAmt = p.active && p.offRoad && p.speedKmh > 18 ? Math.min(0.8, p.speedKmh / 90) : 0;
      if (offAmt > slipAmt * 0.8) {
        screechFilter.frequency.setTargetAtTime(420, now, 0.06);
        screechFilter.Q.setTargetAtTime(1.1, now, 0.06);
        screechGain.gain.setTargetAtTime(offAmt * 0.18, now, 0.06);
      } else {
        screechFilter.frequency.setTargetAtTime(1480 + p.speedKmh * 2.2, now, 0.06);
        screechFilter.Q.setTargetAtTime(5.2, now, 0.06);
        screechGain.gain.setTargetAtTime(slipAmt * 0.16, now, 0.06);
      }

      // Wind rush at high speed
      const windLevel = p.active ? Math.max(0, (p.speedKmh - 85) / 220) : 0;
      windFilter.frequency.setTargetAtTime(280 + windLevel * 760, now, 0.1);
      windGain.gain.setTargetAtTime(windLevel * 0.14, now, 0.1);

      // NOS jet whoosh
      nitroFilter.frequency.setTargetAtTime(p.nitro ? 1150 : 420, now, 0.09);
      nitroGain.gain.setTargetAtTime(p.active && p.nitro ? 0.22 : 0.0001, now, 0.08);

      // Rain ambience
      rainGain.gain.setTargetAtTime(p.rain ? 0.075 : 0.0001, now, 0.25);
    },
    countdownBeep(isGo) {
      if (isGo) {
        quickTone(880, 1046, 0.28, 'triangle', 0.45, 0);
        quickTone(1320, 1320, 0.24, 'sine', 0.28, 0.02);
      } else {
        quickTone(440, 420, 0.18, 'triangle', 0.35, 0);
      }
    },
    shiftPop(upshift) {
      quickTone(upshift ? 175 : 120, 44, 0.09, 'sawtooth', 0.18);
    },
    checkpointChime() {
      quickTone(660, 880, 0.12, 'sine', 0.28, 0);
      quickTone(990, 1320, 0.16, 'triangle', 0.22, 0.07);
    },
    lapChime(finalLap) {
      if (finalLap) {
        quickTone(587, 587, 0.12, 'triangle', 0.32, 0);
        quickTone(880, 880, 0.14, 'triangle', 0.34, 0.1);
        quickTone(1174, 1174, 0.28, 'triangle', 0.38, 0.2);
      } else {
        quickTone(523, 659, 0.14, 'triangle', 0.28, 0);
        quickTone(784, 784, 0.2, 'triangle', 0.3, 0.09);
      }
    },
    impact(intensity) {
      const s = Math.min(1.5, Math.max(0.25, intensity));
      quickTone(150 * (0.85 + s * 0.2), 34, 0.22, 'sawtooth', 0.45 * Math.min(1, s));
      quickTone(480, 110, 0.12, 'square', 0.22 * Math.min(1, s), 0.01);
    },
    horn() {
      quickTone(392, 392, 0.28, 'sawtooth', 0.18, 0);
      quickTone(494, 494, 0.28, 'sawtooth', 0.15, 0);
    },
    finishFanfare(won) {
      if (won) {
        quickTone(523.25, 523.25, 0.16, 'triangle', 0.36, 0);
        quickTone(659.25, 659.25, 0.16, 'triangle', 0.38, 0.11);
        quickTone(783.99, 783.99, 0.18, 'triangle', 0.4, 0.22);
        quickTone(1046.5, 1046.5, 0.45, 'triangle', 0.44, 0.34);
      } else {
        quickTone(392, 349.23, 0.22, 'triangle', 0.32, 0);
        quickTone(329.63, 261.63, 0.38, 'triangle', 0.32, 0.18);
      }
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      if (ctx) {
        try {
          ctx.close().catch(() => {});
        } catch {
          // ignore
        }
        ctx = null;
      }
    },
  };
}
