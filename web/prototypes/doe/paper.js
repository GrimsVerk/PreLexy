// Paper, scissors, marker, photocopier. Everything visible is cut out here, by code.
// A sprite is three slightly different cut-outs of the same thing; cycling them makes it "boil".

export const INK = '#1a1410';
export const C = {
  red: '#e8371f', blue: '#1f4bd8', sun: '#ffc60a', green: '#0f9460', pink: '#ff8fb6', sky: '#7ecbf0',
  white: '#f7f3e8', orange: '#ff7d1a', brown: '#9a5a2c', lilac: '#b79bea', grey: '#c2bdb0', dark: '#3a322c', mint: '#a5e3c0',
};
export const SCRAPS = [C.red, C.sun, C.white, C.sky, C.pink, C.white, C.green, C.orange, C.white, C.lilac];

export function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const hash = (s) => [...s].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619), 2166136261) >>> 0;
export function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h));
  return c;
}

let grainTile;
function grain() {
  if (grainTile) return grainTile;
  grainTile = canvas(220, 220);
  const g = grainTile.getContext('2d');
  const im = g.createImageData(220, 220);
  const r = seeded(7);
  for (let i = 0; i < im.data.length; i += 4) {
    const v = r();
    const dark = v < 0.5;
    im.data[i] = im.data[i + 1] = im.data[i + 2] = dark ? 0 : 255;
    im.data[i + 3] = v > 0.996 || v < 0.004 ? 90 : Math.abs(v - 0.5) * 44;
  }
  g.putImageData(im, 0, 0);
  g.lineWidth = 0.7;
  for (let i = 0; i < 60; i++) { // paper fibres
    g.strokeStyle = r() < 0.5 ? 'rgba(0,0,0,.10)' : 'rgba(255,255,255,.22)';
    const x = r() * 220, y = r() * 220, a = r() * 7;
    g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 6 * Math.cos(a), y + 6 * Math.sin(a), x + 12 * Math.cos(a + 0.6), y + 12 * Math.sin(a + 0.6)); g.stroke();
  }
  return grainTile;
}
export function grainOver(g, w, h, op = 'source-atop') {
  g.save();
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalCompositeOperation = op;
  g.fillStyle = g.createPattern(grain(), 'repeat');
  g.fillRect(0, 0, w, h);
  g.restore();
}

/** Drawing tools with shaky hands. Units: a thing is about 200 wide, 0,0 in its middle. */
export class Pen {
  constructor(g, seed, frame) {
    this.g = g;
    this.shape = seeded(seed);          // the same in every frame: how it was cut
    this.boil = seeded(seed * 31 + frame + 1); // different every frame: how it wobbles
    this.eyes = [];
  }
  p(pts, rough = 1.6) {
    return pts.map(([x, y]) => [x + (this.shape() - 0.5) * 2 * rough + (this.boil() - 0.5) * 2.2, y + (this.shape() - 0.5) * 2 * rough + (this.boil() - 0.5) * 2.2]);
  }
  trace(pts, close = true) {
    const { g } = this;
    g.beginPath();
    pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    if (close) g.closePath();
  }
  poly(points, fill, { line = 4.5, shade = 0.5, rough = 1.6, ink = INK } = {}) {
    const { g } = this;
    const pts = this.p(points, rough);
    this.trace(pts);
    g.fillStyle = fill;
    g.fill();
    if (shade) this.dots(pts, shade);
    if (line) {
      g.lineJoin = g.lineCap = 'round';
      g.strokeStyle = ink;
      g.lineWidth = line;
      this.trace(pts); g.stroke();
    }
    return this;
  }
  /** photocopier shading: black dots growing towards the lower right */
  dots(pts, amount) {
    const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
    const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    const w = x1 - x0, h = y1 - y0;
    if (Math.max(w, h) < 26) return;
    const { g } = this;
    g.save();
    this.trace(pts); g.clip();
    g.fillStyle = 'rgba(26,20,16,.82)';
    g.beginPath();
    const step = 6.4;
    for (let row = 0, y = y0; y < y1; y += step / 2, row++)
      for (let x = x0 + (row % 2) * (step / 2); x < x1; x += step) {
        const t = ((x - x0) / w) * 0.45 + ((y - y0) / h) * 0.75 - (1 - amount * 0.62);
        if (t <= 0) continue;
        const r = Math.min(2.7, 0.5 + t * 5);
        g.moveTo(x + r, y); g.arc(x, y, r, 0, 7);
      }
    g.fill();
    g.restore();
  }
  blob(x, y, rx, ry, fill, o = {}) {
    const n = o.n ?? Math.max(9, Math.min(18, Math.round((rx + ry) / 6)));
    const a0 = this.shape() * 3, rot = o.rot ?? 0;
    const pts = Array.from({ length: n }, (_, i) => {
      const a = a0 + (i / n) * Math.PI * 2, k = 0.97 + this.shape() * 0.07;
      const u = Math.cos(a) * rx * k, v = Math.sin(a) * ry * k;
      return [x + u * Math.cos(rot) - v * Math.sin(rot), y + u * Math.sin(rot) + v * Math.cos(rot)];
    });
    return this.poly(pts, fill, { rough: 0.6, ...o });
  }
  box(x, y, w, h, fill, o = {}) {
    return this.poly([[x, y], [x + w, y], [x + w, y + h], [x, y + h]], fill, { rough: 2.4, ...o });
  }
  line(points, width = 5, color = INK) {
    const { g } = this;
    g.strokeStyle = color; g.lineWidth = width; g.lineJoin = g.lineCap = 'round';
    this.trace(this.p(points, 0.8), false); g.stroke();
    return this;
  }
  arc(x, y, r, a, b, width = 5, color = INK) {
    const n = 9;
    return this.line(Array.from({ length: n }, (_, i) => { const t = a + ((b - a) * i) / (n - 1); return [x + r * Math.cos(t), y + r * Math.sin(t)]; }), width, color);
  }
  txt(s, x, y, size, color = INK, font = 'Alfa Slab One') {
    const { g } = this;
    g.save(); g.translate(x, y); g.rotate((this.boil() - 0.5) * 0.04);
    g.font = `${size}px "${font}", sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = color;
    g.fillText(s, 0, 0); g.restore();
    return this;
  }
  eye(x, y, r) { this.eyes.push({ x, y, r }); return this; }
}

/** Give a drawing its white scissor margin and paper grain. */
export function cutOut(art, border, color = '#fffdf6') {
  const w = art.width, h = art.height;
  const mask = canvas(w, h), m = mask.getContext('2d');
  m.drawImage(art, 0, 0);
  m.globalCompositeOperation = 'source-in';
  m.fillStyle = color; m.fillRect(0, 0, w, h);
  const out = canvas(w, h), g = out.getContext('2d');
  for (let i = 0; i < 14; i++) g.drawImage(mask, Math.cos(i * 0.449) * border, Math.sin(i * 0.449) * border);
  g.drawImage(art, 0, 0);
  grainOver(g, w, h);
  return out;
}
export function shadowOf(img) {
  const c = canvas(img.width / 2, img.height / 2), g = c.getContext('2d');
  g.drawImage(img, 0, 0, c.width, c.height);
  g.globalCompositeOperation = 'source-in';
  g.fillStyle = '#1a1410'; g.fillRect(0, 0, c.width, c.height);
  return c;
}

let K = 1.6;
export const setDetail = (k) => { K = k; };
export let FRAMES = 3;
export const still = () => { FRAMES = 1; };

/** Build a sprite from a drawing function. half = [half width, half height] in units. */
export function makeSprite(name, draw, half = [112, 112], { border = 5 } = {}) {
  const [hw, hh] = half;
  const frames = [];
  let eyes = [];
  for (let f = 0; f < FRAMES; f++) {
    const art = canvas(hw * 2 * K, hh * 2 * K), g = art.getContext('2d');
    g.scale(K, K); g.translate(hw, hh);
    const pen = new Pen(g, hash(name), f);
    draw(pen);
    if (!f) eyes = pen.eyes;
    frames.push(border ? cutOut(art, border * K) : art);
  }
  return { name, frames, shadow: shadowOf(frames[0]), eyes, hw, hh };
}

/** Rip a piece out of a sprite (a bite). Returns a new sprite. */
export function bitten(sp, bites) {
  const frames = sp.frames.map((f) => {
    const c = canvas(f.width, f.height), g = c.getContext('2d'), k = f.width / (sp.hw * 2);
    g.drawImage(f, 0, 0);
    g.globalCompositeOperation = 'destination-out';
    g.beginPath();
    for (const [x, y, r] of bites) for (let i = -2; i <= 2; i++) { const bx = (x + sp.hw + i * r * 0.36) * k, by = (y + sp.hh + Math.abs(i) * -r * 0.16) * k; g.moveTo(bx + r * k * 0.36, by); g.arc(bx, by, r * k * 0.36, 0, 7); g.rect(bx - r * k * 0.3, by - r * k * 1.4, r * k * 0.6, r * k * 1.4); }
    g.fill();
    return c;
  });
  return { ...sp, frames, shadow: shadowOf(frames[0]) };
}

/** Per-pixel photocopier: grey picture in, black dots on white paper out. */
export function photocopy(c, cell, paper = [247, 243, 232]) {
  const g = c.getContext('2d'), im = g.getImageData(0, 0, c.width, c.height), d = im.data;
  const f = Math.PI / cell;
  for (let y = 0, i = 0; y < c.height; y++)
    for (let x = 0; x < c.width; x++, i += 4) {
      if (d[i + 3] < 90) { d[i + 3] = 0; continue; }
      const lum = d[i] / 255;
      const screen = 0.5 + 0.5 * Math.cos((x + y) * f) * Math.cos((x - y) * f);
      const ink = lum < 0.14 + screen * 0.72;
      d[i] = ink ? 26 : paper[0]; d[i + 1] = ink ? 20 : paper[1]; d[i + 2] = ink ? 16 : paper[2]; d[i + 3] = 255;
    }
  g.putImageData(im, 0, 0);
  return c;
}

export function tornLine(r, x0, x1, y, wobble, step = 9) {
  const pts = [];
  let drift = 0;
  for (let x = x0; x <= x1 + step; x += step * (0.5 + r())) {
    drift = drift * 0.86 + (r() - 0.5) * wobble * 0.8;
    pts.push([x, y + drift + (r() - 0.5) * wobble * 0.5]);
  }
  return pts;
}

/** A whole-screen background: crumpled sheet with one or more torn sheets glued on. */
export function backdrop(W, H, dpr, [base, floor], seed, horizon = 0.7) {
  const c = canvas(W * dpr, H * dpr), g = c.getContext('2d'), r = seeded(seed);
  g.scale(dpr, dpr);
  g.fillStyle = base; g.fillRect(0, 0, W, H);
  const rays = seed % 3;
  if (rays === 0) { // sunburst of cut strips
    const cx = W * 0.5, cy = H * horizon * 0.85, R = Math.hypot(W, H);
    g.fillStyle = 'rgba(255,255,255,.17)';
    for (let i = 0; i < 14; i++) { const a = (i / 14) * 6.283 + r() * 0.06, b = a + 0.2 + r() * 0.05; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + R * Math.cos(a), cy + R * Math.sin(a)); g.lineTo(cx + R * Math.cos(b), cy + R * Math.sin(b)); g.fill(); }
  } else if (rays === 1) { // fat dots, cut out one by one
    g.fillStyle = 'rgba(26,20,16,.10)';
    for (let y = 0, k = 0; y < H; y += 62, k++) for (let x = (k % 2) * 36; x < W + 40; x += 72) { g.beginPath(); for (let i = 0; i < 9; i++) { const a = i * 0.7, q = 15 + r() * 4; g.lineTo(x + q * Math.cos(a), y + q * Math.sin(a)); } g.fill(); }
  } else { // marker hatching
    g.strokeStyle = 'rgba(255,255,255,.22)'; g.lineWidth = 9; g.lineCap = 'round';
    for (let i = -8; i < 26; i++) { const x = (i / 18) * W * 1.3; g.beginPath(); g.moveTo(x + r() * 20, -20); g.lineTo(x - H * 0.3 + r() * 24, H * horizon + 30); g.stroke(); }
  }
  for (let i = 0; i < 9; i++) { // folds
    const x = r() * W, y = r() * H, a = r() * 6.3, l = 160 + r() * 400;
    const lg = g.createLinearGradient(x, y, x - Math.sin(a) * 46, y + Math.cos(a) * 46);
    lg.addColorStop(0, r() < 0.5 ? 'rgba(255,255,255,.17)' : 'rgba(0,0,0,.11)'); lg.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = lg; g.beginPath(); g.moveTo(x, y); g.lineTo(x + l * Math.cos(a), y + l * Math.sin(a)); g.lineTo(x + l * Math.cos(a) - 90 * Math.sin(a), y + l * Math.sin(a) + 90 * Math.cos(a)); g.lineTo(x - 90 * Math.sin(a), y + 90 * Math.cos(a)); g.fill();
  }
  const sheet = (y, color, tilt) => {
    const edge = tornLine(r, -12, W + 12, y, 13).map(([x, yy]) => [x, yy + (x / W - 0.5) * tilt]);
    const fill = (dy, col, extra = 0) => { g.fillStyle = col; g.beginPath(); g.moveTo(-20, H + 20); edge.forEach(([x, yy]) => g.lineTo(x, yy + dy + (extra ? (r() - 0.5) * extra : 0))); g.lineTo(W + 20, H + 20); g.fill(); };
    g.save(); g.shadowColor = 'rgba(20,12,6,.45)'; g.shadowBlur = 14 * dpr; g.shadowOffsetY = -3 * dpr; fill(-7, '#fffaf0', 5); g.restore();
    fill(0, color);
  };
  sheet(H * horizon, floor, (r() - 0.5) * 40);
  grainOver(g, c.width, c.height, 'source-over');
  return c;
}

const FONTS = ['Alfa Slab One', 'Anton', 'Londrina Solid', 'Rubik Mono One', 'Abril Fatface'];
/** Ransom-note lettering. "de vis" gives the article its own small scrap: de blue, het yellow. */
export function ransom(text, { article = null, shout = true } = {}) {
  const body = article ? text.slice(article.length + 1) : text;
  const r = seeded(hash(text));
  const letters = [];
  let x = 0, lastFill = null;
  const probe = canvas(4, 4).getContext('2d');
  if (article) {
    probe.font = '46px "Londrina Solid", sans-serif';
    const w = probe.measureText(article).width + 26;
    letters.push({ ch: article, x, w, h: 64, dy: 16, size: 46, font: 'Londrina Solid', fill: article === 'het' ? C.sun : C.blue, ink: article === 'het' ? INK : C.white, rot: -0.07 });
    x += w + 8;
  }
  const chars = [...(shout ? body.toUpperCase() : body)];
  chars.forEach((ch) => {
    if (ch === ' ' || ch === '-') { x += 26; return; }
    const font = FONTS[Math.floor(r() * FONTS.length)];
    const size = { 'Anton': 88, 'Londrina Solid': 98, 'Rubik Mono One': 70, 'Abril Fatface': 86 }[font] ?? 78;
    probe.font = `${size}px "${font}", sans-serif`;
    const w = Math.max(38, probe.measureText(ch).width + 18 + r() * 8);
    let fill;
    do fill = SCRAPS[Math.floor(r() * SCRAPS.length)]; while (fill === lastFill);
    lastFill = fill;
    const dark = [C.red, C.green, C.blue].includes(fill);
    letters.push({ ch, x, w, h: 104 + r() * 14, dy: (r() - 0.5) * 12, size, font, fill: r() < 0.14 ? INK : fill, ink: dark ? C.white : INK, rot: (r() - 0.5) * 0.17 });
    if (letters.at(-1).fill === INK) letters.at(-1).ink = C.white;
    x += w - 4;
  });
  const hw = x / 2 + 16, hh = 78;
  const sp = makeSprite(`ransom ${text}`, (p) => {
    const { g } = p;
    for (const l of letters) {
      g.save();
      g.translate(-x / 2 + l.x + l.w / 2, l.dy); g.rotate(l.rot + (p.boil() - 0.5) * 0.035);
      const w = l.w / 2, h = l.h / 2;
      g.shadowColor = 'rgba(20,12,6,.5)'; g.shadowBlur = 5; g.shadowOffsetX = 2; g.shadowOffsetY = 3;
      p.poly([[-w, -h], [-w * 0.2, -h + 3], [w, -h], [w - 2, h * 0.2], [w, h], [0, h - 3], [-w, h]], l.fill, { line: 0, shade: 0, rough: 3 });
      g.shadowColor = 'transparent';
      g.font = `${l.size}px "${l.font}", sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = l.ink;
      g.fillText(l.ch, 0, l.size * 0.05);
      g.restore();
    }
  }, [hw, hh], { border: 0 });
  sp.frames.forEach((f) => grainOver(f.getContext('2d'), f.width, f.height));
  return sp;
}

/** Torn outline for page elements: a polygon() for clip-path. */
export function tornClip(seed, rough = 6) {
  const r = seeded(seed), a = [];
  const n = 26, j = () => r() * rough;
  for (let i = 0; i <= n; i++) a.push(`${(i / n) * 100}% ${j().toFixed(1)}px`);
  for (let i = 1; i < 9; i++) a.push(`calc(100% - ${j().toFixed(1)}px) ${(i / 9) * 100}%`);
  for (let i = n; i >= 0; i--) a.push(`${(i / n) * 100}% calc(100% - ${j().toFixed(1)}px)`);
  for (let i = 8; i > 0; i--) a.push(`${j().toFixed(1)}px ${(i / 9) * 100}%`);
  return `polygon(${a.join(',')})`;
}
