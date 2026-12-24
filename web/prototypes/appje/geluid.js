// All effects are made by one synthetic mouth: pops, hums, "wah" and one goat.
let snd = null;
export const koppel = (sound) => { snd = sound; };
const nu = () => snd.ctx.currentTime;
const kan = () => snd?.context?.state === 'running';

const KLINKER = { a: [800, 1250], e: [480, 1900], i: [290, 2300], o: [450, 820], u: [310, 720], m: [230, 500], ae: [680, 1750] };

/** One sung syllable: pitch from f to f2, mouth from one vowel to another. */
function zing(f, f2, duur, van, naar = van, { t = 0, hard = 0.2, tril = 0, vorm = 'sawtooth' } = {}) {
  const { ctx, music } = snd;
  const b = nu() + t;
  const o = ctx.createOscillator();
  o.type = vorm;
  o.frequency.setValueAtTime(f, b);
  o.frequency.exponentialRampToValueAtTime(f2, b + duur);
  if (tril) {
    const l = ctx.createOscillator();
    const d = ctx.createGain();
    l.frequency.value = tril;
    d.gain.value = f * 0.09;
    l.connect(d).connect(o.frequency);
    l.start(b);
    l.stop(b + duur);
  }
  const uit = ctx.createGain();
  uit.gain.setValueAtTime(0, b);
  uit.gain.linearRampToValueAtTime(hard, b + Math.min(0.02, duur / 4));
  uit.gain.setValueAtTime(hard, b + duur * 0.6);
  uit.gain.linearRampToValueAtTime(0.0001, b + duur);
  KLINKER[van].forEach((h, i) => {
    const q = ctx.createBiquadFilter();
    q.type = 'bandpass';
    q.Q.value = 6;
    q.frequency.setValueAtTime(h, b);
    q.frequency.linearRampToValueAtTime(KLINKER[naar][i], b + duur);
    o.connect(q).connect(uit);
  });
  uit.connect(music);
  o.start(b);
  o.stop(b + duur + 0.02);
}

/** Lips: a short sine that shoots up. */
function lip(f = 300, { t = 0, hard = 0.28, naar = 2.8, duur = 0.07 } = {}) {
  const { ctx, music } = snd;
  const b = nu() + t;
  const o = ctx.createOscillator();
  const v = ctx.createGain();
  o.frequency.setValueAtTime(f, b);
  o.frequency.exponentialRampToValueAtTime(f * naar, b + duur);
  v.gain.setValueAtTime(hard, b);
  v.gain.exponentialRampToValueAtTime(0.0008, b + duur + 0.03);
  o.connect(v).connect(music);
  o.start(b);
  o.stop(b + duur + 0.05);
}

function blaas(duur, van, naar, { t = 0, hard = 0.25, q = 0.8 } = {}) {
  const { ctx, music } = snd;
  const b = nu() + t;
  const buf = ctx.createBuffer(1, ctx.sampleRate * duur, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const s = ctx.createBufferSource();
  s.buffer = buf;
  const f = ctx.createBiquadFilter();
  f.type = 'bandpass';
  f.Q.value = q;
  f.frequency.setValueAtTime(van, b);
  f.frequency.exponentialRampToValueAtTime(naar, b + duur);
  const v = ctx.createGain();
  v.gain.setValueAtTime(hard, b);
  v.gain.exponentialRampToValueAtTime(0.001, b + duur);
  s.connect(f).connect(v).connect(music);
  s.start(b);
}

const KLANK = {
  bram: () => { zing(120, 95, 0.12, 'a', 'o', { hard: 0.42 }); zing(150, 110, 0.16, 'a', 'o', { t: 0.13, hard: 0.42 }); },
  fenna: () => { lip(900, { duur: 0.03, naar: 1.6 }); lip(1150, { t: 0.08, duur: 0.03, naar: 1.6 }); },
  wout: () => zing(210, 130, 0.42, 'o', 'u', { hard: 0.24 }),
  oma: () => { zing(70, 130, 0.2, 'u', 'o', { hard: 0.34, tril: 26 }); lip(620, { t: 0.2 }); },
  kees: () => zing(130, 118, 0.2, 'm', 'm', { hard: 0.4 }),
  baas: () => { zing(100, 92, 0.12, 'm', 'e', { hard: 0.34 }); zing(92, 100, 0.16, 'm', 'e', { t: 0.15, hard: 0.34 }); },
  dirk: () => { zing(220, 230, 0.09, 'u', 'u', { hard: 0.24 }); zing(330, 340, 0.16, 'i', 'i', { t: 0.1, hard: 0.24 }); },
  gerrit: () => zing(360, 270, 0.62, 'ae', 'e', { hard: 0.34, tril: 9 }),
  jij: () => { lip(260); blaas(0.12, 900, 3200, { t: 0.02, hard: 0.08 }); },
  pop: () => lip(340 + Math.random() * 90, { hard: 0.16 }),
  tik: () => lip(700, { hard: 0.05, duur: 0.02, naar: 1.3 }),
  goed: () => { [392, 494, 587].forEach((f, i) => zing(f / 2, f / 2 * 1.01, 0.1, 'a', 'a', { t: i * 0.075, hard: 0.24 })); zing(392, 396, 0.26, 'u', 'a', { t: 0.23, hard: 0.26 }); },
  raar: () => { lip(300, { hard: 0.2 }); zing(260, 150, 0.34, 'u', 'a', { t: 0.06, hard: 0.2 }); zing(180, 240, 0.2, 'm', 'i', { t: 0.44, hard: 0.18 }); },
  klets: () => { blaas(0.28, 1400, 160, { hard: 0.7 }); lip(170, { naar: 0.4, duur: 0.16, hard: 0.5 }); blaas(0.12, 2600, 900, { t: 0.16, hard: 0.18 }); },
  bijna: () => { lip(420); lip(560, { t: 0.1 }); },
  slot: () => { [262, 330, 392, 523, 392, 523].forEach((f, i) => zing(f / 2, f / 2, i === 5 ? 0.5 : 0.11, 'o', 'a', { t: i * 0.12, hard: 0.24 })); [0, 0.24, 0.48].forEach((t) => lip(120, { t, naar: 0.5, duur: 0.1, hard: 0.5 })); },
};
export function klink(naam) {
  if (!kan()) return;
  try { KLANK[naam]?.(); } catch { /* no sound is fine */ }
}

/** Where Kees recorded this one. The voice stays clear; the room around it changes. */
export function ruimte(soort) {
  if (!snd?.context) return null;
  const { ctx, voice } = snd;
  const begin = ctx.createGain();
  if (soort === 'kast') {
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 2600;
    begin.connect(f).connect(voice);
  } else {
    const d = ctx.createDelay(0.5);
    d.delayTime.value = soort === 'bad' ? 0.09 : 0.16;
    const terug = ctx.createGain();
    terug.gain.value = 0.3;
    const nat = ctx.createGain();
    nat.gain.value = 0.32;
    begin.connect(voice);
    begin.connect(d).connect(terug).connect(d);
    d.connect(nat).connect(voice);
  }
  return begin;
}
