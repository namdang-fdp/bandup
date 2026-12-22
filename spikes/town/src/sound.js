// Everything is synthesised, so there are no audio files to license.
let ctx, out, outdoors, noise, muted = false, dark = false, indoors = false;

export function startSound() {
  if (ctx) return ctx.resume();
  ctx = new AudioContext();
  out = ctx.createGain();
  out.gain.value = muted ? 0 : 0.8;
  out.connect(ctx.destination);
  // Wind and birds go through here, so a closed door can muffle them
  outdoors = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: indoors ? 500 : 20000 });
  outdoors.connect(out);
  noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const d = noise.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;

  // A slow breeze
  const src = new AudioBufferSourceNode(ctx, { buffer: noise, loop: true });
  const low = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 320 });
  const g = new GainNode(ctx, { gain: 0.035 });
  const lfo = new OscillatorNode(ctx, { frequency: 0.09 });
  lfo.connect(new GainNode(ctx, { gain: 0.018 })).connect(g.gain);
  src.connect(low).connect(g).connect(outdoors);
  src.start(); lfo.start();
  life();
}

function life() {
  if (ctx.state === 'running') {
    dark ? cricket() : bird();
    if (indoors && Math.random() < 0.5) clink();
  }
  setTimeout(life, dark ? 900 + Math.random() * 900 : 2200 + Math.random() * 5000);
}

function tone(freq, to, at, len, vol, type = 'sine', dest = out) {
  const o = new OscillatorNode(ctx, { type, frequency: freq });
  const g = new GainNode(ctx, { gain: 0 });
  o.frequency.exponentialRampToValueAtTime(to, at + len);
  g.gain.setValueAtTime(0, at);
  g.gain.linearRampToValueAtTime(vol, at + Math.min(0.015, len / 3));
  g.gain.exponentialRampToValueAtTime(0.0001, at + len);
  o.connect(g).connect(dest);
  o.start(at); o.stop(at + len);
}

function bird() {
  const base = 2300 + Math.random() * 1300;
  for (let i = 0, n = 2 + Math.floor(Math.random() * 3); i < n; i++) tone(base, base * (1.15 + Math.random() * 0.2), ctx.currentTime + i * 0.13, 0.09, 0.022, 'sine', outdoors);
}
function cricket() {
  for (let i = 0; i < 4; i++) tone(4300, 4250, ctx.currentTime + i * 0.055, 0.035, 0.009, 'triangle', outdoors);
}

// A spoon against a glass
function clink() {
  const f = 2600 + Math.random() * 900;
  tone(f, f, ctx.currentTime, 0.35, 0.012);
  tone(f * 1.51, f * 1.5, ctx.currentTime + 0.01, 0.22, 0.007);
}

// Maggie's voice: soft blips, not words
export const blip = () => ctx && tone(330 + Math.random() * 130, 300 + Math.random() * 110, ctx.currentTime, 0.07, 0.035, 'triangle');

export const bell = () => ctx && (tone(1568, 1568, ctx.currentTime, 0.9, 0.06), tone(2093, 2093, ctx.currentTime + 0.12, 1.1, 0.05));
export function setIndoors(v) {
  indoors = v;
  outdoors?.frequency.setTargetAtTime(v ? 500 : 20000, ctx.currentTime, 0.1);
}

export function footstep(pavement, running) {
  if (!ctx) return;
  const t = ctx.currentTime;
  const src = new AudioBufferSourceNode(ctx, { buffer: noise, playbackRate: 0.9 + Math.random() * 0.25 });
  const f = new BiquadFilterNode(ctx, { type: 'bandpass', frequency: (pavement ? 950 : 480) + Math.random() * 120, Q: 1.1 });
  const g = new GainNode(ctx, { gain: 0 });
  g.gain.setValueAtTime(running ? 0.3 : 0.2, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + (pavement ? 0.07 : 0.1));
  src.connect(f).connect(g).connect(out);
  src.start(t, Math.random()); src.stop(t + 0.12);
}

export const note = (i) => ctx && [523.25, 587.33, 659.25, 783.99, 880, 1046.5].slice(i, i + 1).forEach((f) => { tone(f, f, ctx.currentTime, 0.7, 0.13); tone(f * 2, f * 2, ctx.currentTime, 0.35, 0.03); });
export const meow = () => ctx && (tone(520, 760, ctx.currentTime, 0.16, 0.08, 'triangle'), tone(760, 430, ctx.currentTime + 0.14, 0.34, 0.08, 'triangle'));
export const setDark = (v) => (dark = v);
export function toggleMute() {
  muted = !muted;
  if (out) out.gain.value = muted ? 0 : 0.8;
  return muted;
}
