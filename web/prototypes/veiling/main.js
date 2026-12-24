// The auction: which lot, when the clues fall, who stops the clock, and what that means.
import { open, plain } from './engine/index.js';
import { hall } from './audio.js';
import { Stage } from './stage.js';
import { finale, gallery } from './end.js';
import { RIVALS, remark } from './rivals.js';
import { FULL } from './scene.js';

const $ = (id) => document.getElementById(id);
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const FREE = 30; // from here down the clues give the word away
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const pick = (list) => list[Math.floor(Math.random() * list.length)];
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const full = (w) => (w.article ? `${w.article.split('/')[0]} ${w.word}` : w.word);
const bare = (t) => t.replace(/^(to be|to|a|an|the) /, '');
const gradeOf = (price) => (price >= 85 ? 3 : price >= 50 ? 2 : price >= FREE ? 1 : 0);
const show = (html, told = false) => { $('face').className = told ? 'told' : ''; $('face').innerHTML = html; };
const GIVEUP = '<button type="button" class="text" data-act="skip">I don’t know after all</button>';
const speaker = '<button type="button" class="text nostop" data-say>Hear it again</button>';

let game; let stage; let snd = null; let lotNo = 0; let over = false;
let picture; const misses = new Map(); let lastRival = false;

/* ---- one input: space, or a tap anywhere ---- */
class Finish extends Error {}
let listener = null;
function emit(event) { if (listener) listener(event); else if (event.type === 'finish') over = true; }
/** Wait for one of these event types. Finishing early always gets through. */
function next(...types) {
  if (over) return Promise.reject(new Finish());
  return new Promise((resolve, reject) => {
    const ready = performance.now() + 260; // the tap that got us here must not also answer
    listener = (e) => {
      if (e.type === 'finish') { listener = null; over = true; reject(new Finish()); } else if (types.includes(e.type) && (types[0] === 'stop' || performance.now() > ready)) { listener = null; resolve(e); }
    };
  });
}
addEventListener('pointerdown', (e) => {
  if (snd === null && game) unlock();
  if (e.button > 0 || e.target.closest('button, input, a, form, #end')) return;
  emit({ type: 'stop' }); emit({ type: 'press' });
});
addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.say !== undefined) return replay();
  if (b.dataset.pick !== undefined) emit({ type: 'pick', i: +b.dataset.pick });
  else if (b.dataset.act) emit({ type: b.dataset.act });
});
addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  if (snd === null && game) unlock();
  const typing = e.target.closest?.('input'); const onButton = e.target.closest?.('button');
  if (e.key === 'Escape') return emit({ type: 'skip' });
  if (typing) return;
  if (e.repeat) return;
  if (e.key === ' ' || (e.key === 'Enter' && !onButton)) {
    if (onButton && !$('end').hidden) return;
    e.preventDefault(); emit({ type: 'stop' }); emit({ type: 'press' });
  } else if (/^[1-4]$/.test(e.key)) emit({ type: 'pick', i: +e.key - 1 });
  else if (e.key === 'r') replay();
  else if (e.key === 'm') $('mute').click();
});
let replay = () => {};

function unlock() {
  game.sound.unlock();
  snd = false;
  try { snd = hall(game); snd.murmur(0.5, 1.5); } catch { snd = false; }
  setMute(!!game.setting('mute'));
}
function setMute(on) {
  game.setting('mute', on); $('mute').textContent = on ? 'Sound off' : 'Sound on'; $('mute').setAttribute('aria-pressed', on);
  if (snd) game.sound.master.gain.setTargetAtTime(on ? 0 : 1, game.sound.ctx.currentTime, 0.02);
}
const play = (name, ...args) => { if (snd) snd[name](...args); };

/* ---- the falling hand ---- */
/**
 * Let the hand fall from `from` to 0 in `seconds`. `marks`: [{ at, run }] fire on the way.
 * Resolves { by: 'you' | rival id | null, price }.
 */
async function fall({ seconds, marks = [], rival = null, from = 100, loop = false, moved = null, quiet = false }) {
  let price = from; let stopped = null; let gone = 0; let lastTick = from;
  const todo = [...marks].sort((a, b) => b.at - a.at);
  document.body.classList.add('running'); $('flag').classList.remove('stopped');
  const done = new Promise((resolve) => {
    stage.onframe = (dt) => {
      if (stopped) return;
      gone += dt / 1000;
      price = Math.max(0, from * (1 - (gone / seconds) ** 1.08));
      while (todo.length && price <= todo[0].at) todo.shift().run();
      const every = price > 70 ? 5 : price > 45 ? 3.4 : price > 22 ? 2.4 : 1.5; // the ticking quickens
      if (lastTick - price > every) { lastTick = price; if (!quiet) play('tick', price); }
      stage.setPrice(price); moved?.(price);
      if (rival && price <= rival.at) { stopped = rival.who; resolve(); } else if (price <= 0) { if (loop) { gone = 0; lastTick = from; } else { stopped = 'nobody'; resolve(); } }
    };
  });
  const tap = next('stop').then(() => { stopped ??= 'you'; });
  try { await Promise.race([done, tap]); } finally { stage.onframe = null; document.body.classList.remove('running'); }
  listener = null;
  $('flag').classList.add('stopped');
  return { by: stopped, price: Math.round(price) };
}

/* ---- first visit: the clock asks how much Dutch you have ---- */
const HECKLE = { 3: ['baron', 'Bluffing costs nothing. Ask me.'], 2: ['widow', 'Some. How cautious.'], 1: ['monkey', '(He knows a bit, too.)'], 0: ['widow', 'Honest, at least.'] };
const LEVELS = [[3, 'Quite a lot', 75], [2, 'Some', 50], [1, 'A bit', 25], [0, 'None yet', 0]];
async function askLevel() {
  stage.show(['tulpenmanie'], { grand: true, open: 0.1 });
  stage.all({ look: -0.2 });
  for (;;) {
    show(`<div class="top"><i></i><span>Veiling, an auction that runs backwards</span></div><h1 class="ask">How much Dutch do you know?</h1><ul class="levels">${LEVELS.map(([n, t]) => `<li><button type="button" data-pick="${n}" tabindex="-1">${t}</button></li>`).join('')}</ul>
      <p class="hint">Stop the clock at your answer: <b>tap anywhere</b>${stage.tall ? '' : ' or press <kbd>space</kbd>'}.</p>`, true);
    let level = 3; let direct = null; let heckled = null;
    const items = [...document.querySelectorAll('.levels li')];
    const moved = (p) => { const i = LEVELS.findIndex(([, , at]) => p >= at); if (LEVELS[i][0] !== heckled) { heckled = LEVELS[i][0]; const [who, text] = HECKLE[heckled]; stage.calm(); stage.pose(who, { look: -0.2, brow: 1, mouth: 0.4 }, 'lean'); stage.say(who, text); } level = LEVELS[i][0]; items.forEach((el, k) => el.classList.toggle('now', k === i)); stage.lots[0].to = 0.1 + (1 - p / 100) * 0.95; stage.lots[0].speed = 1; };
    // a line can also be tapped directly
    const direct1 = (e) => { const b = e.target.closest?.('[data-pick]'); if (b) { direct = +b.dataset.pick; emit({ type: 'stop' }); } };
    addEventListener('click', direct1);
    const result = await fall({ seconds: 15, loop: true, moved, quiet: true });
    removeEventListener('click', direct1);
    if (direct !== null) { level = direct; }
    play('hammer'); stage.hushRemark(); stage.bloom(3); play('win', 2);
    stage.all({ brow: 1, look: -0.4, mouth: 0.3 });
    show(`<p class="verdict"><em>${direct === null ? `Sold at ${result.price}` : 'Sold'}</em></p><h1 class="title">${LEVELS.find(([n]) => n === level)[1]}</h1>
      <p class="line">${['Words are shown calmly first. No clock until you have met them.', 'You start with everyday words, and meet a few new ones.', 'Mostly words you have probably met, some by ear only.', 'Blind lots, missing words and a clock that does not wait.'][level]}</p>
      <div class="row"><button type="button" class="go" data-act="press">Open the auction</button><button type="button" class="text" data-act="again">Not my level</button></div>`);
    $('face').querySelector('.go').focus({ preventScroll: true });
    if ((await next('press', 'again')).type === 'press') { game.setLevel(level); return; }
    stage.show(['tulpenmanie'], { grand: true, open: 0.1 }); stage.calm();
  }
}

/* ---- sentences ---- */
const marked = (gap, fill = null) => gap.map((t, i) => (i % 2 ? (fill === null ? `<mark>${esc(t)}</mark>` : fill === '' ? '<span class="hole"></span>' : `<mark>${esc(fill)}</mark>`) : esc(t))).join('');
const nl = (html) => `<span class="nl" lang="nl">${html}</span>`;
/** Does this text hand over the answer? */
function tells(text, word, dutch = false) {
  if (!text) return true;
  const t = ` ${plain(text)} `;
  if (dutch) return t.includes(plain(word.word)) || t.includes(plain(word.simple.form.split(' ')[0]));
  return [word.en, ...word.accept].some((a) => plain(bare(a)).split(' ').some((p) => p.length > 2 && t.includes(` ${p}`)));
}
/** What the wrong word would have made of the sentence. */
function consequence(word, wrong, how) {
  const is = `“${esc(wrong.en)}” is <b lang="nl">${esc(full(wrong))}</b>.`;
  if (how === 'dutch') return `<b lang="nl">${esc(full(wrong))}</b> is “${esc(wrong.en)}”. ${twist(word, wrong) ?? ''}`;
  return `${is} ${twist(word, wrong) ?? ''}`;
}
function twist(word, wrong) {
  if (word.pos !== wrong.pos) return null;
  const s = word.simple.en; const at = new RegExp(`\\b${bare(word.en).replace(/[^\w ]/g, '.')}\\b`, 'i');
  if (!at.test(s) || bare(word.en).length < 3) return null;
  const said = (m) => { const e = bare(wrong.en); return /^[A-Z]/.test(m) ? e[0].toUpperCase() + e.slice(1) : e; };
  return `You just bid on: <q>${esc(s).replace(at, (m) => `<mark>${esc(said(m))}</mark>`)}</q>`;
}

/* ---- viewing hall: a new word, no clock ---- */
async function viewing(word) {
  veiling.now = { step: 'meet', word };
  document.body.classList.add('viewing');
  stage.lamps([]); stage.setPrice(100); stage.show([word.id], { open: 0.2 }); stage.all({ look: -0.9 }); play('murmur', 0.12);
  stage.lots[0].to = 0.45; stage.lots[0].speed = 0.35;
  const head = `<div class="top"><i></i><span>Kijkdag: new in the hall</span><span class="left">The clock is stopped</span></div>${wordHead(word)}`;
  const line = `<p class="line">${nl(marked(word.simple.gap))}`;
  show(`${head}${line}</p><p class="hint">What could it mean? Guess, then ${stage.tall ? '<b>tap</b>' : '<b>tap</b> or press <kbd>space</kbd>'} to see.</p>`);
  let live = true;
  replay = async () => { await game.say(word, 'word'); };
  (async () => { await wait(250); if (live) await game.say(word, 'word'); await wait(350); if (live) await game.say(word, 'simple'); })();
  await next('press'); live = false;
  stage.lots[0].to = 1; stage.lots[0].speed = 1.4; play('clue', 3); play('clue', 1);
  const parts = word.literal ? `<li><b class="tag">Its parts</b>${esc(word.literal)}</li>` : '';
  show(`${head}<p class="means">${esc(word.en)}${word.picture ? ` <span aria-hidden="true">${word.picture}</span>` : ''}</p>${line}<span class="en">${esc(word.simple.en)}</span></p>
    <ul class="clues">${parts}${word.hook ? `<li><b class="tag">To remember it</b>${esc(word.hook)}</li>` : `<li>${esc(word.def)}</li>`}${word.trap && !stage.tall ? `<li><b class="tag">Careful</b>${esc(word.trap)}</li>` : ''}</ul>
    <p class="hint">${speaker} &nbsp; ${tapTo('go on')}</p>`);
  live = true;
  (async () => { await wait(500); if (live) await game.say(word, 'word'); })();
  await next('press'); live = false;
  game.sound.hush();
  game.met(word);
  document.body.classList.remove('viewing'); play('murmur', 0.4);
}
const tapTo = (what) => (stage.tall ? `<b>Tap</b> to ${what}.` : `<b>Tap</b> or <kbd>space</kbd> to ${what}.`);
const wordHead = (w, ipa = true) => `<div class="word ${full(w).length > 14 ? 'long' : ''}" lang="nl">${esc(full(w))}${ipa && w.ipa && !stage.tall ? `<small>${esc(w.ipa)}</small>` : ''}</div>`;

/* ---- a lot ---- */
function describe(word, format) {
  const s = word.simple; const sent = game.sentence(word) ?? { kind: 'simple', nl: s.nl, en: s.en, gap: s.gap };
  const hear = (kind) => () => game.say(word, kind);
  const li = (body, tag = '', free = false) => `<li class="${free ? 'free' : ''}">${tag ? `<b class="tag">${tag}</b>` : ''}${body}</li>`;
  const give = [];
  if (format === 'gap' || format === 'produce') {
    const letters = plain(word.word); const stub = `${esc(word.word[0])}${' ·'.repeat(Math.max(1, word.word.length - 1))}`;
    const clues = format === 'gap'
      ? [{ at: 74, html: li(esc(sent.en), 'In English') }]
      : [{ at: 74, html: li(esc(word.def)) }, { at: 52, html: li(nl(marked(s.gap, ''))) }];
    if (format === 'gap') clues.push({ at: 52, html: tells(word.hook, word, true) ? li(esc(word.def), 'The missing word means') : li(esc(word.hook), 'A hint') });
    clues.push({ at: FREE, free: true, html: li(`${nl(stub)} (${letters.length} letters)`, 'Giving it away', true) }, { at: 13, free: true, html: li('Listen.', '', true), sound: hear('word') });
    return { ask: format === 'gap' ? 'Which word is missing?' : 'How do you say this in Dutch?', head: format === 'gap' ? `<p class="line" style="font-size:${sent.nl.length > 60 && stage.tall ? 15 : 21}px">${nl(marked(sent.gap, ''))}</p>` : `<div class="word ${word.en.length > 13 ? 'long' : ''}">${esc(word.en)}</div>`, clues, dutch: true, seconds: format === 'gap' ? 26 : 28 };
  }
  // meaning is asked: hold back anything that names it until the giveaway price
  const safe = [];
  if (!tells(word.hook, word)) safe.push(li(esc(word.hook), 'To remember it'));
  if (word.literal && !tells(word.literal, word)) safe.unshift(li(esc(word.literal), 'Its parts'));
  if (word.opposite && !tells(word.opposite, word)) safe.push(li(nl(esc(word.opposite)), 'Its opposite'));
  if (word.clip && word.clip.text.length < 75) safe.push(li(nl(marked(word.clip.gap)), 'From the podcast'));
  if (!safe.length) safe.push(li(`Something to do with: ${esc(word.field)}`));
  if (word.hook && tells(word.hook, word)) give.push(li(esc(word.hook), 'Giving it away', true));
  else if (word.picture) give.push(li(`<span class="pic">${word.picture}</span>`, 'Giving it away', true));
  give.push(li(esc(word.def), give.length ? '' : 'Giving it away', true));
  const last = [{ at: FREE, html: give[0], free: true }, ...(give[1] ? [{ at: 14, html: give[1], free: true }] : [])];
  if (format === 'listen') return {
    ask: 'Blind lot. What did you hear?', head: '<div class="word" aria-label="hidden word"><span class="unknown">?</span></div>', blind: true, seconds: 24,
    clues: [{ at: 76, html: li('Once more, in a sentence.'), sound: hear('simple') }, { at: 52, reveal: true, html: li(nl(marked(s.gap))) }, ...last],
  };
  return { ask: 'What does it mean?', head: wordHead(word), seconds: 22, clues: [{ at: 77, html: li(nl(marked(s.gap))), sound: hear('simple') }, { at: 52, html: safe[0] }, ...last] };
}

/** When would the hall buy it? Early on words that keep slipping away from you, late on words you know. */
function rivalFor(word, fresh) {
  const m = misses.get(word.id) ?? 0;
  if (fresh && !m && (game.today.rights[word.id] ?? 0) < 1) return null; // beginners go first
  let at = m ? 24 + m * 9 : 7 + (1 - game.chance(word)) * 52;
  at += Math.random() * 14 - 7;
  if (lastRival) at -= 14;
  return { who: pick(RIVALS).id, at: Math.max(4, Math.min(56, at)) };
}

function chooseFormat(t) {
  const { level } = game; const x = Math.random();
  if (t.format === 'choose-hard') {
    if (level >= 3) return x < 0.34 ? 'listen' : x < 0.68 ? 'gap' : 'choose-hard';
    if (level === 2) return x < 0.22 ? 'listen' : x < 0.4 ? 'gap' : 'choose-hard';
    if (level === 1 && x < 0.14) return 'listen';
  }
  return t.format;
}

async function lot(t) {
  const { word } = t; let format = chooseFormat(t);
  const fresh = game.today.met.includes(word.id); const plan = describe(word, format);
  lotNo++;
  veiling.now = { step: 'clock', word, format };
  const left = Math.max(0, game.stats().left);
  stage.calm(); stage.show([word.id]); stage.setPrice(100); stage.lamps(plan.clues.map((c) => c.at));
  const head = `<div class="top"><i></i><span>Kavel ${lotNo}</span><span class="left">${left ? `about ${left} to go` : 'last lot'}</span></div>`;
  const tip = lotNo <= 2 && !game.setting('tipped') ? `Stop the clock <b>the moment you know</b>: ${stage.tall ? 'tap anywhere' : 'tap anywhere or <kbd>space</kbd>'}. The sooner you dare, the grander the flower.` : `${stage.tall ? '<b>Tap</b>' : '<b>Tap</b> or <kbd>space</kbd>'} stops the clock.`;
  show(`${head}<p class="ask">${plan.ask}</p><div id="subject">${plan.head}</div><ul class="clues"></ul><p class="hint">${tip}</p>`);
  let alive = true; let seen = 0; let read = false;
  const speak = format !== 'gap' && format !== 'produce';
  replay = () => { if (speak) game.say(word, 'word'); };
  // the word is heard before the hand moves
  if (speak) await Promise.race([game.say(word, 'word'), next('stop').then(() => { alive = false; })]);
  listener = null;
  const marks = plan.clues.map((c, i) => ({ at: c.at, run: () => {
    seen = i + 1; document.querySelector('.clues')?.insertAdjacentHTML('beforeend', c.html);
    if (c.reveal) { read = true; $('subject').innerHTML = wordHead(word); }
    if (c.sound) c.sound(); else play('clue', i);
  } }));
  let rival = rivalFor(word, fresh);
  if (rival) marks.push({ at: rival.at + 8, run: () => { stage.pose(rival.who, { brow: 1, look: -0.2 }, 'lean'); play('creak'); } });
  const slow = game.setting('slow') ? 1.7 : 1;
  const strong = game.strength(word) >= 3 ? 0.8 : 1;
  play('murmur', 0.16, 0.2);
  const stop = alive
    ? await fall({ seconds: plan.seconds * slow * (fresh ? 1.55 : strong), marks, rival, moved: (p) => stage.follow(p) })
    : { by: 'you', price: 100 };
  $('flag').classList.add('stopped');
  game.sound.hush();
  const { price } = stop;
  if (read) format = 'choose-hard';
  if (format === 'listen' && price <= 52) format = 'choose-hard';
  game.setting('tipped', lotNo > 1 || !!game.setting('tipped'));

  if (stop.by === 'nobody') {
    play('lost'); stage.shatter(); note(word, false, { busy: true, format, verdict: 'unsold' }); lastRival = false;
    return reveal(word, { title: 'Doorgedraaid', bad: true, extra: 'Nobody stopped the clock, so nobody bought it. It comes back later.', dutch: plan.dutch });
  }
  if (stop.by !== 'you') {
    lastRival = true; play('hammer');
    stage.pose(stop.by, { brow: 1, hand: 1, look: -0.1, mouth: 0.5 }, 'bid');
    // sometimes the hall is bluffing, and you get a calm chance
    if (!plan.dutch && !fresh && Math.random() < (stop.by === 'baron' ? 0.6 : 0.25)) return bluffed(word, stop, format, plan);
    note(word, false, { busy: true, format, verdict: 'outbid' });
    await wait(260);
    stage.say(stop.by, remark('took', stop.by)); stage.rob(stop.by, word.id);
    return reveal(word, { title: `Gone at ${price}`, bad: true, extra: `${RIVALS.find((r) => r.id === stop.by).name} was quicker. It comes back later.`, dutch: plan.dutch, keep: true });
  }

  lastRival = false;
  // you stopped it: now prove it, calmly
  play('hammer', 0.6); play('murmur', 0.05, 0.1); stage.hushRemark(); stage.all({ look: -0.1, brow: 0.7 });
  const options = format === t.format ? t.options : format === 'produce' ? null : game.options(word, { format });
  const proof = await prove(word, format, options, plan, price);
  return judge(word, proof, { price, format, plan });
}

async function prove(word, format, options, plan, price) {
  veiling.now = { step: 'prove', word, format, options };
  const head = `<div class="top"><i></i><span>Stopped at ${price}</span>${GIVEUP}</div>`;
  if (format === 'produce') return typed(word, head, plan);
  const compact = stage.tall && plan.dutch;
  show(`${head}<p class="ask">${plan.dutch ? 'Which word is missing?' : 'Prove it. What does it mean?'}</p>${compact ? plan.head.replace('21px', '16px') : plan.head}
    <ol class="options ${plan.dutch ? 'dutch' : ''}">${options.map((o, i) => `<li><button type="button" data-pick="${i}"><span>${i + 1}</span>${esc(plan.dutch ? full(o) : o.en)}</button></li>`).join('')}</ol>`);
  const e = await next('pick', 'skip');
  if (e.type === 'skip') return { correct: false, verdict: 'dontknow' };
  return { correct: options[e.i].id === word.id, chosen: options[e.i] };
}

async function typed(word, head, plan) {
  veiling.now = { step: 'type', word };
  document.body.classList.add('typing');
  show(`${head}<p class="ask">Prove it. Type the Dutch${word.article ? ', with de or het' : ''}.</p>${plan.head}
    <form class="row"><input id="answer" lang="nl" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" aria-label="Dutch word"><button class="go" type="submit">Say it</button></form>
    <p class="note" role="status"></p>`);
  const input = $('answer'); input.focus();
  document.querySelector('form').addEventListener('submit', (e) => { e.preventDefault(); emit({ type: 'typed', text: input.value }); });
  try {
    for (;;) {
      const e = await next('typed', 'skip');
      if (e.type === 'skip') return { correct: false, verdict: 'dontknow' };
      const verdict = game.check(word, e.text);
      if (verdict === 'twin') { document.querySelector('.note').textContent = 'That means the same, but this lot is another word. Try again.'; input.select(); continue; }
      if (!e.text.trim()) continue;
      return { correct: verdict !== 'wrong', verdict, text: e.text, chosen: verdict === 'wrong' ? game.words.find((w) => plain(w.word) === plain(e.text).replace(/^(de|het) /, '')) : null };
    }
  } finally { input.blur(); document.body.classList.remove('typing'); }
}

function note(word, correct, options) {
  if (!correct && options.verdict !== 'helped') misses.set(word.id, (misses.get(word.id) ?? 0) + 1);
  return game.answer(word, correct, options);
}

async function judge(word, proof, { price, format, plan }) {
  const helped = price < FREE; const grade = gradeOf(price); const guessed = game.state(word)?.guess;
  if (proof.correct) {
    // bought at the giveaway price: the clues said it, so it is no proof of memory and comes back
    const r = helped ? note(word, false, { busy: true, format, verdict: 'helped' }) : note(word, true, { format, verdict: proof.verdict ?? null });
    if (helped) misses.set(word.id, misses.get(word.id) ?? 0);
    play('hammer'); play('win', grade);
    const who = pick(RIVALS).id;
    stage.all({ brow: grade >= 2 ? 1 : 0, look: -0.9, mouth: grade >= 2 ? -0.4 : 0 }, grade >= 3 ? 'sink' : '');
    if (grade >= 2 || Math.random() < 0.5) stage.say(who, remark(grade >= 2 ? 'bold' : 'late', who));
    const burst = stage.bloom(grade);
    const already = picture.items.find((i) => i.id === word.id);
    if (already) already.grade = Math.max(already.grade, grade);
    else if (picture.items.length < FULL) { picture.items.push({ id: word.id, grade }); if (picture.items.length === FULL) over = false; }
    save();
    (async () => { await burst; await wait(reduced ? 0 : 420); await stage.settle(picture); })();
    const title = [`Yours at ${price}, a little wilted`, `Yours at ${price}`, `Yours at ${price}, in full bloom`, `Yours at ${price}, and it flames!`][grade];
    const extra = helped ? 'The clues gave this one away, so it comes back later.' : proof.verdict === 'article' ? `Right word. Remember: <b lang="nl">${esc(full(word))}</b>.` : proof.verdict === 'near' ? `Close enough. It is spelled <b lang="nl">${esc(full(word))}</b>.` : guessed ? 'You knew this one already.' : r.grew && r.after >= 2 ? ['', '', 'You recognise this word now.', 'You have remembered this one across days.', 'This word is yours for good: by ear and from memory.'][r.after] : '';
    return reveal(word, { title, extra, keep: true, dutch: plan.dutch, happy: true });
  }
  note(word, false, { format, verdict: proof.verdict ?? null });
  play('wrong'); stage.shatter(); picture.fallen = [...(picture.fallen ?? []), word.id].slice(-14); save();
  const who = pick(RIVALS).id;
  stage.all({ look: 0, brow: 1, mouth: -0.2 }); stage.pose(who, { look: -0.2, mouth: 1, brow: 0.5, lid: 0.4 }, 'lean'); stage.say(who, remark('wrong', who));
  const extra = proof.chosen ? consequence(word, proof.chosen, plan.dutch ? 'dutch' : 'meaning') : proof.text ? `You wrote “${esc(proof.text)}”.` : '';
  return reveal(word, { title: proof.verdict === 'dontknow' ? 'Not sold' : 'Not that one', bad: true, extra, oops: !!proof.chosen, dutch: plan.dutch });
}

/** The rival stopped it, and is wrong. Yours if you know it. */
async function bluffed(word, stop, format, plan) {
  const five = game.options(word, { n: 5, format: format === 'listen' ? 'choose-hard' : format });
  veiling.now = { step: 'wait' };
  const claim = five.find((o) => o.id !== word.id); const options = five.filter((o) => o !== claim).slice(0, 4);
  if (!options.includes(word)) options[0] = word;
  await wait(200); stage.say(stop.by, remark('bluff', stop.by).replaceAll('%', claim.en));
  const name = RIVALS.find((r) => r.id === stop.by).name;
  veiling.now = { step: 'prove', word, format: 'bluff', options };
  show(`<div class="top"><i></i><span>${name} stopped at ${stop.price}</span>${GIVEUP}</div><p class="ask">“${esc(claim.en)}” is wrong. Yours, if you know it.</p>${wordHead(word)}
    <ol class="options">${options.map((o, i) => `<li><button type="button" data-pick="${i}"><span>${i + 1}</span>${esc(o.en)}</button></li>`).join('')}</ol>`);
  const e = await next('pick', 'skip');
  stage.pose(stop.by, { look: 0.8, mouth: -0.6, brow: 0.8 }, 'sink');
  return judge(word, e.type === 'skip' ? { correct: false, verdict: 'dontknow' } : { correct: options[e.i].id === word.id, chosen: options[e.i] }, { price: stop.price, format: format === 'listen' ? 'choose-hard' : format, plan });
}

/** After every answer the hall falls quiet: word, sound, meaning. */
async function reveal(word, { title, bad = false, extra = '', oops = false, keep = false, dutch = false }) {
  veiling.now = { step: 'reveal', word, title };
  play('murmur', 0.05, 0.1);
  const sent = dutch ? game.sentence(word) ?? word.simple : { kind: 'simple', gap: word.simple.gap, en: word.simple.en };
  show(`<p class="verdict ${bad ? 'no' : ''}"><em>${bad ? '<span aria-hidden="true">✕</span> ' : ''}${title}</em></p>${wordHead(word)}<p class="means">${esc(word.en)}${word.picture ? ` <span aria-hidden="true">${word.picture}</span>` : ''}</p>
    ${extra && oops ? `<p class="oops">${extra}</p>` : ''}
    <p class="line">${nl(marked(sent.gap))}<span class="en">${esc(sent.en)}</span></p>
    ${extra && !oops ? `<p class="line">${extra}</p>` : ''}
    ${bad && word.hook && !(stage.tall && (oops || (extra && word.hook.length + sent.en.length > 80))) ? `<ul class="clues"><li><b class="tag">To remember it</b>${esc(word.hook)}</li></ul>` : ''}
    <p class="hint">${speaker} &nbsp; ${tapTo('see the next lot')}</p>`, true);
  let live = true;
  const both = async () => { await game.say(word, 'word'); await wait(200); if (live) await game.say(word, sent.kind === 'clip' ? 'clip' : 'simple'); };
  replay = both;
  (async () => { await wait(bad ? 420 : 620); if (live) await both(); })();
  await next('press'); live = false; game.sound.hush(); stage.hushRemark();
  if (!keep) document.body.classList.remove('lotting');
  play('murmur', 0.4);
}

/* ---- two look-alikes, one sentence ---- */
function mixedPair() {
  const known = game.words.filter((w) => game.today.right.has(w.id) && !game.today.wrong.has(w.id));
  const near = (a, b) => a.pos === b.pos && a.en !== b.en && !a.clash.includes(b.id) && !b.clash.includes(a.id);
  for (const w of known.sort(() => Math.random() - 0.5)) {
    const twin = w.alike.map((id) => game.byId.get(id)).find((o) => o && near(w, o) && (game.level > 0 || game.state(o)));
    if (twin) return [w, twin];
  }
  const [a, b] = known; const c = known.find((o) => o !== a && a && near(a, o));
  return c ? [a, c] : b && near(a, b) ? [a, b] : null;
}
async function mixed([word, twin]) {
  lotNo++;
  const pair = Math.random() < 0.5 ? [word, twin] : [twin, word]; const s = word.simple;
  stage.calm(); stage.show(pair.map((w) => w.id)); stage.setPrice(100); stage.lamps([62]);
  const heads = `<div class="row">${pair.map((w) => `<span class="word long" lang="nl">${esc(full(w))}</span>`).join('<span class="ask">or</span>')}</div>`;
  show(`<div class="top"><i></i><span>Kavel ${lotNo}, a mixed lot</span></div><p class="ask">Two words, one gap. Which one fits?</p>${heads}<p class="line" style="font-size:21px">${nl(marked(s.gap, ''))}</p><ul class="clues"></ul><p class="hint">${tapTo('stop')}</p>`);
  veiling.now = { step: 'clock', word, format: 'mixed' };
  const stop = await fall({ seconds: game.setting('slow') ? 26 : 16, moved: (p) => stage.follow(Math.max(p, 34)), marks: [{ at: 62, run: () => { document.querySelector('.clues').insertAdjacentHTML('beforeend', `<li>${esc(s.en)}</li>`); play('clue', 2); } }] });
  if (stop.by !== 'you') { play('lost'); return reveal(word, { title: 'Doorgedraaid', bad: true, extra: `The other one, <b lang="nl">${esc(full(twin))}</b>, is “${esc(twin.en)}”.` }); }
  play('hammer', 0.6);
  show(`<div class="top"><i></i><span>Stopped at ${stop.price}</span></div><p class="ask">Which one fits?</p><p class="line" style="font-size:21px">${nl(marked(s.gap, ''))}</p><ol class="options dutch">${pair.map((w, i) => `<li><button type="button" data-pick="${i}"><span>${i + 1}</span>${esc(full(w))}</button></li>`).join('')}</ol>`);
  veiling.now = { step: 'prove', word, format: 'mixed', options: pair };
  let e; do e = await next('pick'); while (e.i > 1);
  const right = pair[e.i] === word; const at = pair.indexOf(word);
  game.answer(word, right, { format: 'gap', busy: true });
  const both = `<b lang="nl">${esc(full(word))}</b> is “${esc(word.en)}”, <b lang="nl">${esc(full(twin))}</b> is “${esc(twin.en)}”.`;
  if (right) { play('win', 2); stage.lots[1 - at].goneTo = 0.86; const who = pick(RIVALS).id; stage.say(who, remark('bold', who)); stage.bloom(2, at); return reveal(word, { title: 'Sharp eyes', extra: both }); }
  play('wrong'); stage.shatter(); const who = pick(RIVALS).id; stage.say(who, remark('wrong', who));
  return reveal(word, { title: 'The other one', bad: true, extra: `${both} ${twist(word, twin) ?? ''}`, oops: true });
}

/* ---- tulip mania ---- */
async function mania() {
  const won = picture.items.filter((i) => i.grade > 0 && i.grade < 4);
  const pool = game.words.filter((w) => game.today.right.has(w.id) && w.word.length < 13);
  const word = pool.sort((a, b) => game.today.met.includes(b.id) - game.today.met.includes(a.id) || game.chance(b) - game.chance(a))[Math.floor(Math.random() * Math.min(3, pool.length))];
  if (won.length < 3 || !word || picture.items.some((i) => i.grade === 4)) return;
  const best = won.filter((i) => i.id !== word.id).reduce((a, b) => (b.grade >= a.grade ? b : a)); const stake = game.byId.get(best.id);
  stage.calm(); stage.lamps([]); stage.setPrice(100); stage.show([word.id], { grand: true, open: 0.35 }); stage.all({ look: -0.9, brow: 1 }, 'lean'); play('murmur', 0.7);
  show(`<div class="top"><i></i><span>Last lot: tulip mania</span></div><h1 class="title">Semper Augustus</h1>
    <p class="line">In 1637 a single bulb was said to cost as much as a canal house. Today it costs one word: <b>English to Dutch, no options</b>.</p>
    <p class="line">Get it wrong and Baron van Bluf takes your best flower, <b lang="nl">${esc(stake.word)}</b>.</p>
    <div class="row"><button type="button" class="go" data-act="dare">Bid everything</button><button type="button" class="text" data-act="skip">Keep my bouquet</button></div>`);
  veiling.now = { step: 'mania', word };
  if ((await next('dare', 'skip')).type === 'skip') { document.body.classList.remove('lotting'); return; }
  play('hammer'); play('murmur', 0.04, 0.1); stage.all({ look: 0, brow: 1 });
  const proof = await typed(word, `<div class="top"><i></i><span>Everything on one word</span>${GIVEUP}</div>`, { head: `<div class="word ${word.en.length > 13 ? 'long' : ''}">${esc(word.en)}</div>` });
  // a stretch beyond what the word has earned: a miss here is no sign of forgetting
  game.answer(word, proof.correct, { format: 'produce', busy: true, verdict: proof.verdict ?? null });
  if (proof.correct) {
    const had = picture.items.findIndex((i) => i.id === word.id); if (had >= 0) picture.items.splice(had, 1);
    picture.items.push({ id: word.id, grade: 4 }); save();
    play('hammer'); play('win', 4); stage.all({ look: -0.9, brow: 1, mouth: -0.6 }, 'sink'); stage.say('monkey', 'Ook!!!');
    const burst = stage.bloom(3); (async () => { await burst; await wait(600); await stage.settle(picture); })();
    return reveal(word, { title: 'Semper Augustus is yours', extra: proof.verdict === 'article' ? `Mind the article: <b lang="nl">${esc(full(word))}</b>.` : 'From memory, without options. That is the real thing.', keep: true });
  }
  picture.items = picture.items.filter((i) => i !== best); picture.fallen = [...(picture.fallen ?? []), best.id]; save();
  play('wrong'); stage.shatter(); stage.picture = picture; stage.pins.baron = best.id; stage.pose('baron', { mouth: 1, brow: 1, hand: 1 }, 'bid'); stage.say('baron', 'This is how I lost the windmill! Thank you!');
  stage.paint();
  return reveal(word, { title: 'All lost, nobly', bad: true, extra: proof.chosen ? consequence(word, proof.chosen, 'dutch') : proof.text ? `You wrote “${esc(proof.text)}”.` : '' });
}

/* ---- a sitting ---- */
function save() { game.setting('current', { ...picture, at: Date.now() }); }
const isNoun = (id) => game.byId.get(id)?.pos === 'NOUN';
function titleOf(p) {
  const best = [...p.items].sort((a, b) => b.grade - a.grade || isNoun(b.id) - isNoun(a.id)).slice(0, 3).map((i) => game.byId.get(i.id)?.word).filter(Boolean);
  if (!best.length) return 'Stilleven zonder bloemen';
  return `Stilleven met ${best.length > 1 ? `${best.slice(0, -1).join(', ')} en ${best.at(-1)}` : best[0]}`;
}

async function sitting() {
  over = false; lotNo = 0; misses.clear(); lastRival = false; stage.pins = {}; stage.calm();
  picture = { seed: Math.floor(Math.random() * 1e6), items: [], fallen: [] };
  stage.picture = picture; stage.paint();
  $('finish').hidden = false;
  game.begin({ minutes: 5, due: 12, maxNew: game.level ? 3 : 5 });
  if (!game.stats().left) game.more(5);
  const started = Date.now(); let mixedDone = false;
  try {
    for (let t; (t = game.turn()); ) {
      if (t.kind === 'meet') await viewing(t.word); else await lot(t);
      if (!mixedDone && lotNo >= 8) { const pair = mixedPair(); if (pair) { mixedDone = true; await mixed(pair); } }
      if (Date.now() - started > 7 * 60000) break; // enough for one day; the rest keeps
    }
    await mania();
  } catch (e) { if (!(e instanceof Finish)) throw e; }
  listener = null; over = false; replay = () => {};
  document.body.classList.remove('lotting', 'viewing', 'typing', 'running'); stage.onframe = null; game.sound.hush(); stage.hushRemark();
  $('finish').hidden = true;
  picture.title = titleOf(picture); picture.day = new Date().toISOString().slice(0, 10);
  if (picture.items.length) game.setting('gallery', [...(game.setting('gallery') ?? []), picture].slice(-30));
  game.setting('current', null); game.flush();
  veiling.now = { step: 'end' };
  await finale({ game, stage, picture, snd, next, play });
}

/** Coming back: your last picture on the wall behind, one tap to play. */
async function home() {
  const walls = game.setting('gallery') ?? []; const last = walls.at(-1);
  if (last) { stage.picture = last; stage.paint(); }
  const s = game.stats();
  for (;;) {
    stage.calm();
    show(`<p class="ask">The hall is open.</p><h1 class="title">Veiling</h1>
      <p class="line">${s.due ? `${s.due === 1 ? 'One of your words is' : `${Math.min(12, s.due)} of your words are`} back under the hammer today.` : 'Nothing is due. There are new flowers to see.'} You know ${s.remembered} of ${s.total}.</p>
      <div class="row"><button type="button" class="go" data-act="press">Start the clock</button>${last ? '<button type="button" class="text" data-act="wall">Your paintings</button>' : ''}</div>
      <p class="hint">${tapTo('begin')}</p>`);
    if ((await next('press', 'wall')).type === 'press') return;
    await gallery({ game, next });
  }
}

async function main() {
  picture = { seed: 41, items: [], fallen: [] };
  stage = new Stage({ reduced });
  window.veiling = { stage, now: null, get picture() { return picture; } }; // for scripted play
  show('<p class="ask">Opening the hall…</p>');
  try { game = await open({ game: 'veiling' }); } catch { show('<p class="ask">The word list did not load. Reload the page to try again.</p>'); return; }
  setMute(!!game.setting('mute'));
  const slow = () => { const on = !!game.setting('slow'); $('slow').setAttribute('aria-pressed', on); $('slow').textContent = on ? 'Slow clock: on' : 'Slow clock'; };
  slow();
  $('slow').onclick = () => { game.setting('slow', !game.setting('slow')); slow(); $('slow').blur(); };
  $('mute').onclick = () => { if (snd === null) unlock(); setMute(!game.setting('mute')); $('mute').blur(); };
  $('finish').onclick = () => { $('finish').blur(); emit({ type: 'finish' }); };
  document.addEventListener('visibilitychange', () => { if (snd) document.hidden ? game.sound.ctx.suspend() : game.sound.ctx.resume(); });
  if (game.level === null) {
    // a full bouquet waits in the dark behind the first question
    const show = 'tulp roos pioen klaproos anemoon iris anjer narcis lelie goudsbloem kievitsbloem dahlia'.split(' ');
    stage.picture = { seed: 7, items: show.map((id, i) => ({ id, grade: 2 + (i % 2) })), fallen: [] }; stage.paint();
    await askLevel();
  } else await home();
  for (;;) await sitting();
}
main();
