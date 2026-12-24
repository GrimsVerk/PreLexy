// Smederij: the course of a shift. The engine says which word is due; this file turns that into
// one of four jobs with hot metal: weld two pieces, pour a word into its meaning, fill the hole in
// a sentence, or break open a new lump of ore.
import { open } from './engine/index.js';
import { Bath, FACE, Lump, bare, heatColour, widthOf } from './metal.js';
import { Forge } from './sound.js';
import { Book, chunks, shuffle } from './book.js';
import { Map2D } from './map.js';

const $ = (id) => document.getElementById(id);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const nl = (t) => `<b class="nl">${esc(t)}</b>`;
const HEAT = [0, 0.24, 0.5, 0.74, 0.97]; // heat of a word by strength 0..4
const HEAT_NAME = ['cold', 'red', 'orange', 'yellow', 'white hot'];
const WORK = 0.57; // all metal in play has the same heat, so heat never gives an answer away
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

let game, book, bath, forge, map;
let scene = null; // what the hands can do right now: { pair(a, b), spot(lump, spot), tap }
let aim = null; // what the current job wants; read by the test player only
let held = null; // the lump chosen with a tap or a key
const phone = () => innerWidth < 640;
const flat = () => !phone() && innerHeight < 600; // a wide, short window
const full = (w) => (w.article ? `${w.article.split('/')[0]} ${w.word}` : w.word);

// ---------------------------------------------------------------- words on the page
function order(ask = '', sub = '', kind = '') {
  $('order').hidden = !ask; $('order').className = kind;
  $('ask').innerHTML = ask; $('sub').innerHTML = sub; $('sub').hidden = !sub;
}
function mutter(html = '') { if (html) $('word').innerHTML = html; $('word').classList.toggle('on', !!html); }
function button(id, text, onclick) { const b = $(id); b.hidden = !text; b.textContent = text ?? ''; b.onclick = onclick ?? null; }
const orderBottom = () => ($('order').hidden ? 70 : $('order').getBoundingClientRect().bottom);

/** Small English words under the pieces of a lump that has come to rest at its target. */
function tags(lump, names) {
  $('tags').innerHTML = '';
  if (!lump) return;
  const boxes = lump.pieces.map((p, i) => ({ x: lump.tx + p.hx * lump.tsize, y: lump.ty + p.hy * lump.tsize + lump.tsize * 0.84 + 12, name: names[i] }));
  let edge = -99;
  for (const b of boxes) {
    if (!b.name) continue;
    const s = document.createElement('span'); s.textContent = b.name; $('tags').append(s);
    const w = s.offsetWidth, x = Math.max(8, Math.min(innerWidth - w - 8, Math.max(b.x - w / 2, edge + 14)));
    s.style.left = `${x}px`; s.style.top = `${b.y}px`; edge = x + w;
  }
}

/** Until the player taps the floor, presses Enter, or uses the button. */
function goOn(label = 'Go on', least = 250) {
  return new Promise((done) => {
    const born = performance.now();
    const end = (e) => {
      if (performance.now() - born < least || !$('map').hidden) return;
      if (e.type === 'keydown' && !['Enter', ' ', 'ArrowRight'].includes(e.key)) return;
      if (e.type === 'pointerup' && e.target.closest('button') && e.target.id !== 'next') return;
      if (e.type === 'keydown') e.preventDefault();
      removeEventListener('pointerup', end); removeEventListener('keydown', end); button('next', null); done();
    };
    button('next', label); addEventListener('pointerup', end); addEventListener('keydown', end);
  });
}

// ---------------------------------------------------------------- hands
function handle(lump, label, small = '') {
  const el = document.createElement('button');
  el.type = 'button'; el.className = 'lump'; el.setAttribute('aria-label', label);
  el.innerHTML = small ? `<small>${esc(small)}</small>` : '';
  $('lumps').append(el); lump.el = el; el.lump = lump;
  let from = null;
  el.addEventListener('pointerdown', (e) => {
    if (!scene || lump.fixed || lump.dead) return;
    game.sound.unlock(); el.setPointerCapture(e.pointerId);
    from = { x: e.clientX, y: e.clientY, dx: lump.x - e.clientX, dy: lump.y - e.clientY, t: performance.now(), far: 0, hx: lump.tx, hy: lump.ty };
    lump.kick(0.12); forge.touch();
  });
  el.addEventListener('pointermove', (e) => {
    if (!from) return;
    from.far = Math.max(from.far, Math.hypot(e.clientX - from.x, e.clientY - from.y));
    if (from.far > 7) { lump.drag = true; lump.tx = e.clientX + from.dx; lump.ty = e.clientY + from.dy; hint(lump); }
  });
  const up = (e) => {
    if (!from) return;
    const f = from; from = null; lump.drag = null; hint(null);
    lump.homeX ??= f.hx; lump.homeY ??= f.hy;
    if (!scene || lump.dead || lump.gone) return;
    if (f.far <= 7) { touch(lump); return; }
    hold(null);
    lump.x = lump.tx; lump.y = lump.ty; // it trails the hand; a quick flick counts where it was let go
    const other = nearest(lump), spot = nearestSpot(lump);
    if (spot && (!other || spot.gap < other.gap)) scene.spot?.(lump, spot.spot);
    else if (other) scene.pair?.(lump, other.lump);
    else home(lump);
  };
  el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
  el.addEventListener('click', (e) => { if (e.detail === 0 && scene) touch(lump); }); // keyboard and screen readers
  return el;
}
function home(l) { if (l.homeX !== undefined) l.to(l.homeX, l.homeY); }
function nearest(lump) {
  let best = null;
  for (const l of bath.lumps) { if (l === lump || !l.el || l.dead || l.noweld) continue; const gap = lump.gap(l); if (gap < 14 && (!best || gap < best.gap)) best = { lump: l, gap }; }
  return best;
}
function nearestSpot(lump) {
  let best = null;
  for (const s of bath.hollows) {
    if (s.gone || !s.open || s.full) continue;
    const gap = Math.hypot(Math.max(0, Math.abs(lump.x - s.x) - s.w / 2), Math.max(0, Math.abs(lump.y - s.y) - s.h / 2));
    if (gap < 34 && (!best || gap < best.gap)) best = { spot: s, gap };
  }
  return best;
}
function hint(lump) { const s = lump && nearestSpot(lump)?.spot; for (const h of bath.hollows) if (h.open) h.tglow = h === s ? 1 : 0; }
function hold(lump) {
  held?.el?.classList.remove('held'); held = lump;
  if (lump) { lump.el.classList.add('held'); forge.tick(4); }
}
function touch(lump) {
  if (!scene) return;
  if (scene.tap) { scene.tap(lump); return; }
  if (held === lump) return hold(null);
  if (held && scene.pair && !held.gone) { const a = held; hold(null); scene.pair(a, lump); return; }
  hold(lump);
}
addEventListener('keydown', (e) => {
  if (!$('map').hidden) { if (e.key === 'Escape') $('mapClose').click(); return; }
  if (e.key === 'Escape') return hold(null);
  if (!/^[1-9]$/.test(e.key) || !scene) return;
  const things = scene.keys?.() ?? [], t = things[e.key - 1];
  if (!t) return;
  if (t.pieces) touch(t); else t.el?.click();
});

/** Spread lumps in loose rows inside a rectangle. */
function lay(lumps, rect, size, small = false) {
  const w = rect.x1 - rect.x0, h = rect.y1 - rect.y0;
  for (let s = size; ; s *= 0.93) {
    const gapX = s * 0.95, pitch = s * (small ? 2.75 : 2.35), rows = [[]];
    let x = 0;
    for (const l of lumps) { const lw = l.w1 * s + s; if (x && x + lw > w) { rows.push([]); x = 0; } rows.at(-1).push(l); x += lw + gapX; }
    // a last row with a single lump looks forgotten: even the rows out
    if (rows.length > 1) while (rows.at(-1).length < rows.at(-2).length - 1) rows.at(-1).unshift(rows.at(-2).pop());
    if (rows.length * pitch > h + pitch * 0.4 && s > 17) continue;
    rows.forEach((row, j) => {
      const total = row.reduce((t, l) => t + l.w1 * s + s, 0) + gapX * (row.length - 1), slack = Math.min(gapX * 1.3, (w - total) / (row.length + 1));
      let at = rect.x0 + (w - total - slack * (row.length - 1)) / 2;
      const y = (rect.y0 + rect.y1) / 2 + (j - (rows.length - 1) / 2) * Math.min(pitch * 1.25, h / rows.length);
      row.forEach((l) => {
        const lw = l.w1 * s + s, jig = phone() ? 0 : Math.sin(l.seed * 40) * s * 0.22;
        l.to(at + lw / 2, y + jig, s); l.homeX = l.tx; l.homeY = l.ty; at += lw + gapX + slack;
      });
    });
    return s;
  }
}
const floor = (bottom = 128) => ({ x0: phone() ? 14 : innerWidth * 0.13, x1: innerWidth - (phone() ? 14 : innerWidth * 0.13), y0: orderBottom() + (phone() ? 26 : 34), y1: innerHeight - bottom });

function bring(texts, { labels = [], names = texts, heat = WORK, crack = 0 } = {}) {
  return texts.map((t, i) => {
    const a = (i / texts.length) * 6.28, l = new Lump([t], { x: innerWidth / 2 + Math.cos(a) * 60, y: innerHeight * 0.62 + Math.sin(a) * 40, size: 12, heat: 0.95, crack });
    l.theat = heat; l.text = t; bath.add(l); handle(l, names[i] || 'a lump without letters', labels[i]);
    return l;
  });
}
function numbers(lumps) { lumps.forEach((l, i) => { const k = document.createElement('kbd'); k.textContent = i + 1; l.el.append(k); }); }

function spot(x, y, w, h, html, { tub = false, r = 22, onclick, quiet = false } = {}) {
  const s = { x, y, w, h, r, water: tub, open: true, show: 0 };
  s.el = document.createElement('button'); s.el.type = 'button'; s.el.className = `spot${tub ? ' tub' : ''}${quiet ? ' mute-hole' : ''}`;
  s.el.innerHTML = `<span>${html}</span>`; s.place = () => Object.assign(s.el.style, { width: `${s.w}px`, height: `${s.h}px`, transform: `translate(${s.x - s.w / 2}px,${s.y - s.h / 2}px)` });
  s.place(); s.el.addEventListener('click', () => { game.sound.unlock(); onclick(s); }); $('spots').append(s.el);
  bath.hollows.push(s);
  return s;
}
function fillIn(l) { for (const s of bath.hollows) { s.gone = true; s.el?.remove(); } if (l) l.box = null; }
function tidy(keep = []) { scene = null; hold(null); bath.clear(keep); fillIn(); button('help', null); mutter(); $('tags').innerHTML = ''; }

/** The moment of being right. */
function strike(lump, letters, power = 1) {
  forge.gong(letters, power); bath.ring(lump.x, lump.y, power);
  for (const p of lump.pieces) bath.burst(lump.x + p.ox * lump.size, lump.y + p.oy * lump.size, 14 + 22 * power, { w: p.w1 * lump.size });
  bath.jolt(Math.min(6, 2 + letters / 7) * power); navigator.vibrate?.(18);
}
function crackUp(lumps) {
  forge.clunk(); navigator.vibrate?.([10, 40, 10]);
  for (const l of lumps) {
    l.crack = 0.95; l.tcrack = 0.9; l.shake = calm ? 0 : 7; l.heat = 0.3; l.heatRate = 1.4;
    setTimeout(() => { l.tcrack = 0; l.theat = WORK; }, 1100);
  }
  const [a, b] = lumps; bath.burst((a.x + (b ?? a).x) / 2, (a.y + (b ?? a).y) / 2, 9, { heat: 0.5, spread: 0.5 });
}

// ---------------------------------------------------------------- job 1: weld
/**
 * Pieces in the bath, one word to make. `judge(a, b)` looks at two rows of piece keys and says
 * { type: 'right' | 'part' | 'real' | 'no', seq, html }. Resolves with the finished lump.
 */
function weld({ keys, target, labels, judge, helpText = null, onHelp, rectBottom }) {
  return new Promise((done) => {
    const lumps = bring(keys, { labels, names: keys.map((k, i) => bare(k) + (labels[i] ? `, ${labels[i]}` : '')) });
    lumps.forEach((l, i) => { l.keys = [keys[i]]; }); numbers(lumps); aim = { job: 'weld', target };
    const place = () => lay(lumps.filter((l) => !l.gone && !l.dead), floor(rectBottom), phone() ? 32 : 48, true);
    place(); bath.onresize = place;
    const t0 = performance.now();
    let misses = 0, finds = 0, helped = false, ms = null;

    const join = (a, b, seq) => {
      const l = bath.fuse(a, b, seq.map(bare)); l.keys = seq; l.theat = 0.92;
      a.el?.remove(); b.el?.remove(); return l;
    };
    const finish = (l) => { scene = null; bath.onresize = null; button('help', null); done({ lump: l, ok: misses === 0, helped, ms, finds }); };
    const show = async () => { // the right pieces find each other
      scene = null; hold(null); await wait(1700);
      let main = bath.lumps.find((l) => l.keys?.length > 1 && !l.dead) ?? null;
      for (const k of target) {
        if (main?.keys.includes(k)) continue;
        const l = bath.lumps.find((x) => !x.dead && x.keys?.length === 1 && x.keys[0] === k);
        if (!l) continue;
        if (!main) { main = l; continue; }
        l.to(main.x + (main.width + l.width) / 2 - 10, main.y); await wait(420);
        const order = [...main.keys, k].sort((p, q) => target.indexOf(p) - target.indexOf(q));
        main = join(main, l, order); forge.pour(); await wait(250);
      }
      if (main) finish(main);
    };
    const miss = (html) => { misses++; ms ??= performance.now() - t0; mutter(html); if (misses >= 2) show(); };

    scene = {
      keys: () => lumps.filter((l) => !l.gone && !l.dead),
      async pair(a, b) {
        if (a.gone || b.gone) return;
        const v = judge(a.keys, b.keys);
        if (a.gap(b) > 4) { // tapped, not dragged: let them run into each other
          const s = scene; scene = null; a.to(b.tx + Math.sign(a.x - b.x || 1) * (a.width + b.width) * 0.42, b.ty); await wait(230); if (scene) return; scene = s;
        }
        if (v.type === 'right' || v.type === 'part') {
          const l = join(a, b, v.seq);
          l.homeX = l.x; l.homeY = b.homeY ?? l.y; lumps.push(l); mutter();
          if (v.type === 'right') { ms ??= performance.now() - t0; return finish(l); }
          handle(l, v.seq.map(bare).join('')); forge.gong(3, 0.4); bath.ring(l.x, l.y, 0.35); l.theat = WORK; home(l); mutter('Holding. One more piece.');
          return;
        }
        home(a); home(b);
        if (v.type === 'real') {
          finds++; forge.surprise(); bath.ring((a.x + b.x) / 2, (a.y + b.y) / 2, 0.3); a.kick(0.3); b.kick(0.3);
          if (finds > 1) miss(v.html); else mutter(v.html);
          return;
        }
        crackUp([a, b]); miss(v.html);
      },
    };
    const helpStep = () => {
      if (!helped && onHelp) { helped = true; onHelp(lumps); place(); forge.tick(); button('help', 'I don’t know', helpStep); }
      else { if (!misses) { misses = 1; ms ??= performance.now() - t0; } mutter('Then watch.'); show(); }
    };
    button('help', helpText ?? 'I don’t know', helpStep);
  });
}

/** Judge for real compounds: order does not matter to the hands, meaning does. */
function smith(entry) {
  const goal = entry.parts, text = goal.map(bare).join('');
  return (a, b) => {
    for (const seq of [[...a, ...b], [...b, ...a]]) {
      const at = seq.map(bare).join('');
      if (at === text) return { type: 'right', seq: goal };
      if (goal.length > 2 && goal.some((_, i) => goal.slice(i, i + seq.length).join('+') === seq.join('+'))) return { type: 'part', seq };
    }
    const seq = book.order(a, b);
    for (const s of [seq, [...b, ...a], [...a, ...b]]) {
      if (s[0].startsWith('-') || s.at(-1).endsWith('-')) continue;
      const word = s.map(bare).join(''), real = book.real(word);
      if (real) { book.mark(word); return { type: 'real', seq: s, html: `${nl(full(real))} is a real word: <i>${esc(real.en)}</i>. Good find, other order.` }; }
    }
    const n = book.nonsense(seq);
    return { type: 'no', seq, html: `${nl(n.word)}: ${esc(n.image)}. ${n.tail}` };
  };
}

/** Quench a noun in de or het. Resolves true when the first dip was right. */
function quench(lump, article, reason) {
  return new Promise((done) => {
    aim = { job: 'quench', right: article.split('/') };
    const y = innerHeight - (phone() ? 190 : 170), w = phone() ? 140 : 230, right = article.split('/');
    order(`${$('ask').innerHTML}`, 'Cool it down: <em>de</em> or <em>het</em>?');
    lump.fixed = false; lump.noweld = true;
    lump.to(innerWidth / 2, (orderBottom() + y - 50) / 2); lump.homeX = lump.tx; lump.homeY = lump.ty;
    lump.theat = 0.8; handle(lump, 'the hot word'); const lump0 = lump.tsize;
    let ok = true;
    const dip = async (l, s) => {
      if (!scene) return;
      const good = right.includes(s.name); scene = null; s.el.classList.add('full');
      l.to(s.x, s.y - 4, Math.min(l.tsize, (s.w * 0.92) / (l.w1 + 1))); await wait(calm ? 60 : 230);
      forge.quench(); bath.puff(s.x, s.y, s.w * 0.8, good ? 26 : 9);
      if (!good) {
        ok = false; l.shake = calm ? 0 : 6; mutter(reason);
        await wait(750); s.el.classList.remove('full'); home(l); l.tsize = lump0; scene = play; await wait(900);
        if (scene === play) dip(l, tubs.find((t) => right.includes(t.name)));
        return;
      }
      l.heatRate = 5; l.theat = 0.3; l.melt = 0; await wait(520); scene = null; lump.el?.remove(); lump.el = null; done(ok);
    };
    const tubs = ['de', 'het'].map((name, i) => { const s = spot(innerWidth / 2 + (i ? 1 : -1) * (w / 2 + 16), y, w, phone() ? 84 : 92, name, { tub: true, r: 44, onclick: (s) => dip(lump, s) }); s.name = name; return s; });
    const play = { spot: dip, pair() {}, keys: () => tubs, tap() { mutter('Drop it in a tub, or tap the tub.'); } };
    scene = play;
  });
}

// ---------------------------------------------------------------- the word, cooling
/** Lift the finished lump and tell everything about it. */
async function tell(lump, { word = null, entry = null, heat = 0, result = null, wide = false, fresh = false }) {
  tidy([lump]); lump.box = null; lump.fixed = true; lump.noweld = true;
  order(''); $('tell').hidden = true;
  const size = Math.min(phone() ? 58 : 96, (innerWidth * (phone() ? 0.9 : 0.8)) / (lump.w1 + 1));
  lump.heatRate = 1.1; lump.theat = heat; lump.tmelt = 0; lump.tcrack = 0;
  const parts = entry?.parts;
  const s = word?.simple;
  const bold = (gap) => gap.map((g, i) => (i % 2 ? `<b>${esc(g)}</b>` : esc(g))).join('');
  const en = word?.en ?? entry.en;
  const lines = [
    entry?.article ? `<p class="full nl"><b>${esc(entry.article)}</b> ${esc(entry.word)}</p>` : '',
    `<p class="en">${esc(en)}</p>`,
    entry ? `<p class="note">${esc(entry.note)}</p>` : word?.hook ? `<p class="note">${esc(word.hook)}</p>` : `<p class="note">${esc(word?.def ?? '')}</p>`,
    word?.trap && (fresh || (result && !result.correct)) ? `<p class="trap">Watch out: ${esc(word.trap)}</p>` : '',
    s ? `<p class="line nl"><button type="button" id="hear" title="Hear it">${bold(s.gap ?? [s.nl])}<i>${esc(s.en)}</i></button></p>` : '',
    result ? `<p class="heat">${scale(result.after)}${heatLine(result)}</p>` : '',
  ];
  $('tell').className = wide ? 'wide' : ''; $('tell').innerHTML = lines.join(''); $('tell').hidden = false;
  // metal and text form one block, a little above the middle
  const under = size * 0.84 + (parts ? 44 : 26), top = phone() ? 66 : flat() ? 40 : 74, block = size * 0.84 + under + $('tell').offsetHeight;
  lump.stiff = 60; lump.to(innerWidth / 2, top + Math.max(0, (innerHeight - top - 74 - block) * 0.4) + size * 0.84, size);
  $('tell').style.marginTop = `${lump.ty + under - $('tell').parentElement.getBoundingClientRect().top}px`;
  if (parts && lump.pieces.length === parts.length) setTimeout(() => lump.fixed && !lump.dead && tags(lump, parts.map((p) => book.en(p))), 330);
  if ($('hear')) $('hear').onclick = () => game.say(word, 'simple');
  const talk = (async () => {
    if (!word) return speak(entry.article ? `${entry.article} ${entry.word}` : entry.word);
    await wait(430);
    const said = await game.say(word);
    if (said !== false && (fresh || (result && !result.correct)) && lump.fixed && !lump.dead) { await wait(250); if (!lump.dead) await game.say(word, 'simple'); }
  })();
  talk.catch(() => {});
  await goOn();
  game.sound.hush(); hushSpeech();
  $('tell').hidden = true; tidy();
}
const scale = (n) => `<span class="scale" aria-hidden="true">${[1, 2, 3, 4].map((i) => `<u${i <= n ? ` style="background:${heatColour(HEAT[i])}"` : ''}></u>`).join('')}</span>`;
function heatLine(r) {
  const back = r.dueInDays >= 1 ? `Back in the fire in ${r.dueInDays === 1 ? 'a day' : `${r.dueInDays} days`}.` : 'It comes back later this shift.';
  return `${r.grew ? 'Hotter: ' : 'Now '}${HEAT_NAME[r.after]}. ${back}`;
}

/** Words outside the pack have no recording. A Dutch voice of the device says them, if there is one. */
function speak(text) {
  try {
    if (game.setting('mute')) return;
    const v = speechSynthesis.getVoices().find((x) => /^nl/i.test(x.lang)); if (!v) return;
    const u = new SpeechSynthesisUtterance(text); u.voice = v; u.lang = v.lang; u.rate = 0.9; setTimeout(() => speechSynthesis.speak(u), 500);
  } catch { /* silence is fine */ }
}
function hushSpeech() { try { speechSynthesis.cancel(); } catch { /* none */ } }

// ---------------------------------------------------------------- orders
const RIGHT = ['Clean weld.', 'That holds.', 'Solid.', 'Good metal.', 'It rings true.'];

/** Weld a compound. `teach`: a first meeting, everything labelled. */
async function compound(entry, { word = null, teach = false, extra = false } = {}) {
  const level = game.level ?? 0, target = entry.parts;
  const spare = teach ? 2 : target.length > 2 ? 3 : extra && !level ? 2 : 4;
  const keys = book.pool(entry, spare);
  const known = (k) => !teach && book.seen(k) >= 2 && !(extra && level === 0 && book.seen(k) < 4);
  // English under every piece or under none: a half-labelled heap would give the answer away
  const labelled = !target.every(known), labels = keys.map((k) => (labelled ? book.en(k) : ''));
  const riddle = target.length > 2 ? 'Three pieces.' : '';
  order(extra ? `<q>${esc(entry.literal[0].toUpperCase() + entry.literal.slice(1))}</q>` : esc(word.en),
    extra ? `That is how Dutch says <em>${esc(entry.en)}</em>. ${riddle}` : teach ? `New word. Dutch says: <em>${esc(entry.literal)}</em>. Weld it. ${riddle}` : `Weld the Dutch word. ${riddle}`);
  const r = await weld({
    keys, target, labels, judge: smith(entry), helpText: !labelled ? 'Show the English' : null,
    onHelp: !labelled ? (lumps) => lumps.forEach((l) => { if (!l.el.querySelector('small') && l.keys.length === 1) l.el.insertAdjacentHTML('beforeend', `<small>${esc(book.en(l.keys[0]))}</small>`); }) : null,
  });
  r.lump.el?.remove(); r.lump.el = null;
  strike(r.lump, entry.word.length, r.ok ? 1 : 0.55); mutter();
  bath.clear([r.lump]); book.see(target); book.mark(entry.word);
  let article = true;
  if (entry.article && !teach && (extra ? level >= 2 : level >= 1 || game.strength(word) >= 2) && r.ok) {
    await wait(380);
    const last = target.at(-1), rule = last.startsWith('-') ? `Words on ${nl(last)} are always ${entry.article}.` : `The last piece decides: ${nl(`${entry.article} ${bare(last)}`)}, so ${nl(`${entry.article} ${entry.word}`)}.`;
    article = await quench(r.lump, entry.article, rule);
  } else await wait(calm ? 100 : 520);
  return { ...r, article, labelled };
}

async function newWord(word) {
  const entry = book.byPack.get(word.id);
  if (entry) {
    const r = await compound(entry, { word, teach: true });
    game.met(word); await tell(r.lump, { word, entry, heat: HEAT[1], fresh: true });
    return;
  }
  order('New ore', 'There is a word in this. Tap it, or shake it loose.');
  const [l] = bring([full(word)], { names: ['a lump of ore'], heat: 0.06, crack: 1 });
  l.heat = 0.1; l.crack = l.tcrack = 1; l.noweld = true;
  const place = () => { const s = Math.min(phone() ? 50 : 84, (innerWidth * 0.84) / (l.w1 + 1)); l.to(innerWidth / 2, (orderBottom() + innerHeight - 90) / 2, s); l.homeX = l.tx; l.homeY = l.ty; }; place(); bath.onresize = place;
  await new Promise((open) => { const go = () => { scene = null; open(); }; scene = { tap: go, pair: go, spot: go, keys: () => [l] }; l.el.addEventListener('pointerup', () => scene && go(), { once: true }); });
  bath.onresize = null; l.el.remove(); l.el = null;
  forge.crack(); l.tcrack = 0; l.heat = 1; l.theat = 0.8; l.melt = 1; l.kick(0.6); bath.burst(l.x, l.y, 60, { w: l.width * 0.7 }); bath.ring(l.x, l.y, 0.6); bath.jolt(3);
  game.met(word); await wait(320);
  await tell(l, { word, heat: HEAT[1], fresh: true });
}

/** What the sentence would have said with the wrong word in it. */
function consequence(word, wrong) {
  const s = word.simple, core = (t) => t.replace(/^(to|a|an|the) /, '').replace(/\s*\(.*\)/, '');
  const re = new RegExp(`\\b${core(word.en).replace(/[^\w' -]/g, '.')}\\b`, 'i');
  if (s?.en && word.pos === wrong.pos && re.test(s.en)) return `That gives you: <i>“${esc(s.en).replace(re, (hit, at) => { const t = core(wrong.en); return `<em>${esc(at ? t : t[0].toUpperCase() + t.slice(1))}</em>`; })}”</i>`;
  return null;
}

/** Job 2: the Dutch word is one hot lump; pour it into the mould with its meaning. */
async function pour(word, format, options) {
  const ear = format === 'listen';
  order(ear ? 'Listen. What was that?' : 'What is this in English?', 'Think first. Then open the moulds.');
  const [l] = bring([ear ? '' : full(word)], { names: [ear ? 'the word you hear' : full(word)] });
  if (ear) { l.pieces[0].w1 = 3.2; l.arrange(true); }
  l.noweld = true;
  const row = flat(), mh = phone() ? 78 : 88, mw = phone() ? (innerWidth - 42) / 2 : row ? Math.min(270, (innerWidth * 0.92 - 42) / 4) : Math.min(330, innerWidth * 0.27);
  const bottom = innerHeight - (phone() ? 142 : 112), top = row ? bottom - mh : bottom - mh * 2 - 14;
  const place = () => { const s = Math.min(phone() ? 48 : 80, (innerWidth * 0.86) / (l.w1 + 1)); l.to(innerWidth / 2, Math.max(orderBottom() + s + 8, (orderBottom() + top) / 2), s); l.homeX = l.tx; l.homeY = l.ty; };
  place();
  const say = () => { l.kick(0.3); bath.ring(l.x, l.y, ear ? 0.22 : 0.1); return game.say(word); };
  setTimeout(() => !l.dead && say().then((ok) => { if (ok === false && ear) unheard(); }), 380);
  const unheard = () => { if (l.dead || !l.pieces[0].blank) return; Object.assign(l.pieces[0], { text: full(word), blank: false, w1: widthOf(full(word)) }); l.arrange(true); place(); order('What is this in English?', 'No sound here, so read it.'); format = 'choose-hard'; };
  let choose; const chosen = new Promise((r) => (choose = r));
  const t0 = performance.now();
  const spots = options.map((o, i) => {
    const s = spot(innerWidth / 2 + (row ? (i - (options.length - 1) / 2) * (mw + 14) : (i % 2 ? 1 : -1) * (mw / 2 + 7)), top + mh / 2 + (row ? 0 : Math.floor(i / 2) * (mh + 14)), mw, mh, esc(o.en), { onclick: (s) => (s.open ? choose(s) : lids()) });
    s.option = o; s.open = false; s.el.classList.add('shut'); return s;
  });
  let opened = false;
  const lids = () => {
    if (opened) return; opened = true; button('help', 'I don’t know', () => choose(null));
    spots.forEach((s, i) => setTimeout(() => { s.open = true; s.el.classList.remove('shut'); forge.tick(i * 2); }, i * 60));
    $('sub').innerHTML = ear ? 'Drop it in the right mould. Tap the lump to hear it again.' : 'Drop it in the right mould, or tap the mould.';
  };
  button('help', 'Open the moulds', lids);
  const early = (e) => { if (!e.target.closest('button')) lids(); }; addEventListener('pointerup', early);
  const timer = setTimeout(lids, 4000);
  aim = { job: 'pour', word };
  scene = { spot: (x, s) => choose(s), pair: () => home(l), keys: () => (opened ? spots : []), tap: () => { say(); if (!ear) lids(); } };
  const pickd = await chosen; scene = null; clearTimeout(timer); removeEventListener('pointerup', early); button('help', null);
  const good = pickd?.option === word, ms = performance.now() - t0, right = spots.find((s) => s.option === word);
  const settle = async (s, ok) => {
    l.to(s.x, s.y); s.full = true; s.el.classList.add('full'); l.box = { w: l.width, h: l.height, tw: s.w - 4, th: s.h - 4 };
    l.stiff = 170; l.tsize = Math.min(phone() ? 30 : 42, (s.w * 0.86) / l.w1); forge.pour(); await wait(calm ? 80 : 240);
    if (!ok) return;
    l.heat = 1; strike(l, word.word.length, good ? 1 : 0.5);
  };
  if (good) await settle(pickd, true);
  else {
    if (pickd) {
      await settle(pickd, false); crackUp([l]); pickd.tglow = 0;
      mutter(consequence(word, pickd.option) ?? `That mould is for ${nl(full(pickd.option))}: <i>${esc(pickd.option.en)}</i>.`);
      await wait(1900);
      pickd.full = false; pickd.el.classList.remove('full'); l.tcrack = 0;
    }
    right.tglow = 1; await settle(right, true);
  }
  if (l.pieces[0].blank) { Object.assign(l.pieces[0], { text: full(word), blank: false, w1: widthOf(full(word)) }); l.arrange(true); }
  await wait(good ? 480 : 700);
  return { lump: l, ok: good, ms, format };
}

/** Job 3: a hole in a sentence, or two when the verb comes apart. */
async function mend(word) {
  // a verb that comes apart is most itself in a sentence that pulls it apart
  const pulled = word.separable && word.simple.gap?.length === 5;
  const s = pulled ? { kind: 'simple', nl: word.simple.nl, en: word.simple.en, gap: word.simple.gap } : game.sentence(word), gap = [...s.gap];
  // a verb at both ends of a clause: when its small word also stands at the very end, that is the one
  const n = gap.length;
  if (n === 5) { const tail = new RegExp(`^(.*)\\b${gap[3].trim()}(\\W*)$`).exec(gap[4]); if (tail) { gap[2] += gap[3] + tail[1]; gap[4] = tail[2]; } }
  const holes = gap.filter((_, i) => i % 2).map((t) => t.trim()), split = holes.length === 2;
  const forms = [];
  const others = shuffle(game.words.filter((w) => w !== word && w.pos === word.pos && !word.clash.includes(w.id) && w.en !== word.en && w.simple?.gap));
  if (split) {
    const two = others.filter((w) => w.simple.gap.length === 5), low = holes.map((h) => h.toLowerCase());
    const take = (i) => [...new Set(two.map((w) => w.simple.gap[i * 2 + 1].trim().toLowerCase()))].filter((f) => !low.includes(f) && /^\S+$/.test(f)).slice(0, 2);
    // a stem that would also fit with the right small word is not offered
    const ok = (stem) => !two.some((w) => w.simple.gap[1].trim().toLowerCase() === stem && w.simple.gap[3].trim().toLowerCase() === low[1] && (w.en === word.en || word.clash.includes(w.id)));
    forms.push(...low, ...take(0).filter(ok), ...take(1));
  } else {
    const end = (t) => t.slice(-2), form = holes[0].toLowerCase();
    const near = new Set(word.near);
    const list = others.filter((w) => w.simple.gap.length === 3).map((w) => ({ w, f: w.simple.gap[1].trim().toLowerCase() })).filter((o) => o.f !== form)
      .sort((a, b) => (end(b.f) === end(form)) - (end(a.f) === end(form)) || near.has(b.w.id) - near.has(a.w.id));
    const pickd = []; for (const o of list) if (pickd.length < 4 && !pickd.some((p) => p.f === o.f)) pickd.push(o);
    forms.push(form, ...pickd.map((o) => o.f)); forms.from = new Map(pickd.map((o) => [o.f, o.w]));
  }
  const size = phone() ? 27 : 37, longest = (list) => Math.max(...list.map((t) => widthOf(t))) * size + size;
  const widths = split ? [longest([forms[0], ...forms.slice(2, 4)]), longest([forms[1], ...forms.slice(4)])] : [longest(forms)];
  let h = -1;
  order(gap.map((g, i) => (i % 2 ? `<span class="hole" style="width:${Math.round(widths[++h])}px"></span>` : esc(g))).join(''), esc(s.en), 'sentence');
  if (phone() && $('order').offsetHeight > innerHeight * 0.45) $('ask').style.fontSize = '20px'; else $('ask').style.fontSize = '';
  const keys = shuffle(forms.slice()), lumps = bring(keys); numbers(lumps);
  mutter(split ? 'This verb comes apart. Put both halves in.' : '');
  const spots = [...document.querySelectorAll('.hole')].map((el, i) => { const s = spot(0, 0, 10, 10, `hole ${i + 1}`, { r: 99, quiet: true, onclick: (s) => held && drop(held, s) }); s.at = el; s.answer = holes[i].toLowerCase(); return s; });
  const place = () => {
    for (const s of spots) { const b = s.at.getBoundingClientRect(); Object.assign(s, { x: b.x + b.width / 2, y: b.y + b.height / 2, w: b.width, h: size * 1.62 }); s.place(); if (s.lump) s.lump.to(s.x, s.y); }
    lay(lumps.filter((l) => !l.inHole && !l.dead), floor(split ? 150 : 120), phone() ? 32 : 46);
  };
  place(); bath.onresize = place;
  let finish; const over = new Promise((r) => (finish = r));
  const t0 = performance.now(); let misses = 0, ms = null;
  const seat = (l, s) => { l.homeX ??= l.tx; s.lump = l; s.open = false; l.inHole = s; l.stiff = 150; l.to(s.x, s.y, size); s.tglow = 0; forge.pour(); };
  const free = (s) => { const l = s.lump; if (!l) return; s.lump = null; s.open = true; l.inHole = null; home(l); };
  const drop = (l, s) => {
    if (!scene) return; hold(null); if (l.inHole) free(l.inHole); if (s.lump) free(s); seat(l, s);
    if (spots.every((x) => x.lump)) check();
  };
  const show = () => { scene = null; for (const s of spots) if (s.lump?.text !== s.answer) { free(s); } for (const s of spots) if (!s.lump) seat(lumps.find((l) => l.text === s.answer && !l.inHole), s); setTimeout(() => finish(misses === 0), calm ? 50 : 420); };
  const check = async () => {
    const sc = scene; scene = null; ms ??= performance.now() - t0; await wait(calm ? 40 : 230);
    if (spots.every((s) => s.lump.text === s.answer)) return finish(misses === 0);
    misses++;
    const bad = spots.filter((s) => s.lump.text !== s.answer), made = spots.map((s) => s.lump.text);
    crackUp(bad.map((s) => s.lump));
    if (split) { // name the verb they built, if it is one
      const right = holes.map((h) => h.toLowerCase()), small = (t) => book.pieces[t]?.kind === 'p', turned = small(made[0]) && !small(made[1]);
      const [stem, prefix] = turned ? [made[1], made[0]] : made;
      const from = stem === right[0] ? word : game.words.find((w) => w.simple?.gap?.length === 5 && w.simple.gap[1].trim().toLowerCase() === stem);
      const root = from && book.byPack.get(from.id)?.parts.at(-1), real = root && book.real(prefix + root);
      if (stem === right[0] && prefix === right[1]) mutter('The right halves, the wrong way round. The small word goes last.');
      else if (small(made[0]) && small(made[1])) mutter('Two small words and no verb.');
      else mutter(real ? `${nl(real.word)} is a real verb: <i>${esc(real.en)}</i>. Not what this sentence says.` : `${nl(prefix + (root ?? stem))}: those two halves never met.`);
    } else { const w = forms.from.get(made[0]); mutter((w && consequence(word, w)) ?? `${nl(made[0])} is <i>${esc(w?.en ?? '')}</i>.`); }
    await wait(misses > 1 ? 1700 : 900); bad.forEach(free);
    if (misses > 1) show(); else scene = sc;
  };
  aim = { job: 'gap' };
  scene = { spot: drop, pair: (a, b) => (b.inHole ? drop(a, b.inHole) : home(a)), keys: () => lumps,
    tap: (l) => { if (l.inHole) return free(l.inHole); const open = spots.filter((s) => !s.lump); if (open.length === 1) drop(l, open[0]); else if (held === l) hold(null); else { const inFirst = forms.indexOf(l.text); hold(l); if (inFirst < 0) hold(null); } } };
  button('help', 'I don’t know', () => { if (!scene) return; misses++; ms ??= performance.now() - t0; mutter('Then watch.'); show(); });
  const ok = await over; scene = null; bath.onresize = null; button('help', null); mutter();
  bath.clear(spots.map((s) => s.lump));
  for (const s of spots) { s.lump.fixed = true; s.lump.heat = 1; s.lump.heatRate = 1; s.lump.theat = 0.7; s.lump.tmelt = 0; strike(s.lump, word.word.length, (ok ? 1 : 0.5) / spots.length); }
  await wait(350); game.say(word, s.kind);
  mutter(`${nl(full(word))}: ${esc(word.en)}`);
  await goOn(); game.sound.hush();
  return { spots, ok, ms, format: 'gap' };
}

/** Job 1 again, for words that are no compound: weld the word itself from two chunks. */
async function build(word) {
  const [a, b] = chunks(word.word), full_ = word.word.toLowerCase();
  const others = shuffle([...word.alike, ...word.near, ...word.far].map((id) => game.byId.get(id)).filter((w) => w && !word.clash.includes(w.id) && w.en !== word.en));
  const bits = others.map((w) => [w, chunks(w.word)]).filter(([, c]) => c), firsts = [], lasts = [];
  for (const [w, [x, y]] of bits) {
    if (firsts.length < 2 && ![a, b, ...firsts, ...lasts].includes(x) && x + b !== full_ && x.length <= a.length + 2) firsts.push(x);
    else if (lasts.length < 2 && ![a, b, ...firsts, ...lasts].includes(y) && a + y !== full_ && y.length <= b.length + 2) lasts.push(y);
    void w; if (firsts.length + lasts.length === 4) break;
  }
  const keys = shuffle([a, b, ...firsts, ...lasts]);
  order(esc(word.en), `${esc(word.def ?? '')} <em>Weld the Dutch word.</em>`);
  const judge = (x, y) => {
    for (const seq of [[...x, ...y], [...y, ...x]]) if (seq.join('') === full_) return { type: 'right', seq };
    for (const seq of [[...x, ...y], [...y, ...x]]) { const real = book.real(seq.join('')); if (real) return { type: 'real', seq, html: `${nl(full(real))} is a real word: <i>${esc(real.en)}</i>. Not this one.` }; }
    const f = firsts.includes(y[0]) || y[0] === a ? [...y, ...x] : [...x, ...y];
    return { type: 'no', seq: f, html: `${nl(f.join(''))}: that is just a noise.` };
  };
  const r = await weld({ keys, target: [a, b], labels: keys.map(() => ''), judge });
  r.lump.el?.remove(); r.lump.el = null; strike(r.lump, full_.length, r.ok ? 1 : 0.55); mutter(); bath.clear([r.lump]);
  let article = true;
  if (word.article && r.ok) { await wait(350); article = await quench(r.lump, word.article, `It is ${nl(full(word))}.`); } else await wait(420);
  return { ...r, article, format: 'produce' };
}

// ---------------------------------------------------------------- a shift
const RUNGS = ['choose', 'choose-hard', 'listen', 'gap', 'produce'];

/** Which job fits this turn. Players who came in knowing Dutch get harder work on words they claim to know. */
function jobFor(turn) {
  const { word } = turn, claim = game.state(word)?.guess, level = game.level ?? 0;
  let rung = RUNGS.indexOf(turn.format);
  if (claim && level >= 2) rung = Math.max(rung, level === 2 ? 1 + Math.floor(Math.random() * 4) : 2 + Math.floor(Math.random() * 3));
  if (rung === 3 && !game.sentence(word)) rung = 2;
  const entry = book.byPack.get(word.id), again = (game.today.rights[word.id] ?? 0) > 0;
  if (rung === 4) return entry ? 'compound' : chunks(word.word) ? 'build' : 'gap';
  if (rung === 3) return 'gap';
  if (entry && (again || rung >= 1) && Math.random() < 0.85) return 'compound';
  return RUNGS[rung];
}

async function ask(turn) {
  const { word } = turn, job = jobFor(turn);
  let r, entry = book.byPack.get(word.id), format;
  if (job === 'compound') { r = await compound(entry, { word }); format = r.labelled ? 'choose' : r.helped ? 'gap' : 'produce'; }
  else if (job === 'build') { r = await build(word); format = 'produce'; entry = null; }
  else if (job === 'gap') { r = await mend(word); format = 'gap'; }
  else { r = await pour(word, job, job === turn.format ? turn.options : game.options(word, { hard: job !== 'choose' })); format = r.format; }
  // a miss on work harder than the word had earned says little about the word
  const stretched = RUNGS.indexOf(format) > RUNGS.indexOf(turn.format);
  const res = game.answer(word, r.ok, { format, ms: r.ms, busy: stretched && !r.ok, ...(r.article === false && { verdict: 'article' }) });
  tally(word, r.ok);
  if (job === 'gap') {
    tidy(); if (r.ok) { order(''); return; }
    const l = bring([full(word)])[0]; l.el.remove(); l.el = null; r.lump = l; entry = null;
  }
  await tell(r.lump, { word, entry, heat: HEAT[res.after], result: res });
}

const today = new Map();
let run = { done: 0, used: new Set(), near: [] };
function tally(word, ok) { today.set(word.id, { word, ok }); }
function progress(extra = 0) {
  const left = game.stats().left + extra, f = run.done / Math.max(1, run.done + left);
  run.shown = Math.max(run.shown ?? 0, f); $('rod').hidden = false; $('rod').firstElementChild.style.width = `${run.shown * 100}%`; $('rod').setAttribute('aria-valuenow', Math.round(run.shown * 100));
}

/** Orders from outside the pack: pure compounds, asked as riddles. */
async function side() {
  const e = book.extra(run.near, game.level ?? 0, run.used); if (!e) return;
  run.used.add(e.word); run.near = [...e.parts, ...run.near].slice(0, 8);
  const r = await compound(e, { extra: true });
  run.welds.push(e);
  await tell(r.lump, { entry: e, heat: extraHeat(e.word) });
}
const extraHeat = (word) => HEAT[Math.min(3, book.forged[word] ?? 0)];

async function shift() {
  run = { done: 0, used: new Set(['handschoen']), near: ['hand', 'schoen'], welds: [] }; today.clear();
  $('toMap').hidden = false;
  game.begin({ minutes: 4, maxNew: 5 });
  for (let turn, n = 1; (turn = game.turn(RUNGS)); n++) {
    progress(4);
    const e = book.byPack.get(turn.word.id); if (e) run.near = [...e.parts, ...run.near].slice(0, 8);
    if (turn.kind === 'meet') await newWord(turn.word); else await ask(turn);
    run.done++;
    if (n % 4 === 2) await side();
  }
  progress(2); await monster(); run.done++;
  await podcast(); run.done += 2; progress();
  await rack();
}

/** The finale: one word that keeps growing until it no longer fits the forge. */
async function monster() {
  const level = game.level ?? 0, last = game.setting('monster') ?? -1;
  const fit = book.monsters.map((m, i) => i).filter((i) => i !== last && book.monsters[i].level <= Math.max(1, level));
  const id = fit[Math.floor(Math.random() * fit.length)], m = book.monsters[id]; game.setting('monster', id);
  order('Last order: the monster', 'Dutch never says stop. Keep welding.');
  let main = null, text = '', keys = [], tagsEn = [];
  const area = () => ({ y: orderBottom() + (innerHeight - orderBottom()) * (phone() ? 0.34 : 0.36) });
  const fitted = (l) => { const wide = innerWidth * (phone() ? 0.86 : 0.74); let s = phone() ? 46 : 74; for (; s > 18; s -= 1) { l.maxW = wide - s * 0.4; l.tsize = s; l.arrange(); if ((l.w1 + 1) * s < wide * 1.08 && l.lines <= (phone() ? 4 : 3) && l.lines * 1.42 * s < innerHeight * 0.27) break; } l.to(innerWidth / 2, area().y, s); l.homeX = l.tx; l.homeY = l.ty; };
  const spare = shuffle(m.decoys);
  for (let i = 0; i < m.steps.length; i++) {
    const [link, piece, en, meaning] = m.steps[i];
    if (i) order(esc(meaning[0].toUpperCase() + meaning.slice(1)), `Next piece: <em>${esc(en)}</em>`);
    if (!main) {
      [main] = bring([piece]); main.fixed = true; text = piece; keys = [piece]; tagsEn = [en]; fitted(main); await wait(900); continue;
    }
    if (main.el) main.el.setAttribute('aria-label', text);
    const others = [...m.steps.slice(i + 1, i + 2).map((s) => s[1]), spare[i % spare.length], spare[(i + 1) % spare.length]].slice(0, 2);
    const opts = shuffle([piece, ...others]), lumps = bring(opts); numbers(lumps);
    const place = () => { fitted(main); const y = innerHeight - (phone() ? 176 : 150); lay(lumps.filter((l) => !l.gone && !l.dead), { x0: phone() ? 12 : innerWidth * 0.1, x1: innerWidth - (phone() ? 12 : innerWidth * 0.1), y0: y - (phone() ? 62 : 36), y1: y + (phone() ? 62 : 36) }, phone() ? 30 : 38); };
    place(); bath.onresize = place;
    let misses = 0;
    await new Promise((done) => {
      const put = async (x) => {
        if (!scene || x === main) return hold(null);
        hold(null);
        if (x.text !== piece) {
          misses++; home(x); crackUp([x]); mutter(`${nl(`…${keys.at(-1)}${link}${x.text}`)}? That piece is not <i>${esc(en)}</i>.`);
          if (misses > 1) { const y = lumps.find((l) => l.text === piece); await wait(900); put(y); }
          return;
        }
        scene = null; mutter(); x.to(main.x + main.width * 0.3, main.y + main.height * 0.4); await wait(calm ? 60 : 200);
        keys = [...keys, ...(link ? [link] : []), piece]; tagsEn = [...tagsEn, ...(link ? [''] : []), en]; text += link + piece;
        const old = main; main = bath.fuse(x, main, keys); old.el?.remove(); x.el?.remove(); main.fixed = true; main.theat = 0.72; main.noweld = false; fitted(main); handle(main, text);
        strike(main, text.length, 0.7 + i * 0.12); done();
      };
      aim = { job: 'monster', piece };
      scene = { pair: (a, b) => (a === main ? put(b) : b === main ? put(a) : home(a)), tap: (l) => put(l), keys: () => lumps };
      button('help', 'I don’t know', () => scene && put(lumps.find((l) => l.text === piece)));
    });
    bath.onresize = null; button('help', null);
    for (const l of lumps) if (!l.gone) bath.drop(l);
    await wait(calm ? 250 : 650);
  }
  // let it cool in full view
  order(''); main.el?.remove(); main.el = null;
  const wide = innerWidth * (phone() ? 0.9 : 0.84); let s = phone() ? 50 : 92;
  for (; s > 18; s -= 1) { main.maxW = wide - s * 0.4; main.tsize = s; main.arrange(); if ((main.w1 + 1) * s < wide * 1.05 && main.lines * 1.42 * s < innerHeight * 0.44) break; }
  main.to(innerWidth / 2, (phone() ? 70 : 74) + (main.lines * 1.42 * s) / 2 + s * 0.2, s); main.heat = 1; main.heatRate = 0.35; main.theat = 0.42; main.melt = 1; main.tmelt = 0;
  strike(main, text.length, 1.5); bath.jolt(7); speak(text);
  const meaning = m.steps.at(-1)[3];
  $('tell').className = ''; $('tell').innerHTML = `<p class="en" style="font-size:clamp(25px,2.7vw,36px)">One word. ${text.length} letters. Perfectly good Dutch.</p><p class="note">${esc(meaning[0].toUpperCase() + meaning.slice(1))}.</p><p class="trap">Read it from the back: the last piece is what it is, everything before it says which one.</p>`;
  $('tell').style.marginTop = `${main.ty + (main.lines - 1) * 0.71 * s + s * 0.84 + 26 - $('tell').parentElement.getBoundingClientRect().top}px`; $('tell').hidden = false;
  await goOn('Let it cool', 900); $('tell').hidden = true; tidy();
}

/** The reason for all this: real people saying today's words. */
async function podcast() {
  const lines = game.payoff(2);
  for (let i = 0; i < lines.length; i++) {
    const w = lines[i], c = w.clip;
    order(i ? 'One more from the podcast' : 'Now hear it in the wild', `A real sentence, at real speed. Listen for ${nl(full(w))}.`);
    const l = bring([c.form ?? w.word])[0]; l.noweld = true; l.heat = 1; l.theat = 0.74; l.to(innerWidth / 2, innerHeight * 0.44, Math.min(phone() ? 48 : 78, innerWidth * 0.8 / (l.w1 + 1))); l.homeX = l.tx; l.homeY = l.ty;
    const play = async () => { const beat = setInterval(() => !l.dead && l.kick(0.12 + Math.random() * 0.2), 190); const ok = await game.say(w, 'clip'); clearInterval(beat); return ok; };
    scene = { tap: play, pair: () => home(l), spot: () => home(l), keys: () => [l] };
    let shown = false;
    const show = () => {
      if (shown || l.dead) return; shown = true;
      order(`<span style="font-size:.62em;line-height:1.3;display:inline-block">${c.gap ? c.gap.map((g, j) => (j % 2 ? nl(g) : esc(g))).join('') : esc(c.text)}</span>`, `<button type="button" id="english" style="pointer-events:auto;text-decoration:underline;text-underline-offset:4px">In English</button>`);
      $('english').onclick = () => { $('sub').innerHTML = `<i>${esc(c.en)}</i>`; };
      l.to(innerWidth / 2, Math.max(innerHeight * 0.52, orderBottom() + 90)); l.homeX = l.tx; l.homeY = l.ty;
      mutter('Tap the metal to hear it again.');
    };
    await wait(700); button('help', 'Show the sentence', () => { show(); button('help', null); });
    play().then(async (ok) => { await wait(ok === false ? 0 : 350); if (!l.dead) { show(); button('help', null); } });
    await goOn('Go on', 900); game.sound.hush(); tidy();
  }
}

/** What today made of you, in Dutch terms. */
async function rack() {
  const list = [...today.values()].filter((t) => t.ok).map((t) => t.word), st = game.stats();
  const fresh = game.today.met.length;
  const show = shuffle(list).slice(0, phone() ? 7 : 12), bits = [];
  if (fresh) bits.push(`${fresh} new ${fresh > 1 ? 'words' : 'word'}`);
  bits.push(`${run.welds.length} extra ${run.welds.length === 1 ? 'weld' : 'welds'} in the book`);
  order(list.length ? 'The fire is out. This is yours now.' : 'The fire is out.', `${list.length > show.length ? `These and ${list.length - show.length} more. ` : ''}Today: ${bits.join(', ')}.${st.clips ? ` You now know the key word in ${st.clips} real podcast ${st.clips > 1 ? 'sentences' : 'sentence'}.` : ''}`);
  // today's words themselves, cooling in the heat of how well they are known
  const bars = bring(show.map(full), { labels: show.map((w) => w.en) });
  bars.forEach((l, i) => { l.fixed = true; l.heat = 1; l.heatRate = 0.7; l.theat = HEAT[game.strength(show[i])]; l.tmelt = 0; });
  $('tell').className = 'wide end'; $('tell').style.marginTop = '0';
  $('tell').innerHTML = `<div class="choices"><button type="button" id="again">Nog een ronde<small>another shift</small></button><button type="button" id="play">Vrij smeden<small>weld freely</small></button><button type="button" id="book">Het boek<small>all your welds</small></button></div>`;
  const place = () => lay(bars, floor(phone() ? 130 : 150), phone() ? 27 : 42, true); place(); bath.onresize = place;
  $('tell').hidden = false; forge.gong(12, 0.5); game.flush?.();
  const choice = await new Promise((r) => { $('again').onclick = () => r('again'); $('play').onclick = () => r('play'); $('book').onclick = showMap; });
  bath.onresize = null; $('tell').hidden = true; $('rod').hidden = true; tidy();
  if (choice === 'play') await free();
  return home0(choice === 'again');
}
async function home0(straight) { return straight ? shift() : front(); }

/** Free forging: no orders, a heap of pieces that like each other, and everything is allowed. */
async function free() {
  let stop = false;
  while (!stop) {
    const n = phone() ? 8 : 11, { keys, words } = book.heap(n), found = new Set();
    const head = () => order('Weld anything', `${found.size} of ${words.size} real words found in this heap. Tap a welded word to pull it apart.`);
    head();
    const make = (k, at) => { const [l] = bring([k], { labels: [book.en(k)] }); l.keys = [k]; if (at) Object.assign(l, at); return l; };
    let lumps = keys.map((k) => make(k));
    const place = () => lay(lumps, floor(150), phone() ? 27 : 36, true); place(); bath.onresize = place;
    await new Promise((next) => {
      button('help', 'New heap', next); button('next', 'Done', () => { stop = true; next(); });
      scene = {
        keys: () => lumps,
        tap(l) {
          if (l.keys.length > 1) { // pull it apart
            forge.crack(); const parts = l.keys.map((k, i) => make(k, { x: l.x + (i ? 1 : -1) * 30, y: l.y, heat: 1 }));
            lumps.splice(lumps.indexOf(l), 1, ...parts); bath.drop(l); l.keys = []; place(); mutter(); return;
          }
          if (held === l) return hold(null);
          if (held && !held.gone) { const a = held; hold(null); scene.pair(a, l); } else hold(l);
        },
        pair(a, b) {
          if (a.keys.length + b.keys.length > 4) { home(a); return; }
          const seq0 = book.order(a.keys, b.keys), tries = [seq0, [...a.keys, ...b.keys], [...b.keys, ...a.keys]];
          const seq = tries.find((s) => !s[0].startsWith('-') && !s.at(-1).endsWith('-') && book.real(s.map(bare).join('')));
          if (!seq) { const v = book.nonsense(seq0); home(a); home(b); crackUp([a, b]); mutter(`${nl(v.word)}: ${esc(v.image)}. ${v.tail}`); return; }
          const word = seq.map(bare).join(''), real = book.real(word), isNew = !found.has(word);
          found.add(word); book.mark(word); book.see(seq);
          const l = bath.fuse(a, b, seq.map(bare)); a.el?.remove(); b.el?.remove(); l.keys = seq; l.theat = 0.78; handle(l, word, real.en.split(';')[0]);
          lumps = lumps.filter((x) => x !== a && x !== b); lumps.push(l); strike(l, word.length, isNew ? 0.9 : 0.5); place(); head();
          mutter(`${nl(full(real))}: ${esc(real.en)}. ${esc(real.note ?? '')}`); speak(full(real));
        },
        spot() {},
      };
    });
    bath.onresize = null; tidy(); button('next', null); await wait(200);
  }
}

// ---------------------------------------------------------------- the book
// a pack word the player only claimed to know is not a weld yet
const heatOf = (w) => (w.pack ? (game.state(w.pack)?.guess ? 0 : HEAT[game.strength(game.byId.get(w.pack))]) : book.forged[w.word] ? extraHeat(w.word) : 0);
function showMap() {
  $('map').hidden = false; map ??= new Map2D($('mapInk'), book, heatOf);
  const lit = book.words.filter((w) => heatOf(w) > 0).length, found = Object.keys(book.forged).filter((w) => !book.byWord.has(w)).length;
  $('mapCount').innerHTML = `${lit} of ${book.words.length} welds made${found ? `, and ${found} found by accident` : ''}. Tap a piece.`;
  map.onchoose = (k) => {
    if (!k) { $('mapInfo').innerHTML = ''; return; }
    const list = book.uses.get(k).toSorted((a, b) => heatOf(b) - heatOf(a));
    $('mapInfo').innerHTML = `<h3>${esc(k)} <i>${esc(book.fullEn(k))}</i></h3><ul>${list.map((w) => (heatOf(w) ? `<li><b style="color:${heatColour(Math.max(0.5, heatOf(w)))}">${esc(full(w))}</b> ${esc(w.en)}</li>` : `<li class="dark">? ${esc(w.en)}</li>`)).join('')}</ul>`;
  };
  $('mapInfo').innerHTML = ''; map.chosen = null; map.open(); $('mapClose').focus({ preventScroll: true });
}

// ---------------------------------------------------------------- opening
async function strikeOpen(entry, ask, sub) {
  order(ask, sub);
  const lumps = bring(entry.parts.map(bare), { labels: entry.parts.map((p) => book.en(p)) });
  const place = () => {
    const s = Math.min(104, (innerWidth * 0.72) / (lumps[0].w1 + lumps[1].w1 + 3.4)), y = (orderBottom() + innerHeight - (phone() ? 110 : 80)) / 2;
    if (phone()) { // one above the other, as big as the screen allows
      const big = Math.min(68, (innerWidth * 0.78) / (Math.max(...lumps.map((l) => l.w1)) + 1.1));
      lumps.forEach((l, i) => { const side = innerWidth / 2 - l.w1 * big / 2 - big * 0.62 - 12; l.to(innerWidth / 2 + (i ? 1 : -1) * side, y + (i ? 1 : -1) * big * 1.35, big); l.homeX = l.tx; l.homeY = l.ty; });
      return;
    }
    const off = (l) => (l.w1 * s + s * 1.9) / 2 + 6;
    lumps[0].to(innerWidth / 2 - off(lumps[1]) * 0.9 - 18, y, s); lumps[1].to(innerWidth / 2 + off(lumps[0]) * 0.9 + 18, y, s);
    for (const l of lumps) { l.homeX = l.tx; l.homeY = l.ty; }
  };
  for (const l of lumps) { l.heat = 0.6; l.theat = 0.66; l.size = 40; }
  place(); bath.onresize = place;
  const word = await new Promise((done) => {
    const go = async () => {
      if (!scene) return; scene = null; hold(null); game.sound.unlock();
      const [a, b] = lumps; const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
      a.to(mx - a.width * 0.32, my); b.to(mx + b.width * 0.32, my); await wait(calm ? 60 : 210);
      const l = bath.fuse(a, b, entry.parts.map(bare)); a.el.remove(); b.el.remove(); strike(l, entry.word.length, 1.3); done(l);
    };
    scene = { pair: go, tap: go, keys: () => lumps };
  });
  bath.onresize = null; book.mark(entry.word); book.see(entry.parts);
  return word;
}

async function front() {
  if (game.level === null) {
    const e = book.byWord.get('handschoen');
    const l = await strikeOpen(e, 'Dutch had no word for <q>glove</q>. So somebody welded one.', 'Drag <b class="nl">hand</b> into <b class="nl">schoen</b>.');
    l.fixed = true; l.theat = 0.72; const s = Math.min(phone() ? 56 : 92, innerWidth * 0.86 / (l.w1 + 1));
    order('A hand-shoe.', 'The whole language works like this. Now you try. First: how hot is your Dutch?');
    l.to(innerWidth / 2, orderBottom() + s + 22, s); speak('de handschoen'); await wait(650);
    const names = ['koud', 'lauw', 'warm', 'heet'], says = ['none yet', 'a few words', 'I get by', 'I follow most of it'], heats = [0.02, 0.27, 0.52, 0.98];
    const lumps = bring(names, { labels: says, names: names.map((n, i) => `${n}: ${says[i]}`) });
    lumps.forEach((x, i) => { x.theat = heats[i]; x.heatRate = 2; }); numbers(lumps);
    const place = () => lay(lumps, { x0: phone() ? 20 : innerWidth * 0.1, x1: innerWidth - (phone() ? 20 : innerWidth * 0.1), y0: l.ty + s + 20, y1: innerHeight - 60 }, phone() ? 34 : 46, true);
    place(); bath.onresize = place;
    const level = await new Promise((r) => { const go = (x) => lumps.includes(x) && r(lumps.indexOf(x)); scene = { tap: go, pair: (a, b) => go(a === l ? b : a), spot() {}, keys: () => lumps }; });
    bath.onresize = null; scene = null; const x = lumps[level]; forge.gong(4 + level, 0.6); bath.burst(x.x, x.y, 40, { heat: Math.max(0.5, heats[level]) });
    game.setLevel(level); await wait(450); tidy(); order(''); await wait(150);
    return shift();
  }
  $('toMap').hidden = false;
  const e = book.extra([], game.level, new Set(['handschoen'])) ?? book.byWord.get('handschoen'), due = game.stats().due;
  const l = await strikeOpen(e, `${esc(e.literal[0].toUpperCase() + e.literal.slice(1))}?`, `Weld it to light the fire.${due ? ` ${due > 40 ? 'Plenty of' : due} ${due === 1 ? 'word is' : 'words are'} waiting.` : ''}`);
  await wait(380); await tell(l, { entry: e, heat: extraHeat(e.word) }); order('');
  return shift();
}

async function start() {
  const params = new URLSearchParams(location.search); // ?render=gl or ?render=2d for testing
  [game] = await Promise.all([
    open({ game: 'smederij' }),
    Promise.race([Promise.all([document.fonts.load(`60px ${FACE}`, 'handschoen'), document.fonts.load('500 30px Grenze', 'a')]), wait(3500)]).catch(() => {}),
  ]);
  book = new Book(await (await fetch('./compounds.json')).json(), game);
  bath = new Bath($('metal'), $('over'), { calm, mode: params.get('render') });
  forge = new Forge(game.sound);
  bath.onframe = () => {
    for (const l of bath.lumps) if (l.el) { const w = l.width, h = l.height; l.el.style.cssText = `width:${w}px;height:${h}px;transform:translate(${l.x - w / 2}px,${l.y - h / 2}px);z-index:${l.drag ? 5 : 1};${l.dead ? 'pointer-events:none;opacity:0' : ''}`; }
  };
  const mute = (on) => { game.sound.ctx; game.sound.master.gain.value = on ? 0 : 1; $('mute').textContent = on ? 'Sound off' : 'Sound on'; $('mute').setAttribute('aria-pressed', String(!!on)); };
  mute(game.setting('mute'));
  $('mute').onclick = () => { const on = !game.setting('mute'); game.setting('mute', on); game.sound.unlock(); mute(on); if (on) hushSpeech(); };
  $('toMap').onclick = showMap;
  $('mapClose').onclick = () => { $('map').hidden = true; };
  $('zoomIn').onclick = () => map.zoom(1.35); $('zoomOut').onclick = () => map.zoom(1 / 1.35);
  addEventListener('resize', () => { if (!$('map').hidden) map.open(); });
  try { speechSynthesis.getVoices(); } catch { /* none */ }
  window.smederij = { bath, book, get scene() { return scene; }, get aim() { return aim; } }; // for testing
  front();
}
start().catch((e) => { console.error(e); order('The fire will not light.', 'Something failed to load. Reload the page to try again.'); });
