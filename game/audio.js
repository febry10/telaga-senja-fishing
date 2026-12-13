// Telaga Senja — sounds, synthesized in code with WebAudio.
// No audio files, no network: every blip is an oscillator shaped here.
// The game must never throw if audio is unavailable (headless screenshots),
// so every call is guarded and the context is built lazily, on first input.

let context = null;
let master = null;
let muted = false;

/** Silence all sounds (the M key). */
export function setMuted(value) {
  muted = value;
}

function ensureContext() {
  if (context) return context;
  try {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return null;
    context = new AudioContextClass();
    master = context.createGain();
    master.gain.value = 0.22;
    master.connect(context.destination);
  } catch {
    context = null;
  }
  return context;
}

/** One shaped tone: frequency slide, length, and waveform. */
function tone(freqFrom, freqTo, duration, type = 'sine', when = 0) {
  if (muted) return;
  const ctx = ensureContext();
  if (!ctx || !master) return;
  try {
    if (ctx.state === 'suspended') void ctx.resume();
    const start = ctx.currentTime + when;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqFrom, start);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqTo), start + duration);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(0.9, start + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    osc.connect(gain);
    gain.connect(master);
    osc.start(start);
    osc.stop(start + duration + 0.05);
  } catch {
    // Silence is better than a crash.
  }
}

/** A short burst of filtered noise: splashes and snaps. */
function noiseBurst(duration, filterFreq = 1200) {
  if (muted) return;
  const ctx = ensureContext();
  if (!ctx || !master) return;
  try {
    if (ctx.state === 'suspended') void ctx.resume();
    const length = Math.max(1, Math.floor(ctx.sampleRate * duration));
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = filterFreq;
    const gain = ctx.createGain();
    gain.gain.value = 0.5;
    source.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    source.start();
  } catch {
    // Silence is better than a crash.
  }
}

export const sounds = {
  /** The line leaves the rod. */
  cast() { tone(420, 900, 0.18, 'sine'); },
  /** The bobber hits the water. */
  splash() { noiseBurst(0.22, 900); tone(300, 120, 0.16, 'sine'); },
  /** A nibble: a soft tap, easy to miss. */
  nibble() { tone(880, 880, 0.07, 'triangle'); },
  /** The bite: a bright two-note ding — hook now. */
  bite() { tone(1046, 1046, 0.1, 'triangle'); tone(1318, 1318, 0.16, 'triangle', 0.09); },
  /** The reel turning while the line holds. */
  reelTick() { tone(1500, 1500, 0.03, 'square'); },
  /** A fish jumps clear of the water. */
  jump() { tone(500, 1100, 0.22, 'sine'); noiseBurst(0.12, 1800); },
  /** The line snaps. */
  snap() { noiseBurst(0.3, 3200); tone(900, 90, 0.3, 'sawtooth'); },
  /** The fish gets away. */
  escape() { tone(600, 220, 0.5, 'sine'); },
  /** A catch lands: a little fanfare, then coins. */
  catch() {
    tone(523, 523, 0.12, 'triangle');
    tone(659, 659, 0.12, 'triangle', 0.11);
    tone(784, 784, 0.2, 'triangle', 0.22);
    tone(1046, 1046, 0.3, 'triangle', 0.34);
  },
  coin() { tone(1568, 1568, 0.09, 'sine'); tone(2093, 2093, 0.14, 'sine', 0.08); },
  click() { tone(700, 700, 0.05, 'triangle'); },
  buy() { tone(880, 880, 0.08, 'triangle'); tone(1174, 1174, 0.12, 'triangle', 0.07); },
};

/** Unlock audio on the first gesture; safe to call any time. */
export function unlockAudio() {
  ensureContext();
}
