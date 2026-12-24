// The book as a drawing: every piece is a drop, every word a weld between drops.
// Welds the player has made glow in the heat of how well they are known; the rest is a faint seam.
import { FACE, bare, heatColour } from './metal.js';

export class Map2D {
  constructor(canvas, book, heatOf) {
    Object.assign(this, { canvas, book, heatOf, view: { x: 0, y: 0, k: 1 }, chosen: null });
    canvas.addEventListener('pointerdown', (e) => { this.grab = { x: e.clientX, y: e.clientY, vx: this.view.x, vy: this.view.y, moved: 0 }; canvas.setPointerCapture(e.pointerId); });
    canvas.addEventListener('pointermove', (e) => { const g = this.grab; if (!g) return; const dx = e.clientX - g.x, dy = e.clientY - g.y; g.moved = Math.max(g.moved, Math.hypot(dx, dy)); this.view.x = g.vx + dx; this.view.y = g.vy + dy; this.draw(); });
    canvas.addEventListener('pointerup', (e) => { const g = this.grab; this.grab = null; if (g && g.moved < 7) this.choose(e.offsetX, e.offsetY); });
    canvas.addEventListener('wheel', (e) => { e.preventDefault(); this.zoom(Math.exp(-e.deltaY * 0.0015), e.offsetX, e.offsetY); }, { passive: false });
  }

  zoom(f, x = this.w / 2, y = this.h / 2) {
    const v = this.view, k = Math.max(0.35, Math.min(3.5, v.k * f)), s = k / v.k;
    v.x = x - this.w / 2 - (x - this.w / 2 - v.x) * s; v.y = y - this.h / 2 - (y - this.h / 2 - v.y) * s; v.k = k; this.draw();
  }

  #layout() {
    const nodes = new Map(), node = (k) => { if (!nodes.has(k)) { const a = nodes.size * 2.39996, r = 16 * Math.sqrt(nodes.size); nodes.set(k, { k, x: Math.cos(a) * r, y: Math.sin(a) * r, vx: 0, vy: 0, n: 0 }); } return nodes.get(k); };
    // busiest pieces first, so they start in the middle
    for (const [k] of [...this.book.uses].sort((a, b) => b[1].length - a[1].length)) node(k);
    this.edges = this.book.words.map((w) => { const a = node(w.parts[0]), b = node(w.parts.at(-1)); a.n++; b.n++; return { w, a, b }; });
    this.nodes = [...nodes.values()];
    for (let step = 0; step < 260; step++) {
      const cool = 1 - step / 260;
      for (let i = 0; i < this.nodes.length; i++) for (let j = i + 1; j < this.nodes.length; j++) {
        const p = this.nodes[i], q = this.nodes[j]; let dx = q.x - p.x, dy = q.y - p.y; const d2 = dx * dx * 0.6 + dy * dy * 1.5 + 30;
        if (d2 > 60000) continue;
        const f = 900 / d2; dx *= f * 0.12; dy *= f * 0.12; p.vx -= dx; p.vy -= dy; q.vx += dx; q.vy += dy;
      }
      for (const { a, b } of this.edges) { const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) + 0.1, f = (d - 62) * 0.045 / d; a.vx += dx * f / Math.sqrt(a.n); a.vy += dy * f / Math.sqrt(a.n); b.vx -= dx * f / Math.sqrt(b.n); b.vy -= dy * f / Math.sqrt(b.n); }
      for (const p of this.nodes) { p.vx -= p.x * 0.004; p.vy -= p.y * 0.006; p.x += p.vx * cool; p.y += p.vy * cool; p.vx *= 0.7; p.vy *= 0.7; }
    }
  }

  open() {
    if (!this.nodes) this.#layout();
    const d = Math.min(2, devicePixelRatio || 1);
    this.w = this.canvas.clientWidth; this.h = this.canvas.clientHeight; this.canvas.width = this.w * d; this.canvas.height = this.h * d; this.d = d;
    const lit = this.edges.filter((e) => this.heatOf(e.w) > 0);
    const spread = (list, f) => Math.max(120, ...list.map((e) => Math.max(Math.abs(e.a[f]), Math.abs(e.b[f]))));
    const k = Math.min(this.w / 2 / spread(this.edges, 'x'), this.h / 2 / spread(this.edges, 'y')) * 1.02;
    this.view = { x: 0, y: 0, k: Math.max(this.w < 640 ? 0.85 : 0.6, Math.min(1.4, k)) };
    if (lit.length) { const m = (f) => lit.reduce((s, e) => s + e.a[f] + e.b[f], 0) / lit.length / 2; this.view.x = -m('x') * this.view.k * 0.7; this.view.y = -m('y') * this.view.k * 0.7; }
    this.draw();
  }

  choose(x, y) {
    const v = this.view, wx = (x - this.w / 2 - v.x) / v.k, wy = (y - this.h / 2 - v.y) / v.k;
    let best = null, dist = 26 / v.k;
    for (const n of this.nodes) { const d = Math.hypot((n.x - wx) * 0.7, n.y - wy); if (d < dist) { dist = d; best = n; } }
    this.chosen = best; this.draw(); this.onchoose?.(best?.k ?? null);
  }

  draw() {
    const c = this.canvas.getContext('2d'), v = this.view;
    c.setTransform(this.d, 0, 0, this.d, 0, 0); c.clearRect(0, 0, this.w, this.h);
    c.translate(this.w / 2 + v.x, this.h / 2 + v.y); c.scale(v.k, v.k);
    const lit = new Set();
    c.lineCap = 'round';
    for (const pass of [0, 1]) for (const e of this.edges) {
      const h = this.heatOf(e.w);
      if (!!h !== !!pass) continue;
      const mine = this.chosen && (e.a === this.chosen || e.b === this.chosen);
      c.strokeStyle = h ? heatColour(Math.max(0.24, h), this.chosen && !mine ? 0.35 : 0.95) : `rgba(170,190,196,${mine ? 0.5 : 0.11})`;
      c.lineWidth = h ? 3.2 : 1;
      c.beginPath(); c.moveTo(e.a.x, e.a.y); c.lineTo(e.b.x, e.b.y); c.stroke();
      if (h) { for (const n of [e.a, e.b]) { n.h = Math.max(lit.has(n) ? n.h : 0, h); lit.add(n); } }
    }
    c.textAlign = 'center'; c.textBaseline = 'middle';
    for (const n of [...this.nodes].sort((a, b) => lit.has(a) - lit.has(b))) {
      const on = lit.has(n), size = 9 + Math.min(9, Math.sqrt(n.n) * 2.2);
      const hub = n.n > 5;
      if (!on) { c.fillStyle = `rgba(150,170,176,${hub ? 0.55 : 0.28})`; c.beginPath(); c.arc(n.x, n.y, hub ? 3.4 : 2, 0, 7); c.fill(); if (!hub && n !== this.chosen) continue; }
      c.font = `${size}px ${FACE}`;
      const w = c.measureText(n.k).width;
      c.fillStyle = on ? heatColour(Math.max(0.26, n.h)) : 'rgba(28,34,36,.92)';
      c.beginPath(); c.roundRect(n.x - w / 2 - 6, n.y - size * 0.72, w + 12, size * 1.44, size); c.fill();
      if (n === this.chosen) { c.strokeStyle = '#efe8d8'; c.lineWidth = 1.6; c.stroke(); }
      c.fillStyle = on ? (n.h < 0.35 ? '#f6e7d2' : '#2a0b02') : 'rgba(190,205,210,.75)';
      c.fillText(n.k, n.x, n.y + size * 0.05);
    }
  }
}
export { bare };
