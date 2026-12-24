// The words you are meant to read, set large and clear over the dark.
import { FACE, shade } from './glyphs.js';
const { min, max, sin, abs, exp } = Math;
const font = (size, w = 600, it = false) => `${it ? 'italic ' : ''}${w} ${size}px ${FACE}, serif`;

export class Stage {
  constructor(world) {
    this.world = world; this.above = []; this.below = []; this.word = null; this.at = 0.82; this.alpha = 1;
    world.draws.add((g, now) => this.draw(g, now));
  }
  get phone() { return this.world.W < 620; }

  /**
   * above / below: blocks { text, size, italic, v (brightness), mark: [from, to] , delay }.
   * word: { target, given: Set, length: bool, article, typed, art, mode } or null.
   */
  show({ above = [], below = [], word = null, at = 0.82 } = {}) {
    const now = performance.now();
    const stamp = (list, old) => list.filter(Boolean).map((b, i) => ({ ...b, born: old[i]?.text === b.text ? old[i].born : now + (b.delay ?? 0) }));
    this.above = stamp(above, this.above); this.below = stamp(below, this.below);
    if (word) word.born ??= now;
    this.word = word; this.at = at;
  }
  say(...blocks) { this.show({ above: this.above, word: this.word, at: this.at, below: blocks }); }

  #wrap(g, text, width) {
    const lines = []; let line = '', from = 0, i = 0;
    for (const w of text.split(' ')) {
      if (line && g.measureText(line + ' ' + w).width > width) { lines.push({ line, from }); from = i; line = w; } else line = line ? line + ' ' + w : w;
      i += w.length + 1;
    }
    lines.push({ line, from });
    return lines;
  }
  #measure(g, b) {
    const k = this.phone ? 0.8 : 1, size = Math.round(max(15, (b.size ?? 20) * k));
    g.font = font(size, b.w ?? (b.italic ? 400 : 600), b.italic);
    const lines = this.#wrap(g, b.text, min(this.world.W - 36, b.width ?? 780));
    return { b, size, lines, h: lines.length * size * 1.16 + (b.gap ?? 8) };
  }
  #block(g, m, y, now) {
    const { b, size, lines } = m, k = max(0, min(1, (now - b.born) / 420));
    g.font = font(size, b.w ?? (b.italic ? 400 : 600), b.italic); g.textAlign = 'left';
    for (const { line, from } of lines) {
      let x = this.world.W / 2 - g.measureText(line).width / 2; y += size * 1.16;
      const cuts = [0, line.length];
      for (const [a, z] of b.marks ?? []) for (const q of [a - from, z - from]) if (q > 0 && q < line.length) cuts.push(q);
      cuts.sort((p, q) => p - q);
      for (let i = 1; i < cuts.length; i++) {
        const part = line.slice(cuts[i - 1], cuts[i]), mid = from + (cuts[i - 1] + cuts[i]) / 2, hot = (b.marks ?? []).some(([a, z]) => mid >= a && mid < z);
        const heard = b.until === undefined || mid <= b.until ? 1 : 0.35;
        g.fillStyle = shade((hot ? 1 : b.v ?? 0.72) * heard, k * this.alpha);
        g.shadowColor = hot ? shade(0.6, 0.9) : 'transparent'; g.shadowBlur = hot ? 16 : 0;
        g.fillText(part, x, y); x += g.measureText(part).width;
      }
    }
    g.shadowBlur = 0;
  }

  draw(g, now) {
    const { W, view } = this.world, w = this.word, big = w ? this.wordSize(g) : 0;
    let y = this.at * view;
    const ups = this.above.map((b) => this.#measure(g, b)), downs = this.below.map((b) => this.#measure(g, b));
    // never let the text run off the foot of the visible world
    const under = downs.reduce((a, m) => a + m.h, 0) + 10, foot = view - (this.world.bottom ? 6 : 58);
    if (y + big * 0.32 + under > foot) y = foot - under - big * 0.32;
    let top = y - big * 0.86;
    for (const m of [...ups].reverse()) { top -= m.h; this.#block(g, m, top, now); }
    this.top = top;
    let down = y + big * 0.3;
    for (const m of downs) { this.#block(g, m, down, now); down += m.h; }
    this.world.band = this.also ? [top - 6, this.also] : this.above.length || w || this.below.length ? [top - 6, down + 10] : null;
    if (w) this.#word(g, w, y, big, now);
    this.y = y;
  }

  wordSize(g) {
    const w = this.word, full = this.phone ? 62 : w.small ? 78 : 96, text = `${w.art || w.article ? 'het ' : ''}${(w.length || w.mode === 'lit' ? w.target : '') || w.typed || 'xxxx'}`;
    g.font = font(full);
    return full * min(1, (W => (W - 40) / (g.measureText(text.length > (w.typed?.length ?? 0) ? text : w.typed).width + full * 0.4))(this.world.W));
  }

  #word(g, w, y, size, now) {
    const t = now / 1000, still = this.world.still, list = [], push = (c, state, i = 0) => list.push({ c, state, i });
    const art = w.art || (w.showArt ? w.article : '');
    if (art) { [...art].forEach((c) => push(c, w.art || w.mode === 'lit' ? 'on' : 'given')); push(' ', 'space'); }
    const typed = [...w.typed], target = [...w.target], known = w.length ? target.length : Math.max(0, ...[...w.given].map((i) => i + 1));
    if (w.mode === 'lit') target.forEach((c, i) => push(c, 'lit', i));
    else for (let i = 0; i < max(typed.length, known); i++) {
      if (typed[i]) push(typed[i], w.bad?.has(i) ? 'bad' : 'on', i);
      else push(w.given.has(i) ? target[i] : '·', w.given.has(i) ? 'given' : 'gap', i);
    }
    g.font = font(size); g.textAlign = 'left';
    const pad = size * 0.03, wide = (e) => (e.state === 'space' ? size * 0.2 : e.state === 'gap' ? size * 0.36 : g.measureText(e.c).width) + pad;
    let x = this.world.W / 2 - list.reduce((a, e) => a + wide(e), 0) / 2;
    const fall = w.mode === 'fall' ? (now - w.fallAt) / 1000 : 0;
    let cursor = x, n = 0;
    for (const e of list) {
      const wd = wide(e), bob = still ? 0 : sin(t * 1.7 + n * 0.7) * size * 0.012, pop = e.state === 'on' && n === list.length - 1 ? max(0, 1 - (now - (w.last ?? 0)) / 160) : 0;
      let v = { on: 0.86, lit: 1, given: 0.38, gap: 0.32, bad: 0.42, space: 0 }[e.state], dx = 0, dy = bob, a = 1;
      if (e.state === 'on' || e.state === 'lit') v += still ? 0 : 0.06 * sin(t * 11 + n * 2) * sin(t * 3.1 + n);
      if (e.state === 'lit') { const k = max(0, 1 - (now - w.litAt - n * 28) / 260); dy -= still ? 0 : sin(min(1, 1 - k) * Math.PI) * size * 0.16; }
      if (e.state === 'bad') { dy += size * 0.16; dx = still ? 0 : sin(t * 34 + n) * 1.6; }
      if (fall && !still) { dy += fall * fall * size * (3 + (n % 3)); dx += (n % 2 ? 1 : -1) * fall * 26; a = max(0, 1 - fall * 1.5); v *= 1 - fall * 0.6; } else if (fall) a = max(0, 1 - fall * 2);
      g.save(); g.translate(x + wd / 2 + dx, y + dy);
      if (pop && !still) g.scale(1 + pop * 0.25, 1 + pop * 0.35);
      if (fall && !still) g.rotate(((n % 2) - 0.5) * fall * 2.5);
      if (e.state === 'on' || e.state === 'lit') { g.shadowColor = shade(e.state === 'lit' ? 0.7 : 0.5, 0.95); g.shadowBlur = size * (e.state === 'lit' ? 0.42 : 0.26); }
      g.fillStyle = shade(v, a * this.alpha); g.textAlign = 'center'; g.fillText(e.c, 0, 0);
      if (e.state === 'bad') { g.fillRect(-wd * 0.3, size * 0.12, wd * 0.6, 2); }
      g.restore(); g.shadowBlur = 0;
      x += wd; n++;
      if (e.state === 'on' || e.state === 'bad' || (e.state === 'space' && w.art)) cursor = x;
    }
    if (w.mode === 'type') { // the spark you hold
      const f = still ? 0.9 : 0.75 + 0.25 * sin(t * 6.3) * sin(t * 2.1), h = size * 0.62;
      const s = g.createRadialGradient(cursor + 5, y - h * 0.42, 0, cursor + 5, y - h * 0.42, h * 0.8);
      s.addColorStop(0, shade(0.95, 0.9 * f)); s.addColorStop(0.08, shade(0.7, 0.55 * f)); s.addColorStop(1, shade(0.4, 0)); g.fillStyle = s;
      g.fillRect(cursor - h, y - h * 1.4, h * 2, h * 2);
      g.fillStyle = shade(1, f); g.fillRect(cursor + 4, y - h * 0.78, 2.5, h * 0.72);
    }
    this.cursor = { x: cursor, y: y - size * 0.3 };
  }
}
