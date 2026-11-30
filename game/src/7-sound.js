// 7-sound.js — tiny synthesised sound effects with the Web Audio API: no audio
// files, no network. A swing whoosh, a hit thud, a parry chime, a KO drum.
// Everything is guarded so the game still runs where audio is unavailable.

let audioCtx = null;

function getAudioContext() {
  if (audioCtx) return audioCtx;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    audioCtx = new AC();
    return audioCtx;
  } catch {
    return null;
  }
}

/** Unlock audio on the first user gesture (browsers require one). */
export function unlockGameAudio() {
  const ctx = getAudioContext();
  if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
}

function playTone(freq, dur, type, gainValue, slideTo) {
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + dur);
    gain.gain.setValueAtTime(gainValue, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + dur);
  } catch {
    // Audio is decoration; a failure must never break the game.
  }
}

function playNoise(dur, gainValue, lowFreq) {
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    const len = Math.floor(ctx.sampleRate * dur);
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowFreq;
    const gain = ctx.createGain();
    gain.gain.value = gainValue;
    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start();
  } catch {
    // Audio is decoration; a failure must never break the game.
  }
}

/** One named effect per game event. */
export function playGameSound(name) {
  switch (name) {
    case 'swing':
      playNoise(0.12, 0.18, 2400);
      break;
    case 'hit':
      playNoise(0.1, 0.4, 900);
      playTone(180, 0.1, 'square', 0.16, 70);
      break;
    case 'heavyHit':
      playNoise(0.18, 0.55, 600);
      playTone(120, 0.18, 'square', 0.22, 45);
      break;
    case 'block':
      playTone(520, 0.07, 'triangle', 0.14, 420);
      break;
    case 'parry':
      playTone(880, 0.28, 'sine', 0.22, 1760);
      playTone(1320, 0.2, 'sine', 0.12, 1760);
      break;
    case 'guardBreak':
      playTone(300, 0.35, 'sawtooth', 0.2, 60);
      break;
    case 'roundStart':
      playTone(523, 0.14, 'triangle', 0.2);
      playTone(784, 0.22, 'triangle', 0.2);
      break;
    case 'ko':
      playTone(90, 0.5, 'sine', 0.4, 40);
      playNoise(0.3, 0.4, 400);
      break;
    case 'jump':
      playTone(300, 0.12, 'sine', 0.1, 520);
      break;
    default:
      break;
  }
}
