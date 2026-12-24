// Slagwerk: the sitting, from the first strike to the finished painting.
// The engine picks the words, Board lays them on the pads, Track plays, Stage paints.
import { open } from './engine/index.js';
import { Board } from './board.js';
import { Clock, Transport } from './clock.js';
import { lettering } from './letters.js';
import { INK, PADS, Stage } from './stage.js';
import { Track, Voice } from './track.js';

const $ = (id) => document.getElementById(id);
const FORMATS = ['choose', 'choose-hard', 'listen', 'gap'];
const KEYS = [['d', '1', 'arrowleft'], ['f', '2', 'arrowdown'], ['j', '3', 'arrowup'], ['k', '4', 'arrowright']];
const START_BPM = [138, 144, 152, 160];
const DROP_BPM = [164, 170, 175, 180];
const ANSWER_SECONDS = [7.5, 6.3, 5.2, 4.2];
const TIGHT = 0.065;
const SECTION = 7;

const el = { nl: $('nl'), en: $('en'), tag: $('tag'), sentence: $('sentence'), sentenceEn: $('sentence-en'), hook: $('hook'), word: $('word') };
const padEls = [...document.querySelectorAll('.pad')];

let game, clock, transport, track, voice, stage, board;
let asking = null; // the word in question, for tests
let listen = null; // what a strike means right now: (pad, time) => void
let paused = false;
let stopping = false;
let replay = null; // what "Hear again" does
let onNoIdea = null;
let earned = []; // words answered right this sitting, newest last
let missed = []; // words to come back to in the next break
let tight = 0;
let strikes = 0;

// ---------------------------------------------------------------- type in planes

const ruler = document.createElement('span');
ruler.style.cssText = 'position:fixed;left:-9999px;top:0;white-space:nowrap;font-size:100px;visibility:hidden;line-height:1';
document.body.append(ruler);
const widths = new Map();
function widthOf(text, stretch, weight) {
  const key = `${text}|${stretch}|${weight}`;
  if (!widths.has(key)) {
    ruler.style.fontStretch = `${stretch}%`;
    ruler.style.fontWeight = weight;
    ruler.textContent = text;
    widths.set(key, ruler.offsetWidth / 100);
  }
  return widths.get(key);
}

/** The largest setting that fits: line breaks and letter width are free, wide letters preferred. */
function fit(node, text, w, h, { max = 200, weight = 900, lines = 1, lead = 1 } = {}) {
  const words = text.split(' ');
  let best = { size: 0 };
  const cuts = lines > 1 ? 2 ** Math.min(words.length - 1, 5) : 1;
  for (let mask = 0; mask < cuts; mask++) {
    const rows = [words[0]];
    for (let i = 1; i < words.length; i++) (mask >> (i - 1)) & 1 ? rows.push(words[i]) : (rows[rows.length - 1] += ` ${words[i]}`);
    if (rows.length > lines) continue;
    for (const stretch of [125, 112, 100, 87, 75, 62]) {
      const wide = Math.max(...rows.map((r) => widthOf(r, stretch, weight)));
      const size = Math.min(max, h / rows.length / lead, w / wide);
      if (size > best.size * 1.04) best = { size, stretch, rows };
    }
  }
  node.textContent = best.rows.join('\n');
  node.style.fontSize = `${Math.floor(best.size * 0.99)}px`;
  node.style.fontStretch = `${best.stretch}%`;
}

const said = (word) => (word.article ? `${word.article} ${word.word}` : word.word);

function wordText(text, max = 190) {
  if (!text) { el.nl.textContent = ''; return; }
  const pad = stage.tall ? 32 : 76;
  const lesson = stage.scene === 'lesson';
  fit(el.nl, text, stage.word.w - pad, stage.word.h * (stage.tall ? (lesson ? 0.24 : 0.36) : lesson ? 0.31 : 0.44), { max });
}

const parts = (gap, hole) => gap.map((g, i) => (i % 2 ? (hole ? '<i></i>' : `<mark>${esc(g)}</mark>`) : esc(g))).join('');
const esc = (t) => t.replace(/[&<>]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[ch]);
function marked(line) {
  if (line.gap) return parts(line.gap);
  const nl = line.nl ?? line.text;
  const at = nl.toLowerCase().indexOf((line.form ?? '').toLowerCase());
  return at < 0 || !line.form ? esc(nl) : `${esc(nl.slice(0, at))}<mark>${esc(nl.slice(at, at + line.form.length))}</mark>${esc(nl.slice(at + line.form.length))}`;
}

/** Everything in the word plane at once: what isn't given is empty. */
function show({ nl = '', en = '', tag = '', miss = false, sentence = '', sentenceEn = '', hook = '', poster = false, help = '', wave = null, nlMax } = {}) {
  el.word.classList.toggle('poster', poster);
  el.word.classList.toggle('fill', !nl && !!sentence);
  el.tag.classList.toggle('miss', miss);
  el.tag.innerHTML = tag;
  if (poster) {
    const p = stage.tall ? 32 : 76;
    fit(el.nl, nl, stage.word.w - p, stage.word.h * (stage.tall ? 0.5 : 0.56), { max: 128, lines: 4, lead: 0.96 });
  } else wordText(nl, nlMax);
  el.en.innerHTML = en;
  el.sentence.innerHTML = sentence;
  el.sentenceEn.textContent = sentenceEn;
  el.hook.textContent = hook;
  $('again').hidden = !help.includes('again');
  $('no-idea').hidden = !help.includes('idea');
  stage.wave = wave;
}

const padLabels = [null, null, null, null];
/** `look`: plain, blank, off, right, wrong, lit. `was`: small line above the label. */
function pad(i, { label = padLabels[i]?.label ?? '', look = 'plain', was = '', fresh = false, pop = false } = {}) {
  padLabels[i] = { label, look, was, fresh };
  const node = padEls[i];
  const b = stage.padBoxes[i];
  const text = document.createElement('span');
  text.className = 'label';
  const m = stage.tall ? 32 : 62;
  const room = b.h - (stage.tall ? 44 : 92) - (was ? 26 : 0);
  if (label) fit(text, label, b.w - m, room, { max: stage.tall ? 34 : 54, weight: 800, lines: 3, lead: 0.98 });
  const small = document.createElement('span');
  small.className = 'was';
  small.textContent = was;
  const key = document.createElement('span');
  key.className = 'key';
  key.textContent = 'DFJK'[i];
  node.replaceChildren(key, ...(was ? [small] : []), text);
  node.classList.toggle('new', fresh);
  node.style.color = { plain: PADS[i].text, lit: PADS[i].text, right: '#f0f0eb' }[look] ?? (look === 'off' ? '#5d6160' : INK);
  Object.assign(stage.pads[i], { look, pop: pop ? clock.heard() : stage.pads[i].pop });
}
const labels = (look = 'plain', changed = []) => board.slots.forEach((w, i) => pad(i, { label: w?.en ?? '', look: w ? look : 'blank', fresh: changed.includes(i) }));

function section(name) {
  document.documentElement.classList.toggle('named', !!name);
  $('section').innerHTML = name ? lettering(name) : '';
}

function place() {
  document.documentElement.classList.toggle('tall', stage.tall);
  document.documentElement.dataset.scene = stage.scene;
  const at = (node, b) => Object.assign(node.style, { left: `${b.x}px`, top: `${b.y}px`, width: `${b.w}px`, height: `${b.h}px` });
  at($('top'), stage.top);
  at(el.word, stage.word);
  padEls.forEach((p, i) => {
    at(p, stage.padBoxes[i]);
    if (padLabels[i]) pad(i, padLabels[i]);
  });
  if (stage.scene === 'outro') frameOutro();
}

// ---------------------------------------------------------------- the hand

function strike(i) {
  if (paused || !game) return;
  const now = clock.now();
  if (clock.live) track.touch(i, now);
  stage.pads[i].pop = clock.heard();
  listen?.(i, clock.heard());
}

padEls.forEach((node, i) => {
  node.addEventListener('pointerdown', (e) => { if (e.button === 0) { e.preventDefault(); strike(i); } });
  node.addEventListener('click', (e) => { if (e.detail === 0) strike(i); }); // screen readers, Enter on focus
});
addEventListener('keydown', (e) => {
  if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
  const key = e.key.toLowerCase();
  if (key === 'm') return mute();
  if (paused) return void ((key === 'escape' || key === ' ' || key === 'p') && (e.preventDefault(), resume()));
  if (key === 'escape' || key === 'p') return pause();
  if (stage?.scene === 'outro') return;
  const i = KEYS.findIndex((k) => k.includes(key));
  if (i >= 0) { e.preventDefault(); return strike(i); }
  if (key === 'h') replay?.();
  if (key === '0' || key === '?') onNoIdea?.();
  if ((key === ' ' || key === 'enter') && document.activeElement?.tagName !== 'BUTTON') { e.preventDefault(); lone(); }
});
/** Space strikes the only lit block, when there is just one thing to do. */
function lone() {
  const lit = stage.pads.map((p, i) => (p.look === 'lit' ? i : -1)).filter((i) => i >= 0);
  if (lit.length === 1) strike(lit[0]);
}
$('again').onclick = () => replay?.();
$('no-idea').onclick = () => onNoIdea?.();
$('mute').onclick = () => mute();
$('pause').onclick = () => pause();
$('resume').onclick = () => resume();
$('finish').onclick = () => { stopping = true; resume(); game.sound.hush(); abort?.(); };
let abort = null;

function mute(set = !game?.setting('muted')) {
  if (!game) return;
  game.setting('muted', set);
  $('mute').textContent = set ? 'Sound off' : 'Sound on';
  if (clock.live || game.sound.context) game.sound.master.gain.value = set ? 0 : 1;
}

function pause() {
  if (paused || !clock || $('pause').hidden) return;
  paused = true;
  clock.hold();
  $('paused').hidden = false;
  $('resume').focus({ preventScroll: true });
}
async function resume() {
  if (!paused) return;
  await clock.release();
  paused = false;
  $('paused').hidden = true;
  document.activeElement?.blur?.();
}
document.addEventListener('visibilitychange', () => {
  if (!document.hidden || !clock) return;
  if (stage.scene === 'outro') track.mode = 'off';
  else pause();
});

/** Wait for a strike. `accept(pad)` false means: just noise, keep waiting. */
function struck({ from = 0, accept = () => true, giveUp = false } = {}) {
  return new Promise((done) => {
    const end = (value) => { listen = onNoIdea = abort = null; done(value); };
    listen = (i, time) => time >= from && accept(i) && end({ pad: i, time });
    abort = () => end({ stop: true });
    if (giveUp) onNoIdea = () => clock.heard() >= from && end({ idea: false });
  });
}

// ---------------------------------------------------------------- one question

const isNew = (word) => game.today.met.includes(word.id) && !(game.today.rights[word.id] > 0);

/** After an answer: the music either grows or loses something, and the word is there to look at. */
async function settle({ word, format, hit, ms, busy, textShown }) {
  const i = board.slots.indexOf(word);
  const correct = hit.pad !== undefined && board.slots[hit.pad] === word;
  const used = !textShown ? 'listen' : format === 'listen' ? 'choose' : format;
  game.answer(word, correct, { format: used, busy: busy && hit.idea === undefined, ms });
  stage.beats = null;
  const others = (skip) => board.slots.forEach((w, j) => { if (!skip.includes(j)) pad(j, { label: w?.en ?? '', look: w ? 'off' : 'blank' }); });
  if (correct) {
    const off = transport.offBeat(hit.time);
    const onBeat = Math.abs(off) < TIGHT || track.mode === 'off';
    strikes++;
    if (onBeat) tight++;
    const note = track.add(word, onBeat);
    if (clock.live) track.right(note, clock.now());
    earned = earned.filter((w) => w !== word).concat(word);
    missed = missed.filter((w) => w !== word);
    stage.land(note);
    pad(i, { label: word.en, look: 'right', was: said(word), pop: true });
    others([i]);
    show({ nl: said(word), en: esc(word.en), tag: `<b>RAAK</b>${onBeat ? 'right on the beat' : off < 0 ? 'right, a touch early' : 'right, a touch late'}` });
    return { correct, onBeat };
  }
  if (clock.live) track.wrong(clock.now());
  const lane = track.lose();
  if (lane) stage.pop(lane);
  if (!missed.includes(word)) missed.push(word);
  const chosen = hit.pad !== undefined ? board.slots[hit.pad] : null;
  if (chosen) pad(hit.pad, { label: chosen.en, look: 'wrong', was: said(chosen), pop: true });
  pad(i, { label: word.en, look: 'right', was: said(word), pop: true });
  others([i, hit.pad]);
  show({
    nl: said(word), en: esc(word.en), miss: true,
    tag: chosen ? `<b>MIS</b>${esc(chosen.en)} would be “${esc(said(chosen))}”` : hit.idea === false ? '<b>NOG NIET</b>not yet. It comes back in the break.' : '<b>TE LAAT</b>too late. It comes back in the break.',
  });
  return { correct };
}

/** A word in tempo: voice on the one, strike before the row of squares runs out. */
async function call(turn) {
  const { word, format } = turn;
  asking = word;
  const fresh = isNew(word);
  const calm = fresh || format === 'gap';
  const seconds = ANSWER_SECONDS[game.level] * (fresh ? 1.4 : 1);
  // the ear goes first: the better your Dutch, the later the written word comes to help
  const known = !game.today.met.includes(word.id);
  const deaf = !clock.live || game.setting('muted') || !word.audio;
  let text = deaf || (format !== 'listen' && !(game.level === 3 && known));
  const later = text && !deaf && game.level === 2 && known;
  const shape = text && !later ? null : await voice.shape(word);
  let first = null;
  for (let pass = 0; ; pass++) {
    let bars = 2;
    const at = await transport.onBar((time) => {
      track.hush = true;
      track.half = calm || base.half;
      bars = Math.max(2, Math.ceil(seconds / transport.bar));
      const unit = track.half ? 2 : 1; // squares follow the pulse you feel
      stage.beats = { from: time, total: (bars * 4) / unit, beat: transport.beat * unit };
    });
    const until = at + bars * transport.bar;
    first ??= at;
    voice.say(word, at).then((end) => { stage.waveTime = [at, end]; });
    replay = () => transport.onBeat((time) => voice.say(word, time));
    await clock.until(at);
    if (pass) text = true;
    show({
      nl: text && !later ? said(word) : '', wave: text && !later ? null : shape, help: 'again idea',
      tag: pass ? 'Once more. Strike the meaning.' : text && !later ? 'Strike the meaning' : 'By ear. Strike the meaning',
    });
    let open = true;
    if (later) clock.until(at + 1.7).then(() => { if (open) show({ nl: said(word), help: 'again idea', tag: 'Strike the meaning' }); });
    const answer = struck({ from: at + 0.16, giveUp: true });
    const hit = await Promise.race([answer, clock.until(until - 0.12).then(() => null)]);
    open = false;
    if (!hit && pass === 0) continue;
    listen = onNoIdea = abort = replay = null;
    if (hit?.stop) return null;
    const result = await settle({ word, format, hit: hit ?? {}, ms: hit?.time ? (hit.time - first) * 1000 : null, busy: !fresh, textShown: text });
    await aftermath(word, result, hit?.time ?? clock.heard());
    return result;
  }
}

/** The bars after an answer: chopped voice and a new instrument, or thin air and the word again. */
async function aftermath(word, { correct, onBeat }, from) {
  let clear;
  let at;
  if (correct) {
    clear = voice.chop(word, transport.nextBeat(), transport.sixteenth, onBeat);
    at = await transport.onBar(() => {
      track.hush = false;
      const lane = track.earn();
      if (lane) stage.pop(lane);
    });
    while (at < from + 1.5) at = await transport.onBar();
  } else {
    track.mode = 'tick';
    at = await transport.onBar();
    clear = voice.say(word, at);
    while (at < from + 3.2) at = await transport.onBar();
    track.mode = 'groove';
    track.hush = false;
  }
  await clear;
  await clock.until(at);
}

/** A sentence with a hole; the pads carry Dutch. Drummers call this bar a fill too. */
async function fill(turn) {
  const { word } = turn;
  asking = word;
  const line = game.sentence(word);
  const keep = board.slots;
  const options = game.options(word, { hard: false });
  board.slots = options;
  await transport.onBar(() => { track.half = true; track.hush = true; });
  options.forEach((w, i) => pad(i, { label: said(w), fresh: true }));
  show({ tag: '<b>FILL</b>Which word fills the hole?', sentence: parts(line.gap, true), sentenceEn: line.en, help: 'idea' });
  const started = clock.heard();
  const hit = await struck({ from: started + 0.4, giveUp: true });
  if (hit.stop) { board.slots = keep; return null; }
  const correct = options[hit.pad] === word;
  game.answer(word, correct, { format: 'gap', ms: (clock.heard() - started) * 1000 });
  const right = options.indexOf(word);
  options.forEach((w, i) => pad(i, { label: said(w), look: i === right ? 'right' : i === hit.pad ? 'wrong' : 'off', was: w.en, pop: i === right || i === hit.pad }));
  if (correct) {
    const note = track.add(word, true);
    track.right(note, clock.now());
    stage.land(note);
    earned = earned.filter((w) => w !== word).concat(word);
    strikes++;
    tight++;
  } else {
    track.wrong(clock.now());
    track.lose();
    missed.push(word);
  }
  show({ tag: correct ? '<b>RAAK</b>The whole line:' : `<b>MIS</b>${hit.pad === undefined ? '' : `“${esc(said(options[hit.pad]))}” is ${esc(options[hit.pad].en)}. `}The whole line:`, miss: !correct, sentence: parts(line.gap), sentenceEn: line.en });
  const at = await transport.onBar(() => { if (correct) track.earn(); });
  const end = await voice.say(word, at, line.kind);
  await clock.until(Math.max(end, at + 2.4));
  board.slots = keep;
  await transport.onBar(() => { track.hush = false; });
  return { correct };
}

// ---------------------------------------------------------------- the slow part

/** A new word, or one that was missed: no beat, no clock. The strike records it into the track. */
async function lesson(word, { again, slot, count, total }) {
  const line = word.simple;
  const tag = again ? `<b>TERUG</b>Back again: ${count} of ${total}` : `<b>NIEUW</b>New word ${count} of ${total}`;
  const base = { tag, nl: said(word), nlMax: 150, help: 'again' };
  board.slots.forEach((w, i) => pad(i, { label: i === slot ? '' : w?.en ?? '', look: i === slot || !w ? 'blank' : 'off' }));
  show(again ? { ...base, en: '<small>Do you still know it?</small>' } : base);
  replay = () => game.say(word, 'word');
  const spoken = game.say(word, 'word');
  await Promise.all([spoken, clock.after(again ? 2.2 : 0.7)]);
  if (stopping) return;
  const en = `${esc(word.en)}${word.literal ? `<small>literally: ${esc(word.literal)}</small>` : ''}`;
  const hook = again ? word.trap ?? word.hook ?? '' : word.hook ?? word.trap ?? '';
  const full = { ...base, en, sentence: marked(line), sentenceEn: line.en, hook };
  board.slots[slot] = word;
  pad(slot, { label: word.en, look: 'lit', pop: true });
  show({ ...base, en });
  const hit = struck({ accept: (i) => i === slot });
  let done = false;
  hit.then(() => { done = true; });
  await Promise.race([hit, clock.after(0.9)]);
  if (!done) {
    show(full);
    replay = () => game.say(word, 'simple');
    game.say(word, 'simple').then(() => {
      if (!done) el.tag.innerHTML = again ? '<b>SLA</b>Strike the lit block to repair the track' : '<b>SLA</b>Strike the lit block to record this word';
    });
  }
  const { stop, time } = await hit;
  replay = null;
  game.sound.hush();
  if (stop) return;
  if (!again) game.met(word);
  pad(slot, { label: word.en, look: 'right', was: said(word), pop: true });
  if (again) { const lane = track.earn(); if (lane) stage.pop(lane); }
  show({ ...full, tag: again ? '<b>HERSTELD</b>repaired' : '<b>OPGENOMEN</b>recorded' });
  const end = await voice.chop(word, transport.nextBeat(), transport.sixteenth, true);
  await clock.until(Math.max(end, time + 1.1));
}

async function lessons(name, fresh, back) {
  section(name);
  stage.set('lesson');
  stage.plain = true;
  stage.beats = null;
  track.mode = 'break';
  const list = [...back.map((word) => ({ word, again: true })), ...fresh.map((word) => ({ word, again: false }))];
  let slot = 0;
  for (const item of list) {
    if (stopping) break;
    const same = list.filter((l) => l.again === item.again);
    const old = board.slots.indexOf(item.word);
    await lesson(item.word, { ...item, slot: old >= 0 ? old : slot, count: same.indexOf(item) + 1, total: same.length });
    slot = (board.slots.indexOf(item.word) + 1) % 4;
  }
  stage.set('play');
}

// ---------------------------------------------------------------- build-up and drop

/** Snare roll over the player's own words, then nothing. One word in silence: the strike is the drop. */
async function buildAndDrop(deck, bpm) {
  const safe = deck.filter((t) => t.format !== 'gap' && !isNew(t.word)).sort((a, b) => game.chance(b.word) - game.chance(a.word));
  let turn = safe[0] ?? deck.find((t) => t.format !== 'gap');
  if (!turn) return false;
  board.deal(deck, turn);
  section('OPBOUW');
  const bars = 4;
  let start = 0;
  let sixteenth = 0;
  await transport.onBar((time, step) => {
    transport.bpm = bpm;
    base.half = false;
    track.half = false;
    track.hush = false;
    start = time;
    sixteenth = transport.sixteenth;
    track.startBuild(step, time, bars, sixteenth);
  });
  await clock.until(start);
  stage.plain = true;
  labels('plain', [0, 1, 2, 3]);
  const total = bars * 16 * sixteenth;
  $('bpm').textContent = `${bpm} BPM`;
  // the words earned so far, cut to the roll; never one that is about to be asked
  const asked = new Set(board.slots.map((w) => w?.id));
  const chops = earned.filter((w) => !asked.has(w.id)).slice(-6);
  const cues = chops.length ? [0, 8, 16, 24, 32, 36, 40, 44, 48, 50, 52, 54] : [];
  const rising = (async () => {
    for (let n = 0; n < cues.length; n++) {
      const word = chops[n % chops.length];
      const time = start + cues[n] * sixteenth;
      voice.stab(word, time, ((cues[n + 1] ?? 56) - cues[n]) * sixteenth * 0.95);
      await clock.until(time);
      if (stopping) return;
      show({ nl: said(word), en: esc(word.en), tag: 'Your words, sped up. Now read the four blocks.' });
    }
  })();
  if (!chops.length) show({ poster: true, nl: 'Read the four blocks', en: 'The next strike sets it off.' });
  const ticker = setInterval(() => { stage.fill = Math.min(1, Math.max(0, (clock.heard() - start) / total)); }, 40);
  await transport.onStep(track.build.step + bars * 16, () => { track.mode = 'off'; });
  await Promise.all([rising, clock.until(start + total)]);
  clearInterval(ticker);
  stage.fill = 0;
  section('');

  for (let tries = 0; !stopping; tries++) {
    labels('plain');
    asking = turn.word;
    const fresh = isNew(turn.word);
    const text = !clock.live || game.setting('muted') || fresh || (turn.format !== 'listen' && game.level < 3);
    const shape = text ? null : await voice.shape(turn.word);
    show({ help: '' });
    await clock.after(0.45);
    const at = clock.now() + 0.05;
    const ask = async () => { const t = clock.now() + 0.03; const end = await voice.say(turn.word, t); stage.waveTime = [t, end]; };
    ask();
    replay = ask;
    show({ nl: text ? said(turn.word) : '', wave: shape, tag: 'The music waits for you. Your strike is the drop.', help: 'again idea' });
    const hit = await struck({ from: at + 0.15, giveUp: true });
    replay = null;
    if (hit.stop) return false;
    const at0 = deck.indexOf(turn);
    if (at0 >= 0) deck.splice(at0, 1);
    const result = await settle({ word: turn.word, format: turn.format, hit, ms: (hit.time - at) * 1000, busy: false, textShown: text });
    if (result.correct) { await drop(turn.word, hit.pad); board.refill(hit.pad, deck); return true; }
    voice.say(turn.word, clock.now() + 0.7);
    await clock.after(3.4);
    turn = deck.filter((t) => t.format !== 'gap').sort((a, b) => game.chance(b.word) - game.chance(a.word))[0];
    if (!turn || tries >= 2) break;
    board.deal(deck, turn);
    show({ poster: true, nl: 'It will not drop yet', en: 'New blocks. Next word.' });
    labels('plain', [0, 1, 2, 3]);
    await clock.after(2.4);
  }
  transport.start();
  track.mode = 'groove';
  stage.plain = false;
  return false;
}

/** The strike itself is beat one. The block takes the whole canvas, breaks up, and the painting plays. */
async function drop(word, i) {
  const at = clock.now() + 0.01;
  transport.start(at);
  track.mode = 'show';
  track.half = false;
  track.hush = false;
  for (const lane of ['kick', 'clap', 'hat', 'bass']) if (track.lanes[lane] !== 'on') track.lanes[lane] = 'on';
  track.earn();
  if (clock.live) track.drop(at);
  transport.tick(); // the kick answers the hand now, not at the next timer
  section('DROP');
  stage.plain = false;
  const b = transport.beat;
  const cover = $('cover');
  if (!stage.calm.matches) {
    const box = stage.padBoxes[i];
    const cut = (inset, fill, colour, text) => {
      cover.style.clipPath = `inset(${inset})`;
      cover.style.background = fill;
      cover.style.color = colour;
      // on a tall screen the word climbs up the side, poster fashion
      const [across, up] = stage.tall ? [stage.h, stage.w] : [stage.w, stage.h];
      fit(cover.firstChild, text, across * 0.94, up * 0.8, { max: 900 });
    };
    cover.hidden = false;
    cut('0', PADS[i].fill, PADS[i].text, said(word));
    const chop = voice.chop(word, at + 2 * b, transport.sixteenth, true);
    await clock.until(at + 2 * b);
    cut(`0 ${Math.round(stage.w * 0.39)}px ${Math.round(stage.h * 0.4)}px 0`, PADS[i].fill, PADS[i].text, said(word));
    cover.firstChild.textContent = '';
    show({ nl: said(word), en: esc(word.en) });
    await clock.until(at + 3 * b);
    cut(`${box.y}px ${stage.w - box.x - box.w}px ${stage.h - box.y - box.h}px ${box.x}px`, PADS[i].fill, PADS[i].text, said(word));
    cover.firstChild.textContent = '';
    await clock.until(at + 4 * b);
    cover.hidden = true;
    await chop;
  } else voice.chop(word, at + 2 * b, transport.sixteenth, true);
  await jam();
}

/** Eight bars of reward: the earned words are the samples, and the pads play them. */
async function jam() {
  stage.set('wide');
  const mine = [...new Set(earned)].slice(-4);
  let end = 0;
  padEls.forEach((_, i) => (mine[i] ? pad(i, { label: said(mine[i]), was: mine[i].en }) : pad(i, { label: '', look: 'blank' })));
  show({ poster: true, nl: 'Play your own words', en: mine.length > 1 ? 'Every block is a word you earned. Hit them.' : 'You earned this one. Hit it.' });
  listen = (i, time) => {
    if (!mine[i]) return;
    voice.hush();
    voice.stab(mine[i], clock.now());
    show({ nl: said(mine[i]), en: esc(mine[i].en), tag: 'Every block is a word you earned. Hit them.' });
  };
  for (let n = 0; n < 7 && !stopping; n++) end = await transport.onBar();
  await clock.until(end);
  listen = null;
  stage.set('play');
}

// ---------------------------------------------------------------- the whole piece

const base = { half: true };

/** Take questions and new words from the engine until there is enough for one section. */
function pull(deck, fresh, asks, meets) {
  while (deck.length < asks && fresh.length < meets) {
    const turn = game.turn(FORMATS);
    if (!turn) return;
    if (turn.kind === 'meet') fresh.push(turn.word);
    else if (!deck.some((t) => t.word === turn.word)) deck.push(turn);
  }
}

/** Good Dutch gets one harder question per section: the Dutch word itself, out of a sentence. */
function harder(deck) {
  if (game.level < 2 || deck.some((t) => t.format === 'gap')) return;
  const turn = deck.slice(2).find((t) => !game.today.met.includes(t.word.id) && game.sentence(t.word));
  if (turn) turn.format = 'gap';
}

async function phrase(deck, asks) {
  await transport.onBar(() => { track.half = base.half; if (track.mode !== 'show') track.mode = 'groove'; track.hush = false; });
  labels('plain', [0, 1, 2, 3]);
  show({ poster: true, nl: 'Read the blocks', en: 'Then listen, and strike the meaning on the beat.' });
  for (let time = 0; time < 2.6; time += transport.bar) await transport.onBar(() => { track.mode = 'groove'; });
  let done = 0;
  while (deck.length && done < asks && !stopping) {
    const plain = deck.some((t) => t.format !== 'gap');
    const turn = (done === 3 || !plain) && deck.find((t) => t.format === 'gap') || board.next(deck) || deck[0];
    deck.splice(deck.indexOf(turn), 1);
    if (turn.format === 'gap') {
      await fill(turn);
      if (stopping) break;
      labels('plain');
      show({ tag: 'Back to the blocks' });
    } else {
      // the asked word must be on the board, whatever happened before
      if (!board.has(turn.word)) board.deal([turn, ...deck], turn);
      const result = await call(turn);
      if (!result) break;
      const changed = board.refill(board.slots.indexOf(turn.word), deck);
      if (!deck.length) break;
      labels('plain', changed);
      show({ tag: '' });
    }
    done++;
    track.half = base.half;
    await transport.onBar(); // one bar to read what is new
  }
}

async function sitting(minutes) {
  stopping = false;
  earned = [];
  missed = [];
  tight = strikes = 0;
  base.half = true;
  game.begin({ minutes });
  track.reset((Math.random() * 2 ** 30) | 0);
  track.onhit = (lane, cell, time) => stage.hit(lane, cell, time);
  board = new Board(game);
  $('pause').hidden = false;

  await teaser();
  const deck = [];
  const fresh = [];
  for (let part = 0; !stopping; part++) {
    pull(deck, fresh, SECTION, part ? 3 : 4);
    if (!deck.length && !fresh.length && !missed.length) break;
    const back = missed.splice(0, 4);
    const nothingToTeach = !fresh.length && !back.length;
    if (!nothingToTeach) {
      await lessons(part ? 'BREAK' : 'SOUNDCHECK', fresh.splice(0), back);
      if (stopping) break;
      pull(deck, fresh, SECTION, 3);
    }
    if (!deck.length) continue;
    harder(deck);
    board.deal(deck);
    if (part) {
      await buildAndDrop(deck, Math.min(190, DROP_BPM[game.level] + (part - 1) * 5));
      if (stopping) break;
    } else {
      section('GROOVE');
      stage.set('play');
      stage.plain = false;
      track.mode = 'groove';
    }
    if (deck.length) await phrase(deck, SECTION);
  }
  $('pause').hidden = true;
  await finale();
}

/** Two bars of where this is going, then the plug is pulled: a white canvas and one tick. */
async function teaser() {
  const bpm = START_BPM[game.level];
  const promised = Object.fromEntries(Object.keys(track.lanes).map((l) => [l, 'on']));
  const lanes = track.lanes;
  track.lanes = promised;
  track.mode = 'show';
  track.half = false;
  transport.bpm = 176;
  stage.set('wide');
  stage.plain = false;
  section('');
  padEls.forEach((_, i) => pad(i, { label: '' }));
  $('bpm').textContent = '176 BPM';
  const riff = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j', 'k', 'l'];
  riff.forEach((id, i) => track.add({ id, pos: ['NOUN', 'VERB', 'ADJ', 'ADV'][i % 4] }, i % 2 === 0));
  show({ poster: true, nl: 'This is where you are going', en: '' });
  const from = clock.now() + 0.03;
  transport.start(from);
  if (clock.live) track.drop(from);
  let end = from;
  for (let i = 0; i < 3; i++) end = await transport.onBar();
  track.mode = 'off';
  track.wrong(end);
  await clock.until(end);
  stage.set('play');
  track.lanes = lanes;
  track.notes = [];
  track.half = true;
  stage.plain = true;
  transport.bpm = bpm;
  $('bpm').textContent = `${bpm} BPM`;
  padEls.forEach((_, i) => pad(i, { label: '', look: 'blank' }));
  show({ poster: true, nl: 'You start with this', en: 'One tick. Every Dutch word you know adds to it.' });
  await clock.after(0.7);
  track.mode = 'tick';
  transport.start();
  await clock.after(2.3);
}

// ---------------------------------------------------------------- the finished painting

function frameOutro() {
  const { w, h, tall } = stage;
  const r = tall ? w * 0.47 : Math.min(h * 0.485, w * 0.275);
  const scroll = tall ? $('outro').scrollTop : 0;
  stage.frame = { x: tall ? w / 2 : w * 0.285, y: (tall ? w * 0.5 : h / 2) - scroll, r };
}

function title(words) {
  const pick = [...words].sort((a, b) => b.level - a.level || b.word.length - a.word.length).slice(0, 3).map((w) => w.word);
  if (!pick.length) return 'Compositie met stilte';
  return `Compositie met ${pick.length > 1 ? `${pick.slice(0, -1).join(', ')} en ${pick.at(-1)}` : pick[0]}`;
}

async function finale() {
  listen = null;
  game.sound.hush();
  stage.plain = false;
  stage.beats = null;
  track.hush = false;
  const bpm = Math.max(transport.bpm, 150);
  if (!stopping && track.notes.length) {
    // the last four bars belong to the whole track
    section('SLOT');
    stage.set('wide');
    padEls.forEach((_, i) => pad(i, { label: '' }));
    show({ poster: true, nl: 'Finished', en: 'Four bars. All yours.' });
    await transport.onBar(() => { track.mode = 'show'; track.half = false; transport.bpm = bpm; });
    let end = 0;
    for (let i = 0; i < 4; i++) end = await transport.onBar();
    track.drop(end);
    await clock.until(end);
  }
  track.mode = 'outro';
  track.half = true;
  transport.bpm = 132;
  transport.start();
  outro();
}

function outro() {
  const { today } = game;
  const words = [...today.right].map((id) => game.byId.get(id));
  const later = [...new Set([...today.wrong, ...today.met])].filter((id) => !today.right.has(id)).map((id) => game.byId.get(id));
  stage.set('outro');
  for (const node of [$('top'), el.word, $('pads')]) node.hidden = true;
  const name = title(words);
  const root = $('outro');
  root.hidden = false;
  root.scrollTop = 0;
  root.innerHTML = `
    <p id="plate" lang="nl" aria-live="polite"></p>
    <div class="panel">
      <div>
        <h2 lang="nl">${esc(name)}</h2>
        <p class="label">${new Date().getFullYear()}. Kick drum and Dutch on canvas. ${strikes ? `${strikes} strikes, ${tight} right on the beat.` : ''} ${strikes ? 'Strike a block in the painting to hear its word.' : 'Every painting starts like this.'}</p>
      </div>
      <div class="clip" id="clip"></div>
      <div class="row">
        <button class="slab" id="round" type="button">Another round</button>
        <button class="slab open" id="loop" type="button">Stop the loop</button>
        <button class="link" id="quiet" type="button"></button>
      </div>
      <div id="understood"></div>
    </div>`;
  const chip = (w, extra = '') => `<li><button type="button" class="${w.pos} ${extra}" data-id="${esc(w.id)}"><span lang="nl">${esc(said(w))}</span><small>${esc(w.en)}</small></button></li>`;
  $('understood').innerHTML = `
    ${words.length ? `<h3>You understood ${words.length} Dutch ${words.length === 1 ? 'word' : 'words'}. Red things, blue actions, yellow qualities, black adverbs.</h3><ul class="words">${words.map((w) => chip(w)).join('')}</ul>` : ''}
    ${later.length ? `<h3 style="margin-top:14px">Still wet paint. These come back next time.</h3><ul class="words">${later.map((w) => chip(w, 'later')).join('')}</ul>` : ''}`;
  frameOutro();
  root.onscroll = frameOutro;

  const tell = (word) => {
    $('plate').innerHTML = `${esc(said(word))}<small lang="en">${esc(word.en)}</small>`;
    speak(word, 'word');
  };
  root.onclick = (e) => {
    const button = e.target.closest('[data-id]');
    if (button) return tell(game.byId.get(button.dataset.id));
    if (e.target.closest('button, .clip')) return;
    const note = stage.blockAt(e.clientX, e.clientY);
    if (note) tell(note.word);
  };
  $('loop').onclick = () => {
    const on = track.mode === 'outro';
    track.mode = on ? 'off' : 'outro';
    $('loop').textContent = on ? 'Play the loop' : 'Stop the loop';
  };
  const muteLabel = () => { $('quiet').textContent = game.setting('muted') ? 'Turn sound on' : 'Mute'; };
  $('quiet').onclick = () => { mute(); muteLabel(); };
  muteLabel();
  $('round').onclick = async () => {
    game.sound.hush();
    root.hidden = true;
    root.innerHTML = '';
    for (const node of [$('top'), el.word, $('pads')]) node.hidden = false;
    track.mode = 'off';
    stage.set('play');
    await sitting(5);
  };
  podcast(words);
  game.flush();
}

const speak = (word, kind) => {
  track.duck(clock.now(), clock.now() + 0.4);
  return game.say(word, kind);
};

/** Real lines from the podcast: first only the voice, then the words, English when asked. */
async function podcast(words) {
  const clips = game.payoff(3);
  const kind = clips.length ? 'clip' : 'simple';
  const list = clips.length ? clips : words.slice(-2);
  const box = $('clip');
  if (!list.length) { box.hidden = true; return; }
  let n = 0;
  const load = async (wait) => {
    const word = list[n];
    const line = kind === 'clip' ? word.clip : word.simple;
    box.innerHTML = `
      <h3>${kind === 'clip' ? 'From the podcast, in the speaker’s own voice' : 'One of your words in a sentence'}${list.length > 1 ? `, ${n + 1} of ${list.length}` : ''}</h3>
      <p class="nl" lang="nl">Listen first.</p><p class="en"></p>
      <div class="row"><button class="link" data-do="play" type="button">Hear it</button><button class="link" data-do="en" type="button">Show English</button>${list.length > 1 ? '<button class="link" data-do="next" type="button">Next line</button>' : ''}</div>`;
    const text = box.querySelector('.nl');
    const reveal = () => { text.innerHTML = marked(kind === 'clip' ? { ...line, nl: line.text } : line); };
    box.querySelector('[data-do=play]').onclick = () => speak(word, kind).then(reveal);
    box.querySelector('[data-do=en]').onclick = () => { reveal(); box.querySelector('.en').textContent = line.en; };
    const next = box.querySelector('[data-do=next]');
    if (next) next.onclick = () => { n = (n + 1) % list.length; load(0); };
    if (wait) await clock.after(wait);
    if (!text.isConnected) return;
    const heard = await speak(word, kind);
    if (!heard) await clock.after(0.5);
    if (text.isConnected) reveal();
  };
  load(3.2);
}

// ---------------------------------------------------------------- the opening

function cover() {
  stage.set('cover');
  section('');
  const first = game.level === null;
  const start = async (run) => {
    listen = null;
    await clock.unlock();
    stage.forget(); // times from before the audio clock started
    mute(!!game.setting('muted'));
    await sitting(run);
  };
  if (first) {
    show({ poster: true, nl: 'How much Dutch do you know?', en: 'Strike a block. Then hear Dutch words, strike their meaning, and build a hardcore track.' });
    ['None yet', 'A little', 'A fair bit', 'A lot'].forEach((label, i) => pad(i, { label }));
    listen = (i) => { game.setLevel(i); start(5); };
  } else {
    show({ poster: true, nl: 'Strike a block to start', en: 'Hear the Dutch, strike the meaning, build the track.' });
    ['Short 3 minutes', 'Normal 5 minutes', 'Long 8 minutes', 'Change level'].forEach((label, i) => pad(i, { label }));
    listen = (i) => {
      if (i < 3) return start([3, 5, 8][i]);
      show({ poster: true, nl: 'How much Dutch do you know?', en: 'Words you have already practised keep their place.' });
      ['None yet', 'A little', 'A fair bit', 'A lot'].forEach((label, j) => pad(j, { label }));
      listen = (j) => { game.setLevel(j); start(5); };
    };
  }
}

/** Before the first tap there is no sound, but the painting already ticks. */
function frame() {
  clock.tick();
  if (stage.scene === 'cover' && transport.next === null) {
    const beat = Math.floor(clock.heard() / 0.45);
    if (stage.idle !== beat) { stage.idle = beat; stage.hit('tick', (beat % 4) * 4, clock.heard()); }
  }
  const mark = transport.at(clock.heard());
  if (mark) stage.bar = Math.floor(mark.step / 16) % 4;
  stage.draw();
  requestAnimationFrame(frame);
}

async function boot() {
  $('logo').innerHTML = lettering('Slagwerk');
  $('mute').textContent = 'Sound on';
  await document.fonts.load('900 40px Archivo').catch(() => {});
  try {
    game = await open({ game: 'slagwerk' });
  } catch (error) {
    el.nl.textContent = 'The words did not load';
    el.nl.style.fontSize = '40px';
    el.en.textContent = 'Check the connection and reload the page.';
    console.warn(error);
    return;
  }
  clock = new Clock(game.sound);
  // voice up, and a limiter at the very end, so a kick under a word never clips
  const { ctx, master, voice: speech } = game.sound;
  const limit = ctx.createDynamicsCompressor();
  Object.entries({ threshold: -4, knee: 2, ratio: 20, attack: 0.002, release: 0.08 }).forEach(([k, v]) => { limit[k].value = v; });
  master.disconnect();
  master.connect(limit).connect(ctx.destination);
  speech.gain.value = 1.5;
  transport = new Transport(clock);
  track = new Track(game.sound.ctx, game.sound.music);
  voice = new Voice(game.sound, track);
  stage = new Stage($('canvas'), track, clock);
  board = new Board(game);
  stage.onlayout = place;
  transport.onstep = (step, time) => track.play(step, time, transport.sixteenth);
  track.onhit = (lane, cell, time) => stage.hit(lane, cell, time);
  place();
  mute(!!game.setting('muted'));
  cover();
  setInterval(() => { if (!paused) { clock.tick(); transport.tick(); } }, 25);
  requestAnimationFrame(frame);
  window.slagwerk = { game, clock, transport, track, voice, stage, get board() { return board; }, get listening() { return !!listen; }, get asking() { return asking; }, strike };
}
boot();
