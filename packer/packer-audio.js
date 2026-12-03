// ゲーム③「作業ゲーム」Web Audio 効果音モジュール（デフォルト消音・外部音声ファイル不要）
import { PACKER_DEFAULT_MUTED } from './packer-config.js';

export function createPackerAudio(initialMuted = PACKER_DEFAULT_MUTED) {
  let muted = Boolean(initialMuted);
  let ctx = null;

  function ensureCtx() {
    if (muted) return null;
    if (!ctx) {
      const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    }
    if (ctx.state === 'suspended') {
      try { ctx.resume(); } catch {}
    }
    return ctx;
  }

  function tone(freq, dur, type = 'sine', gain = 0.08, delay = 0, freqEnd = null) {
    const c = ensureCtx();
    if (!c) return;
    const now = c.currentTime + delay;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (freqEnd) osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), now + dur);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(gain, now + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(g);
    g.connect(c.destination);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  return {
    isMuted: () => muted,
    setMuted(v) {
      muted = Boolean(v);
    },
    unlock() {
      ensureCtx();
    },
    click() {
      tone(660, 0.055, 'triangle', 0.06);
    },
    ok() {
      tone(523, 0.09, 'triangle', 0.08, 0);
      tone(784, 0.14, 'triangle', 0.08, 0.08);
    },
    warn() {
      tone(290, 0.14, 'sawtooth', 0.07, 0, 220);
      tone(240, 0.16, 'sawtooth', 0.07, 0.15, 190);
    },
    reverseBeep() {
      tone(1040, 0.11, 'square', 0.045, 0);
    },
    pickup() {
      tone(340, 0.08, 'triangle', 0.07, 0, 480);
    },
    compactAndCreak(sagRatio = 0.3) {
      // パッカー圧縮油圧音＋重さに応じた車体きしみ音
      tone(145, 0.24, 'sawtooth', 0.075, 0, 92);
      tone(220, 0.16, 'square', 0.045, 0.18, 130);
      if (sagRatio >= 0.6) {
        const pitch = sagRatio >= 0.9 ? 160 : 210;
        tone(pitch, 0.22, 'sawtooth', 0.065, 0.28, pitch * 0.65);
      }
    },
    overloadBreak() {
      tone(160, 0.35, 'sawtooth', 0.11, 0, 55);
      tone(110, 0.45, 'square', 0.09, 0.16, 48);
      tone(520, 0.22, 'sawtooth', 0.07, 0.34, 240);
    },
    dumpHydraulics() {
      tone(180, 0.35, 'sawtooth', 0.07, 0, 280);
      tone(260, 0.28, 'triangle', 0.07, 0.32, 120);
      tone(660, 0.16, 'triangle', 0.08, 0.62);
    },
    pitFallAlarm() {
      tone(780, 0.14, 'sawtooth', 0.09, 0, 320);
      tone(640, 0.16, 'sawtooth', 0.09, 0.16, 220);
      tone(140, 0.48, 'sawtooth', 0.11, 0.32, 46);
    },
    scaleResult(passed) {
      if (passed) {
        tone(523, 0.1, 'triangle', 0.08, 0);
        tone(659, 0.1, 'triangle', 0.08, 0.1);
        tone(784, 0.12, 'triangle', 0.08, 0.2);
        tone(1046, 0.24, 'triangle', 0.09, 0.32);
      } else {
        tone(340, 0.18, 'sawtooth', 0.08, 0, 260);
        tone(250, 0.3, 'sawtooth', 0.08, 0.2, 160);
      }
    }
  };
}
