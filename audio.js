// Web Audio API による工業系リアル寄り効果音（v0.4.0・デフォルト消音・外部ファイル不要）

export function createAudio(initialMuted = true) {
  let ctx = null;
  let muted = Boolean(initialMuted);
  let lastPolishAt = 0;
  let lastBrushAt = 0;
  let lastAirAt = 0;

  function ensureContext() {
    if (muted) return null;
    if (!ctx && typeof window !== 'undefined') {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) ctx = new AC();
    }
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function noiseBurst(duration, { freq = 1800, q = 1.2, type = 'bandpass', gain = 0.08 } = {}) {
    const ac = ensureContext();
    if (!ac) return;
    const now = ac.currentTime;
    const len = Math.max(1, Math.floor(ac.sampleRate * duration));
    const buffer = ac.createBuffer(1, len, ac.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = ac.createBufferSource();
    src.buffer = buffer;

    const filter = ac.createBiquadFilter();
    filter.type = type;
    filter.frequency.setValueAtTime(freq, now);
    filter.Q.setValueAtTime(q, now);

    const amp = ac.createGain();
    amp.gain.setValueAtTime(0.001, now);
    amp.gain.exponentialRampToValueAtTime(gain, now + Math.min(0.015, duration * 0.25));
    amp.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    src.connect(filter).connect(amp).connect(ac.destination);
    src.start(now);
    src.stop(now + duration + 0.01);
  }

  function tone(freq, duration, { type = 'triangle', gain = 0.09, endFreq = null, delay = 0 } = {}) {
    const ac = ensureContext();
    if (!ac) return;
    const now = ac.currentTime + delay;
    const osc = ac.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== null) osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);

    const amp = ac.createGain();
    amp.gain.setValueAtTime(0.001, now);
    amp.gain.exponentialRampToValueAtTime(gain, now + 0.008);
    amp.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(amp).connect(ac.destination);
    osc.start(now);
    osc.stop(now + duration + 0.01);
  }

  return {
    unlock() {
      ensureContext();
    },
    isMuted() {
      return muted;
    },
    setMuted(next) {
      muted = Boolean(next);
    },
    // 工程1：アルミ缶アイソゾール浸漬（チャポン＋微細気泡）
    dipLiquid() {
      noiseBurst(0.14, { freq: 950, q: 1.5, type: 'bandpass', gain: 0.065 });
      tone(320, 0.11, { type: 'sine', gain: 0.06, endFreq: 180 });
      tone(580, 0.08, { type: 'sine', gain: 0.04, endFreq: 840, delay: 0.06 });
    },
    // 工程1：液中ブラシ洗浄音
    brushScrub() {
      const now = performance.now();
      if (now - lastBrushAt < 85) return;
      lastBrushAt = now;
      noiseBurst(0.085, { freq: 2100, q: 1.8, type: 'bandpass', gain: 0.055 });
    },
    // 工程1：エアガン乾燥（圧縮エアブロー）
    airBlow() {
      const now = performance.now();
      if (now - lastAirAt < 90) return;
      lastAirAt = now;
      noiseBurst(0.13, { freq: 3800, q: 0.85, type: 'highpass', gain: 0.07 });
    },
    // 互換エイリアス
    spray() {
      this.airBlow();
    },
    wipe() {
      this.brushScrub();
    },
    boltPlace() {
      tone(290, 0.07, { type: 'square', gain: 0.06, endFreq: 190 });
      tone(980, 0.05, { type: 'triangle', gain: 0.05, delay: 0.02 });
    },
    boltReject(reason = 'too_thick') {
      if (reason === 'too_thin' || reason === 'too_short') {
        tone(420, 0.06, { type: 'triangle', gain: 0.06, endFreq: 310 });
        tone(340, 0.08, { type: 'triangle', gain: 0.05, endFreq: 240, delay: 0.055 });
      } else {
        tone(180, 0.12, { type: 'sawtooth', gain: 0.085, endFreq: 110 });
        tone(140, 0.14, { type: 'square', gain: 0.065, delay: 0.08 });
      }
    },
    boltTurnTick(torqueRatio = 0.5) {
      const f = 820 - Math.min(1, Math.max(0, torqueRatio)) * 460;
      tone(f, 0.032, { type: 'triangle', gain: 0.045, endFreq: f * 0.72 });
    },
    blockClink() {
      tone(1920, 0.055, { type: 'sine', gain: 0.065, endFreq: 1480 });
      tone(2880, 0.04, { type: 'triangle', gain: 0.04, delay: 0.015 });
    },
    overtimeBell() {
      tone(587.3, 0.16, { type: 'triangle', gain: 0.075, delay: 0 });
      tone(440, 0.24, { type: 'triangle', gain: 0.075, delay: 0.16 });
    },
    boltTorqueOk() {
      tone(740, 0.06, { type: 'triangle', gain: 0.09, endFreq: 1120 });
      tone(1480, 0.11, { type: 'sine', gain: 0.07, delay: 0.045 });
    },
    boltTorqueBad() {
      tone(190, 0.14, { type: 'sawtooth', gain: 0.08, endFreq: 120 });
      tone(150, 0.16, { type: 'square', gain: 0.06, delay: 0.09 });
    },
    dialTick() {
      tone(1650, 0.024, { type: 'triangle', gain: 0.045, endFreq: 1100 });
    },
    gaugeSlide(status) {
      if (status === 'just') {
        noiseBurst(0.07, { freq: 3100, q: 2.2, gain: 0.04 });
        tone(880, 0.09, { type: 'sine', gain: 0.07, delay: 0.03 });
        tone(1320, 0.12, { type: 'sine', gain: 0.06, delay: 0.09 });
      } else if (status === 'tight') {
        tone(220, 0.11, { type: 'sawtooth', gain: 0.07, endFreq: 160 });
      } else {
        tone(520, 0.05, { type: 'triangle', gain: 0.04, endFreq: 420 });
      }
    },
    microscopeClick() {
      tone(1280, 0.03, { type: 'square', gain: 0.04, endFreq: 860 });
    },
    defectFound() {
      tone(660, 0.07, { type: 'sine', gain: 0.08 });
      tone(990, 0.08, { type: 'sine', gain: 0.08, delay: 0.06 });
      tone(1320, 0.14, { type: 'triangle', gain: 0.07, delay: 0.12 });
    },
    polishStroke(toolId) {
      const now = performance.now();
      if (now - lastPolishAt < 75) return;
      lastPolishAt = now;
      if (toolId === 'diamond_file') {
        noiseBurst(0.08, { freq: 1450, q: 1.4, type: 'bandpass', gain: 0.075 });
      } else if (toolId === 'router') {
        tone(940, 0.07, { type: 'sawtooth', gain: 0.045, endFreq: 1080 });
        noiseBurst(0.06, { freq: 3600, q: 2.0, type: 'bandpass', gain: 0.035 });
      } else if (toolId === 'bench_grinder') {
        tone(420, 0.08, { type: 'triangle', gain: 0.05, endFreq: 480 });
        noiseBurst(0.08, { freq: 2800, q: 1.0, type: 'bandpass', gain: 0.045 });
      } else {
        noiseBurst(0.07, { freq: 2700, q: 2.2, type: 'bandpass', gain: 0.045 });
      }
    },
    overcutAlarm() {
      tone(320, 0.15, { type: 'sawtooth', gain: 0.1, endFreq: 210 });
      tone(240, 0.22, { type: 'sawtooth', gain: 0.1, delay: 0.14, endFreq: 160 });
    },
    embossTick(isDefect = false) {
      if (isDefect) {
        tone(340, 0.05, { type: 'square', gain: 0.055, endFreq: 250 });
      } else {
        tone(1120, 0.018, { type: 'triangle', gain: 0.025, endFreq: 900 });
      }
    },
    passFanfare() {
      tone(523.25, 0.11, { type: 'triangle', gain: 0.08, delay: 0 });
      tone(659.25, 0.11, { type: 'triangle', gain: 0.08, delay: 0.1 });
      tone(783.99, 0.14, { type: 'triangle', gain: 0.09, delay: 0.2 });
      tone(1046.5, 0.28, { type: 'sine', gain: 0.09, delay: 0.32 });
    },
    failBuzzer() {
      tone(220, 0.18, { type: 'sawtooth', gain: 0.08, delay: 0 });
      tone(185, 0.28, { type: 'sawtooth', gain: 0.08, delay: 0.18, endFreq: 150 });
    }
  };
}
