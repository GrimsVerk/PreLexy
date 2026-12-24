// The instrument you can touch: bakelite, a backlit paper scale, a ribbed knob and the tuning eye.
import { PLACES, kHz } from './geo.js';

const INK = '#4d100e', PETROL = '#0b444d', FACE = 'Federo, Futura, "Century Gothic", sans-serif';

function curved(x, text, r, angle, size, colour) {
  x.font = `${size}px ${FACE}`; x.fillStyle = colour; x.textAlign = 'center'; x.textBaseline = 'middle';
  const widths = [...text].map((c) => x.measureText(c).width + size * 0.045), total = widths.reduce((a, b) => a + b, 0);
  let a = angle - total / 2 / r;
  [...text].forEach((c, i) => {
    a += widths[i] / 2 / r;
    x.save(); x.rotate(a); x.translate(0, -r); x.fillText(c, 0, 0); x.restore();
    a += widths[i] / 2 / r;
  });
}

function canvasFor(el, w, h) {
  const dpr = Math.min(2, devicePixelRatio || 1);
  el.width = Math.round(w * dpr); el.height = Math.round(h * dpr);
  el.style.width = `${w}px`; el.style.height = `${h}px`;
  const x = el.getContext('2d');
  x.setTransform(dpr, 0, 0, dpr, 0, 0);
  return x;
}

export class Cabinet {
  constructor({ body, knob, needle, eye, hub }) {
    Object.assign(this, { body, knob, needle, eye, hub });
    this.marks = [];
    this.open = 0;
  }

  resize(g) {
    this.g = g;
    this.#body(); this.#knob();
    const place = (el, r) => { el.style.left = `${g.cx - r}px`; el.style.top = `${g.cy - r}px`; el.style.width = el.style.height = `${r * 2}px`; };
    place(this.knob, g.knob); place(this.hub, g.hub);
    Object.assign(this.needle.style, { left: `${g.cx}px`, top: `${g.cy - g.r2 - 4}px`, height: `${g.r2 - g.r1 + 12}px`, transformOrigin: `50% ${g.r2 + 4}px` });
    this.ex = canvasFor(this.eye, g.hub * 2, g.hub * 2);
  }

  /** A pencil tick on the glass where a word was caught. */
  mark(u) { this.marks = [...this.marks, u].slice(-9); this.#body(); }

  #body() {
    const { g } = this, x = canvasFor(this.body, g.W, g.H), { cx, cy, r1, r2 } = g;
    const rim = r2 + (g.phone ? 6 : 11), tip = Math.min(1.45, g.half + 0.1);
    x.clearRect(0, 0, g.W, g.H);
    // housing
    const hull = new Path2D();
    const sx = rim * Math.sin(tip), sy = cy - rim * Math.cos(tip);
    hull.moveTo(0, g.H); hull.lineTo(0, sy - (g.phone ? 6 : 34));
    hull.quadraticCurveTo((cx - sx) * 0.75, sy - (g.phone ? 4 : 30), cx - sx, sy);
    hull.arc(cx, cy, rim, -Math.PI / 2 - tip, -Math.PI / 2 + tip);
    hull.quadraticCurveTo(g.W - (cx - sx) * 0.75, sy - (g.phone ? 4 : 30), g.W, sy - (g.phone ? 6 : 34));
    hull.lineTo(g.W, g.H); hull.closePath();
    x.save(); x.shadowColor = 'rgba(0,0,0,.65)'; x.shadowBlur = 26; x.fillStyle = '#2c0f0b'; x.fill(hull); x.restore();
    x.save(); x.clip(hull);
    let f = x.createLinearGradient(0, sy - rim, 0, g.H);
    f.addColorStop(0, '#6a2a1c'); f.addColorStop(0.5, '#43170f'); f.addColorStop(1, '#1d0906');
    x.fillStyle = f; x.fillRect(0, 0, g.W, g.H);
    // mottled resin, the same every time
    let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 260; i++) {
      const px = rnd() * g.W, py = sy - 60 + rnd() * (g.H - sy + 60), w = 14 + rnd() * 70;
      x.save(); x.translate(px, py); x.rotate(-0.5 + rnd() * 0.7); x.scale(1, 0.22 + rnd() * 0.2);
      const m = x.createRadialGradient(0, 0, 0, 0, 0, w), light = rnd() > 0.5;
      m.addColorStop(0, light ? 'rgba(178,78,44,.16)' : 'rgba(10,2,1,.26)'); m.addColorStop(1, 'rgba(0,0,0,0)');
      x.fillStyle = m; x.fillRect(-w, -w, w * 2, w * 2); x.restore();
    }
    // speed lines pressed into the shoulders
    if (!g.phone) for (let i = 0; i < 4; i++) {
      const y = cy + 2 + i * 9;
      for (const [a, b] of [[0, cx - r2 - 34 - i * 3], [cx + r2 + 34 + i * 3, g.W]]) {
        x.fillStyle = 'rgba(0,0,0,.42)'; x.fillRect(a, y, b - a, 3); x.fillStyle = 'rgba(255,170,120,.13)'; x.fillRect(a, y + 3, b - a, 1);
      }
    }
    x.restore();
    x.lineWidth = 1.4; x.strokeStyle = 'rgba(255,186,140,.34)'; x.stroke(hull);

    x.save(); x.translate(cx, cy);
    const edge = g.half + (g.phone ? 0.045 : 0.05), sector = new Path2D();
    sector.arc(0, 0, r2, -Math.PI / 2 - edge, -Math.PI / 2 + edge);
    sector.arc(0, 0, r1, -Math.PI / 2 + edge, -Math.PI / 2 - edge, true); sector.closePath();
    // paper lit by two bulbs behind it
    f = x.createRadialGradient(0, 0, r1, 0, 0, r2);
    f.addColorStop(0, '#d57f35'); f.addColorStop(0.35, '#f2b25c'); f.addColorStop(0.8, '#f7c374'); f.addColorStop(1, '#c77a37');
    x.save(); x.shadowColor = 'rgba(255,164,70,.55)'; x.shadowBlur = 30; x.fillStyle = f; x.fill(sector); x.restore();
    x.save(); x.clip(sector);
    for (const u of [-0.52, 0.52]) {
      const a = u * g.half, mx = Math.sin(a) * (r1 + r2) * 0.5, my = -Math.cos(a) * (r1 + r2) * 0.5, b = x.createRadialGradient(mx, my, 0, mx, my, (r2 - r1) * 1.7);
      b.addColorStop(0, 'rgba(255,247,214,.95)'); b.addColorStop(0.45, 'rgba(255,226,160,.5)'); b.addColorStop(1, 'rgba(255,200,120,0)');
      x.fillStyle = b; x.fillRect(-r2, -r2, r2 * 2, r2 * 2);
    }
    for (let i = 0; i < 700; i++) { // paper fibre
      const a = (rnd() * 2 - 1) * edge, r = r1 + rnd() * (r2 - r1);
      x.save(); x.rotate(a); x.translate(0, -r); x.rotate(rnd() * 3); x.fillStyle = `rgba(110,40,10,${0.03 + rnd() * 0.05})`; x.fillRect(0, 0, 3 + rnd() * 9, 0.7); x.restore();
    }
    // print
    const wide = r2 - r1, big = g.phone ? (g.W > 500 ? 14 : 10.5) : 16.5 * g.k, small = g.phone ? 9 : 12 * g.k;
    x.strokeStyle = INK; x.fillStyle = INK;
    for (const r of [r2 - (g.phone ? 4 : 6)]) { x.lineWidth = 1; x.beginPath(); x.arc(0, 0, r, -Math.PI / 2 - g.half, -Math.PI / 2 + g.half); x.stroke(); }
    for (let i = 0; i <= 88; i++) {
      const u = -1 + i / 44, major = i % 11 === 0, h = major ? (g.phone ? 9 : 14) : i % 11 === 5 ? (g.phone ? 6 : 9) : (g.phone ? 3 : 5);
      x.save(); x.rotate(u * g.half); x.fillRect(major ? -1 : -0.5, -(r2 - (g.phone ? 4 : 6)), major ? 2 : 1, h); x.restore();
      if (major && i > 0 && i < 88 && !(g.phone && (i / 11) % 2)) curved(x, String(kHz(u)), r2 - wide * (g.phone ? 0.31 : 0.29), u * g.half, small, INK);
    }
    PLACES.forEach((name, i) => curved(x, name, r2 - wide * (i % 2 ? (g.phone ? 0.55 : 0.53) : (g.phone ? 0.8 : 0.78)), (-0.85 + (i / (PLACES.length - 1)) * 1.7) * g.half, big, i % 2 ? PETROL : INK));
    // pencil ticks of tonight's catches
    x.strokeStyle = '#c4241c'; x.lineWidth = 1.8; x.lineCap = 'round';
    for (const u of this.marks) {
      x.save(); x.rotate(u * g.half); x.beginPath(); x.moveTo(-3, -(r2 - 15)); x.lineTo(0, -(r2 - 20)); x.lineTo(5, -(r2 - 7)); x.stroke(); x.restore();
    }
    // glass
    f = x.createRadialGradient(0, 0, r1, 0, 0, r2);
    f.addColorStop(0, 'rgba(60,14,4,.5)'); f.addColorStop(0.14, 'rgba(60,14,4,0)'); f.addColorStop(0.9, 'rgba(255,255,255,0)'); f.addColorStop(1, 'rgba(60,14,4,.4)');
    x.fillStyle = f; x.fillRect(-r2, -r2, r2 * 2, r2 * 2);
    x.restore();
    x.lineWidth = g.phone ? 2 : 3; x.strokeStyle = '#c99455'; x.stroke(sector);
    x.lineWidth = 1; x.strokeStyle = '#4b1a0c'; x.stroke(sector);
    // well of the knob
    f = x.createRadialGradient(0, 0, g.knob * 0.9, 0, 0, r1);
    f.addColorStop(0, '#080201'); f.addColorStop(1, 'rgba(8,2,1,.0)');
    x.fillStyle = f; x.beginPath(); x.arc(0, 0, r1, 0, 7); x.fill();
    x.restore();
  }

  #knob() {
    const { g } = this, R = g.knob, x = canvasFor(this.knob, R * 2, R * 2);
    x.translate(R, R);
    const teeth = g.phone ? 60 : 84;
    x.fillStyle = '#1a0806'; x.beginPath(); x.arc(0, 0, R - 1, 0, 7); x.fill();
    for (let i = 0; i < teeth; i++) {
      x.save(); x.rotate((i / teeth) * Math.PI * 2);
      const w = (Math.PI * 2 * R) / teeth, f = x.createLinearGradient(-w / 2, 0, w / 2, 0);
      f.addColorStop(0, '#170706'); f.addColorStop(0.45, '#7d3a26'); f.addColorStop(0.62, '#582116'); f.addColorStop(1, '#170706');
      x.fillStyle = f; x.fillRect(-w / 2, -R + 1, w, R * 0.17); x.restore();
    }
    const inner = R * 0.85, f = x.createRadialGradient(0, 0, inner * 0.3, 0, 0, inner);
    f.addColorStop(0, '#38130d'); f.addColorStop(0.8, '#4d1c13'); f.addColorStop(0.94, '#6d2d1e'); f.addColorStop(1, '#220b07');
    x.fillStyle = f; x.beginPath(); x.arc(0, 0, inner, 0, 7); x.fill();
    for (let r = g.hub + 5; r < inner - 4; r += 3) { x.strokeStyle = `rgba(0,0,0,${r % 2 ? 0.2 : 0.12})`; x.lineWidth = 1; x.beginPath(); x.arc(0, 0, r, 0, 7); x.stroke(); }
    // the mark that lines up with the needle
    x.fillStyle = '#e8331f'; x.fillRect(-2.5, -inner + 4, 5, inner - g.hub - (g.phone ? 9 : 16));
    x.fillStyle = 'rgba(255,220,190,.5)'; x.fillRect(-2.5, -inner + 4, 1.2, inner - g.hub - (g.phone ? 9 : 16));
  }

  /** signal 0..1; mood 'tune' | 'right' | 'wrong' | 'off'; label is printed around the eye. */
  draw(u, signal, mood, label, now) {
    const { g, ex: x } = this, turn = `rotate(${u * g.half}rad)`;
    this.knob.style.transform = turn; this.needle.style.transform = `translateX(-50%) ${turn}`;
    this.open += ((mood === 'right' ? 1 : mood === 'off' || mood === 'wrong' ? 0 : signal) - this.open) * 0.22;
    const R = g.hub, r = R * 0.64;
    x.clearRect(0, 0, R * 2, R * 2); x.save(); x.translate(R, R);
    let f = x.createLinearGradient(0, -R, 0, R);
    f.addColorStop(0, '#e2b273'); f.addColorStop(0.5, '#8a5a2c'); f.addColorStop(1, '#3f2210');
    x.fillStyle = f; x.beginPath(); x.arc(0, 0, R - 1, 0, 7); x.fill();
    x.fillStyle = '#240c08'; x.beginPath(); x.arc(0, 0, R - (g.phone ? 3 : 4), 0, 7); x.fill();
    curved(x, label, R * 0.79, 0, g.phone ? R * 0.23 : 15 * g.k, '#ffd9a0');
    x.fillStyle = '#030d0c'; x.beginPath(); x.arc(0, 0, r, 0, 7); x.fill();
    if (mood !== 'off') {
      const flutter = mood === 'tune' ? (Math.sin(now * 23) + Math.sin(now * 37)) * 0.012 * (1 - this.open) : 0;
      const lid = Math.max(0, 1 - this.open - flutter) * 1.36; // half-angle of the shadow on each side
      f = x.createRadialGradient(0, 0, r * 0.3, 0, 0, r);
      f.addColorStop(0, '#0f6a5c'); f.addColorStop(0.45, '#58dcbd'); f.addColorStop(0.85, '#b9ffe6'); f.addColorStop(1, '#2f9c86');
      x.save(); x.shadowColor = '#5ff0cf'; x.shadowBlur = 6 + 14 * this.open; x.fillStyle = f;
      for (const s of [0, Math.PI]) { x.beginPath(); x.moveTo(0, 0); x.arc(0, 0, r * 0.95, s - Math.PI / 2 - (Math.PI / 2 - lid), s - Math.PI / 2 + (Math.PI / 2 - lid)); x.closePath(); x.fill(); }
      x.restore();
      x.fillStyle = 'rgba(70,210,180,.13)'; x.beginPath(); x.arc(0, 0, r * 0.95, 0, 7); x.fill();
    }
    x.fillStyle = '#120504'; x.beginPath(); x.arc(0, 0, r * 0.3, 0, 7); x.fill();
    x.strokeStyle = 'rgba(255,200,150,.25)'; x.lineWidth = 1; x.stroke();
    x.fillStyle = 'rgba(255,255,255,.10)'; x.beginPath(); x.ellipse(-r * 0.28, -r * 0.5, r * 0.5, r * 0.24, -0.5, 0, 7); x.fill();
    x.restore();
  }
}
