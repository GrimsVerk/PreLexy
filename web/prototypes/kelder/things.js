// What a word looks like when it stands in the dark, and how it behaves once you have named it.
import { FACE, glyph } from './glyphs.js';

const paint = (w, h, draw) => {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d', { willReadFrequently: true });
  draw(g);
  const d = g.getImageData(0, 0, w, h).data, a = new Float32Array(w * h), l = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) { a[i] = d[i * 4 + 3] / 255; l[i] = (d[i * 4] * 0.35 + d[i * 4 + 1] * 0.5 + d[i * 4 + 2] * 0.15) / 255; }
  return { w, h, a, l, ratio: w / h };
};
/** Stretch the light and shade of a picture and sharpen its edges, so it survives in letters. */
function carve(m) {
  const on = [...m.l].filter((_, i) => m.a[i] > 0.5).sort((x, y) => x - y);
  if (on.length < 40) return null;
  const lo = on[Math.floor(on.length * 0.04)], hi = on[Math.floor(on.length * 0.96)], span = Math.max(0.12, hi - lo), out = new Float32Array(m.l.length);
  // unsharp mask: what differs from its surroundings is what makes a face a face
  const { w, h } = m, sum = new Float32Array((w + 1) * (h + 1)), num = new Float32Array((w + 1) * (h + 1)), R = 9;
  for (let y = 0; y < h; y++) for (let x = 0, a = 0, b = 0; x < w; x++) { const i = y * w + x, on1 = m.a[i] > 0.5; a += on1 ? m.l[i] : 0; b += on1 ? 1 : 0; sum[(y + 1) * (w + 1) + x + 1] = sum[y * (w + 1) + x + 1] + a; num[(y + 1) * (w + 1) + x + 1] = num[y * (w + 1) + x + 1] + b; }
  for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) {
    const x0 = Math.max(0, x - R), x1 = Math.min(w, x + R + 1), y0 = Math.max(0, y - R), y1 = Math.min(h, y + R + 1), W1 = w + 1;
    const box = (t) => t[y1 * W1 + x1] - t[y0 * W1 + x1] - t[y1 * W1 + x0] + t[y0 * W1 + x0], n = box(num), mean = n ? box(sum) / n : 0, rim = n / ((x1 - x0) * (y1 - y0)) < 0.72 ? 0.16 : 0;
    const flat = Math.min(1, Math.max(0, (m.l[i] - lo) / span));
    out[i] = Math.min(1, Math.max(0, 0.3 + 0.5 * flat + (1.5 * (m.l[i] - mean)) / span + rim));
  }
  m.l = out;
  return m;
}
export const fromPicture = (emoji) => carve(paint(128, 128, (g) => { g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '104px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif'; g.fillText(emoji, 64, 70); }));
/** No picture: the word itself, as a slab big enough to climb. */
export function fromText(text) {
  const parts = text.split(' '), lines = [''];
  for (const p of parts) { const l = lines.at(-1); if (l && (l + ' ' + p).length > 10) lines.push(p); else lines[lines.length - 1] = l ? l + ' ' + p : p; }
  const probe = document.createElement('canvas').getContext('2d');
  probe.font = `800 90px ${FACE}, serif`;
  const w = Math.ceil(Math.max(...lines.map((l) => probe.measureText(l).width))) + 16, h = 86 * lines.length + 26;
  return paint(w, h, (g) => {
    g.font = probe.font; g.textAlign = 'center';
    const s = g.createLinearGradient(0, 0, 0, h); s.addColorStop(0, '#fff'); s.addColorStop(1, '#777'); g.fillStyle = s;
    lines.forEach((l, i) => g.fillText(l, w / 2, 78 + i * 86));
  });
}
export const letters = (t) => Uint8Array.from([...`${t} `].map(glyph));

/** HET, large and small. */
export const HET = paint(120, 200, (g) => {
  g.fillStyle = '#fff'; g.filter = 'blur(2.5px)'; g.beginPath();
  g.moveTo(60, 6); g.bezierCurveTo(80, 4, 82, 34, 76, 48); g.bezierCurveTo(108, 56, 112, 90, 108, 128); g.bezierCurveTo(107, 150, 112, 176, 116, 192);
  g.bezierCurveTo(108, 186, 100, 168, 96, 130); g.bezierCurveTo(92, 150, 94, 180, 98, 200); g.lineTo(24, 200); g.bezierCurveTo(28, 176, 26, 150, 23, 128);
  g.bezierCurveTo(20, 166, 12, 188, 2, 194); g.bezierCurveTo(9, 172, 11, 148, 11, 126); g.bezierCurveTo(8, 88, 14, 56, 46, 48); g.bezierCurveTo(38, 32, 42, 6, 60, 6); g.fill();
});
export const HET_SMALL = paint(140, 140, (g) => {
  g.fillStyle = '#fff'; g.filter = 'blur(2px)'; g.beginPath(); g.ellipse(70, 84, 56, 54, 0, 0, 7); g.fill();
  g.beginPath(); g.moveTo(28, 52); g.lineTo(34, 10); g.lineTo(62, 36); g.lineTo(80, 36); g.lineTo(106, 8); g.lineTo(112, 52); g.fill();
});

/** Pictures for a few words that come without one. */
const PICTURE = { vriend: '🧑‍🤝‍🧑', leven: '🌱', gang: '🚪', motor: '⚙️', dichter: '🪶', vinden: '🔎', trots: '🦚', nooit: '🚫', altijd: '♾️', stof: '💨', redactie: '🗞️', diep: '⚓', voorzichtig: '🥚', wakker: '👁️', hoop: '⛰️' };
export const pictureOf = (w) => w.picture || PICTURE[w.word] || null;

// How a named thing moves. Each changes where on the picture we look: q = [u, v, strength].
const { sin, cos, abs, min, max, floor, exp } = Math;
const scale = (q, s) => { q[0] /= s; q[1] /= s; };
const settle = (t, a = 3) => 1 - exp(-t * a);
const bounce = (t) => abs(sin(t * 6)) * exp(-t * 1.6);
const FX = {
  breathe: (q, t) => scale(q, 1 + 0.16 * exp(-t * 4) * cos(t * 14)),
  grow: (q, t) => scale(q, 0.35 + 1.25 * settle(t, 1.6)),
  shrink: (q, t) => scale(q, 1.35 - 0.95 * settle(t, 1.8)),
  rush: (q, t) => { const k = t % 1.1; if (t < 2.2) { q[0] -= (k - 0.55) * 3.2; q[0] += q[1] * 0.35; } },
  sink: (q, t) => { q[1] -= 0.62 * settle(t, 1.1); q[2] = q[1] > 0.32 ? 0.35 : 1; },
  rise: (q, t) => { q[1] += 0.45 * settle(t, 1.6) - 0.1; },
  spin: (q, t) => { const a = 7.5 * settle(t, 1.3), c = cos(a), s = sin(a), u = q[0]; q[0] = u * c - q[1] * s; q[1] = u * s + q[1] * c; },
  shake: (q, t) => { const k = exp(-t * 0.9) * 0.05; q[0] += k * sin(t * 61); q[1] += k * sin(t * 47 + 1); },
  echo: (q, t) => { const n = min(3, 1 + floor(t * 2.2)); if (n > 1) { q[0] = ((q[0] + 0.5) * n) % 1 - 0.5; q[1] = ((q[1] + 0.5) * n + 9) % 1 - 0.5; } },
  away: (q, t) => { const k = max(0, t - 0.7); scale(q, max(0.04, 1.05 - k * 0.7)); q[2] = max(0, 1 - k * 0.55); },
  back: (q, t) => { const k = min(2, t); scale(q, 0.12 + 0.95 * abs(cos((k * Math.PI) / 2))); },
  hop: (q, t) => { const b = bounce(t); q[1] += b * 0.32; q[1] *= 1 - b * 0.2; q[0] *= 1 + b * 0.12; },
  flash: (q, t) => { q[2] = 1 + 0.6 * exp(-t * 2.5); scale(q, 1 + 0.1 * sin(t * 9) * exp(-t * 2)); },
  stretch: (q, t) => { q[0] /= 0.6 + 1.05 * settle(t, 1.2); q[1] *= 1.2; },
  split: (q, t) => { const g = 0.16 * settle(t, 2.4), s = q[0] < 0 ? -1 : 1; if (abs(q[0]) < g) q[2] = 0; q[0] -= s * g; q[1] += s * g * 0.35; },
  tip: (q, t) => { const a = 1.25 * (1 - exp(-t * 2) * abs(cos(t * 6))) * min(1, t * 2), c = cos(a), s = sin(a), u = q[0]; q[0] = u * c + q[1] * s; q[1] = q[1] * c - u * s; },
};
const SAY = {
  grow: 'groot erg heel helemaal vol sterk oplopen dik belangrijk hartstikke krachtig geweldig heftig vooral winnen beter',
  shrink: 'klein beetje minder kort even paar weinig beperken beperking terugbrengen zuinig enigszins bijna',
  rush: 'snel meteen onmiddellijk lopen wegrijden ineens auto druk aflopen doorgaan schieten',
  sink: 'diep liggen leggen stof opgeven teleurstellen hoop',
  rise: 'hoog springen vliegtuig dak opnemen verschijnen',
  spin: 'draaien veranderen verandering wisselen anders ander motor schijf',
  shake: 'gevaarlijk gevaar spannend spanning lachen grinniken ongeluk moeilijk lastig zorgen gek benieuwd duwen',
  echo: 'weer vaak altijd steeds allemaal veel overal aantal miljard delen genoeg keer lijst',
  away: 'weg nooit kwijt weggaan verliezen uitzetten uitstaan mislopen muisstil geleden toen afstand',
  back: 'terug terugkomen toch komen aankomen binnenkomen halen',
  hop: 'vis blij graag leuk fijn grappig spelen spel potje meedoen lekker happen',
  flash: 'schijnen duidelijk duidelijkheid aanstaan stroom snappen begrijpen oplossing idee nieuw laden aansluiten',
  stretch: 'lang duren leeftijd wachten straat blijven',
  split: 'verschil snijden doorsnijden apart kant vergelijking stuk deel verschillend soort',
  tip: 'misgaan uitvallen afslaan gooien omvallen',
};
const fxOf = new Map(Object.entries(SAY).flatMap(([k, v]) => v.split(' ').map((w) => [w, FX[k]])));

const cache = new Map();
/** The thing for a word. `form` is how it looks in the dark: its picture, or its English name. */
export function make(w, at) {
  const key = w.id;
  if (!cache.has(key)) { const p = pictureOf(w); cache.set(key, (p && fromPicture(p)) || null); }
  const mask = cache.get(key), en = w.en.split(/[,(]/)[0].trim();
  return {
    word: w, mask: mask ?? fromText(en), named: mask ? null : fromText(w.word), en: letters(en.replace(/^to /, '')), nl: letters(w.word),
    fx: fxOf.get(w.word) ?? FX.breathe, lit: 0, want: 0, heat: 0, rest: 0.5, show: 0, shown: 1, age: 0, litAt: 0, w: 3, ...at,
  };
}
