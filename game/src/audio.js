// Tiny WebAudio synth: bell, fold whoosh, pickup chime, delivery fanfare.
// No audio files, no network. Starts on first user gesture; N mutes.
'use strict';
const Sound = (() => {
  let ctx = null, muted = false;
  function ensure() {
    if (!ctx) { try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { ctx = null; } }
    if (ctx && ctx.state === 'suspended') ctx.resume();
    return ctx;
  }
  function tone(freq, dur, type = 'sine', gain = 0.12, slide = 0) {
    if (muted || !ensure()) return;
    const t = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), t + dur);
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + dur);
  }
  return {
    unlock: ensure,
    toggleMute() { muted = !muted; return muted; },
    bell() { tone(880, 1.4, 'sine', 0.16); tone(1318, 1.1, 'sine', 0.08); tone(1760, 0.7, 'sine', 0.05);
      setTimeout(() => tone(1175, 0.5, 'sine', 0.06), 350); }, // neighbours answering
    fold() { tone(220, 0.55, 'triangle', 0.16, 660); tone(440, 0.5, 'sine', 0.1, 880); },
    unfold() { tone(880, 0.45, 'triangle', 0.12, -520); },
    crane() { tone(1175, 0.18, 'sine', 0.12); setTimeout(() => tone(1568, 0.3, 'sine', 0.12), 90); },
    pickup() { tone(659, 0.16, 'triangle', 0.14); setTimeout(() => tone(988, 0.24, 'triangle', 0.14), 110); },
    deliver(gold) { [523, 659, 784, gold ? 1047 : 784].forEach((f, i) => setTimeout(() => tone(f, 0.4, 'triangle', 0.15), i * 130)); },
    splash() { tone(320, 0.35, 'sine', 0.12, -180); },
    thorn() { tone(196, 0.2, 'square', 0.05, -60); },
  };
})();
