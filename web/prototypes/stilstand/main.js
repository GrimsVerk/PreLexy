// Stilstand: the game. Which words are asked (dealing), the frozen moments, checking three pins at
// a time, and the end. Picture: stage.js, scene.js, people.js. Text: story.js. Noise: sound.js.
import { open } from './engine/index.js';
import { Stage, THREE, clamp } from './stage.js';
import { World, THINGS, idOf } from './scene.js';
import { Noise, EVENTS } from './sound.js';
import { WORDS, THING, SUSPECTS, QUESTIONS, VIEWS, INKS, MOMENT, lookAt } from './story.js';

const $ = (s) => document.querySelector(s);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const root = document.documentElement;
const panel = $('#panel');
const air = $('#air');
const wires = $('#wires');
const canvas = $('#stage');
const EAR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5zM15 9.2a4 4 0 0 1 0 5.6M17.6 6.8a7.5 7.5 0 0 1 0 10.4"/></svg>';
const WAVE = '<svg class="wave" viewBox="0 0 86 24" aria-label="a spoken word"><path d="M3 11v2M11 8v8M19 4v16M27 9v6M35 2v20M43 6v12M51 9v6M59 3v18M67 8v8M75 5v14M83 11v2"/></svg>';

function el(html) {
  const t = document.createElement('template');
  t.innerHTML = html.trim();
  return t.content.firstElementChild;
}
const safe = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const nl = (w) => (w.article ? `<i>${w.article}</i> ${safe(w.word)}` : safe(w.word));
const plainNl = (w) => (w.article ? `${w.article} ${w.word}` : w.word);
const starred = (s, f = (x) => `<b>${x}</b>`) => safe(s).replace(/\*(.+?)\*/g, (_, x) => f(x));
const cap = (s) => s[0].toUpperCase() + s.slice(1);

let game, stage, world, noise;
let act = 0; // which frozen moment we are in
let deal = null; // the three tags on the table
let selected = null;
let busy = true; // time is moving or being checked: no pinning
let chosen = 0;
let hush = false;

// the picture, only drawn when something changed --------------------------------------------------
const cam = { from: null, to: null, p: 1, ms: 1 };
let clock = null; // { from, to, ms, p, ease, done, sound }
let idle = 0; // drifting on the title screen
let dirtyTime = true;
let dirty = true;
let last = 0;
const inset = { bottom: 0, top: 62 };
/** A wide but low window: the scene may use the strip between the clock and the buttons too. */
const headroom = () => { inset.top = innerHeight < 600 && innerWidth > 760 ? 4 : 62; };

function setInk(t) {
  const [, ink, paper, night = false] = INKS.findLast(([from]) => t >= from);
  if (setInk.now === ink) return;
  setInk.now = ink;
  root.style.setProperty('--ink', ink);
  root.style.setProperty('--paper', paper);
  root.classList.toggle('night', night);
  const u = stage.post.uniforms;
  const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
  u.ink.value.set(...rgb(ink));
  u.paper.value.set(...rgb(paper));
  u.night.value = night ? 1 : 0;
}

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(50, now - last);
  last = now;
  if (clock) {
    const c = clock;
    c.p = Math.min(1, c.p + dt / c.ms);
    const t = c.from + (c.to - c.from) * c.ease(c.p);
    if (c.sound && t > c.at) for (const [e, f] of EVENTS) if (e > c.at && e <= t) f(noise);
    c.at = t;
    world.set(t);
    setInk(t);
    dirtyTime = true;
    if (c.p === 1) { clock = null; c.done(); }
  }
  if (cam.p < 1) {
    cam.p = Math.min(1, cam.p + dt / cam.ms);
    const e = 1 - (1 - cam.p) ** 3;
    for (const k of ['u', 'v', 'd']) stage.view[k] = cam.from[k] + (cam.to[k] - cam.from[k]) * e;
    dirty = true;
  }
  if (idle && !calm.matches) {
    idle += dt;
    stage.view.u = Math.sin(idle / 5200) * 0.4;
    stage.view.v = 0.4 + Math.sin(idle / 7100) * 0.1;
    dirty = true;
  }
  if (Math.abs(stage.inset.bottom - inset.bottom) > 0.5) {
    stage.inset.bottom += (inset.bottom - stage.inset.bottom) * Math.min(1, dt / 90);
    if (Math.abs(stage.inset.bottom - inset.bottom) <= 0.5) stage.inset.bottom = inset.bottom;
    dirty = true;
  }
  const u = stage.post.uniforms;
  if (u.hints.value[0] && !calm.matches) { const n = Math.floor(now / 160) / 6; if (n !== u.now.value) { u.now.value = n; dirty = true; } }
  if (u.chosen.value !== chosen) { u.chosen.value = chosen; dirty = true; }
  if (dirty || dirtyTime) {
    stage.place();
    stage.render(dirtyTime);
    hang();
    dirty = dirtyTime = false;
  }
}

/** Let world time run from here to `to`. */
function run(to, ms, { ease = (p) => p, sound = true } = {}) {
  return new Promise((done) => { clock = { from: world.t, to, ms, p: 0, at: world.t, ease, done, sound: sound && to > world.t }; });
}

function goTo(view, ms = 900) {
  idle = 0;
  Object.assign(cam, { from: { ...stage.view }, to: view, p: 0, ms: calm.matches ? 1 : ms });
}
const wide = (i) => { const [u, v, d] = VIEWS[stage.portrait ? 'tall' : 'wide'][i]; return { u, v, d }; };
const closeTo = (name, d = stage.portrait ? 8 : 6.8) => stage.standFor(world.anchor[name](), d);

/** One second of world time bursts loose, then stops dead. */
async function burst(to) {
  noise.thaw();
  await run(to, 1750, { ease: (p) => 1 - (1 - p) ** 1.7 });
  noise.freeze(Math.max(0, Math.round(to)));
  drawClock();
}

// words hanging in the air ------------------------------------------------------------------------
let floats = []; // { el, at: () => Vector3, kind, w, h }

function float(node, at, kind) {
  air.append(node);
  const f = { el: node, at, kind, x: 0, y: 0 };
  size(f);
  floats.push(f);
  dirty = true;
  return f;
}
/** Measure it, and shrink the box to its longest line. */
function size(f) {
  if (f.kind === 'said') {
    f.el.style.width = '';
    const r = document.createRange();
    r.selectNodeContents(f.el.lastElementChild.offsetWidth ? f.el.lastElementChild : f.el.children[1]);
    f.el.style.width = `${Math.ceil(Math.max(r.getBoundingClientRect().width, 44)) + 25}px`;
  }
  f.w = f.el.offsetWidth;
  f.h = f.el.offsetHeight;
  dirty = true;
}
function dropFloat(f) { f?.el.remove(); floats = floats.filter((x) => x !== f); dirty = true; }
function clearAir() { floats.forEach((f) => f.el.remove()); floats = []; dirty = true; }

function hang() {
  const W = stage.w;
  const top = inset.top + 4;
  const eave = stage.project(new THREE.Vector3(stage.view.u * 4, 2.9, 1)).y;
  const bottom = stage.h - inset.bottom - ($('#look').textContent ? 52 : 12);
  for (const f of floats) {
    const p = (f.p = stage.project(f.at()));
    f.x = p.x - f.w / 2;
    f.y = p.y - f.h - (f.kind === 'flag' ? 16 : stage.portrait ? 40 : 52);
    // shouts hang in front of the roof when there is one in view, so they don't cover faces
    if (f.kind === 'said' && eave - f.h - 6 > top) f.y = Math.min(f.y, eave - f.h - 6);
  }
  // but never in front of a fish on that roof
  const fish = stage.project(world.anchor.vis());
  const room = 620 / stage.view.d;
  const dodge = (f) => {
    if (f.kind !== 'said' || world.dark || Math.abs(f.y + f.h / 2 - fish.y) > f.h / 2 + room || Math.abs(f.x + f.w / 2 - fish.x) > f.w / 2 + room * 1.5) return;
    const left = fish.x - room * 1.5 - f.w;
    if (left > 4) f.x = left; else if (!stage.portrait) f.y = fish.y + room;
  };
  const fit = (f) => {
    f.y = clamp(f.y, top, Math.max(top, bottom - f.h));
    const corner = f.y < 58; // beside the clock and the buttons
    f.x = clamp(f.x, corner ? 74 : 8, Math.max(8, W - f.w - (corner ? 172 : 8)));
  };
  floats.forEach((f) => { dodge(f); fit(f); });
  // in a low window the shouts stand in a column beside the house, where they hide nothing
  const low = top < 20;
  if (low) { let y = top; for (const f of floats) if (f.kind === 'said') { f.x = 74; f.y = y; y += f.h + 7; } }
  for (let n = 0; n < 40; n++)
    for (let i = 0; i < floats.length; i++)
      for (let j = i + 1; j < floats.length; j++) {
        const a = floats[i], b = floats[j];
        const ox = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x) + 8;
        const oy = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y) + 7;
        if (ox <= 0 || oy <= 0) continue;
        if (low && (a.kind === 'said' || b.kind === 'said')) { if (a.kind !== b.kind) (a.kind === 'said' ? b : a).x += ox; continue; }
        if (ox < oy) { const s = (a.x + a.w / 2 < b.x + b.w / 2 ? -1 : 1) * ox * 0.5; a.x += s; b.x -= s; }
        else { const [hi, lo] = a.y + a.h / 2 < b.y + b.h / 2 ? [a, b] : [b, a]; hi.y -= oy * 0.85; lo.y += oy * 0.15; } // rather up, away from the faces
        fit(a); fit(b);
      }
  let d = '';
  for (const f of floats) {
    f.el.style.transform = `translate(${Math.round(f.x)}px, ${Math.round(f.y)}px)`;
    const p = f.p;
    if (p.x < -40 || p.x > W + 40 || p.y > stage.h - inset.bottom + 30) continue;
    const sx = clamp(p.x, f.x + 12, f.x + f.w - 12);
    const below = p.y > f.y + f.h / 2;
    const sy = below ? f.y + f.h - 1 : f.y + 1;
    if (Math.hypot(p.x - sx, p.y - sy) > 8) d += `M${sx.toFixed(1)} ${sy.toFixed(1)}L${p.x.toFixed(1)} ${(p.y - (below ? 6 : -6)).toFixed(1)}`;
  }
  wires.innerHTML = d ? `<path class="halo" d="${d}"/><path d="${d}"/>` : '';
}

const look = (text = '') => { if ($('#look').textContent !== text) { $('#look').textContent = text; dirty = true; } };

function show(node) {
  panel.replaceChildren(node);
  panel.hidden = false;
  panel.scrollTop = 0;
  measure();
}
function hidePanel() { panel.hidden = true; measure(); }
function measure() {
  const h = panel.hidden ? 0 : panel.offsetHeight;
  inset.bottom = h;
  stage.inset.top = inset.top;
  root.style.setProperty('--panel', `${h}px`);
  dirty = true;
}

/** Wait for a click on one of the buttons in this node. */
const press = (node, selector) => new Promise((done) => {
  node.addEventListener('click', function f(e) {
    const b = e.target.closest(selector);
    if (!b || b.disabled) return;
    node.removeEventListener('click', f);
    done(b);
  });
});

function drawClock() {
  const t = world?.t ?? 0;
  const seen = [Math.min(0, -1.3), Math.max(0, act)];
  const ang = (s) => ((s + 4) / 10) * Math.PI * 2 - Math.PI / 2;
  const at = (s, r) => `${(Math.cos(ang(s)) * r).toFixed(1)} ${(Math.sin(ang(s)) * r).toFixed(1)}`;
  const a = Math.max(-4, drawClock.all ? -4 : seen[0]), b = drawClock.all ? t : Math.max(seen[1], t);
  const large = b - a > 5 ? 1 : 0;
  const ticks = Array.from({ length: 10 }, (_, i) => `M${at(i - 4, 45)}L${at(i - 4, 36)}`).join('');
  const past = b - a > 9.99 ? '<circle class="past" r="27"/>' : `<path class="past" d="M0 0L${at(a, 27)}A27 27 0 ${large} 1 ${at(b, 27)}Z"/>`;
  $('#clock').innerHTML = `<circle class="rim" r="46"/>${past}<path class="ticks" d="${ticks}"/><path class="hand halo" d="M0 0L${at(t, 33)}"/><path class="hand" d="M0 0L${at(t, 35)}"/>`;
}

// sound -------------------------------------------------------------------------------------------
/** Speak from the place in the room where the voice is. */
function say(word, kind = 'word', from = null, o = {}) {
  let out = null;
  if (from && game.sound.ctx.createStereoPanner) {
    out = game.sound.ctx.createStereoPanner();
    out.pan.value = clamp((stage.project(world.anchor[from]()).x / stage.w) * 2 - 1, -0.7, 0.7);
    out.connect(game.sound.voice);
  }
  return game.say(word, kind, { out, ...o }).catch(() => false);
}
function setMute(on) {
  hush = on;
  root.classList.toggle('muted', on);
  game.setting('mute', on);
  if (game.sound.context) game.sound.master.gain.value = on ? 0 : 1;
}
async function wake() {
  await game.sound.unlock();
  game.sound.master.gain.value = hush ? 0 : 1;
  noise.start();
}

// dealing -----------------------------------------------------------------------------------------
const NEW = { 0: [3, 2, 2, 2, 2], 1: [2, 2, 1, 2, 1], 2: [1, 2, 1, 2, 1], 3: [1, 1, 1, 2, 1] };
let today; // { used: Map(id -> {act, missed, isNew, back}), claims }

/**
 * Three tags for this moment. New words near the player's level, known ones that need practice,
 * and one word from earlier this sitting, by ear only.
 */
function dealTags(i) {
  const level = game.level ?? 0;
  const spare = WORDS.filter((s) => s.acts.includes(i) && game.byId.has(s.id));
  const hand = [];
  const clashes = (s) => hand.some((t) => {
    const a = game.byId.get(s.id), b = game.byId.get(t.id);
    return s.on.some((x) => t.on.includes(x)) || a.clash.includes(b.id) || a.apart.includes(b.id) || b.apart.includes(a.id) || a.en === b.en;
  });
  const take = (list, n, more = {}, crowd = true) => {
    for (const s of list) {
      if (n <= 0 || hand.length >= 3) break;
      if (hand.includes(s) || clashes(s) || (crowd && hand.some((t) => t.by === s.by && !t.back && !more.back))) continue;
      hand.push({ ...s, ...more });
      n--;
    }
  };
  const state = (s) => game.state(game.byId.get(s.id));
  const fresh = spare.filter((s) => !today.used.has(s.id));
  const target = Math.min(level + 1, 4);
  const worth = (s) => (s.key ?? 0) * 0.55 - 1.5 * Math.abs(game.byId.get(s.id).level - target) + Math.random() * 0.8;
  const byWorth = (list) => list.map((s) => [worth(s), s]).sort((a, b) => b[0] - a[0]).map(([, s]) => s);
  const unknown = byWorth(fresh.filter((s) => !state(s)));
  const need = (s) => { const st = state(s); return (st.due <= Date.now() ? 1 : 0) + (st.guess ? 0 : 0.5) + (1 - game.chance(game.byId.get(s.id))) + (s.key ?? 0) * 0.12 + Math.random() * 0.3; };
  const known = fresh.filter(state).map((s) => [need(s), s]).sort((a, b) => b[0] - a[0]).map(([, s]) => s);
  const back = spare.filter((s) => { const u = today.used.get(s.id); return u && u.act < i && !u.back; })
    .sort((a, b) => (today.used.get(b.id).isNew - today.used.get(a.id).isNew) || today.used.get(a.id).act - today.used.get(b.id).act);
  if (i > 0) take(back.filter((s) => today.used.get(s.id).isNew), 1, { back: true });
  take(unknown, NEW[level][i], { isNew: true });
  take(known, 3);
  take(unknown, 3, { isNew: true });
  take(unknown, 3, { isNew: true }, false);
  take(back, 3, { back: true });
  take(known, 3, {}, false);
  let ears = 0;
  return hand.sort(() => Math.random() - 0.5).map((s) => {
    const word = game.byId.get(s.id);
    // a word you know comes by ear: the sound has to be enough
    const ear = Boolean(s.back || (!s.isNew && ears < 2 && (level >= 2 || game.strength(word) >= 2)));
    if (ear) ears++;
    return { ...s, word, ear, pin: null, missed: false, helped: false, isNew: Boolean(s.isNew), back: Boolean(s.back) };
  });
}

// one frozen moment -------------------------------------------------------------------------------
const BLANK = '<span class="blank"></span>\u2060';
const spoken = (t) => (t.ear && !t.open ? starred(t.nl, () => BLANK) : starred(t.nl));
const brief = (t) => `… ${t.ear && !t.open ? BLANK : starred(t.nl.match(/\*.+?\*/)[0])} …`;
const NAMES = { oma: 'Oma', joost: 'Joost', wil: 'Wil', sam: 'Sam', henk: 'Henk' };

/** Dutch the player has met before, inside this line: those words are clues too. */
function knownIn(t) {
  const words = t.nl.replace(/\*.+?\*/g, ' ').toLowerCase().match(/[a-zà-ÿ]+/g) ?? [];
  const mine = deal.map((d) => d.id);
  return game.words.filter((w) => !mine.includes(w.id) && words.includes(w.word) && game.strength(w) >= 1).slice(0, 4);
}

function drawDeal(note) {
  const node = el(`<section class="deal" aria-label="Three tags">
    ${deal.map((t, i) => `<button class="tag ${t.locked ? 'done' : ''}" data-i="${i}" aria-pressed="${selected === t}">
      <span class="nl ${t.word.word.length > 11 ? 'xlong' : t.word.word.length > 9 ? 'long' : ''}" lang="nl">${t.ear && !t.open ? WAVE : nl(t.word)}</span><small>${t.locked ? safe(t.word.en) : t.pin ? `on ${safe(THING[t.pin].name)}` : t.back ? 'heard before' : 'pin me'}</small></button>`).join('')}
    <div class="clue"></div>
    <div class="side"><button class="big" id="let"><span lang="nl">Laat los</span><small>let time go</small></button><button class="plain" id="help">A hint</button></div>
  </section>`);
  const clue = node.querySelector('.clue');
  const ready = deal.every((t) => t.pin);
  const go = node.querySelector('#let');
  go.disabled = !ready || busy;
  go.classList.toggle('ready', ready && !busy);
  node.querySelector('#help').disabled = busy;
  if (note) clue.innerHTML = `<p>${note}</p>`;
  else if (selected) {
    const w = selected.word;
    if (selected.ear && !selected.open) clue.innerHTML = `<button class="ear" aria-label="Hear it again">${EAR}</button><p>${selected.back ? 'You pinned this word a moment ago. Now by ear alone.' : 'You have met this one. The sound has to be enough.'}</p>`;
    else {
      const s = w.simple;
      const line = s.gap ? s.gap.map((g, i) => (i % 2 ? `<b>${safe(g)}</b>` : safe(g))).join('') : safe(s.nl);
      clue.innerHTML = `<button class="ear" data-kind="simple" aria-label="Hear this sentence">${EAR}</button><p><small>The same word, somewhere else:</small><br><span lang="nl">${line}</span></p>`;
    }
  } else if (ready) clue.innerHTML = '<p>Three pins. Time only moves if all three are right.</p>';
  else clue.innerHTML = `<p>${deal.some((t) => t.pin) ? 'Next tag. Tap it, then tap its place in the scene.' : act ? 'One second later. Three new tags. Drag to look around.' : 'Tap a tag, then tap the person or thing it belongs to. The shouting holds the clues.'}</p>`;
  clue.querySelector('.ear')?.addEventListener('click', (e) => say(selected.word, e.currentTarget.dataset.kind ?? 'word', null));
  go.addEventListener('click', () => letGo());
  node.querySelector('#help').addEventListener('click', hint);
  node.querySelectorAll('.tag').forEach((b) => dragTag(b, deal[+b.dataset.i]));
  show(node);
  canvas.classList.toggle('pinning', Boolean(selected));
  // while a tag is chosen, taps go through the shouts; give the tap that pinned it time to end
  const through = () => air.querySelectorAll('.said').forEach((s) => (s.style.pointerEvents = selected ? 'none' : ''));
  if (selected) through(); else setTimeout(through, 350);
}

function select(t) {
  if (busy || t.locked) return;
  selected = selected === t ? null : t;
  light();
  setHints(selected?.few);
  noise.lift();
  if (selected) {
    if (selected.ear && (hush || game.sound.ctx.state !== 'running')) openEar(selected);
    say(selected.word, 'word', selected.by).then((heard) => { if (heard === false && selected?.ear && !hush) openEar(selected, true); });
  }
  look();
  drawDeal();
}
/** The shout that goes with the chosen tag stands out; on a phone only that one is written in full. */
const light = () => deal.forEach((d) => { if (d.line) { d.line.el.classList.toggle('lit', d === selected); size(d.line); } });

/** No sound? Then the word has to be readable. */
function openEar(t, redraw) {
  if (t.open) return;
  t.open = true;
  if (t.line) { t.line.el.lastElementChild.innerHTML = spoken(t); t.line.el.children[1].innerHTML = brief(t); size(t.line); }
  if (redraw) drawDeal();
}

function setHints(names) {
  stage.post.uniforms.hints.value = [0, 1, 2, 3].map((i) => (names?.[i] ? idOf[names[i]] : 0));
  stage.post.uniforms.focus.value = names ? 1 : 0;
  dirty = true;
}
/** Narrow it down to four places. Costs nothing but the word then counts as an easier answer. */
function hint() {
  if (busy) return;
  const t = selected ?? deal.find((d) => !d.pin && !d.locked) ?? deal.find((d) => !d.locked);
  if (!t) return;
  if (selected !== t) select(t);
  t.helped = true;
  if (t.ear) openEar(t);
  const others = inSight().filter((n) => !t.on.includes(n) && !['stoel', 'fiets', 'plank'].includes(n)).sort(() => Math.random() - 0.5).slice(0, 3);
  t.few ??= [t.on[0], ...others];
  setHints(t.few);
  drawDeal();
  look('It is one of these four.');
  const at = t.few.map((n) => stage.project(world.anchor[n]()));
  if (at.some((p) => p.x < 0 || p.x > stage.w)) goTo(wide(act), 600);
}

function inSight() {
  return THINGS.filter((n) => THING[n] && visible(n)).filter((n) => { const p = stage.project(world.anchor[n]()); return p.x > 0 && p.x < stage.w && p.y > 30 && p.y < stage.h - inset.bottom; });
}
/** Some things only exist for part of the ten seconds. */
function visible(n) {
  const t = world.t;
  if (n === 'bliksem') return t > 0.9 && t < 2.28;
  if (n === 'maan') return world.dark;
  if (n === 'stof') return t > -0.5 && t < 2.6;
  if (n === 'post') return t > 3.1;
  if (n === 'gat') return t > -0.5;
  return true;
}

function pin(name) {
  if (busy || !selected || !name) return;
  const t = selected;
  t.pin = name;
  dropFloat(t.flag);
  const node = el(`<span class="flag" lang="nl">${t.ear && !t.open ? '▸ ···' : safe(plainNl(t.word))}</span>`);
  t.flag = float(node, world.anchor[name], 'flag');
  noise.pin();
  selected = null;
  light();
  setHints(null);
  look(lookAt(name, act));
  drawDeal();
}

const COUNT = ['None of these three is right.', 'One of these three is right.', 'Two of these three are right.'];
const MASS = new Set(['stof', 'post', 'stroom', 'verwarming']);
/** What a wrong pin claims, taken literally. */
function claim(t) {
  const who = THING[t.pin].name, { pos, en } = t.word;
  const w = `“${safe(t.word.word)}”`;
  if (pos === 'NOUN') return `You just called ${who} ${MASS.has(t.id) ? '' : /^[aeiou]/.test(en) ? 'an ' : 'a '}<b>${safe(en)}</b> (${w}).`;
  if (pos === 'VERB') return `You claim that ${who} was busy trying <b>${safe(en)}</b> (${w}).`;
  return `You claim that ${who} is <b>${safe(en)}</b> (${w}).`;
}

let settle; // resolves when all three are right
async function letGo() {
  if (busy || !deal.every((t) => t.pin)) return;
  busy = true;
  selected = null;
  chosen = 0;
  setHints(null);
  look();
  drawDeal('Is that so …');
  noise.thaw();
  for (let i = 0; i < 3; i++) { noise.tick(i); deal[i].flag.el.style.outline = '3px solid var(--bg)'; await wait(300); }
  const wrong = deal.filter((t) => !t.on.includes(t.pin));
  deal.tries = (deal.tries ?? 0) + 1;
  if (!wrong.length) return settle();
  // time tries, and cannot
  const t0 = world.t;
  noise.refuse();
  if (!calm.matches) { await run(t0 + 0.16, 130, { sound: false }); await run(t0, 260, { sound: false }); } else await wait(300);
  noise.freeze(act, false);
  for (const t of wrong) {
    if (!t.missed && !t.isNew) game.answer(t.word, false, { format: t.ear ? 'listen' : 'choose-hard' });
    t.missed = true;
  }
  deal.forEach((t) => (t.flag.el.style.outline = ''));
  let note = `${COUNT[3 - wrong.length]} Time refuses to move. Move a tag, or take a hint.`;
  if (deal.tries >= 2) {
    // from the second time on, the wrong ones fall off and say what they would have meant
    note = `${COUNT[3 - wrong.length]} ${claim(wrong[0])}`;
    for (const t of wrong) {
      const f = t.flag;
      t.flag = null;
      floats = floats.filter((x) => x !== f);
      f.el.classList.add('fall');
      f.el.style.transform = `translate(${f.x}px, ${stage.h}px) rotate(${Math.random() * 50 - 25}deg)`;
      setTimeout(() => f.el.remove(), 1000);
      if (t.ear) openEar(t);
      if (deal.tries >= 3) t.few = [t.on[0]];
      t.helped = true;
      t.pin = null;
    }
    if (deal.tries >= 3) note += ' Take the hint: it shows you the place.';
  }
  busy = false;
  drawDeal(note);
}

async function freezeAt(i) {
  act = i;
  deal = dealTags(i);
  deal.tries = 0;
  selected = null;
  clearAir();
  goTo(wide(i), 1100);
  drawClock();
  for (const t of deal) {
    if (t.back) continue; // no clue: you know this one
    const node = el(`<button class="said" lang="nl"><small>${NAMES[t.by]}</small><span class="brief">${brief(t)}</span><span class="full">${spoken(t)}</span></button>`);
    node.addEventListener('click', () => {
      if (busy) return;
      select(t);
      const old = knownIn(t);
      if (old.length) look(old.map((w) => `${w.word} = ${w.en}`).join('  ·  '));
    });
    t.line = float(node, () => world.anchor[t.by]().add(new THREE.Vector3(0, 0.45, 0)), 'said');
  }
  busy = false;
  drawDeal();
  await new Promise((r) => (settle = r));
  // right: each tag locks with its voice and its meaning
  look();
  for (let k = 0; k < 3; k++) {
    const t = deal[k];
    t.locked = true;
    t.open = true;
    noise.lock(k);
    record(t);
    drawDeal(k ? undefined : 'All three. Listen.');
    t.flag.el.innerHTML = `${safe(plainNl(t.word))} = ${safe(t.word.en)}`;
    t.flag.w = t.flag.el.offsetWidth;
    dirty = true;
    dropFloat(t.line);
    await Promise.all([say(t.word, 'word', t.pin), wait(850)]);
  }
  await wait(250);
  clearAir();
  hidePanel();
  goTo(wide(i + 1), 1500);
  await burst(i + 1);
  await wait(500);
  for (const t of deal.filter((x) => x.isNew || x.missed)) await teach(t);
}

function record(t) {
  const format = t.ear ? 'listen' : t.helped ? 'choose' : 'choose-hard';
  if (t.isNew) { game.met(t.word); if (!t.missed) game.answer(t.word, true, { format }); }
  else if (!t.missed) game.answer(t.word, true, { format });
  const u = today.used.get(t.id);
  today.used.set(t.id, { act, story: t, word: t.word, isNew: u?.isNew ?? t.isNew, back: t.back, missed: t.missed || u?.missed });
}

/** The world is quiet now. Word, sound, sentence, meaning, hook. */
async function teach(t) {
  const w = t.word;
  const place = visible(t.on[0]) ? t.on[0] : t.by;
  goTo(closeTo(place), 800);
  chosen = visible(t.on[0]) ? idOf[t.on[0]] : 0;
  stage.post.uniforms.focus.value = chosen ? 1 : 0;
  const more = w.hook ?? (w.literal ? `Literally: ${w.literal}.` : w.def);
  const node = el(`<section class="lesson">
    <div><p class="word" lang="nl">${nl(w)}</p><p class="en">${safe(w.en)}</p></div>
    <div><p class="line" lang="nl">${starred(t.nl)}</p><p>${safe(t.en)}</p><p class="hook">${safe(more)}${w.trap && game.level > 0 ? ` ${safe(w.trap)}` : ''}</p></div>
    <div class="stack"><button class="ear" aria-label="Hear it again">${EAR}</button><button class="big">Go on</button></div></section>`);
  show(node);
  let gone = false;
  const next = press(node, '.big').then(() => { gone = true; });
  node.querySelector('.ear').addEventListener('click', () => say(w));
  node.querySelector('.big').focus({ preventScroll: true });
  wait(350).then(() => gone || say(w)).then(() => wait(450)).then(() => gone || say(w, 'simple'));
  await next;
  game.sound.hush();
  chosen = 0;
  stage.post.uniforms.focus.value = 0;
}

// the end -----------------------------------------------------------------------------------------
/** The logbook got wet: put four of today's words back into what was said. */
async function report() {
  const all = [...today.used.values()];
  const list = all.filter((u) => (u.story.nl.match(/\*/g) ?? []).length === 2)
    .sort((a, b) => (b.missed ? 2 : 0) + (b.isNew ? 1 : 0) - (a.missed ? 2 : 0) - (a.isNew ? 1 : 0) || a.act - b.act).slice(0, 4).sort((a, b) => a.act - b.act);
  for (const [n, u] of list.entries()) {
    const others = all.filter((o) => o !== u && !u.word.clash.includes(o.word.id) && o.word.en !== u.word.en)
      .sort((a, b) => (b.word.pos === u.word.pos) - (a.word.pos === u.word.pos) || Math.random() - 0.5).slice(0, 3);
    const options = [u, ...others].sort(() => Math.random() - 0.5);
    goTo(closeTo(visible(u.story.on[0]) ? u.story.on[0] : u.story.by, stage.portrait ? 10 : 8.5), 900);
    const node = el(`<section class="report"><p>${n ? '' : 'The logbook got wet. Which word was here? '}${NAMES[u.story.by]} said (${n + 1} of ${list.length}):</p>
      <p class="line" lang="nl">${starred(u.story.nl, () => '<span class="blank"></span>')}</p>
      <div class="choices" lang="nl">${options.map((o) => `<button class="plain" data-id="${o.word.id}">${safe(plainNl(o.word))}</button>`).join('')}</div></section>`);
    show(node);
    const t0 = performance.now();
    const b = await press(node, '.choices .plain');
    const ok = b.dataset.id === u.word.id;
    game.answer(u.word, ok, { format: 'gap', ms: performance.now() - t0 });
    ok ? noise.lock(n % 3) : noise.refuse();
    node.querySelectorAll('.choices .plain').forEach((x) => { x.disabled = true; if (x.dataset.id === u.word.id) x.classList.add('right'); else if (x === b) x.classList.add('wrong'); });
    node.querySelector('.line').innerHTML = starred(u.story.nl);
    const said = game.byId.get(b.dataset.id);
    node.querySelector('.choices').after(el(`<p style="margin-top:9px">${ok ? '' : `“${safe(said.word)}” is ${safe(said.en)}. It was <b>${safe(plainNl(u.word))}</b>, ${safe(u.word.en)}. `}${safe(u.story.en)}</p>`));
    measure();
    await say(u.word);
    if (ok) await wait(1100);
    else { const go = el('<button class="big" style="margin-top:9px">Go on</button>'); node.append(go); measure(); go.focus(); await press(node, '.big'); }
  }
}

async function accuse(round) {
  goTo(wide(5), 1000);
  const first = round === 0;
  const q = QUESTIONS[(round - 1 + QUESTIONS.length) % QUESTIONS.length];
  const list = first ? SUSPECTS : [...q.options].sort(() => Math.random() - 0.5);
  const node = el(`<section><h2>${first ? 'The lights are back, and everybody points at somebody else. Who did it?' : q.ask}</h2>
    <div class="suspects">${list.map((s, i) => `<button data-i="${i}" lang="nl">${s.who ? `<b>${THING[s.who].name}</b>` : ''}<span>${safe(s.nl)}</span></button>`).join('')}</div><p class="after" style="margin-top:8px">${first ? 'Six stories. One of them has an edge.' : 'Read, then choose.'}</p></section>`);
  show(node);
  node.addEventListener('pointerover', (e) => { const b = e.target.closest('.suspects button'); chosen = b && first ? idOf[list[+b.dataset.i].who] : 0; });
  for (;;) {
    const b = await press(node, '.suspects button:not(.out)');
    const s = list[+b.dataset.i];
    chosen = 0;
    if (s.guilty || s.right) {
      noise.bong();
      look();
      node.querySelector('.after').innerHTML = `<b>${safe(s.en)}</b> ${first ? 'And yet the cake was never cut.' : safe(q.done)}`;
      measure();
      await wait(2600);
      return;
    }
    noise.refuse();
    b.classList.add('out');
    node.querySelector('.after').textContent = `${s.en} ${first ? 'That holds. Somebody else, then.' : 'No.'}`;
    measure();
  }
}

/** All ten seconds, with every word of today at its moment. */
async function replay() {
  clearAir();
  look();
  hidePanel();
  $('#when').textContent = 'Everything, from the start';
  drawClock.all = true;
  noise.thaw();
  await run(-4, 900, { sound: false });
  drawClock();
  const path = [[-4, 'knife', 0], [-1.7, 'henk', 8.5], [-0.7, 'vis', 10], [0.4, null, 0], [0.95, 'accu', 8], [2.3, null, 3], [3.1, 'vis', 9.5], [3.52, 'joost', 7.5], [3.95, 'oma', 6.5], [4.6, null, 5]];
  const spot = (n) => (n[1] === 'knife' ? { u: -0.27, v: 0.17, d: stage.portrait ? 7.6 : 6 } : n[1] ? { ...stage.standFor(world.anchor[n[1]](), n[2] * (stage.portrait ? 1.12 : 1)) } : wide(n[2]));
  goTo(spot(path[0]), 500);
  await wait(650);
  const words = [...today.used.values()].map((u) => ({ t: MOMENT[u.word.id] ?? u.act + 0.2, u })).sort((a, b) => a.t - b.t);
  const stops = [...words.map((w) => ({ t: w.t, u: w.u })), ...path.slice(1).map((p) => ({ t: p[0], p })), { t: -2.45 }, { t: -1.98 }, { t: 6 }].sort((a, b) => a.t - b.t);
  for (const s of stops) {
    if (s.t > world.t) await run(s.t, (s.t - world.t) * (world.t >= -2.45 && s.t <= -1.98 ? 3200 : 1050)); // slowly now: this is where it happens
    if (s.p) goTo(spot(s.p), 520);
    if (s.u) {
      const w = s.u.word;
      $('#caption').innerHTML = `<span lang="nl">${nl(w)}</span><small>${safe(w.en)}</small>`;
      // time crawls while the word is spoken
      const end = Math.min(world.t + 0.07, 6);
      await Promise.all([run(end, 760), say(w, 'word', visible(s.u.story.on[0]) ? s.u.story.on[0] : null, { duck: false }), wait(720)]);
    }
    drawClock();
    if (!s.u) $('#caption').textContent = '';
  }
  $('#caption').textContent = '';
  noise.freeze(5);
}

async function ending() {
  goTo(wide(5), 1600);
  const clips = game.payoff(2);
  const stats = game.stats();
  const words = [...today.used.values()].map((u) => u.word);
  const node = el(`<section class="end"><div>
      <h2>${clips.length ? 'Outside, time never stopped. A real voice, with a word you now know:' : 'Time runs again.'}</h2>
      <div class="play"></div>
      <div class="row"><button class="big" id="again">Another round<small>the same seconds, other words</small></button><button class="plain" id="orbit">Look around</button></div>
    </div><div><p>Dutch you got hold of today. In all, ${stats.remembered} of ${stats.total} words, and the key word in ${stats.clips} podcast lines.</p>
      <ul>${words.map((w) => `<li><b lang="nl">${safe(plainNl(w))}</b> ${safe(w.en)}</li>`).join('')}</ul></div></section>`);
  const play = node.querySelector('.play');
  let stop = false;
  const clip = async (i) => {
    const w = clips[i];
    if (!w) return;
    const c = w.clip;
    play.innerHTML = `<p class="clip" lang="nl">…</p><p class="en"></p><div class="row"><button class="ear" aria-label="Hear it again">${EAR}</button><button class="plain" id="txt">Show the words</button>${clips.length > 1 ? '<button class="plain" id="next">Another voice</button>' : ''}</div>`;
    play.querySelector('.clip').textContent = `Listen for “${w.word}”.`;
    const text = () => {
      const b = play.querySelector('#txt');
      if (!b) return;
      if (b.dataset.nl) { play.querySelector('.en').textContent = c.en; b.remove(); }
      else { play.querySelector('.clip').innerHTML = c.gap ? c.gap.map((g, k) => (k % 2 ? `<b>${safe(g)}</b>` : safe(g))).join('') : safe(c.text); b.dataset.nl = 1; b.textContent = 'In English'; }
      measure();
    };
    play.querySelector('.ear').addEventListener('click', () => say(w, 'clip'));
    play.querySelector('#txt').addEventListener('click', text);
    play.querySelector('#next')?.addEventListener('click', () => clip((i + 1) % clips.length));
    measure();
    await wait(500);
    const heard = !stop && (await say(w, 'clip'));
    if (!play.querySelector('#txt')?.dataset.nl && play.isConnected && (heard === false || play.querySelector('.clip').textContent.startsWith('Listen'))) text();
  };
  show(node);
  clip(0);
  node.querySelector('#orbit').addEventListener('click', () => { panel.classList.add('away'); hidePanel(); idle = 1; look('Tap anywhere to come back.'); canvas.addEventListener('pointerup', () => { idle = 0; look(); panel.hidden = false; measure(); }, { once: true }); });
  await press(node, '#again');
  stop = true;
  game.sound.hush();
  game.flush();
}

// hands and keys ----------------------------------------------------------------------------------
const thingAt = (x, y, reach) => {
  const id = stage.pick(x, y, (n) => { const k = THINGS[n - 1]; return k && visible(k) ? THING[k].big : null; }, reach);
  return id ? THINGS[id - 1] : null;
};

function dragTag(button, t) {
  let start = null;
  let ghost = null;
  button.addEventListener('pointerdown', (e) => { if (busy || t.locked) return; start = [e.clientX, e.clientY]; button.setPointerCapture(e.pointerId); });
  button.addEventListener('pointermove', (e) => {
    if (!start) return;
    if (!ghost && Math.hypot(e.clientX - start[0], e.clientY - start[1]) > 12) { ghost = el(`<div class="ghost" lang="nl">${t.ear && !t.open ? '···' : nl(t.word)}</div>`); document.body.append(ghost); say(t.word, 'word', t.by); }
    if (!ghost) return;
    ghost.style.transform = `translate(${e.clientX - ghost.offsetWidth / 2}px, ${e.clientY - 64}px)`;
    const n = e.clientY < stage.h - inset.bottom ? thingAt(e.clientX, e.clientY - 18, 24) : null;
    chosen = n ? idOf[n] : 0;
    look(n ? lookAt(n, act) : '');
  });
  const end = (e) => {
    if (!start) return;
    start = null;
    if (!ghost) return;
    ghost.remove();
    ghost = null;
    button.dataset.dragged = 1;
    if (e.type === 'pointerup' && chosen) { selected = t; pin(THINGS[chosen - 1]); }
  };
  button.addEventListener('pointerup', end);
  button.addEventListener('pointercancel', end);
  button.addEventListener('click', () => { if (button.dataset.dragged) delete button.dataset.dragged; else select(t); });
}

function handleScene() {
  const down = new Map();
  let moved = 0;
  let pinch = 0;
  let hover = 0;
  const spread = () => { const [a, b] = [...down.values()]; return Math.hypot(a[0] - b[0], a[1] - b[1]); };
  const zoom = (f) => { cam.p = 1; stage.view.d = clamp(stage.view.d * f, 4.2, 17); dirty = true; };
  canvas.addEventListener('pointerdown', (e) => {
    down.set(e.pointerId, [e.clientX, e.clientY]);
    canvas.setPointerCapture(e.pointerId);
    if (down.size === 1) moved = 0;
    if (down.size === 2) { pinch = spread(); moved = 99; }
  });
  canvas.addEventListener('pointermove', (e) => {
    const p = down.get(e.pointerId);
    if (!p) {
      if (e.pointerType !== 'mouse' || busy || !deal || clock) return;
      const now = performance.now();
      if (now - hover < 45) return;
      hover = now;
      const n = thingAt(e.clientX, e.clientY, 9);
      chosen = n ? idOf[n] : 0;
      return;
    }
    const dx = e.clientX - p[0], dy = e.clientY - p[1];
    down.set(e.pointerId, [e.clientX, e.clientY]);
    moved += Math.hypot(dx, dy);
    if (down.size === 2) { const s = spread(); zoom(pinch / s); pinch = s; return; }
    if (moved < 7 || clock) return;
    if (!drawClock.all) idle = 0;
    cam.p = 1;
    canvas.classList.add('drag');
    const k = stage.view.d / 11;
    stage.view.u = clamp(stage.view.u - (dx / Math.max(420, stage.w)) * 1.9 * k, -1, 1);
    stage.view.v = clamp(stage.view.v + (dy / stage.h) * 1.7 * k, 0, 1);
    dirty = true;
  });
  const up = (e) => {
    if (!down.delete(e.pointerId)) return;
    canvas.classList.remove('drag');
    if (moved >= 7 || busy || !deal || e.type === 'pointercancel') return;
    const n = thingAt(e.clientX, e.clientY, e.pointerType === 'mouse' ? 12 : 24);
    chosen = n ? idOf[n] : 0;
    if (n && selected) pin(n);
    else look(n ? lookAt(n, act) : '');
  };
  canvas.addEventListener('pointerup', up);
  canvas.addEventListener('pointercancel', up);
  canvas.addEventListener('wheel', (e) => { e.preventDefault(); if (!clock) zoom(Math.exp(e.deltaY * 0.0011)); }, { passive: false });
  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || !stage) return;
    const k = e.key.toLowerCase();
    const move = { arrowleft: [-0.09, 0], arrowright: [0.09, 0], arrowup: [0, 0.09], arrowdown: [0, -0.09] }[k];
    if (move && !clock) { const v = cam.p < 1 ? cam.to : stage.view; goTo({ u: clamp(v.u + move[0], -1, 1), v: clamp(v.v + move[1], 0, 1), d: v.d }, 220); e.preventDefault(); }
    else if ((k === '+' || k === '=' || k === '-') && !clock) zoom(k === '-' ? 1.12 : 0.89);
    else if (k === 'm') $('#mute').click();
    else if (busy || !deal) return;
    else if ('123'.includes(k) && deal[k - 1]) select(deal[k - 1]);
    else if (k === 'q' || k === 'e') {
      const list = inSight().map((n) => [stage.project(world.anchor[n]()).x, n]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
      const i = list.indexOf(THINGS[chosen - 1]);
      const n = list[(i + (k === 'e' ? 1 : i < 0 ? 0 : -1) + list.length) % list.length];
      if (n) { chosen = idOf[n]; look(lookAt(n, act)); }
    } else if (k === 'enter' && chosen && selected) { pin(THINGS[chosen - 1]); e.preventDefault(); }
    else if (k === 'h') hint();
    else if (k === ' ' && deal.every((t) => t.pin) && !e.target.closest('button')) { letGo(); e.preventDefault(); }
  });
  $('#whole').addEventListener('click', () => clock || goTo(wide(Math.min(act, 5)), 700));
  $('#mute').addEventListener('click', () => setMute(!hush));
  $('#how').addEventListener('click', () => {
    const old = $('#note');
    if (old) return old.remove();
    const note = el(`<div id="note" class="note"><h2>How it works</h2><p>Three Dutch words, three places in the scene. Read and hear what people shout, look at what they mean, and pin each word where it belongs. When all three are right, time moves on one second.</p><p>Drag to walk past the house. Pinch or scroll to come closer.</p><p class="keys">Keys: 1 2 3 tags, Q E things, Enter pin, Space let go, H hint, arrows look around, M sound.</p><button class="plain">Close</button></div>`);
    document.body.append(note);
    note.querySelector('button').focus();
    note.querySelector('button').addEventListener('click', () => note.remove());
  });
  addEventListener('resize', () => { headroom(); stage.resize(); floats.forEach(size); measure(); dirty = dirtyTime = true; });
}

// start -------------------------------------------------------------------------------------------
async function title() {
  const back = game.level !== null;
  const s = game.stats();
  const node = back
    ? el(`<section class="title"><h1 lang="nl">Stilstand</h1><p class="lead">The clock stopped again. Three pins make it move.<br>${s.remembered ? `You have a hold on ${s.remembered} words.` : ''}</p><div class="row" style="grid-column:1/-1"><button class="big" data-go>Walk in</button><button class="plain" data-level>My Dutch changed</button></div></section>`)
    : el(`<section class="title"><h1 lang="nl">Stilstand</h1><p class="lead">Time stopped one second after it all went wrong. Pin the Dutch words to the right people and things, and it moves again.</p>
      <div class="levels"><p class="heard">Someone is shouting: <q lang="nl">Oma is jarig, en alles gaat mis!</q> How much of that do you get?</p>
      ${['Not a word', 'A word or two', 'Most of it', 'All of it. Poor Oma.'].map((x, i) => `<button class="tag" data-l="${i}"><span>${x}</span></button>`).join('')}</div></section>`);
  show(node);
  const b = await press(node, '[data-go], [data-l], [data-level]');
  if (b.dataset.level !== undefined) { game.level = null; return title(); }
  if (b.dataset.l) game.setLevel(+b.dataset.l);
  await wake();
}

async function round() {
  const n = game.setting('rounds') ?? 0;
  game.begin({ minutes: 6 });
  today = { used: new Map() };
  drawClock.all = false;
  act = 0;
  // walk in just before it happens
  look();
  hidePanel();
  $('#when').textContent = 'One second earlier';
  goTo(wide(0), 500);
  noise.thaw();
  await run(-1.3, 420, { sound: false });
  await wait(180);
  $('#when').textContent = '';
  await run(0, 1900, { ease: (p) => 1 - (1 - p) ** 1.5 });
  noise.freeze(0);
  await wait(500);
  for (let i = 0; i < 5; i++) await freezeAt(i);
  busy = true;
  deal = null;
  chosen = 0;
  look();
  await report();
  await accuse(n);
  await replay();
  game.setting('rounds', n + 1);
  $('#when').textContent = '';
  await ending();
}

async function main() {
  try { stage = new Stage(canvas); } catch { panel.innerHTML = '<p>This scene needs WebGL, and this browser has it switched off.</p>'; return; }
  headroom();
  stage.inset.top = inset.top;
  world = new World(stage);
  setInk(0);
  drawClock();
  idle = 1;
  const [u, v, d] = VIEWS[stage.portrait ? 'tall' : 'wide'][0];
  stage.view = { u, v, d };
  requestAnimationFrame(frame);
  handleScene();
  new ResizeObserver(measure).observe(panel);
  game = await open({ game: 'stilstand' });
  noise = new Noise(game.sound);
  hush = Boolean(game.setting('mute'));
  root.classList.toggle('muted', hush);
  document.fonts?.ready.then(() => { floats.forEach(size); measure(); });
  window.stilstand = { world, stage, get deal() { return deal; }, get busy() { return busy; }, goTo, thingAt, get act() { return act; }, get today() { return today; } };
  await title();
  for (;;) await round();
}
main();
