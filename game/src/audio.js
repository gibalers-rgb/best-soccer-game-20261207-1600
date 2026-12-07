// Senja Cup — sound: everything is synthesized with WebAudio.
//
// No audio files, no network: a whistle is two detuned square tones, a
// kick is a low sine thump, and a cheer is filtered noise that swells.
// The context is created on the first user gesture, so browsers allow it.

export function createAudio() {
  const audio = {
    ctx: null,
    muted: false,
    enabled: true,
  };
  return audio;
}

function ensureContext(audio) {
  if (!audio.ctx) {
    const Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) return null;
    audio.ctx = new Ctor();
  }
  if (audio.ctx.state === 'suspended') void audio.ctx.resume();
  return audio.ctx;
}

export function unlockAudio(audio) {
  ensureContext(audio);
}

function tone(audio, frequency, duration, type, gainValue, when) {
  const ctx = ensureContext(audio);
  if (!ctx || audio.muted) return;
  const start = ctx.currentTime + (when || 0);
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(frequency, start);
  gain.gain.setValueAtTime(0, start);
  gain.gain.linearRampToValueAtTime(gainValue, start + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(start);
  osc.stop(start + duration + 0.05);
}

function noiseBurst(audio, duration, gainValue, filterFrequency) {
  const ctx = ensureContext(audio);
  if (!ctx || audio.muted) return;
  const start = ctx.currentTime;
  const length = Math.floor(ctx.sampleRate * duration);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = filterFrequency;
  filter.Q.value = 0.8;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(gainValue, start);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  source.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);
  source.start(start);
}

export function playWhistle(audio, long) {
  tone(audio, 2350, long ? 0.9 : 0.35, 'square', 0.06);
  tone(audio, 2480, long ? 0.9 : 0.35, 'square', 0.04);
  if (long) tone(audio, 2350, 0.7, 'square', 0.06, 1.0);
}

export function playKick(audio, hard) {
  tone(audio, hard ? 130 : 95, 0.14, 'sine', hard ? 0.5 : 0.3);
  noiseBurst(audio, 0.06, hard ? 0.25 : 0.12, 900);
}

export function playCheer(audio) {
  noiseBurst(audio, 1.6, 0.35, 1400);
  noiseBurst(audio, 1.2, 0.2, 2400);
  tone(audio, 660, 0.5, 'triangle', 0.05, 0.1);
  tone(audio, 880, 0.5, 'triangle', 0.05, 0.25);
}

export function playClick(audio) {
  tone(audio, 520, 0.07, 'triangle', 0.12);
}
