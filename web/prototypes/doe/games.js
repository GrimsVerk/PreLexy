// Microgames for words that name or describe something: feed it, slap it, catch it, fling the word at
// its meaning. Plus two for words that are nearly yours: pull a tooth, eat the letter soup.
import { C, INK, makeSprite, ransom } from './paper.js';
import { PROPS, sprite, WORDS } from './drawings.js';
import { mix, puppet, table } from './acts.js';
import { add, chalk, confetti, drop, every, hand, label, marker, S, thump, tw, wait } from './stage.js';
import { sfx } from './noise.js';

export const full = (w) => (w.article ? `${w.article} ${w.word}` : w.word);
export const drawable = (w) => w.id in WORDS;
const the = (w) => (w.pos === 'NOUN' ? `the ${w.en}` : `“${w.en}”`);
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const paper = () => document.getElementById('stage').getContext('2d');

/** Pictures to choose from: the word plus others that can be drawn and cannot be argued for. */
export function pictures(word, game, n, hard) {
  const out = [word];
  const order = hard ? [...word.near, ...mix(word.far)] : [...mix(word.far)];
  const pool = [...order.map((id) => game.byId.get(id)), ...mix(game.words)].filter((w) => w && drawable(w));
  for (const w of pool) {
    if (out.length >= n) break;
    if (out.some((o) => o.id === w.id || o.en === w.en || o.clash.includes(w.id) || w.clash.includes(o.id))) continue;
    if (LOOKS.some((l) => l.includes(w.id) && out.some((o) => l.includes(o.id)))) continue;
    out.push(w);
  }
  return mix(out);
}
// pictures a sensible person could mix up
const LOOKS = [['dag', 'avond', 'laat', 'vroeg'], ['tijd', 'laat', 'maand', 'dag'], ['huis', 'dak', 'winkel', 'raam'], ['stroom', 'gevaar', 'gevaarlijk', 'accu', 'laadpaal', 'zekering'], ['blij', 'trots', 'gek', 'gevoel', 'hoofd', 'jongen', 'vrouw', 'praten', 'verbazen', 'zorgen', 'denken'], ['spel', 'kans', 'doel'], ['geld', 'duur', 'gratis', 'kaart'], ['brievenbus', 'postbus', 'post'], ['scherm', 'aflevering', 'plaat'], ['oplossing', 'stroom', 'denken'], ['auto', 'ongeluk', 'motor'], ['lekker', 'gezond'], ['wereld', 'schijf'], ['wiskunde', 'lijst', 'vraag'], ['liefde', 'gevoel'], ['verbinding', 'glasvezel', 'zekering'], ['snel', 'vliegtuig'], ['vakantie', 'dag'], ['richting', 'afstand'], ['muur', 'dak'], ['kast', 'huis']];

class Pick {
  constructor(word, words, host, game) { this.word = word; this.words = words; this.host = host; this.game = game; this.nodes = []; this.live = false; }
  add(...a) { const n = add(...a); this.nodes.push(n); return n; }
  ask(word) { if (word) this.word = word; this.live = true; return new Promise((done) => { this.done = done; }); }
  choose(it) {
    if (!this.live || !it) return;
    this.live = false; this.grab = null;
    this.done({ word: it.word, it, x: it.node.x, y: it.node.y, told: this.told(it.word) });
  }
  timeout() { if (!this.live) return; this.live = false; this.done({ word: null, x: S.W / 2, y: S.H / 2, told: { nl: 'Te laat!', en: 'Too late!' } }); }
  hit(p, f = 1.1) { return this.items.filter((i) => i.node.alpha > 0.5).map((i) => ({ i, d: Math.hypot(p.x - i.node.x, p.y - (i.node.y + (i.low ?? 0))) })).filter((q) => q.d < q.i.node.r * f).sort((a, b) => a.d - b.d)[0]?.i; }
  down(p) { if (this.live) this.choose(this.hit(p)); }
  key(n) { if (!hand.busy) this.choose(this.items[n - 1]); }
  correct() { return this.items.find((i) => i.word.id === this.word.id); }
  perform(it) { return it && puppet([[it.node.x, it.node.y, 0], [it.node.x, it.node.y, 80]], this); }
  reset() { for (const i of this.items) Object.assign(i.node, { x: i.x, y: i.y, sx: 1, sy: 1, rot: 0, alpha: 1, eyes: 'look', z: 8 }); }
  close() { this.live = false; this.off?.(); drop(...this.nodes); for (const k of ['paint', 'over']) S[k] = S[k].filter((f) => f !== this.pf && f !== this.of); S.input = null; S.held = false; this.shut?.(); }
}
const popIn = (items) => items.forEach((it, n) => { it.node.sx = it.node.sy = 0.01; wait(n * 80).then(() => { sfx('pop'); tw(it.node, { sx: 1, sy: 1 }, 260, 'back'); }); });

// ---------------------------------------------------------------- pictures
/** Feed the shouting man what he shouts for. */
class Feed extends Pick {
  told(w) { return { nl: `Je voerde mij: ${full(w)}.`, en: `You fed me ${the(w)}.` }; }
  open() {
    const t = table(), { W, H, tall } = S, n = this.words.length;
    this.mouth = { x: W * 0.5, y: H * (tall ? 0.6 : 0.68) };
    this.host.bossMouth(this.mouth, H * (tall ? 0.36 : 0.52));
    const spots = tall ? [[0.18, 0.36], [0.82, 0.36], [0.17, 0.8], [0.83, 0.8]] : [[0.14, 0.44], [0.86, 0.44], [0.2, S.low ? 0.71 : 0.78], [0.8, S.low ? 0.71 : 0.78]];
    const order = n === 3 ? [0, 1, pick([2, 3])] : [0, 1, 2, 3];
    this.items = this.words.map((word, i) => { const [x, y] = [spots[order[i]][0] * W, spots[order[i]][1] * H]; return { word, x, y, node: this.add(sprite(`w:${word.id}`), { x, y, size: t.slot * 1.1, z: 30, tag: String(i + 1) }) }; });
    popIn(this.items); S.input = this;
  }
  down(p) { if (!this.live) return; const it = this.hit(p); if (!it) return; this.grab = { it, dx: it.node.x - p.x, dy: it.node.y - p.y, p0: p, path: [p] }; it.node.z = 40; it.node.eyes = 'wide'; sfx('pop'); this.host.gape(0.75); tw(it.node, { sx: 1.12, sy: 1.12 }, 90); }
  move(p) { const g = this.grab; if (!g || !this.live) return; const q = g.path.at(-1); g.path.push(p); if (g.path.length > 20) g.path.shift(); g.it.node.x = p.x + g.dx; g.it.node.y = p.y + g.dy; g.it.node.rot = Math.max(-0.5, Math.min(0.5, (p.x - q.x) * 0.03)); if (Math.hypot(g.it.node.x - this.mouth.x, g.it.node.y - this.mouth.y) < g.it.node.r * 0.95) this.choose(g.it); }
  up(p) {
    const g = this.grab; if (!g || !this.live) return; this.grab = null;
    const q = g.path.filter((s) => p.t - s.t < 110)[0] ?? g.p0, dt = Math.max(16, p.t - q.t), n = g.it.node;
    const best = Math.min(...[0, 80, 160, 240].map((ms) => Math.hypot(n.x + (p.x - q.x) / dt * ms - this.mouth.x, n.y + (p.y - q.y) / dt * ms - this.mouth.y)));
    if (best < n.r * 1.7) return this.choose(g.it);
    if (Math.hypot(p.x - g.p0.x, p.y - g.p0.y) < 12) return this.choose(g.it); // a plain tap sends it flying too
    this.host.gape(0.3); sfx('boing'); tw(n, { x: g.it.x, y: g.it.y, sx: 1, sy: 1, rot: 0 }, 280, 'back');
  }
  key(n) { const it = this.items[n - 1]; if (it && this.live && !hand.busy) this.perform(it); }
  perform(it) { return it && puppet([[it.x, it.y, 0], [this.mouth.x, this.mouth.y, 380]], this); }
  async gag(r, ok) {
    const n = r.it?.node; if (!n) return wait(300);
    this.host.gape(1); await tw(n, { x: this.mouth.x, y: this.mouth.y, sx: 0.55, sy: 0.55, rot: n.rot + 1 }, 150, 'in');
    if (ok) { n.alpha = 0; for (let i = 0; i < 3; i++) { sfx('crunch'); this.host.gape(0); await wait(110); this.host.gape(0.45); await wait(90); } this.host.gape(0); sfx('burp'); await wait(250); return; }
    this.host.gape(0.1); await wait(170); this.host.face('dizzy'); this.host.gape(1); sfx('rasp', 0.5); thump(6);
    await tw(n, { x: S.W * 0.5, y: S.H * 0.5, sx: 3.2, sy: 3.2, rot: 7 }, 330, 'in'); sfx('splat'); await tw(n, { y: S.H * 1.5 }, 420, 'in'); this.host.face('look'); this.host.gape(0.2);
  }
  shut() { this.host.gape(null); }
}

/** Puppets on sticks. Slap the right one. */
class Slap extends Pick {
  told(w) { return { nl: `Je mepte: ${full(w)}.`, en: `You slapped ${the(w)}.` }; }
  open() {
    const { W, H, tall } = S, n = this.words.length;
    const grid = tall ? [[0.27, 0.42], [0.73, 0.42], [0.27, 0.7], [0.73, 0.7]] : [[0.14, 0.56], [0.38, 0.62], [0.62, 0.56], [0.86, 0.62]];
    const size = Math.min(W * (tall ? 0.4 : 0.2), H * (tall ? 0.21 : 0.32));
    this.items = this.words.map((word, i) => { const [x, y] = [grid[i][0] * W, grid[i][1] * H]; return { word, x, y, node: this.add(sprite(`w:${word.id}`), { x, y: H * 1.2, size, z: 8, tag: String(i + 1), stick: true }) }; });
    this.items.forEach((it, i) => wait(i * 70).then(() => { sfx('boing'); tw(it.node, { y: it.y }, 300, 'back'); }));
    this.pf = () => this.items.forEach((it) => { if (it.node.alpha) marker.line([[it.node.x, it.node.y + it.node.r * 0.7], [it.node.x + 4, it.node.y + (tall ? it.node.r * 1.75 : H)]], 13, C.brown); });
    S.paint.push(this.pf); S.input = this;
  }
  async gag(r) {
    const n = r.it?.node; if (!n) return wait(300);
    const h = this.add(sprite('mep'), { x: n.x + 200, y: n.y + 60, size: n.size * 1.05, z: 40, rot: 0.9 });
    await tw(h, { x: n.x + 14, y: n.y + 8, rot: -0.2 }, 110, 'in'); sfx('slap'); thump(6); n.eyes = 'dead';
    tw(h, { x: n.x - 130, rot: -0.9 }, 200); await tw(n, { rot: -7, x: n.x - S.W * 0.3, y: n.y - 60 }, 330, 'lin'); await tw(n, { y: S.H * 1.3, rot: -12 }, 260, 'in'); drop(h);
  }
}

/** It is raining things, slowly. Catch the right one before it lands. */
class Rain extends Pick {
  told(w) { return { nl: `Je ving: ${full(w)}.`, en: `You caught ${the(w)}.` }; }
  open() {
    const { W, H, tall } = S, n = this.words.length;
    const size = Math.min(W / n * (tall ? 0.88 : 0.7), H * (tall ? 0.17 : 0.26));
    this.items = this.words.map((word, i) => { const x = W * ((i + 0.5) / n) * (tall ? 1 : 0.76) + (tall ? 0 : W * 0.22); return { word, x, y0: H * (tall ? (i % 2 ? 0.34 : 0.5) : 0.42 + (i % 2) * 0.1), node: this.add(sprite(`w:${word.id}`), { x, y: -size, size, z: 9, tag: String(i + 1), tagY: size * 0.42 }), chute: this.add(sprite('parachute'), { x, y: -size * 1.6, size: size * 0.95, z: 8 }) }; });
    this.items.forEach((it) => { it.y = it.y0; it.drift = 0; tw(it, { drift: 1 }, 420, 'out'); });
    this.off = every(() => { for (const it of this.items) { if (it.caught) continue; const f = this.host.burnt(); it.node.y = -size + (it.y0 + size) * it.drift + f * H * (tall ? 0.24 : 0.22); it.node.x = it.x + Math.sin(S.t / 420 + it.x) * (tall ? 3 : 9); it.node.rot = Math.sin(S.t / 420 + it.x) * 0.12; it.chute.x = it.node.x; it.chute.y = it.node.y - size * 0.72; it.chute.rot = it.node.rot; } });
    S.input = this;
  }
  reset() { for (const it of this.items) { it.caught = false; it.node.alpha = it.chute.alpha = 1; Object.assign(it.node, { sx: 1, sy: 1, eyes: 'look' }); } }
  async gag(r, ok) {
    const it = r.it; if (!it) { this.items.forEach((i) => { i.caught = true; tw(i.node, { y: S.H * 0.85 }, 200, 'in'); i.chute.alpha = 0; i.node.eyes = 'dead'; }); await wait(200); sfx('splat'); thump(5); return wait(200); }
    it.caught = true; const n = it.node, h = this.add(sprite('mep'), { x: n.x, y: S.H + 90, size: n.size * 1.1, z: 7 });
    await tw(h, { y: n.y + n.r * 0.55 }, 150); sfx('slap'); it.chute.alpha = 0; n.eyes = ok ? 'happy' : 'wide';
    if (ok) { tw(h, { y: h.y - 40 }, 160); await tw(n, { y: n.y - 60, sx: 1.25, sy: 1.25, rot: 0 }, 160, 'back'); await wait(330); } else { sfx('crunch'); for (let i = 0; i < 3; i++) { tw(h, { rot: 0.3 }, 80); await tw(n, { rot: 0.5, x: n.x + 14 }, 80); tw(h, { rot: -0.3 }, 80); await tw(n, { rot: -0.5, x: n.x - 14 }, 80); } sfx('aah', 0.5); await tw(h, { y: S.H + 160 }, 220, 'in'); }
    drop(h);
  }
}
export const PICTURE_GAMES = { feed: Feed, slap: Slap, rain: Rain };

// ---------------------------------------------------------------- meanings
class Meaning extends Pick {
  told(w) { return { nl: `Dat is: ${full(w)}.`, en: `That one is “${w.en}”.` }; }
  grid(yTall = [0.4, 0.66], yWide = [0.54, 0.6]) {
    const { W, H, tall } = S;
    return this.words.map((_, i) => (tall ? [W * (i % 2 ? 0.74 : 0.26), H * yTall[i >> 1]] : [W * (0.14 + i * 0.24), H * yWide[i % 2]]));
  }
  signs(dy, z = 1) {
    const { W, tall } = S;
    this.of = () => { if (this.words.length && !this.hush) for (const it of this.items) if (it.node.alpha > 0.5 && !it.gone) label(it.word.en, it.node.x, it.node.y + it.node.r * dy, tall ? 27 : 33, { width: W * (tall ? 0.36 : 0.18), rot: (it.x % 7 - 3) * 0.012, fill: it.fill ?? '#fffdf6' }); };
    S.over.push(this.of);
  }
}
/** The word is a wet lump. Fling it at whoever holds its meaning. */
class Splat extends Meaning {
  told(w) { return { nl: `Dat was raak bij: ${full(w)}.`, en: `You hit “${w.en}”.` }; }
  open() {
    const { W, H, tall } = S, at = this.grid([0.35, 0.59], [0.42, 0.42]), size = Math.min(W * (tall ? 0.32 : 0.17), H * (tall ? 0.16 : 0.27)), who = mix(Object.keys(PROPS));
    this.items = this.words.map((word, i) => ({ word, x: at[i][0], y: at[i][1], low: size * 0.3, node: this.add(sprite(who[i]), { x: at[i][0], y: at[i][1], size, z: 8, tag: String(i + 1) }) }));
    popIn(this.items); this.signs(1.08);
    this.p0 = { x: W / 2, y: H * (tall ? 0.84 : 0.8) };
    this.blob = this.add(sprite('kwak'), { x: this.p0.x, y: this.p0.y, size: Math.min(150, H * 0.2), z: 20 });
    this.pf = () => { if (this.live && !this.grab) chalk([[this.p0.x - 6, this.p0.y - this.blob.r * 0.95], [this.p0.x + 4, this.p0.y - this.blob.r * 1.5 - Math.sin(S.t / 170) * 5]], 7, C.green); };
    S.paint.push(this.pf); S.input = this;
  }
  down(p) { if (!this.live) return; if (Math.hypot(p.x - this.blob.x, p.y - this.blob.y) < this.blob.r * 1.3) { this.grab = { p0: p, path: [p] }; sfx('splat'); this.blob.eyes = 'wide'; return; } this.choose(this.hit(p, 1.35)); }
  move(p) { const g = this.grab; if (!g || !this.live) return; g.path.push(p); if (g.path.length > 20) g.path.shift(); this.blob.x = p.x; this.blob.y = p.y; this.blob.sx = 1 + Math.sin(S.t / 60) * 0.08; }
  up(p) {
    const g = this.grab; if (!g || !this.live) return; this.grab = null;
    const on = this.items.find((i) => Math.hypot(i.node.x - p.x, i.node.y + i.low - p.y) < i.node.r * 1.05); if (on) return this.choose(on);
    const q = g.path.filter((s) => p.t - s.t < 130)[0] ?? g.p0, vx = p.x - q.x, vy = p.y - q.y;
    if (Math.hypot(vx, vy) > 14) { // follow the throw to the nearest face along it
      const a = Math.atan2(vy, vx), aim = this.items.map((i) => { let d = Math.atan2(i.node.y - p.y, i.node.x - p.x) - a; d = Math.abs(Math.atan2(Math.sin(d), Math.cos(d))); return { i, d: d + Math.hypot(i.node.x - p.x, i.node.y - p.y) / 6000 }; }).sort((b, c) => b.d - c.d)[0];
      if (aim.d < 0.6) return this.choose(aim.i);
    }
    this.blob.eyes = 'look'; sfx('boing'); tw(this.blob, { x: this.p0.x, y: this.p0.y, sx: 1 }, 260, 'back');
  }
  perform(it) { return it && puppet([[this.p0.x, this.p0.y, 0], [it.x, it.y + it.node.r * 0.4, 300]], this); }
  key(n) { const it = this.items[n - 1]; if (it) this.choose(it); }
  reset() { super.reset(); Object.assign(this.blob, { ...this.p0, sx: 1, sy: 1, rot: 0, alpha: 1, eyes: 'look' }); }
  async gag(r) {
    const it = r.it; if (!it) { sfx('rasp', 0.5); await tw(this.blob, { sy: 0.2, sx: 1.6 }, 300); return; }
    sfx('whoosh'); await tw(this.blob, { x: it.node.x, y: it.node.y - 6, rot: 6.28, sx: 0.9, sy: 0.9 }, 190, 'in'); sfx('splat'); thump(5); it.node.eyes = 'dead'; confetti(it.node.x, it.node.y, 12, ['#a4d63a', '#7fae22'], 0.8);
    tw(it.node, { rot: 0.2 }, 90); await tw(this.blob, { sx: 1.25, sy: 1, rot: 6.4 }, 90); await tw(this.blob, { y: it.node.y + it.node.r * 0.35, sy: 1.25 }, 480, 'io');
  }
}
/** Flies carry the meanings. You have the swatter. */
class Swat extends Meaning {
  told(w) { return { nl: `Je sloeg: ${full(w)}.`, en: `You swatted “${w.en}”.` }; }
  open() {
    const { W, H, tall } = S, at = this.grid([0.38, 0.65], [0.5, 0.58]), size = Math.min(W * (tall ? 0.3 : 0.15), H * 0.2);
    this.items = this.words.map((word, i) => ({ word, x: at[i][0], y: at[i][1], low: size * 0.4, node: this.add(sprite('vlieg'), { x: -80, y: at[i][1] - 60, size, z: 8, tag: String(i + 1), seed: i * 3 }) }));
    this.items.forEach((it, i) => wait(i * 60).then(() => tw(it.node, { x: it.x, y: it.y }, 380, 'out')));
    sfx('zap'); this.signs(1.0);
    this.bat = this.add(sprite('mepper'), { x: W * 0.9, y: H * 0.9, size: Math.min(170, H * 0.22), z: 40, rot: -0.3 });
    this.off = every(() => { if (this.live) { this.bat.x += (S.look.x + 20 - this.bat.x) * 0.6; this.bat.y += (S.look.y + this.bat.size * 0.55 - this.bat.y) * 0.6; for (const [i, it] of this.items.entries()) { it.node.y = it.y + Math.sin(S.t / 260 + i * 2) * 5; it.node.rot = Math.sin(S.t / 110 + i) * 0.1; } } });
    S.input = this;
  }
  move() {}
  async gag(r) {
    const it = r.it; if (!it) { this.items.forEach((i) => tw(i.node, { y: -100, x: i.x + 120 }, 380, 'in')); return wait(420); }
    Object.assign(this.bat, { x: it.node.x + 20, y: it.node.y + this.bat.size * 0.2, rot: 0.6 }); await tw(this.bat, { rot: -0.1, y: it.node.y + this.bat.size * 0.45, sx: 1.15, sy: 1.1 }, 90, 'in'); sfx('slap'); sfx('splat'); thump(6); it.node.eyes = 'dead'; it.node.sy = 0.35; it.node.sx = 1.4; confetti(it.node.x, it.node.y, 10, ['#a4d63a', C.dark], 0.7);
    await wait(120); await tw(this.bat, { x: this.bat.x + 120, y: this.bat.y + 80, rot: 0.4 }, 180); await tw(it.node, { y: S.H * 1.2 }, 360, 'in');
  }
}
/** Four doors. Behind one is granny with cake. Behind the others is a boxing glove. */
class Doors extends Meaning {
  told(w) { return { nl: `Achter die deur zat: ${full(w)}.`, en: `Behind that door was “${w.en}”.` }; }
  open() {
    const { W, H, tall } = S, h = tall ? H * 0.25 : H * 0.46, size = (h / 260) * 200, at = this.grid([0.38, 0.67], [0.58, 0.58]);
    this.items = this.words.map((word, i) => { const [x, y] = at[i]; const hole = this.add(sprite('gang'), { x, y, size, z: 5, eyes: 'none' }); return { word, x, y, hole, node: this.add(sprite('deur'), { x, y, size, z: 8, tag: String(i + 1), tagX: -size * 0.32, tagY: -h * 0.42, wob: 0.4 }) }; });
    popIn(this.items); this.items.forEach((i) => { i.hole.sx = i.hole.sy = 0.01; tw(i.hole, { sx: 1, sy: 1 }, 700, 'lin'); }); this.signs(-0.3); S.input = this;
  }
  down(p) { if (!this.live) return; const it = this.items.find((i) => Math.abs(p.x - i.x) < i.node.r * 0.95 && Math.abs(p.y - i.y) < i.node.r * 1.4); this.choose(it); }
  async gag(r, ok) {
    const it = r.it; if (!it) { sfx('snore'); return wait(420); }
    it.gone = true; sfx('click'); await tw(it.node, { sx: 0.12, x: it.x - it.node.r * 0.72 }, 190, 'io');
    if (ok) { const o = this.add(sprite('oma'), { x: it.x, y: it.y + it.node.r * 0.25, size: it.node.size * 0.7, z: 20, sx: 0.2, sy: 0.2 }), t = this.add(sprite('taart'), { x: it.x, y: it.y + it.node.r * 1.25, size: it.node.size * 0.62, z: 21, sx: 0.2, sy: 0.2 }); o.eyes = 'happy'; sfx('mwah'); tw(t, { sx: 1.2, sy: 1.2 }, 220, 'back'); await tw(o, { sx: 1.2, sy: 1.2 }, 220, 'back'); confetti(it.x, it.y, 14); return wait(420); }
    const g = this.add(sprite('handschoen'), { x: it.x, y: it.y, size: it.node.size * 0.5, z: 45, sx: 0.4, sy: 0.4, rot: 0.3 }); sfx('whoosh'); await tw(g, { x: S.W / 2, y: S.H * 0.5, sx: 6, sy: 6, rot: -0.2 }, 210, 'in'); sfx('bonk'); sfx('boom'); thump(12); await wait(160); await tw(g, { x: it.x, y: it.y, sx: 0.2, sy: 0.2 }, 260); it.gone = false; it.node.sx = 1; it.node.x = it.x;
  }
}
export const MEANING_GAMES = { splat: Splat, swat: Swat, doors: Doors };

// ---------------------------------------------------------------- the sentence has a hole
export class Tooth extends Pick {
  told(w) { return { nl: `Je koos: ${full(w)}.`, en: `You picked “${w.en}”.` }; }
  open() {
    const { W, H, tall } = S;
    this.m = { x: W / 2, y: H * (tall ? 0.5 : 0.5), w: Math.min(W * 0.86, H * 0.8), h: H * (tall ? 0.15 : 0.24) };
    const at = this.words.map((_, i) => (tall ? [W * (i % 2 ? 0.74 : 0.26), H * (0.72 + (i >> 1) * 0.12)] : [W * (0.14 + i * 0.24), H * 0.83])), size = Math.min(W * (tall ? 0.44 : 0.22), 260);
    this.items = this.words.map((word, i) => ({ word, x: at[i][0], y: at[i][1], node: this.add(tooth(full(word)), { x: at[i][0], y: at[i][1], size, z: 12, tag: String(i + 1), tagX: -size * 0.44, tagY: -size * 0.2 }) }));
    popIn(this.items);
    this.pf = () => {
      const { x, y, w, h } = this.m, g = paper(), n = 7, tw_ = w / n;
      const arch = (dy, c, grow) => { g.fillStyle = c; g.beginPath(); for (let i = 0; i <= 12; i++) { const a = Math.PI * (i / 12); g.lineTo(x - Math.cos(a) * (w / 2 + grow), y - Math.sin(a) * (h * 0.62 + grow) + dy); } for (let i = 12; i >= 0; i--) { const a = Math.PI * (i / 12); g.lineTo(x - Math.cos(a) * (w / 2 + grow), y + Math.sin(a) * (h * 0.62 + grow) + dy); } g.closePath(); g.fill(); };
      arch(6, 'rgba(20,12,6,.3)', 26); arch(0, '#fffdf6', 24); arch(0, C.red, 18); arch(0, '#4a0d12', 0);
      g.fillStyle = C.pink; g.beginPath(); g.ellipse(x, y + h * 0.42, w * 0.22, h * 0.2, 0, 0, 7); g.fill();
      for (let i = 0; i < n; i++) { if (i === 3) continue; const q = Math.abs(i - 3) / 3, tx = x - w / 2 + i * tw_, ty = y - h * 0.5 * Math.sqrt(1 - q * q * 0.8); g.fillStyle = i === 5 ? C.sun : '#fffdf6'; g.strokeStyle = INK; g.lineWidth = 3; g.beginPath(); g.moveTo(tx + 3, ty); g.lineTo(tx + tw_ - 3, ty); g.lineTo(tx + tw_ - 6, ty + h * 0.42); g.lineTo(tx + 7, ty + h * 0.44); g.closePath(); g.fill(); g.stroke(); }
      const q = calmPulse(); g.setLineDash([9, 8]); g.strokeStyle = C.sun; g.lineWidth = 4 + q; g.strokeRect(x - tw_ / 2 + 4, y - h * 0.5, tw_ - 8, h * 0.46); g.setLineDash([]);
    };
    S.paint.push(this.pf); S.input = this;
  }
  hit(p) { return this.items.find((i) => Math.abs(p.x - i.node.x) < i.node.r * 1.02 && Math.abs(p.y - i.node.y) < i.node.r * 0.42); }
  down(p) { if (!this.live) return; const it = this.hit(p); if (it) { this.grab = { it, dx: it.node.x - p.x, dy: it.node.y - p.y, p0: p }; it.node.z = 30; sfx('pop'); } }
  move(p) { const g = this.grab; if (!g || !this.live) return; g.it.node.x = p.x + g.dx; g.it.node.y = p.y + g.dy; if (Math.abs(g.it.node.x - this.m.x) < this.m.w * 0.2 && Math.abs(g.it.node.y - this.m.y) < this.m.h * 0.5) this.choose(g.it); }
  up(p) { const g = this.grab; if (!g || !this.live) return; this.grab = null; if (Math.hypot(p.x - g.p0.x, p.y - g.p0.y) < 12) return this.choose(g.it); sfx('boing'); tw(g.it.node, { x: g.it.x, y: g.it.y }, 260, 'back'); }
  perform(it) { return it && puppet([[it.x, it.y, 0], [this.m.x, this.m.y - 10, 360]], this); }
  async gag(r, ok) { const n = r.it?.node; if (!n) return; await tw(n, { x: this.m.x, y: this.m.y - this.m.h * 0.26, sx: 0.62, sy: 0.62, rot: 0 }, 150, 'in'); sfx('click'); if (ok) { sfx('ding'); await wait(260); return; } sfx('rasp', 0.4); await tw(n, { rot: 0.5 }, 160); await tw(n, { y: S.H * 1.2, rot: 3 }, 380, 'in'); }
}
const calmPulse = () => Math.abs(Math.sin(S.t / 260)) * 2;
const teeth = new Map();
function tooth(text) {
  if (!teeth.has(text)) teeth.set(text, makeSprite(`tand ${text}`, (p) => { p.poly([[-96, -34], [96, -34], [90, 22], [56, 26], [44, 44], [28, 26], [-28, 26], [-44, 44], [-58, 26], [-90, 22]], '#fffdf6', { shade: 0.15 }); const g = p.g; let s = 38; g.font = `${s}px "Londrina Solid"`; while (g.measureText(text).width > 168 && s > 16) g.font = `${--s}px "Londrina Solid"`; p.txt(text, 0, -5, s, INK, 'Londrina Solid'); }, [104, 52]));
  return teeth.get(text);
}

// ---------------------------------------------------------------- letter soup: Dutch from memory
export class Soup extends Pick {
  told() { return { nl: `Het was: ${full(this.word)}.`, en: 'That soup spelled something else.' }; }
  open() {
    const { W, H, tall } = S, w = this.word, art = w.article && !w.article.includes('/') ? w.article : null;
    const step = w.word.length > 7 ? 2 : 1, parts = [];
    for (let i = 0; i < w.word.length; i += step) parts.push(w.word.slice(i, i + step));
    this.want = [...(art ? [art] : []), ...parts]; this.got = []; this.errors = 0; this.buf = '';
    const extra = 'aeinorst'.split('').filter((c) => !parts.includes(c)), noise = step === 1 ? mix(extra).slice(0, 2) : ['en', 'er', 'ij', 'aa'].filter((c) => !parts.includes(c)).slice(0, 2);
    const all = mix([...this.want, ...noise, ...(art ? [art === 'de' ? 'het' : 'de'] : [])]);
    const kw = Math.min(W * 0.96, H * (S.low ? 1.1 : 0.95)), by = H * (S.low ? 0.86 : 0.74); this.c = { x: W / 2, y: by, w: kw };
    this.bowl = this.add(sprite('kom'), { x: W / 2, y: by, size: kw / 2, z: 5 });
    const top = by - (60 * kw) / 400, cols = Math.ceil(all.length / 2), size = Math.min(kw / (cols + 1.4), 92);
    this.cell = size;
    this.items = all.map((s, i) => { const row = i % 2, c = i >> 1, x = W / 2 + (c - (cols - 1) / 2 + (row ? 0.22 : -0.22)) * size * 1.08, y = top + (row ? size * 0.5 : -size * 0.5); return { s, word: w, x, y, sp: ransom(s, { shout: false }), row, i }; });
    for (const it of this.items) it.node = this.add(it.sp, { x: it.x, y: it.y, size: 200 * Math.min((size * 0.9) / ((it.sp.hw - 16) * 2), (size * 1.05) / 112), rot: it.i % 2 ? 0.05 : -0.05, z: 12 + it.row, seed: it.i });
    popIn(this.items);
    this.off = every(() => { this.items.forEach((it, i) => { if (!it.used) it.node.y = it.y + Math.sin(S.t / 330 + i) * 4; }); });
    const line = H * (tall ? 0.4 : S.low ? 0.33 : 0.36);
    this.fit = (it, q) => Math.min(1, (q * 0.98) / ((it.node.sprite.hw - 16) * 2 * it.node.k));
    this.slot = (i) => { const n = this.want.length, gapW = Math.min((W * 0.92) / n, 100); return [W / 2 + (i - (n - 1) / 2) * gapW, line, gapW]; };
    this.pf = () => this.want.forEach((_, i) => { const [x, y, q] = this.slot(i); marker.line([[x - q * 0.38, y + 54], [x + q * 0.38, y + 54]], 7, INK); });
    S.paint.push(this.pf); S.input = this;
  }
  down(p) { if (!this.live) return; const it = this.items.filter((i) => !i.used).map((i) => ({ i, d: Math.hypot(p.x - i.node.x, p.y - i.node.y) })).sort((a, b) => a.d - b.d)[0]; if (it && it.d < this.cell * 0.75) this.take(it.i); }
  take(it) {
    const want = this.want[this.got.length];
    if (it.s !== want) { this.errors++; sfx('rasp', 0.3); it.node.eyes = 'dead'; tw(it.node, { rot: 0.5 }, 80).then(() => tw(it.node, { rot: 0 }, 160, 'back')); if (this.errors >= 3) { this.live = false; this.done({ word: null, x: S.W / 2, y: S.H / 2, told: this.told() }); } return; }
    it.used = true; const [x, y, q] = this.slot(this.got.length); this.got.push(it); sfx('pop'); tw(it.node, { x, y, sx: this.fit(it, q), sy: this.fit(it, q) }, 200, 'back');
    if (this.got.length === this.want.length) { this.live = false; this.done({ word: this.word, x: S.W / 2, y: S.H * 0.42, slips: this.errors, told: this.told() }); }
  }
  type(ch) { if (!this.live) return; this.buf += ch.toLowerCase(); const free = this.items.filter((i) => !i.used); const hit = free.find((i) => i.s.toLowerCase() === this.buf && i.s === this.want[this.got.length]) ?? free.find((i) => i.s.toLowerCase() === this.buf); if (hit) { this.buf = ''; this.take(hit); } else if (!free.some((i) => i.s.toLowerCase().startsWith(this.buf))) this.buf = ''; }
  give() { if (!this.live) return; this.live = false; this.done({ word: null, x: S.W / 2, y: S.H / 2, told: { nl: 'Weet ik niet.', en: 'No idea.' } }); }
  key() {}
  correct() { return null; }
  async gag(r) { if (r.word) { for (const it of this.got) { sfx('pop'); tw(it.node, { y: it.node.y - 26 }, 90).then(() => tw(it.node, { y: it.node.y + 26 }, 90, 'in')); await wait(70); } sfx('ding'); return; } this.want.slice(this.got.length).forEach((s) => { const it = this.items.find((i) => !i.used && i.s === s); if (it) this.placeQuiet(it); }); await wait(500); }
  placeQuiet(it) { it.used = true; const [x, y, q] = this.slot(this.got.length); this.got.push(it); tw(it.node, { x, y, sx: this.fit(it, q), sy: this.fit(it, q) }, 240, 'back'); }
}
