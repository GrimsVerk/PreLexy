// The painting. Every line on it is an instrument: thin and black while it is silent (a sober
// composition of 1921), a yellow boogie-woogie band with little squares once it plays.
import { shapes } from './letters.js';
import { LANES, LOW, HIGH } from './track.js';

export const INK = '#121212';
export const RED = '#d4221c';
export const YELLOW = '#f5c60a';
export const BLUE = '#1c429f';
export const GREY = '#b9bcbb';
export const PALE = '#dcdedb';
export const WHITE = '#f0f0eb';
const COOL = '#e6e9ea';

/** Colour of a word's block: what kind of word it is. */
export const KIND = { NOUN: RED, VERB: BLUE, ADJ: YELLOW, ADV: INK };
export const PADS = [
  { fill: RED, text: WHITE },
  { fill: YELLOW, text: INK },
  { fill: WHITE, text: INK },
  { fill: BLUE, text: WHITE },
];
const CELLS = {
  kick: [RED, RED, BLUE, RED], clap: [BLUE, RED, BLUE, BLUE], hat: [GREY, RED, GREY, BLUE], bass: [BLUE, BLUE, RED, BLUE],
  stab: [RED, GREY, RED, BLUE], ride: [GREY, BLUE, RED, GREY], arp: [RED, BLUE, GREY, RED],
};
const POP = 0.09;

export class Stage {
  constructor(canvas, track, clock) {
    Object.assign(this, { canvas, track, clock });
    this.c = canvas.getContext('2d');
    this.calm = matchMedia('(prefers-reduced-motion: reduce)');
    this.hits = []; // {lane, cell, time}
    this.lit = new Map();
    this.pads = PADS.map(() => ({ look: 'plain', pop: -1 }));
    this.scene = 'cover'; // cover, play, lesson, wide
    this.beats = null; // {from, total, beat} the row of squares under a question
    this.wave = null;
    this.landing = null; // a note on its way into the melody
    this.fill = 0; // 0..1 build-up
    this.bar = 0;
    this.plain = false; // all lines thin, whatever is earned
    this.popped = new Map();
    addEventListener('resize', () => this.resize());
    this.resize();
  }

  resize() {
    const ratio = Math.min(2, devicePixelRatio || 1);
    this.w = innerWidth;
    this.h = innerHeight;
    this.canvas.width = Math.round(this.w * ratio);
    this.canvas.height = Math.round(this.h * ratio);
    this.c.setTransform(ratio, 0, 0, ratio, 0, 0);
    this.layout();
    this.onlayout?.();
  }

  /** All rectangles, from line centre to line centre. */
  layout() {
    const { w, h } = this;
    const tall = (this.tall = w < 720 || w / h < 0.95);
    const X = (f) => Math.round(w * f);
    const Y = (f) => Math.round(h * f);
    const box = (x, y, x2, y2) => ({ x: X(x), y: Y(y), w: X(x2) - X(x), h: Y(y2) - Y(y) });
    this.thin = tall ? 5 : 7;
    this.band = tall ? 13 : Math.max(18, Math.min(28, w * 0.02));
    const lesson = this.scene === 'lesson';
    const wide = this.scene === 'wide'; // the drop: more painting, less paper
    if (tall) {
      const top = Math.max(0.062, 46 / h);
      this.top = box(0, 0, 1, top);
      this.word = box(0, top, 1, lesson ? 0.52 : wide ? 0.245 : 0.4);
      this.field = box(0, wide ? 0.245 : 0.4, 1, 0.52);
      this.padBoxes = [box(0, 0.52, 0.54, 0.77), box(0.54, 0.52, 1, 0.77), box(0, 0.77, 0.44, 1), box(0.44, 0.77, 1, 1)];
      this.lines = {
        kick: { x: 0, y: Y(top), l: w },
        clap: lesson ? null : { x: 0, y: Y(wide ? 0.245 : 0.4), l: w },
        hat: { x: 0, y: Y(0.52), l: w },
        bass: { x: 0, y: Y(0.77), l: w },
        stab: { x: X(0.54), y: Y(0.52), l: Y(0.25), v: true },
        ride: { x: X(0.44), y: Y(0.77), l: Y(0.23), v: true },
        arp: null,
      };
      this.accents = [];
      this.edges = [];
    } else {
      const top = Math.max(0.08, 58 / h);
      const low = 0.6;
      const split = wide ? 0.385 : 0.61;
      const field = wide ? 0.29 : 0.35;
      this.top = box(0, 0, 1, top);
      this.word = box(0, top, split, low);
      this.field = box(split, top, 1, low);
      this.padBoxes = [box(0, low, 0.27, 1), box(0.27, low, 0.5, 0.93), box(0.5, 0.665, 0.77, 1), box(0.77, low, 1, 1)];
      this.lines = {
        kick: { x: 0, y: Y(top), l: w },
        clap: { x: X(split), y: 0, l: Y(low), v: true },
        hat: { x: 0, y: Y(low), l: w },
        bass: { x: X(0.5), y: Y(low), l: Y(1 - low), v: true },
        stab: { x: X(0.27), y: Y(low), l: Y(1 - low), v: true },
        ride: { x: X(0.77), y: Y(low), l: Y(1 - low), v: true },
        arp: { x: X(split), y: Y(field), l: w - X(split) },
      };
      // small planes that keep the composition off balance
      this.accents = [
        { ...box(0.27, 0.93, 0.385, 1), fill: BLUE }, { ...box(0.385, 0.93, 0.5, 1), fill: COOL },
        { ...box(0.5, low, 0.655, 0.665), fill: COOL }, { ...box(0.655, low, 0.77, 0.665), fill: RED },
      ];
      this.edges = [
        [X(0.27), Y(0.93), X(0.23), this.thin, false], [X(0.385), Y(0.93), Y(0.07), this.thin, true],
        [X(0.5), Y(0.665), X(0.27), this.thin, false], [X(0.655), Y(low), Y(0.065), this.thin, true],
      ];
    }
  }

  /** Drop everything that carries a time. */
  forget() {
    this.hits = [];
    this.lit.clear();
    this.popped.clear();
    for (const p of this.pads) p.pop = -1;
  }

  set(scene) {
    if (scene === this.scene) return;
    this.scene = scene;
    this.layout();
    this.onlayout?.();
  }

  hit(lane, cell, time) { this.hits.push({ lane, cell, time }); }

  pop(lane) { this.popped.set(lane, this.clock.heard() + 0.22); }

  land(note) { this.landing = { note, from: this.clock.heard() }; }

  draw() {
    const { c, w, h } = this;
    const now = (this.t = this.clock.heard());
    for (const x of this.hits) if (x.time <= now) this.lit.set(x.lane === 'note' ? x.cell : x.lane, { cell: x.cell, time: x.time });
    this.hits = this.hits.filter((x) => x.time > now);
    c.fillStyle = WHITE;
    c.fillRect(0, 0, w, h);
    if (this.scene === 'outro') return this.lozenge(this.frame);
    const rect = (r, fill) => { c.fillStyle = fill; c.fillRect(r.x, r.y, r.w, r.h); };
    const paper = this.tall && this.scene === 'lesson';
    if (!paper) rect(this.field, COOL);
    for (const a of this.accents) rect(a, a.fill);
    this.drawPads(rect);
    if (this.scene === 'cover') this.drawTitle();
    else if (!paper) this.drawField();
    this.drawWord();
    c.fillStyle = INK;
    for (const [x, y, l, t, v] of this.edges) v ? c.fillRect(x - t / 2, y, t, l) : c.fillRect(x, y - t / 2, l, t);
    for (const lane of ['clap', 'stab', 'ride', 'bass', 'arp', 'kick', 'hat']) this.drawLane(lane);
    this.drawJunctions();
    this.drawPopped();
  }

  drawPads() {
    const { c } = this;
    this.pads.forEach((p, i) => {
      const b = this.padBoxes[i];
      const look = { plain: PADS[i].fill, blank: i % 2 ? WHITE : COOL, off: PALE, right: INK, wrong: GREY, lit: PADS[i].fill }[p.look];
      c.fillStyle = look;
      c.fillRect(b.x, b.y, b.w, b.h);
      // the pulse sits right where the hand is
      const beat = this.lit.get('tick');
      const s = this.tall ? 14 : 20;
      const on = beat && this.t - beat.time < 0.11 && (p.look === 'plain' || p.look === 'lit');
      if (p.look === 'plain' || p.look === 'lit') {
        const size = on ? s : s * 0.45;
        c.fillStyle = PADS[i].fill === YELLOW || PADS[i].fill === WHITE ? INK : WHITE;
        const m = this.band * 0.5 + (this.tall ? 10 : 14);
        c.fillRect(b.x + b.w - m - s, b.y + m, size, size);
      }
    });
  }

  drawPopped() {
    // the struck block jumps over its own frame for a moment
    if (this.calm.matches) return;
    this.pads.forEach((p, i) => {
      const age = this.t - p.pop;
      if (age < 0 || age > POP * 2) return;
      const b = this.padBoxes[i];
      const grow = age < POP ? 12 : 5;
      this.c.strokeStyle = p.look === 'wrong' ? GREY : INK;
      this.c.lineWidth = grow * 2;
      this.c.strokeRect(b.x, b.y, b.w, b.h);
    });
  }

  /** The name, stretched to fill its planes, as the letter artists of 1920 did it. */
  drawTitle() {
    const { c, field: f } = this;
    const m = this.band * 0.5 + (this.tall ? 8 : 14);
    const put = (text, x, y, w, h, fill) => {
      const { rects, width } = shapes(text);
      c.fillStyle = fill;
      for (const [rx, ry, rw, rh] of rects) {
        const x0 = Math.round(x + (rx / width) * w);
        const y0 = Math.round(y + (ry / 5) * h);
        c.fillRect(x0, y0, Math.round(x + ((rx + rw) / width) * w) - x0, Math.round(y + ((ry + rh) / 5) * h) - y0);
      }
    };
    if (this.tall) return put('SLAGWERK', f.x + 16, f.y + m, f.w - 32, f.h - m * 2, INK);
    const mid = this.lines.arp.y;
    put('SLAG', f.x + m, f.y + m, f.w - m * 2, mid - f.y - m * 2, RED);
    put('WERK', f.x + m, mid + m, f.w - m * 2, f.y + f.h - mid - m * 2, INK);
  }

  /** The melody: time from left to right, pitch upwards, four bars on two rows. */
  drawField() {
    const { c, field: f, track } = this;
    const inset = this.band * 0.5 + 4;
    const rows = 2;
    const gapY = this.tall ? 4 : this.band + 8;
    const mid = this.lines.arp ? this.lines.arp.y - f.y : f.h / 2;
    const heights = [mid - inset - gapY / 2, f.h - mid - inset - gapY / 2];
    const cell = (f.w - inset * 2) / 32;
    this.noteBox = (step, pitch, long) => {
      const row = Math.floor(step / 32);
      const w = cell * (long ? 3 : 1.7);
      const height = Math.max(heights[row] * 0.17, this.tall ? 7 : 14);
      const tone = (heights[row] - height) / (HIGH - LOW);
      return { x: f.x + inset + (step % 32) * cell, y: f.y + (row ? mid + gapY / 2 : inset) + (HIGH - pitch) * tone, w: w - 2, h: height };
    };
    if (this.fill) {
      // build-up: squares close in from both sides
      const cols = 16;
      const side = f.w / cols;
      const high = Math.ceil(f.h / side);
      const n = Math.floor(this.fill * high);
      c.fillStyle = INK;
      for (let x = 0; x < cols; x++) for (let y = 0; y < high; y++) {
        const edge = Math.min(y, high - 1 - y) * 2 + ((x * 7 + y * 3) % 3 === 0 ? 1 : 0);
        if (edge < n) c.fillRect(f.x + x * side, f.y + y * side, side + 1, side + 1);
      }
      return;
    }
    const echo = !track.notes.some((n) => n.step >= 32);
    for (const n of track.notes) {
      if (n === this.landing?.note) continue;
      this.drawNote(this.noteBox(n.step, n.pitch, n.long), n);
      if (echo && n.step < 32) this.drawNote(this.noteBox(n.step + 32, n.pitch, n.long), n, true);
    }
    if (this.landing) this.drawLanding();
  }

  drawNote(b, n, echo = false) {
    const { c } = this;
    const lit = this.lit.get(n);
    const on = lit && this.t - lit.time < 0.13 && !this.track.hush;
    const colour = KIND[n.word.pos] ?? INK;
    const g = on && !this.calm.matches ? 4 : 0;
    c.fillStyle = echo ? GREY : colour;
    c.fillRect(b.x - g, b.y - g, b.w + g * 2, b.h + g * 2);
    if (echo && on) { c.fillStyle = colour; c.fillRect(b.x, b.y, b.w, b.h); }
    if (n.long && b.h > 11) {
      // struck right on the beat: a block within the block
      c.fillStyle = colour === YELLOW ? RED : colour === INK ? WHITE : YELLOW;
      const s = b.h * 0.36;
      c.fillRect(b.x + b.w * 0.5 - s / 2, b.y + b.h / 2 - s / 2, s, s);
    }
  }

  /** Three cuts: the whole field, half of it, its own place. */
  drawLanding() {
    const { c, field: f } = this;
    const { note, from } = this.landing;
    const age = this.t - from;
    const step = this.calm.matches ? 3 : Math.floor(age / 0.13);
    const end = this.noteBox(note.step, note.pitch, note.long);
    const b = [{ x: f.x, y: f.y, w: f.w, h: f.h }, { x: (f.x + end.x) / 2, y: (f.y + end.y) / 2, w: f.w * 0.45, h: f.h * 0.45 }, { x: end.x - 14, y: end.y - 10, w: end.w + 28, h: end.h + 20 }][step];
    if (!b) { this.landing = null; return this.drawNote(end, note); }
    c.fillStyle = KIND[note.word.pos] ?? INK;
    c.fillRect(b.x, b.y, b.w, b.h);
  }

  drawWord() {
    const { c, word: r } = this;
    const pad = this.tall ? 16 : 34;
    if (this.wave) {
      const n = this.wave.length;
      const w = Math.min(r.w - pad * 2, 620);
      const x = r.x + pad;
      const mid = r.y + r.h * 0.47;
      const cell = w / n;
      const p = this.waveTime ? (this.t - this.waveTime[0]) / (this.waveTime[1] - this.waveTime[0]) : -1;
      this.wave.forEach((v, i) => {
        const height = Math.max(cell * 0.5, v * r.h * 0.42);
        c.fillStyle = p >= 0 && i / n <= p && p < 1.02 ? RED : INK;
        c.fillRect(x + i * cell, mid - height / 2, cell * 0.62, height);
      });
    }
    if (this.beats) {
      const { from, total, beat } = this.beats;
      const at = (this.t - from) / beat;
      const room = r.w - pad * 2 - (this.tall ? 165 : 210); // the buttons sit on the right
      const size = Math.min(this.tall ? 12 : 17, (room / (total * 1.75)) | 0);
      const gap = size * 0.55;
      const y = r.y + r.h - this.band * 0.5 - size - (this.tall ? 7 : 12);
      for (let i = 0; i < total; i++) {
        const x = r.x + pad + i * (size + gap) + Math.floor(i / 4) * gap;
        const current = Math.floor(at) === i;
        c.fillStyle = i < at ? (current ? RED : GREY) : INK;
        const g = current ? 3 : 0;
        c.fillRect(x - g, y - g, size + g * 2, size + g * 2);
        if (i >= at) { c.fillStyle = WHITE; c.fillRect(x + 2, y + 2, size - 4, size - 4); }
      }
    }
  }

  thickness(lane) {
    const state = this.track.lanes[lane];
    const until = this.popped.get(lane) ?? 0;
    if (this.plain && until < this.t) return this.thin;
    if (state === 'line' && !(this.track.mode === 'show' && LANES.indexOf(lane) < 4)) return this.thin;
    if (until > this.t && !this.calm.matches) return this.band * (until - this.t > 0.11 ? 2.4 : 1.5);
    return this.band;
  }

  drawLane(lane) {
    const { c, track } = this;
    const line = this.lines[lane];
    if (!line) return;
    const t = this.thickness(lane);
    const strip = (at, from, thick, length, fill) => {
      c.fillStyle = fill;
      if (line.v) c.fillRect(line.x + at - thick / 2, line.y + from, thick, length);
      else c.fillRect(line.x + from, line.y + at - thick / 2, length, thick);
    };
    if (t === this.thin) {
      strip(0, 0, t, line.l, INK);
      const beat = this.lit.get('tick');
      if (lane === 'kick' && beat && this.track.mode !== 'break') {
        // the lonely tick walks along the first line
        const s = this.band * 0.9;
        strip(0, ((beat.cell / 4 + 0.5) / 4) * line.l - s / 2, s, s, beat.cell ? INK : RED);
      }
      return;
    }
    const grey = track.lanes[lane] === 'grey';
    strip(0, 0, t, line.l, grey ? PALE : YELLOW);
    const steps = track.steps(lane, this.bar);
    const cell = line.l / 16;
    const lit = this.lit.get(lane);
    for (let k = 0; k < 16; k++) {
      const played = steps.includes(k);
      const size = Math.min(t, cell * 0.8);
      const from = (k + 0.5) * cell - size / 2;
      if (!played) {
        if (k % 2 === 0) strip(0, from + size * 0.2, t, size * 0.6, grey ? GREY : PALE);
        continue;
      }
      strip(0, from, t, size, grey ? GREY : CELLS[lane][k % 4]);
      const age = lit && lit.cell === k ? this.t - lit.time : 9;
      if (age < POP * 1.6 && !grey) {
        if (this.calm.matches) strip(0, from + size * 0.25, t * 0.5, size * 0.5, WHITE);
        else {
          const g = age < POP ? 0.35 : 0.15;
          strip(0, from - size * g, t * (1 + g * 2), size * (1 + g * 2), CELLS[lane][k % 4]);
          strip(0, from + size * 0.25, t * 0.5, size * 0.5, YELLOW);
        }
      }
    }
  }

  drawJunctions() {
    const { c } = this;
    const all = Object.entries(this.lines).filter(([, l]) => l);
    for (const [a, h] of all.filter(([, l]) => !l.v))
      for (const [b, v] of all.filter(([, l]) => l.v)) {
        const th = this.thickness(a);
        const tv = this.thickness(b);
        if (th === this.thin || tv === this.thin) continue;
        if (v.x < h.x - 2 || h.y < v.y - 2 || h.y > v.y + v.l + 2) continue;
        c.fillStyle = [RED, BLUE, PALE][(a.length + b.length) % 3];
        c.fillRect(v.x - tv / 2, h.y - th / 2, tv, th);
      }
  }

  /**
   * The finished work: a square standing on its corner, its lines still upright. Verticals and
   * horizontals are the rhythms that were earned; the big blocks are the words.
   */
  lozenge({ x: cx, y: cy, r }) {
    const { c, track } = this;
    this.blocks = [];
    c.save();
    c.beginPath();
    c.moveTo(cx, cy - r); c.lineTo(cx + r, cy); c.lineTo(cx, cy + r); c.lineTo(cx - r, cy);
    c.closePath();
    c.fillStyle = INK;
    c.fill();
    c.clip();
    c.fillStyle = WHITE;
    const k = r - Math.max(3, r * 0.018) * 1.42;
    c.beginPath();
    c.moveTo(cx, cy - k); c.lineTo(cx + k, cy); c.lineTo(cx, cy + k); c.lineTo(cx - k, cy);
    c.closePath();
    c.fill();
    c.clip();
    const u = (r * 2) / 64;
    const seed = track.seed;
    const X = (n) => cx - r + n * u;
    const Y = (n) => cy - r + n * u;
    const tint = [COOL, WHITE, PALE];
    for (let i = 0; i < 7; i++) {
      c.fillStyle = tint[(seed >> i) % 3];
      c.fillRect(X(((seed >> (i * 2)) % 50) + 4), Y(((seed >> (i + 3)) % 46) + 6), u * (8 + ((seed >> i) % 9)), u * (7 + ((seed >> (i * 3)) % 8)));
    }
    // words, spread over the canvas by their place in the melody
    const spots = this.spots(track.notes, seed);
    for (const { n, x, y, w, h } of spots) {
      const lit = this.lit.get(n);
      const on = lit && this.t - lit.time < 0.16;
      const g = on && !this.calm.matches ? u * 0.8 : 0;
      const colour = KIND[n.word.pos] ?? INK;
      const b = { x: X(x) - g, y: Y(y) - g, w: w * u + g * 2, h: h * u + g * 2, note: n };
      this.blocks.push(b);
      c.fillStyle = colour;
      c.fillRect(b.x, b.y, b.w, b.h);
      if (n.long) {
        c.fillStyle = colour === YELLOW ? RED : colour === INK ? WHITE : YELLOW;
        c.fillRect(b.x + b.w * 0.3, b.y + b.h * 0.3, b.w * 0.4, b.h * 0.4);
      }
      if (on && this.calm.matches) { c.strokeStyle = INK; c.lineWidth = 3; c.strokeRect(b.x, b.y, b.w, b.h); }
    }
    const lanes = [['clap', 17, 1], ['kick', 21, 0], ['stab', 31, 1], ['bass', 41, 0], ['ride', 45, 1], ['hat', 33, 0], ['arp', 52, 0]];
    const thick = u * 2.1;
    for (const [lane, base, vertical] of lanes) {
      const at = base + ((seed >> LANES.indexOf(lane)) % 5) - 2;
      const on = track.lanes[lane] !== 'line';
      const put = (from, length, t, fill) => {
        c.fillStyle = fill;
        if (vertical) c.fillRect(X(at) - t / 2, Y(from), t, length * u);
        else c.fillRect(X(from), Y(at) - t / 2, length * u, t);
      };
      if (!on) { put(0, 64, u * 0.55, INK); continue; }
      put(0, 64, thick, YELLOW);
      const steps = track.steps(lane, 0);
      const lit = this.lit.get(lane);
      for (let i = 0; i < 32; i++) {
        const s = i % 16;
        if (steps.includes(s)) {
          const now = lit && lit.cell === s && this.t - lit.time < 0.12;
          put(i * 2, 2.1, thick * (now && !this.calm.matches ? 1.5 : 1), CELLS[lane][s % 4]);
        } else if ((s + seed) % 3 === 0) put(i * 2, 1.7, thick, PALE);
      }
    }
    c.restore();
  }

  /** Free places for the blocks, inside the diamond and clear of each other. */
  spots(notes, seed) {
    if (this.placedFor === seed && this.placedCount === notes.length) return this.placed;
    const taken = [];
    const inside = (x, y) => Math.abs(x - 32) + Math.abs(y - 32) < 30;
    notes.forEach((n, i) => {
      let r = (seed ^ Math.imul(i + 1, 2654435761)) >>> 0;
      const rand = () => ((r = (Math.imul(r, 1103515245) + 12345) >>> 0) >>> 8) / 16777216;
      let best = null;
      for (let tries = 0; tries < 260; tries++) {
        const shrink = tries < 90 ? 1 : tries < 180 ? 0.72 : 0.5;
        const w = (n.long ? 8 : 5) * shrink * (0.7 + rand() * 0.8);
        const h = (n.long ? 7 : 5) * shrink * (0.7 + rand() * 0.8);
        const x = 4 + rand() * 54;
        const y = 4 + rand() * 54;
        if (![[x, y], [x + w, y], [x, y + h], [x + w, y + h]].every((p) => inside(...p))) continue;
        if (taken.some((t) => x < t.x + t.w + 1 && t.x < x + w + 1 && y < t.y + t.h + 1 && t.y < y + h + 1)) continue;
        best = { n, x, y, w, h };
        break;
      }
      if (best) taken.push(best);
    });
    this.placed = taken;
    this.placedFor = seed;
    this.placedCount = notes.length;
    return taken;
  }

  blockAt(x, y) {
    return this.blocks?.find((b) => x >= b.x - 4 && x <= b.x + b.w + 4 && y >= b.y - 4 && y <= b.y + b.h + 4)?.note;
  }
}
