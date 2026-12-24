// Doe! The run: shout, do it, joke, next. The engine picks the words; this file stages them.
import { open } from './engine/index.js';
import { C, ransom, setDetail, still, INK } from './paper.js';
import { PROPS, sprite, WORDS } from './drawings.js';
import { add, calm, chalk, confetti, drop, hand, hitStop, label, S, setBackdrop, thump, tw, wait } from './stage.js';
import { music, sfx, wire } from './noise.js';
import { ACTS, ActScene, mix, puppet, rivals, SCENES } from './acts.js';
import { drawable, full, MEANING_GAMES, PICTURE_GAMES, pictures, Soup, Tooth } from './games.js';
import { esc, makeHost } from './host.js';

const $ = (id) => document.getElementById(id);
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const SETS = [[C.sun, C.red], [C.sky, C.sun], [C.pink, C.blue], [C.mint, C.orange], [C.red, C.sky], [C.lilac, C.green], [C.orange, C.lilac], [C.green, C.pink]];
const FORMATS = ['choose', 'choose-hard', 'listen', 'gap', 'produce'];
const BOSS_EVERY = 5;

if (calm) still();
setDetail(Math.min(2, Math.max(1.25, (Math.min(S.W, S.H) / 420) * 0.8 * S.dpr)));
let game, host;
const run = { tempo: 1, played: 0, right: 0, row: 0, stopped: false, scene: null, waitSkip: null, understood: new Set(), lastMode: '', bg: 0 };

// ------------------------------------------------------------------ small helpers
const scene = () => { run.bg = (run.bg + 1 + Math.floor(Math.random() * (SETS.length - 2))) % SETS.length; setBackdrop(SETS[run.bg], Math.floor(Math.random() * 1e5), S.tall ? 0.62 : 0.66); };
/** Wait, but a tap or the space bar moves on at once. */
function pause(ms) {
  return new Promise((done) => {
    const end = () => { if (run.waitSkip === end) run.waitSkip = null; done(); };
    run.waitSkip = end; if (ms !== Infinity) wait(ms).then(end);
  });
}
S.tap = (p) => {
  if (run.waitSkip && !run.noTapSkip) { run.waitSkip(); return true; }
  const b = host?.boss, w = host?.wordAt();
  if (run.scene && run.word && !run.secret && ((b.size < S.H * 0.2 && Math.hypot(p.x - b.x, p.y - b.y) < b.size * 0.9) || (w && Math.abs(p.x - w.x) < S.W * 0.2 && Math.abs(p.y - w.y) < 40 && w.y < S.H * 0.25))) { host.say(run.word); return true; }
  if (run.scene?.waiting && host.lit() && Math.hypot(p.x - 38, p.y - (S.H - 40)) < 46) { host.rush(); return true; }
  return false;
};
addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  if (run.scene instanceof Soup && /^[a-zA-Zëïéèü]$/.test(e.key)) return run.scene.type(e.key);
  if (e.key === 'm' || e.key === 'M') return toggleMute();
  if (e.key === ' ' || e.key === 'Enter') {
    if (e.target.closest?.('button')) return;
    e.preventDefault();
    if (e.repeat) return;
    const go = document.querySelector('#note .go, #sheet .go');
    if (run.waitSkip) return run.waitSkip();
    if (go && !go.closest('[hidden]')) return go.click();
    if (run.title) return run.title(1);
    if (run.scene?.b) return run.scene.key(1);
    if (run.scene?.jug) return run.scene.down();
  }
  if (/^[1-6]$/.test(e.key) && !e.repeat) {
    S.keys = true;
    if (run.title) return run.title(+e.key);
    if (run.waitSkip && !run.noTapSkip) return;
    const s = run.scene; if (!s) return;
    if (s.waiting && +e.key === s.affs.length + 1) return host.rush();
    s.key(+e.key);
  }
  if (e.key === 'r' || e.key === 'R') { if (run.word && !run.secret) host.say(run.word); }
});
addEventListener('keyup', (e) => { if (e.key === ' ' && run.scene?.jug) run.scene.up(); });

function toggleMute(to = !(game?.setting('mute') ?? false)) {
  game?.setting('mute', to);
  $('mute').setAttribute('aria-pressed', String(to)); $('mute').textContent = to ? 'Sound off' : 'Sound on';
  if (game?.sound.context) game.sound.master.gain.value = to ? 0 : 1;
}
$('mute').onclick = (e) => { toggleMute(); e.target.blur(); };
$('stop').onclick = (e) => { e.target.blur(); run.stopped = true; run.waitSkip?.(); run.leave?.(); const s = run.scene; if (s?.live) { if (s.give) s.give(); else s.timeout?.(); } };
document.addEventListener('visibilitychange', () => { const c = game?.sound.context; if (c) document.hidden ? c.suspend() : c.resume(); });

const marked = (parts) => parts.map((p, i) => (i % 2 ? `<mark>${esc(p)}</mark>` : esc(p))).join('');
const simple = (w) => (w.simple.gap ? marked(w.simple.gap) : esc(w.simple.nl));
/** A label that lives on the table for a while. Returns a remover. */
function banner(text, x, y, size, o = {}) {
  const it = { s: 0.2 }; tw(it, { s: 1 }, 170, 'back');
  const f = () => label(text, x(), y(), size * it.s, { width: S.W * 0.9, ...o });
  S.over.push(f); return () => { S.over = S.over.filter((q) => q !== f); };
}

// ------------------------------------------------------------------ what comes next
/**
 * The engine decides how many words and which real memories are due. Where the choice is free (brand-new
 * words, and guesses about prior knowledge), prefer words that can be acted or drawn on this stage.
 */
function cast() {
  const first = ['gooien', 'snijden', 'draaien', 'geven', 'springen', 'klein', 'stoppen', 'happen', 'weg', 'uitzetten', 'dragen', 'schrijven', 'terug', 'voelen'];
  const target = (game.level ?? 0) + 1;
  const order = (w) => (first.indexOf(w.id) + 1 || 60 + w.rank / 10) + Math.max(0, w.level - target - 1) * 100;
  const fresh = game.words.filter((w) => !game.state(w));
  const kinds = [fresh.filter((w) => ACTS[w.id]), fresh.filter((w) => !ACTS[w.id] && drawable(w)), fresh.filter((w) => !ACTS[w.id] && !drawable(w))].map((l) => l.sort((a, b) => order(a) - order(b)));
  const plan = [0, 0, 0, 1, 0, 2, 0], chosen = [];
  for (let i = 0; chosen.length < game.fresh.length && i < 14; i++) {
    const list = [kinds[plan[i % 7]], ...kinds].find((l) => l.length); if (!list) break;
    const at = list.findIndex((w) => !chosen.some((c) => c.apart.includes(w.id) || w.apart.includes(c.id) || c.clash.includes(w.id)) && !chosen.some((c) => ACTS[c.id] && ACTS[w.id] && ACTS[c.id].group === ACTS[w.id].group));
    if (at >= 0) chosen.push(...list.splice(at, 1)); else list.length = 0;
  }
  if (chosen.length) game.fresh = chosen;
  const sure = game.due.filter((w) => !game.state(w).guess), room = game.due.length - sure.length, now = Date.now();
  if (room > 0) {
    const guesses = mix(game.words.filter((w) => game.state(w)?.guess && game.state(w).due <= now));
    // half deeds, a quarter pictures, a quarter words that only have a meaning
    const heaps = [(w) => ACTS[w.id], (w) => !ACTS[w.id] && drawable(w), (w) => !ACTS[w.id] && !drawable(w)].map((f) => guesses.filter(f).sort((a, b) => b.level - a.level + (Math.random() - 0.5) * 4));
    const deal = []; for (let i = 0; deal.length < guesses.length; i++) { const w = (heaps[[0, 2, 0, 1][i % 4]].length ? heaps[[0, 2, 0, 1][i % 4]] : heaps.find((h) => h.length)).shift(); deal.push(w); }
    const easy = deal.filter((w) => ACTS[w.id]).slice(0, 2);
    game.due = [...easy, ...mix([...sure, ...deal.filter((w) => !easy.includes(w)).slice(0, room - easy.length)])];
  }
}

/** Games left, counting the two comebacks every new word still needs. */
const togo = () => game.due.length + game.fresh.length * 3 + game.lap.reduce((n, l) => n + (game.today.met.includes(l.id) ? Math.max(1, 2 - (game.today.rights[l.id] ?? 0)) : 1), 0);
function stage(t) {
  const { word, format } = t, hard = format !== 'choose';
  if (format === 'gap') return new Tooth(word, t.options, host, game);
  if (format === 'produce') return new Soup(word, [word], host, game);
  const act = ACTS[word.id];
  if (act?.scene) return new SCENES[act.scene](word, game, host);
  if (act) return new ActScene(rivals(word, game, act.k === 'wait' ? 3 : hard ? 4 : 3), game, host);
  const from = drawable(word) ? PICTURE_GAMES : MEANING_GAMES;
  const mode = pick(Object.keys(from).filter((m) => m !== run.lastMode)); run.lastMode = mode;
  return new from[mode](word, drawable(word) ? pictures(word, game, hard || run.tempo > 1.15 ? 4 : 3, hard) : t.options, host, game);
}
const isRight = (word, r) => r.word?.id === word.id && !r.one;

// ------------------------------------------------------------------ one microgame
async function ask(t, { report = true } = {}) {
  const { word, format } = t, quiet = format === 'gap' || format === 'produce';
  const young = game.today.met.includes(word.id) && !(game.today.rights[word.id] > 0);
  run.word = quiet ? null : word; run.secret = quiet;
  host.hideFuse(); music.mode = 'tick'; scene();
  const g = stage(t);
  // 1. the shout, alone on the table: recall before any option is in sight
  if (!quiet) {
    host.toFront(); await wait(140);
    const spoken = host.say(word);
    if (format === 'listen') { const off = banner('Luister!', () => S.W / 2, () => S.H * 0.17, S.tall ? 60 : 84, { fill: C.sun }); await spoken; await pause(1500 / run.tempo); off(); } else { await wait(110); await host.showWord(word); host.tell(full(word)); await spoken; await pause((young ? 2600 : 1700) / run.tempo); }
    if (run.stopped) { host.clearWord(); return; }
    host.toCorner(); host.parkWord(); await wait(160);
  } else await intro(t);
  // 2. the table: several things are possible
  run.scene = g; g.open();
  let offEar;
  if (format === 'listen') offEar = banner('?', () => S.W * (S.tall ? 0.6 : 0.5), () => S.H * 0.13, S.tall ? 58 : 74, { fill: C.sun });
  const timed = !quiet, semantic = ['button'].includes(ACTS[word.id]?.scene);
  let ms = semantic ? 5200 : (young ? (ACTS[word.id]?.k === 'wait' ? 8000 : 14000) : 8600 / run.tempo) + (g.items && !drawable(word) ? 1600 : 0);
  if (g.waiting && S.keys) { host.bomb.tag = String(g.affs.length + 1); host.bomb.tagY = -30; }
  await wait(timed ? 330 : 100);
  if (timed) { host.onBurnt(() => g.timeout()); host.light(ms); }
  const from = S.t, r = await g.ask(word);
  host.stopFuse(); host.bomb.tag = null; offEar?.();
  if (run.stopped) { g.close(); run.scene = null; host.clearWord(); host.hideFuse(); return; }
  // 3. the verdict lands with the gesture; the gag shows what was really done
  let ok = isRight(word, r); if (format === 'produce') ok = !!r.word && r.slips <= 1;
  const late = r.word === null || (timed && host.burnt() >= 0.99);
  if (report) game.answer(word, ok, { format, busy: !ok && timed && (late || !young), ms: S.t - from });
  run.played++;
  if (ok) await cheer(g, r, word, quiet); else await tease(g, r, word, quiet);
  g.close(); run.scene = null; host.clearWord(); host.hideFuse(); host.gape(null); host.note('note', ''); host.note('sheet', '');
  return ok;
}

/** For words that are asked the other way round: the sentence or the meaning is the question. */
async function intro(t) {
  const { word, format } = t; host.toCorner();
  if (format === 'gap') {
    const s = game.sentence(word);
    host.note('note', `<p class="nl">${s.gap.map((p, i) => (i % 2 ? '<span class="hole"></span>' : esc(p))).join('')}</p><p class="eng">${esc(s.en)}</p>`);
    host.tell(`Fill the hole. ${s.en}`); sfx('rasp', 0.3); await pause(2600);
  } else {
    host.note('note', `<div class="row"><div class="grow"><p class="did">${esc(word.pos === 'NOUN' ? `the ${word.en}` : word.en)}<small>${esc(word.def)}. Fish the Dutch word out of the soup, letter by letter.</small></p></div><button class="go quiet" id="give" type="button">No idea</button></div>`);
    $('give').onclick = () => run.scene?.give?.(); host.tell(`In Dutch: ${word.en}`); await wait(500);
  }
}

async function cheer(g, r, word, quiet) {
  run.right++; run.row++; run.understood.add(word.id); run.tempo = Math.min(1.75, run.tempo + 0.05);
  sfx('right'); hitStop(60); thump(4); confetti(r.x, r.y, 30); host.tell('Ja!');
  const joke = g.gag(r, true);
  if (quiet) host.note('note', '');
  if (!host.wordAt()) host.showWord(word, { small: true });
  const said = wait(260).then(() => host.say(word));
  const off = banner(`JA! = ${word.en}`, () => S.W * (S.tall ? 0.6 : 0.5), () => S.H * (S.tall ? 0.215 : 0.265), S.tall ? 30 : 40, { fill: C.mint });
  await joke; await said; music.mode = 'full';
  if (g instanceof Tooth) { const s = game.sentence(word); host.note('sheet', `<p class="nl">${marked(s.gap)}</p><p class="eng">${esc(s.en)}</p>`); host.say(word, s.kind); await pause(4200); } else await pause(650 / run.tempo + 250);
  off();
}

async function tease(g, r, word, quiet) {
  run.row = 0; run.tempo = Math.max(1, run.tempo - 0.12); music.mode = 'off';
  sfx('wrong'); host.tell(`Nee. ${r.told.en}`);
  if (!quiet && !(g.items && g.gag.length > 1)) host.face('wide');
  await g.gag(r, false); if (quiet && !host.wordAt()) host.showWord(word, { small: true });
  if (S.low) host.clearWord(); // the note repeats it, in the same place
  const s = quiet || !word.hook ? null : word.hook;
  const quote = format => (quiet ? 'It was' : 'Ik zei'); // "I said"
  host.note('note', `<div class="row"><div class="grow"><p class="did">${esc(r.told.nl)}<small>${esc(r.told.en)}</small></p><p class="said"><b>${quote()}:</b> <em>${esc(full(word))}</em><small>${esc(word.en)}${s ? `. ${esc(s)}` : ''}</small></p></div><button class="go" type="button">Door</button></div>`);
  $('note').querySelector('.go').onclick = () => run.waitSkip?.();
  host.face('look'); host.tell(`Ik zei: ${full(word)}, ${word.en}`);
  let over = false; run.noTapSkip = false;
  const patience = pause(9000).then(() => { over = true; });
  await Promise.race([patience, (async () => {
    await host.say(word); if (over) return;
    if (!(g instanceof Soup)) await show(g, word, () => over);
  })()]);
  await patience;
}
/** Zo: the paper hand does it the right way, on a fresh victim. */
async function show(g, word, over = () => false) {
  if (run.scene !== g) return;
  g.reset?.(); await wait(200); if (over()) return;
  const act = ACTS[word.id];
  if (act?.k === 'wait') { host.say(word); return g.gag({ act }); }
  const done = g.ask(word);
  if (g.demo) { if (g.b) host.light(4000); await g.demo(word); if (word.id === 'nooit') { host.stopFuse(); g.timeout(); } } else { const c = g.correct(word); if (!c) return; await g.perform(c); }
  const r = await Promise.race([done, wait(1400).then(() => null)]); host.stopFuse();
  if (!r || over()) return;
  sfx('ding'); host.say(word); await g.gag(r, true);
}

// ------------------------------------------------------------------ first meetings: copy the demonstration
async function teach(word) {
  run.word = word; run.secret = false; music.mode = 'off'; host.hideFuse(); scene();
  host.toFront(); await wait(160);
  const said = host.say(word); await wait(110); await host.showWord(word); host.tell(`New word: ${full(word)}, ${word.en}`);
  await said; await pause(350); host.toCorner(); host.parkWord();
  const act = ACTS[word.id], hint = word.hook ?? word.trap ?? word.def;
  const sheet = host.note('sheet', `<div class="row"><div class="grow"><p class="means">${esc(word.pos === 'NOUN' ? `the ${word.en}` : word.en)}</p><p class="hook">${esc(hint)}</p></div><div class="grow"><p class="nl">${simple(word)}</p><p class="eng">${esc(word.simple.en)}</p></div><button class="go" type="button" hidden>Door</button></div>`);
  const mid = () => S.W * (S.tall ? 0.5 : 0.8), high = () => S.H * (S.tall ? 0.245 : 0.28), big = S.tall ? 32 : 38;
  let left = false; const leave = new Promise((r) => { run.leave = () => { left = true; r(null); }; });
  const door = sheet.querySelector('.go'); door.onclick = run.leave;
  const g = act?.scene ? new SCENES[act.scene](word, game, host) : act ? new ActScene([word], game, host, { solo: true, prop: word.id === 'gooien' ? 'vis' : null }) : new Sticker(word);
  run.scene = g; g.open(); await wait(260);
  let off = banner('Kijk!  (look)', mid, high, big, { fill: C.sky });
  if (act?.k === 'wait') { off(); off = banner('Handen thuis!  (hands off)', mid, high, big, { fill: C.sky }); g.live = true; await Promise.race([tw({ a: 0 }, { a: 1 }, 1200), leave]); host.say(word); await g.gag({ act }); } else await Promise.race([show(g, word, () => left), leave]);
  off();
  for (let round = 0; round < 2 && !left; round++) {
    const text = act?.k === 'wait' ? 'Nu jij: do nothing at all.' : round ? 'Nog een keer!  (once more)' : 'Nu jij!  (now you)';
    off = banner(text, mid, high, big, { fill: C.sun });
    let tries = 0, r = null;
    while (!left) {
      g.reset?.(); g.idle = true;
      if (act?.k === 'wait' || g.b) { host.onBurnt(() => g.timeout()); host.light(act?.k === 'wait' ? 3200 : 5200); }
      const done = g.ask(word); run.noTapSkip = true;
      const help = nudge(g, word);
      r = await Promise.race([done, leave]); help(); host.stopFuse(); g.idle = false;
      if (left || isRight(word, r) || ++tries > 3) break;
      sfx('wrong'); await g.gag(r); off(); off = banner(`${r.told.en} Again!`, mid, high, S.tall ? 26 : 34, { fill: C.pink });
    }
    run.noTapSkip = false; off(); if (left || !r) break;
    sfx('right'); confetti(r.x, r.y, 20); const v = host.say(word); await g.gag(r, true); await v;
    if (left) break;
    if (!round) { door.hidden = false; await host.say(word, 'simple'); await Promise.race([wait(200), leave]); } else await Promise.race([pause(500), leave]);
  }
  host.hideFuse(); g.close(); run.scene = null; run.leave = null; run.noTapSkip = false; host.clearWord(); host.note('sheet', ''); game.sound.hush();
}
/** If the player hesitates, the paper hand traces the gesture in the air. */
function nudge(g, word) {
  let on = true;
  (async () => { while (on) { await wait(3600); if (!on || !g.live || hand.busy || S.held || !g.route) return; const a = g.correct(word); if (!a) return; const h = add(sprite('hand'), { size: Math.min(120, S.H * 0.16), z: 60, alpha: 0.75, x: 0, y: 0 }), d = h.size * 0.46; for (const [x, y, ms] of g.route(a)) { if (!on) break; await tw(h, { x: x + 6, y: y + d }, Math.max(30, ms), 'lin'); } await wait(150); drop(h); } })();
  return () => { on = false; };
}
/** A word that cannot be acted gets slapped onto the wall instead. */
class Sticker {
  constructor(word) { this.word = word; }
  open() {
    const w = this.word, size = S.tall ? S.H * 0.3 : S.H * 0.4; this.at = { x: S.W / 2, y: S.H * (S.tall ? 0.45 : 0.52) };
    this.a = add(drawable(w) ? sprite(`w:${w.id}`) : ransom(w.pos === 'NOUN' ? w.en : w.en.replace(/^to /, ''), {}), { ...this.at, size: 10, z: 8, eyes: 'look' });
    this.full = drawable(w) ? size : Math.min(200 * (S.W * 0.7) / (this.a.sprite.hw * 2), size); tw(this.a, { size: this.full, rot: 0.12 }, 260, 'back'); S.input = this;
    this.pf = () => { if (this.live && this.idle) chalk([[this.at.x + this.full * 0.75, this.at.y + 70], [this.at.x + this.full * 0.5 + Math.sin(S.t / 170) * 5, this.at.y + 24]], 8, C.red); }; S.over.push(this.pf);
  }
  ask() { this.live = true; return new Promise((d) => { this.done = d; }); }
  down(p) { if (this.live && Math.hypot(p.x - this.a.x, p.y - this.a.y) < Math.max(this.full * 0.8, 130)) { this.live = false; this.done({ word: this.word, x: this.a.x, y: this.a.y }); } }
  correct() { return {}; }
  route() { return [[this.at.x + 20, this.at.y - 60, 0], [this.at.x, this.at.y, 200], [this.at.x + 20, this.at.y - 60, 200]]; }
  perform() { return puppet([[this.at.x, this.at.y, 0], [this.at.x, this.at.y, 60]], this); }
  key() { this.perform(); }
  async gag() { sfx('slap'); thump(7); this.a.eyes = 'dizzy'; await tw(this.a, { sx: 1.25, sy: 0.7 }, 80); await tw(this.a, { sx: 1, sy: 1, rot: -this.a.rot || 0.1 }, 220, 'back'); this.a.eyes = 'look'; await wait(200); }
  close() { this.live = false; drop(this.a); S.input = null; S.over = S.over.filter((f) => f !== this.pf); }
}

// ------------------------------------------------------------------ three orders in one breath
async function bossRound(final = false) {
  const today = [...new Set([...game.today.right, ...game.today.met, ...game.today.wrong])].map((id) => game.byId.get(id));
  const known = mix(game.familiar().slice(0, 60)).filter((w) => !today.includes(w));
  const pool = [...mix(today), ...known];
  // a chain of deeds if three fit on one table, else a three-course meal of pictures or meanings
  const plain = pool.filter((w) => ACTS[w.id] && !ACTS[w.id].scene && !['wait', 'out'].includes(ACTS[w.id].k) && !ACTS[w.id].start && !ACTS[w.id].jelly);
  let words = null, extra = [], make;
  for (const a of plain.slice(0, 8)) {
    const got = rivals(a, { words: plain, strength: () => 1 }, 2);
    if (got.length >= 3) { words = got.slice(0, 3); break; }
  }
  if (words) { const all = rivals(words[0], game, 3, words.slice(1)).slice(0, 4); if (Math.random() < 0.4 && game.state('wachten')) words[1 + Math.floor(Math.random() * 2)] = game.byId.get('wachten'); extra = all; make = () => new ActScene([...new Set([...extra])], game, host); }
  if (!words) {
    const seen = pool.filter(drawable), use = seen.length >= 3 ? seen : pool.filter((w) => !drawable(w));
    const got = []; for (const w of use) if (got.length < 4 && !got.some((o) => o.en === w.en || o.clash.includes(w.id) || w.clash.includes(o.id))) got.push(w);
    if (got.length < 3) return;
    words = got.slice(0, 3); make = () => new (seen.length >= 3 ? PICTURE_GAMES.feed : MEANING_GAMES.splat)(words[0], mix(got), host, game);
  }
  words = mix(words);
  // the entrance
  run.word = null; run.secret = true; host.clearWord(); host.hideFuse(); music.mode = 'off'; setBackdrop([C.red, INK], 3 * Math.floor(Math.random() * 999), 0.8);
  host.boss.y = S.H * 1.5; host.face('dizzy'); sfx('boom'); thump(12);
  await tw(host.boss, { x: S.W / 2, y: S.H * 0.66, size: S.tall ? S.W * 0.78 : S.H * 0.46 }, 340, 'back'); host.face('look');
  const off = banner(final ? 'Laatste!  (last one)' : 'Drie dingen!  (three things)', () => S.W / 2, () => S.H * 0.25, S.tall ? 40 : 66, { fill: C.sun }); sfx('honk'); await pause(900); off();
  const state = ['now', '', ''], order = () => host.note('note', `<p class="order"><i>Eerst</i> <span class="${state[0]}">${esc(full(words[0]))}</span>, <i>dan</i> <span class="${state[1]}">${esc(full(words[1]))}</span> <i>en dan</i> <span class="${state[2]}">${esc(full(words[2]))}</span>!</p>`);
  order(); host.tell(`Eerst ${full(words[0])}, dan ${full(words[1])} en dan ${full(words[2])}`);
  for (const w of words) await host.say(w);
  await pause(900 / run.tempo);
  host.boss.z = 2; const isFeed = make().constructor === PICTURE_GAMES.feed;
  // he peers over a torn sheet, so that what lies on it stays easy to read
  const sheet = isFeed ? null : add(sprite('vel'), { x: S.W / 2, y: S.H * 1.6, size: 200, z: 3, wob: 0, eyes: 'none' });
  if (sheet) {
    sheet.sx = (S.W * (S.tall ? 0.98 : 0.86)) / 320; sheet.sy = (S.H * (S.tall ? 0.6 : 0.56)) / 220;
    tw(sheet, { y: S.H * (S.tall ? 0.61 : 0.68) }, 260, 'back');
    tw(host.boss, { y: S.H * (S.tall ? 0.275 : 0.355), size: S.H * (S.tall ? 0.15 : 0.29) }, 240);
  }
  const g = make(); run.scene = g; g.open(); music.mode = 'tick'; await wait(300);
  let good = 0; const missed = [];
  for (let i = 0; i < 3 && !run.stopped; i++) {
    state[i] = 'now'; if (i) order();
    host.onBurnt(() => g.timeout()); host.light((ACTS[words[i].id]?.k === 'wait' ? 5200 : 9500) / Math.min(1.35, run.tempo));
    if (S.keys && g.waiting) { host.bomb.tag = String(g.affs.length + 1); host.bomb.tagY = -30; }
    const r = await g.ask(words[i]); host.stopFuse(); if (run.stopped) break;
    const ok = isRight(words[i], r); state[i] = ok ? 'ok' : 'no'; if (i < 2) state[i + 1] = 'now'; order();
    game.answer(words[i], ok, { format: 'choose', busy: !ok });
    if (ok) { good++; run.understood.add(words[i].id); sfx('right'); confetti(r.x, r.y, 24); host.say(words[i]); await g.gag(r, true); } else {
      missed.push(words[i]); sfx('wrong'); const say = banner(r.told.nl, () => S.W / 2, () => S.H * 0.36, S.tall ? 30 : 42, { fill: C.pink }); await g.gag(r, false); say();
      const fix = banner(`${full(words[i])} = ${words[i].en}`, () => S.W / 2, () => S.H * 0.36, S.tall ? 30 : 42, { fill: C.sun }); await host.say(words[i]); await pause(1300); fix();
    }
    if (i < 2) { g.reset?.(); await wait(160); }
  }
  g.close(); if (sheet) drop(sheet); run.scene = null; host.hideFuse(); host.gape(null); host.boss.z = 52;
  if (run.stopped) { host.note('note', ''); return; }
  music.mode = 'full';
  if (good === 3) { // he gets what he asked for
    await tw(host.boss, { x: S.W / 2, y: S.H * 0.62, size: S.tall ? S.W * 0.55 : S.H * 0.36 }, 160); sfx('fanfare'); host.face('happy'); host.gape(1); thump(10);
    for (let i = 0; i < 5; i++) { const p = add(sprite(pick(Object.keys(PROPS))), { x: S.W * (0.1 + Math.random() * 0.8), y: -80, size: 110, z: 60 }); sfx('whistle'); tw(p, { x: S.W / 2, y: S.H * 0.6, sx: 0.4, sy: 0.4, rot: 6 }, 300, 'in').then(() => { drop(p); sfx('crunch'); }); await wait(130); }
    await wait(280); host.gape(0); sfx('boom'); sfx('burp'); confetti(S.W / 2, S.H * 0.5, 60, undefined, 1.6); await tw(host.boss, { sx: 1.5, sy: 0.6 }, 100); await tw(host.boss, { sx: 1, sy: 1 }, 300, 'back'); host.gape(null); await pause(500);
  } else { const b = banner(good === 2 ? 'Bijna!  (almost)' : 'Oef.', () => S.W / 2, () => S.H * 0.34, S.tall ? 56 : 80, { fill: C.white }); sfx('rasp', 0.6); await pause(1300); b(); }
  host.face('look'); host.note('note', '');
}

// ------------------------------------------------------------------ from first slap to last line
async function play() {
  run.title = null; Object.assign(run, { tempo: 1, played: 0, right: 0, row: 0, stopped: false, understood: new Set() });
  game.begin({ minutes: 5, maxNew: game.level ? 3 : 5, due: 12 }); cast();
  $('stop').hidden = false; let since = 0, meets = [], asked = 0;
  for (let t; !run.stopped && (t = game.turn(FORMATS)); ) {
    host.count(togo() + 1);
    if (t.kind === 'meet') {
      await teach(t.word); game.met(t.word); meets.push(t.word);
      // two new things in a row and nothing asked yet: a quick go, off the record
      if (!run.stopped && !asked && meets.length === 2 && meets.every((w) => ACTS[w.id])) { asked++; await ask({ word: meets[0], format: 'choose' }, { report: false }); }
      continue;
    }
    asked++; await ask(t); since++;
    if (run.stopped) break;
    if (run.row && run.row % 5 === 0) { music.mode = 'full'; sfx('faster'); const b = banner('Sneller!  (faster)', () => S.W / 2, () => S.H * 0.5, S.tall ? 54 : 90, { fill: C.orange }); music.tempo = run.tempo; await pause(850); b(); }
    music.tempo = run.tempo;
    if (since >= BOSS_EVERY && game.stats().left > 2) { since = 0; await bossRound(); }
  }
  if (!run.stopped) await bossRound(true);
  await ending();
}

async function ending() {
  $('stop').hidden = true; run.stopped = false; host.count(null); host.hideFuse(); host.clearWord(); music.mode = 'off'; run.word = null; run.scene = null;
  let clips = game.payoff(2), kind = 'clip';
  if (!clips.length) { kind = 'simple'; clips = [...run.understood].slice(0, 1).map((id) => game.byId.get(id)); }
  if (clips.length) {
    setBackdrop([C.sky, C.sun], 6, 0.72);
    await tw(host.boss, { x: S.W / 2, y: S.H * (S.tall ? 0.44 : 0.4), size: S.tall ? S.W * 0.62 : S.H * 0.3, rot: 0 }, 260, 'back');
    const ear = add(sprite('oor'), { x: S.W / 2 + host.boss.size * 0.66, y: host.boss.y, size: host.boss.size * 0.5, z: 53 });
    const off = banner(kind === 'clip' ? 'And now the real podcast:' : 'One more time, in a sentence:', () => S.W / 2, () => S.H * (S.tall ? 0.12 : 0.09), S.tall ? 25 : 36, { fill: C.white });
    for (const w of clips) {
      const c = w[kind]; await wait(300);
      const el = host.note('sheet', `<div class="row"><div class="grow"><p class="nl" id="line" style="visibility:hidden">${c.gap ? marked(c.gap) : esc(c.text ?? c.nl)}</p><p class="eng" id="eng" hidden>${esc(c.en)}</p></div><button class="go quiet" id="again" type="button">Again</button><button class="go quiet" id="english" type="button">English</button><button class="go" id="on" type="button">Door</button></div>`);
      const next = new Promise((r) => { $('on').onclick = r; });
      $('again').onclick = () => { host.say(w, kind); };
      $('english').onclick = () => { $('eng').hidden = false; $('line').style.visibility = 'visible'; };
      void el; await host.say(w, kind); if ($('line')) $('line').style.visibility = 'visible'; // first by ear, then in print
      const again = host.say(w, kind); await next; void again; game.sound.hush(); sfx('slap');
    }
    host.note('sheet', ''); off(); drop(ear);
  }
  wall();
}

function wall() {
  setBackdrop([C.pink, C.sun], 9, 0.74); sfx('fanfare'); wait(1500).then(() => { if (!$('end').hidden) music.mode = 'full'; }); music.tempo = 1;
  const words = [...run.understood].map((id) => game.byId.get(id)), st = game.stats();
  const c = S.tall ? { x: S.W * 0.5, y: S.H * 1.09, size: S.W * 0.5 } : { x: S.W * 0.12, y: S.H * 0.84, size: S.H * 0.22 };
  tw(host.boss, { ...c, rot: 0 }, 260); host.boss.z = 3;
  const cast_ = mix(Object.keys(PROPS)).slice(0, S.tall ? 3 : 5).map((p, i, a) => add(sprite(p), { x: S.W * (S.tall ? 0.18 + i * 0.32 : 0.32 + i * 0.145), y: S.H * 1.3, size: S.tall ? 96 : 130, z: 2, tagless: a }));
  cast_.forEach((a, i) => wait(i * 110).then(async () => { sfx('pop'); await tw(a, { y: S.H * (S.tall ? 0.93 : 0.87) }, 260, 'back'); while (S.actors.includes(a)) { await tw(a, { sy: 0.76, rot: 0.2 }, 260, 'io'); await tw(a, { sy: 1, rot: 0 }, 260, 'back'); await wait(900 + i * 140); } }));
  const el = $('end'); el.hidden = false; el.scrollTop = 0;
  el.innerHTML = `<div class="wrap"><h1>${words.length ? 'Klaar! Dit begrijp je:' : 'Klaar!'}</h1><ul id="wall">${words.map((w) => `<li><button type="button" data-id="${esc(w.id)}">${esc(full(w))}<small>${esc(w.en)}</small></button></li>`).join('')}</ul><p class="sum">${words.length ? 'These are the words you got right today. Slap one to hear it. ' : ''}In all you now know ${st.remembered} Dutch ${st.remembered === 1 ? 'word' : 'words'} from this podcast.${st.clips ? ` They unlock ${st.clips} of its real lines.` : ''} Meneer Doe wants you back tomorrow.</p><div class="row"><button class="go" id="more" type="button">Nog een rondje (once more)</button></div></div>`;
  el.querySelector('#wall').onclick = (e) => { const b = e.target.closest('button'); if (b) { sfx('slap'); host.say(game.byId.get(b.dataset.id)); } };
  $('more').onclick = () => { el.hidden = true; el.innerHTML = ''; drop(...cast_); host.boss.z = 52; music.mode = 'off'; play(); };
  $('more').focus({ preventScroll: true }); game.flush();
}

// ------------------------------------------------------------------ the front page: slap a hand
function title() {
  const fresh = game.level === null, { W, H, tall } = S;
  setBackdrop([C.sun, C.red], 3, tall ? 0.6 : 0.62);
  Object.assign(host.boss, { x: W * 0.5, y: H * 1.4, size: tall ? W * 0.52 : H * 0.29 });
  const place = () => ({ x: S.W * (S.tall ? 0.5 : 0.24), y: S.H * (S.tall ? 0.44 : 0.5), size: S.tall ? Math.min(S.W * 0.4, S.H * 0.145) : S.H * 0.31 });
  tw(host.boss, place(), 420, 'back');
  const logo = add(ransom('DOE!'), { x: W * 0.5, y: -100, size: 200, z: 54 }), nodes = [logo];
  const lay = () => { const w = S.tall ? S.W * 0.86 : S.W * 0.46; logo.size = 200 * Math.min(w / (logo.sprite.hw * 2), S.H * (S.tall ? 0.125 : 0.3) / 156); return { x: S.W * (S.tall ? 0.42 : 0.66), y: S.H * (S.tall ? 0.105 : 0.24) }; };
  wait(220).then(() => tw(logo, lay(), 200, 'in')).then(() => thump(8));
  // he keeps shouting until somebody obeys
  let on = true; (async () => { while (on) { await wait(500); for (let i = 0; i < 3 && on; i++) { host.gape(S.tall ? 0.7 : 1); logo.sx = logo.sy = 1.08; await wait(170); host.gape(0.08); logo.sx = logo.sy = 1; await wait(110); } await wait(1400); } host.gape(null); })();
  const line = () => { const x = S.W * (S.tall ? 0.5 : 0.66); label('He shouts one Dutch word. You do it.', x, S.H * (S.tall ? 0.21 : 0.44), S.tall ? 24 : 34, { rot: -0.01, width: S.W * 0.94 }); if (fresh) label('How much Dutch do you know? Slap a hand.', x, S.H * (S.tall ? 0.655 : 0.545), S.tall ? 21 : 28, { fill: C.sky, width: S.W * 0.94, rot: 0.01 }); };
  S.over.push(line);
  const NAMES = ['none', 'a bit', 'some', 'quite a lot'];
  let picks;
  if (fresh) {
    picks = ['vuist', 'vijf1', 'vijf2', 'vijf3'].map((s, i) => ({ n: i, a: add(sprite(s), { x: 0, y: H * 1.3, size: 100, z: 20, tag: String(i + 1) }) }));
    picks.forEach((p, i) => { const go = () => ({ x: S.tall ? S.W * (0.14 + i * 0.24) : S.W * (0.45 + i * 0.14), y: S.H * (S.tall ? 0.78 : 0.76), size: S.tall ? S.W * 0.235 : Math.min(S.W * 0.13, S.H * 0.24) }); p.go = go; Object.assign(p.a, { x: go().x, size: go().size }); wait(300 + i * 90).then(() => tw(p.a, go(), 300, 'back')); });
  } else { const p = { n: -1, a: add(sprite('knop'), { x: W * (tall ? 0.5 : 0.66), y: H * 1.3, size: tall ? W * 0.66 : H * 0.42, z: 20 }) }; p.go = () => ({ x: S.W * (S.tall ? 0.5 : 0.66), y: S.H * (S.tall ? 0.8 : 0.74), size: S.tall ? S.W * 0.6 : S.H * 0.38 }); picks = [p]; wait(300).then(() => tw(p.a, p.go(), 300, 'back')); }
  nodes.push(...picks.map((p) => p.a));
  const names = () => { if (fresh) for (const p of picks) label(NAMES[p.n], p.a.x, p.a.y + p.a.r * 1.28, S.tall ? 20 : 27, { rot: 0.02 }); else label('Slap it', picks[0].a.x, picks[0].a.y + picks[0].a.r * 0.72, S.tall ? 26 : 32, {}); };
  S.over.push(names);
  S.onresize = () => { Object.assign(host.boss, place()); Object.assign(logo, lay()); picks.forEach((p) => Object.assign(p.a, p.go())); };
  let taken = false;
  const choose = async (p) => {
    if (taken || !p) return; taken = true; run.title = null; S.input = null;
    await game.sound.unlock(); wire(game.sound); host.wire(game.sound); toggleMute(!!game.setting('mute'));
    const slap = add(sprite('mep'), { x: p.a.x + 170, y: p.a.y + 40, size: p.a.size * 1.1, z: 60, rot: 0.8 });
    await tw(slap, { x: p.a.x + 8, y: p.a.y - 8, rot: -0.1 }, 110, 'in'); sfx('slap'); sfx('right'); thump(9); confetti(p.a.x, p.a.y, 40); on = false; host.face('happy');
    if (fresh) game.setLevel(p.n);
    await wait(420); host.face('look'); drop(slap, ...nodes); S.over = S.over.filter((f) => f !== line && f !== names); S.onresize = null;
    play();
  };
  run.title = (n) => choose(picks[Math.min(picks.length, n) - 1]);
  S.input = { down(p) {
    const b = host.boss; if (Math.hypot(p.x - b.x, p.y - b.y) < b.size * 0.3) { game.sound.unlock().then(() => { wire(game.sound); sfx('honk'); }); host.face('dizzy'); tw(b, { sx: 1.15, sy: 0.85 }, 80).then(() => tw(b, { sx: 1, sy: 1 }, 260, 'back')).then(() => host.face('look')); return; }
    const hit = picks.map((q) => ({ q, d: Math.hypot(p.x - q.a.x, p.y - q.a.y) })).sort((x, y) => x.d - y.d)[0]; if (hit.d < hit.q.a.r * 1.35) choose(hit.q);
  } };
}

async function boot() {
  setBackdrop([C.sun, C.red], 3, S.tall ? 0.6 : 0.62);
  const fonts = Promise.all(['78px "Alfa Slab One"', '88px Anton', '98px "Londrina Solid"', '900 98px "Londrina Solid"', '70px "Rubik Mono One"', '86px "Abril Fatface"'].map((f) => document.fonts.load(f))).catch(() => {});
  [game] = await Promise.all([open({ game: 'doe' }), Promise.race([fonts, new Promise((r) => setTimeout(r, 2500))])]);
  host = makeHost(game); toggleMute(!!game.setting('mute')); title();
  window.doe = { run, S, host, game, ACTS, teach, ask, bossRound, ending, wall, scene, WORDS }; // for testing
}
boot().catch((e) => { console.error(e); document.body.insertAdjacentHTML('beforeend', '<p style="position:fixed;inset:40% 20px auto;font:24px sans-serif;background:#fff;padding:20px">The word pack did not load. Reload the page to try again.</p>'); });
