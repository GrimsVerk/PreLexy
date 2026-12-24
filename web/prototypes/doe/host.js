// Meneer Doe, who shouts. Also everything around the games: his word, the fuse, the paper notes.
import { C, INK, ransom, tornClip } from './paper.js';
import { makeBoss, sprite } from './drawings.js';
import { add, Actor, calm, confetti, drawActor, drop, label, marker, onTick, S, thump, tw, wait } from './stage.js';
import { sfx } from './noise.js';

const $ = (id) => document.getElementById(id);
export const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

export function makeHost(game) {
  const parts = makeBoss(Math.min(1.7, 0.95 * S.dpr));
  const boss = new Actor(parts.top, { size: 200, z: 52, wob: 0.6 });
  const top = new Actor(parts.top, {}), jaw = new Actor(parts.jaw, { eyes: 'none' });
  const st = { gape: null, open: 0, talking: false, eyes: 'look' };
  let analyser = null, level = null, word = null;
  boss.draw = (g, a) => {
    const k = a.k, open = st.open;
    const wob = calm ? 0 : ((S.tick >> 1) % 3 - 1) * 0.008;
    // jaw stays, mouth is a dark hole, the top of the head flaps open like a pedal bin
    Object.assign(jaw, { x: a.x, y: a.y + open * 26 * k, size: a.size, rot: a.rot + wob, sx: a.sx, sy: a.sy, seed: a.seed });
    drawActor(jaw);
    if (open > 0.03) {
      const y = a.y + parts.cutY * k;
      g.save(); g.translate(a.x, y); g.rotate(a.rot); g.scale(k, k);
      g.fillStyle = '#5a0c12'; g.strokeStyle = INK; g.lineWidth = 5; g.beginPath(); g.moveTo(-104, 30 * open + 4); g.lineTo(-96, -open * 118); g.lineTo(100, -open * 130); g.lineTo(104, 30 * open + 4); g.closePath(); g.fill(); g.stroke();
      g.fillStyle = C.pink; g.beginPath(); g.ellipse(4, 24 * open, 58, 34 * open, 0, 0, 7); g.fill();
      g.fillStyle = '#fffdf6'; for (let i = -3; i < 3; i++) { if (i === 1) continue; g.fillRect(i * 27 + 3, -open * 116 - 2, 23, 20 * open + 3); g.fillRect(i * 27 + 3, 30 * open - 14 * open, 23, 14 * open); }
      g.restore();
    }
    Object.assign(top, { x: a.x + open * 7 * k, y: a.y - open * 112 * k, size: a.size, rot: a.rot + wob - open * 0.1, sx: a.sx, sy: a.sy, seed: a.seed, eyes: st.eyes === 'look' && open > 0.75 ? 'wide' : st.eyes });
    drawActor(top);
  };
  S.actors.push(boss);

  const fuse = { on: false, left: 0, total: 1, last: 0, resolve: null, tick: 0 };
  onTick.push((t) => {
    const dt = Math.min(200, t - fuse.last); fuse.last = t;
    let want = 0;
    if (st.gape !== null) want = st.gape;
    else if (st.talking) {
      if (analyser) { analyser.getByteTimeDomainData(level); let m = 0; for (const v of level) m = Math.max(m, Math.abs(v - 128)); want = Math.min(1, m / 42); }
      if (!analyser || want < 0.05) want = S.nosound ? 0.35 + 0.5 * Math.abs(Math.sin(t / 90)) : want;
    }
    st.open = want > st.open ? want : Math.max(want, st.open - 0.38);
    if (fuse.on) {
      fuse.left -= dt;
      if (fuse.left < fuse.total * 0.34 && t - fuse.tick > 240) { fuse.tick = t; sfx('tick'); }
      if (fuse.left <= 0) { fuse.on = false; fuse.out?.(); }
    }
  });

  const corner = () => (S.tall ? { x: S.W * 0.15, y: S.H * 0.15, size: S.H * 0.082 } : { x: S.W * 0.095, y: S.H * 0.2, size: S.H * 0.145 });
  const wordSpot = () => (S.tall ? { x: S.W * 0.625, y: S.H * 0.135, w: S.W * 0.68, h: S.H * 0.1 } : { x: S.W * 0.5, y: S.H * 0.135, w: S.W * 0.56, h: S.H * 0.17 });
  const fit = (sp, w, h) => 200 * Math.min(w / (sp.hw * 2), h / (sp.hh * 2));

  const host = {
    boss, st,
    wire(sound) { try { analyser = sound.ctx.createAnalyser(); analyser.fftSize = 512; level = new Uint8Array(512); sound.voice.connect(analyser); } catch { analyser = null; } },
    bossAt: () => [boss.x, boss.y - boss.size * 0.6],
    gape(v) { st.gape = v; },
    face(e) { st.eyes = e; },
    async bonk() { st.eyes = 'dizzy'; st.gape = 0.8; await tw(boss, { sy: 0.7, sx: 1.2 }, 80); await tw(boss, { sy: 1, sx: 1 }, 200, 'back'); await wait(500); st.eyes = 'look'; st.gape = null; },
    toCorner(ms = 220) { const c = corner(); return tw(boss, { x: c.x, y: c.y, size: c.size, rot: -0.06, alpha: 1 }, ms, 'io'); },
    toFront(ms = 220) { const s = S.tall ? Math.min(S.H * 0.27, S.W * 0.56) : S.H * 0.35; return tw(boss, { x: S.W * 0.5, y: S.H * (S.tall ? 0.63 : 0.62), size: s, rot: 0, alpha: 1 }, ms, 'back'); },
    /** Put his open mouth at a point of the table. */
    bossMouth(p, h) { const size = (h / 420) * 200; st.gape = 0.3; return tw(boss, { x: p.x, y: p.y - parts.cutY * (size / 200) + 26 * (size / 200), size, rot: 0 }, 260, 'back'); },
    async say(w, kind = 'word') { st.talking = true; const heard = await game.say(w, kind); if (!heard) { S.nosound = true; await wait(kind === 'word' ? 420 : 900); S.nosound = false; } st.talking = false; return heard; },

    /** The word flies out of his mouth and slaps onto the screen. */
    showWord(w, { small = false } = {}) {
      host.clearWord();
      const sp = ransom(w.article ? `${w.article} ${w.word}` : w.word, { article: w.article });
      const s = small ? wordSpot() : { x: S.W / 2, y: S.H * (S.tall ? 0.2 : 0.19), w: S.W * (S.tall ? 0.94 : 0.8), h: S.H * (S.tall ? 0.14 : 0.27) };
      word = add(sp, { x: boss.x, y: boss.y, size: 30, z: 54, rot: 0.5, wob: 0.5 });
      sfx('whoosh');
      return tw(word, { x: s.x, y: s.y, size: fit(sp, s.w, s.h), rot: 0 }, 170, 'in').then(() => { sfx('slap'); thump(7); });
    },
    parkWord() { if (!word) return; const s = wordSpot(); return tw(word, { x: s.x, y: s.y, size: fit(word.sprite, s.w, s.h) }, 220, 'io'); },
    clearWord() { if (word) drop(word); word = null; },
    wordAt: () => word,

    // fuse
    light(ms) { Object.assign(fuse, { on: true, left: ms, total: ms, tick: 0 }); if (!bomb.alpha) { bomb.alpha = 1; bomb.sx = bomb.sy = 0.01; tw(bomb, { sx: 1, sy: 1 }, 220, 'back'); } },
    stopFuse() { fuse.on = false; }, hideFuse() { fuse.on = false; bomb.alpha = 0; bomb.tag = null; },
    onBurnt(f) { fuse.out = f; },
    burnt: () => (fuse.total ? 1 - Math.max(0, fuse.left) / fuse.total : 0),
    rush() { if (fuse.on) fuse.left = Math.min(fuse.left, 260); },
    lit: () => fuse.on, bomb: null,
    splash(x, y) { confetti(x, y, 2, [C.orange], 0.6); },

    // notes
    note(id, html, { torn = true } = {}) {
      const el = $(id);
      if (!html) { el.hidden = true; el.classList.remove('on'); return el; }
      el.innerHTML = `<div class="in">${html}</div>`;
      if (torn) el.firstChild.style.clipPath = tornClip(Math.floor(Math.random() * 1e6), 8);
      el.hidden = false; el.classList.remove('on'); void el.offsetWidth; el.classList.add('on');
      return el;
    },
    tell(text) { $('live').textContent = text; },
    count(n) { $('count').textContent = n === null ? '' : `nog ${n}`; $('count').title = 'games to go'; },
  };

  const bomb = add(sprite('bom'), { x: 40, y: 0, size: 62, z: 30, alpha: 0 });
  host.bomb = bomb;
  S.over.push((g) => {
    if (!bomb.alpha) return;
    const y = S.H - 34, x0 = 66, x1 = S.W - 22; bomb.x = 38; bomb.y = y - 6;
    if (fuse.on || fuse.left > 0) {
      const f = Math.max(0, fuse.left / fuse.total), xe = x0 + (x1 - x0) * f, pts = [];
      for (let i = 0; i <= 14; i++) { const x = x0 + (xe - x0) * (i / 14); pts.push([x, y + Math.sin(x / 23) * 6 - 14]); }
      marker.line(pts, 13, '#fffdf6'); marker.line(pts, 7, f < 0.34 ? C.red : C.brown);
      const [sx, sy] = pts.at(-1);
      for (let i = 0; i < 6; i++) { const a = i * 1.05 + S.tick; g.strokeStyle = i % 2 ? C.sun : C.red; g.lineWidth = 5; g.lineCap = 'round'; g.beginPath(); g.moveTo(sx, sy); g.lineTo(sx + Math.cos(a) * 15, sy + Math.sin(a) * 15); g.stroke(); }
    }
    if (f0()) bomb.jolt = 5; else bomb.jolt = 0;
  });
  const f0 = () => fuse.on && fuse.left < fuse.total * 0.34;
  Object.assign(boss, { x: S.W / 2, y: S.H * 1.4, size: S.H * 0.3 });
  void label;
  return host;
}
