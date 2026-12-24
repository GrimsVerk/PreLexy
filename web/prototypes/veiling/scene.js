// The picture: a dark room, a stone ledge, a vase, and whatever the player has won.
import { PIGMENTS as P, TAU, blob, canvas, clamp, css, hash, impasto, lerp, mix, rng, smooth, stroke, tone } from './paint.js';
import { flowerOf, flowerSprite, paintFlower, paintLeaf, paintStem } from './flowers.js';

/** Umber darkness with light raking in from the left. `edge`: height of the table top, 0-1. */
export function paintRoom(ctx, w, h, { edge = 0.82, seed = 5, focus = 0.4, day = 0 } = {}) {
  const r = rng(seed);
  const wall = day ? [[33, 27, 20], [88, 74, 52], [168, 146, 108]] : [[15, 9, 5], [58, 37, 20], [134, 96, 54]];
  ctx.fillStyle = css(wall[0]);
  ctx.fillRect(0, 0, w, h);
  ctx.lineCap = 'round';
  const big = Math.max(w, h);
  const n = Math.round(1500);
  for (let i = 0; i < n; i++) {
    const x = r.in(-0.05, 1.05) * w; const y = r.in(-0.05, edge + 0.03) * h;
    // a shaft from the window falls across the wall, and dies towards the corners
    const along = (x / h) * 0.62 - y / h + 0.36;
    const shaft = smooth(0.42, 0, Math.abs(along + 0.05 * Math.sin(x / 90))) * smooth(1.25, 0.15, x / w);
    const glow = smooth(0.62, 0, Math.hypot(x / h - (focus * w) / h - 0.1, y / h - 0.4));
    const t = clamp(shaft * 0.62 + glow * 0.42 + (r() - 0.5) * 0.16);
    const c = t < 0.5 ? mix(wall[0], wall[1], t * 2) : mix(wall[1], wall[2], t * 2 - 1);
    const len = big * r.in(0.02, 0.06); const a = -0.62 + r.in(-0.45, 0.45);
    ctx.strokeStyle = css(c, 0.42);
    ctx.lineWidth = big * r.in(0.008, 0.026);
    ctx.beginPath(); ctx.moveTo(x - Math.cos(a) * len, y + Math.sin(a) * len); ctx.lineTo(x + Math.cos(a) * len, y - Math.sin(a) * len); ctx.stroke();
  }
  // the ledge: worn stone, bright where the light grazes its lip
  const top = edge * h; const lip = top + h * 0.055;
  const slab = ctx.createLinearGradient(0, top, 0, lip);
  slab.addColorStop(0, css(day ? [96, 78, 54] : [44, 29, 18])); slab.addColorStop(1, css(day ? [168, 142, 104] : [98, 70, 44]));
  ctx.fillStyle = slab; ctx.fillRect(0, top, w, lip - top);
  ctx.fillStyle = css([10, 6, 4]); ctx.fillRect(0, lip, w, h - lip);
  for (let i = 0; i < 420; i++) {
    const x = r() * w; const front = r() < 0.5;
    const y = front ? r.in(lip, h * 1.02) : r.in(top, lip);
    const lit = smooth(1, 0, Math.abs(x / w - focus * 0.7) * 1.5);
    const t = front ? (0.05 + lit * 0.17) * smooth(1.25, 0, (y - lip) / (h - lip)) : 0.16 + lit * 0.36 * smooth(top - h * 0.02, lip, y);
    ctx.strokeStyle = css(tone(P.brown, clamp(t + (r() - 0.5) * 0.06 + day * 0.12)), 0.5);
    ctx.lineWidth = h * r.in(0.004, 0.012);
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + w * r.in(0.02, 0.09), y + h * r.in(-0.002, 0.003)); ctx.stroke();
  }
  let px = 0; let py = lip;
  while (px < w) {
    const nx = px + r.in(6, 26); const ny = lip + (r() < 0.12 ? r.in(1, 4) : r.in(-0.8, 0.8));
    const lit = smooth(1, 0, Math.abs(px / w - focus * 0.7) * 1.4);
    stroke(ctx, [[px, py], [nx, ny]], h * 0.0042, tone(P.brown, 0.3 + lit * 0.62), { taper: 0, alpha: 0.9 });
    px = nx; py = ny;
  }
}

const shadowOn = (ctx, x, y, rx, ry, a = 0.5) => {
  ctx.save(); ctx.translate(x + rx * 0.5, y); ctx.scale(1, ry / rx);
  const g = ctx.createRadialGradient(0, 0, rx * 0.2, 0, 0, rx * 1.35);
  g.addColorStop(0, `rgba(5,2,1,${a})`); g.addColorStop(1, 'rgba(5,2,1,0)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, rx * 1.4, 0, TAU); ctx.fill(); ctx.restore();
};

/** The studio window mirrored in anything glossy. */
function pane(ctx, x, y, w, h, a = 0.75) {
  ctx.save(); ctx.translate(x, y); ctx.transform(1, 0.16, -0.34, 1, 0, 0);
  for (const [i, j] of [[0, 0], [1, 0], [0, 1], [1, 1], [0, 2], [1, 2]]) {
    ctx.fillStyle = css(tone(P.white, 0.94 - i * 0.12 - j * 0.1), a * (1 - j * 0.3 - i * 0.2));
    ctx.beginPath(); ctx.moveTo(i * w * 0.5, j * h * 0.35); ctx.quadraticCurveTo(w * (i * 0.5 + 0.22), h * (j * 0.35 - 0.03), w * (i * 0.5 + 0.44), j * h * 0.35); ctx.lineTo(w * (i * 0.5 + 0.44 + j * 0.02), h * (j * 0.35 + 0.29)); ctx.quadraticCurveTo(w * (i * 0.5 + 0.22), h * (j * 0.35 + 0.27), w * (i * 0.5 + j * 0.02), h * (j * 0.35 + 0.29)); ctx.fill();
  }
  ctx.restore();
}

/** Vase with its neck at x, y(neck); the foot stands at y0. */
export function paintVase(ctx, x, neck, y0, wide, kind, seed, stems = []) {
  const h = y0 - neck; const ry = h * 0.4; const cy = y0 - ry - h * 0.07; const rx = wide / 2;
  shadowOn(ctx, x, y0, rx * 1.15, h * 0.09, 0.7);
  const shape = () => {
    ctx.beginPath();
    ctx.moveTo(x - rx * 0.42, neck);
    ctx.bezierCurveTo(x - rx * 0.3, neck + h * 0.12, x - rx * 0.4, neck + h * 0.16, x - rx * 0.78, cy - ry * 0.55);
    ctx.bezierCurveTo(x - rx * 1.2, cy + ry * 0.05, x - rx * 0.92, cy + ry * 0.82, x - rx * 0.36, y0 - h * 0.06);
    ctx.lineTo(x - rx * 0.5, y0); ctx.lineTo(x + rx * 0.5, y0); ctx.lineTo(x + rx * 0.36, y0 - h * 0.06);
    ctx.bezierCurveTo(x + rx * 0.92, cy + ry * 0.82, x + rx * 1.2, cy + ry * 0.05, x + rx * 0.78, cy - ry * 0.55);
    ctx.bezierCurveTo(x + rx * 0.4, neck + h * 0.16, x + rx * 0.3, neck + h * 0.12, x + rx * 0.42, neck);
    ctx.closePath();
  };
  ctx.save(); shape(); ctx.clip();
  if (kind === 'glass') {
    ctx.fillStyle = css([18, 17, 12]); ctx.fillRect(x - rx * 1.3, neck, rx * 2.6, h);
    const r = rng(seed);
    for (const s of stems) paintStem(ctx, x + s * rx * 0.3, neck - 4, x - s * rx * r.in(0.5, 0.95), y0 - h * r.in(0.1, 0.24), wide * 0.05, { bow: s * 0.15, stops: P.olive, dim: 0.62 });
    const g = ctx.createLinearGradient(x - rx, 0, x + rx, 0);
    g.addColorStop(0, 'rgba(120,130,92,.34)'); g.addColorStop(0.2, 'rgba(24,26,16,.42)'); g.addColorStop(0.7, 'rgba(20,20,12,.5)'); g.addColorStop(0.94, 'rgba(150,140,92,.42)'); g.addColorStop(1, 'rgba(30,26,14,.6)');
    ctx.fillStyle = g; ctx.fillRect(x - rx * 1.3, neck, rx * 2.6, h);
    // light gathers at the far side of a glass ball
    const c = ctx.createRadialGradient(x + rx * 0.45, cy + ry * 0.45, 0, x + rx * 0.45, cy + ry * 0.45, rx * 0.75);
    c.addColorStop(0, 'rgba(206,190,120,.34)'); c.addColorStop(1, 'rgba(206,190,120,0)');
    ctx.fillStyle = c; ctx.fillRect(x - rx * 1.3, neck, rx * 2.6, h);
    // glass is painted with a few curved drags of the brush
    ctx.lineCap = 'round';
    for (let i = 0; i < 60; i++) {
      const u = r.in(-1, 1); const a0 = r.in(-0.9, 0.5); const lit = u < -0.7 || u > 0.72;
      ctx.strokeStyle = css(tone(P.olive, lit ? r.in(0.5, 0.8) : r.in(0.05, 0.34)), lit ? 0.22 : 0.16); ctx.lineWidth = rx * r.in(0.02, 0.07);
      ctx.beginPath(); ctx.ellipse(x, cy, Math.abs(u) * rx * 1.02 + 1, ry * 1.12, 0, u < 0 ? Math.PI - a0 - 0.7 : a0, u < 0 ? Math.PI - a0 : a0 + 0.7); ctx.stroke();
    }
    for (let i = 0; i < 9; i++) { const bx = x + r.in(-0.6, 0.6) * rx; const by = cy + r.in(-0.4, 0.6) * ry; ctx.strokeStyle = 'rgba(236,228,190,.4)'; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.arc(bx, by, wide * r.in(0.004, 0.01), 0, TAU); ctx.stroke(); }
  } else {
    const stops = kind === 'bronze' ? P.gold : P.vermilion;
    blob(ctx, x, cy + ry * 0.05, rx * 1.08, ry * 1.25, stops, { seed, count: 420, size: 0.16, ambient: 0.03, gain: kind === 'bronze' ? 0.62 : 0.5, tint: P.brown, tintBy: () => 0.6, clipTo: false });
    blob(ctx, x, neck + h * 0.08, rx * 0.5, h * 0.14, stops, { seed: seed + 1, count: 90, size: 0.3, ambient: 0.03, gain: 0.55, tint: P.brown, tintBy: () => 0.6, clipTo: false });
    for (const [k, a] of [[-0.5, 0.6], [-0.4, 0.3], [0.62, 0.5], [0.72, 0.25]]) {
      ctx.strokeStyle = css(tone(P.gold, 0.72), a * 0.7); ctx.lineWidth = h * 0.012; ctx.beginPath(); ctx.ellipse(x, cy + ry * k - h * 0.03, rx * Math.sqrt(1 - k * k) * 1.08, ry * 0.14, 0, 0.15, Math.PI - 0.3); ctx.stroke();
    }
  }
  ctx.restore();
  // rim and foot
  ctx.strokeStyle = css(tone(kind === 'glass' ? P.white : P.gold, 0.62), 0.75); ctx.lineWidth = h * 0.014;
  ctx.beginPath(); ctx.ellipse(x, neck, rx * 0.42, h * 0.028, 0, 0.2, Math.PI + 0.3); ctx.stroke();
  ctx.strokeStyle = css(tone(kind === 'glass' ? P.white : P.gold, 0.5), 0.5);
  ctx.beginPath(); ctx.ellipse(x, y0 - h * 0.012, rx * 0.5, h * 0.022, 0, 0.1, Math.PI * 0.9); ctx.stroke();
  pane(ctx, x - rx * 0.58, cy - ry * 0.52, rx * 0.27, ry * 0.5, kind === 'glass' ? 0.6 : 0.24);
}

export function dew(ctx, x, y, s) {
  const g = ctx.createRadialGradient(x + s * 0.3, y + s * 0.4, 0, x, y, s);
  g.addColorStop(0, 'rgba(255,250,232,.62)'); g.addColorStop(0.7, 'rgba(120,80,60,.16)'); g.addColorStop(1, 'rgba(30,10,6,.42)');
  ctx.fillStyle = 'rgba(10,4,2,.4)'; ctx.beginPath(); ctx.ellipse(x + s * 0.35, y + s * 0.4, s, s * 1.1, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(x, y, s, s * 1.12, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = '#fffdf4'; ctx.beginPath(); ctx.arc(x - s * 0.36, y - s * 0.4, s * 0.24, 0, TAU); ctx.fill();
}

const legs = (ctx, s, rows, col = '#0c0705') => {
  ctx.strokeStyle = col; ctx.lineWidth = Math.max(0.6, s * 0.07); ctx.lineCap = 'round';
  for (const dx of rows) for (const side of [-1, 1]) { ctx.beginPath(); ctx.moveTo(dx * s, 0); ctx.lineTo((dx * 1.3 + 0.1) * s, side * s * 0.55); ctx.lineTo((dx * 1.7 + 0.05) * s, side * s * 0.85); ctx.stroke(); }
};
export const INSECTS = {
  fly(ctx, s) {
    legs(ctx, s, [-0.25, 0.05, 0.35]);
    blob(ctx, -0.45 * s, 0, s * 0.55, s * 0.3, P.black, { count: 40, gain: 1.1, size: 0.5, tint: P.blue });
    blob(ctx, 0.2 * s, 0, s * 0.32, s * 0.28, P.black, { count: 30, gain: 1.1, size: 0.5 });
    blob(ctx, 0.56 * s, 0, s * 0.19, s * 0.24, P.crimson, { count: 16, gain: 0.8, size: 0.5 });
    for (const k of [-1, 1]) { ctx.save(); ctx.rotate(k * 0.34); ctx.fillStyle = 'rgba(226,218,196,.36)'; ctx.strokeStyle = 'rgba(240,232,210,.6)'; ctx.lineWidth = s * 0.03; ctx.beginPath(); ctx.ellipse(-0.6 * s, k * 0.24 * s, s * 0.75, s * 0.25, 0, 0, TAU); ctx.fill(); ctx.stroke(); ctx.restore(); }
  },
  ladybird(ctx, s) {
    legs(ctx, s * 0.8, [-0.3, 0, 0.3]);
    blob(ctx, 0.5 * s, 0, s * 0.24, s * 0.3, P.black, { count: 20, gain: 1, size: 0.5 });
    blob(ctx, 0, 0, s * 0.56, s * 0.48, P.vermilion, { count: 60, gain: 0.95, ambient: 0.16, size: 0.4 });
    ctx.fillStyle = '#120605';
    for (const [a, b] of [[-0.24, 0.2], [0.14, 0.24], [-0.24, -0.2], [0.14, -0.24], [0.32, 0]]) { ctx.beginPath(); ctx.arc(a * s, b * s, s * 0.09, 0, TAU); ctx.fill(); }
    ctx.strokeStyle = '#120605'; ctx.lineWidth = s * 0.04; ctx.beginPath(); ctx.moveTo(-0.55 * s, 0); ctx.lineTo(0.36 * s, 0); ctx.stroke();
    ctx.fillStyle = 'rgba(255,248,232,.85)'; ctx.beginPath(); ctx.ellipse(-0.1 * s, -0.28 * s, s * 0.12, s * 0.05, 0.2, 0, TAU); ctx.fill();
  },
  butterfly(ctx, s, seed = 1) {
    const r = rng(seed); const [a, b] = r.pick([[P.vermilion, P.black], [P.blue, P.white], [P.white, P.black], [P.yellow, P.plum]]);
    for (const [ang, len, wide] of [[-0.5, 1.5, 0.52], [-2.1, 1.1, 0.5], [0.15, 1.35, 0.44], [-2.75, 0.95, 0.44]]) {
      const wing = { a, b, seed: seed + Math.round(ang * 9), kind: 'wing', size: 1, phase: 2, edging: 1, streaks: 3, turn: 0, heart: null, pitch: 24, nod: true, petals: [{ phi: -Math.PI / 2, layer: 0, r0: 0, len: 1, wid: wide, m: 0.72, point: 0.1, closed: [0, 0], open: [0, 8], sweep: 1, bend: [1, 0.6], ruffle: 0.03, waves: 3, edge: 1 }] };
      paintFlower(ctx, wing, 0, 0, s * len, { lean: ang + Math.PI / 2 - 0.6, pitch: 24, detail: 1.2 });
    }
    ctx.save(); ctx.rotate(-1); blob(ctx, 0, 0, s * 0.56, s * 0.11, P.brown, { count: 26, gain: 0.8, size: 0.6 }); ctx.strokeStyle = '#1a0f08'; ctx.lineWidth = s * 0.03; for (const k of [-0.2, 0.2]) { ctx.beginPath(); ctx.moveTo(s * 0.5, 0); ctx.quadraticCurveTo(s * 0.9, k * s, s * 1.15, k * 1.8 * s); ctx.stroke(); } ctx.restore();
  },
  caterpillar(ctx, s) {
    for (let i = 8; i >= 0; i--) blob(ctx, (i - 4) * s * 0.23, -Math.sin((i / 8) * Math.PI) * s * 0.42, s * 0.19, s * 0.2, i ? P.olive : P.brown, { count: 18, ambient: 0.2, gain: 0.8, size: 0.6, seed: i + 2 });
  },
  snail(ctx, s) {
    ctx.save(); blob(ctx, 0.1 * s, 0.34 * s, s * 0.92, s * 0.17, P.brown, { count: 40, ambient: 0.2, gain: 0.8, size: 0.6 });
    ctx.strokeStyle = css(tone(P.brown, 0.6)); ctx.lineWidth = s * 0.05; for (const k of [0, 0.16]) { ctx.beginPath(); ctx.moveTo((0.86 + k * 0.4) * s, 0.28 * s); ctx.lineTo((1.05 + k) * s, -0.1 * s); ctx.stroke(); }
    for (let i = 0; i < 26; i++) { const a = i * 0.52; const d = s * 0.5 * (1 - i / 30); blob(ctx, Math.cos(a) * d * 0.5 - s * 0.1, Math.sin(a) * d * 0.5 - s * 0.06, d * 0.72, d * 0.68, i % 4 < 2 ? P.apricot : P.brown, { count: 14, ambient: 0.14, gain: 0.8, size: 0.5, seed: i }); }
    ctx.restore();
  },
};

/** The lemon every Dutch table needs, its peel hanging over the edge. */
export function paintLemon(ctx, x, y, s, lip, seed = 3) {
  shadowOn(ctx, x + s * 0.2, y + s * 0.62, s * 1.1, s * 0.25, 0.65);
  const peel = [];
  for (let i = 0; i <= 60; i++) {
    const t = i / 60;
    peel.push([x + s * (0.55 + 0.62 * t + Math.sin(t * 9.5 + 0.4) * (0.42 - t * 0.1)), y + s * (0.3 + t * 2.3 + Math.cos(t * 9.5) * 0.16), Math.cos(t * 9.5 + 0.9), 1 - t * 0.35]);
  }
  for (let i = 1; i < peel.length; i++) {
    const [ax, ay] = peel[i - 1]; const [bx, by, turn, wide] = peel[i];
    const inside = turn > 0;
    const t = inside ? 0.5 + turn * 0.3 : 0.34 - turn * 0.34;
    ctx.lineCap = 'butt';
    ctx.strokeStyle = css(tone(P.black, 0.05), 0.35); ctx.lineWidth = s * 0.32 * wide * Math.max(0.25, Math.abs(turn)); ctx.beginPath(); ctx.moveTo(ax + s * 0.07, ay + s * 0.07); ctx.lineTo(bx + s * 0.07, by + s * 0.07); ctx.stroke();
    ctx.strokeStyle = css(tone(inside ? P.white : P.yellow, t)); ctx.lineWidth = s * 0.3 * wide * Math.max(0.2, Math.abs(turn)); ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke();
    ctx.strokeStyle = css(tone(inside ? P.yellow : P.yellow, inside ? 0.6 : 0.86), 0.8); ctx.lineWidth = s * 0.025; ctx.beginPath(); ctx.moveTo(ax - s * 0.13 * Math.abs(turn), ay); ctx.lineTo(bx - s * 0.13 * Math.abs(turn), by); ctx.stroke();
  }
  blob(ctx, x, y, s * 0.92, s * 0.7, P.yellow, { seed, count: 420, size: 0.13, ambient: 0.12, gain: 0.78, rot: -0.12, grain: 0.09 });
  blob(ctx, x - s * 0.92, y + s * 0.1, s * 0.16, s * 0.13, P.yellow, { seed: seed + 1, count: 30, ambient: 0.2, gain: 0.7, size: 0.5 });
  // the cut face
  ctx.save(); ctx.translate(x + s * 0.5, y - s * 0.02); ctx.rotate(-0.12);
  ctx.fillStyle = css(tone(P.white, 0.72)); ctx.beginPath(); ctx.ellipse(0, 0, s * 0.42, s * 0.6, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = css(tone(P.yellow, 0.56)); ctx.beginPath(); ctx.ellipse(s * 0.01, 0, s * 0.35, s * 0.51, 0, 0, TAU); ctx.fill();
  const r = rng(seed);
  for (let i = 0; i < 9; i++) for (let k = 0; k < 9; k++) {
    const a = (TAU * (i + r.in(0.18, 0.82))) / 9; const d = r.in(0.12, 0.92);
    ctx.strokeStyle = css(tone(P.yellow, r.in(0.52, 0.95)), 0.75); ctx.lineWidth = s * 0.04; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(Math.cos(a) * s * 0.33 * d, Math.sin(a) * s * 0.49 * d); ctx.lineTo(Math.cos(a) * s * 0.33 * Math.min(1, d + 0.14), Math.sin(a) * s * 0.49 * Math.min(1, d + 0.14)); ctx.stroke();
  }
  ctx.strokeStyle = css(tone(P.white, 0.84), 0.85); ctx.lineWidth = s * 0.024;
  for (let i = 0; i < 9; i++) { const a = (TAU * i) / 9; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * s * 0.35, Math.sin(a) * s * 0.51); ctx.stroke(); }
  ctx.restore();
}

// Where each win goes, in vase heights from the neck: middle first, then spreading. [x, y, depth]
const SLOTS = [[0.03, 0.72, 5], [-0.42, 0.5, 6], [0.44, 0.56, 6], [-0.03, 0.2, 9], [0.22, 1.16, 3], [-0.34, 1.04, 3], [0.6, 0.12, 8], [-0.62, 0.1, 8], [-0.06, 1.42, 1], [0.66, 0.96, 2], [-0.78, 0.74, 2], [0.32, -0.12, 10], [-0.34, -0.1, 10], [0.5, 1.46, 0], [-0.52, 1.4, 0], [0.92, 0.5, 1], [-0.98, 0.36, 1], [0.86, -0.06, 4], [-0.86, -0.16, 4], [0.18, 1.66, 0], [-0.84, 1.12, 0], [0.9, 1.3, 0], [-0.24, 1.64, 0], [1.1, 0.2, 0]];
export const FULL = SLOTS.length;
const CROWN = [0.08, 1.5, 2]; // the gambled tulip stands on top
const SIZE = [0.62, 0.8, 1, 1.2, 1.36];
const spriteCache = new Map();

/** Semper Augustus: white, feathered with crimson. The dearest flower ever sold. */
export const semper = (id) => ({ ...flowerOf(id, 'tulip'), a: P.crimson, b: P.white, edging: 0, second: 0 });

function placed(item, i, unit) {
  const [sx, sy, depth] = item.grade === 4 ? CROWN : SLOTS[i % SLOTS.length];
  const r = rng(hash(item.id) + i);
  const lean = Math.atan2(sx, 1.2) * 0.75 + r.in(-0.12, 0.12) + (item.grade ? 0 : (sx < 0 ? -0.9 : 0.9));
  const f = item.grade === 4 ? semper(item.id) : flowerOf(item.id);
  const s = unit * 0.335 * SIZE[item.grade];
  const box = Math.round(s * 3.1);
  const key = `${item.id}:${item.grade}:${box}:${i}`;
  if (!spriteCache.has(key)) {
    if (spriteCache.size > 160) spriteCache.clear();
    const pitch = f.nod ? f.pitch : clamp(f.pitch + (0.55 - sy) * 20 + r.in(-8, 8), 6, 78);
    spriteCache.set(key, flowerSprite(f, box, { size: s, open: [0.9, 0.62, 0.95, 1, 1][item.grade], flamed: item.grade >= 3, droop: item.grade ? 0 : 0.85, lean, pitch, dim: depth < 2 ? 0.34 : depth < 4 ? 0.14 : 0, detail: clamp(s / 34, 1, 2.6) }));
  }
  return { ...spriteCache.get(key), x: sx * unit, y: -sy * unit, depth, s, box, item, i, r };
}

/** Everything that is not a flower: painted once per vase and size. */
const settings = new Map();
function setting(seed, w, h, edge, vaseAt, unit) {
  const key = `${seed}:${w}:${h}:${edge}:${vaseAt}`;
  if (settings.has(key)) return settings.get(key);
  if (settings.size > 6) settings.clear();
  const r = rng(seed);
  const x = w * vaseAt; const foot = h * (edge + 0.028); const neck = foot - unit * 1.02;
  const back = canvas(w, h); const b = back.getContext('2d');
  paintRoom(b, w, h, { edge, seed: seed % 97, focus: vaseAt });
  const greens = [P.verdigris, P.verdigris, P.olive, P.olive];
  const leaf = (c, n, near) => {
    for (let i = 0; i < n; i++) {
      const a = lerp(-1.62, 1.62, (i + r.in(0.2, 0.8)) / n); const d = unit * r.in(0.12, 0.5) * (near ? 0.6 : 1.1);
      paintLeaf(c, x + Math.sin(a) * d, neck - Math.cos(a) * d * 0.9 - unit * 0.04, unit * r.in(0.42, 0.78), a * 1.05 + r.in(-0.2, 0.2), { seed: seed + i * 7 + (near ? 500 : 0), wide: r.in(0.1, 0.24), stops: r.pick(greens), bendTo: r.in(20, 96), detail: 1.2, dim: near ? 0.1 : 0.45 });
    }
  };
  // grasses and sprigs reach out behind
  for (let i = 0; i < 9; i++) {
    const a = r.in(-1.1, 1.1); const l = unit * r.in(1.2, 1.95); const tx = x + Math.sin(a) * l; const ty = neck - Math.cos(a) * l * 0.95;
    paintStem(b, tx, ty, x + r.in(-5, 5), neck, unit * 0.012, { bow: a * 0.08, stops: P.olive, dim: 0.35 });
    const buds = r() < 0.5 ? P.white : P.blue;
    for (let k = 0; k < 15; k++) { const u = r() * 0.34; const bx = lerp(tx, x, u) + r.in(-1, 1) * unit * 0.075; const by = lerp(ty, neck, u) + r.in(-1, 1) * unit * 0.05; blob(b, bx, by, unit * r.in(0.012, 0.024), unit * 0.02, buds, { count: 7, gain: 0.7, size: 0.8, seed: k }); }
  }
  leaf(b, 15, false);
  const front = canvas(w, h); const f = front.getContext('2d');
  paintVase(f, x, neck, foot, unit * 1.02, r.pick(['glass', 'glass', 'bronze', 'terracotta']), seed, [-0.9, -0.55, -0.2, 0.15, 0.5, 0.85]);
  leaf(f, 8, true);
  paintLemon(f, Math.max(unit * 0.26, x - unit * 0.98), foot + unit * 0.005 - unit * 0.12, unit * 0.2, 0, seed);
  if (r() < 0.6) { f.save(); f.translate(x + unit * 0.8, foot + unit * 0.02); INSECTS.snail(f, unit * 0.13); f.restore(); }
  const value = { back, front, unit, x, neck, foot };
  settings.set(key, value);
  return value;
}

/**
 * The still life of a sitting. `picture`: { seed, items: [{ id, grade }], fallen: [ids] }.
 * `skip` leaves out the last flower (it is about to be painted in). Returns { canvas, at(i) }.
 */
export function stillLife(picture, w, h, { edge = 0.8, vaseAt = 0.5, skip = 0, thick = true, varnish = true, unit = h * 0.272 } = {}) {
  const set = setting(picture.seed, Math.round(w), Math.round(h), edge, vaseAt, unit);
  const c = canvas(w, h); const ctx = c.getContext('2d');
  const { x, neck, foot } = set;
  ctx.drawImage(set.back, 0, 0);
  const all = picture.items.slice(0, FULL).map((it, i) => placed(it, i, unit)).sort((a, b) => a.depth - b.depth);
  const shown = all.filter((s) => s.i < picture.items.length - skip);
  for (const s of all) paintStem(ctx, x + s.x, neck + s.y, x + s.x * 0.12, neck + 4, unit * 0.024, { bow: s.x > 0 ? 0.1 : -0.1, stops: s.item.grade ? P.verdigris : P.olive, dim: 0.35 });
  const put = (s) => ctx.drawImage(s.canvas, x + s.x - s.box / 2, neck + s.y - s.box / 2);
  for (const s of shown.filter((q) => q.depth < 9)) put(s);
  ctx.drawImage(set.front, 0, 0);
  for (const s of shown.filter((q) => q.depth >= 9)) put(s);
  fallen(ctx, picture.fallen ?? [], { x, foot, unit, w });
  for (const s of shown) visitors(ctx, s, x + s.x - s.box / 2, neck + s.y - s.box / 2, unit);
  if (thick) impasto(c, 0.32);
  if (varnish) glaze(ctx, w, h);
  const spot = (i) => { const s = all.find((q) => q.i === i); return s && { x: x + s.x, y: neck + s.y, box: s.box, sprite: s.canvas }; };
  return { canvas: c, at: spot, unit, x, neck, foot };
}

/** Words that got away leave petals on the table. */
function fallen(ctx, ids, { x, foot, unit, w }) {
  ids.slice(-14).forEach((id, i) => {
    const f = flowerOf(id); const r = rng(hash(id) + i * 13);
    const px = clamp(x + unit * (0.42 + (i % 7) * 0.13 + r.in(-0.05, 0.05)) * (i % 3 === 2 ? -1 : 1), unit * 0.1, w - unit * 0.12); const py = foot + unit * r.in(-0.07, 0.08);
    ctx.save(); ctx.translate(px, py); ctx.scale(1, 0.62);
    paintLeaf(ctx, 0, 0, unit * r.in(0.15, 0.2), r.in(-2.4, 2.4), { seed: hash(id), wide: 0.42, stops: f.a, other: f.b, point: 0.1, bendTo: 60, detail: 1 });
    ctx.restore();
  });
}

/** A flower bought dear draws company: dew, then an insect. */
function visitors(ctx, s, ox, oy, unit) {
  if (s.item.grade < 2) return;
  const { r } = s; const seats = s.seat.filter((q) => q[2] > 0.3);
  for (let i = 0; i < (s.item.grade >= 3 ? 4 : 1) && seats.length; i++) { const q = r.pick(seats); dew(ctx, ox + q[0] + r.in(-4, 4), oy + q[1], unit * r.in(0.008, 0.014)); }
  if (s.item.grade >= 3 && seats.length && r() < 0.55) {
    const q = r.pick(seats); const kind = r.pick(['fly', 'ladybird', 'ladybird', 'fly', 'butterfly', 'caterpillar']);
    ctx.save(); ctx.translate(ox + q[0], oy + q[1]); ctx.rotate(r.in(-0.7, 0.7)); INSECTS[kind](ctx, unit * (kind === 'butterfly' ? 0.13 : 0.055), hash(s.item.id)); ctx.restore();
  }
}

/** Old varnish: warm, darker at the corners. */
export function glaze(ctx, w, h, a = 1) {
  const g = ctx.createRadialGradient(w * 0.42, h * 0.42, Math.min(w, h) * 0.3, w * 0.5, h * 0.5, Math.hypot(w, h) * 0.58);
  g.addColorStop(0, 'rgba(92,52,10,.05)'); g.addColorStop(1, `rgba(8,3,1,${0.62 * a})`);
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
}

/** Fine cracks and canvas weave, laid over the live scene. */
export function craquelure(w, h) {
  const c = canvas(w, h); const ctx = c.getContext('2d'); const r = rng(11);
  ctx.strokeStyle = 'rgba(0,0,0,.2)'; ctx.lineWidth = 0.6;
  for (let i = 0; i < (w * h) / 5200; i++) {
    let x = r() * w; let y = r() * h; let a = r() * TAU;
    ctx.beginPath(); ctx.moveTo(x, y);
    for (let k = 0; k < 7; k++) { a += r.in(-0.8, 0.8); x += Math.cos(a) * 9; y += Math.sin(a) * 9; ctx.lineTo(x, y); }
    ctx.stroke();
  }
  return c;
}

/** Dutch frame: rippled ebony with a gilt slip. Returns a canvas with the picture mounted in it. */
export function framed(picture, m) {
  const w = picture.width + m * 2; const h = picture.height + m * 2;
  const c = canvas(w, h); const ctx = c.getContext('2d');
  for (let i = 0; i < m; i++) {
    const u = i / m;
    const face = Math.sin(u * Math.PI * 1.6) * 0.5 + 0.5; // the moulding's curve
    const ripple = u > 0.12 && u < 0.32 ? 0.13 * (i % 3) : u > 0.62 && u < 0.76 ? 0.11 * (i % 2) : 0;
    const gilt = u > 0.88;
    const side = [0.62, 1, 0.34, 0.2]; // top, left, right, bottom against the window
    const col = (k) => css(tone(gilt ? P.gold : P.black, gilt ? 0.3 + side[k] * 0.45 : 0.16 + (face * 0.34 + ripple) * (0.35 + side[k])));
    ctx.lineWidth = 1.3;
    const l = i + 0.5; const R = w - i - 0.5; const B = h - i - 0.5;
    [[l, l, R, l, 0], [l, l, l, B, 1], [R, l, R, B, 2], [l, B, R, B, 3]].forEach(([a, b, d, e, k]) => { ctx.strokeStyle = col(k); ctx.beginPath(); ctx.moveTo(a, b); ctx.lineTo(d, e); ctx.stroke(); });
  }
  ctx.drawImage(picture, m, m);
  const g = ctx.createLinearGradient(m, m, m + 26, m + 20); g.addColorStop(0, 'rgba(0,0,0,.65)'); g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g; ctx.fillRect(m, m, picture.width, picture.height);
  return c;
}
