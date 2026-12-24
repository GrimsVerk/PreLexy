// Kelder: name it in Dutch and there is light.
import { open } from './engine/index.js';
import { World } from './world.js';
import { ROOMS, ORDER } from './rooms.js';
import { FACE, glyph } from './glyphs.js';
import { make, HET, HET_SMALL } from './things.js';
import { Stage } from './stage.js';
import { Cellar } from './audio.js';
import { Hands, bare } from './input.js';
import { upstairs } from './ending.js';

const $ = (id) => document.getElementById(id);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const pick = (list) => list[Math.floor(Math.random() * list.length)];
const squash = (t) => bare(t).replace(/[^a-z]/g, '');
const STARTERS = 'steen water donker trap kelder muur nat koud stil diep licht deur zwart onder nacht adem stap ijzer hout'.split(' ');

const world = new World($('base'), $('top')), hands = new Hands(), stage = new Stage(world);
world.still = matchMedia('(prefers-reduced-motion: reduce)').matches;
let game, audio, scary = true, lost = new Map();
const run = { rooms: [], depth: 0, stop: 0, place: 0, side: 1, asks: 0, lastEar: -9, told: {} };
export const ctx = { world, stage, hands, wait, pick, run, get game() { return game; }, get audio() { return audio; }, get lost() { return lost; }, say, live, het, goHome };

function live(text) { $('live').textContent = text; }
function say(w, kind = 'word', opts = {}) { return game.say(w, kind, { out: audio.voice ?? null, ...opts }); }
function where(html = '') { $('where').innerHTML = html; }

// --- set-up ---------------------------------------------------------------

function fit() {
  hands.stones = hands.touch || $('tiles').getAttribute('aria-pressed') === 'true';
  document.body.classList.toggle('stones', hands.stones);
  world.resize(hands.stones && !run.home ? 232 : 0);
}
function calm(on) {
  scary = !on;
  $('calm').textContent = on ? 'scarier' : 'less scary';
  world.night = on ? 0.05 : 0;
  Object.assign(world.het, { small: on, mask: on ? HET_SMALL : HET });
  if (audio) audio.scary = scary;
}
function mute(on) {
  $('sound').textContent = on ? 'sound off' : 'sound on';
  $('sound').setAttribute('aria-pressed', String(!on));
  run.muted = on;
  if (game.sound.context) game.sound.master.gain.value = on ? 0 : 1;
}
/** First touch: phones allow sound only now. */
async function wake() {
  if (audio.on) return;
  await game.sound.unlock();
  audio.start(); audio.scary = scary; mute(!!run.muted);
}

function frame(now) {
  if (!document.hidden) { tick(now); world.frame(now); }
  requestAnimationFrame(frame);
}
let before = 0;
function tick(now) {
  const dt = Math.min(0.1, (now - before) / 1000), h = world.het; before = now;
  if (run.pressure) {
    // it only comes for words you have met, and it cannot do more than whisper
    h.want = Math.min(scary ? 1 : 0.6, h.want + dt / (scary ? 34 : 60));
    if (h.near > (scary ? 0.95 : 0.57)) { h.want = h.near = 0.3; hands.push({ type: 'whisper' }); }
  }
  audio?.presence(h.hidden ? 0 : Math.max(0.08, h.near), h.side);
}
function het({ hidden, near, at = null, glow = 1 } = {}) {
  const h = world.het;
  if (hidden !== undefined) h.hidden = hidden;
  if (near !== undefined) h.want = near;
  h.at = at; h.glow = glow;
  const text = [...lost.values()].map((w) => `${w.word} `).join('') || 'het ';
  h.text = [...text].map(glyph); h.full = Math.min(1, lost.size / 5);
}
const keep = () => game.setting('lost', [...lost.keys()]);

// --- one question ----------------------------------------------------------

/** How much of the word is still carved in the stone: some letters, the first, none. */
function rung(w) {
  const t = game.today, id = w.id, st = game.state(w), isNew = t.met.includes(id);
  if (isNew && !(t.rights[id] > 0)) return 'some';
  if (isNew || t.wrong.has(id)) return 'first';
  if (st?.guess) return game.level <= 1 ? 'first' : 'none';
  return game.strength(w) < 2 ? 'some' : 'none';
}
function carved(target, r) {
  const given = new Set();
  if (r === 'some') [...target].forEach((c, i) => (i % 2 === 0 || c === ' ') && (i < target.length - 1 || target.length < 3) && given.add(i));
  if (r === 'first') given.add(0);
  return given;
}
/** One more letter, from the left. */
function reveal(line) {
  for (let i = 0; i < line.target.length; i++) if (!line.given.has(i)) { line.given.add(i); return true; }
  return false;
}

/** Put a thing in front of the player, sized to the window. */
function place(w, { centre = 0.34, size = 1, d = 6 } = {}) {
  const wide = world.W > 700, side = (run.side = -run.side), probe = make(w, {}), k = (d * world.r) / world.f;
  const px = Math.min(world.W * (wide ? 0.44 : 0.84), world.view * 0.52 * probe.mask.ratio) * size;
  const off = wide && run.name !== 'gang' ? side * world.W * 0.1 : 0;
  world.het.side = -side;
  const o = { ...probe, x: world.cam.x + off * k, z: world.cam.z + d, y: world.cam.y + (world.view / 2 - centre * world.view) * k, w: px * k };
  world.things.push(o);
  return o;
}
function light(o, power = 11, rest = 0.3) {
  o.want = 1; o.heat = 1.35; o.rest = 0.55; o.litAt = world.time; o.lit = Math.max(o.lit, 0.25);
  if (o.named) { o.w *= Math.min(1.6, o.named.ratio / o.mask.ratio); o.mask = o.named; o.w = Math.min(o.w, (world.W * 0.9 * 6 * world.r) / world.f); }
  const l = world.lamp(o.x, Math.max(0.8, o.y + 0.2), o.z - 1.1, { fade: 0.75 });
  world.bloom(l, power, rest);
  return l;
}
const wordLine = (w, target, r, extra = {}) => ({ target, given: carved(target, r), length: r === 'some', article: w.article && target === w.word ? w.article.split('/')[0] : '', showArt: r === 'some', art: '', typed: '', mode: 'type', ...extra });
const meaning = (w) => [{ text: w.en, size: 46, v: 0.86, gap: 2 }, { text: w.def.replace(/\.$/, ''), size: 19, italic: true, v: 0.6, gap: 10 }];
const sentence = (w) => {
  const s = w.simple, a = s.gap ? s.gap[0].length : -1, marks = s.gap ? s.gap.map((p, i) => [s.gap.slice(0, i).join('').length, p.length, i % 2]).filter((m) => m[2]).map(([p, n]) => [p, p + n]) : [];
  return [{ text: s.nl, size: 25, v: 0.74, marks: a < 0 ? [] : marks, gap: 1 }, { text: s.en, size: 17, italic: true, v: 0.5 }];
};
const ACTS = [['enter', 'enter', 'light it', true], ['hint', '→', 'one letter'], ['pass', '↓', 'I don’t know']];

/** Type along until the word stands there. For new words, and for words just lost. */
async function trace(w, line, target = line.target) {
  hands.lay({ need: target, decoys: 2, acts: [['enter', 'enter', 'go on', false]] });
  for (;;) {
    const e = await hands.next();
    if (e.type === 'enter' || e.type === 'pass') break;
    if (e.type === 'article') line.art = e.a === line.article ? e.a : line.art;
    if (e.type === 'back') { line.typed = line.typed.slice(0, -1); audio.erase(); }
    if (e.type === 'letter') {
      if (e.c === ' ') { if (line.article && squash(line.typed) === line.article) { line.art = line.article; line.typed = ''; } continue; }
      if (target[line.typed.length] === ' ') line.typed += ' ';
      if (line.typed.length >= target.length) line.typed = '';
      line.typed += e.c; line.last = performance.now(); audio.spark(line.typed.length - 1); world.hand = 0.35 + 0.1 * line.typed.length;
    }
    const typing = line.article && line.article.startsWith(squash(line.typed)) && !line.art;
    line.bad = new Set(typing ? [] : [...line.typed].map((c, i) => (bare(target[i] ?? '') === c ? -1 : i)).filter((i) => i >= 0));
    if (squash(line.typed) === squash(target)) break;
  }
  hands.rest();
}

/** A new word: an inscription, a candle, all the time you want. */
async function meet(w) {
  const o = place(w, { centre: 0.27, size: 0.82 });
  const flame = world.lamp(o.x + 0.9, o.y - 0.7, o.z - 1.3, { rest: 2.6, fade: 1.6 });
  het({ hidden: true, near: 0 });
  const line = wordLine(w, w.word, 'some', { small: true }); line.given = new Set([...w.word].keys());
  const cue = { text: run.met ? 'type it, to take it with you' : hands.stones ? 'An inscription. Tap the letters to take the word with you.' : 'An inscription. Type the word to take it with you.', size: 18, v: 0.55, italic: true, delay: 400 };
  const first = [{ text: w.en, size: 38, v: 0.84, delay: 500, gap: 2 }];
  const hook = [w.literal && `= ${w.literal}. `, w.hook].filter(Boolean).join('');
  const rest = [...first, hook && { text: hook, size: 19, italic: true, v: 0.62, delay: 300, gap: 10 }, ...sentence(w), { ...cue, delay: 600 }];
  stage.show({ word: line, at: 0.6, below: [...first, cue] });
  live(`New word: ${w.article ?? ''} ${w.word}, ${w.en}`);
  let going = true;
  const talk = (async () => {
    await wait(350); await say(w); if (!going) return;
    stage.show({ word: line, at: 0.6, below: rest });
    await wait(500); if (going) await say(w, 'simple');
  })();
  await trace(w, line);
  going = false; run.met = true;
  game.met(w); note(w, true);
  Object.assign(line, { mode: 'lit', art: line.article, litAt: performance.now(), bad: null });
  stage.show({ word: line, at: 0.6, below: rest.slice(0, -1) });
  flame.rest = 0.3; light(o, 8); audio.bloom(); world.hand = 0;
  await wait(180); await Promise.all([say(w), hands.pause(1500)]); await talk;
}

/** The wrong word lights the wrong thing, for a moment. */
async function wrongThing(typed, o) {
  const key = squash(typed.replace(/^(de|het) /, '')), other = game.words.find((x) => squash(x.word) === key);
  audio.out_();
  if (!other) { stage.say({ text: `“${typed.trim()}” lights nothing here.`, size: 21, v: 0.7 }); await hands.pause(900); return; }
  const t = place(other, { centre: 0.32, size: 0.9, d: 5 }), nl = `${other.article ? `${other.article.split('/')[0]} ` : ''}${other.word}`;
  run.side = -run.side; world.het.side = -world.het.side;
  o.shown = 0; const l = light(t, 5, 0); l.fade = 1.2; audio.flicker(); say(other);
  const line = {
    NOUN: [`That was ${nl}: ${other.en}. It looks at you, and goes out.`, `${nl} is ${other.en}. For a moment there is one here. It leaves.`, `You lit ${nl}: ${other.en}. It seems as confused as you are.`],
    VERB: [`${nl} is ${other.en}. The dark does that, once, politely.`, `${nl} means ${other.en}. Something nearby does, and stops.`],
  }[other.pos] ?? [`${nl} means ${other.en}. For a moment the cellar is exactly that.`, `${nl}: ${other.en}. True, but not what is standing here.`];
  stage.say({ text: pick(line), size: 22, v: 0.8 }); live(line[0]);
  await hands.pause(2500, 700);
  t.want = 0; t.shown = 0; audio.out_(); o.shown = 1;
  setTimeout(() => (world.things = world.things.filter((x) => x !== t)), 1500);
}

function marksOff(typed, target) { // which typed letters are not part of the word, by longest common run
  const a = [...typed], b = [...bare(target)], L = Array.from({ length: a.length + 1 }, () => Array(b.length + 1).fill(0));
  for (let i = a.length - 1; i >= 0; i--) for (let j = b.length - 1; j >= 0; j--) L[i][j] = a[i] === b[j] ? 1 + L[i + 1][j + 1] : Math.max(L[i + 1][j], L[i][j + 1]);
  const bad = new Set(); let i = 0, j = 0;
  while (i < a.length) { if (j < b.length && a[i] === b[j]) { i++; j++; } else if (j < b.length && L[i][j + 1] >= L[i + 1][j]) j++; else bad.add(i++); }
  return bad;
}

/** Something stands there. Name it. `door`: the sentence on a door, with a hole in it. */
async function ask(w, door = null) {
  const target = door ? door.form.toLowerCase() : w.word, r = rung(w), line = wordLine(w, target, r, door ? { article: '', showArt: false } : {}), begin = performance.now();
  let o = null, behind = null, misses = 0, nears = 0, hints = 0, verdict = null, correct = null;
  if (door) {
    const s = door.s, hole = '_'.repeat(Math.max(4, Math.min(9, target.length)));
    let text = '', marks = [];
    s.gap.forEach((p, i) => { if (i % 2) { marks.push([text.length, text.length + hole.length]); text += hole; } else text += p; });
    door.above = [{ text: 'The door has a sentence on it. One word is missing.', size: 18, italic: true, v: 0.5, gap: 12 }, { text, size: 31, v: 0.84, marks, gap: 3 }, { text: s.en, size: 19, italic: true, v: 0.62, gap: 12 }];
    if (audio.on) { behind = audio.behind(); say(w, s.kind, { out: behind }); }
    world.lamp(0.2, 1.2, world.room.end - 1.5, { i: 0, rest: 1.2, fade: 1.2 });
  } else o = place(w);
  const above = door ? door.above : meaning(w);
  const lead = run.asks++ ? null : { text: hands.stones ? 'Something is here. Name it in Dutch.' : 'Something is here. Type its Dutch name.', size: 19, italic: true, v: 0.6 };
  stage.show({ above, word: line, below: [lead ?? ((run.told[r] = (run.told[r] ?? 0) + 1) > 2 ? null : r === 'some' ? { text: 'some of it is still carved here', size: 17, italic: true, v: 0.42 } : r === 'first' ? { text: 'only the first letter is left', size: 17, italic: true, v: 0.42 } : null)] });
  live(door ? door.s.en : `Name it in Dutch: ${w.en}. ${w.def}`);
  het({ hidden: false, near: Math.min(0.45, 0.06 + lost.size * 0.07) });
  const lay = () => hands.lay({ need: target, decoys: { some: 3, first: 6, none: 8 }[r], article: !!w.article && !door, acts: ACTS });
  lay();
  run.pressure = r !== 'some';

  const quiet = () => { run.pressure = false; hands.rest(); };
  const miss = async (typed) => {
    misses++; quiet(); line.mode = 'fall'; line.fallAt = performance.now(); world.hand = 0;
    world.het.want = Math.min(0.8, world.het.want + 0.22);
    await wait(320); line.typed = ''; line.art = ''; line.bad = null; line.mode = 'hold';
    if (o) await wrongThing(typed, o); else { audio.out_(); stage.say({ text: meansOther(typed), size: 21, v: 0.75 }); await hands.pause(2200, 600); }
  };
  while (correct === null) {
    const e = await hands.next();
    if (e.type === 'whisper') {
      hints++; reveal(line);
      stage.say({ text: `HET, close to your ear: “${line.target.slice(0, Math.max(...line.given) + 1)}…”`, size: 21, italic: true, v: 0.75 }); audio.steal();
    } else if (e.type === 'hint') {
      hints++; reveal(line); audio.flicker(); world.hand = 0.5;
    } else if (e.type === 'back') { line.bad = null; if (line.typed) line.typed = line.typed.slice(0, -1); else line.art = ''; audio.erase(); world.hand = Math.max(0, (world.hand ?? 0) - 0.12); } else if (e.type === 'article') { line.art = line.art === e.a ? '' : e.a; audio.spark(0); } else if (e.type === 'letter') {
      if (line.bad) { line.bad = null; }
      if (e.c === ' ') { if (w.article && !line.art && /^(de|het)$/.test(line.typed)) { line.art = door ? '' : line.typed; line.typed = ''; } continue; }
      if (line.typed.length >= 20) continue;
      if (target[line.typed.length] === ' ') line.typed += ' ';
      line.typed += e.c; line.last = performance.now(); audio.spark(line.typed.length - 1); world.hand = Math.min(1.5, 0.3 + 0.14 * line.typed.length);
    } else if (e.type === 'tap') { if (door && behind) say(w, door.s.kind, { out: behind }); continue; }

    const typed = `${line.art ? `${line.art} ` : ''}${line.typed}`;
    // the light needs no Enter: the last right letter is the switch
    const hit = door && squash(line.typed) === squash(target) ? 'right' : line.typed && e.type !== 'back' ? game.check(w, typed) : 'wrong';
    if (hit === 'right') { correct = true; continue; }
    if (hit === 'article') { correct = true; if (door) continue; verdict = await article(w, line, o); continue; }
    if (e.type === 'pass') { misses = 2; } else if (e.type === 'enter' && line.typed) {
      if (hit === 'near' || (door && marksOff(line.typed, target).size <= 1 && Math.abs(line.typed.length - target.length) <= 1)) {
        verdict = 'near'; line.bad = marksOff(line.typed, target); audio.flicker();
        const l = o && world.lamp(o.x, o.y, o.z - 1, { rest: 0, fade: 3, shadows: false }); if (l) l.i = 3;
        if (++nears > 2) reveal(line);
        stage.say({ text: line.bad.size ? 'It flickers. Nearly: look at the marked letter.' : 'It flickers. Nearly: a letter is missing.', size: 21, v: 0.8 });
      } else if (hit === 'twin') {
        const first = !line.given.has(0); if (first) reveal(line);
        audio.flicker(); stage.say({ text: `Also true: ${typed} can mean that. But it is not the name of this one.`, size: 21, v: 0.8 }); line.typed = ''; line.art = '';
      } else {
        await miss(typed);
        if (misses < 2) {
          if (r !== 'some') { reveal(line); if (r === 'first') reveal(line); }
          stage.say({ text: 'It is still here. Once more.', size: 19, italic: true, v: 0.6 });
          line.mode = 'type'; lay(); run.pressure = r !== 'some';
        }
      }
    } else if (e.type === 'enter') stage.say({ text: 'Type a word first. Or take one letter.', size: 19, italic: true, v: 0.6 });
    if (misses >= 2) correct = false;
  }
  quiet();
  const ms = performance.now() - begin, helped = line.given.size / target.length;
  // letters that were given are not remembered: only what the player supplied counts as recall
  const full = correct && misses === 0 && (r === 'some' || helped < 0.6);
  const format = r === 'some' || hints ? 'choose' : door ? 'gap' : 'produce';
  const res = game.answer(w, full, { format, ms, verdict: verdict ?? (full ? 'right' : 'wrong') });
  note(w, full);

  if (!correct) { await stolen(w, line, o, door); return door && opened(w, door, behind); }
  await won(w, line, o, { door, verdict, res, full });
  if (door) await opened(w, door, behind);
}
function meansOther(typed) {
  const k = squash(typed), x = game.words.find((q) => squash(q.word) === k);
  return x ? `${x.word} means ${x.en}. The door does not want that.` : `“${typed.trim()}” does not fit the hole.`;
}

/** The noun is right, but loose: it still wants its article. */
async function article(w, line, o) {
  const right = w.article.split('/');
  let a = line.art;
  if (!a) {
    line.mode = 'hold'; if (o) { o.want = 0.55; o.heat = 0.5; } audio.flicker();
    stage.say({ text: 'It is there, but loose. de or het?', size: 25, v: 0.86 });
    hands.lay({ need: 'dehet', decoys: 0, article: true, acts: hands.stones ? [] : [['article-de', 'd', 'de'], ['article-het', 'h', 'het']] });
    if (hands.stones) $('stones').querySelectorAll('button').forEach((b) => (b.classList.contains('article') ? (b.style.gridColumn = 'span 3') : b.remove()));
    while (!a) { const e = await hands.next(); a = e.type === 'article' ? e.a : e.type === 'article-de' || e.c === 'd' ? 'de' : e.type === 'article-het' || e.c === 'h' ? 'het' : e.type === 'enter' || e.type === 'pass' ? '?' : ''; }
    hands.rest();
  }
  if (right.includes(a)) { line.said = null; return 'right'; }
  line.said = a === 'het' ? 'It is there, but it is not HET. It is de.' : a === 'de' ? 'It is there, but it is not DE. This one belongs to HET.' : `It is ${right[0]}.`;
  return 'article';
}

async function won(w, line, o, { door, verdict, full }) {
  const mine = lost.has(w.id) && full;
  if (o) light(o); else { const l = world.lamp(0, 1.9, world.room.end - 1.2, { fade: 0.6 }); world.bloom(l, 12, 0.8); }
  if (mine) { lost.delete(w.id); keep(); const h = world.hetAt; if (h) world.send(w.word, h, { x: world.W / 2, y: stage.y ?? 500 }, { size: 30, v: 1, end: 2 }); audio.back(); }
  audio.bloom(); world.hand = 0;
  Object.assign(line, { mode: 'lit', target: door ? line.target : w.word, art: door ? '' : line.article, litAt: performance.now(), bad: null });
  het({ hidden: false, near: 0 }); if (mine) setTimeout(() => (world.het.hidden = true), 700);
  const note = line.said ?? (mine ? pick(['HET lets go of it. It is yours again.', 'You took that one back.']) : null);
  stage.show({ word: line, above: door ? door.above.slice(1) : [{ text: w.en, size: 34, v: 0.8 }], below: [note && { text: note, size: 22, v: 0.86 }, ...(door ? [] : sentence(w))] });
  if (door) return;
  await wait(140); await Promise.all([say(w), hands.pause(note ? 2600 : 1900)]);
  void verdict;
}

/** Missed: the word goes to HET. You see it once more, write it once, and will meet it again below. */
async function stolen(w, line, o, door) {
  lost.set(w.id, w); keep(); audio.steal();
  het({ hidden: false, near: 0.5 });
  Object.assign(line, { mode: 'type', typed: '', target: door ? line.target : w.word, length: true, showArt: !door, given: new Set([...line.target].keys()), bad: null, art: '' });
  stage.show({ above: door ? door.above.slice(1) : [{ text: w.en, size: 34, v: 0.8 }], word: line, below: [{ text: run.taught ? 'HET has this one now. Write it down before it is gone.' : 'HET lives down here and collects missed words. Write this one down before it is gone; you will meet it again below.', size: 20, v: 0.78 }, w.trap ? { text: w.trap, size: 18, italic: true, v: 0.55, delay: 500 } : null] });
  live(`It was ${w.article ?? ''} ${w.word}.`);
  run.taught = true;
  await wait(200); say(w);
  await trace(w, line);
  world.hand = 0; if (o) { light(o, 5); o.rest = 0.3; } audio.bloom();
  Object.assign(line, { mode: 'lit', art: door ? '' : line.article, litAt: performance.now(), bad: null });
  await Promise.all([say(w), hands.pause(1000)]);
  const h = world.hetAt; if (h) world.send(w.word, { x: world.W / 2, y: stage.y }, h);
  stage.show({}); het({ hidden: false, near: 0.25 }); await wait(world.still ? 100 : 650);
}

/** HET talks in the dark. This time you answer in English. */
async function ear(w) {
  const line = { target: w.en.split(/[,(]/)[0].trim(), given: new Set(), length: false, article: '', art: '', typed: '', mode: 'type' }, begin = performance.now();
  het({ hidden: false, near: 0.3, at: { x: 0, z: world.cam.z + 6.4 } });
  stage.show({ above: [{ text: 'HET says something.', size: 34, v: 0.84, gap: 2 }, { text: 'What does it mean, in English?', size: 21, italic: true, v: 0.62, gap: 12 }], word: line });
  const speak = () => { world.ripple = { from: world.time }; return say(w); };
  await wait(700);
  hands.lay({ all: true, acts: [['enter', 'enter', 'answer', true], ['again', '', 'say it again'], ['pass', '↓', 'I don’t know']] });
  live('Listen, and type what the Dutch word means in English.'); speak();
  let ok = null;
  while (ok === null) {
    const e = await hands.next();
    if (e.type === 'again' || e.type === 'tap' || e.type === 'hint' || (e.type === 'enter' && !line.typed)) { speak(); continue; }
    if (e.type === 'back') { line.typed = line.typed.slice(0, -1); audio.erase(); }
    if (e.type === 'letter' && line.typed.length < 24 && !(e.c === ' ' && !line.typed)) { line.typed += e.c; line.last = performance.now(); if (e.c !== ' ') audio.spark(line.typed.length - 1); }
    if (e.type === 'pass') ok = false;
    if (line.typed && e.type !== 'back') { const v = game.check(w, line.typed, 'en'); if (v === 'right' || (v === 'near' && e.type === 'enter')) ok = true; else if (e.type === 'enter') ok = false; }
  }
  hands.rest();
  const typed = line.typed.trim(), other = !ok && typed ? game.words.find((x) => x !== w && game.check(x, typed, 'en') === 'right') : null;
  game.answer(w, ok, { format: 'listen', ms: performance.now() - begin }); note(w, ok); run.lastEar = run.asks;
  het({ hidden: ok, near: ok ? 0 : 0.45 }); world.ripple = null;
  const o = place(w), shown = wordLine(w, w.word, 'some');
  Object.assign(shown, { mode: 'lit', art: shown.article, litAt: performance.now() });
  if (ok) { light(o); audio.bloom(); if (lost.delete(w.id)) keep(); } else { light(o, 4); audio.out_(); lost.set(w.id, w); keep(); }
  const why = ok ? null : other ? `“${typed}” would be ${other.article ? `${other.article} ` : ''}${other.word}. You heard ${w.word}.` : 'HET keeps it, for now. You will hear it again.';
  stage.show({ above: [{ text: w.en, size: 40, v: 0.86 }], word: shown, below: [why && { text: why, size: 21, v: 0.8 }, ...sentence(w)] });
  await wait(200); await Promise.all([say(w), hands.pause(ok ? 1900 : 3400)]);
  if (!ok) { const h = world.hetAt; if (h) world.send(w.word, { x: world.W / 2, y: stage.y }, h); audio.steal(); await wait(500); }
}

/** The door gives. The voice behind it, a mumble until now, comes clear. */
async function opened(w, door, behind) {
  const s = door.s, line = stage.word;
  audio.door();
  const begin = performance.now(), dur = world.still ? 1 : 1100;
  world.lamp(0, 1.6, world.room.end - 0.7, { i: 0, rest: 2.2, fade: 2, shadows: false });
  const swing = new Promise((done) => { const f = (n) => { const k = Math.min(1, (n - begin) / dur); world.door = k * k * (3 - 2 * k); world.dirty = true; if (k < 1) requestAnimationFrame(f); else done(); }; requestAnimationFrame(f); });
  let text = '', marks = []; s.gap.forEach((p, i) => { if (i % 2) marks.push([text.length, text.length + p.length]); text += p; });
  stage.show({ word: null, at: 0.8, above: [], below: [{ text, size: 33, v: 0.86, marks, gap: 4 }, { text: s.en, size: 20, italic: true, v: 0.62, gap: 10 }, line && squash(door.form) !== squash(w.word) ? { text: `${door.form} is a form of ${w.word}, ${w.en}`, size: 18, v: 0.6 } : { text: `${w.word}: ${w.en}`, size: 18, v: 0.6 }] });
  if (behind) { game.sound.hush(); behind.frequency.setTargetAtTime(9000, audio.c.currentTime + 0.3, 0.25); await wait(350); await Promise.all([say(w, s.kind, { out: behind }), swing, hands.pause(2600)]); await hands.pause(500, 0); } else { await swing; await hands.pause(2800); }
}

// --- the descent -----------------------------------------------------------

function note(w, ok) { const r = run.rooms.at(-1); if (r) { const had = r.words.find((x) => x.w === w); if (had) had.ok = ok; else r.words.push({ w, ok }); } }

async function descend() {
  const name = ORDER[run.depth % ORDER.length], first = !run.rooms.length;
  run.depth++; run.name = name; run.stop = 0;
  stage.show({}); hands.clear();
  await world.fade(0, first ? 500 : 350);
  const R = ROOMS[name];
  het({ hidden: true, near: 0 }); world.het.near = 0;
  world.enter(name); world.lamp(-0.6, 2.4, -1.2, { i: 0.8, rest: 0.35, fade: 0.2 });
  world.setBank(bank());
  run.rooms.push({ name, depth: run.depth, words: [] });
  where(`<b>−${run.depth}</b> ${R.nl}`);
  stage.show({ at: 0.4, below: [{ text: `−${run.depth}`, size: 26, v: 0.5, gap: 0 }, { text: R.nl, size: 66, v: 0.8, gap: 4 }, { text: R.en, size: 21, italic: true, v: 0.5 }] });
  live(`Floor minus ${run.depth}: ${R.en}`);
  for (let i = 0; i < 4; i++) { audio.foot(i, R.wet && i > 1); await hands.pause(330, 0); }
  await hands.pause(350, 0);
  stage.show({}); await world.fade(1, 450);
}
function bank() {
  const mine = game.familiar().filter((w) => game.strength(w) >= 2 || game.today.met.includes(w.id)).map((w) => bare(w.word)).slice(0, 60);
  return mine.length > 11 ? mine : [...mine, ...mine, ...STARTERS];
}
async function onward() {
  const R = world.room, wet = R.wet; run.stop++;
  stage.show({}); 
  // what you named stays: it drifts to the side and glows a while
  for (const t of world.things) {
    if (!t.want || world.W < 700 || run.name === 'gang' || t.to) { t.shown = 0; continue; }
    const s = Math.sign(t.x - world.cam.x) || 1, k = 3.7 * world.r / world.f;
    t.rest = 0.12; t.to = { x: world.cam.x + s * world.W * 0.4 * k, y: t.y - 0.1, w: Math.min(t.w * 0.42, world.W * 0.2 * k) };
  }
  const z = run.stop === 3 ? R.end - 6.4 : world.cam.z + R.step;
  await world.walk({ z }, 1000, (i) => audio.foot(i, wet));
  world.things = world.things.filter((t) => t.z > world.cam.z);
}
async function through() {
  stage.show({}); if (world.door < 1) { audio.door(); world.door = 1; world.dirty = true; }
  world.walk({ z: world.room.end - 1.5 }, 900, (i) => audio.foot(i, world.room.wet)); await wait(world.still ? 100 : 520);
}

async function sitting() {
  run.rooms = []; run.home = false; run.depth = game.setting('depth') ?? 0; run.asks = 0; run.lastEar = -9;
  fit(); audio.below();
  game.begin({ minutes: 4, maxNew: 5, due: 10 });
  await descend();
  for (let t; (t = game.turn(['produce'])); ) {
    const w = t.word;
    if (t.kind === 'meet') await meet(w);
    else {
      const s = game.sentence(w), r = rung(w), atDoor = run.stop === 3;
      const canHear = audio.on && !run.muted && w.audio && r !== 'some' && !game.today.met.includes(w.id);
      if (atDoor && s) await ask(w, { s, form: s.gap.filter((_, i) => i % 2).join(' ') });
      else if (canHear && run.asks - run.lastEar >= 3 && run.asks > 1 && Math.random() < 0.6) await ear(w);
      else await ask(w);
    }
    if (run.stop === 3) { await through(); if (game.stats().left) await descend(); } else if (game.stats().left) await onward();
  }
  game.setting('depth', run.depth);
  run.pressure = false;
  await upstairs(ctx);
  sitting();
}
function goHome() { run.home = true; hands.clear(); where(''); fit(); }

// --- the first minute ------------------------------------------------------

async function opening() {
  const first = game.level === null;
  world.enter('hal'); world.setBank(bank()); world.cam.pitch = 0.1; world.dirty = true;
  world.lamp(0.5, 1.2, 2.2, { i: 1.3, rest: 1.3, shadows: false });
  het({ hidden: true });
  const line = { target: 'licht', given: new Set([0, 1, 2, 3, 4]), length: true, article: '', art: '', typed: '', mode: 'type' };
  // in a frame (an artifact) the page around it keeps the keyboard until the first click
  const deaf = !hands.stones && window !== window.parent && !document.hasFocus();
  const tell = (how) => { stage.show({ at: 0.62, word: line, above: [{ text: first ? 'It is dark.' : 'It is dark again.', size: 34, v: 0.72, gap: 16 }], below: [{ text: how, size: 23, v: 0.7 }] }); live(how); };
  const how = first ? (hands.stones ? 'Tap these letters. The word means light.' : 'Type this word. It means light.') : hands.touch ? 'Tap anywhere.' : 'Press any key.';
  tell(deaf ? 'Click anywhere to step in.' : how);
  if (deaf && first) addEventListener('focus', () => line.typed || tell(how), { once: true });
  hands.lay({ need: 'licht', decoys: 1, acts: [] });
  for (;;) {
    const e = await hands.next();
    wake();
    if (!first || e.type === 'enter') { for (const c of 'licht'.slice(line.typed.length)) { line.typed += c; audio.spark(line.typed.length); await wait(45); } break; }
    if (e.type === 'back') line.typed = line.typed.slice(0, -1);
    if (e.type === 'letter' && e.c === 'licht'[line.typed.length]) { line.typed += e.c; line.last = performance.now(); audio.spark(line.typed.length); world.hand = 0.3 + line.typed.length * 0.22; } else if (e.type === 'letter') audio.flicker();
    if (line.typed === 'licht') break;
  }
  hands.rest(); hands.clear();
  // the whole cellar, at once
  Object.assign(line, { mode: 'lit', litAt: performance.now() });
  world.hand = 0; stage.show({ at: 0.62, word: line });
  await wait(world.still ? 0 : 60);
  audio.bloom(true);
  const a = world.lamp(0, 3.6, 7.5, { fade: 0.22 }); world.bloom(a, 52, 7, 17);
  for (const [z, d] of [[16, 500], [26, 950]]) setTimeout(() => world.bloom(world.lamp(0, 5, z, { fade: 0.2 }), 60, 9, 20), world.still ? 0 : d);
  het({ hidden: false, at: { x: 0.2, z: 21, y: 0 } });
  await hands.pause(first ? 2300 : 1100);
  if (first) await level();
  world.het.hidden = true;
}
async function level() {
  const list = [['niets', 'nothing. I am new', 0], ['beetje', 'a bit', 1], ['genoeg', 'enough to get by', 2], ['veel', 'a lot', 3]], box = $('choices');
  stage.show({ at: hands.touch ? 0.28 : 0.3, below: [{ text: 'In this cellar, a Dutch word is a lamp.', size: 32, v: 0.95 }, { text: 'How much Dutch are you carrying?', size: 24, v: 0.78, delay: 500 }] });
  box.textContent = ''; box.hidden = false; run.home = true; fit();
  for (const [nl, en, n] of list) { const b = document.createElement('button'), s = document.createElement('b'); b.type = 'button'; s.textContent = nl; b.append(s, en); b.addEventListener('click', () => hands.push({ type: 'level', n })); box.append(b); }
  hands.open = true; hands.queue = []; stage.also = world.H;
  let typed = '', n = null;
  while (n === null) {
    const e = await hands.next();
    if (e.type === 'level') n = e.n; else if (e.type === 'digit') n = e.n - 1;
    else if (e.type === 'letter') { typed += e.c; audio.spark(typed.length); if (!list.some(([w]) => w.startsWith(typed))) typed = e.c; n = list.find(([w]) => w === typed)?.[2] ?? null; [...box.children].forEach((b, i) => (b.firstChild.style.color = typed && list[i][0].startsWith(typed) ? '#fff3d6' : '')); }
  }
  hands.rest(); stage.also = null; box.hidden = true; run.home = false; game.setLevel(n); audio.bloom();
}

async function start() {
  await Promise.race([Promise.all(['400', '600', '800', 'italic 400'].map((s) => document.fonts.load(`${s} 20px ${FACE}`))), wait(3000)]);
  calm(false); fit(); requestAnimationFrame(frame);
  world.enter('hal'); world.lamp(0.5, 1.2, 2.2, { i: 1.3, rest: 1.3, shadows: false });
  stage.show({ at: 0.62, above: [{ text: 'It is dark.', size: 34, v: 0.72, gap: 16 }] });
  try { game = await open({ game: 'kelder' }); } catch (e) { stage.show({ at: 0.5, above: [{ text: 'The words could not be loaded. Check your connection and open the page again.', size: 24 }] }); throw e; }
  audio = new Cellar(game.sound);
  lost = new Map((game.setting('lost') ?? []).map((id) => [id, game.byId.get(id)]).filter(([, w]) => w));
  calm(!!game.setting('calm')); run.muted = !!game.setting('muted'); mute(run.muted);
  $('calm').onclick = () => { calm(scary); game.setting('calm', !scary); };
  $('sound').onclick = () => { mute(!run.muted); game.setting('muted', run.muted); };
  $('tiles').onclick = (e) => { e.currentTarget.setAttribute('aria-pressed', String(!hands.stones)); fit(); e.currentTarget.blur(); };
  if (hands.touch) $('tiles').hidden = true;
  await opening();
  sitting();
}

addEventListener('resize', () => { fit(); });
const glow = (e) => Object.assign(world.pointer, { x: e.clientX, y: e.clientY, want: run.home ? 0 : 0.55 });
$('base').addEventListener('pointermove', glow);
$('base').addEventListener('pointerdown', (e) => { glow(e); hands.push({ type: 'tap' }); });
addEventListener('visibilitychange', () => { const c = game?.sound.context; if (c && audio.on) document.hidden ? c.suspend() : c.resume(); before = performance.now(); });
window.kelder = { world, stage, hands, run }; // for testing from the console
start();
