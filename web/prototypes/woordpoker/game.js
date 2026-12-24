// A night at the table: door, tables, naming gold tiles, the kiln, the lustre, the wall at the end.
import { open } from './engine/index.js';
import { Bells } from './bells.js';
import { Stage } from './stage.js';
import * as paint from './paint.js';
import { BLIND, FAMILIES, LUSTRE, Lexicon, NAMED, SPECIALS, deal, holds, rowsOf, shuffle, tally, worth } from './rules.js';

const $ = (id) => document.getElementById(id);
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
let pace = 1; // a tap during the scoring makes it hurry
const speed = () => window.__fast ?? 1;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms * pace * speed()));

/** Build a piece of page. el('p', {className: 'x'}, 'text', node) */
function el(tag, props = {}, ...kids) {
  const e = Object.assign(document.createElement(tag), props);
  e.append(...kids.filter((k) => k !== null && k !== undefined && k !== false));
  return e;
}
const pop = (e) => { e.classList.remove('pop'); void e.offsetWidth; e.classList.add('pop'); };
const named = (w) => (w.article ? `${w.article} ${w.word}` : w.word);
const quote = (s) => `“${s}”`;

/** A sentence with its key word marked, or with a hole where it was. */
function sentence(gap, hole = false) {
  return el('span', { className: hole ? 'line' : 'nl' }, ...gap.map((part, i) => (i % 2 ? (hole ? el('span', { className: 'slot', ariaLabel: 'missing word' }) : el('mark', {}, part)) : part)));
}

const BOSSES = {
  ear: { nl: 'De Stille Nacht', en: 'the silent night', does: 'The writing is gone. Tap a tile to hear its word.' },
  worn: { nl: 'De Slijter', en: 'the wearer', does: 'De and het have worn off. Two new plates want them back.' },
  hole: { nl: 'De Dichter', en: 'the poet', does: 'Every gold tile is a word missing from a sentence. Tap it to read the sentence.' },
};

let game, lex, stage, bells, L;
let night = null;
let table = null;
const cards = new Set(); // everything lying on the table, for relayout
let shelf = []; // the last hand, still face up to look at

// ---------------------------------------------------------------- places

function layout() {
  const w = innerWidth, h = innerHeight, wide = w / h > 1;
  const low = wide && w / h > 2.05; // a browser window on a big screen: wide and not tall
  const u = low ? Math.min(w / 1250, h / 480) : wide ? Math.min(w / 1280, h / 760) : Math.min(w / 390, h / 780);
  const mid = w / 2;
  const line = (n, gap, y, x = mid) => Array.from({ length: n }, (_, i) => ({ x: x + (i - (n - 1) / 2) * gap, y }));
  const base = { w, h, wide, low, u, mid, line };
  if (low) { // the score to the left of the laid tiles, the count to the right
    const edge = mid - 625 * u;
    return {
      ...base,
      plate: (n) => line(n, Math.min(176, 1000 / n) * u, 45 * u, mid).map((p) => ({ ...p, s: 74 * u })),
      row: (n) => line(n, 101 * u, 187 * u, edge + 494 * u).map((p) => ({ ...p, s: 92 * u })),
      hand: (n) => line(n, 128 * u, 336 * u).map((p) => ({ ...p, s: 116 * u })),
      lustre: (n) => line(n, 72 * u, 0).map((p, i) => ({ x: edge + 1206 * u, y: (172 + i * 72) * u, s: 62 * u })),
      score: { left: edge + 26 * u, top: 126 * u, width: 190 * u },
      tally: 168 * u,
      count: { left: edge + 752 * u, width: 412 * u },
      caption: { left: mid - 400 * u, top: 403 * u, width: 800 * u },
      swap: { right: 28 * u, bottom: 22 * u },
      panel: { left: w * 0.08, top: 240 * u, width: w * 0.84, height: h - 246 * u },
    };
  }
  if (wide) {
    return {
      ...base,
      plate: (n) => line(n, Math.min(182, 1080 / n) * u, 92 * u, w * 0.5 + (n > 5 ? 30 * u : 0)).map((p) => ({ ...p, s: 122 * u })),
      row: (n) => line(n, 134 * u, 300 * u).map((p) => ({ ...p, s: 120 * u })),
      hand: (n) => line(n, 148 * u, h - 176 * u).map((p) => ({ ...p, s: 134 * u })),
      lustre: (n) => line(n, 92 * u, 262 * u, w - 78 * u).map((p, i) => ({ x: w - 74 * u, y: (232 + i * 92) * u, s: 80 * u })),
      score: { left: 34 * u, top: 226 * u, width: 236 * u },
      tally: 384 * u,
      caption: { left: w * 0.17, top: h - 88 * u, width: w * 0.66 },
      swap: { right: 34 * u, bottom: 26 * u },
      panel: { left: w * 0.08, top: 476 * u, width: w * 0.84, height: h - 484 * u },
    };
  }
  const top = Math.max(0, (h - 780 * u) * 0.25);
  return {
    ...base,
    plate: (n) => [
      ...line(Math.min(n, 4), 93 * u, top + 146 * u).map((p) => ({ ...p, s: 78 * u })),
      ...(n > 4 ? line(n - 4, 180 * u, top + 261 * u).map((p) => ({ ...p, x: p.x - 48 * u, s: 58 * u, beside: true })) : []),
    ],
    row: (n) => line(n, Math.min(73, 365 / n) * u, top + 334 * u).map((p) => ({ ...p, s: 69 * u })),
    hand: (n) => {
      const a = Math.ceil(n / 2);
      return [...line(a, 94 * u, top + 482 * u), ...line(n - a, 94 * u, top + 582 * u)].map((p) => ({ ...p, s: 86 * u }));
    },
    lustre: (n) => line(n, 50 * u, top + 72 * u).map((p, i) => ({ ...p, x: w - (34 + i * 50) * u, s: 43 * u })),
    score: { left: 16, top: top + 6 * u, width: 205 * u },
    tally: top + 378 * u,
    caption: { left: 14, top: top + 688 * u, width: w - 28 },
    swap: { left: mid - 86 * u, top: top + 638 * u, width: 172 * u },
    panel: { left: 14, top: top + 420 * u, width: w - 28, height: h - top - 430 * u },
  };
}

const put = (e, box) => { for (const k of ['left', 'top', 'right', 'bottom', 'width', 'height']) e.style[k] = box[k] === undefined ? '' : `${box[k]}px`; };
const spot = (e, p) => put(e, { left: p.x - p.s / 2, top: p.y - p.s / 2, width: p.s, height: p.s });

function relayout() {
  L = layout();
  document.documentElement.style.setProperty('--k', L.low ? 0.86 * L.u : Math.max(L.wide ? 0.74 : 0.85, Math.min(1.35, L.u)));
  const play = $('ui').dataset.scene === 'play';
  stage.resize(L.w, L.h, paint.cloth(L.w, L.h, Math.min(2, devicePixelRatio || 1), (ctx, pen) => {
    const { w, h, u, wide } = L;
    const m = 9 * u, r = 26 * u;
    if (wide) for (const k of [0, 5 * u]) pen.line(`M${m + r + k} ${m + k} L${w - m - r - k} ${m + k} Q${w - m - r - k} ${m + r + k} ${w - m - k} ${m + r + k} L${w - m - k} ${h - m - r - k} Q${w - m - r - k} ${h - m - r - k} ${w - m - r - k} ${h - m - k} L${m + r + k} ${h - m - k} Q${m + r + k} ${h - m - r - k} ${m + k} ${h - m - r - k} L${m + k} ${m + r + k} Q${m + r + k} ${m + r + k} ${m + r + k} ${m + k}`, k ? 1.1 : 2.2);
    if (!play) return;
    for (const p of L.row(table?.max ?? 5)) { const a = p.s * 0.53; pen.line(`M${p.x - a} ${p.y - a} L${p.x + a} ${p.y - a} L${p.x + a} ${p.y + a} L${p.x - a} ${p.y + a} L${p.x - a} ${p.y - a}`, 1.5); }
    if (wide && !L.low) pen.arc(table?.max === 3 ? 'PAAR BETAALT DUBBEL  ·  DRIETAL DRIEVOUD' : 'DRIETAL BETAALT DRIEVOUD  ·  KWARTET VIJFVOUD  ·  VOLLE BAK ACHTVOUD', w / 2, 466 * u, 4200 * u, Math.max(12, 16 * u), u < 0.8 ? 1.12 : 1.24);
  }));
  put($('score'), L.score); put($('caption'), L.caption); put($('swap'), L.swap); put($('panel'), L.panel);
  put($('tally'), L.count ?? { left: 0, right: 0 });
  $('tally').style.top = `${L.tally}px`;
  if (table) { placePlates(); placeHand(); placeShelf(); }
  if (night) placeLustre();
  relayout.extra?.();
}

// ---------------------------------------------------------------- tiles

const lean = () => (Math.random() - 0.5) * 0.045;
const pan = (x) => (x / L.w) * 1.4 - 0.7;

function faceOf(card) {
  return paint.front(card.word, { gold: card.gold, how: card.how, heard: card.heard, worn: table?.boss === 'worn', variant: card.variant, value: card.word.level });
}

function makeCard(source, from) {
  const card = { variant: Math.floor(Math.random() * 4), heard: false, ...source };
  card.how = card.gold && (card.format === 'gap' || (table.boss === 'hole' && game.sentence(card.word))) ? 'hole' : table.boss === 'ear' || (card.gold && card.format === 'listen') ? 'ear' : 'word';
  if (card.how === 'hole' && card.format !== 'gap') { card.format = 'gap'; card.options = game.options(card.word, { format: 'gap' }); }
  card.family = lex.home.get(card.word.id);
  card.tile = stage.tile(faceOf(card), null, { kind: card.gold ? 'gold' : 'plain', x: from.x, y: from.y, z: 60, s: from.s, rz: Math.random() - 0.5 });
  cards.add(card);
  return card;
}

function discard(card) {
  cards.delete(card);
  card.el?.remove();
  stage.drop(card.tile);
}

function ready(card) { // paint the truth side before it turns
  card.truth ??= paint.back(card.word, null, { gold: card.gold, variant: card.variant, grown: 0 });
  stage.repaint(card.tile, 'b', card.truth);
}

/** Turn a tile over: it lifts, falls with a clack, and the picture runs into the glaze. */
async function turnOver(card, { quick = false, at = {} } = {}) {
  ready(card);
  const t = card.tile;
  stage.move(t, { z: quick ? 60 : 110, ry: Math.PI, rx: 0, rz: lean(), ...at }, { stiff: quick ? 330 : 250, damp: quick ? 30 : 24 });
  await sleep(quick ? 90 : 190);
  stage.move(t, { z: at.z ?? 0 }, { stiff: 420, damp: 27 });
  await sleep(quick ? 50 : 95);
  bells.clack(quick ? 0.55 : 1, pan(t.to.x));
  bleed(card, quick ? 260 : 420);
}

function bleed(card, ms) {
  const from = performance.now();
  const ctx = card.truth.getContext('2d');
  const step = () => {
    if (!cards.has(card) && !card.keep) return;
    const grown = calm ? 1 : Math.min(1, (performance.now() - from) / (ms * speed() + 1));
    paint.back(card.word, card.family, { gold: card.gold, variant: card.variant, grown, ctx });
    stage.repaint(card.tile, 'b', card.truth);
    if (grown < 1) requestAnimationFrame(step);
  };
  step();
}

function fly(text, p, times = false) {
  const e = el('b', { className: `fly${times ? ' t' : ''}` }, text);
  e.style.left = `${p.x}px`; e.style.top = `${p.y - (p.s ?? 60) * 0.55}px`;
  $('ui').append(e);
  setTimeout(() => e.remove(), 950);
}

// ---------------------------------------------------------------- hand and plates

function placePlates() {
  if (!table.plates.every((p) => p.thing)) return;
  const at = L.plate(table.plates.length);
  table.plates.forEach((p, i) => {
    stage.move(p.thing, { ...at[i], z: 0 });
    spot(p.el, at[i]);
    p.el.classList.toggle('beside', !!at[i].beside);
  });
}

function placeHand() {
  const at = L.hand(table.size);
  table.hand.forEach((c, i) => {
    const order = table.picked.indexOf(c);
    const up = order >= 0;
    const p = at[i];
    c.at = p;
    stage.move(c.tile, { x: p.x, y: p.y - (up ? p.s * 0.13 : 0), z: up ? p.s * 0.25 : 0, s: p.s, rx: 0, ry: 0, rz: up ? 0 : c.lean ??= lean() }, { stiff: 260, damp: 22 });
    if (c.el) {
      spot(c.el, { ...p, y: p.y - (up ? p.s * 0.13 : 0) });
      c.el.classList.toggle('up', up);
      c.el.setAttribute('aria-pressed', up);
      c.el.firstChild.textContent = up ? order + 1 : '';
      c.el.lastChild.textContent = i + 1;
    }
  });
  const n = table.picked.length;
  const fits = (p) => { const [a, b] = p.size; return n >= a && n <= b; };
  for (const p of table.plates) p.el?.classList.toggle('off', table.busy || (n > 0 && !fits(p)));
  $('swap').disabled = table.busy || !n || !table.swaps;
}

function placeShelf() {
  const at = L.row(Math.max(shelf.length, table.max));
  const off = (at.length - shelf.length) / 2;
  shelf.forEach((c, i) => {
    const p = { ...at[Math.floor(off) + i] };
    p.x += (off % 1) * (at[1].x - at[0].x);
    c.at = p;
    stage.move(c.tile, p);
  });
}

function clearShelf() {
  const old = shelf;
  shelf = [];
  old.forEach((c, i) => {
    stage.move(c.tile, { x: L.w + 160, y: L.h * 0.2 + i * 14, z: 80 }, { stiff: 70, damp: 15 });
    setTimeout(() => discard(c), 700);
  });
  if (old.length) bells.slide(0.6);
}

function button(card) {
  const b = el('button', { type: 'button', className: 'card' }, el('i'), el('kbd'));
  const name = card.how === 'word' ? named(card.word) : card.how === 'ear' ? 'a word you can only hear' : 'a missing word';
  b.setAttribute('aria-label', `${card.gold ? 'gold tile, ' : ''}${table.boss === 'worn' && card.how === 'word' ? card.word.word : name}`);
  b.onclick = () => pick(card);
  if (!calm) {
    b.onpointermove = (e) => {
      if (e.pointerType !== 'mouse' || table.busy || !card.at) return;
      const r = b.getBoundingClientRect();
      const dx = (e.clientX - r.left) / r.width - 0.5, dy = (e.clientY - r.top) / r.height - 0.5;
      stage.move(card.tile, { ry: dx * 0.42, rx: dy * 0.42 }, { stiff: 300, damp: 24 });
    };
    b.onpointerleave = () => { if (!table?.busy && table?.hand.includes(card)) stage.move(card.tile, { rx: 0, ry: 0 }); };
  }
  $('hand').append(b);
  return b;
}

function next() {
  const golds = table.hand.filter((c) => c.gold).length;
  if (night.gold.length && golds < 2 && (golds === 0 || Math.random() < 0.3)) return { ...night.gold.shift(), gold: true };
  if (!table.pile.length) {
    const lying = new Set([...table.hand, ...shelf].map((c) => c.word.id));
    table.pile = shuffle(table.used.filter((w) => !lying.has(w.id)));
    table.used = [];
  }
  const word = table.pile.shift();
  return word && { word, gold: false };
}

async function refill() {
  feed();
  const from = { x: L.w + 120, y: L.h * 0.3, s: L.hand(1)[0].s };
  while (table.hand.length < table.size) {
    const n = next();
    if (!n) break;
    const card = makeCard(n, from);
    night.shown.set(card.word.id, (night.shown.get(card.word.id) ?? 0) + 1);
    table.hand.push(card);
    card.el = button(card);
    placeHand();
    const x = card.at.x;
    setTimeout(() => bells.clack(0.8, pan(x)), 210 * speed());
    if (card.how === 'word' || card.how === 'ear') game.sound.buffer(card.word);
    await sleep(85);
  }
  placeHand();
}

/** Keep a few words waiting that the engine wants practised; new ones wait for the kiln. */
function feed(want = 3) {
  const formats = ['choose', 'choose-hard', 'gap', ...(night.ears ? ['listen'] : [])];
  let tries = 12;
  while (tries-- && night.gold.length < want && night.fresh.length < 3) {
    const t = game.turn(formats);
    if (!t) break;
    if (t.kind === 'meet') { night.fresh.push(t.word); continue; }
    if (night.gold.some((g) => g.word === t.word) || table?.hand.some((c) => c.gold && c.word === t.word)) continue;
    night.gold.push(t);
    if (table) {
      table.pile = table.pile.filter((w) => w !== t.word);
      const twin = table.hand.findIndex((c) => c.word === t.word && !table.picked.includes(c));
      if (twin >= 0) discard(table.hand.splice(twin, 1)[0]);
    }
  }
}

async function pick(card) {
  if (table.busy || !table.hand.includes(card)) return;
  const i = table.picked.indexOf(card);
  if (i >= 0) table.picked.splice(i, 1);
  else {
    if (table.picked.length >= table.max) return refuse(card, `${table.max} tiles at most.`);
    if (card.gold && table.picked.filter((c) => c.gold).length >= 2) return refuse(card, 'Two gold tiles at most in one hand.');
    table.picked.push(card);
    if (shelf.length) clearShelf();
  }
  bells.clack(i >= 0 ? 0.5 : 0.75, pan(card.at.x));
  placeHand();
  preview();
  if (i >= 0) return;
  if (card.how === 'hole') {
    const s = game.sentence(card.word);
    caption(sentence(s.gap, true), el('span', {}, s.en));
  } else {
    hint();
    if (table.boss === 'worn') return; // the voice would give the article away
    await game.say(card.word);
    if (card.how === 'ear' && !card.heard && cards.has(card)) { card.heard = true; stage.repaint(card.tile, 'f', faceOf(card)); }
    if (night.lustre.includes('schelp') && table?.picked.includes(card) && !table.busy && table.picked.at(-1) === card) {
      if (card.how === 'word') caption(sentence(card.word.simple.gap ?? [card.word.simple.nl]));
      game.say(card.word, 'simple');
    }
  }
}

function refuse(card, why) {
  stage.kick(card.tile, { rz: 3.4 });
  bells.tap();
  caption(why);
}

function caption(...kids) { $('caption').replaceChildren(...kids); }

function hint() {
  const n = table.picked.length;
  if (night.taught >= 3) return caption('');
  if (table.picked.at(-1)?.gold) return caption('Gold tiles are wild. If you can say what they mean, they fit any hand.');
  if (n === 0) return caption('Every tile belongs to one of these plates. Which ones go together? Tap them, surest first.');
  caption(n === 1 ? 'Find more of the same family, or lay just this one.' : 'Now tap the plate they belong to.');
}

function preview() {
  const n = table.picked.length;
  const t = $('tally');
  t.className = ''; t.style.fontSize = '';
  if (!n) return t.replaceChildren();
  const [name, chips, times] = rowsOf({ kind: 'family' })[n];
  t.replaceChildren(el('span', { className: 'n' }, name), el('span', { className: 'c' }, String(chips + table.picked.reduce((s, c) => s + worth(c.word), 0))), el('span', { className: 'x' }, '×'), el('span', { className: 't' }, String(times)));
}

function showTally(r, before) {
  const t = $('tally');
  if (!before || !t.querySelector('.t') || t.classList.contains('done')) {
    t.className = '';
    t.replaceChildren(el('span', { className: 'n' }), el('span', { className: 'c' }), el('span', { className: 'x' }, '×'), el('span', { className: 't' }));
  }
  t.classList.toggle('nil', !r.mult);
  const set = (c, v) => { const e = t.querySelector(c); if (e.textContent !== String(v)) { e.textContent = v; pop(e); } };
  set('.n', r.name); set('.c', r.chips); set('.t', r.mult);
}

/** Big wins are wider than a phone. */
function fit(t) {
  t.style.fontSize = '';
  const wide = [...t.children].reduce((n, e) => n + e.offsetWidth, 0) * 1.12;
  const room = (L.count?.width ?? L.w) - 24 * L.u;
  if (wide > room) t.style.fontSize = `${(parseFloat(getComputedStyle(t).fontSize) * room) / wide}px`;
}

function showScore(to = table.score, ms = 0) {
  const from = +$('have').textContent || 0;
  const t0 = performance.now();
  const step = () => {
    const k = ms ? Math.min(1, (performance.now() - t0) / (ms * pace * speed())) : 1;
    $('have').textContent = Math.round(from + (to - from) * (1 - (1 - k) ** 3));
    if (k < 1) { if (Math.random() < 0.4) bells.tick(k); requestAnimationFrame(step); }
  };
  step();
  $('goal').textContent = `of ${table.goal}`;
  $('gauge').firstChild.style.width = `${Math.min(100, (to / table.goal) * 100)}%`;
  $('left').textContent = `${table.hands} ${table.hands === 1 ? 'hand' : 'hands'} left`;
  $('swap').replaceChildren('Swap ', el('small', {}, `${table.swaps} left`));
}

// ---------------------------------------------------------------- laying a hand

async function lay(plate) {
  if (table.busy) return;
  const n = table.picked.length;
  if (!n) { bells.tap(); stage.kick(plate.thing, { rz: 3 }); return caption(el('b', {}, plate.nl), `: ${plate.en}. First tap the tiles that belong here.`); }
  if (n < plate.size[0] || n > plate.size[1]) {
    bells.tap(); stage.kick(plate.thing, { rz: 3 });
    return caption(el('b', {}, plate.nl), plate.size[0] === plate.size[1] ? ` takes exactly ${plate.size[0]} tiles: ${plate.en}.` : `: ${plate.en}.`);
  }
  table.busy = true;
  night.taught++;
  document.activeElement?.blur?.();
  game.sound.hush();
  const hand = table.picked;
  table.picked = [];
  table.hand = table.hand.filter((c) => !hand.includes(c));
  hand.forEach((c) => c.el.remove());
  shelf = hand;
  table.hands--;
  const first = table.first;
  table.first = false;
  caption('');
  placeHand(); showScore(); placeShelf();
  for (const p of table.plates) stage.dim(p.thing, p === plate ? 0 : 0.62);
  stage.move(plate.thing, { z: plate.thing.to.s * 0.35, rx: 0.12 });
  for (const c of table.hand) { stage.dim(c.tile, 0.45); }
  hand.forEach((c, i) => setTimeout(() => bells.clack(0.9, pan(c.at.x)), (190 + i * 55) * speed()));
  await sleep(480);
  const hurry = () => { pace = 0.4; };
  $('ui').addEventListener('pointerdown', hurry);

  const held = [];
  const opts = { lustre: night.lustre, first, missed: night.missed };
  const count = (extra = {}) => tally(lex, plate, held, { ...opts, ox: night.ox, ...extra });
  const wild = plate.kind === 'family' || plate.id === 'bont';
  let broken = false, folded = false, wrong = null, shown = null;
  for (const [i, card] of hand.entries()) {
    const p = card.at;
    let ok, times = 1;
    if (card.gold && wild) {
      const r = await nameIt(card, plate, held, opts);
      if (r.fold) { folded = true; report(card, false, { verdict: 'skip' }); wrong = { card, fold: true }; }
      ok = r.ok; times = r.times ?? 1;
      if (ok) { night.ox++; report(card, true, r); } else if (!r.fold) { report(card, false, r); wrong = { card, chosen: r.chosen, said: r.said }; }
      pace = 1;
      if (folded) { await turnOver(card, { quick: true }); game.say(card.word); break; }
    } else {
      stage.move(card.tile, { z: 24, y: p.y - 8 });
      await sleep(i ? 150 : 260);
      ok = holds(lex, plate, held, card.word, { lustre: night.lustre });
      if (plate.kind === 'family') report(card, ok, { family: true });
      if (card.gold) night.gold.push({ word: card.word, format: card.format, options: card.options });
    }
    await turnOver(card);
    if (!(card.gold && wild && ok && card.how !== 'ear')) game.say(card.word);
    if (!ok && night.lustre.includes('lijm') && !table.glued) {
      table.glued = true; ok = true; card.mended = true;
      bells.smash(); stage.shatter(card.tile, true); stage.sparkle(p.x, p.y, 40, { rim: p.s });
      await sleep(260); bells.gild();
      caption('The glue pot saves it. ', `${named(card.word)} means ${quote(card.word.en)}.`);
    }
    if (!ok) {
      broken = true;
      wrong ??= { card };
      await sleep(120);
      bells.smash(); stage.shatter(card.tile); stage.shake(5);
      card.broken = true;
      showTally(count({ broken: true }), true);
      await sleep(320);
      break;
    }
    held.push({ word: card.word, gold: card.gold && wild, times });
    const r = count();
    bells.ring(i + (times > 1 ? 2 : 0), pan(p.x));
    if (times > 1) { bells.gild(times > 2); stage.sparkle(p.x, p.y, 70, { speed: 200, rim: p.s }); fly(`×${times}`, p, true); }
    else fly(`+${worth(card.word)}`, p);
    if (r.sparks.at(-1)) {
      stage.arc(hand[i - 1].at, p); bells.spark();
      setTimeout(() => fly(`+${night.lustre.includes('spin') ? 3 : 1}`, { x: (hand[i - 1].at.x + p.x) / 2, y: p.y - 26, s: p.s }, true), 160);
      shown = [hand[i - 1].word, card.word];
    }
    showTally(r, i > 0 || !!$('tally').firstChild);
    await sleep(Math.max(320, 620 - i * 60));
  }

  // the opposite and rainbow plates prove something only when the whole hand is right
  if (plate.kind !== 'family' && !broken && held.length === plate.size[0] && plate.id !== 'de' && plate.id !== 'het') hand.forEach((c, i) => !held[i].gold && report(c, true, { pair: plate.id === 'tegendeel' }));
  const rest = hand.slice(held.length + (broken || folded ? 1 : 0));
  await Promise.all(rest.map((c, i) => sleep(i * 90).then(() => turnOver(c, { quick: true }))));
  if (broken || folded) for (const c of rest) if (c.gold && wild) night.gold.push({ word: c.word, format: c.format, options: c.options });

  const r = count({ broken });
  await sleep(180);
  const t = $('tally');
  showTally(r, true);
  t.classList.add('done');
  t.append(el('span', { className: 'is pop' }, r.mult ? `= ${r.total}` : '0'));
  fit(t);
  const size = Math.min(1, r.total / table.goal);
  if (!broken || r.total) bells.slam(size);
  if (!broken) { stage.shake(1.5 + size * 4.5); for (const c of hand.slice(0, held.length)) { stage.kick(c.tile, { z: 260 }); if (size > 0.45) stage.sparkle(c.at.x, c.at.y, 24, { speed: 220, rim: c.at.s }); } }
  table.score += r.total;
  showScore(table.score, 520);
  explain({ plate, wrong, broken, folded, held, shown });
  $('ui').removeEventListener('pointerdown', hurry);
  pace = 1;
  for (const c of hand) if (!c.gold) table.used.push(c.word);
  for (const p of table.plates) stage.dim(p.thing, 0);
  stage.move(plate.thing, { z: 0, rx: 0 });
  await sleep(broken ? 1500 : 900); // the world holds still while it sinks in
  if (table.score >= table.goal || !table.hands || !table.hand.length) { await sleep(900); return table.over(); }
  for (const c of table.hand) stage.dim(c.tile, 0);
  await refill();
  table.busy = false;
  placeHand();
}

/** Tell the engine, and remember the tile for the wall. */
function report(card, right, { family = false, pair = false, ms, verdict } = {}) {
  const { word } = card;
  const format = family ? (card.how === 'ear' ? 'listen' : 'choose') : pair ? 'choose-hard' : card.format ?? 'choose';
  // a wrong plate can be bad luck with the families: bring the word back, but don't call it forgotten
  game.answer(word, right, { format, busy: family && !right, ms, verdict });
  const old = night.wall.get(word.id);
  const state = right ? (old && old.state !== 'whole' ? 'mended' : 'whole') : 'broken';
  if (!(old?.state === 'mended' && right)) night.wall.set(word.id, { word, state });
  if (!right && !family) night.missed.add(word.id);
  if (!right) game.setting('missed', [...night.missed].slice(-200));
}

function explain({ plate, wrong, broken, folded, held, shown }) {
  if (wrong) {
    const { card, chosen, said } = wrong;
    const w = card.word;
    const means = [el('mark', {}, named(w)), ` means ${quote(w.en)}`];
    if (chosen || said || folded) {
      const s = game.sentence(w) ?? { gap: [w.simple.nl], en: w.simple.en };
      const slip = chosen && card.format === 'gap' ? `${named(chosen)} is ${quote(chosen.en)}. ` : chosen ? `${quote(chosen.en)} would be ${named(chosen)}. ` : '';
      caption(el('span', { className: folded ? '' : 'bad' }, slip, ...means, '.'), sentence(s.gap), el('span', {}, s.en));
      return;
    }
    const home = FAMILIES[lex.home.get(w.id)];
    if (plate.kind === 'family') caption(el('span', { className: 'bad' }, ...means, home ? `. That goes with ${home.nl}. ` : '. ', el('i', {}, FAMILIES[plate.id].jest(w.en))));
    else if (plate.id === 'tegendeel') caption(el('span', { className: 'bad' }, ...means, `, and that is not the opposite of ${quote(held[0]?.word.en)}.`));
    else if (plate.id === 'bont') caption(el('span', { className: 'bad' }, ...means, `. ${home?.nl ?? 'That family'} was on the table already.`));
    else caption(el('span', { className: 'bad' }, 'It is ', el('mark', {}, named(w)), '.'));
    return;
  }
  if (shown) return caption(el('mark', {}, named(shown[0])), ` ${quote(shown[0].en)} and `, el('mark', {}, named(shown[1])), ` ${quote(shown[1].en)} are ${lex.opposites(...shown) ? 'opposites' : 'close in meaning'}: a spark.`);
  caption(night.taught < 3 && held.length === 1 ? 'One tile pays little. Look for two or three that belong together.' : '');
}

/** The light falls on a gold tile. Say what it means, and it fits anywhere. */
function nameIt(card, plate, held, opts) {
  return new Promise((resolve) => {
    window.wp.current = { id: card.word.id, answer: card.format === 'gap' ? card.word.word : card.word.en }; // for the test player
    const panel = $('panel');
    const began = performance.now();
    const blind = night.lustre.includes('mot') ? 4 : BLIND;
    const worthNow = held.length ? tally(lex, plate, held, { ...opts, ox: night.ox }).total : 0;
    const then = (times) => tally(lex, plate, [...held, { word: card.word, gold: true, times }], { ...opts, ox: night.ox + 1 }).total;
    const s = card.format === 'gap' ? game.sentence(card.word) : null;
    bells.soft(true);
    bells.spark();
    for (const c of table.hand) stage.move(c.tile, { y: L.h + 200 });
    $('hand').hidden = true; $('swap').hidden = true; caption('');
    stage.move(card.tile, { z: card.at.s, y: card.at.y - 4, rx: -0.1 }, { stiff: 160, damp: 15 });
    stage.sparkle(card.at.x, card.at.y, 26, { speed: 90, rim: card.at.s });
    if (card.how === 'ear') game.say(card.word);
    let keys = null;
    const done = (r) => {
      removeEventListener('keydown', onKey);
      panel.hidden = true; panel.replaceChildren();
      $('hand').hidden = false; $('swap').hidden = false;
      bells.soft(false);
      placeHand();
      resolve({ ms: performance.now() - began, ...r });
    };
    const onKey = (e) => {
      if (e.target.tagName === 'INPUT') return;
      const b = keys?.[+e.key - 1];
      if (b) { e.preventDefault(); b.click(); }
    };
    addEventListener('keydown', onKey);
    const ask = s ? 'Which word is missing?' : card.how === 'ear' ? 'What do you hear?' : `What does ${named(card.word)} mean?`;
    const title = () => (s || card.how === 'ear' ? ask : el('span', {}, 'What does ', el('mark', {}, named(card.word)), ' mean?'));
    const head = () => [el('h2', {}, title()), s && el('p', {}, sentence(s.gap, true)), s && el('p', {}, s.en),
      card.how === 'ear' && el('button', { type: 'button', className: 'quiet', onclick: () => game.say(card.word) }, 'Hear it again')];
    const fold = () => el('button', { type: 'button', className: 'quiet', onclick: () => done({ fold: true, ok: false }) }, worthNow ? `No idea. Stop here and keep ${worthNow}` : 'No idea. Show me');

    const safe = el('button', { type: 'button', className: 'glazed', onclick: () => four() }, 'Pick from four', el('small', {}, `1 in 4 by luck · pays ×${NAMED} → ${then(NAMED)}`));
    const bold = el('button', { type: 'button', className: 'glazed', onclick: () => type() }, 'Say it yourself', el('small', {}, `no help · pays ×${blind} → ${then(blind)}`));
    panel.replaceChildren(...head().filter(Boolean), el('div', { className: 'bets' }, safe, bold), fold());
    panel.hidden = false;
    keys = [safe, bold];

    function four() {
      bells.tap();
      const show = (w) => (s ? w.word : w.en);
      const buttons = card.options.map((o) => el('button', { type: 'button', className: 'glazed' }, show(o)));
      card.options.forEach((o, i) => {
        buttons[i].onclick = async () => {
          buttons.forEach((b) => { b.onclick = null; });
          const ok = o.id === card.word.id;
          buttons.forEach((b, j) => b.classList.add(card.options[j].id === card.word.id ? 'right' : j === i ? 'wrong' : 'rest'));
          bells.tap();
          await sleep(ok ? 240 : 620);
          done({ ok, times: NAMED, chosen: ok ? null : o });
        };
      });
      panel.replaceChildren(...head().filter(Boolean), el('div', { className: 'four' }, ...buttons), fold());
      keys = buttons;
    }
    function type() {
      bells.tap();
      const input = el('input', { id: 'typed', type: 'text', autocomplete: 'off', autocapitalize: 'off', spellcheck: false, enterKeyHint: 'done', placeholder: s ? 'in Dutch' : 'in English' });
      input.setAttribute('aria-label', ask);
      const note = el('p', {});
      const form = el('form', {}, input, el('button', { type: 'submit', className: 'glazed' }, 'Lay it'));
      form.onsubmit = async (e) => {
        e.preventDefault();
        const said = input.value.trim();
        if (!said) return;
        const v = game.check(card.word, said, s ? 'nl' : 'en');
        if (v === 'twin') { note.textContent = 'True, that means the same. But another word is meant here.'; input.select(); return; }
        const inForm = s && s.gap.filter((_, i) => i % 2).some((g) => g.toLowerCase() === said.toLowerCase());
        const ok = inForm || ['right', 'near', 'article'].includes(v);
        done({ ok, times: blind, verdict: ok && v === 'wrong' ? 'right' : v, said: ok ? null : said });
      };
      panel.replaceChildren(...head().filter(Boolean), form, note, fold());
      keys = null;
      input.focus();
    }
  });
}

async function swap() {
  if (table.busy || !table.swaps || !table.picked.length) return;
  table.busy = true;
  table.swaps--;
  if (shelf.length) clearShelf();
  const out = table.picked;
  table.picked = [];
  table.hand = table.hand.filter((c) => !out.includes(c));
  out.forEach((c) => { c.el.remove(); if (c.gold) night.gold.push({ word: c.word, format: c.format, options: c.options }); else table.used.push(c.word); });
  shelf = out;
  placeShelf(); placeHand(); showScore(); $('tally').replaceChildren();
  caption('Look before they go.');
  await sleep(200);
  await Promise.all(out.map((c, i) => sleep(i * 80).then(() => turnOver(c, { quick: true }))));
  await refill();
  table.busy = false;
  placeHand();
}

// ---------------------------------------------------------------- a table

function rules() {
  const beginner = game.level === 0 && game.familiar().length < 60;
  if (beginner) return { beginner, size: 5, max: 3, count: 3, each: 4, goals: [220, 420, 650, 850] };
  const k = [0.85, 0.85, 1, 1.15][game.level ?? 1];
  return { beginner, size: 7, max: 5, count: 4, each: 7, goals: [800, 1700, 2800, 4200].map((g) => Math.round((g * k) / 50) * 50) };
}

function specials(index, last, boss) {
  if (boss === 'worn') return ['de', 'het'];
  if (night.beginner) return index > 0 ? ['tegendeel'] : [];
  if (index === 0 && !night.returning) return [];
  return index === 1 && !night.returning ? ['tegendeel'] : ['tegendeel', 'bont'];
}

function bossFor() {
  const can = [night.ears && 'ear', !night.beginner && 'worn', !night.beginner && 'hole'].filter(Boolean);
  if (!can.length) return null;
  const n = game.setting('bosses') ?? 0;
  game.setting('bosses', n + 1);
  return can[n % can.length];
}

function playTable(index) {
  return new Promise((resolve) => {
    const cfg = night.cfg;
    const last = index === cfg.goals.length - 1;
    const boss = last ? bossFor() : null;
    let extra = specials(index, last, boss);
    const known = game.familiar();
    const pool = cfg.beginner ? [...new Set([...known, ...lex.cousins()])] : known;
    feed();
    const golds = night.gold.map((g) => g.word);
    let d;
    const size = boss === 'ear' ? Math.min(6, cfg.size) : cfg.size;
    for (let i = 0; i < 25; i++) {
      d = deal(lex, { gold: golds, pool, count: cfg.count, each: cfg.each, pairs: extra.includes('tegendeel') ? 2 : 0, nouns: boss === 'worn' ? 5 : 0, last: night.families, seen: night.shown });
      const n = {};
      for (const w of d.words.slice(0, size - 1)) n[lex.home.get(w.id)] = (n[lex.home.get(w.id)] ?? 0) + 1;
      if (Math.max(...Object.values(n)) >= (cfg.beginner ? 2 : 3)) break;
    }
    if (!d.words.some((a) => d.words.some((b) => lex.opposites(a, b)))) extra = extra.filter((x) => x !== 'tegendeel');
    night.families = d.families;
    $('ui').dataset.scene = 'play';
    table = {
      index, boss, size, max: cfg.max, goal: cfg.goals[night.won], /* the stakes rise only when you win */ score: 0, hands: 3, swaps: 3, hand: [], picked: [], pile: d.words, used: [], busy: true, first: true, glued: false, over: null,
      plates: [...d.families.map((id) => ({ kind: 'family', id, ...FAMILIES[id], size: [1, cfg.max] })), ...extra.map((id) => ({ kind: 'special', id, ...SPECIALS[id], size: [SPECIALS[id].size[0], Math.min(SPECIALS[id].size[1], cfg.max)] }))],
    };
    relayout();
    const at = L.plate(table.plates.length);
    $('plates').replaceChildren(); $('hand').replaceChildren(); $('tally').replaceChildren();
    table.plates.forEach((p, i) => {
      p.thing = stage.plate(paint.plate(p.id), { x: at[i].x, y: -160, z: 160, s: at[i].s, rz: 1.5 });
      stage.move(p.thing, { z: 0, rz: 0 }, { stiff: 130, damp: 16 });
      p.el = el('button', { type: 'button', className: 'plate', onclick: () => lay(p) }, el('kbd', {}, 'ASDFGH'[i]), el('span', {}, el('b', {}, p.nl), el('small', {}, p.en)));
      p.el.setAttribute('aria-label', `Lay the hand on ${p.nl}: ${p.en}`);
      spot(p.el, at[i]);
      p.el.classList.toggle('beside', !!at[i].beside);
      $('plates').append(p.el);
      setTimeout(() => stage.move(p.thing, at[i], { stiff: 130, damp: 15 }), i * 90 * speed());
      setTimeout(() => bells.clack(0.7, pan(at[i].x)), (i * 90 + 260) * speed());
    });
    $('have').textContent = '0';
    $('where').replaceChildren(`Table ${index + 1} of ${cfg.goals.length}`, ...(boss ? [' ', el('b', {}, BOSSES[boss].nl)] : []));
    showScore(0);
    table.over = async () => {
      const won = table.score >= table.goal;
      await clearTable(won);
      resolve(won);
    };
    (async () => {
      await sleep(500);
      if (boss) { caption(el('b', {}, BOSSES[boss].nl), `. ${BOSSES[boss].does}`); bells.carillon([0, -5, 0], 0.5); await sleep(700); }
      await refill();
      table.busy = false;
      placeHand();
      if (!boss) hint();
    })();
  });
}

async function clearTable(won) {
  if (won) {
    bells.carillon(); pop($('have'));
    for (const p of table.plates) stage.sparkle(p.thing.to.x, p.thing.to.y, 30, { speed: 240 });
    $('tally').className = ''; $('tally').style.fontSize = ''; $('tally').replaceChildren(el('span', { className: 't pop' }, 'Table won'));
  } else { bells.carillon([7, 3, 0], 0.32); $('tally').className = ''; $('tally').style.fontSize = ''; $('tally').replaceChildren(el('span', { className: 'n pop' }, `The house wins by ${table.goal - table.score}`)); }
  await sleep(1500);
  caption('');
  $('hand').replaceChildren(); $('plates').replaceChildren(); $('tally').replaceChildren();
  const { plates } = table;
  const left = table.hand;
  for (const c of left) if (c.gold) night.gold.unshift({ word: c.word, format: c.format, options: c.options });
  const all = [...left, ...shelf];
  shelf = [];
  table = null;
  all.forEach((c, i) => stage.move(c.tile, { x: L.w * (0.3 + Math.random() * 0.4), y: L.h + 200, z: 60, rz: Math.random() * 3 - 1.5 }, { stiff: 60 + i * 6, damp: 14 }));
  plates.forEach((p) => stage.move(p.thing, { y: -200 }, { stiff: 70, damp: 14 }));
  await sleep(420);
  $('ui').dataset.scene = 'between';
  relayout();
  setTimeout(() => { all.forEach(discard); plates.forEach((p) => stage.drop(p.thing)); }, 300);
}

// ---------------------------------------------------------------- between tables

const cover = (...kids) => $('cover').replaceChildren(...kids);
const at = (top, ...kids) => { const d = el('div', { className: 'at' }, ...kids); d.style.top = `${top}px`; return d; };
const tap = (label, className = 'glazed') => { const b = el('button', { type: 'button', className }, label); return [b, new Promise((r) => { b.onclick = r; })]; };

/** New tiles come out of the kiln: meet the word, wonder, turn it over. */
async function kiln(words) {
  bells.soft(true);
  for (const [i, word] of words.entries()) {
    const s = L.wide ? 250 * L.u : 210 * L.u;
    const place = () => (L.low ? { x: L.w * 0.31, y: L.h * 0.54 } : { x: L.mid, y: L.h * (L.wide ? 0.32 : 0.29) });
    const pos = { ...place(), s };
    const card = { word, gold: false, how: 'word', variant: i, family: lex.home.get(word.id), keep: true };
    card.tile = stage.tile(paint.front(word, { variant: i, value: word.level }), null, { ...pos, y: L.h + 260, rz: 0.6 });
    cards.add(card);
    relayout.extra = () => stage.move(card.tile, place());
    bells.kiln();
    const glow = { v: 2.4 };
    stage.heat(card.tile, glow.v);
    stage.move(card.tile, { ...pos, rz: lean(), z: 30 }, { stiff: 90, damp: 13 });
    const cool = setInterval(() => { glow.v *= 0.9; if (glow.v < 0.02) { glow.v = 0; clearInterval(cool); } stage.heat(card.tile, glow.v); }, 45);
    const beside = (...kids) => {
      const d = at(L.low ? L.h * 0.27 : pos.y + s * 0.5 + (L.wide ? 34 : 26) * L.u, ...kids);
      if (L.low) d.style.left = `${L.w * 0.42}px`;
      return d;
    };
    const line = word.simple.gap ?? [word.simple.nl];
    const [turn, turned] = tap('Turn it over');
    const again = el('button', { type: 'button', className: 'quiet', onclick: () => game.say(word) }, 'Hear it again');
    cover(at(L.wide ? L.h * 0.035 : 46, el('p', {}, i ? `Fresh from the kiln, ${i + 1} of ${words.length}` : `Fresh from the kiln: ${words.length} new ${words.length === 1 ? 'word' : 'words'} for your deck`)),
      beside(el('div', { className: 'facts' }, sentence(line)), turn, again));
    setTimeout(async () => { if (await game.say(word)) await sleep(250); if (turn.isConnected) game.say(word, 'simple'); }, 420 * speed());
    await turned;
    game.sound.hush();
    await turnOver(card, { at: { z: 20 } });
    bells.ring(i * 2);
    stage.sparkle(pos.x, pos.y, 40, { rim: pos.s });
    const [take, taken] = tap('Into the deck');
    const why = word.literal ? `Literally: ${word.literal}.` : word.hook;
    cover(at(L.wide ? L.h * 0.035 : 46, el('p', {}, el('i', {}, word.def))),
      beside(el('div', { className: 'facts' }, sentence(line), el('span', { className: 'en' }, word.simple.en), why && el('span', { className: 'hook' }, why), word.trap && el('span', { className: 'hook' }, word.trap)), take, again));
    game.say(word);
    await taken;
    game.met(word);
    game.sound.hush();
    bells.slide();
    stage.move(card.tile, { x: L.w + 260, y: L.h * 0.5, rz: 0.7 }, { stiff: 80, damp: 15 });
    setTimeout(() => discard(card), 600);
  }
  relayout.extra = null;
  cover();
  bells.soft(false);
}

function lustreTile(id, p) {
  const face = paint.lustre(id);
  const mask = document.createElement('canvas');
  mask.width = mask.height = 256;
  const c = mask.getContext('2d');
  c.drawImage(paint.picture(id, 256, true), 36, 36, 184, 184);
  c.globalCompositeOperation = 'source-in'; c.fillStyle = 'rgb(0,200,190)'; c.fillRect(0, 0, 256, 256);
  c.globalCompositeOperation = 'destination-over'; c.fillStyle = 'rgb(0,120,0)'; c.fillRect(0, 0, 256, 256);
  return stage.tile(face, null, { mask, kind: 'black', ...p });
}

async function chooseLustre() {
  const left = Object.keys(LUSTRE).filter((k) => !night.lustre.includes(k) && (k !== 'lijm' || night.lustre.length < 2)
    && (k !== 'slak' || night.missed.size > 2) && (k !== 'vissen' || !night.beginner));
  const offer = shuffle(left).slice(0, 3);
  const place = () => (L.wide ? offer.map((_, i) => ({ x: L.mid + (i - 1) * 290 * L.u, y: L.h * (L.low ? 0.47 : 0.42), s: (L.low ? 170 : 200) * L.u })) : offer.map((_, i) => ({ x: 92 * L.u, y: L.h * 0.26 + i * 168 * L.u, s: 128 * L.u })));
  const tiles = offer.map((id, i) => lustreTile(id, { ...place()[i], y: -200, z: 200, rz: 1 }));
  return new Promise((resolve) => {
    const draw = () => {
      const spots = place();
      cover(at(L.h * (L.wide ? 0.07 : 0.05), el('h2', {}, 'Take one tile of gold lustre'), el('p', {}, 'It bends a rule for the rest of the night.')), ...offer.map((id, i) => {
        const p = spots[i];
        stage.move(tiles[i], { ...p, z: 0, rz: lean() }, { stiff: 120, damp: 14 });
        const b = el('button', { type: 'button', className: `pick${L.wide ? '' : ' beside'}`, onclick: () => take(i) }, el('b', {}, LUSTRE[id].nl), el('span', {}, LUSTRE[id].does));
        if (L.wide) { b.style.cssText = `left:${p.x - 130 * L.u}px;top:${p.y - p.s / 2}px;width:${260 * L.u}px;padding-top:${p.s + 18}px`; } else b.style.cssText = `left:${p.x - p.s / 2}px;top:${p.y - p.s / 2}px;width:${L.w - 44}px;height:${p.s}px;padding-left:${p.s + 16}px`;
        b.onpointerenter = () => stage.move(tiles[i], { rx: -0.22, ry: 0.2, z: 30 });
        b.onpointerleave = () => stage.move(tiles[i], { rx: 0, ry: 0, z: 0 });
        return b;
      }));
    };
    draw();
    offer.forEach((_, i) => setTimeout(() => bells.clack(1.2, i - 1), (250 + i * 80) * speed()));
    relayout.extra = draw;
    const keys = (e) => { if (offer[+e.key - 1]) take(+e.key - 1); };
    addEventListener('keydown', keys);
    async function take(i) {
      removeEventListener('keydown', keys);
      relayout.extra = null;
      cover();
      bells.gild(true);
      stage.sparkle(tiles[i].now.x, tiles[i].now.y, 70, { speed: 260 });
      night.lustre.push(offer[i]);
      night.lustreTiles.push(tiles[i]);
      tiles.forEach((t, j) => { if (j !== i) { stage.move(t, { y: L.h + 300 }, { stiff: 60, damp: 14 }); setTimeout(() => stage.drop(t), 800); } });
      placeLustre();
      await sleep(500);
      resolve();
    }
  });
}

function placeLustre() {
  const p = L.lustre(night.lustre.length);
  $('lustre').replaceChildren(...night.lustre.map((id, i) => {
    stage.move(night.lustreTiles[i], { ...p[i], z: 0, rx: 0, ry: 0 }, { stiff: 110, damp: 15 });
    const b = el('button', { type: 'button', className: 'lus', title: LUSTRE[id].does, onclick: () => { bells.tap(); stage.kick(night.lustreTiles[i], { rz: 3 }); caption(el('b', {}, LUSTRE[id].nl), `. ${LUSTRE[id].does}`); } });
    b.setAttribute('aria-label', `${LUSTRE[id].nl}: ${LUSTRE[id].does}`);
    spot(b, p[i]);
    return b;
  }));
}

// ---------------------------------------------------------------- the night

async function door() {
  $('ui').dataset.scene = 'door';
  const letters = ['WOORD', 'POKER'].flatMap((word, r) => [...word].map((l, i) => ({ l, r, i })));
  const place = ({ r, i }) => (L.wide ? { x: L.mid + (i - 2) * (L.low ? 100 : 158) * L.u, y: (L.low ? 70 + r * 101 : 142 + r * 160) * L.u, s: (L.low ? 93 : 146) * L.u } : { x: L.mid + (i - 2) * 73 * L.u, y: L.h * 0.14 + r * 75 * L.u, s: 68 * L.u });
  letters.forEach((t, k) => {
    const p = place(t);
    t.tile = stage.tile(paint.letter(t.l, k % 4), paint.lustre(['spin', 'os', 'schelp', 'slak', 'kroon', 'mot', 'lijm', 'vissen', 'haan', 'spin'][k]), { ...p, y: p.y - 60, z: 700 + Math.random() * 200, rz: Math.random() * 2 - 1, rx: Math.random() - 0.5 });
    t.tile.to = { ...t.tile.now };
    setTimeout(() => { stage.move(t.tile, { ...p, z: 0, rz: lean(), rx: 0 }, { stiff: 95, damp: 11.5 }); }, (60 + k * 70) * speed());
  });
  const first = game.level === null;
  const back = !first && game.familiar().length;
  const pokes = () => letters.map((t) => {
    const p = place(t);
    stage.move(t.tile, p);
    const b = el('button', { type: 'button', className: 'card', tabIndex: -1, ariaHidden: true, onclick: () => { game.sound.unlock(); t.up = !t.up; stage.kick(t.tile, { z: 700 }); stage.move(t.tile, { ry: t.up ? Math.PI : 0 }, { stiff: 160, damp: 15 }); bells.clack(1, pan(p.x)); setTimeout(() => bells.ring(t.i + t.r * 5, pan(p.x)), 120); } });
    spot(b, p);
    return b;
  });
  const choice = await new Promise((resolve) => {
    const draw = () => {
      const chip = (label, v) => el('button', { type: 'button', className: 'chip', onclick: () => resolve(v) }, el('span', {}, label));
      const y = L.low ? 234 * L.u : L.wide ? 408 * L.u : L.h * 0.35;
      cover(...pokes(), at(y,
        el('p', { className: 'pitch' }, 'Every tile is a Dutch word that hides its family. Know the word, and you know what it goes with.'),
        el('h1', {}, first ? 'How much Dutch do you bring to the table?' : 'The table is open.'),
        el('div', { className: 'chips' }, ...(first ? [chip('None', 0), chip('A little', 1), chip('Some', 2), chip('A lot', 3)] : [chip('Sit down', 'go')])),
        !first && el('button', { type: 'button', className: 'quiet', onclick: () => resolve('again') }, 'Change how much Dutch I know')));
    };
    draw();
    relayout.extra = draw;
  });
  game.sound.unlock();
  if (choice === 'again') { game.level = null; relayout.extra = null; letters.forEach((t) => stage.drop(t.tile)); return door(); }
  if (typeof choice === 'number') game.setLevel(choice);
  relayout.extra = null;
  cover();
  bells.clack(1.4); bells.play(); bells.carillon([0, 7, 12], 0.09);
  letters.forEach((t, k) => { stage.move(t.tile, { ry: Math.PI, z: 90 }, { stiff: 160, damp: 16 }); setTimeout(() => stage.move(t.tile, { x: L.w * 1.2, y: L.h * 0.2, z: 100 }, { stiff: 50, damp: 12 }), (160 + k * 28) * speed()); });
  setTimeout(() => letters.forEach((t) => stage.drop(t.tile)), 1300);
  await sleep(480);
  return back;
}

async function sit(returning) {
  const cfg = { ...rules(), ...window.__rules }; // __rules and __fast: for the test player
  game.begin(cfg.beginner ? { minutes: 5, maxNew: 6 } : { minutes: 5, maxNew: 4, due: 14 });
  const probe = game.words.find((w) => w.audio);
  night = {
    cfg, beginner: cfg.beginner, returning, gold: [], fresh: [], lustre: [], lustreTiles: [], ox: 0, won: 0, families: [],
    missed: new Set(game.setting('missed') ?? []), shown: new Map(), wall: new Map(), taught: returning ? 3 : 0,
    ears: !muted() && !!(probe && (await Promise.race([game.sound.buffer(probe), sleep(2500)]))),
  };
  for (let i = 0; i < cfg.goals.length; i++) {
    const won = await playTable(i);
    if (won) night.won++;
    if (i === cfg.goals.length - 1) break;
    if (won) await chooseLustre();
    if (night.fresh.length) await kiln(night.fresh.splice(0, 3));
    else if (!won) await sleep(300);
  }
  await morning();
}

/** The end: tonight's words as a tiled wall, cracks mended with gold, and the podcast itself. */
async function morning() {
  $('ui').dataset.scene = 'morning';
  $('lustre').replaceChildren();
  night.lustreTiles.forEach((t) => { stage.move(t, { y: -200 }); setTimeout(() => stage.drop(t), 900); });
  const order = { whole: 0, mended: 1, broken: 2 };
  const words = [...night.wall.values()].sort((a, b) => order[a.state] - order[b.state]);
  const show = words.slice(0, L.wide ? 40 : 30);
  const grid = () => {
    if (L.low) { // the wall on the left, the words beside it
      const cols = Math.max(4, Math.ceil(Math.sqrt(show.length * 1.75)));
      const rows = Math.ceil(show.length / cols);
      const s = Math.min((L.w * 0.6) / cols, (L.h * 0.9) / rows, 128 * L.u);
      return show.map((_, i) => ({ x: L.w * 0.33 + ((i % cols) - (Math.min(cols, show.length) - 1) / 2) * s, y: L.h / 2 + (Math.floor(i / cols) - (rows - 1) / 2) * s, s: s * 0.975, end: 0 }));
    }
    const cols = L.wide ? Math.min(10, Math.max(5, Math.ceil(show.length / 3))) : Math.min(6, Math.max(4, Math.ceil(show.length / 4)));
    const rows = Math.ceil(show.length / cols);
    const s = Math.min(((L.wide ? 0.8 : 0.93) * L.w) / cols, (L.h * (L.wide ? 0.47 : 0.4)) / rows, 128 * L.u);
    return show.map((_, i) => ({ x: L.mid + ((i % cols) - (Math.min(cols, show.length) - 1) / 2) * s, y: L.h * (L.wide ? 0.115 : 0.155) + (Math.floor(i / cols) + 0.5) * s, s: s * 0.975, end: L.h * (L.wide ? 0.115 : 0.155) + rows * s }));
  };
  bells.carillon([12, 7, 3, 0], 0.3);
  const spots = grid();
  const tiles = show.map(({ word, state }, i) => {
    const truth = paint.back(word, lex.home.get(word.id), { variant: i % 4 });
    const t = stage.tile(paint.blank('plain', i % 4), truth, { x: L.w * Math.random(), y: L.h + 200, z: 200, s: spots[i].s, rz: Math.random() * 3 });
    t.state = state;
    return t;
  });
  const n = (s) => words.filter((w) => w.state === s).length;
  const all = game.stats();
  const lines = game.payoff(2);
  const say = [
    n('whole') && `${n('whole')} whole`, n('mended') && `${n('mended')} mended with gold: wrong first, then right`, n('broken') && `${n('broken')} still in pieces, they come back`,
  ].filter(Boolean).join(' · ');
  const title = night.won === night.cfg.goals.length ? 'You broke the bank.' : night.won ? `You took ${night.won} of ${night.cfg.goals.length} tables.` : 'The house won tonight. The words are yours.';
  await new Promise((resolve) => {
    let at2 = 0; // which podcast line
    let stageOf = 0; // 0 listen, 1 Dutch, 2 English
    const draw = () => {
      const g = grid();
      tiles.forEach((t, i) => stage.move(t, { ...g[i], z: 0, rz: 0 }, { stiff: 100, damp: 15 }));
      const w = lines[at2];
      const go = el('button', { type: 'button', className: 'glazed', onclick: resolve }, 'Another night');
      let box;
      if (w) {
        const hear = async () => { b.disabled = true; await game.say(w, 'clip'); b.disabled = false; if (!stageOf) { stageOf = 1; draw(); } };
        const b = el('button', { type: 'button', className: stageOf ? 'quiet' : 'glazed', onclick: hear }, stageOf ? 'Hear it again' : 'Hear it in the podcast');
        box = el('div', { className: 'facts' }, stageOf ? sentence(w.clip.gap ?? [w.clip.text]) : el('p', {}, 'One of tonight’s words, from a real Dutch podcast: ', el('mark', {}, named(w))),
          stageOf === 2 && el('span', { className: 'en' }, w.clip.en), b,
          stageOf === 1 && el('button', { type: 'button', className: 'quiet', onclick: () => { stageOf = 2; draw(); } }, 'And in English?'),
          stageOf === 2 && at2 < lines.length - 1 && el('button', { type: 'button', className: 'quiet', onclick: () => { at2++; stageOf = 0; draw(); } }, 'One more line'));
      }
      const parts = [box, (!w || stageOf) && el('p', { className: 'hook' }, `You have proved ${all.remembered} of this episode’s ${all.total} words so far.`), (!w || stageOf) && go].filter(Boolean);
      if (L.low) {
        const side = at(L.h * 0.13, el('h2', {}, title), el('p', {}, say), ...parts);
        side.style.left = `${L.w * 0.655}px`;
        return cover(side);
      }
      cover(at(L.wide ? L.h * 0.03 : 42, el('h2', {}, title)), at(g.at(-1).end + 14 * L.u, el('p', {}, say), ...parts));
    };
    if (!show.length) return resolve();
    tiles.forEach((t, i) => {
      setTimeout(() => { stage.move(t, { ...spots[i], z: 0, rz: 0, ry: Math.PI }, { stiff: 95, damp: 14 }); setTimeout(() => { bells.clack(0.55, pan(spots[i].x)); if (t.state !== 'whole') stage.shatter(t, t.state === 'mended'); }, 420 * speed()); }, i * 65 * speed());
    });
    setTimeout(() => { draw(); relayout.extra = draw; }, (show.length * 65 + 500) * speed());
  });
  relayout.extra = null;
  cover();
  game.sound.hush();
  tiles.forEach((t) => { stage.move(t, { y: L.h + 300, rz: Math.random() * 2 - 1 }, { stiff: 50, damp: 12 }); setTimeout(() => stage.drop(t), 1000); });
  await sleep(400);
}

// ---------------------------------------------------------------- always there

const muted = () => !!game.setting('mute');
function setMute(on) {
  game.setting('mute', on);
  $('mute').setAttribute('aria-pressed', on);
  $('mute').textContent = on ? 'sound off' : 'sound';
  const set = () => { game.sound.ctx; game.sound.master.gain.value = on ? 0 : 1; };
  if (game.sound.context) set(); else addEventListener('pointerdown', set, { once: true });
}

function payTable() {
  if (document.querySelector('.sheet')) return document.querySelector('.sheet').remove();
  const row = (a, b, c) => el('tr', {}, el('td', {}, a), el('td', {}, b), el('td', {}, c));
  const max = table?.max ?? 5;
  const s = el('section', { className: 'sheet' }, el('table', {}, el('tbody', {},
    ...[2, 3, 4, 5].filter((n) => n <= max).map((n) => row(rowsOf({ kind: 'family' })[n][0], `${n} tiles of one family`, `${rowsOf({ kind: 'family' })[n].slice(1).join(' × ')}`)),
    row('Tegendeel', 'two opposites', '50 × 6'), max > 3 && row('Bont', 'four different families', '30 × 3'),
    row('Vonk', 'neighbours close in meaning', '+1 times'), row('Goud', 'a gold tile you can name fits anywhere', `×${NAMED} or ×${BLIND}`),
    row('Gebroken', 'a tile that doesn’t belong: the rest is lost', 'chips × 1'))),
    el('p', {}, 'Every dot on a tile is ten chips. Tiles score in the order you tap them.'),
    el('button', { type: 'button', className: 'glazed', onclick: () => s.remove() }, 'Back to the table'));
  $('ui').append(s);
  s.querySelector('button').focus();
}

addEventListener('keydown', (e) => {
  if (e.target.tagName === 'INPUT' || e.ctrlKey || e.metaKey || e.altKey) return;
  const k = e.key.toLowerCase();
  if (k === 'escape') return document.querySelector('.sheet')?.remove();
  if (k === 'm') return $('mute').click();
  if (k === 'enter' && document.activeElement?.tagName !== 'BUTTON') return document.querySelector('#cover .glazed, #cover .chip')?.click();
  if (!table || table.busy || !$('panel').hidden) return;
  if (table.hand[+k - 1]) return pick(table.hand[+k - 1]);
  const p = table.plates['asdfgh'.indexOf(k)];
  if (p && k.length === 1) return lay(p);
  if (k === 'x') swap();
});

async function main() {
  window.wp = { get table() { return table; }, get night() { return night; }, get lex() { return lex; }, get stage() { return stage; } }; // for the test player
  const fonts = Promise.all([document.fonts.load(`40px ${paint.DUTCH}`), document.fonts.load(`italic 40px ${paint.DUTCH}`)]).catch(() => {});
  [game] = await Promise.all([open({ game: 'woordpoker' }), Promise.race([fonts, sleep(2500)])]);
  lex = new Lexicon(game);
  bells = new Bells(game.sound);
  L = layout();
  stage = new Stage($('table'), { calm });
  $('swap').onclick = swap;
  $('pays').onclick = payTable;
  $('mute').onclick = () => setMute(!muted());
  setMute(muted());
  relayout();
  let wait;
  addEventListener('resize', () => { if (document.activeElement?.tagName === 'INPUT') return; clearTimeout(wait); wait = setTimeout(relayout, 120); });
  document.addEventListener('visibilitychange', () => { if (game.sound.context) document.hidden ? game.sound.ctx.suspend() : game.sound.ctx.resume(); stage.wake(); });
  let returning = await door();
  for (;;) { await sit(returning); returning = true; }
}
main();
