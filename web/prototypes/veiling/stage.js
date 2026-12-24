// Everything you see during the auction: painting, lot flower, clock, crowd, falling petals.
import { canvas, clamp, hash, lerp, smooth, rng, PIGMENTS as P } from './paint.js';
import { flowerOf, paintFlower, paintLeaf, paintStem } from './flowers.js';
import { craquelure, semper, stillLife } from './scene.js';
import { PINS, RIVALS, portrait } from './rivals.js';

const $ = (id) => document.getElementById(id);
const REST = { widow: { look: -0.7, mouth: -0.3 }, baron: { look: -0.6, mouth: 0.3, brow: 0.2 }, monkey: { look: -0.9, brow: 0.2 } };

export class Stage {
  constructor({ reduced }) {
    this.reduced = reduced;
    this.price = 100;
    this.lots = []; // flowers up for sale: one, or two in a mixed lot
    this.pins = {};
    this.picture = { seed: 1, items: [], fallen: [] };
    this.fine = 2.6;
    for (const { id } of RIVALS) {
      const f = document.createElement('figure');
      f.id = id;
      $('crowd').append(f);
    }
    this.layout();
    let timer;
    addEventListener('resize', () => { clearTimeout(timer); timer = setTimeout(() => { if (innerWidth !== this.w || Math.abs(innerHeight - this.h) > 160) this.layout(); }, 120); });
    const loop = (t) => { this.#frame(t); requestAnimationFrame(loop); };
    requestAnimationFrame(loop);
  }

  layout() {
    const w = (this.w = innerWidth); const h = (this.h = innerHeight);
    const tall = (this.tall = w / h < 0.95);
    document.body.classList.toggle('portrait', tall);
    let g;
    if (tall) {
      const r = w * 1.16; const top = Math.max(200, h * 0.375); const cy = top + r; const swing = Math.asin((w / 2 - 20) / r);
      const ph = clamp(h * 0.135, 70, 118);
      g = { cx: w / 2, cy, r, a100: -Math.PI / 2 - swing, a0: -Math.PI / 2 + swing, sceneW: w, sceneH: top + 74, leftW: w, lotX: w / 2, lotY: top * 0.5, lotS: Math.min(w * 0.34, top * 0.4), fx: 20, fw: w - 40, fy: top + 84, ph, px: 12, pw: w - 24, band: 0.62, flag: 25 };
      g.fh = h - g.fy - ph - 8;
    } else {
      const r = Math.min(h * 0.566, w * 0.344); const cx = w - r * 0.745; const cy = h * 0.515;
      const up = Math.asin(clamp((cy - 44) / r, 0, 0.9)); const down = Math.asin(clamp((h - 50 - cy) / r, 0, 0.9));
      const left = cx - r; const fx = cx - r * 0.455; const ph = Math.min(h * 0.27, 230);
      g = { cx, cy, r, a100: Math.PI + up, a0: Math.PI - down, sceneW: w, sceneH: h, leftW: left, lotX: left * 0.5, lotY: h * 0.41, lotS: Math.min(left * 0.35, h * 0.26), fx, fw: w - fx - 34, fy: Math.max(60, h * 0.145), ph, px: fx - 26, pw: Math.min(w - fx, ph * 2.9), band: 1, flag: 44 };
      g.fh = h - g.fy - ph - 18;
      this.low = h < 620;
      if (this.low) { // a wide, short window: the crowd sits by the painting, the clock face is all for reading
        const aside = Math.min(ph, 130);
        Object.assign(g, { ph: aside, px: 14, pw: Math.min(left * 0.44, aside * 2.7), lotX: left * 0.66, fy: 40, fh: h - 58, fx: fx + 16, fw: g.fw - 16 });
      }
    }
    document.body.classList.toggle('low', !tall && this.low);
    this.g = g;
    const root = document.documentElement.style;
    for (const k of ['cx', 'cy', 'r', 'fx', 'fy', 'fw', 'fh', 'px', 'pw', 'ph']) root.setProperty(`--${k}`, g[k]);
    root.setProperty('--lift', Math.max(0, g.fy - 70));
    this.q = Math.min(devicePixelRatio || 1, tall ? 2 : Math.sqrt(1.9e6 / (g.sceneW * g.sceneH)), 2);
    const lot = $('lot');
    this.lotW = Math.min(w, g.leftW + g.r * 0.12); this.lotH = g.sceneH;
    this.lq = Math.min(devicePixelRatio || 1, 1.5);
    const c = canvas(this.lotW * this.lq, this.lotH * this.lq);
    lot.replaceWith(c); c.id = 'lot'; c.setAttribute('aria-hidden', 'true');
    c.style.width = `${this.lotW}px`; c.style.height = `${this.lotH}px`;
    this.lotC = c;
    $('cracks').style.background = `url(${craquelure(500, 500).toDataURL()})`;
    this.#ring();
    this.paint();
    for (const { id } of RIVALS) this.pose(id);
    for (const l of this.lots) this.#place(l);
    this.dirty = true;
  }

  /* ---- the still life behind it all ---- */
  options() {
    const { g } = this;
    return { edge: this.tall ? 0.8 : 0.82, vaseAt: g.lotX / g.sceneW, unit: Math.min(g.sceneH * 0.272, g.leftW * 0.4) * this.q };
  }
  render(picture = this.picture) { return stillLife(picture, this.g.sceneW * this.q, this.g.sceneH * this.q, this.options()); }
  paint(ready = this.render()) {
    this.scene = ready;
    for (const [id, k] of [['painting', 1], ['blurred', 1 / (5 * this.q)]]) {
      const c = $(id); const src = ready.canvas;
      c.width = Math.round(src.width * k); c.height = Math.round(src.height * k);
      const ctx = c.getContext('2d'); ctx.imageSmoothingQuality = 'high'; if (k < 1 && 'filter' in ctx) ctx.filter = 'blur(1.6px)'; ctx.drawImage(src, 0, 0, c.width, c.height); ctx.filter = 'none';
      if (k < 1) { ctx.fillStyle = 'rgba(10,5,2,.34)'; ctx.fillRect(0, 0, c.width, c.height); }
    }
  }

  /* ---- the lot ---- */
  show(ids, { open = 0.05, grand = false } = {}) {
    this.lots = ids.map((id, i) => {
      const l = { id, i, n: ids.length, f: grand ? semper(id) : flowerOf(id), open, to: open, speed: 1, droop: 0, flamed: grand, gone: 0, shiver: 0, pulse: 0 };
      this.#place(l);
      return l;
    });
    this.dirty = true;
    document.body.classList.add('lotting');
  }
  #place(l) {
    const { g, lq } = this; const s = g.lotS * (l.n > 1 ? 0.66 : 1);
    l.s = s; l.x = l.n > 1 ? g.lotX + (l.i ? 0.21 : -0.21) * Math.min(g.leftW, 700) : g.lotX;
    l.y = g.lotY + (l.n > 1 ? (l.i ? -0.1 : 0.06) * s : 0);
    const r = rng(l.f.seed + 9); const c = canvas(this.lotW * lq, this.lotH * lq); const ctx = c.getContext('2d'); ctx.scale(lq, lq);
    const up = Math.cos(l.f.pitch * Math.PI / 180) * s * 0.42; l.base = l.y + up;
    l.lean = r.in(-0.12, 0.12);
    const foot = this.lotH + 20; const fx = l.x + r.in(-0.25, 0.25) * s;
    paintStem(ctx, l.x, l.base, fx, foot, s * 0.075, { bow: r.in(-0.09, 0.09) });
    for (let i = 0; i < 4; i++) { const k = 0.28 + i * 0.2; const side = i % 2 ? 1 : -1; paintLeaf(ctx, lerp(l.x, fx, k), lerp(l.base, foot, k), s * r.in(0.75, 1.15), side * r.in(0.7, 1.25), { seed: l.f.seed + i, wide: l.f.leaf === 'blade' ? 0.12 : l.f.leaf === 'grass' ? 0.07 : r.in(0.2, 0.28), stops: r.pick([P.verdigris, P.olive]), bendTo: r.in(30, 90), detail: 1.6 }); }
    l.still = c;
  }
  #frame(t) {
    const dt = Math.min(100, t - (this.lastT ?? t)); this.lastT = t;
    this.onframe?.(dt);
    for (const l of this.lots) {
      const step = (dt / 1000) * l.speed; const d = l.to - l.open;
      if (Math.abs(d) > 0.004) { l.open += clamp(d, -step, step); if (this.fast || Math.abs(l.open - (l.drawn ?? -1)) > 0.014 || Math.abs(l.to - l.open) < 0.004) this.dirty = true; }
      if (l.goneTo > l.gone) { l.gone = Math.min(l.goneTo, l.gone + dt / 900); this.dirty = true; }
      if (l.shiver > 0) { l.shiver = Math.max(0, l.shiver - dt / 500); this.dirty = true; }
    }
    if (!this.dirty || t - (this.painted ?? 0) < Math.max(this.fast ? 33 : 80, (this.cost ?? 0) * (this.fast ? 1.4 : 2.5))) return;
    this.dirty = false; this.painted = t;
    const t0 = performance.now(); const ctx = this.lotC.getContext('2d');
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, this.lotC.width, this.lotC.height);
    for (const l of this.lots) ctx.drawImage(l.still, 0, 0);
    ctx.setTransform(this.lq, 0, 0, this.lq, 0, 0);
    for (const l of this.lots) { l.drawn = l.open; paintFlower(ctx, l.f, l.x, l.base, l.s, { open: l.open, flamed: l.flamed, droop: l.droop, gone: l.gone, lean: l.lean + l.droop * 0.35, shiver: this.reduced ? 0 : l.shiver * Math.sin(t / 30), detail: this.fast ? Math.min(1.2, this.fine) : this.fine }); }
    this.cost = performance.now() - t0;
    // a slow machine paints with a broader brush
    if (!this.fast && this.cost > 85 && this.fine > 1) this.fine = Math.max(1, this.fine * 0.8);
  }
  /** The bud follows the clock: opening on the way down, tired once it goes for next to nothing. */
  follow(price) {
    for (const l of this.lots) {
      l.to = lerp(0.62, 0.1, smooth(28, 98, price)); l.speed = 0.5;
      const droop = smooth(29, 0, price) * 0.8;
      if (Math.abs(droop - l.droop) > 0.03) { l.droop = droop; this.dirty = true; }
    }
  }
  /** Bought: it bursts open. The dearer, the wilder. */
  async bloom(grade, i = 0) {
    const l = this.lots[i]; if (!l) return;
    this.fast = true; l.flamed ||= grade >= 3; l.speed = 3.4; l.to = [l.open, 0.72, 1, 1.12][Math.min(3, grade)]; l.shiver = grade >= 2 ? 1 : 0.3; if (grade) l.droop = 0;
    this.scatter(l, [0, 5, 12, 26][Math.min(3, grade)], true);
    if (grade >= 3) this.shake();
    await this.wait(620);
    if (grade >= 3) { l.speed = 1; l.to = 1; }
    this.fast = false; this.dirty = true;
  }
  shatter() { for (const l of this.lots) { l.goneTo = 0.86; this.scatter(l, 12, false); } }
  shake() {
    if (this.reduced) return;
    $('lot').animate([{ transform: 'none' }, { transform: 'translate(-5px,3px)' }, { transform: 'translate(4px,-3px)' }, { transform: 'translate(-2px,1px)' }, { transform: 'none' }], 230);
  }
  /** Loose petals of this very flower: thrown up when bought, dropping when lost. */
  scatter(l, n, up) {
    if (this.reduced) return;
    const box = l.s * 0.62;
    const r = rng(hash(l.id) + n); const kinds = [0, 1, 2].map((k) => { const c = canvas(box, box); paintLeaf(c.getContext('2d'), box / 2, box * 0.8, box * 0.58, 0, { seed: l.f.seed + k * 5, wide: 0.44, stops: l.f.a, other: l.f.b, point: 0.1, bendTo: 70, detail: 1 }); return c; });
    for (let i = 0; i < n; i++) {
      const c = canvas(box, box); c.getContext('2d').drawImage(kinds[i % 3], 0, 0); $('fx').append(c);
      const a = r.in(-Math.PI, 0); const far = l.s * r.in(0.6, 1.9); const x = l.x - box / 2; const y = l.y - box / 2;
      const mx = x + Math.cos(a) * far; const my = up ? y + Math.sin(a) * far : y + l.s * 0.3; const k = r.in(0.35, 0.8); const spin = r.in(-500, 500);
      const drop = this.lotH - y;
      c.animate([
        { transform: `translate(${x}px,${y}px) scale(${k * 0.5}) rotate(0)`, opacity: 1, easing: up ? 'cubic-bezier(.1,.7,.4,1)' : 'ease-in' },
        { transform: `translate(${mx}px,${my}px) scale(${k}) rotate(${spin * 0.5}deg)`, opacity: 1, offset: up ? 0.35 : 0.2, easing: 'cubic-bezier(.4,0,.8,.6)' },
        { transform: `translate(${mx + r.in(-60, 60)}px,${y + drop * r.in(0.72, 1)}px) scale(${k}) rotate(${spin}deg)`, opacity: 0 },
      ], { duration: r.in(1100, 1900) }).onfinish = () => c.remove();
    }
  }
  /** Lift the flower off its stem and carry it somewhere: into the vase, or to a rival's hat. */
  async carry(to, size, i = 0, ms = 620) {
    const l = this.lots[i]; if (!l) return;
    const box = l.s * 3; const c = canvas(box * this.lq, box * this.lq); const ctx = c.getContext('2d');
    ctx.drawImage(this.lotC, (l.x - box / 2) * this.lq, (l.y - box / 2) * this.lq, box * this.lq, box * this.lq, 0, 0, c.width, c.height);
    // only the head: fade out the stem below
    ctx.globalCompositeOperation = 'destination-in'; const g = ctx.createRadialGradient(c.width / 2, c.height / 2, c.width * 0.3, c.width / 2, c.height / 2, c.width * 0.42); g.addColorStop(0, '#000'); g.addColorStop(1, 'transparent'); ctx.fillStyle = g; ctx.fillRect(0, 0, c.width, c.height);
    c.style.width = `${box}px`; $('fx').append(c);
    document.body.classList.remove('lotting');
    const k = size / box;
    const anim = c.animate([
      { transform: `translate(${l.x - box / 2}px,${l.y - box / 2}px) scale(1)` },
      { transform: `translate(${to.x - box / 2}px,${to.y - box / 2}px) scale(${k})`, opacity: 1 },
    ], { duration: this.reduced ? 1 : ms, easing: 'cubic-bezier(.5,0,.2,1)', fill: 'forwards' });
    await Promise.race([anim.finished, this.wait(ms + 200)]);
    setTimeout(() => c.remove(), 60);
  }
  async settle(picture, i = 0) {
    this.picture = picture;
    const next = this.render(picture); const spot = next.at(picture.items.length - 1); const { q } = this;
    if (spot) await this.carry({ x: spot.x / q, y: spot.y / q }, (spot.box / q) * 0.98, i);
    else document.body.classList.remove('lotting');
    this.paint(next);
  }

  /* ---- the clock ---- */
  point(price, rho) { const a = lerp(this.g.a100, this.g.a0, 1 - price / 100); return [this.g.cx + Math.cos(a) * rho, this.g.cy + Math.sin(a) * rho, a]; }
  #ring() {
    const { g, tall } = this; const b = g.band; const at = (p, d) => this.point(p, g.r - d).slice(0, 2).map((v) => v.toFixed(1)).join(' ');
    const arc = (from, to, d, w, extra = '') => `<path d="M${at(from, d)} A${g.r - d} ${g.r - d} 0 0 ${tall ? 1 : 0} ${at(to, d)}" fill="none" stroke="#14110f" stroke-width="${w}" ${extra}/>`;
    let s = '';
    // how good the flower will be, drawn as the weight of the rim
    s += arc(99.6, 85, 9 * b, 12 * b, 'stroke="#db1f16"').replace('stroke="#14110f"', '') + arc(99.6, 85, 9 * b, 12 * b, 'stroke-dasharray="3 7" style="stroke:#edefec"');
    s += arc(84.6, 50, 9 * b, 12 * b) + arc(49.6, 30, 9 * b, 5 * b) + arc(29.4, 0, 9 * b, 5 * b, 'stroke-dasharray="1.5 6"');
    for (let p = 0; p <= 100; p++) {
      const big = p % 10 === 0; const mid = p % 5 === 0;
      if (tall && p % 2 && !mid) continue;
      s += `<path d="M${at(p, 20 * b)} L${at(p, (big ? 38 : mid ? 31 : 27) * b)}" stroke="#14110f" stroke-width="${big ? 2.6 : 1}"/>`;
      if (p % (tall ? 20 : 10) === 0) { const [x, y] = this.point(p, g.r - 58 * b - (tall ? 2 : 0)); s += `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" font-size="${26 * Math.max(0.68, b)}" text-anchor="middle" dominant-baseline="central">${p}</text>`; }
    }
    s += '<g class="lamps"></g><path class="hand" stroke-width="3.5" stroke-linecap="square"/>';
    const svg = document.getElementById('ring'); svg.setAttribute('viewBox', `0 0 ${this.w} ${this.h}`); svg.innerHTML = s;
    this.hand = svg.querySelector('.hand'); this.lampG = svg.querySelector('.lamps');
    this.lamps(this.lampAt ?? []); this.setPrice(this.price);
  }
  /** Little lamps on the rim show where the next clues are waiting. */
  lamps(prices) {
    this.lampAt = prices;
    this.lampG.innerHTML = prices.map((p) => { const [x, y] = this.point(p, this.g.r - (this.tall ? 0 : 0)); return `<circle class="lamp" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${this.tall ? 4.5 : 6}"/>`; }).join('');
    this.light(this.price);
  }
  light(price) { [...this.lampG.children].forEach((c, i) => c.classList.toggle('lit', price <= this.lampAt[i])); }
  setPrice(price) {
    this.price = price;
    const { g } = this; const [x0, y0] = this.point(price, g.r - (this.tall ? 46 : 92)); const [x1, y1] = this.point(price, g.r + 14);
    this.hand.setAttribute('d', `M${x0.toFixed(1)} ${y0.toFixed(1)} L${x1.toFixed(1)} ${y1.toFixed(1)}`);
    const [fx, fy] = this.point(price, g.r + g.flag); const flag = $('flag');
    flag.style.transform = `translate(${clamp(fx, 34, this.w - 34).toFixed(1)}px,${clamp(fy, 26, this.h - 28).toFixed(1)}px)`;
    const n = String(Math.round(price)); if (flag.firstChild.textContent !== n) flag.firstChild.textContent = n;
    this.light(price);
  }

  /* ---- the crowd ---- */
  pose(who, pose = {}, cls = '') {
    const f = $(who); const k = (this.g.ph / 262) * Math.min(2, devicePixelRatio || 1) * 1.1;
    const c = portrait(who, { ...REST[who], ...pose }, +k.toFixed(2));
    if (c.parentNode && c.parentNode !== f) return;
    f.querySelector('canvas:not(.pin)')?.remove(); f.prepend(c);
    f.className = cls;
    if (this.pins[who]) this.#pin(who);
  }
  calm() { for (const { id } of RIVALS) this.pose(id); this.hushRemark(); }
  all(pose, cls = '') { for (const { id } of RIVALS) this.pose(id, pose, cls); }
  say(who, text) {
    const i = RIVALS.findIndex((r) => r.id === who); const el = $('remark');
    el.className = `on s${i}`; el.replaceChildren(Object.assign(document.createElement('span'), { textContent: text }));
  }
  hushRemark() { $('remark').className = ''; }
  #pin(who) {
    const f = $(who); f.querySelector('.pin')?.remove(); const [x, y, size] = PINS[who]; const id = this.pins[who];
    const c = canvas(150, 150); const fl = flowerOf(id); paintFlower(c.getContext('2d'), fl, 75, 75 + Math.cos(fl.pitch * Math.PI / 180) * 24, 58, { open: 1, detail: 1.2 });
    c.className = 'pin'; const k = f.clientHeight / 262; Object.assign(c.style, { width: `${size * k}px`, left: `${(x - size / 2) * k}px`, top: `${(y - size / 2) * k}px` }); f.append(c);
  }
  /** A rival carries the flower off and wears it. */
  async rob(who, id) {
    const box = $(who).getBoundingClientRect(); const [x, y, size] = PINS[who]; const k = box.height / 262;
    await this.carry({ x: box.left + x * k, y: box.top + y * k }, size * k * 1.5);
    this.pins[who] = id; this.#pin(who);
  }
  wait(ms) { return new Promise((r) => setTimeout(r, ms)); }
}
