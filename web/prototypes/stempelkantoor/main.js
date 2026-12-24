// The office: puts forms on the desk, handles stamps and pencil, and tells the engine what was shown to be known.
import { open } from './engine/index.js';
import { BACK, CAUGHT, COACH, MEMOS, RUBBER, THANKS, TITLES, applicant, line } from './copy.js';
import { gapSentence, hasPhoto, judge, makeCase, said, shuffle, story } from './cases.js';
import { grain, imprint, loop, smooth, stampArt } from './ink.js';
import { face, newFace } from './people.js';
import { Sfx } from './sfx.js';

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const esc = (s) => String(s ?? '').replace(/[<&"]/g, (m) => ({ '<': '&lt;', '&': '&amp;', '"': '&quot;' })[m]);
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const slot = $('#slot'), slips = $('#slips'), wall = $('#wall');
const RULES = ['meaning', 'article', 'sentence', 'opposite', 'listen', 'photo'];
const STOCK = { meaning: 'pink', article: 'yellow', sentence: 'sky', listen: 'mint', opposite: 'lilac', photo: 'pink' };
const EAR = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M3 9v6h4l6 5V4L7 9z"/><path d="M16 8q3 4 0 8M18.5 5.5q5 6.5 0 13" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>';
const TICK = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="12" fill="#ffd21f"/><path d="M6 12.5l4 4 8-9" fill="none" stroke="#111" stroke-width="3.5"/></svg>';
const CLIP = '<svg class="clip" viewBox="0 0 30 70" aria-hidden="true"><path d="M8 20v32a7 7 0 0 0 14 0V14a10 10 0 0 0-20 0v40" fill="none" stroke="#5b646b" stroke-width="3.5" stroke-linecap="round"/></svg>';

let game, sfx, rules = 1, muted = false, lieBias = 0.5, serial = 4100 + Math.floor(Math.random() * 800);
/** What the desk is waiting for right now; clicks, keys and stamps all go through it. */
const now = { mode: 'idle', resolve: null, circled: null, slip: null, c: null, el: null };

// ---------- small furniture ----------
const coach = (text = '') => { $('#coach').textContent = text; };
function bubble(text) {
  const b = $('#bubble');
  if (text) b.textContent = text;
  b.classList.toggle('on', Boolean(text));
}
const showFace = (f, mood, hold) => { $('#person').innerHTML = face(f, mood, hold); };
function arrive(f) {
  showFace(f, 'plain');
  if (!calm.matches) $('#person').animate([{ transform: 'translateX(70%)' }, { transform: 'none' }], { duration: 260, easing: 'cubic-bezier(.2,1.2,.4,1)' });
}
const shutter = (up, text = 'Gesloten') => { $('#shutter-text').textContent = text; $('#shutter').classList.toggle('up', up); sfx?.shutter(); };
/** The office clock is the progress bar: a sitting runs from nine to five. */
let hour = '9:00';
function clock(p) {
  const h = 9 + 8 * Math.min(1, p);
  hour = `${Math.floor(h)}:${String(Math.floor((h % 1) * 60)).padStart(2, '0')}`;
  const el = $('#clock');
  if (!el.firstChild) {
    el.innerHTML = `<svg viewBox="0 0 100 100" role="img"><circle cx="50" cy="50" r="50" fill="#111"/><circle cx="50" cy="50" r="43" fill="#fff"/>${Array.from({ length: 12 }, (_, i) => `<rect x="48" y="10" width="4" height="${i % 3 ? 7 : 13}" transform="rotate(${i * 30} 50 50)"/>`).join('')}<path class="hand h" d="M46.5 55V24h7v31z"/><path class="hand m" d="M48 57V13h4v44z" fill="#e3210f"/><circle cx="50" cy="50" r="5"/></svg>`;
  }
  $('.h', el).style.transform = `rotate(${h * 30}deg)`;
  $('.m', el).style.transform = `rotate(${h * 360}deg)`;
  $('svg', el).setAttribute('aria-label', `Office clock: ${hour}. The day ends at 17:00.`);
}
function setMute(on) {
  muted = on;
  $('#mute').innerHTML = `<svg viewBox="0 0 24 24" fill="#111"><path d="M3 9v6h4l6 5V4L7 9z"/>${on ? '<path d="M15.5 9l6 6m0-6l-6 6" stroke="#e3210f" stroke-width="2.6"/>' : '<path d="M16 8q3 4 0 8M18.5 5.5q5 6.5 0 13" fill="none" stroke="#111" stroke-width="2.2" stroke-linecap="round"/>'}</svg>`;
  $('#mute').setAttribute('aria-pressed', on);
  if (game?.sound.context) game.sound.master.gain.value = on ? 0 : 1;
}
const mark = (gap) => (gap ? gap.map((p, i) => (i % 2 ? `<mark>${esc(p)}</mark>` : esc(p))).join('') : '');
const tools = (...on) => { $('#tools').classList.toggle('bare', !on.length); ['ok', 'in', 'no'].forEach((k) => $(`#tool-${k}`).classList.toggle('off', !on.includes(k))); };
const stampIdle = (kind, idle) => $(`#stamp-${kind}`).classList.toggle('idle', idle);

/** Shrink type until a word stays on its line. */
function sizeWord(el, max, min = 24) {
  let s = max;
  el.style.fontSize = `${s}px`;
  while (s > min && el.scrollWidth > el.clientWidth) el.style.fontSize = `${(s -= 2)}px`;
}
function fit() {
  const h = $('.holder:last-child', slot);
  if (!h) return;
  const room = slot.clientHeight - 4, need = h.offsetHeight + 10 + (h.dataset.over | 0);
  h.style.setProperty('--fit', Math.min(1, room / need));
  h.style.transform = `translateY(${h.dataset.over ? 12 : 0}px) scale(${Math.min(1, room / need)})`;
}
const watch = new ResizeObserver(fit); // the desk shrinks when slips or stamps come out, papers grow when fonts arrive
watch.observe(slot);

/** Put a paper on the desk. It is pushed through the counter window and settles slightly crooked. */
function lay(html, { over = 0, quiet = false } = {}) {
  slot.replaceChildren();
  slips.classList.toggle('none', !html.includes('sheet form'));
  const h = document.createElement('div');
  h.className = 'holder';
  h.dataset.over = over;
  h.innerHTML = `<div class="mover">${html}</div>`;
  slot.append(h);
  watch.observe(h);
  fit();
  const tilt = (Math.random() - 0.5) * 1.5, mover = h.firstElementChild;
  mover.style.transform = `rotate(${tilt}deg)`;
  if (!quiet) {
    sfx?.slide();
    mover.animate(calm.matches ? [{ opacity: 0 }, { opacity: 1 }] : [
      { transform: `translateY(-${wall.offsetHeight * 0.75}px) scale(.42,.3) rotate(${tilt * 5}deg)`, opacity: 0.4 },
      { transform: `translateY(14px) scale(1) rotate(${tilt * -1.4}deg)`, opacity: 1, offset: 0.68 },
      { transform: `rotate(${tilt}deg)` },
    ], { duration: calm.matches ? 120 : 340, easing: 'cubic-bezier(.2,.8,.3,1)' });
  }
  return mover;
}
async function takeAway(to = 'down') {
  const m = $('.mover', slot);
  if (!m) return;
  sfx.away();
  const x = to === 'ok' ? -innerWidth * 0.36 : to === 'no' ? innerWidth * 0.36 : 0;
  await m.animate(calm.matches ? [{ opacity: 1 }, { opacity: 0 }] : [{}, { transform: `translate(${x}px, ${innerHeight * 0.62}px) rotate(${x / 40}deg) scale(${x ? 0.36 : 0.9})` }], { duration: calm.matches ? 100 : 230, easing: 'cubic-bezier(.5,0,.9,.6)', fill: 'forwards' }).finished;
  slot.replaceChildren();
}
function pile(kind, stock) {
  const s = $(`#tool-${kind} .stack`), i = document.createElement('i'), n = s.childElementCount;
  i.style.cssText = `background-color:var(--${stock});bottom:${n * 3 - 30}px;transform:translateX(${(Math.random() - 0.5) * 12}px) rotate(${(Math.random() - 0.5) * 3}deg)`;
  s.append(i);
}

// ---------- waiting for the player ----------
function ask(mode, extra = {}) {
  Object.assign(now, { mode, ...extra });
  return new Promise((resolve) => { now.resolve = (v) => { now.resolve = null; now.mode = 'busy'; resolve(v); }; });
}
/** Wait for [data-do] buttons; returns which. Space presses the first. */
const choose = () => ask('choose');

// ---------- stamps ----------
const held = {};
function allowed(kind) {
  if (now.mode === 'recall') { now.resolve?.(); return false; }
  if (now.mode === 'seal') { now.resolve?.(); return false; }
  if (now.mode === 'single') return !now.gate || now.gate();
  if (now.mode !== 'judge') return false;
  if (kind === 'no' && !now.circled) return nudge(COACH.noCircle);
  if (kind === 'no' && !now.slip && claimOf(now.circled).slips) return nudge(COACH.noSlip);
  return true;
}
const claimOf = (key) => now.c.claims.find((x) => x.key === key) ?? now.c.claims[0];
function nudge(text) {
  coach(text);
  sfx.clunk();
  if (!calm.matches) $('#coach').animate([{ transform: 'none' }, { transform: 'translateX(-9px)' }, { transform: 'translateX(9px)' }, { transform: 'none' }], 190);
  return false;
}
function raise(kind) {
  if (held.kind || !allowed(kind)) return;
  const el = $(`#stamp-${kind}`), box = $('.here', slot);
  if (!box) return;
  el.classList.remove('wake');
  const a = el.getBoundingClientRect(), b = box.getBoundingClientRect();
  const jx = (Math.random() - 0.5) * 22, jy = (Math.random() - 0.5) * 12;
  Object.assign(held, { kind, el, at: performance.now(), x: b.left + b.width / 2 - (a.left + a.width / 2) + jx, y: b.top + b.height / 2 - a.bottom + jy, px: b.left + b.width / 2 + jx, py: b.top + b.height / 2 + jy });
  $('.pencil', slot)?.classList.add('done');
  sfx.lift();
  el.style.zIndex = 20;
  el.style.transition = `transform ${calm.matches ? 60 : 150}ms cubic-bezier(.2,.9,.3,1), filter 150ms`;
  el.style.transform = `translate(${held.x}px, ${held.y - 74}px) rotate(${kind === 'no' ? 4 : -4}deg) scale(1.1)`;
  el.style.filter = 'drop-shadow(0 58px 13px rgba(0,30,10,.32))';
}
function drop(el) {
  el.style.transition = 'transform 260ms cubic-bezier(.3,1.2,.5,1), filter 200ms';
  el.style.transform = ''; el.style.filter = '';
  setTimeout(() => { el.style.zIndex = ''; }, 260);
}
async function slam() {
  if (!held.kind || held.falling) return;
  held.falling = true;
  const { kind, el } = held, time = performance.now() - held.at, weight = Math.min(1, time / 900);
  await wait(Math.max(0, 165 - time)); // a quick tap gets the whole swing as well
  el.style.transition = 'transform 62ms cubic-bezier(.7,0,1,.8), filter 62ms';
  el.style.transform = `translate(${held.x}px, ${held.y + 6}px) rotate(0deg) scale(1.02,.94)`;
  el.style.filter = 'drop-shadow(0 2px 1px rgba(0,30,10,.5))';
  await wait(62);
  sfx.thump(weight);
  navigator.vibrate?.(18 + weight * 20);
  const paper = $('.mover', slot), sheet = $('.sheet', paper), box = $('.here', sheet), ink = imprint(kind, weight);
  let x = box.offsetWidth / 2, y = box.offsetHeight / 2;
  for (let n = box; n && n !== sheet; n = n.offsetParent) { x += n.offsetLeft; y += n.offsetTop; }
  ink.style.left = `${x - parseFloat(ink.style.width) / 2 + (Math.random() - 0.5) * 12}px`;
  ink.style.top = `${y - parseFloat(ink.style.height) / 2 + (Math.random() - 0.5) * 10}px`;
  ink.style.transform = `rotate(${(kind === 'ok' ? -11 : -4) + (Math.random() - 0.5) * 9}deg)${innerWidth < 640 ? ' scale(.8)' : ''}`;
  sheet.append(ink);
  if (!calm.matches) {
    const k = 2 + weight * 4;
    $('#desk').animate([{ transform: `translateY(${k}px)` }, { transform: `translateY(${-k * 0.6}px)` }, { transform: `translateY(${k * 0.3}px)` }, { transform: 'none' }], 190);
    $$('.stack i, .clip').forEach((i) => i.animate([{ translate: '0 0' }, { translate: `0 ${-2 - Math.random() * k}px` }, { translate: '0 0' }], 170));
    paper.animate([{ scale: '1' }, { scale: '1.012 .985' }, { scale: '1' }], 150);
  }
  await wait(calm.matches ? 20 : 70 + weight * 50); // the desk holds its breath
  drop(el);
  delete held.kind; delete held.falling;
  now.resolve?.({ stamp: kind, circled: now.circled, slip: now.slip });
}
for (const kind of ['ok', 'in', 'no']) {
  const el = $(`#stamp-${kind}`);
  el.innerHTML = stampArt(kind);
  el.addEventListener('pointerdown', (e) => { if (e.button) return; try { el.setPointerCapture(e.pointerId); } catch { /* gone */ } raise(kind); });
  el.addEventListener('pointerup', () => { el.blur(); slam(); });
  el.addEventListener('pointercancel', slam);
  el.addEventListener('contextmenu', (e) => e.preventDefault());
  el.addEventListener('click', (e) => { if (!e.detail && !held.kind) { raise(kind); slam(); } }); // Enter or a screen reader
}

// ---------- forms ----------
const wordHtml = (w, art = true) => `<p class="word">${w.article && art ? `<span class="art">${w.article}</span> ` : ''}${esc(w.word)}</p>`;
const also = (w) => { const a = (w.accept ?? []).filter((x) => x !== w.en).slice(0, 2); return a.length ? `<span class="also">or: ${esc(a.join(', '))}</span>` : ''; };
const scribble = () => {
  const p = Array.from({ length: 13 }, (_, i) => [4 + i * 7.5 + Math.random() * 7, 13 + (i % 2 ? -1 : 1) * Math.random() * 11]);
  return `<svg class="sign" viewBox="0 0 104 26" aria-hidden="true"><path d="${smooth(p)}" fill="none" stroke="#1a2fc4" stroke-width="2"/></svg>`;
};
/** Every word can be circled; punctuation stays glued to its word. */
function sentenceHtml(tokens) {
  const html = tokens.map((t, i) => (t.space ? '</span> <span>' : t.mark ? esc(t.text) : `<button type="button" class="tok val-box" data-key="${t.hole ? 'word' : `t${i}`}">${esc(t.text)}</button>`));
  return `<span>${html.join('')}</span>`;
}
function formHtml(c, who) {
  const [code, nl, en] = TITLES[c.type], w = c.word, reveal = c.type === 'sentence';
  const claims = c.claims.map((x, i) => {
    const k = `<kbd class="key">${i + 2}</kbd>`;
    if (x.kind === 'article') return `<button type="button" class="claim" data-key="article"><span class="tag">3 Lidwoord <i>article</i></span>${k}<span class="boxes val-box">${['de', 'het'].map((a) => `<span><i class="${a === x.shown ? 'x' : ''}"></i>${a}</span>`).join('')}</span></button>`;
    if (x.kind === 'opposite') return `<button type="button" class="claim" data-key="opposite"><span class="tag">3 Tegendeel <i>opposite</i></span>${k}<span class="val val-box">${esc(x.shown)}</span></button>`;
    if (x.kind === 'photo') return `<button type="button" class="claim" data-key="meaning"><span class="tag">2 Pasfoto <i>this is what I mean</i></span>${k}<span class="photo val-box">${x.shown.picture}</span></button>`;
    return `<button type="button" class="claim" data-key="meaning"><span class="tag">2 Betekenis <i>claims to mean</i></span>${k}<span class="val val-box">${esc(x.shown.en)}</span>${also(x.shown)}</button>`;
  });
  const top = reveal
    ? `<div class="wordbox"><span class="tag">1 Wat er moet staan <i>what it should say</i></span><p class="en">${esc(c.sentence.en)}</p></div>`
    : c.type === 'listen'
      ? `<div class="wordbox"><span class="tag">1 Woord <i>heard on the line</i></span><button type="button" class="hear" aria-label="Hear it again">${EAR}again</button><div class="wave">${'<i></i>'.repeat(44)}</div></div>`
      : `<div class="wordbox"><span class="tag">1 Woord <i>word</i></span>${c.type === 'article' ? '' : `<button type="button" class="hear" aria-label="Hear it again">${EAR}hear</button>`}${wordHtml(w, c.type !== 'article')}</div>`;
  const mid = reveal
    ? `<div class="sent"><span class="tag">2 Zin <i>the Dutch as filed</i></span><p>${sentenceHtml(c.tokens)}</p></div>`
    : `<div class="claims${claims.length > 1 ? ' two' : ''}">${claims.join('')}</div>`;
  return `<div class="carbon"></div><article class="sheet form ${STOCK[c.type]}" data-type="${c.type}">
    <header><span class="code">${code}</span><h2>${nl}<small>${en}</small></h2><span class="no">No.<br>${String(serial++).padStart(6, '0')}</span></header>
    ${top}${mid}
    <footer><div><span class="tag">Aanvrager <i>applicant</i></span><p class="who">${esc(who.name)}</p>${scribble()}</div><div class="here"><span class="tag">Stempel <i>stamp here</i></span></div></footer>
    <svg class="pencil" aria-hidden="true"></svg></article>`;
}

/** The blue window envelope: the word shows through, the claims do not. Recall first. */
function envelope(form, c, prompt) {
  const env = document.createElement('div');
  env.className = 'env';
  form.append(env);
  const W = env.offsetWidth, H = env.offsetHeight, off = (W - form.offsetWidth) / 2, box = $('.wordbox', form);
  const small = innerWidth < 640;
  const x = box.offsetLeft + off - 8, y = box.offsetTop + off + 1, w = W - x - (small ? 48 : 60), h = box.offsetHeight - 4;
  const cut = W - (small ? 38 : 46), teeth = [];
  for (let i = 0; i <= 30; i++) teeth.push(`${(cut + (i % 2 ? 3.5 : -2.5) + Math.random() * 3).toFixed(1)} ${((i / 30) * H).toFixed(1)}`);
  const art = `<p class="from">Ministerie van Betekenis<br>Loket 7</p><p class="ask" style="top:${y + h + 20}px">${prompt}</p><span class="perf"></span><span class="edge">Hier openscheuren</span>`;
  const left = `M0 0L${teeth.join('L')}L0 ${H}ZM${x} ${y}V${y + h}H${x + w}V${y}Z`, right = `M${W} 0L${teeth.join('L')}L${W} ${H}Z`;
  env.innerHTML = `<button type="button" aria-label="Tear the envelope open"></button><div class="part" style="clip-path:path(evenodd,'${left}')">${art}</div><div class="part" style="clip-path:path('${right}')">${art}</div><div class="glass" style="left:${x}px;top:${y}px;width:${w}px;height:${h}px"></div>`;
  $$('.part, .glass', env).forEach((p) => { p.style.pointerEvents = 'none'; });
  env.addEventListener('click', () => now.mode === 'recall' && now.resolve?.());
  return async () => {
    sfx.rip();
    env.style.pointerEvents = 'none';
    const [a, b] = $$('.part', env);
    $('.glass', env).remove();
    if (calm.matches) { env.remove(); return; }
    b.animate([{}, { transform: 'translate(70px,-16px) rotate(9deg)', offset: 0.45 }, { transform: 'translate(150px,520px) rotate(48deg)', opacity: 0 }], { duration: 480, easing: 'ease-in', fill: 'forwards' });
    const go = a.animate([{}, { transform: 'translate(-26px,10px) rotate(-1.5deg)', offset: 0.35 }, { transform: 'translate(-60px,760px) rotate(-13deg)' }], { duration: 400, delay: 90, easing: 'cubic-bezier(.5,0,.8,.5)', fill: 'forwards' });
    setTimeout(() => env.remove(), 600);
    await Promise.race([go.finished, wait(260)]);
  };
}

function circle(key, path = null) {
  if (now.mode !== 'judge' || held.kind) return; // not under a falling stamp
  const form = $('.form', slot), el = $(`[data-key="${key}"]`, form);
  if (!el) return;
  $$('.pasted', form).forEach((p) => p.remove());
  $$('.struck', form).forEach((p) => p.classList.remove('struck'));
  now.slip = null;
  const svg = $('.pencil', form);
  if (now.circled === key && !path) { // same spot again: rub it out
    svg.replaceChildren(); now.circled = null; showSlips(null); coach(judgeLine(now.c)); stampIdle('no', true); sfx.pencil();
    return;
  }
  now.circled = key;
  const val = el.classList.contains('val-box') ? el : $('.val-box', el), b = where(val, form);
  svg.innerHTML = `<path d="${path ?? loop(b.x, b.y, b.w, b.h)}"/>`;
  const p = svg.firstChild, len = p.getTotalLength();
  if (!path) { p.style.strokeDasharray = len; p.animate([{ strokeDashoffset: len }, { strokeDashoffset: 0 }], { duration: calm.matches ? 1 : 260, easing: 'ease-out' }); sfx.pencil(); }
  const claim = claimOf(key);
  if (claim.slips) { showSlips(claim.slips); coach(now.c.type === 'sentence' ? COACH.slipsSentence : COACH.slips); stampIdle('no', true); }
  else { showSlips(null); coach(COACH.reject); stampIdle('no', false); }
}
/** Position inside the form, unscaled and unrotated. */
function where(el, form) {
  let x = 0, y = 0;
  for (let n = el; n && n !== form; n = n.offsetParent) { x += n.offsetLeft; y += n.offsetTop; }
  return { x, y, w: el.offsetWidth, h: el.offsetHeight };
}
function showSlips(list) {
  slips.replaceChildren();
  (list ?? []).forEach((s, i) => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'slip';
    b.innerHTML = `${esc(s.text ?? s.en)}<kbd class="key">${i + 1}</kbd>`;
    b.dataset.i = i;
    b.onclick = () => paste(s);
    slips.append(b);
    if (!calm.matches) b.animate([{ transform: 'translateY(-26px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 150, delay: i * 35, fill: 'backwards', easing: 'cubic-bezier(.2,1.4,.4,1)' });
  });
}
function paste(s) {
  if (now.mode !== 'judge' || !now.circled || held.kind) return;
  now.slip = s;
  const form = $('.form', slot), el = $(`[data-key="${now.circled}"]`, form), val = el.classList.contains('val-box') ? el : $('.val-box', el), b = where(val, form);
  $$('.pasted', form).forEach((p) => p.remove());
  const p = document.createElement('span');
  p.className = 'pasted';
  p.textContent = s.text ?? s.en;
  form.append(p);
  const tok = now.c.type === 'sentence';
  p.style.left = `${Math.max(30, Math.min(b.x + (tok ? -6 : 16), form.offsetWidth - p.offsetWidth - 6))}px`;
  p.style.top = `${b.y + b.h * (tok ? 0.86 : 0.5)}px`;
  p.style.transform = `rotate(${(Math.random() - 0.5) * 5}deg)`;
  if (!calm.matches) p.animate([{ scale: '1.35', translate: '0 -30px', opacity: 0.2 }, { scale: '.96', offset: 0.7 }, { scale: '1' }], 170);
  val.classList.add('struck');
  $$('.slip').forEach((x, i) => { x.style.visibility = claimOf(now.circled).slips[i] === s ? 'hidden' : ''; });
  sfx.lick();
  coach(COACH.reject);
  stampIdle('no', false);
}

// pencil by hand: draw around something, or just tap it
let stroke = null, justDrew = false;
slot.addEventListener('pointerdown', (e) => {
  const form = e.target.closest('.form');
  justDrew = false;
  if (!form || now.mode !== 'judge' || e.target.closest('.hear')) return;
  stroke = { form, id: e.pointerId, pts: [toForm(e, form)], on: false };
});
function toForm(e, form) {
  const r = form.getBoundingClientRect(), k = form.offsetWidth / r.width;
  return [(e.clientX - r.left) * k, (e.clientY - r.top) * k];
}
addEventListener('pointermove', (e) => {
  if (!stroke || e.pointerId !== stroke.id) return;
  const p = toForm(e, stroke.form), l = stroke.pts.at(-1);
  if (Math.hypot(p[0] - l[0], p[1] - l[1]) < 5) return;
  stroke.pts.push(p);
  if (stroke.pts.length < 4) return;
  if (!stroke.on) { stroke.on = true; sfx.pencil(); }
  $('.pencil', stroke.form).innerHTML = `<path d="${smooth(stroke.pts)}"/>`;
});
addEventListener('pointerup', (e) => {
  if (!stroke || e.pointerId !== stroke.id) return;
  const { form, pts, on } = stroke;
  stroke = null;
  if (!on) return;
  justDrew = true;
  setTimeout(() => { justDrew = false; }, 60);
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]), a = { x: Math.min(...xs), y: Math.min(...ys), r: Math.max(...xs), b: Math.max(...ys) };
  let best = [0, null];
  for (const el of $$('[data-key]', form)) {
    const b = where(el.classList.contains('val-box') ? el : $('.val-box', el), form);
    const over = Math.max(0, Math.min(a.r, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.b, b.y + b.h) - Math.max(a.y, b.y));
    const score = over / (b.w * b.h) + 0.001 * over / Math.max(1, (a.r - a.x) * (a.b - a.y));
    if (score > best[0]) best = [score, el.dataset.key];
  }
  if (best[1]) circle(best[1], smooth(pts));
  else { $('.pencil', form).replaceChildren(); now.circled = null; now.slip = null; showSlips(null); $$('.pasted', form).forEach((p) => p.remove()); $$('.struck', form).forEach((p) => p.classList.remove('struck')); coach(judgeLine(now.c)); }
});
slot.addEventListener('click', (e) => {
  if (justDrew) return;
  if (e.target.closest('.hear')) { game.say(now.c.word, 'word'); return; }
  const key = e.target.closest('[data-key]')?.dataset.key;
  if (key) circle(key);
});
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-do]');
  if (b && now.mode === 'choose') now.resolve?.(b.dataset.do);
  else if (now.mode === 'next') now.resolve?.();
  else if (now.mode === 'seal' && e.target.closest('.seal')) now.resolve?.();
});
const judgeLine = (c) => (c.type === 'sentence' ? COACH.judgeSentence : c.claims.length > 1 ? COACH.judgeMany : COACH.judge);

/** A telephone form without sound is not fair: put the word on paper. */
function writeDown() {
  const wave = $('.wave', slot);
  if (!wave || now.c?.type !== 'listen') return;
  wave.outerHTML = wordHtml(now.c.word);
  sizeWord($('.form .word', slot), innerWidth < 640 ? 62 : 84);
}
async function drawWave(c) {
  const buf = await game.sound.buffer(c.word, 'word');
  const bars = $$('.wave i', slot);
  if (!buf) return false;
  const d = buf.getChannelData(0), n = bars.length, step = Math.floor(d.length / n);
  const peaks = bars.map((_, i) => { let m = 0; for (let j = i * step; j < (i + 1) * step; j += 7) m = Math.max(m, Math.abs(d[j])); return m; }), top = Math.max(...peaks, 0.01);
  bars.forEach((b, i) => { b.style.height = `${6 + (peaks[i] / top) * 94}%`; });
  return true;
}

/** One form from hatch to stack. */
async function handle(c, { delay = 4000, unknown = false } = {}) {
  const who = applicant(), f = newFace(who.she), w = c.word;
  arrive(f);
  const mover = lay(formHtml(c, who)), form = $('.form', mover);
  if ($('.word', form)) sizeWord($('.word', form), innerWidth < 640 ? 62 : 84);
  fit();
  const prompt = { sentence: 'In Dutch, please?<small>Think of the Dutch first. Then open.</small>', listen: 'Who was that?<small>One word, by telephone. Then open.</small>', article: 'And: de or het?<small>Know the meaning too? Then open.</small>' }[c.type] ?? (unknown ? 'Looks familiar?<small>It resembles English. Take a guess.</small>' : 'Do you know this one?<small>Say the meaning to yourself. Then open.</small>');
  const tear = envelope(form, c, prompt);
  tools('ok', 'no'); stampIdle('no', true); stampIdle('ok', false);
  $('#office').classList.add('hush');
  coach({ sentence: COACH.recallSentence, listen: COACH.recallListen, article: COACH.recallArticle }[c.type] ?? COACH.recall);
  if (c.type === 'listen') {
    const heard = await drawWave(c);
    now.c = c;
    if (!heard) writeDown();
  }
  const recall = ask('recall', { c, circled: null, slip: null });
  if (c.type !== 'article' && c.type !== 'sentence') wait(200).then(() => now.c === c && game.say(w, 'word'));
  const auto = setTimeout(() => now.mode === 'recall' && now.c === c && now.resolve?.(), c.type === 'sentence' ? delay + 4000 : delay + 1000);
  await recall;
  clearTimeout(auto);
  coach(judgeLine(c));
  const decision = ask('judge', { c, circled: null, slip: null });
  tear();
  const t0 = performance.now(), act = await decision;
  const ms = performance.now() - t0, verdict = judge(c, act);
  const circledKind = act.circled && (claimOf(act.circled).key === act.circled ? claimOf(act.circled).kind : 'innocent');
  lieBias += ((act.stamp === 'ok' ? 1 : 0) - lieBias) * 0.25;
  day.forms++; day.right += verdict.ok ? 1 : 0;
  day.calls.push({ ok: act.stamp === 'ok', right: verdict.ok });
  game.answer(w, verdict.known, { format: c.format, ms, verdict: verdict.ok ? null : verdict.known ? verdict.lie?.kind ?? circledKind : null });
  if (verdict.known && !verdict.ok && (verdict.lie?.kind === 'article' || circledKind === 'article') && day.again.length < 3) day.again.push({ word: w, at: day.forms + 4 });
  showSlips(null); coach('');
  $('#office').classList.remove('hush');
  if (verdict.ok) await agreed(c, verdict, act, f, form);
  else await trouble(c, verdict, act, f, who);
  bubble('');
}

async function agreed(c, verdict, act, f, form) {
  const w = c.word;
  sfx.right();
  const caught = verdict.why === 'caught';
  showFace(f, caught ? 'caught' : 'pleased');
  bubble(line(caught ? CAUGHT : THANKS));
  writeDown();
  const p = document.createElement('div');
  p.className = 'punch';
  p.innerHTML = `${TICK}<div><b>${esc(said(w))}</b> <span>= ${esc(w.en)}</span>${c.type === 'opposite' ? `<br><span>opposite: ${esc(w.opposite)}</span>` : ''}</div>`;
  form.append(p);
  if (!calm.matches) p.animate([{ transform: 'translateY(16px) scale(.8)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 170, delay: 60, fill: 'backwards', easing: 'cubic-bezier(.2,1.7,.4,1)' });
  const next = ask('next', { c });
  // hear it and see it before the next one comes; a tap moves on
  const voice = (async () => { await wait(260); if (now.mode === 'next' && now.c === c) await game.say(w, c.type === 'sentence' ? c.sentence.kind : 'word'); })();
  Promise.all([voice, wait(1500)]).then(() => wait(260)).then(() => now.mode === 'next' && now.c === c && now.resolve?.());
  await next;
  game.sound.hush();
  pile(act.stamp, STOCK[c.type]);
  await takeAway(act.stamp);
}

/** A mistake comes back through the hatch, holding what the word really means. */
async function trouble(c, verdict, act, f, who) {
  const w = c.word;
  sfx.wrong();
  await wait(calm.matches ? 100 : 420);
  const mistaken = verdict.why === 'missed' && verdict.lie.kind !== 'article' && verdict.lie.kind !== 'opposite' && c.type !== 'sentence' ? c.claims[0].shown : null;
  const wrongFix = verdict.why === 'badfix' ? act.slip : null;
  const s = story(c, verdict, { circled: act.circled && (claimOf(act.circled).key === act.circled ? claimOf(act.circled).kind : 'innocent'), slip: act.slip }, who);
  const thing = w.en.replace(/^to /, '');
  const hold = { picture: w.picture, label: thing, frame: Boolean(w.picture && mistaken && w.pos === 'NOUN'), tag: mistaken ? `certified: ${mistaken.en.replace(/^to /, '')}` : w.picture ? thing : said(w) };
  const sen = c.type === 'sentence' ? c.sentence : { nl: w.simple.nl, en: w.simple.en, gap: w.simple.gap, kind: 'simple' };
  const other = c.type === 'sentence' ? (verdict.why === 'missed' ? c.shown.word : act.slip?.word) : mistaken ?? wrongFix;
  const facts = [
    `<p>${mark(sen.gap) || esc(sen.nl)}<br><i>${esc(sen.en)}</i></p>`,
    other && other !== w ? `<p><b>${esc(said(other))}</b> is ${esc(other.en)}.</p>` : verdict.lie?.kind === 'opposite' ? `<p>Opposite: <b>${esc(w.opposite)}</b></p>` : w.hook ? `<p>${esc(w.hook)}</p>` : '',
  ].join('');
  await takeAway('down');
  arrive(f); showFace(f, 'cross', null); bubble(line(BACK));
  lay(`<article class="sheet incident"><div class="pic">${face(f, 'cross', hold)}</div><div class="story"><span class="tag">Form K · ${esc(who.name)}</span><h2>${esc(s.title)}</h2><p>${esc(s.text)}</p></div>
    <div class="truth"><p class="eq">${esc(said(w))} <span>= ${esc(w.en)}</span></p>${facts}<button type="button" class="go" data-do="ok">File it</button></div></article>`);
  day.incidents++;
  coach('');
  game.say(w, 'word').then((ok) => ok && now.c === c && now.mode === 'choose' && wait(250).then(() => now.mode === 'choose' && game.say(w, sen.kind)));
  now.c = c;
  await choose();
  game.sound.hush();
  sfx.clunk();
  await takeAway('down');
}

// ---------- a new word: the introduction dossier ----------
async function dossier(w) {
  const f = newFace(Math.random() < 0.5);
  arrive(f);
  tools('in'); stampIdle('in', true);
  const m = lay(`<article class="sheet folder"><span class="tab">Dossier · nieuw woord</span><div class="in">
    <button type="button" class="hear" style="top:10px;right:16px" aria-label="Hear it again">${EAR}hear</button><span class="tag">Naam <i>name</i></span>${wordHtml(w)}
    <p class="nl">${mark(w.simple.gap) || esc(w.simple.nl)}</p>
    <div class="sealed">${w.picture ? `<span class="photo">${w.picture}</span>` : ''}<span class="tag">Betekenis <i>meaning</i></span><p class="mean" style="font-size:${w.en.length > 13 ? 28 : ''}px">${esc(w.en)}</p>
      <p class="enline">${esc(w.simple.en)}</p>${w.hook ? `<p>${esc(w.hook)}</p>` : `<p>${esc(w.def)}</p>`}${w.trap && !(w.hook?.length > 52 && innerWidth < 640) ? `<p><b>Mind:</b> ${esc(w.trap)}</p>` : ''}
      <div class="here" style="height:44px;width:200px;margin-left:auto"></div>
      <button type="button" class="seal">Break the seal<small>The meaning is inside. Guess first.</small></button></div></div>
    </article>`, { over: 22 });
  sizeWord($('.word', m), innerWidth < 640 ? 58 : 82);
  fit();
  coach(COACH.meet);
  now.c = { word: w };
  const token = now.c;
  const seal = ask('seal');
  await wait(260);
  game.say(w, 'word').then(async (ok) => { if (ok && now.c === token && now.mode === 'seal') { await wait(350); if (now.mode === 'seal') game.say(w, 'simple'); } });
  await seal;
  sfx.rip();
  const s = $('.seal', m);
  if (calm.matches) s.remove();
  else s.animate([{ clipPath: 'inset(0 0 0 0)' }, { clipPath: 'inset(0 0 0 100%)', transform: 'translateX(40px)' }], { duration: 240, easing: 'ease-in', fill: 'forwards' }).finished.then(() => s.remove());
  coach(COACH.meetOpen);
  stampIdle('in', false);
  game.say(w, 'word');
  await ask('single', { c: token, gate: null });
  game.met(w);
  day.met++;
  showFace(f, 'pleased'); bubble(line(['Aangenaam. (Pleased to meet you.)', 'Now I exist.', 'I shall tell the other words.', 'Is there a badge?']));
  coach('');
  await Promise.race([game.say(w, 'word').then(() => wait(250)), wait(1600)]);
  await takeAway('down');
  bubble('');
}

// ---------- memos ----------
async function memo(key, m = MEMOS[key]) {
  sfx.chime();
  tools();
  await wait(300);
  if (key === 'tray' && day.memos) m = MEMOS.tray2;
  const tray = key === 'tray' || (day.memos >= 2 && key !== 'rubber');
  lay(`<article class="sheet paper yellow">${CLIP}<div class="top"><span>Dienstmededeling <span style="font-weight:400">staff memo</span></span><span>${hour}</span></div>
    <h2>${esc(m.title)}</h2><p class="body">${esc(m.text)}</p><p class="sub">${esc(m.sub)}<br>M. Punt, head of counters</p>
    ${tray ? '<div class="row"><button type="button" class="go" data-do="easy">Ordinary tray</button><button type="button" class="go alt" data-do="hard">Sly tray: better liars</button></div>' : '<div class="row"><button type="button" class="go" data-do="ok">Understood</button></div>'}</article>`, { over: 16 });
  coach(tray ? 'Pick your next pile of forms' : '');
  day.memos++;
  if ((await choose()) === 'hard') day.hard = true;
  sfx.clunk();
  await takeAway('down');
}

// ---------- the working day ----------
let day;
const lieRate = () => Math.max(0.42, Math.min(0.82, 0.56 + (lieBias - 0.5) * 0.62)); // approving everything never pays

/** Words that look like their English twin: an honest guess for someone on their first day. */
function walkIns() {
  const near = (a, b) => {
    let row = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) { const n = [i]; for (let j = 1; j <= b.length; j++) n[j] = Math.min(row[j] + 1, n[j - 1] + 1, row[j - 1] + (a[i - 1] !== b[j - 1])); row = n; }
    return row[b.length] / Math.max(a.length, b.length);
  };
  return shuffle(game.words.filter((w) => w.level <= 2 && !game.state(w) && !game.fresh.includes(w) && near(w.word, w.en.replace(/^to /, '')) <= 0.41));
}

function plan(word, given, { first = false } = {}) {
  const on = rules, easy = game.level < 1, tries = game.today.tries[word.id] ?? 0, isNew = game.today.met.includes(word.id);
  const can = {
    article: word.pos === 'NOUN' && ['de', 'het'].includes(word.article),
    sentence: Boolean(gapSentence(word, easy || isNew)) && (!isNew || tries > 0),
    opposite: Boolean(word.opposite) && (game.level >= 2 || game.words.some((x) => x.word === word.opposite && game.state(x))) && (!isNew || tries > 0),
    listen: !muted && Boolean(word.audio) && (!isNew || tries > 0),
    photo: hasPhoto(word),
  };
  let type = 'meaning', format = given === 'choose-hard' || day.hard ? 'choose-hard' : 'choose';
  const live = RULES.slice(1, on).filter((r) => can[r]);
  if (given === 'gap' && can.sentence) type = 'sentence';
  else if (given === 'listen' && can.listen) type = 'listen';
  else if (day.focus && can[day.focus]) { type = day.focus; day.focus = null; }
  else if (!first && live.length && (Math.random() < 0.72 || live.includes('article'))) {
    const least = live.map((r) => [day.used[r] ?? 0, Math.random(), r]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    type = least[0][2];
  }
  day.used[type] = (day.used[type] ?? 0) + 1;
  if (type === 'listen') format = 'listen';
  const hard = format !== 'choose';
  day.lies.push(first ? Boolean(day.forms % 2) : Math.random() < lieRate());
  return makeCase(game, word, { type, format, options: game.options(word, { hard }), lie: day.lies.at(-1), easy: easy || isNew });
}

async function shift() {
  day = { from: performance.now(), forms: 0, right: 0, incidents: 0, met: 0, memos: 0, calls: [], again: [], used: {}, lies: [], hard: false, focus: null, warned: false };
  $$('.stack').forEach((s) => s.replaceChildren());
  game.begin({ minutes: 4, maxNew: 6 });
  const start = rules, guests = !game.due.length ? walkIns() : [];
  const total = () => game.stats().left + game.fresh.length * 2;
  let done = 0, shown = 0;
  let walk = Math.min(3, guests.length);
  shutter(true);
  clock(0);
  for (;;) {
    // a day has an end, also for someone who meets every word twice: the rest stays due for tomorrow
    const spent = Math.max(day.forms / 34, (performance.now() - day.from) / 450000);
    if (spent >= 1) break;
    const p = Math.max(done / (done + total() + walk), spent);
    shown = Math.max(shown, p);
    clock(shown);
    // two memos a day: at a third and at two thirds
    const due = day.memos === 0 ? 0.3 : day.memos === 1 ? 0.62 : 9;
    if (p > due && day.forms >= 3) {
      const key = rules < RULES.length && rules - start < 2 ? RULES[rules] : 'tray';
      if (key !== 'tray') { rules++; game.setting('rules', rules); day.focus = key; }
      await memo(key);
    }
    const recent = day.calls.slice(-6);
    if (!day.warned && recent.length === 6 && recent.every((x) => x.ok) && recent.filter((x) => !x.right).length >= 3) { day.warned = true; const n = day.memos; await memo('rubber', RUBBER); day.memos = n; }
    if (walk && done % 2 === 0) {
      walk--;
      await handle(plan(guests.pop(), 'choose', { first: true }), { unknown: true });
      done++;
      continue;
    }
    const again = day.again.findIndex((a) => a.at <= day.forms);
    if (again >= 0) {
      const { word } = day.again.splice(again, 1)[0];
      const c = makeCase(game, word, { type: 'article', format: 'choose', options: game.options(word), lie: Math.random() < 0.6 });
      await handle(c);
      done++;
      continue;
    }
    const t = game.turn(['choose', 'choose-hard', ...(muted ? [] : ['listen']), 'gap']);
    if (!t) break;
    if (t.kind === 'meet') await dossier(t.word);
    else await handle(plan(t.word, t.format, { first: day.forms < 2 }), { delay: t.delay });
    done++;
  }
  clock(1);
  await closing();
}

// ---------- five o'clock ----------
async function closing() {
  tools(); coach(''); bubble('');
  shutter(false, '17:00');
  sfx.chime();
  await wait(700);
  const clips = game.payoff(2);
  for (let i = 0; i < clips.length; i++) await tape(clips[i], i, clips.length);
  await report();
}

async function tape(w, i, n) {
  const words = w.clip.gap.map((p, j) => p.split(/(\s+)/).map((t) => (t.trim() ? `<span class="bar">${j % 2 ? `<mark>${esc(t)}</mark>` : esc(t)}</span>` : ' ')).join('')).join('');
  const reel = (x) => `<g class="spin"><circle cx="${x}" cy="82" r="66" fill="#111"/><circle cx="${x}" cy="82" r="47" fill="#7a3b1e"/><circle cx="${x}" cy="82" r="30" fill="#111"/>${[0, 120, 240].map((a) => `<rect x="${x - 6}" y="22" width="12" height="42" fill="#7ccbf5" transform="rotate(${a} ${x} 82)"/>`).join('')}<circle cx="${x}" cy="82" r="12" fill="#ffd21f"/></g>`;
  const m = lay(`<article class="sheet paper tape"><div class="top"><span>Afdeling Luisteren <span style="font-weight:400">listening department</span></span><span>${i + 1} / ${n}</span></div>
    <svg class="reels" viewBox="0 0 500 164" aria-hidden="true"><path d="M112 146L220 160H280L388 146" fill="none" stroke="#7a3b1e" stroke-width="5"/>${reel(112)}${reel(388)}<rect x="206" y="104" width="88" height="54" fill="#f03a1e"/><rect x="220" y="118" width="60" height="9"/><text x="250" y="60" text-anchor="middle" font-family="Archivo, Arial" font-weight="900" font-size="52" letter-spacing="-3">L${i + 1}</text></svg>
    <p class="line" aria-live="polite">${words}</p><p class="eng">Overheard in a real Dutch podcast. One of today’s words is in it.</p>
    <div class="row"><button type="button" class="go" data-do="play">Play the tape</button><button type="button" class="go alt" data-do="english" hidden>In English</button><button type="button" class="go alt" data-do="next">${i + 1 < n ? 'Next tape' : 'Day report'}</button></div></article>`, { over: 6 });
  const el = $('.tape', m), main = $('[data-do=play]', m), eng = $('[data-do=english]', m);
  let step = 0;
  for (;;) {
    now.c = w;
    const what = await choose();
    if (what === 'next') break;
    if (what === 'english') { $('.eng', m).textContent = w.clip.en; eng.hidden = true; continue; }
    el.classList.add('playing');
    const run = game.say(w, 'clip').then((ok) => ok || wait(900));
    const skip = ask('choose').then((v) => ({ v }));
    const r = await Promise.race([run.then(() => null), skip]);
    el.classList.remove('playing');
    if (r?.v === 'next') { game.sound.hush(); break; }
    if (!step++) {
      const bars = $$('.bar', m);
      for (const [k, b] of bars.entries()) { b.classList.remove('bar'); if (k % 3 === 0) sfx.tick(); await wait(calm.matches ? 0 : Math.min(70, 700 / bars.length)); }
      $('.eng', m).textContent = 'Declassified. Play it again, now with the text.';
      main.textContent = 'Play again';
      eng.hidden = false;
    }
  }
  game.sound.hush();
  sfx.clunk();
  await takeAway('down');
}

async function report() {
  sfx.muzak(true);
  const t = game.today, ids = [...new Set([...t.met, ...t.right])], list = ids.map((id) => game.byId.get(id)).sort((a, b) => t.met.includes(b.id) - t.met.includes(a.id));
  const s = game.stats(), days = (game.setting('days') ?? 0) + 1;
  game.setting('days', days);
  const verdict = !day.incidents ? 'No incidents. The ministry finds this suspicious.' : day.right / day.forms > 0.75 ? `${day.incidents} ${day.incidents > 1 ? 'incidents' : 'incident'}. The country will cope.` : `${day.incidents} incidents. You have been promoted, so that this becomes someone else’s problem.`;
  lay(`<article class="sheet paper report pink"><div class="top"><span>Dagrapport <span style="font-weight:400">day report</span></span><span>dag ${days}</span></div>
    <div class="big"><b>${day.right}</b><span>of ${day.forms} forms handled correctly.<br>${verdict}</span></div>
    <div class="scroll"><table>${list.map((w) => `<tr><td><button type="button" data-say="${esc(w.id)}">${esc(said(w))}</button></td><td>${esc(w.en)}</td><td>${t.met.includes(w.id) ? 'new today' : t.wrong.has(w.id) ? 'corrected' : 'confirmed'}</td></tr>`).join('')}</table></div>
    <p class="sub"><b>${s.remembered}</b> of ${s.total} words in your register. ${s.clips} podcast lines now have their key word understood.</p>
    <div class="row"><button type="button" class="go" data-do="home">Go home</button><button type="button" class="go alt" data-do="more">Another day</button></div></article>`, { over: 6 });
  coach('');
  const what = await choose();
  sfx.muzak(false); sfx.clunk();
  await takeAway('down');
  if (what === 'home') {
    shutter(false, 'Tot morgen!');
    await timeCard(true);
  }
}
slot.addEventListener('click', (e) => { const b = e.target.closest('[data-say]'); if (b) game.say(game.byId.get(b.dataset.say), 'word'); });

// ---------- arriving ----------
async function contract() {
  const f = { she: false, skin: '#f6b98f', hair: '#111', coat: '#ffd21f', tie: '#1a2fc4', head: 0, cut: 0, glasses: true, tash: true, hat: false };
  showFace(f, 'cross', { picture: '🐟', frame: true, tag: 'certified: window', label: 'fish' });
  $('#shutter').classList.add('up');
  bubble('Your predecessor certified this as a window.');
  tools('ok'); stampIdle('ok', true);
  const m = lay(`<article class="sheet paper contract yellow">${CLIP}<div class="top"><span>Arbeidscontract <span style="font-weight:400">employment contract</span></span><span>form 0</span></div>
    <h1>You decide what words mean.</h1><p class="sub">Clerk, counter 7, starting now. Stamp what is true. Circle what is not. How much Dutch do you have?</p>
    <div class="ticks">${[['Geen', 'none'], ['Een beetje', 'a bit'], ['Redelijk', 'some'], ['Behoorlijk', 'quite a lot']].map(([a, b], i) => `<button type="button" data-level="${i}" aria-pressed="false"><i></i><div><b>${a}</b><span>${b}</span></div></button>`).join('')}</div>
    <div class="signline"><div style="padding-top:8px"><span class="tag">De klerk <i>the clerk</i></span>${scribble()}</div><div class="here"><span class="tag">Stempel <i>stamp here</i></span></div></div></article>`, { over: 12 });
  coach(COACH.tick);
  let level = null;
  const tick = (i) => {
    level = i;
    game.sound.unlock(); sfx.pencil();
    $$('.ticks button', m).forEach((b, k) => { b.setAttribute('aria-pressed', k === i); $('i', b).innerHTML = k === i ? '<svg viewBox="0 0 42 42"><path d="M8 22l10 13L36 6"/></svg>' : ''; });
    coach(COACH.hire); stampIdle('ok', false);
    const s = $('#stamp-ok'); s.classList.remove('wake'); void s.offsetWidth; s.classList.add('wake');
  };
  $$('.ticks button', m).forEach((b, i) => { b.onclick = () => tick(i); });
  now.tick = tick;
  await ask('single', { gate: () => level !== null || nudge(COACH.tickFirst) });
  now.tick = null;
  game.setLevel(level);
  rules = [1, 1, 2, 2][level];
  game.setting('rules', rules);
  sfx.right();
  showFace(f, 'caught', { picture: '🐟', frame: true, tag: 'certified: window', label: 'fish' });
  bubble('You start immediately.');
  coach('');
  await wait(650);
  bubble('');
  await takeAway('ok');
}

async function timeCard(leaving = false) {
  const s = game.stats(), days = game.setting('days') ?? 0;
  tools('ok'); stampIdle('ok', false);
  if (!leaving) { showFace(newFace(true), 'plain'); $('#shutter').classList.remove('up'); $('#shutter-text').textContent = 'Gesloten'; }
  lay(`<article class="sheet paper contract sky">${CLIP}<div class="top"><span>Prikkaart <span style="font-weight:400">time card</span></span><span>dag ${days + 1}</span></div>
    <h1>${leaving ? 'You may go home now.' : 'They are already queueing.'}</h1><p class="sub">${s.remembered ? `${s.remembered} words stand in your register because you know them.` : 'Your register is still empty.'} ${leaving ? 'They keep better if you come back tomorrow. The stamp will be here.' : s.due ? 'Some have come back to see if you remember.' : ''}</p>
    <div class="signline" style="margin-top:22px;min-height:104px"><div style="padding-top:8px"><span class="tag">De klerk <i>the clerk</i></span>${scribble()}</div><div class="here"><span class="tag">Inklokken <i>stamp to start</i></span></div></div></article>`, { over: 12 });
  coach(leaving ? COACH.overtime : COACH.clockIn);
  await ask('single', { gate: null });
  await game.sound.unlock();
  sfx.right();
  coach('');
  await wait(450);
  await takeAway('ok');
}

// ---------- keyboard ----------
const KEYS = { a: 'ok', r: 'no' };
addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  const k = e.key.toLowerCase();
  if (KEYS[k]) {
    if (!e.repeat) raise(now.mode === 'single' && k === 'a' && !$('#tool-in').classList.contains('off') ? 'in' : KEYS[k]);
    e.preventDefault();
  } else if (/^[1-9]$/.test(k)) {
    if (now.tick) now.tick(Math.min(3, k - 1));
    else if (now.mode === 'judge') { if (slips.children.length && !now.slip) slips.children[k - 1]?.click(); else if (now.c.type !== 'sentence') { const cl = now.c.claims[k - 2]; if (cl) circle(cl.key); } }
  } else if (k === 'h' && now.c?.word && !['article', 'sentence'].includes(now.mode === 'recall' || now.mode === 'judge' ? now.c.type : '')) game.say(now.c.word, 'word');
  else if ((k === 'arrowright' || k === 'arrowleft') && now.mode === 'judge') {
    const all = $$('[data-key]', slot), i = all.indexOf(document.activeElement);
    all[(i + (k === 'arrowright' ? 1 : -1) + all.length + (i < 0 && k === 'arrowleft' ? 1 : 0)) % all.length]?.focus();
  } else if (k === ' ' || k === 'enter') {
    if (document.activeElement?.matches('button') && !document.activeElement.closest('.env') && slot.contains(document.activeElement)) return;
    if (document.activeElement?.matches('#mute, .slip, .stamp')) return;
    e.preventDefault();
    if (e.repeat) return;
    if (['recall', 'seal', 'next'].includes(now.mode)) now.resolve?.();
    else if (now.mode === 'choose') $('[data-do]', slot)?.click();
    else if (now.mode === 'single') raise($('#tool-in').classList.contains('off') ? 'ok' : 'in');
  }
});
addEventListener('keyup', (e) => { if (KEYS[e.key.toLowerCase()] || e.key === ' ' || e.key === 'Enter') slam(); });
addEventListener('blur', () => held.kind && slam());
for (const e of ['pointerdown', 'keydown']) addEventListener(e, () => { if (!game) return; game.sound.unlock(); game.sound.master.gain.value = muted ? 0 : 1; }, true);

// ---------- open the office ----------
grain();
clock(0);
setMute(false);
tools();
document.documentElement.style.setProperty('cursor', 'default');
game = await open({ game: 'stempelkantoor' });
sfx = new Sfx(game.sound);
window.kantoor = { now, get day() { return day; } }; // for testing from the console
setMute(Boolean(game.setting('mute')));
$('#mute').onclick = () => { game.sound.unlock(); setMute(!muted); game.setting('mute', muted); if (muted) writeDown(); };
document.fonts?.load('900 20px Archivo').catch(() => {});
rules = game.setting('rules') ?? 1;
await (game.level === null ? contract() : timeCard());
await game.sound.unlock();
setMute(muted);
for (;;) await shift();
