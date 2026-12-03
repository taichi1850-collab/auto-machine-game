// ゲーム②「メッキ廃液回収シミュレーター」Web Audio 効果音（デフォルト消音・外部音声ファイルゼロ）
import { WASTE_DEFAULT_MUTED } from './waste-config.js';

export function createWasteAudio(initialMuted = WASTE_DEFAULT_MUTED) {
  let ctx = null;
  let muted = Boolean(initialMuted);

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

  function tone(freq, dur, type = 'sine', gainVal = 0.08, delay = 0, freqEnd = null) {
    const c = ensureContext();
    if (!c) return;
    const now = c.currentTime + delay;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (freqEnd !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(30, freqEnd), now + dur);
    }
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(gainVal, now + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(g);
    g.connect(c.destination);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  return {
    isMuted: () => muted,
    setMuted(next) {
      muted = Boolean(next);
    },
    unlock() {
      if (!muted) ensureContext();
    },
    click() {
      tone(660, 0.045, 'triangle', 0.06);
    },
    ok() {
      tone(587, 0.09, 'triangle', 0.08, 0);
      tone(880, 0.14, 'triangle', 0.09, 0.08);
    },
    reverseBeep() {
      tone(1040, 0.11, 'square', 0.04);
    },
    doorClunk() {
      tone(145, 0.09, 'triangle', 0.12, 0, 72);
    },
    camlockLock() {
      tone(420, 0.06, 'square', 0.08, 0, 220);
      tone(980, 0.07, 'triangle', 0.09, 0.055);
    },
    hazardAlarm() {
      tone(520, 0.14, 'sawtooth', 0.09, 0, 320);
      tone(520, 0.14, 'sawtooth', 0.09, 0.16, 320);
    },
    clogRattle() {
      tone(130, 0.11, 'sawtooth', 0.08, 0, 88);
    },
    foamWarn() {
      tone(880, 0.08, 'square', 0.06, 0);
      tone(1180, 0.08, 'square', 0.06, 0.09);
    },
    drainWhoosh() {
      tone(280, 0.22, 'triangle', 0.08, 0, 620);
    },
    passFanfare() {
      tone(523, 0.12, 'triangle', 0.09, 0);
      tone(659, 0.12, 'triangle', 0.09, 0.11);
      tone(784, 0.14, 'triangle', 0.10, 0.22);
      tone(1046, 0.26, 'triangle', 0.11, 0.34);
    },
    failBuzzer() {
      tone(220, 0.22, 'sawtooth', 0.08, 0, 140);
      tone(175, 0.28, 'sawtooth', 0.08, 0.24, 115);
    }
  };
}
