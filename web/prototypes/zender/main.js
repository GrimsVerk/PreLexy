// Zender: one night at the receiver. The engine picks the words; this file turns each into a hunt.
import { open } from './engine/index.js';
import { layout, pointAt, kHz, placeAt } from './geo.js';
import { Ether } from './ether.js';
import { Radio, CATCH, clock } from './radio.js';
import { Cabinet } from './cabinet.js';
import { Tuner } from './tuner.js';
import { holes, FPS } from './spectrum.js';

const $ = (id) => document.getElementById(id);
const el = (tag, cls, ...kids) => { const e = document.createElement(tag); if (cls) e.className = cls; e.append(...kids.filter((k) => k !== null && k !== undefined)); return e; };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const pick = (list) => list[Math.floor(Math.random() * list.length)];
const shuffle = (list) => { const a = [...list]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const label = (w) => (w.article ? `${w.article} ${w.word}` : w.word);

const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const set = $('set');
const ether = new Ether($('ether'), still);
const cabinet = new Cabinet({ body: $('body'), knob: $('knob'), needle: $('needle'), eye: $('eye'), hub: $('hub') });
const tuner = new Tuner(set, { onTouch: wake, onKey });
let g, game, radio;

// The night's interval signal, one bell for every word caught. Composed for this set.
const TUNE = [62, 69, 74, 71, 69, 66, 67, 69, 71, 74, 76, 74, 71, 69, 66, 64, 62, 66, 69, 74, 73, 71, 69, 66, 67, 71, 74, 78, 76, 74, 69, 74];

const ui = {
  mode: 'wait',      // 'tune' the eye locks, 'next' it goes on, 'wait' it does nothing
  eye: 'tune', text: '',
  print: false,      // show in the ether what the tuned station is saying
  read: false,       // a word was readable before the lock, so this was not by ear alone
  tags: [],
  done: null,
};
const night = { caught: 0, steps: 0, farthest: null, log: [], last: '' };

// ---------- screen ----------

function resize() {
  g = layout(innerWidth, innerHeight);
  tuner.g = g;
  document.body.classList.toggle('phone', g.phone); document.body.classList.toggle('low', g.low); document.body.style.setProperty('--k', g.k);
  under(); ether.resize(g); cabinet.resize(g); placeTags(); placeLesson();
}
function placeLesson() {
  const l = $('lesson'), room = g.low ? g.cy - 50 : g.cy - g.r2 - 14;
  l.style.top = `${g.low ? 52 : ether.home() + (g.phone ? 38 : 60 * g.k)}px`; // a low window has room beside the dial, not above it
  // too much to say for the room above the dial: the warning goes first, then the summary, then the hook
  for (const extra of ['.trap', '.mix', '.hook']) if (l.offsetTop + l.offsetHeight > room) l.querySelector(extra)?.remove();
}

function slip({ head = '', big = '', small = '', note = '', line = false }) {
  const s = $('slip');
  s.querySelector('.head').textContent = head;
  s.querySelector('.big').replaceChildren(...[big].flat());
  s.querySelector('.big').classList.toggle('line', line);
  s.querySelector('.small').textContent = small;
  s.querySelector('.note').textContent = note; delete s.querySelector('.note').dataset.was;
  s.classList.remove('fresh'); void s.offsetWidth; s.classList.add('fresh');
  s.hidden = false;
  under();
}
/** On a phone the word stands just below the slip, however tall that is. */
function under() { const s = $('slip'); ether.under = s.offsetTop + s.offsetHeight; }

function brief(on) { $('slip').classList.toggle('brief', on); under(); }

function lesson(...kids) {
  const l = $('lesson');
  l.hidden = !kids.length;
  brief(!!kids.length);
  l.replaceChildren(...kids.filter(Boolean));
  placeLesson();
}
const line = (cls, text) => (text ? el('p', cls, text) : null);
/** A Dutch sentence with its key word lit. */
function lit(gap, nl) {
  return el('p', 'nl', ...(gap ? gap.map((t, i) => (i % 2 ? el('em', '', t) : t)) : [nl]));
}

function tags(list) {
  ui.tags = list;
  $('tags').replaceChildren(...list.map((t) => (t.el = el('span', '', t.text))));
  placeTags();
}
function placeTags() {
  ui.tags.forEach((t, i) => {
    const p = pointAt(g, t.u, g.r2 + (g.phone ? 48 + (i % 2) * 62 : 74 * g.k));
    t.el.style.left = `${Math.max(48, Math.min(g.W - 48, p.x))}px`; t.el.style.top = `${g.phone ? Math.max(p.y, ether.under + 24 + (i % 2) * 6) : p.y}px`;
  });
}

function tellTime() {
  const left = game.stats().left, share = night.steps / Math.max(1, night.steps + left), min = Math.round(share * 116);
  night.time = `0${3 + Math.floor(min / 60)}:${String(min % 60).padStart(2, '0')}`;
  $('clock').replaceChildren(el('b', '', night.time), left < 5 ? (left ? `${left + 1} messages to go` : 'one message to go') : '');
}

// ---------- the eye, and everything else you can press ----------

/** Resolves when the eye is pressed. `.soon(ms)` lets it go on by itself, unless the player asked for more. */
function pressed(text) {
  ui.mode = 'next'; ui.text = text;
  let timer, over = false, stay = false, end;
  const go = new Promise((done) => {
    end = () => {
      if (over) return;
      over = true; clearTimeout(timer);
      Object.assign(ui, { mode: 'wait', done: null, stay: null });
      done();
    };
  });
  ui.done = end;
  ui.stay = () => { stay = true; clearTimeout(timer); };
  go.soon = (ms) => { if (!stay && !over) timer = setTimeout(end, ms); };
  return go;
}

/** Resolves with the station the player locks on, or null for "no idea". */
function locked(reach) {
  ui.mode = 'tune'; ui.text = 'LOCK'; ui.eye = 'tune'; ui.read = false; ui.reach = reach;
  $('k-idk').disabled = false;
  return new Promise((done) => { ui.done = (st) => { ui.mode = 'wait'; ui.done = null; $('k-idk').disabled = true; done(st); }; });
}

/** The eye was pressed where nobody is talking: it flinches, the sky says so, and points the way. */
function empty() {
  const near = radio.stations.filter((s) => s.want).sort((a, b) => Math.abs(a.u - tuner.u) - Math.abs(b.u - tuner.u))[0];
  radio.clunk(0.6); radio.storm = 0.5; setTimeout(() => (radio.storm = 0), 260);
  ether.crackle = 1; ui.title = false; ui.eye = 'wrong';
  ether.say('ruis', { torn: 0.5 }); ether.goal.textK = 1;
  ui.empty = { until: clock() + 3.2, moved: tuner.moved };
  lesson(line('gloss', 'static'), line('mix', near ? `No voice here. The nearest one is to the ${near.u < tuner.u ? 'left' : 'right'}: turn the dial until the eye glows full.` : 'No voice here yet. Give the band a second.'));
}
function endEmpty() { if (!ui.empty) return; ui.empty = null; ui.eye = 'tune'; ether.goal.textK = 0; lesson(); }

function press() {
  wake();
  const hub = $('hub');
  hub.classList.add('down'); setTimeout(() => hub.classList.remove('down'), 90);
  if (ui.mode === 'next') { radio?.clunk(0.4); ui.done(); return; }
  if (ui.mode !== 'tune') { radio?.clunk(0.2); return; }
  const st = radio.nearest(tuner.u, ui.reach ?? 1.3);
  if (st) endEmpty();
  if (!st) { empty(); return; }
  try { navigator.vibrate?.(18); } catch { /* not allowed */ }
  ui.signal = Math.max(0.05, 1 - Math.min(1, st.x) * 0.9);
  ui.done(st);
}
function giveUp() { if (ui.mode === 'tune' && !$('k-idk').disabled) { endEmpty(); radio.clunk(0.5); ui.done(null); } }
function printIt() { if (ui.mode === 'tune') { radio.clunk(0.3); ui.print = !ui.print; $('k-print').classList.toggle('down', ui.print); } }
function again() { radio?.clunk(0.3); ui.stay?.(); ui.again?.(); }

function wake() {
  if (!radio || radio.woken) return;
  radio.woken = true;
  game.sound.unlock();
  radio.start();
  radio.clunk(0.7);
  mute(game.setting('muted') ?? false);
}
function mute(on) {
  game.setting('muted', on);
  game.sound.master?.gain.setTargetAtTime(on ? 0 : 1, game.sound.ctx.currentTime, 0.03);
  $('mute').textContent = on ? 'Sound off' : 'Sound on'; $('mute').setAttribute('aria-pressed', on);
}
const deaf = () => !!game.setting('muted');

function onKey(e) {
  if (e.repeat) return;
  const k = e.key.toLowerCase();
  if (e.target.closest?.('button') && (k === ' ' || k === 'enter')) return;
  if (!$('sheet').hidden) { if (k === 'escape' || k === 'l') $('sheet').querySelector('[data-close]')?.click(); return; }
  if (k === ' ' || k === 'enter') { e.preventDefault(); press(); }
  else if (k === 't' || k === 'p') printIt();
  else if (k === 'r') again();
  else if (k === '?' || k === 'g') giveUp();
  else if (k === 'm') $('mute').click();
  else if (k === 'l') $('k-log').click();
}
const button = (id, act) => $(id).addEventListener('click', (e) => { wake(); act(); if (e.detail) e.currentTarget.blur(); });
button('hub', press); button('k-print', printIt); button('k-again', again); button('k-idk', giveUp);
button('mute', () => mute(!deaf()));
button('k-log', () => ($('sheet').hidden ? logbook() : null));

// ---------- sound helpers ----------

/** The clean recording, straight to the ear. */
async function voice(word, kind = 'word') {
  const { round } = ui, buffer = await game.sound.buffer(word, kind);
  if (round !== ui.round) return; // the player has moved on
  if (!buffer) return wait(500);
  await game.say(word, kind, { gain: radio.look(buffer).gain });
}
function calm(on) { ether.goal.hush = on ? 1 : 0; }
/** One more bell of the night's tune, with the two before it as a run-up. */
function ring() {
  const n = night.caught++;
  if (n > 1) radio.bell(TUNE[(n - 2) % TUNE.length], { peak: 0.025, long: 0.4 });
  if (n > 0) radio.bell(TUNE[(n - 1) % TUNE.length], { peak: 0.035, long: 0.5, delay: 0.08 });
  radio.bell(TUNE[n % TUNE.length], { delay: 0.16, peak: 0.065, long: 1.5 });
}

/** `n` places on the band, none of them under the needle. */
function places(n, clear = 0.17) {
  const gap = 1.76 / Math.max(1, n - 1);
  for (let t = 0; t < 80; t++) {
    const list = n === 1 ? [Math.random() * 1.7 - 0.85]
      : Array.from({ length: n }, (_, i) => -0.88 + gap * i + (Math.random() - 0.5) * Math.max(0, gap - 0.27));
    const spots = list.map((u) => Math.max(-0.92, Math.min(0.92, u)));
    if (spots.every((u) => Math.abs(u - tuner.u) > (n === 1 ? 0.45 : clear))) return shuffle(spots);
    clear *= 0.98;
  }
  return shuffle(Array.from({ length: n }, (_, i) => -0.88 + gap * i));
}

// ---------- the loop that never stops ----------

let before = performance.now();
function frame(ms) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (ms - before) / 1000), now = clock();
  before = ms;
  const stations = radio?.stations ?? [];
  tuner.update(dt, stations);
  radio?.update(now, dt, tuner.u, tuner.v);
  const near = radio?.nearest(tuner.u, 1.6);
  if (ui.empty && (now > ui.empty.until || tuner.moved - ui.empty.moved > 0.03)) endEmpty();
  if (ui.mode === 'tune' && !ui.empty) {
    const close = near ? Math.max(0, 1 - near.x / 1.05) : 0;
    if (near && !near.mute && (ui.print || deaf() || (!near.buffer && radio.woken))) {
      ether.say(label(near.word));
      ether.goal.textK = Math.min(0.97, close * 1.35);
      if (ether.textK > 0.55) ui.read = true;
    } else if (!ui.title) ether.goal.textK = 0;
    for (const t of ui.tags) t.el.classList.toggle('on', !!near && Math.abs(near.u - t.u) < 0.01 && near.x < 1.3);
  }
  if (ui.title && tuner.moved > 0.12) { ui.title = false; ether.goal.textK = 0; }
  cabinet.draw(tuner.u, near ? Math.max(0, 1 - near.x) : 0, ui.eye, ui.text, now);
  ether.draw(now, dt, { stations, jammer: radio?.jammer, needle: tuner.u });
}

// ---------- answers ----------

const quote = (w) => `“${w.en}”`;

/** Everything about the word, in the order it helps: meaning, sentence, hook, warning. */
function facts(w, { full, mix = null, line: use = null }) {
  const s = use ?? w.simple;
  // an intercepted line already stands on the slip, with its hole filled
  return [line('gloss', w.en), mix, use ? null : lit(s.gap, s.nl), use && !g.phone && $('slip').querySelector('.small').textContent ? null : line('en', s.en), full ? line('hook', w.hook) : null, full ? line('trap', w.trap) : null];
}

/** The needle has the right voice: static falls away and the word stands in the sky. */
async function reveal(st, w, { shown = label(w) } = {}) {
  radio.only(st); radio.quiet = 1; calm(true);
  ui.print = false; $('k-print').classList.remove('down');
  ui.eye = 'right'; ui.text = '';
  tuner.goal = st.u; tuner.free = false;
  st.held = true; st.cut();
  brief(true);
  ether.say(shown); ether.goal.textK = 1; ether.burst(st.u);
  cabinet.mark(st.home);
}

async function settle(t, st, { format, busy = false, wanted = quote(t.word), line: use = null, fill = null, kind = 'word', pointed = false }) {
  const w = t.word, got = st?.word, right = got === w, u = st?.u;
  const before = game.strength(w), fresh = game.today.met.includes(w.id);
  const result = game.answer(w, right, { format, busy, ms: (clock() - t.from) * 1000 });
  night.steps++;
  ui.again = () => { game.sound.hush(); voice(w, use ? kind : 'simple'); };
  tags([]);
  if (right) {
    radio.clunk(); ring();
    reveal(st, w);
    fill?.(w, true);
    if (format === 'listen' && (!night.farthest || ui.signal < night.farthest.signal)) night.farthest = { word: w, signal: ui.signal };
    note(w, st.u);
    lesson(...facts(w, { full: fresh || before < 2, line: use }),
      result.grew && result.after === 4 ? line('mix', 'Full signal: known by ear and from memory.') : null);
    await wait(360);
    st.start = clock(); // its trace speaks along
    const said = voice(w).then(async () => { if (use) { await wait(180); if (ui.mode === 'next') await voice(w, kind); } });
    const go = pressed('CAUGHT');
    await Promise.race([go, said]);
    go.soon(fresh || use ? 3600 : 2500);
    await go;
  } else {
    if (st) {
      radio.wrong(); radio.clunk(0.6);
      radio.only(st); st.held = true; st.cut(); radio.quiet = 0.75; ui.eye = 'wrong';
      calm(true);
      brief(true);
      ether.say(label(got), { torn: 1 }); ether.goal.textK = 1;
      fill?.(got, false);
      const alike = w.alike.includes(got.id) || got.alike.includes(w.id);
      lesson(line('gloss', got.en), line('mix', pointed ? `You pointed at ${quote(got)}. That would have sounded like this.` : `They asked for ${wanted}. You sent them ${quote(got)}.${alike ? ' The two do sound alike.' : ''}`));
      voice(got);
      await pressed('SHOW ME'); // a miss waits for the reader
      game.sound.hush();
    }
    // the set finds the right one by itself
    lesson(); ether.goal.textK = 0; ui.eye = 'tune'; ui.text = '';
    const home = radio.stations.find((s) => s.word === w);
    radio.quiet = 0.2; radio.level = 1;
    for (const s of radio.stations) { s.want = s === home ? 1 : 0; s.held = true; s.drift = 0; }
    if (home) { home.u = home.home; await Promise.race([tuner.sweep(home.u), wait(1500)]); await reveal(home, w); }
    else { ether.say(label(w)); ether.goal.textK = 1; }
    fill?.(w, true);
    radio.clunk(0.5);
    const mix = st ? el('p', 'mix', `This one is ${quote(w)}. You had `, el('b', '', label(got)), `, ${quote(got)}.`) : null;
    lesson(...facts(w, { full: true, mix, line: use }));
    const go = pressed('NEXT');
    voice(w).then(async () => { await wait(350); if (ui.mode === 'next') await voice(w, use ? kind : 'simple'); });
    await go;
  }
  game.sound.hush();
}

function note(w, u) { night.log.unshift({ w, u, time: night.time }); }

/** Clear the sky for the next message. */
function open_band() {
  ui.round = (ui.round ?? 0) + 1;
  lesson(); tags([]);
  ether.goal.textK = 0; ether.torn = 0;
  radio.quiet = 0; radio.level = 1; radio.storm = 0;
  ui.eye = 'tune'; ui.again = null; ui.print = false; ui.text = '';
  calm(false); tuner.release();
  $('k-print').classList.remove('down');
}

// ---------- kinds of rounds ----------

const comparable = (w, o) => o && o !== w && o.en !== w.en && !w.clash.includes(o.id) && !o.clash.includes(w.id) && !w.accept.includes(o.en) && !o.accept.includes(w.en);

/** The voices around the right one: near in meaning, and one that sounds like it. */
function rivals(t, n, ear) {
  const { word: w } = t, others = t.options.filter((o) => o !== w && comparable(w, o));
  const sound = shuffle(w.alike).map((id) => game.byId.get(id)).find((o) => comparable(w, o) && !others.includes(o));
  if (ear && sound) others.splice(Math.min(others.length, 2), 1, sound);
  for (const id of w.near) { const o = game.byId.get(id); if (others.length < n - 1 && comparable(w, o) && !others.includes(o)) others.push(o); }
  return [w, ...others.slice(0, n - 1)];
}

const WEATHER = {
  drift: 'The band is drifting tonight. Follow the voices.',
  jam: 'Stoorzender! A jammer is hopping over the band. Wait until it moves off.',
  crowd: 'Rush hour: six voices at once.',
};
let forecast = [];
function weather(w) {
  if (night.steps < 3 || (game.strength(w) < 2 && game.level < 2) || Math.random() < 0.45) return null;
  if (!forecast.length) forecast = shuffle(Object.keys(WEATHER));
  return forecast.pop();
}

/** Meaning on the slip, voices on the band: find the one that says it. */
async function search(t) {
  const w = t.word, sky = t.format === 'choose' ? null : weather(w);
  open_band();
  slip({ head: pick(['The day shift asks for', 'Wanted before sunrise', 'Listen out for']), big: w.en, small: w.def, note: WEATHER[sky] ?? (night.steps < 2 ? 'One voice on the band is saying this in Dutch.' : '') });
  const words = rivals(t, sky === 'crowd' ? 6 : 4, t.format !== 'choose'), spots = places(words.length);
  const late = shuffle(words.map((_, i) => 0.7 + i * 0.45));
  await radio.tune(words.map((word, i) => ({ word, u: spots[i], late: late[i] })));
  if (sky === 'drift') radio.stations.forEach((s, i) => (s.drift = 1 + i * 1.9));
  if (sky === 'jam') radio.jammer = { u: spots[0], to: spots[0], on: 0, hop: clock() + 3 };
  ui.print = t.format === 'choose'; $('k-print').classList.toggle('down', ui.print);
  ui.again = () => { for (const s of radio.stations) if (s.x < 1.3) s.next = 0; };
  t.from = clock();
  const st = await locked();
  await settle(t, st, { format: !ui.read ? 'listen' : t.format === 'choose' ? 'choose' : 'choose-hard', busy: sky === 'drift' || sky === 'jam' });
}

/** One voice everywhere, four meanings on the horizon: turn towards the right one. */
async function bearing(t) {
  const w = t.word, options = [w, ...t.options.filter((o) => o !== w && comparable(w, o))];
  open_band();
  const seen = t.format === 'choose' || deaf();
  slip({ head: 'Take a bearing', big: 'Where does this voice point?', small: 'Listen first. The meanings come up in a moment.' });
  const spots = [-0.75, -0.25, 0.25, 0.75], order = shuffle(options);
  await radio.tune(order.map((word, i) => ({ word, u: spots[i], silent: true, late: 0.3 })));
  const buffer = await game.sound.buffer(w), spec = radio.stations[order.indexOf(w)].spec;
  // the same echo on all four bearings: nothing to see that gives it away
  for (const s of radio.stations) { s.mute = true; s.spec = spec; s.long = spec.n / FPS; s.held = true; }
  radio.level = 0; radio.quiet = 0.45;
  let on = true, timer;
  const call = () => {
    if (!on) return;
    clearTimeout(timer);
    const now = clock();
    for (const s of radio.stations) s.start = now;
    voice(w);
    timer = setTimeout(call, (spec.n / FPS) * 1000 + 1900);
  };
  ui.again = call;
  if (seen || !buffer) { ether.say(label(w)); ether.goal.textK = 1; ui.title = true; tuner.moved = -1e9; }
  t.from = clock();
  setTimeout(call, 450);
  const answer = locked(9);
  ui.mode = 'wait'; ui.text = 'LISTEN';
  let skip; const early = new Promise((r) => (skip = r));
  const from = tuner.moved, look = setInterval(() => { if (tuner.moved - from > 0.05) skip(); }, 60);
  await Promise.race([wait(t.delay ?? 4000), early]);
  clearInterval(look);
  tags(order.map((o, i) => ({ u: spots[i], text: o.en })));
  if (ui.done) { ui.mode = 'tune'; ui.text = 'LOCK'; }
  const st = await answer;
  on = false; clearTimeout(timer); ui.title = false; tuner.moved = 0;
  for (const s of radio.stations) s.held = true;
  game.sound.hush();
  await settle(t, st, { format: seen || !buffer ? (t.format === 'choose' ? 'choose' : 'choose-hard') : 'listen', pointed: true });
}

/**
 * A real line with one word lost in static. Tune until the right word fills the hole. Words that
 * have earned the 'gap' rung get no English; for younger words the English is there, and it counts
 * as recognising by ear.
 */
async function intercept(t) {
  const w = t.word, s = game.sentence(w), bare = t.format === 'gap';
  open_band();
  const blanks = s.gap.map((part, i) => (i % 2 ? el('span', 'hole') : null));
  slip({ head: s.kind === 'clip' ? 'Intercepted from the podcast' : 'Intercepted', big: s.gap.map((part, i) => blanks[i] ?? part), small: bare ? '' : s.en, line: true, note: 'One word is lost. Find it on the band.' });
  const fill = (word, right) => blanks.forEach((b, i) => { if (b) { b.className = `fill${right ? '' : ' bad'}`; b.textContent = right ? s.gap[i] : i > 1 ? '' : word.word; } });
  const words = rivals(t, 4, true), spots = places(4);
  await radio.tune(words.map((word, i) => ({ word, u: spots[i], late: 0.5 + i * 0.3 })));
  const buffer = await game.sound.buffer(w, s.kind);
  const play = () => playHoled(buffer, s.gap, s.kind === 'clip');
  ui.again = play;
  t.from = clock();
  const answer = locked();
  wait(350).then(() => ui.mode === 'tune' && play());
  const st = await answer;
  stopHoled();
  await settle(t, st, { format: bare ? 'gap' : ui.read ? 'choose-hard' : 'listen', line: s, fill, kind: s.kind, wanted: quote(w) });
}

let held = null;
function stopHoled() { if (held) { try { held.src.stop(); } catch { /* ended */ } held.timers.forEach(clearTimeout); held = null; } radio.storm = 0; radio.level = 1; }
function playHoled(buffer, gap, cut) {
  stopHoled();
  if (!buffer || !radio.live) return;
  const { ctx } = radio, spec = radio.look(buffer), src = ctx.createBufferSource(), voiceGain = ctx.createGain(), warm = ctx.createBiquadFilter();
  src.buffer = buffer; warm.type = 'highpass'; warm.frequency.value = 170;
  src.connect(warm).connect(voiceGain).connect(game.sound.voice);
  const t0 = ctx.currentTime + 0.05, timers = [];
  voiceGain.gain.setValueAtTime(spec.gain * 0.95, t0);
  for (const [a, b] of holes(gap, spec, cut)) {
    voiceGain.gain.setValueAtTime(spec.gain * 0.95, t0 + a); voiceGain.gain.linearRampToValueAtTime(0, t0 + a + 0.03);
    voiceGain.gain.setValueAtTime(0, t0 + b - 0.03); voiceGain.gain.linearRampToValueAtTime(spec.gain * 0.95, t0 + b);
    timers.push(setTimeout(() => { radio.storm = 1; ether.crackle = 1; }, a * 1000), setTimeout(() => (radio.storm = 0), b * 1000));
  }
  radio.level = 0.12; radio.quiet = 0.6; // the band keeps its voice down while the line plays
  timers.push(setTimeout(() => { radio.level = 1; radio.quiet = 0; }, (buffer.duration + 0.1) * 1000));
  src.start(t0);
  held = { src, timers };
}

/** A numbers station: one strange voice, taught in full, that then hops away and must be found again. */
async function meet(t) {
  const w = t.word, first = !game.today.met.length && game.stats().met < 2;
  open_band();
  slip({ head: 'A new voice on the band', big: 'Tune it in', small: 'It repeats one word you have not met yet.', note: first ? 'Turn the dial towards the glowing trace, then press the eye.' : '' });
  [0, 0.16, 0.32].forEach((delay, i) => radio.bell([81, 78, 74][i], { delay, peak: 0.028, long: 0.5 }));
  await radio.tune([{ word: w, u: places(1)[0], late: 0.4, pause: 0.7 }]);
  ui.print = true;
  let st;
  $('k-idk').disabled = true;
  const got = locked(); $('k-idk').disabled = true;
  st = await got;
  radio.clunk(); reveal(st, w);
  slip({ head: 'New word', big: w.en, small: w.def });
  lesson(...facts(w, { full: true }));
  ui.again = () => { game.sound.hush(); voice(w).then(() => wait(250)).then(() => ui.mode === 'next' && voice(w, 'simple')); };
  (async () => {
    const alive = () => ui.mode === 'next' && st === radio.stations[0];
    await wait(200); await voice(w); await wait(450);
    if (alive()) await voice(w, 'simple');
    await wait(500);
    if (alive()) await voice(w);
  })();
  await pressed('GOT IT');
  game.sound.hush();
  game.met(w); night.steps++; tellTime();

  // it hops
  open_band();
  const pool = [...shuffle(w.alike).slice(0, 1), ...shuffle(w.far)].map((id) => game.byId.get(id)).filter((o) => comparable(w, o));
  const words = [w, ...pool.slice(0, game.level > 0 ? 2 : 1)], spots = places(words.length);
  slip({ head: 'It hopped away', big: `Find ${quote(w)} again`, small: `Same voice, new spot, and now it has company.`, note: first ? 'By ear this time. The Druk key prints the word if you need it.' : '' });
  await radio.tune(words.map((word, i) => ({ word, u: spots[i], late: 0.4 + Math.random() * 0.4 })));
  ui.again = () => { for (const s of radio.stations) if (s.x < 1.3) s.next = 0; };
  for (;;) {
    st = await locked();
    if (st?.word === w || !st) break;
    radio.wrong(); ui.eye = 'wrong'; st.want = 0; st.held = true; st.cut(); voice(st.word);
    ether.say(label(st.word), { torn: 1 }); ether.goal.textK = 1; calm(true);
    lesson(line('gloss', st.word.en), line('mix', 'Another voice. Keep turning.'));
    // stays until the dial is turned again
    radio.level = 0;
    const from = tuner.moved, go = pressed('GO ON');
    const watch = setInterval(() => { if (tuner.moved - from > 0.04) go.soon(0); }, 60);
    await go; clearInterval(watch); game.sound.hush(); radio.level = 1;
    lesson(); ether.goal.textK = 0; calm(false);
  }
  const home = radio.stations.find((s) => s.word === w);
  if (!st) { radio.only(home); await Promise.race([tuner.sweep(home.u), wait(1500)]); }
  radio.clunk(); ring(); reveal(home, w); note(w, home.u);
  lesson(line('gloss', w.en));
  await wait(150);
  const go = pressed('CAUGHT');
  voice(w).then(() => go.soon(700));
  await go;
}

// ---------- the night ----------

async function play() {
  Object.assign(night, { caught: 0, steps: 0, lines: 0, farthest: null });
  cabinet.marks = []; cabinet.resize(g);
  forecast = [];
  game.begin({ minutes: game.level > 0 ? 4 : 4.5 });
  let asked = 0, special = false;
  for (let t; (t = game.turn(['choose', 'choose-hard', 'listen', 'gap'])); ) {
    tellTime();
    if (t.kind === 'meet') { await meet(t); continue; }
    asked++;
    // mostly searches; every few messages something else, never twice in a row
    const line = game.sentence(t.word), early = t.format !== 'choose' && line?.kind === 'clip';
    if (t.format === 'gap') { await intercept(t); special = true; }
    else if (asked > 2 && !special && early && (!night.lines || Math.random() < 0.3)) { night.lines++; await intercept(t); special = true; }
    else if (asked > 2 && !special && Math.random() < 0.4 && t.options.length === 4) { await bearing(t); special = true; }
    else { await search(t); special = false; }
  }
  await finale();
}

/** Dutch lines wrapped for the sky; words the player has met burn brighter. */
function skyText(word, text) {
  const known = new Set();
  for (const w of game.words) if (game.strength(w) >= 1 || w === word) for (const f of [w.word, w.simple?.form, w.clip?.form]) if (f) known.add(f.toLowerCase());
  const max = g.phone ? 19 : 30, lines = [[]];
  let len = 0;
  for (const part of text.split(/\s+/)) {
    if (len + part.length > max && len) { lines.push([]); len = 0; }
    lines.at(-1).push({ t: part, a: known.has(part.toLowerCase().replace(/[^\p{L}\p{N}-]/gu, '')) ? 1 : 0.62 });
    len += part.length + 1;
  }
  return lines;
}

async function finale() {
  open_band();
  $('k-print').disabled = true;
  let lines = game.payoff(3).map((w) => [w, 'clip']);
  if (!lines.length) lines = [...game.today.right, ...game.today.met].slice(0, 2).map((id) => [game.byId.get(id), 'simple']);
  $('clock').replaceChildren(el('b', '', '04:58'), 'last broadcast');
  for (const [i, [w, kind]] of lines.entries()) {
    open_band();
    slip(i ? { head: 'Laatste uitzending', big: 'Another one', small: 'Bring it in.' }
      : { head: 'Laatste uitzending', big: 'The band is empty. Almost.', small: kind === 'clip' ? 'Real people, talking at full speed. Bring them in and listen for tonight’s words.' : 'One last line with a word from tonight. Bring it in.' });
    radio.clear();
    await wait(still ? 100 : 500);
    const [st] = await radio.tune([{ word: w, kind, u: places(1)[0], late: 0.2, pause: 0.5 }]);
    st.mute = true;
    ui.again = null;
    const got = locked(); $('k-idk').disabled = true;
    await got;
    radio.clunk(0.7); radio.only(st); st.held = true; st.want = 0;
    tuner.goal = st.u; tuner.free = false;
    radio.quiet = 1; calm(true); ui.eye = 'right'; ui.text = '';
    ether.burst(st.u); cabinet.mark(st.u); ring();
    st.source?.stop(); st.start = -9;
    await wait(650);
    // clean, and the line condenses while they speak
    const s = kind === 'clip' ? { nl: w.clip.text, en: w.clip.en } : w.simple;
    const sky = skyText(w, s.nl);
    ether.say(sky, { size: g.phone ? 34 : 50 * g.k, y: ether.home() + (g.phone ? 20 : 30 * g.k) }); ether.goal.textK = 0.3;
    st.want = 1; st.on = 1; st.start = clock();
    const listen = () => { game.sound.hush(); st.start = clock(); return voice(w, kind); };
    ui.again = listen;
    const said = listen();
    setTimeout(() => (ether.goal.textK = 1), 500);
    const english = el('button', '', 'Show the English');
    english.type = 'button';
    english.onclick = () => { ui.stay?.(); english.replaceWith(line('en', s.en)); };
    lesson(english);
    $('lesson').style.top = `${ether.home() + (g.phone ? 20 : 30 * g.k) + (sky.length * (g.phone ? 38 : 56 * g.k)) / 2 + 12}px`;
    const go = pressed(i < lines.length - 1 ? 'NEXT' : 'SIGN OFF');
    said.catch(() => {});
    await go;
    game.sound.hush();
  }
  await signOff();
}

/** The whole tune, played by tonight's bells, while it gets light. */
async function signOff() {
  lesson(); radio.clear(); radio.quiet = 1; ui.eye = 'right'; ui.text = ''; ui.again = null;
  $('slip').hidden = true;
  $('clock').replaceChildren(el('b', '', '05:00'), 'signing off');
  ether.goal.dawn = 1; calm(true);
  ether.say('Goedemorgen'); ether.goal.textK = 1;
  const n = Math.min(TUNE.length, Math.max(8, night.caught));
  for (let i = 0; i < n; i++) radio.bell(i === n - 1 ? 62 : TUNE[i], { delay: 0.3 + i * 0.17, peak: i === n - 1 ? 0.09 : 0.055, long: i === n - 1 ? 3 : 1.1 });
  await Promise.race([pressed('LOG'), wait(Math.min(6500, 1800 + n * 170))]);
  ui.mode = 'wait'; ui.done = null;
  closing();
}

const bars = (n) => { const b = el('span', 'bars'); b.title = `signal ${n} of 4`; for (let i = 0; i < 4; i++) { const u = el('u', i < n ? 'on' : ''); u.style.height = `${6 + i * 4}px`; b.append(u); } return b; };
const STATE = ['', 'met', 'recognised', 'holding', 'strong'];
function table(rows) {
  const t = el('table');
  for (const { w, u, time } of rows) {
    const b = el('button', '', label(w)); b.type = 'button'; b.onclick = () => { game.sound.hush(); voice(w); };
    const s = game.strength(w);
    t.append(el('tr', '', el('td', '', time), el('td', '', b), el('td', '', w.en), el('td', '', bars(s), ` ${STATE[s]}`)));
    if (u !== undefined) t.lastChild.title = `${placeAt(u)}, ${kHz(u)} kHz`;
  }
  return t;
}
const unique = (rows) => { const had = new Set(); return rows.filter(({ w }) => !had.has(w.id) && had.add(w.id)); };
function sheetWith(...kids) { const s = $('sheet'); s.replaceChildren(...kids.filter(Boolean)); s.hidden = false; s.scrollTop = 0; }
const big = (b, i, act, close) => { const k = el('button', 'key', el('b', '', b), el('i', '', i)); k.type = 'button'; if (close) k.dataset.close = ''; k.onclick = act; return k; };

function closing() {
  const { today } = game, s = game.stats(), wrong = [...today.wrong].filter((id) => !today.right.has(id)).length;
  const learned = unique(night.log), knew = learned.filter(({ w }) => game.strength(w) >= 2).length;
  const far = night.farthest;
  ether.goal.textK = 0;
  sheetWith(
    el('h1', '', knew ? `${knew} Dutch ${knew === 1 ? 'word' : 'words'} came through tonight` : 'A noisy night. The voices will be back'),
    el('p', '', `${s.clips} of the podcast’s ${game.words.filter((w) => w.clip).length} lines on file now have a key word you understand.${wrong ? ` ${wrong} got away and will be back.` : ''}`),
    far && far.signal < 0.75 ? el('p', '', 'Farthest catch: ', el('b', '', label(far.word)), `, picked out of the static at ${Math.round(far.signal * 100)}% signal.`) : null,
    table(learned),
    el('div', 'row',
      big('Nog een ronde', 'another round', () => { $('sheet').hidden = true; ether.goal.dawn = 0; $('k-print').disabled = false; play(); }),
      big('Uit', 'switch off', off)),
  );
}

function logbook() {
  const all = game.familiar().filter((w) => !game.state(w).guess).map((w) => ({ w, time: '' }));
  const rows = unique([...night.log, ...all]).slice(0, 120);
  sheetWith(
    el('h1', '', 'Logboek'),
    el('p', '', rows.length ? 'Every voice you have pulled out of the static. The bars show how strong it is in your memory.' : 'Empty so far. Catch a voice and it is written down here.'),
    rows.length ? table(rows) : null,
    el('div', 'row', big('Dicht', 'close', () => { $('sheet').hidden = true; }, true)),
  );
}

async function off() {
  $('sheet').hidden = true;
  document.body.classList.add('off');
  radio.clunk(1); radio.hum?.gain.setTargetAtTime(0, game.sound.ctx.currentTime, 0.2);
  ether.goal.dawn = 0; ether.goal.hush = 1; ui.eye = 'off';
  ether.say('Slaap lekker'); ether.goal.textK = 0.9;
  await pressed('ON');
  document.body.classList.remove('off');
  radio.hum?.gain.setTargetAtTime(0.006, game.sound.ctx.currentTime, 0.4);
  $('k-print').disabled = false;
  play();
}

// ---------- switching on ----------

async function firstNight() {
  const at = (lvl) => game.words.filter((w) => w.level === lvl);
  const talk = at(3).filter((w) => w.clip && w.clip.text.length > 45 && w.clip.text.length < 80);
  const samples = [
    { word: pick(at(1).filter((w) => w.pos === 'NOUN' && w.picture)) ?? game.words[0], kind: 'word', pause: 1.4 },
    { word: pick(at(1)), kind: 'simple' }, { word: pick(at(3)), kind: 'simple' }, { word: pick(talk) ?? game.words[0], kind: 'clip' },
  ];
  const spots = [-0.75, -0.25, 0.25, 0.75];
  tuner.u = -0.98;
  slip({ head: '3 a.m. and the set still works', big: 'Someone out there is speaking Dutch', small: 'Turn the dial. Further right, the Dutch gets harder. At the last voice you can follow, press the eye.', note: matchMedia('(hover: hover)').matches ? 'Drag, scroll or hold an arrow key. Space presses the eye.' : '' });
  tags(['None yet', 'A little', 'Some', 'Quite a lot'].map((text, i) => ({ u: spots[i], text })));
  await radio.tune(samples.map((s, i) => ({ ...s, u: spots[i], late: i * 0.35 })));
  radio.stations.forEach((s) => (s.mute = true));
  const got = locked(); $('k-idk').disabled = true;
  const st = await got;
  game.setLevel(radio.stations.indexOf(st));
  radio.clunk(); radio.only(st); st.held = true; st.cut(); radio.quiet = 0.5; ui.title = false; ether.burst(st.u);
}

async function nextNight() {
  const some = shuffle(game.familiar().slice(0, 40)).slice(0, 4);
  const spots = places(some.length || 1, 0.1), caught = game.familiar().filter((w) => !game.state(w).guess).length;
  slip({ head: '3 a.m. again', big: 'The set is warm', small: caught ? `${caught} Dutch ${caught === 1 ? 'voice' : 'voices'} in your logbook. Press the eye to start.` : 'Press the eye to start.' });
  await radio.tune(some.map((word, i) => ({ word, u: spots[i], late: i * 0.3 })));
  await pressed('START');
}

async function boot() {
  resize(); addEventListener('resize', resize);
  ether.say('Zender'); ether.textK = 0.25; ether.goal.textK = 0.96; ui.title = true;
  slip({ head: '3 a.m.', big: 'Warming up the valves', small: '' });
  $('k-idk').disabled = true;
  requestAnimationFrame(frame);
  document.fonts?.load?.('40px Federo').then(() => { ether.reprint(); cabinet.resize(g); }).catch(() => {});
  try { game = await open({ game: 'zender' }); }
  catch { slip({ head: '3 a.m.', big: 'No signal', small: 'The word list did not load. Reload the page to try again.' }); return; }
  radio = new Radio(game.sound);
  mute(game.setting('muted') ?? false);
  document.addEventListener('visibilitychange', () => { if (radio.woken) document.hidden ? game.sound.ctx.suspend() : game.sound.ctx.resume(); });
  window.zender = { ui, radio, tuner, ether, night }; // for testing from the console
  await (game.level === null ? firstNight() : nextNight());
  await play();
}
boot();
