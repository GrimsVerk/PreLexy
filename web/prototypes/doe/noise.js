// Mouth noises, kazoo and a manic little tune, all synthesised. Nothing here covers the Dutch:
// the engine lowers this bus while a voice speaks, and the tune is only ticks while you think.

let ctx = null, bus = null, noiseBuf = null, tuneBus = null;
export const music = { mode: 'off', tempo: 1, next: 0, step: 0 };

export function wire(sound) {
  if (ctx) return;
  ctx = sound.ctx; bus = ctx.createGain(); bus.gain.value = 0.8; bus.connect(sound.music);
  tuneBus = ctx.createGain(); tuneBus.gain.value = 0.34; tuneBus.connect(bus);
  noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const d = noiseBuf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  music.next = ctx.currentTime + 0.1;
  setInterval(tune, 60);
}

const env = (t, peak, a, d, out = bus) => {
  const v = ctx.createGain();
  v.gain.setValueAtTime(0.0001, t); v.gain.linearRampToValueAtTime(peak, t + a); v.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
  v.connect(out); return v;
};
const osc = (type, t, dur, freqs, out) => { // freqs: [[time offset, hz], ...]
  const o = ctx.createOscillator(); o.type = type;
  freqs.forEach(([dt, f], i) => (i ? o.frequency.exponentialRampToValueAtTime(Math.max(1, f), t + dt) : o.frequency.setValueAtTime(f, t + dt)));
  o.connect(out); o.start(t); o.stop(t + dur + 0.05); return o;
};
const filt = (type, f, q, out) => { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; b.connect(out); return b; };
const hiss = (t, dur, out, rate = 1) => { const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true; s.playbackRate.value = rate; s.connect(out); s.start(t, Math.random()); s.stop(t + dur + 0.05); return s; };

function kazoo(t, f, dur, peak = 0.5, out = bus, bend = 0.94) {
  const v = env(t, peak, 0.02, dur, out);
  const a = filt('bandpass', 1050, 2.2, v), b = filt('bandpass', 2300, 3, v);
  for (const [type, k] of [['sawtooth', 1], ['square', 1.006]]) {
    const o = osc(type, t, dur, [[0, f * k * bend], [0.05, f * k], [dur, f * k * 0.99]], a); o.connect(b);
    const l = ctx.createOscillator(), lg = ctx.createGain(); l.frequency.value = 7; lg.gain.value = f * 0.018; l.connect(lg).connect(o.frequency); l.start(t); l.stop(t + dur + 0.1);
  }
}
const bom = (t, f, peak, out = tuneBus) => osc('sine', t, 0.16, [[0, f * 1.9], [0.05, f], [0.16, f * 0.8]], env(t, peak, 0.005, 0.16, out));
const pah = (t, f, peak, out = tuneBus) => { const v = env(t, peak, 0.008, 0.08, out), b = filt('bandpass', 850, 3, v); for (const k of [1, 1.26, 1.5]) osc('sawtooth', t, 0.09, [[0, f * k]], b); };
const tss = (t, peak, out = tuneBus) => hiss(t, 0.04, filt('highpass', 6500, 1, env(t, peak, 0.002, 0.035, out)));
const pok = (t, f, peak, out = tuneBus) => osc('sine', t, 0.06, [[0, f], [0.05, f * 2.1]], env(t, peak, 0.004, 0.05, out));

// The tune: 32 eighths, in semitones above the root; null is a breath.
const N = null;
const TUNE = [7, 7, 9, 7, 4, 0, 4, N, 5, 5, 7, 5, 2, -1, 2, N, 4, 5, 7, 12, 11, 9, 7, 4, 5, 9, 7, 5, 4, 2, 0, N];
const CHORD = [0, 0, 0, 0, -5, -5, -5, -5, 0, 0, 5, 5, -5, -5, 0, 0];
function tune() {
  if (!ctx || ctx.state !== 'running') return;
  if (music.next < ctx.currentTime - 0.3) music.next = ctx.currentTime + 0.05;
  const eighth = 60 / (128 * music.tempo) / 2;
  while (music.next < ctx.currentTime + 0.16) {
    const t = music.next + (music.step % 2 ? eighth * 0.12 : 0), i = music.step % 32, root = 175 * 2 ** (CHORD[i >> 1] / 12);
    if (music.mode !== 'off') {
      const full = music.mode === 'full', v = full ? 1 : 0.42;
      if (i % 4 === 0) bom(t, root / 2, 0.9 * v); else if (i % 4 === 2) full ? pah(t, root, 0.5) : pok(t, 420, 0.3);
      if (i % 2) tss(t, 0.25 * v);
      if (i % 8 === 6) pok(t, 600, 0.45 * v);
      if (full && TUNE[i] !== N) kazoo(t, 349 * 2 ** (TUNE[i] / 12), eighth * 0.85, 0.42, tuneBus);
    }
    music.next += eighth; music.step++;
  }
}

const FX = {
  slap: (t) => { hiss(t, 0.09, filt('bandpass', 1500, 0.8, env(t, 1.1, 0.001, 0.08))); osc('sine', t, 0.1, [[0, 190], [0.09, 60]], env(t, 0.9, 0.002, 0.1)); },
  pop: (t) => pok(t, 330 + Math.random() * 160, 0.6, bus),
  whoosh: (t) => { const b = filt('bandpass', 500, 1.4, env(t, 0.7, 0.08, 0.26)); b.frequency.setValueAtTime(400, t); b.frequency.exponentialRampToValueAtTime(3200, t + 0.25); hiss(t, 0.36, b); },
  whistle: (t) => osc('sine', t, 0.55, [[0, 700], [0.25, 1900], [0.55, 380]], env(t, 0.22, 0.03, 0.5)),
  bonk: (t) => { osc('triangle', t, 0.2, [[0, 620], [0.02, 310], [0.2, 250]], env(t, 0.9, 0.002, 0.18)); pok(t, 900, 0.5, bus); },
  boing: (t) => { const o = osc('triangle', t, 0.5, [[0, 130], [0.12, 330], [0.5, 210]], env(t, 0.7, 0.01, 0.48)); const l = ctx.createOscillator(), a = ctx.createGain(); l.frequency.setValueAtTime(26, t); l.frequency.linearRampToValueAtTime(9, t + 0.5); a.gain.value = 60; l.connect(a).connect(o.frequency); l.start(t); l.stop(t + 0.55); },
  rasp: (t, dur = 0.5) => { const v = env(t, 0.9, 0.02, dur), b = filt('lowpass', 900, 3, v), am = ctx.createGain(); am.gain.value = 0.5; am.connect(b); const l = ctx.createOscillator(), a = ctx.createGain(); l.type = 'square'; l.frequency.setValueAtTime(38, t); l.frequency.linearRampToValueAtTime(19, t + dur); a.gain.value = 0.5; l.connect(a).connect(am.gain); l.start(t); l.stop(t + dur + 0.05); osc('sawtooth', t, dur, [[0, 105], [dur, 58]], am); hiss(t, dur, am, 0.5); },
  splat: (t) => { const b = filt('lowpass', 1800, 2, env(t, 1.1, 0.002, 0.22)); b.frequency.exponentialRampToValueAtTime(180, t + 0.2); hiss(t, 0.24, b, 0.8); pok(t + 0.05, 140, 0.8, bus); },
  snip: (t) => { for (const d of [0, 0.09]) { hiss(t + d, 0.04, filt('highpass', 3500, 4, env(t + d, 0.7, 0.002, 0.035))); osc('square', t + d, 0.03, [[0, 2600], [0.03, 1700]], env(t + d, 0.08, 0.002, 0.03)); } },
  crunch: (t) => { for (let i = 0; i < 4; i++) hiss(t + i * 0.045, 0.04, filt('bandpass', 900 + Math.random() * 1600, 3, env(t + i * 0.045, 1.2, 0.002, 0.04)), 0.6); },
  zap: (t) => { const v = env(t, 0.5, 0.01, 0.55), b = filt('bandpass', 1700, 1.4, v); const o = osc('sawtooth', t, 0.55, [[0, 90], [0.55, 120]], b); const l = ctx.createOscillator(), a = ctx.createGain(); l.type = 'square'; l.frequency.value = 31; a.gain.value = 70; l.connect(a).connect(o.frequency); l.start(t); l.stop(t + 0.6); },
  ding: (t) => { for (const [f, p] of [[1320, 0.4], [2640, 0.2], [3990, 0.1]]) osc('sine', t, 0.7, [[0, f]], env(t, p, 0.002, 0.65)); },
  click: (t) => { pok(t, 1200, 0.6, bus); hiss(t, 0.02, filt('highpass', 2000, 1, env(t, 0.6, 0.001, 0.02))); },
  aah: (t, dur = 0.9) => { const v = env(t, 0.55, 0.03, dur); const o = [filt('bandpass', 900, 6, v), filt('bandpass', 1350, 7, v)]; for (const b of o) osc('sawtooth', t, dur, [[0, 520], [0.12, 640], [dur, 130]], b); },
  mwah: (t) => { hiss(t, 0.07, filt('bandpass', 2600, 5, env(t, 0.9, 0.05, 0.03)), 1.4); const v = env(t + 0.09, 0.5, 0.02, 0.22), b = filt('bandpass', 700, 4, v); b.frequency.exponentialRampToValueAtTime(1200, t + 0.25); osc('sawtooth', t + 0.09, 0.24, [[0, 300], [0.24, 240]], b); },
  burp: (t) => { const v = env(t, 1, 0.03, 0.45), b = filt('bandpass', 380, 2.5, v), o = osc('sawtooth', t, 0.45, [[0, 76], [0.18, 98], [0.45, 52]], b); const l = ctx.createOscillator(), a = ctx.createGain(); l.type = 'sawtooth'; l.frequency.value = 23; a.gain.value = 26; l.connect(a).connect(o.frequency); l.start(t); l.stop(t + 0.5); },
  honk: (t) => { for (const d of [0, 0.15]) kazoo(t + d, 233, 0.12, 0.9); },
  snore: (t) => { hiss(t, 0.7, filt('bandpass', 260, 5, env(t, 1.6, 0.35, 0.35)), 0.4); osc('sine', t + 0.75, 0.4, [[0, 1100], [0.4, 700]], env(t + 0.75, 0.12, 0.05, 0.35)); },
  giggle: (t) => { for (let i = 0; i < 6; i++) { const v = env(t + i * 0.1, 0.5, 0.012, 0.06), b = filt('bandpass', 1500, 4, v); osc('sawtooth', t + i * 0.1, 0.07, [[0, 430 + (i % 2) * 70 - i * 16], [0.07, 360 - i * 14]], b); } },
  scribble: (t) => { for (let i = 0; i < 6; i++) hiss(t + i * 0.08, 0.05, filt('bandpass', 2200 + (i % 2) * 900, 3, env(t + i * 0.08, 0.6, 0.015, 0.05))); },
  tick: (t) => pok(t, 950, 0.18, bus),
  right: (t) => { [[0, 0], [0.1, 4], [0.2, 7], [0.3, 12]].forEach(([d, n]) => kazoo(t + d, 392 * 2 ** (n / 12), d === 0.3 ? 0.34 : 0.1, 0.55)); tss(t + 0.3, 0.5, bus); },
  wrong: (t) => { [[0, 3], [0.2, 2], [0.4, 1]].forEach(([d, n]) => kazoo(t + d, 196 * 2 ** (n / 12), 0.17, 0.5)); kazoo(t + 0.6, 196, 0.6, 0.55, bus, 1.12); },
  fanfare: (t) => { [0, 4, 7, 12, 7, 12, 16, 19].forEach((n, i) => { kazoo(t + i * 0.12, 349 * 2 ** (n / 12), i === 7 ? 0.7 : 0.11, 0.55); bom(t + i * 0.12, 87, 0.6, bus); }); },
  faster: (t) => { kazoo(t, 220, 0.6, 0.5, bus, 0.5); const o = osc('sawtooth', t, 0.55, [[0, 200], [0.55, 900]], filt('bandpass', 1100, 2, env(t, 0.5, 0.02, 0.55))); void o; },
  boom: (t) => { osc('sine', t, 0.5, [[0, 160], [0.5, 32]], env(t, 1.2, 0.003, 0.5)); hiss(t, 0.4, filt('lowpass', 700, 1, env(t, 1, 0.003, 0.35)), 0.6); },
};
export function sfx(name, ...rest) {
  if (!ctx || ctx.state !== 'running') return;
  try { FX[name](ctx.currentTime + 0.005, ...rest); } catch (e) { console.warn('noise', name, e); }
}
