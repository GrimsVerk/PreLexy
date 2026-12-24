// Up again: a lit room, the radio on, HET on the couch, and the map of where you have been.
import { HET_SMALL } from './things.js';
import { ROOMS } from './rooms.js';
import { FACE, shade } from './glyphs.js';
const $ = (id) => document.getElementById(id);

export async function upstairs(ctx) {
  const { world, stage, hands, audio, wait, lost, het, game, run } = ctx;
  stage.show({ at: 0.45, below: [{ text: 'No more words tonight.', size: 34, v: 0.8, gap: 6 }, { text: 'There is a stair, and it goes up.', size: 22, italic: true, v: 0.6, delay: 700 }] });
  het({ hidden: true }); await world.fade(0.0, 600);
  for (let i = 0; i < 7; i++) { audio.foot(i, false, true); await hands.pause(300, 0); }
  ctx.goHome();
  world.enter('kamer', world.W < 620 ? 1.1 : 2.3); Object.assign(world.cam, { x: world.W < 620 ? -0.5 : -0.35, y: 1.75, pitch: -0.2 }); world.setBank(['thuis', 'warm', 'licht', 'avond', 'stoel', 'lamp', 'raam', 'radio', 'thee']);
  world.exposure = 1.25;
  const h = world.het, was = { small: h.small, mask: h.mask };
  Object.assign(h, { small: true, mask: HET_SMALL });
  het({ hidden: false, near: 0, at: { x: -2.2, y: 0.52, z: 6.5 }, glow: 8 }); h.vis = 1;
  audio.home();
  const lamp = world.lamp(1.0, 1.98, 6.0, { rest: 6.5, fade: 1.2, flicker: 0.15 }); world.bloom(lamp, 10, 6.5, 7);
  world.lamp(-0.4, 1.5, 2.2, { i: 0, rest: 2.6, fade: 1, shadows: false, flicker: 0 });
  world.lamp(1.15, 1.15, 5.9, { i: 0, rest: 0.8, fade: 0.6, shadows: false, flicker: 0.5 });
  stage.show({ at: 0.74, below: [{ text: 'The living room. The radio is on.', size: 30, v: 0.86, gap: 4 }, { text: 'In the light, HET is about the size of a cat.', size: 21, italic: true, v: 0.66, delay: 1300 }] });
  await world.fade(1, 900); await hands.pause(3300, 700);

  // the podcast, in the speakers' own voices; without a clip, today's easy sentences
  const clips = game.payoff(2), rest = [...game.today.right, ...game.today.met].map((id) => game.byId.get(id)).filter((w) => !clips.includes(w));
  const lines = clips.map((w) => [w, 'clip']).concat(clips.length ? [] : rest.slice(0, 2).map((w) => [w, 'simple']));
  for (const [w, kind] of lines) await radio(ctx, w, kind);

  await world.fade(0, 500); stage.show({});
  Object.assign(h, was); h.at = null; h.hidden = true; world.exposure = 1;
  await map(ctx);
  world.dim = 0; void run; void lost;
}

async function radio(ctx, w, kind) {
  const { game, stage, hands, audio, wait, world } = ctx, s = w[kind], nl = s.nl ?? s.text, marks = [];
  if (s.gap) { let p = 0; s.gap.forEach((q, i) => { if (i % 2) marks.push([p, p + q.length]); p += q.length; }); }
  const head = { text: kind === 'clip' ? 'On the radio, somebody says:' : 'On the radio, slowly:', size: 18, italic: true, v: 0.55, gap: 6 }, line = { text: nl, size: 31, v: 0.88, marks, gap: 6, until: 0 };
  const show = (extra = []) => { stage.show({ at: 0.66, below: [head, line, ...extra] }); line.until = stage.below[1].until; };
  const buf = audio.on ? await game.sound.buffer(w, kind) : null, dur = (buf?.duration ?? 2.4) * 1000;
  show(); const live = stage.below[1], begin = performance.now();
  const lit = new Promise((done) => { const f = (n) => { live.until = Math.min(1, (n - begin) / dur) * nl.length + 1; if (n - begin < dur) requestAnimationFrame(f); else done(); }; requestAnimationFrame(f); });
  await Promise.all([ctx.say(w, kind), lit]);
  live.until = undefined;
  stage.show({ at: 0.66, below: [{ ...head }, { ...line, until: undefined }, { text: s.en, size: 21, italic: true, v: 0.66, delay: 250, gap: 8 }, { text: `${w.article ? `${w.article} ` : ''}${w.word}: ${w.en}`, size: 20, v: 0.8, delay: 500 }] });
  hands.lay({ acts: [['enter', 'enter', 'go on', true], ['again', '', 'hear it again']] });
  world.dirty = false;
  for (let e; (e = await hands.next()).type !== 'enter' && e.type !== 'tap' && e.c !== ' '; ) if (e.type === 'again') ctx.say(w, kind);
  hands.rest(); hands.clear(); await wait(80);
}

/** A cross-section of tonight's cellar, its walls and stairs spelled out, its rooms full of your words. */
async function map(ctx) {
  const { game, audio, lost, run, hands, world, say, wait } = ctx, box = $('map'), W = innerWidth, phone = W < 620;
  box.textContent = ''; box.hidden = false; box.scrollTop = 0;
  const canvas = document.createElement('canvas'); box.append(canvas);
  const rooms = run.rooms.filter((r) => r.words.length), lit = new Set(rooms.flatMap((r) => r.words.map(({ w }) => w.id)).filter((id) => !lost.has(id)));
  const wide = phone ? W - 74 : Math.min(470, W * 0.42), top = phone ? 196 : 214, items = [];
  let y = top;
  rooms.forEach((r, i) => {
    const el = document.createElement('section'); el.className = 'room';
    const left = phone ? (i % 2 ? 50 : 24) : W / 2 + (i % 2 ? 26 : -wide - 26);
    Object.assign(el.style, { left: `${left}px`, top: `${y}px`, width: `${wide}px`, padding: '10px 18px 14px' });
    const t = document.createElement('h2'), p = document.createElement('p'); t.textContent = `−${r.depth}  ${ROOMS[r.name].nl}`; el.append(t, p);
    for (const { w } of r.words) {
      const b = document.createElement('button'), gone = lost.has(w.id);
      b.type = 'button'; b.className = `word${gone ? ' lost' : ''}`; b.textContent = `${w.article ? `${w.article.split('/')[0]} ` : ''}${w.word}`;
      b.title = w.en; b.addEventListener('click', () => { say(w); tell.textContent = `${b.textContent}: ${w.en}`; });
      p.append(b, ' '); items.push(b);
    }
    box.append(el); r.el = el; r.x = left; r.y = y; r.h = el.offsetHeight; r.w = wide; r.right = !!(i % 2);
    y += phone ? r.h + 34 : Math.max(r.h * 0.66, 84) + 20;
    if (!phone && rooms[i + 1] === undefined) y = Math.max(...rooms.map((q) => q.y + q.h)) + 30;
  });
  if (phone) y += 96;
  const foot = document.createElement('div'); foot.className = 'foot'; foot.style.top = `${y + (phone ? 14 : 16)}px`;
  const p = (text, cls = '') => { const e = document.createElement('p'); e.textContent = text; e.className = cls; foot.append(e); return e; };
  const st = game.stats(), kept = lit.size, gone = [...lost.values()].slice(0, 6).map((w) => w.word);
  p(`${kept} ${kept === 1 ? 'word' : 'words'} lit tonight. ${st.remembered} Dutch ${st.remembered === 1 ? 'word lights' : 'words light'} up for you now.`, 'big');
  const tell = p(gone.length ? `HET still has ${gone.join(', ')}. It will bring ${gone.length === 1 ? 'it' : 'them'} next time.` : 'HET has nothing of yours.');
  p(st.clips ? `You hold the key word of ${st.clips} podcast ${st.clips === 1 ? 'line' : 'lines'}. Tap a word to hear it.` : 'Tap a word to hear it.');
  const again = document.createElement('button'); again.type = 'button'; again.className = 'again'; again.textContent = 'go down again'; foot.append(again);
  p('Or stop here. The rest works better tomorrow.').style.marginTop = '10px';
  box.append(foot);
  // a short night: hang the drawing lower, so it sits in the middle of the window
  const lift = Math.max(0, (innerHeight - y - foot.offsetHeight - 20) * 0.45);
  for (const q of rooms) { q.y += lift; q.el.style.top = `${q.y}px`; }
  y += lift; foot.style.top = `${y + 16}px`;
  draw(canvas, rooms, { lift, text: [y + 6, y + 30 + foot.offsetHeight], words: [...lost.values()].map((w) => w.word).join(' '), W, H: Math.max(innerHeight, y + foot.offsetHeight + 40), phone });
  ctx.live(tell.textContent);
  items.forEach((b, i) => setTimeout(() => { b.classList.add('on'); if (i % 2 === 0) audio.note(i / 2); }, 300 + i * (world.still ? 0 : 85)));
  await new Promise((done) => { again.onclick = done; hands.rest(); hands.open = true; hands.onAny = (e) => e.type === 'enter' && performance.now() - born > 900 && done(); const born = performance.now(); });
  hands.onAny = null; box.hidden = true; box.textContent = ''; await wait(50);
}

function draw(canvas, rooms, { words, W, H, phone, lift, text }) {
  const r = Math.min(2, devicePixelRatio || 1); canvas.width = W * r; canvas.height = H * r; canvas.style.width = `${W}px`; canvas.style.height = `${H}px`;
  const g = canvas.getContext('2d'); g.scale(r, r); g.textAlign = 'center';
  const put = (c, x, y, v, size = 13) => { g.font = `600 ${size}px ${FACE}, serif`; g.fillStyle = shade(v); g.fillText(c, x, y); };
  const run = (text, x0, y0, x1, y1, v, size = 13) => { const n = Math.max(1, Math.round(Math.hypot(x1 - x0, y1 - y0) / (size * 0.62))); for (let i = 0; i <= n; i++) put(text[i % text.length], x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n, v, size); };
  // earth, thinning out below
  const soil = 'aarde klei zand steen water veen '; const inside = (x, y) => rooms.some((q) => x > q.x - 12 && x < q.x + q.w + 12 && y > q.y - 12 && y < q.y + q.h + 12), last = Math.max(...rooms.map((q) => q.y + q.h));
  const ground = (phone ? 166 : 182) + lift, step = phone ? 9 : 10;
  for (let y = ground + 14, k = 0; y < H; y += 15, k++) for (let x = 6, i = 0; x < W; x += step, i++) if (!inside(x, y - 4) && !(y > text[0] && y < text[1] && Math.abs(x - W / 2) < (phone ? W : 330))) { const near = Math.min(...rooms.map((q) => Math.hypot(Math.max(q.x - x, 0, x - q.x - q.w), Math.max(q.y - y, 0, y - q.y - q.h)))); const v = 0.13 + 0.24 * Math.exp(-near / 60) + 0.03 * Math.sin(i * 1.7 + k * 2.3); put(soil[(i + k * 7) % soil.length], x, y, v, 12); }
  // the house: a stepped gable
  const hx = phone ? W / 2 : W / 2 - 90, hw = phone ? 104 : 126, base = ground, steps = 5;
  for (let y = base, row = 0; y > base - 142; y -= 11, row++) { const up = base - y, s = up < 72 ? 0 : Math.floor((up - 72) / 13) + 1, half = hw / 2 - s * (hw / 2 / (steps + 1.2)); for (let x = hx - half; x <= hx + half; x += 7.4) { const lit = up > 30 && up < 60 && Math.abs(Math.abs(x - hx) - 27) < 13; put('huis'[Math.abs(Math.round((x - hx) / 7.4) + row * 3 + 40) % 4], x, y, lit ? 1 : 0.4, 12); } }
  g.globalCompositeOperation = 'lighter'; for (const s of [-27, 27]) { const q = g.createRadialGradient(hx + s, base - 46, 2, hx + s, base - 46, 46); q.addColorStop(0, shade(0.6, 0.35)); q.addColorStop(1, shade(0.4, 0)); g.fillStyle = q; g.fillRect(hx + s - 46, base - 92, 92, 92); } g.globalCompositeOperation = 'source-over';
  run('straat ', 0, ground + 3, W, ground + 3, 0.36, 13);
  // HET, at the bottom, made of what it kept
  const q0 = rooms.at(-1), size = phone ? 84 : 104, zx = phone ? W * 0.72 : q0.right ? q0.x - 150 : q0.x + q0.w + 150, zy = phone ? last + 74 : q0.y + q0.h - 34, body = `${words || 'het'} `;
  const pit = g.createRadialGradient(zx, zy, size * 0.45, zx, zy, size * 1.05); pit.addColorStop(0, '#000'); pit.addColorStop(1, 'transparent'); g.fillStyle = pit; g.fillRect(zx - size * 1.1, zy - size * 1.1, size * 2.2, size * 2.2);
  for (let y = -size / 2, k = 0; y < size / 2; y += 9, k++) for (let x = -size / 2, i = 0; x < size / 2; x += 6, i++) {
    const m = HET_SMALL, al = m.a[Math.floor((y / size + 0.5) * m.h) * m.w + Math.floor((x / size + 0.5) * m.w)], e = Math.hypot(Math.abs(x) - size * 0.13, y + size * 0.04) / size;
    if (al > 0.5) put(e < 0.085 ? 'o' : body[(i + k * 5) % body.length], zx + x, zy + y, e < 0.035 ? 0 : e < 0.085 ? 1 : 0.42, 10);
  }
  // walls spelled with the room's own name, stairs in between
  rooms.forEach((q, i) => {
    g.fillStyle = '#000'; g.fillRect(q.x - 4, q.y - 4, q.w + 8, q.h + 8);
    const n = `${ROOMS[q.name].nl.replace(/^(de|het) /, '')} `, a = [q.x - 6, q.y - 2], b = [q.x + q.w + 6, q.y + q.h + 6];
    run(n, a[0], a[1], b[0], a[1], 0.6); run(n, a[0], b[1], b[0], b[1], 0.6); run(n, a[0], a[1] + 12, a[0], b[1] - 12, 0.6); run(n, b[0], a[1] + 12, b[0], b[1] - 12, 0.6);
    const p = rooms[i - 1], from = p ? (phone ? [q.right ? W - 34 : 34, p.y + p.h + 8] : [q.right ? p.x + p.w + 6 : p.x - 6, p.y + p.h - 18]) : [hx, ground + 4];
    const to = phone ? [from[0] + (p ? 0 : q.x + q.w * 0.5 - from[0]), q.y - 2] : p ? [q.right ? q.x - 6 : q.x + q.w + 6, q.y + q.h - 14] : [Math.min(hx, q.x + q.w - 30), q.y - 2];
    const m = Math.max(2, Math.round(Math.hypot(to[0] - from[0], to[1] - from[1]) / 9));
    for (let k = 0; k <= m; k++) { const x = from[0] + ((to[0] - from[0]) * k) / m, y = from[1] + (to[1] - from[1]) * (Math.floor((k / m) * 5) / 5 + 0.1); g.fillStyle = '#000'; g.fillRect(x - 6, y - 11, 12, 15); put('trap'[k % 4], x, y, 0.95, 15); }
  });
}
