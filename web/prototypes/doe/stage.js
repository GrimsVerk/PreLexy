// The table under the stop-motion camera: actors, a clock that ticks 12 times a second, one hand.
import { backdrop, FRAMES, hash, INK, seeded, C } from './paper.js';

const cv = document.getElementById('stage');
const g = cv.getContext('2d');
export const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

export const S = {
  W: 0, H: 0, dpr: 1, tall: false,
  t: 0, tick: 0, freeze: 0,
  actors: [], paint: [], over: [], bits: [],
  bg: null, oldBg: null, bgAt: 1,
  dark: 0, shake: 0,
  look: { x: 0, y: 0 },          // what every googly eye looks at
  input: null, held: false,
  slash: [],
};

function size() {
  S.W = innerWidth; S.H = innerHeight;
  S.dpr = Math.min(devicePixelRatio || 1, 2);
  S.tall = S.W < S.H * 0.85;
  S.low = !S.tall && S.H < 600; // a wide, short window: labels shrink with the table
  cv.width = S.W * S.dpr; cv.height = S.H * S.dpr;
  S.look = { x: S.W / 2, y: S.H / 2 };
  if (S.bgSpec) S.bg = backdrop(S.W, S.H, S.dpr, ...S.bgSpec);
  S.onresize?.();
}
addEventListener('resize', size);
size();

export function setBackdrop(colors, seed, horizon) {
  S.oldBg = S.bg;
  S.bgSpec = [colors, seed, horizon];
  S.bg = backdrop(S.W, S.H, S.dpr, ...S.bgSpec);
  if (S.oldBg && !calm) { S.bgAt = 0; tw(S, { bgAt: 1 }, 260, 'out'); } else S.bgAt = 1;
}

// ---- actors
export class Actor {
  constructor(sprite, o = {}) {
    Object.assign(this, { sprite, x: 0, y: 0, size: 160, sx: 1, sy: 1, rot: 0, alpha: 1, z: 1, split: 0, eyes: 'look', wob: 1, extras: [], jolt: 0, tag: null, seed: Math.random() * 99 }, o);
  }
  get r() { return this.size / 2; }
  get k() { return this.size / 200; }
}
export const add = (sprite, o) => { const a = new Actor(sprite, o); S.actors.push(a); return a; };
export const drop = (...list) => { for (const a of list) { const i = S.actors.indexOf(a); if (i >= 0) S.actors.splice(i, 1); } };

// ---- time
const jobs = new Set();
const EASE = {
  lin: (p) => p, in: (p) => p * p, out: (p) => 1 - (1 - p) ** 3,
  back: (p) => 1 + 2.9 * (p - 1) ** 3 + 1.9 * (p - 1) ** 2,
  io: (p) => (p < 0.5 ? 2 * p * p : 1 - 2 * (1 - p) ** 2),
};
export function tw(obj, to, ms, ease = 'out') {
  return new Promise((done) => {
    const from = {};
    for (const k in to) from[k] = obj[k];
    jobs.add({ obj, to, from, t0: S.t, ms: Math.max(1, ms), f: EASE[ease], done });
  });
}
/** Puts obj somewhere else after a resize; a move that is under way gets the new goal. */
export function place(obj, to) {
  for (const k in to) {
    const job = [...jobs].find((j) => j.obj === obj && k in j.to);
    if (job) job.to[k] = to[k]; else obj[k] = to[k];
  }
}
export const wait = (ms) => new Promise((done) => jobs.add({ t0: S.t, ms, done, to: {}, from: {}, f: EASE.lin }));
/** Runs fn every tick until it returns true; the returned function stops it. */
export function every(fn) { const j = { every: fn, t0: S.t, last: S.t }; jobs.add(j); return () => jobs.delete(j); }

function step() {
  for (const j of [...jobs]) {
    if (j.every) { const dt = S.t - j.last; j.last = S.t; if (j.every(S.t - j.t0, dt)) jobs.delete(j); continue; }
    const p = Math.min(1, (S.t - j.t0) / j.ms), e = j.f(p);
    for (const k in j.to) j.obj[k] = j.from[k] + (j.to[k] - j.from[k]) * e;
    if (p >= 1) { jobs.delete(j); j.done(); }
  }
  for (const b of S.bits) { b.x += b.vx; b.y += b.vy; b.vy += b.g; b.rot += b.vr; b.life -= 1; }
  S.bits = S.bits.filter((b) => b.life > 0 && b.y < S.H + 60);
  S.shake *= 0.6;
}

/** Scraps of paper flying out of a spot. */
export function confetti(x, y, n = 26, colors = [C.red, C.sun, C.sky, C.pink, C.white, C.green], power = 1) {
  if (calm) n = Math.min(n, 8);
  for (let i = 0; i < n; i++) {
    const a = Math.random() * 6.283, v = (8 + Math.random() * 26) * power;
    S.bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 14 * power, g: 4, rot: a, vr: Math.random() - 0.5, w: 8 + Math.random() * 16, h: 6 + Math.random() * 10, c: colors[i % colors.length], life: 16 + Math.random() * 12 });
  }
}
export const thump = (n) => { if (!calm) S.shake = Math.max(S.shake, n); };
export const hitStop = (ms) => { if (!calm) S.freeze = ms; };

// ---- drawing
const frameOf = (a) => Math.floor(S.tick / 2 + a.seed) % a.sprite.frames.length;

function image(a, img, part) {
  const { hw, hh } = a.sprite;
  if (part === undefined) { g.drawImage(img, -hw, -hh, hw * 2, hh * 2); return; }
  // two halves along a cut that leans a little
  g.save();
  g.beginPath();
  const s = part ? 1 : -1;
  g.moveTo(-26, -hh - 9); g.lineTo(-8, -40); g.lineTo(-14, 0); g.lineTo(4, 44); g.lineTo(20, hh + 9); g.lineTo(s * (hw + 9), hh + 9); g.lineTo(s * (hw + 9), -hh - 9);
  g.closePath(); g.clip();
  g.drawImage(img, -hw, -hh, hw * 2, hh * 2);
  g.restore();
}

function drawEyes(a) {
  if (a.eyes === 'none') return;
  const cos = Math.cos(-a.rot), sin = Math.sin(-a.rot);
  for (const e of a.sprite.eyes) {
    const half = a.split ? (e.x < 0 ? -1 : 1) : 0;
    const ex = e.x + half * a.split, ey = e.y;
    const wide = a.eyes === 'wide' ? 1.35 : 1;
    const r = e.r * wide;
    g.lineWidth = Math.max(3, r * 0.17); g.strokeStyle = INK;
    if (a.eyes === 'sleep') { g.beginPath(); g.arc(ex, ey, r * 0.8, 0.2, 2.94); g.lineWidth = r * 0.34; g.stroke(); continue; }
    g.fillStyle = '#fff'; g.beginPath(); g.arc(ex, ey, r, 0, 7); g.fill(); g.stroke();
    if (a.eyes === 'dizzy') { g.beginPath(); for (let i = 0; i < 22; i++) { const q = i * 0.62 + S.tick * 0.9; g.lineTo(ex + Math.cos(q) * r * i / 24, ey + Math.sin(q) * r * i / 24); } g.lineWidth = r * 0.14; g.stroke(); continue; }
    if (a.eyes === 'dead') { g.beginPath(); const q = r * 0.5; g.moveTo(ex - q, ey - q); g.lineTo(ex + q, ey + q); g.moveTo(ex + q, ey - q); g.lineTo(ex - q, ey + q); g.lineWidth = r * 0.3; g.stroke(); continue; }
    if (a.eyes === 'happy') { g.beginPath(); g.arc(ex, ey + r * 0.3, r * 0.55, 3.3, 6.1); g.lineWidth = r * 0.3; g.stroke(); continue; }
    const wx = S.look.x - (a.x + ex * a.k), wy = S.look.y - (a.y + ey * a.k), d = Math.hypot(wx, wy) || 1;
    const u = (wx * cos - wy * sin) / d, v = (wx * sin + wy * cos) / d, m = Math.min(1, d / 40) * r * 0.46;
    g.fillStyle = INK; g.beginPath();
    g.arc(ex + u * m * Math.sign(a.sx || 1) + Math.sin(S.tick * 1.7 + ex) * r * 0.05, ey + v * m, r * (a.eyes === 'wide' ? 0.28 : 0.48), 0, 7); g.fill();
  }
}

export function drawActor(a, eyesOnly = false) {
  if (a.alpha <= 0.01 || !a.sprite) return;
  const { sprite: sp } = a;
  const wob = a.wob && !calm ? (((S.tick >> 1) * 7 + ((a.seed * 10) | 0)) % 5 - 2) * 0.006 * a.wob : 0;
  const jx = a.jolt ? (Math.random() - 0.5) * a.jolt : 0, jy = a.jolt ? (Math.random() - 0.5) * a.jolt : 0;
  g.save();
  g.globalAlpha = Math.min(1, a.alpha);
  const base = () => { g.rotate(a.rot + wob); g.scale(a.sx * a.k, a.sy * a.k); };
  const img = sp.frames[frameOf(a) % sp.frames.length];
  if (!eyesOnly) {
    if (a.shadow !== 0) {
      g.save(); g.translate(a.x + jx + 5, a.y + jy + 9); base();
      g.globalAlpha *= 0.32;
      if (a.split) { g.save(); g.translate(-a.split, 0); image(a, sp.shadow, 0); g.restore(); g.translate(a.split, 0); image(a, sp.shadow, 1); } else image(a, sp.shadow);
      g.restore();
    }
    g.translate(a.x + jx, a.y + jy); base();
    if (a.split) { g.save(); g.translate(-a.split, a.split * 0.1); g.rotate(-a.split * 0.003); image(a, img, 0); g.restore(); g.save(); g.translate(a.split, a.split * 0.1); g.rotate(a.split * 0.003); image(a, img, 1); g.restore(); } else image(a, img);
  } else { g.translate(a.x, a.y); base(); }
  drawEyes(a);
  if (!eyesOnly) for (const e of a.extras) { const q = e.sprite; g.save(); g.translate(e.x, e.y); g.rotate(e.rot ?? 0); g.scale(e.k, e.k); g.drawImage(q.frames[S.tick % q.frames.length], -q.hw, -q.hh, q.hw * 2, q.hh * 2); g.restore(); }
  g.restore();
  if (a.tag && !eyesOnly) tagAt(a);
}

/** Keyboard number on a little round sticker. */
function tagAt(a) {
  if (!S.keys) return;
  const x = a.x + (a.tagX ?? a.r * 0.72), y = a.y + (a.tagY ?? -a.r * 0.72);
  g.save(); g.translate(x, y); g.rotate(-0.1);
  g.fillStyle = '#fffdf6'; g.strokeStyle = INK; g.lineWidth = 2.5; g.beginPath(); g.arc(0, 0, 14, 0, 7); g.fill(); g.stroke();
  g.fillStyle = INK; g.font = '19px "Londrina Solid", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(a.tag, 0, 1); g.restore();
}

export const marker = {
  /** fat marker line through points, slightly different each tick */
  line(pts, w = 7, color = INK, dash = null) {
    const r = seeded(((S.tick >> 1) % 3) * 77 + pts.length);
    g.save(); g.lineCap = g.lineJoin = 'round'; g.strokeStyle = color; g.lineWidth = w; if (dash) g.setLineDash(dash);
    g.beginPath(); pts.forEach(([x, y], i) => { const q = [x + (r() - 0.5) * 3, y + (r() - 0.5) * 3]; i ? g.lineTo(...q) : g.moveTo(...q); }); g.stroke(); g.restore();
  },
  arrow(pts, w = 7, color = INK, dash = null, head = w * 3) {
    marker.line(pts, w, color, dash);
    const [a, b] = [pts.at(-2), pts.at(-1)], q = Math.atan2(b[1] - a[1], b[0] - a[0]), l = head;
    marker.line([[b[0] - l * Math.cos(q - 0.6), b[1] - l * Math.sin(q - 0.6)], b, [b[0] - l * Math.cos(q + 0.6), b[1] - l * Math.sin(q + 0.6)]], w, color);
  },
};
/** Marker with a paper-white edge, so it reads on every colour. */
export const chalk = (pts, w, color, dash, arrow = true) => { const f = arrow ? marker.arrow : marker.line; f(pts, w + 7, '#fffdf6', null, w * 3); f(pts, w, color, dash, w * 3); };

export function label(text, x, y, size, { fill = '#fffdf6', ink = INK, rot = 0, width = 300, font = 'Londrina Solid', pad = 0.35 } = {}) {
  if (S.low) size *= Math.max(0.66, S.H / 680);
  g.save(); g.translate(x, y); g.rotate(rot + (calm ? 0 : (((S.tick >> 2) + hash(text)) % 3 - 1) * 0.006));
  g.font = `${size}px "${font}", sans-serif`;
  const lines = wrap(text, width);
  const w = Math.max(...lines.map((l) => g.measureText(l).width)) + size * pad * 2.4, h = lines.length * size * 1.02 + size * pad * 1.3;
  const r = seeded(hash(text));
  const path = (d) => { g.beginPath(); for (let i = 0; i <= 8; i++) g.lineTo(-w / 2 + (w * i) / 8 + d, -h / 2 + r() * 5 + d); for (let i = 8; i >= 0; i--) g.lineTo(-w / 2 + (w * i) / 8 + d, h / 2 - r() * 5 + d); g.closePath(); };
  g.fillStyle = 'rgba(26,20,16,.32)'; path(4); g.fill();
  g.fillStyle = fill; path(0); g.fill();
  g.fillStyle = ink; g.textAlign = 'center'; g.textBaseline = 'middle';
  lines.forEach((l, i) => g.fillText(l, 0, (i - (lines.length - 1) / 2) * size * 1.02 + size * 0.04));
  g.restore();
  return { w, h };
}
function wrap(text, width) {
  const out = [];
  let line = '';
  for (const w of text.split(' ')) { const next = line ? `${line} ${w}` : w; if (line && g.measureText(next).width > width) { out.push(line); line = w; } else line = next; }
  return [...out, line];
}

function draw() {
  const { W, H, dpr } = S;
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (S.shake > 0.5) g.translate((Math.random() - 0.5) * S.shake * 2, (Math.random() - 0.5) * S.shake * 2);
  if (S.bg) {
    if (S.bgAt < 1 && S.oldBg) {
      g.drawImage(S.oldBg, 0, 0, W, H);
      g.save(); g.shadowColor = 'rgba(0,0,0,.5)'; g.shadowBlur = 30; g.translate((1 - S.bgAt) * W * 1.1, 0); g.rotate((1 - S.bgAt) * 0.12); g.drawImage(S.bg, 0, 0, W, H); g.restore();
    } else g.drawImage(S.bg, -6, -6, W + 12, H + 12);
  }
  // backdrop pieces (z under 4), then marker drawings, then everything you can touch
  const all = [...S.actors].sort((a, b) => a.z - b.z), list = all.filter((a) => a.z >= 4);
  for (const a of all) if (a.z < 4) (a.draw ? a.draw(g, a) : drawActor(a));
  for (const p of S.paint) p(g);
  const lit = S.dark > 0.01 ? list.filter((a) => a.z >= 50) : null;
  for (const a of list) if (!lit || a.z < 50) (a.draw ? a.draw(g, a) : drawActor(a));
  if (lit) {
    g.fillStyle = `rgba(14,10,18,${S.dark * 0.96})`; g.fillRect(-20, -20, W + 40, H + 40);
    if (S.dark > 0.5) for (const a of list) if (a.z < 50 && a.eyes !== 'none' && !a.draw) drawActor(a, true);
    for (const a of lit) (a.draw ? a.draw(g, a) : drawActor(a));
  }
  for (const p of S.over) p(g);
  if (S.slash.length > 1) { marker.line(S.slash, 13, '#fffdf6'); marker.line(S.slash, 6, C.red); }
  for (const b of S.bits) { g.save(); g.translate(b.x, b.y); g.rotate(b.rot); g.fillStyle = b.c; g.fillRect(-b.w / 2, -b.h / 2, b.w, b.h); g.restore(); }
}

let last = performance.now(), acc = 0;
const TICK = 1000 / 12;
export let onTick = [];
function loop(now) {
  requestAnimationFrame(loop);
  const dt = Math.min(250, now - last); last = now; // a hidden tab simply stops the clock
  if (S.freeze > 0) { S.freeze -= dt; return; }
  acc += dt;
  const ticked = acc >= TICK;
  if (ticked) { const n = Math.floor(acc / TICK); acc -= n * TICK; S.t += n * TICK; S.tick += n; step(); onTick.forEach((f) => f(S.t)); }
  if ((ticked || S.held) && !S.blind) draw(); // S.blind: test runs without a picture
}
requestAnimationFrame(loop);

// ---- the hand (yours, the keyboard's or the demonstrator's)
const at = (e) => ({ x: e.clientX, y: e.clientY, t: performance.now() });
export const hand = { real: true };
cv.addEventListener('pointerdown', (e) => {
  S.touch = e.pointerType === 'touch'; if (S.touch) S.keys = false;
  try { cv.setPointerCapture(e.pointerId); } catch { /* synthetic pointer */ }
  S.look = at(e); S.held = true;
  if (S.tap?.(at(e))) return;
  if (!hand.busy) S.input?.down?.(at(e));
});
cv.addEventListener('pointermove', (e) => { S.look = at(e); if (!hand.busy) S.input?.move?.(at(e)); });
const up = (e) => { S.held = false; if (!hand.busy) S.input?.up?.(at(e)); };
cv.addEventListener('pointerup', up);
cv.addEventListener('pointercancel', up);
S.keys = matchMedia('(hover: hover) and (pointer: fine)').matches;
