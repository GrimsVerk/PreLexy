// Pigments, light and brush: everything painted in Veiling goes through here.
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const TAU = Math.PI * 2;

export function hash(text) {
  let h = 2166136261;
  for (const c of text) h = Math.imul(h ^ c.codePointAt(0), 16777619);
  h = Math.imul(h ^ (h >>> 15), 2246822507);
  return (h ^ (h >>> 13)) >>> 0;
}

/** Seeded random: the same seed always paints the same strokes. */
export function rng(seed) {
  let a = seed >>> 0;
  const r = () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  r.in = (lo, hi) => lo + (hi - lo) * r();
  r.pick = (list) => list[Math.floor(r() * list.length)];
  return r;
}

export function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  // thousands of small strokes and pixel work: far faster in main memory than on the graphics card
  c.getContext('2d', { willReadFrequently: true });
  return c;
}

const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));

/** A pigment runs from its deepest glaze to thick highlight. */
const pigment = (...stops) => stops.map(hex);
export const PIGMENTS = {
  white: pigment('#241c14', '#75654f', '#cdbd9c', '#f6ecd2', '#fffdf3'),
  blush: pigment('#33120f', '#94504a', '#dd9c8c', '#f8d6c3', '#fff6ea'),
  rose: pigment('#270611', '#7e1833', '#c74560', '#f0959c', '#ffe3dc'),
  crimson: pigment('#1c0205', '#5e0713', '#a81524', '#de4a44', '#ffb9a0'),
  vermilion: pigment('#250502', '#7a1408', '#cf3414', '#f2703a', '#ffd0a0'),
  apricot: pigment('#2d1005', '#8d4316', '#dd813c', '#f7b877', '#fff0d0'),
  yellow: pigment('#2a1803', '#875510', '#d69b22', '#f6d45e', '#fff8cd'),
  blue: pigment('#060922', '#1b2966', '#3f5bab', '#8caae0', '#e8f1fd'),
  violet: pigment('#130720', '#40215a', '#774790', '#b78fc9', '#f1e0f2'),
  plum: pigment('#0b0407', '#300d1a', '#5e1c36', '#9b4a64', '#e2b0b1'),
  verdigris: pigment('#040a07', '#15291f', '#355c48', '#7c9f80', '#dce8c4'),
  olive: pigment('#0a0b04', '#2b3016', '#5f652c', '#a2a254', '#ece5a8'),
  brown: pigment('#0a0503', '#2c180c', '#6a4424', '#ae8150', '#ecd2a0'),
  skin: pigment('#1b0c07', '#6b3a24', '#bd7f59', '#ebbd93', '#fff0d6'),
  black: pigment('#030202', '#0c0a09', '#1f1b18', '#4d463e', '#a99e8c'),
  gold: pigment('#140a02', '#4b2d08', '#a87420', '#e6bb55', '#fff4c0'),
};

/** Colour of a pigment at light t (0 deep shadow, 1 highlight) as [r, g, b]. */
export function tone(stops, t) {
  const x = clamp(t) * (stops.length - 1);
  const i = Math.min(stops.length - 2, Math.floor(x));
  const f = x - i;
  const a = stops[i];
  const b = stops[i + 1];
  return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];
}
export const mix = (a, b, f) => [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];
export const css = (c, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;

/** The studio window: high on the left, a little in front of the easel. */
export const LIGHT = (() => { const v = [-0.68, 0.5, 0.54]; const n = Math.hypot(...v); return v.map((x) => x / n); })();

/** Light on a rounded form, painted in short strokes that follow it. Lemons, faces, vases, fur. */
export function blob(ctx, x, y, rx, ry, stops, {
  seed = 1, count = 260, size = 0.2, ambient = 0.1, gain = 0.8, rot = 0, grain = 0.07, tint = null, tintBy = null, long = 1, flow = 0, alpha = 0.92, clipTo = true,
} = {}) {
  const r = rng(seed);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  if (clipTo) { ctx.beginPath(); ctx.ellipse(0, 0, rx, ry, 0, 0, TAU); ctx.clip(); }
  ctx.fillStyle = css(tone(stops, ambient + 0.08));
  ctx.beginPath(); ctx.ellipse(0, 0, rx, ry, 0, 0, TAU); ctx.fill();
  const lx = LIGHT[0] * Math.cos(-rot) + LIGHT[1] * Math.sin(-rot);
  const ly = -LIGHT[0] * Math.sin(-rot) + LIGHT[1] * Math.cos(-rot);
  ctx.lineCap = 'round';
  for (let i = 0; i < count; i++) {
    const k = i / count;
    const a = r() * TAU;
    const d = Math.sqrt(r()) * 1.02;
    const nx = Math.cos(a) * d;
    const ny = Math.sin(a) * d;
    const nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny));
    const diff = Math.max(0, nx * lx - ny * ly + nz * LIGHT[2]);
    const t = ambient + gain * diff ** 1.15 + (r() - 0.5) * grain * 2;
    let c = tone(stops, t);
    if (tint) c = mix(c, tone(tint, t), tintBy ? tintBy(nx, ny, r) : 0.5);
    const w = Math.min(rx, ry) * size * lerp(1.7, 0.55, k) * r.in(0.7, 1.2);
    const dir = a + Math.PI / 2 + flow + (r() - 0.5) * 0.5;
    const len = w * r.in(0.8, 1.8) * long;
    const px = nx * rx;
    const py = ny * ry;
    ctx.strokeStyle = css(c, alpha);
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.moveTo(px - Math.cos(dir) * len, py - Math.sin(dir) * len);
    ctx.quadraticCurveTo(px * 1.03, py * 1.03, px + Math.cos(dir) * len, py + Math.sin(dir) * len);
    ctx.stroke();
  }
  ctx.restore();
}

/** One loaded brush stroke through points, tapering, with bristle lines. */
export function stroke(ctx, pts, width, color, { taper = 0.6, alpha = 1 } = {}) {
  if (pts.length < 2) return;
  ctx.lineCap = 'round';
  ctx.strokeStyle = css(color, alpha);
  for (let i = 1; i < pts.length; i++) {
    const u = i / pts.length;
    ctx.lineWidth = Math.max(0.4, width * lerp(1, 1 - taper, u));
    ctx.beginPath();
    ctx.moveTo(pts[i - 1][0], pts[i - 1][1]);
    ctx.lineTo(pts[i][0], pts[i][1]);
    ctx.stroke();
  }
}

/** Rake the light across the paint itself: thick strokes throw tiny shadows. For finished canvases only. */
export function impasto(c, strength = 0.55) {
  const ctx = c.getContext('2d', { willReadFrequently: true });
  let img;
  try { img = ctx.getImageData(0, 0, c.width, c.height); } catch { return c; }
  const { data, width: w, height: h } = img;
  const lum = new Float32Array(w * h);
  for (let i = 0, p = 0; p < lum.length; i += 4, p++) lum[p] = (data[i] * 0.35 + data[i + 1] * 0.5 + data[i + 2] * 0.15) * (data[i + 3] / 255);
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const p = y * w + x;
    const i = p * 4;
    if (!data[i + 3]) continue;
    // the slope towards the window at the upper left
    let e = (lum[p] - lum[p - 1] + (lum[p] - lum[p - w])) * strength;
    e = Math.max(-26, Math.min(26, e)) * (0.35 + lum[p] / 260);
    data[i] += e; data[i + 1] += e; data[i + 2] += e * 0.85;
  }
  ctx.putImageData(img, 0, 0);
  return c;
}
