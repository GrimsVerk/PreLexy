// The evening: asks the engine what to practise, finds the funniest scene for it, and lets the consequences happen.
import { open, plain } from './engine/index.js';
import { patronen } from './inkt.js';
import { Huis } from './huis.js';
import { Chat, h, esc, omlijn } from './chat.js';
import { koppel, klink, ruimte } from './geluid.js';
import { BETEKENIS, KEES, KEESGOED, KEESFOUT, BRIEFJE, KRUIS, LES, TUSSENDOOR } from './vormen.js';

document.body.insertAdjacentHTML('afterbegin', patronen());
const $ = (id) => document.getElementById(id);
const huis = new Huis($('huis'));
const chat = new Chat({ feed: $('feed'), schrijf: $('schrijf'), naam: $('kopnaam'), status: $('kopstatus'), glos: $('glos') });
const RAAK = ['RAAK!', 'JA!', 'PRECIES!', 'LEKKER!', 'HOERA!', 'KNAP!'];
const schud = (l) => { const a = [...l]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const kies = (l) => l[Math.floor(Math.random() * l.length)];
const smal = () => innerWidth <= 760 || innerWidth < innerHeight;

let game;
let verhaal;
let avond; // everything about tonight
let vast = { ronde: 0, spoor: [], gespeeld: {} }; // kept between visits

const bewaar = () => game.setting('appje', vast);
const EN = (w) => w.en;
const metLid = (w) => (w.article ? `${w.article.split('/')[0]} ${w.word}` : w.word);

// --- Dutch words in the messages can be tapped once they have been met ---

const vormen = new Map();
function leerVormen() {
  for (const w of game.words) {
    const alle = [w.word, w.simple?.form, w.clip?.form];
    if (w.pos === 'VERB' && w.word.endsWith('en') && !w.separable) {
      let stam = w.word.slice(0, -2);
      if (/([^aeiou])\1$/.test(stam)) stam = stam.slice(0, -1);
      else if (/[^aeiou][aeou][^aeiouwj]$/.test(stam)) stam = stam.slice(0, -1) + stam.at(-2) + stam.at(-1);
      stam = stam.replace(/z$/, 's').replace(/v$/, 'f');
      alle.push(stam, stam + 't');
    }
    for (const v of alle) if (v && !v.includes(' ') && !vormen.has(v.toLowerCase())) vormen.set(v.toLowerCase(), w);
  }
}
function tik(tekst) {
  return esc(tekst).replace(/[\p{L}]+/gu, (m) => {
    const w = vormen.get(m.toLowerCase());
    return w && game.state(w) && m.length > 2 && !['quot', 'amp'].includes(m) ? `<button class="w" data-woord="${esc(w.id)}">${m}</button>` : m;
  });
}
document.addEventListener('click', (e) => {
  const zeg = e.target.closest('[data-zeg]');
  if (zeg) {
    const [id, soort] = zeg.dataset.zeg.split('|');
    return void game.say(game.byId.get(id), soort || 'word');
  }
  const w = e.target.closest('[data-woord]');
  if (!w) { if (!e.target.closest('#glos')) $('glos').hidden = true; return; }
  if (avond?.geheim?.has(w.dataset.woord)) return; // it is one of the answers right now
  const woord = game.byId.get(w.dataset.woord);
  const zin = woord.simple;
  $('glos').innerHTML = `<div class="woord">${chat.luid(woord.id)}<b>${esc(metLid(woord))}</b></div><p><strong>${esc(EN(woord))}</strong></p><p>${esc(zin.nl)}</p><p class="sub">${esc(zin.en)}</p>`;
  $('glos').hidden = false;
  const r = w.getBoundingClientRect();
  const g = $('glos').getBoundingClientRect();
  $('glos').style.left = `${Math.max(12, Math.min(innerWidth - g.width - 12, r.left - 20))}px`;
  $('glos').style.top = `${r.top - g.height - 10 > 8 ? r.top - g.height - 10 : Math.min(innerHeight - g.height - 8, r.bottom + 8)}px`;
  if (!avond?.luistert) game.say(woord);
});
addEventListener('keydown', (e) => { if (e.key === 'Escape') $('glos').hidden = true; });

// --- telling the story ---

const vul = (t, v) => (v ? t.replace(/\{(\w+)\}/g, (_, k) => v[k] ?? '') : t);
const leestijd = (r) => 420 + (r.nl.length + ($('feed').classList.contains('geen-en') ? 0 : r.en.length * 0.55)) * 21;

function spreek(van, kamer) {
  if (!van || van === 'kees') return;
  huis.loop(van, kamer);
}

/** Play messages: someone types, sends, and now and then thinks better of it. */
async function vertel(regels, { v = null, kamer = null, snel = false } = {}) {
  for (const r of regels) {
    if (r.als && (r.als[0] === '!' ? huis.sporen.has(r.als.slice(1)) : !huis.sporen.has(r.als))) continue;
    if (r.tekst) { huis.kijk(null); chat.bijschrift(r.tekst); await chat.rust(900); continue; }
    if (r.zet) { gebeurt(r.zet); await chat.rust(700); continue; }
    if (kamer) spreek(r.van, kamer);
    if (r.plaatje) { chat.plaat(r.plaatje); await chat.rust(1300); continue; }
    const nl = vul(r.nl, v);
    const toon = r.toon ?? 'gewoon';
    huis.stem(r.van, { roep: 'blij', sip: 'droevig', bang: 'schrik', blij: 'blij' }[toon] ?? 'gewoon');
    await chat.typt(r.van, snel ? 260 : Math.min(950, 300 + nl.length * 9));
    klink(r.van);
    const el = chat.rij(r.van, `<div class="nl">${tik(nl)}</div><div class="sub">${esc(vul(r.en, v))}</div>`, { toon });
    await chat.rust(leestijd({ nl, en: r.en }) * (snel ? 0.6 : 1));
    if (r.gewist) {
      el.classList.add('gewist');
      el.querySelector('.ballon').lastElementChild.remove();
      el.querySelector('.nl').textContent = `${r.van[0].toUpperCase() + r.van.slice(1)} deleted this. Everyone saw it.`;
      klink('raar');
      await chat.rust(900);
    }
  }
}

function gebeurt(naam) {
  const kamer = huis.zet(naam);
  if (!kamer) return;
  if (!vast.spoor.includes(naam)) vast.spoor.push(naam);
  bewaar();
  huis.licht([...avond.licht, kamer]);
  huis.kijk(kamer);
  klink(naam === 'geit' ? 'gerrit' : 'klets');
}

/** Faces in the house copy the faces on the sticker. */
function gezichten(spec = '', kamer) {
  for (const [, wie, stem] of spec.matchAll(/(bram|fenna|wout|oma|baas|dirk|gerrit|jij|kees):(\w+)/g)) {
    if (kamer && wie !== 'gerrit') spreek(wie, kamer);
    huis.stem(wie, stem);
  }
}

function toneel(draad, kamer) {
  chat.draad(draad);
  avond.licht = [...new Set([kamer, ...avond.licht])].slice(0, 3);
  huis.licht(avond.licht);
  huis.naarHuis();
  huis.kijk(smal() ? kamer : null);
}

async function gevolg(u, { v, kamer }) {
  if (u.zet) gebeurt(u.zet);
  gezichten(vul(u.plaatje ?? '', v).replace(/"[^"]*"/g, ''), kamer);
  const [eerst, ...rest] = u.antwoord;
  if (eerst) await vertel([eerst], { v, kamer });
  if (u.plaatje) { chat.plaat(vul(u.plaatje, v)); await chat.rust(1100); }
  await vertel(rest, { v, kamer });
}

// --- after every answer: what it meant ---

function strook(woord, gezegd) {
  const kaart = (cls, kop, id, nl, en) => `<div class="${cls}"><h3>${id ? chat.luid(id) : ''}<span>${kop}</span></h3><strong>${esc(nl)}</strong><p>${esc(en)}</p></div>`;
  const goed = kaart(gezegd ? 'bedoelde' : 'solo', gezegd ? '✓ You meant' : '✓ The word', woord.id, metLid(woord), EN(woord));
  const hint = woord.hook ? `<p class="hint">${esc(woord.hook)}</p>` : '';
  chat.laatste = null;
  return chat.erbij(h(`<div class="oordeel">${gezegd ? kaart('zei', '✗ You said', gezegd.id, gezegd.nl, gezegd.en) : ''}${goed}${hint}</div>`));
}

async function rondAf(woord, correct, gezegd, { stil = false } = {}) {
  if (correct) return void (await chat.rust(500));
  strook(woord, gezegd);
  avond.luistert = true;
  const knop = chat.knop('Got it');
  await chat.rust(150);
  if (!stil) game.say(woord);
  await knop;
  avond.luistert = false;
}

/** The player's own message lands: burst and word when right, ominous silence when not. */
async function verstuur(html, correct, woord, noot = '') {
  const rij = chat.ik(html, { toon: correct ? 'gewoon' : 'bang' });
  if (correct) {
    klink('goed');
    chat.raak(rij, kies(RAAK));
    rij.querySelector('.ballon').append(h(`<div class="weet"><span>✓ <b>${esc(metLid(woord))}</b> = ${esc(EN(woord))}${noot}</span></div>`));
    huis.stem('jij', 'blij');
  } else {
    klink('raar');
    huis.stem('jij', 'gewoon');
  }
  chat.leeg('Tap the chat to hurry them up');
  chat.onder();
  await chat.gelezen(rij, chat.nu === 'groep' ? 4 : 1);
  await chat.rust(correct ? 250 : 550);
  return rij;
}

function noteer(woord, correct, info) {
  const uit = game.answer(woord, correct, info);
  avond.gedaan.push({ woord, correct });
  return uit;
}

// --- the scenes ---

const vormVan = (id, u) => u?.vorm ?? game.byId.get(id)?.word ?? id;
const hoofdletter = (t) => t[0].toUpperCase() + t.slice(1);

/** A written scene: fill the gap in your own message, and they take you at your word. */
async function scene(b, t) {
  const woord = game.byId.get(b.woord);
  toneel(b.draad, b.kamer);
  vast.gespeeld[b.id] = vast.ronde;
  const vooraan = b.zeg.startsWith('___');
  const uit = { [b.woord]: b.goed, ...b.fout };
  const toonVorm = (id) => (vooraan ? hoofdletter(vormVan(id, uit[id])) : vormVan(id, uit[id]));
  const ids = schud(Object.keys(uit));
  avond.geheim = new Set(ids);
  await vertel(b.intro, { kamer: b.kamer });
  const bedoel = esc(b.bedoel).replace(/\*(.+?)\*/, '<mark>$1</mark>');
  const lemma = (id) => { const w = game.byId.get(id); return w && w.pos === 'VERB' && vormVan(id, uit[id]) !== w.word ? w.word : ''; };
  const dicht = !b.wolk && (t.format === 'gap' || game.level >= 3);
  let a;
  let zei = null; // which option it came down to
  let vrij = null; // or a typed word that is not among them
  let verdict = null;
  for (;;) {
    a = await chat.vraag({
      wolk: bedoel, wolkDicht: dicht && t.format !== 'produce',
      zin: esc(b.zeg).replace('___', '<span class="gat">&nbsp;</span>'),
      opties: ids.map((id) => ({ html: esc(toonVorm(id)), sub: lemma(id), waarde: id })),
      denk: Math.min(3000, t.delay ?? 0), typen: t.format === 'produce' || game.level >= 3 ? 'eerst' : game.level >= 1,
    });
    if (!a.getypt) { zei = a.waarde ?? null; break; }
    const vormOk = (id) => [vormVan(id, uit[id]), game.byId.get(id)?.word].some((x) => x && plain(x) === plain(a.getypt));
    zei = ids.find(vormOk) ?? null;
    if (zei) break;
    verdict = game.check(woord, a.getypt);
    if (verdict === 'twin') { await terzijde('fenna', 'Bijna hetzelfde! Ik zoek een ander woord.', "Nearly the same! I'm looking for another word."); continue; }
    if (verdict === 'near' || verdict === 'article' || verdict === 'right') { zei = b.woord; break; }
    vrij = game.words.find((w) => plain(w.word) === plain(a.getypt) || plain(metLid(w)) === plain(a.getypt)) ?? null;
    break;
  }
  avond.geheim = null;
  const correct = zei === b.woord;
  noteer(woord, correct, { format: a.getypt ? 'produce' : t.format, ms: a.ms, verdict });
  const tekst = a.geen ? '...' : zei ? toonVorm(zei) : a.getypt;
  const zin = a.geen ? 'Ehm...' : esc(b.zeg).replace('___', `<span class="gevuld">${esc(tekst)}</span>`);
  if (zei && game.byId.has(zei)) game.say(game.byId.get(zei));
  await verstuur(zin, correct, woord, a.getypt && !verdict ? ', from memory!' : '');
  if (correct && verdict === 'near') await terzijde('fenna', `Haha, bijna! Je schrijft: ${toonVorm(b.woord)}.`, `Haha, almost! You write it: ${toonVorm(b.woord)}.`);
  if (correct && verdict === 'article') await terzijde('fenna', `Bijna! Het is ${woord.article.split('/')[0].toUpperCase()} ${woord.word}.`, `Almost! It's ${metLid(woord)}.`);
  if (zei) await gevolg(uit[zei], { kamer: b.kamer });
  else if (a.geen) await terzijde('oma', `Geeft niet, schat. Het woord is '${metLid(woord)}'. Groetjes, Oma`, `Never mind, dear. The word is '${metLid(woord)}'. Love, Grandma`);
  else if (vrij) { chat.plaat(`jij:schrik "${vrij.en}"`); await terzijde('fenna', `'${metLid(vrij)}'? Dat is iets heel anders.`, `'${vrij.en}'? That's something else entirely.`); }
  else await terzijde('wout', `'${a.getypt}'. dat woord ken ik niet. mooi`, `'${a.getypt}'. i don't know that word. beautiful`);
  const w = zei && !correct ? game.byId.get(zei) : vrij;
  const gezegd = correct ? null : w ? { id: w.id, nl: metLid(w), en: uit[zei]?.en ?? w.en } : zei ? { nl: zei, en: uit[zei].en } : null;
  await rondAf(woord, correct, gezegd);
}
const terzijde = (van, nl, en) => vertel([{ van, nl, en }], { snel: true });

const beurtelings = new Map();
/** Go round a list without repeating until it is used up. */
function volgende(naam, lijst) {
  let rest = beurtelings.get(naam) ?? [];
  if (!rest.length) rest = schud(lijst);
  const x = rest.pop();
  beurtelings.set(naam, rest);
  return x;
}

/** Someone needs the English for a Dutch word, for bad reasons. */
async function betekenis(t) {
  const { word } = t;
  const f = volgende('betekenis', BETEKENIS.filter((x) => x.id !== 'dirk' || vast.ronde > 0));
  toneel(f.draad, f.kamer);
  await vertel(f.intro, { kamer: f.kamer });
  const wie = f.intro.at(-1).van;
  avond.geheim = new Set(t.options.map((o) => o.id));
  klink(wie);
  chat.rij(wie, `<div class="vraagwoord"><b>${esc(metLid(word))}</b>${chat.luid(word.id)}</div>`, { soort: 'gewoon', stem: 'schrik' });
  game.say(word);
  const a = await chat.vraag({ zin: 'That means...', opties: t.options.map((o) => ({ html: esc(EN(o)), waarde: o })), denk: Math.min(2600, t.delay), opnieuw: () => game.say(word) });
  await antwoordEngels(t, a, f, f.kamer);
}

async function antwoordEngels(t, a, f, kamer) {
  const { word } = t;
  avond.geheim = null;
  const correct = a.waarde === word;
  noteer(word, correct, { format: t.format, ms: a.ms });
  await verstuur(a.geen ? 'Geen idee!' : `That's '<span class="gevuld">${esc(EN(a.waarde))}</span>'!`, correct, word);
  const v = { nl: metLid(word), en: EN(word), fout: a.waarde && EN(a.waarde), foutnl: a.waarde && metLid(a.waarde) };
  if (a.geen) await terzijde('oma', `Geeft niet, schat. Het is '${EN(word)}'. Groetjes, Oma`, `Never mind, dear. It's '${EN(word)}'. Love, Grandma`);
  else await gevolg(correct ? f.goed : f.fout, { v, kamer });
  await rondAf(word, correct, a.waarde && { id: a.waarde.id, nl: EN(a.waarde), en: `that would be: ${metLid(a.waarde)}` });
}

/** Kees never writes. */
async function kees(t) {
  const { word } = t;
  const buffer = await game.sound.buffer(word);
  if (!buffer) return betekenis({ ...t, format: 'choose-hard' }); // no sound, no Kees
  const f = volgende('kees', KEES);
  toneel(f.intro[0].van === 'oma' ? 'oma' : f.intro[0].van === 'wout' ? 'wout' : 'groep', { kast: 'keuken', bad: 'bad', hal: 'oma' }[f.plek]);
  await vertel(f.intro);
  await chat.typt('kees', 500);
  huis.stem('kees', 'schrik');
  klink('kees');
  await chat.rust(300);
  const uit = ruimte(f.plek);
  const el = chat.spraak(buffer, () => game.say(word, 'word', { out: uit }));
  chat.rij('kees', el);
  el.speel();
  const a = await chat.vraag({ zin: 'Kees is saying...', opties: t.options.map((o) => ({ html: esc(EN(o)), waarde: o })), denk: 2600, opnieuw: el.speel });
  huis.stem('kees', a.waarde === word ? 'blij' : 'boos');
  await antwoordEngels(t, a, { goed: { antwoord: [...KEESGOED, ...f.goed] }, fout: { antwoord: [...KEESFOUT, ...f.fout], plaatje: 'kees:boos "{fout}"' } });
  huis.stem('kees');
}

/** A note with a hole in it. */
async function briefje(t) {
  const { word } = t;
  const zin = game.sentence(word);
  const f = volgende('briefje', BRIEFJE.filter((x) => !x.vanaf || huis.sporen.has('geit')));
  toneel(f.draad, f.kamer);
  await vertel(f.intro, { kamer: f.kamer });
  const vlek = { hap: ['#cdeee0', 'M4 8 C18 -6 24 10 36 0 C46 -8 54 10 66 0 C78 -8 86 8 98 4 C108 14 94 22 100 32 C84 42 78 28 64 38 C52 44 44 28 32 38 C18 42 14 28 2 32 C-4 22 8 18 4 8 Z'], vlek: ['#8a4f2c', 'M10 12 C22 -8 76 -8 92 8 C108 26 84 42 58 36 C40 44 -6 40 10 12 Z'], regen: ['#7ecdec', 'M8 16 C20 -6 40 8 54 2 C76 -8 104 4 96 20 C92 38 66 32 52 36 C30 42 -2 36 8 16 Z'] }[f.id];
  const gat = `<span class="hap" role="img" aria-label="missing word"><svg viewBox="0 0 104 36"><path d="${vlek[1]}" fill="${vlek[0]}" stroke="#21142f" stroke-width="3"/></svg></span>`;
  const maak = (vul_) => zin.gap.map((s, i) => (i % 2 ? vul_ : esc(s))).join('');
  const rij = chat.rij(f.intro.at(-1).van, `<div class="briefje">${maak(gat)}<div class="sub">${esc(zin.en)}</div></div>`);
  avond.geheim = new Set(t.options.map((o) => o.id));
  const a = await chat.vraag({ zin: 'It said...', opties: t.options.map((o) => ({ html: esc(metLid(o)), waarde: o })), denk: Math.min(3000, t.delay), typen: true });
  avond.geheim = null;
  const verdict = a.getypt ? game.check(word, a.getypt) : null;
  const correct = a.waarde === word || (!!verdict && verdict !== 'wrong');
  noteer(word, correct, { format: a.getypt ? 'produce' : 'gap', ms: a.ms, verdict });
  const zei = a.waarde ? metLid(a.waarde) : a.getypt;
  if (a.waarde) game.say(a.waarde);
  await verstuur(a.geen ? 'Geen idee!' : `Er stond: <span class="gevuld">${esc(correct ? metLid(word) : zei)}</span>`, correct, word);
  rij.querySelector('.briefje').firstChild.before(''); // keep the note, now readable
  rij.querySelectorAll('.hap').forEach((x, i) => x.replaceWith(h(`<span class="gevuld">${esc(zin.gap.filter((_, j) => j % 2)[i])}</span>`)));
  if (correct) avond.zinnen.push(word);
  const praat = correct ? game.say(word, zin.kind) : null;
  await gevolg(correct ? { antwoord: f.goed, plaatje: f.plaatje } : { antwoord: a.geen ? [] : f.fout, plaatje: f.mis }, { kamer: f.kamer });
  await praat;
  await rondAf(word, correct, a.waarde && { id: a.waarde.id, nl: metLid(a.waarde), en: EN(a.waarde) });
}

/** Oma's crossword: the word itself, letter by letter. */
async function kruiswoord(t) {
  const { word } = t;
  toneel(KRUIS.draad, KRUIS.kamer);
  await vertel(KRUIS.intro, { kamer: KRUIS.kamer });
  const hokjes = [...metLid(word)].map((c, i) => (c === ' ' ? '<i class="spatie"></i>' : `<i>${i === (word.article ? 4 : 0) ? c : ''}</i>`)).join('');
  chat.rij('oma', `<div class="nl">'${esc(EN(word))}'</div><div class="sub toon">${esc(word.def ?? '')}</div><div class="hokjes">${hokjes}</div>`);
  let a;
  let verdict;
  for (;;) {
    a = await chat.vraag({ zin: word.article ? 'The Dutch word, with de or het' : 'The Dutch word', typen: 'eerst' });
    verdict = a.geen ? 'wrong' : game.check(word, a.getypt);
    if (verdict !== 'twin') break;
    await terzijde('oma', 'Dat betekent hetzelfde, maar het past niet. Probeer nog eens.', "That means the same, but it doesn't fit. Try again.");
  }
  const correct = verdict !== 'wrong';
  noteer(word, correct, { format: 'produce', ms: a.ms, verdict });
  if (correct) game.say(word);
  await verstuur(a.geen ? 'Geen idee!' : `<span class="gevuld">${esc(correct ? metLid(word) : a.getypt)}</span>`, correct, word);
  if (verdict === 'near' || verdict === 'article') await terzijde('oma', `Bijna, schat! Het is '${metLid(word)}'.`, `Almost, dear! It's '${metLid(word)}'.`);
  await gevolg(correct ? KRUIS.goed : KRUIS.fout, { kamer: KRUIS.kamer });
  await rondAf(word, correct, null);
}

/** A new word, taught by whoever is around. */
async function les(word) {
  const f = volgende('les', LES);
  toneel(f.van === 'baas' ? 'baas' : 'groep', { fenna: 'fenna', oma: 'oma', wout: 'wout', bram: 'bram', baas: 'jij' }[f.van]);
  await vertel([f], { snel: true });
  const zin = word.simple;
  const extra = [word.hook ?? (word.literal && `Literally: ${word.literal}.`), word.trap && `Careful: ${word.trap}`].filter(Boolean);
  klink(f.van);
  const nl = zin.gap ? zin.gap.map((s, i) => (i % 2 ? `<mark>${esc(s)}</mark>` : esc(s))).join('') : esc(zin.nl);
  chat.rij(f.van, `<div class="les"><div class="woord">${chat.luid(word.id)}<b>${esc(metLid(word))}</b>${word.picture ? `<span aria-hidden="true" style="font-size:30px">${word.picture}</span>` : ''}</div>
    <p class="is">${esc(EN(word))}</p>
    <div class="zin"><div>${nl}</div><div class="sub">${esc(zin.en)}</div>${zin.audio ? chat.luid(word.id + '|simple') : ''}</div>
    ${extra.map((x) => `<p class="haak">${esc(x)}</p>`).join('')}</div>`, { soort: 'gewoon' });
  let weg = false;
  avond.luistert = true;
  const voor = async () => {
    await game.say(word);
    if (weg) return;
    await new Promise((r) => setTimeout(r, 450));
    if (weg) return;
    await game.say(word, 'simple');
  };
  voor();
  while ((await chat.knop('Got it', 'Again')) === 1) voor();
  weg = true;
  avond.luistert = false;
  game.sound.hush();
  game.met(word);
  avond.nieuw.push(word);
  chat.ik(`Oké. <span class="gevuld">${esc(hoofdletter(metLid(word)))}</span>!`);
  huis.stem('jij', 'blij');
  await terzijde(f.van, ...f.na);
}

/** Which scene suits this word tonight? */
function vindScene(word) {
  const b = avond.scenes.get(word.id);
  if (!b || avond.gehad.has(b.id)) return null;
  if (b.vanaf && !huis.sporen.has('geit')) return null;
  const toen = vast.gespeeld[b.id];
  return toen === undefined || vast.ronde - toen >= 3 ? b : null;
}

async function beurt(t) {
  const { word } = t;
  const vers = avond.nieuw.includes(word) && !avond.gedaan.some((g) => g.woord === word);
  if (t.format === 'listen') return kees(t);
  const b = vers && t.format === 'choose' ? null : vindScene(word);
  if (b) { avond.gehad.add(b.id); return scene(b, t); }
  if (t.format === 'gap') return briefje(t);
  if (t.format === 'produce') return kruiswoord(t);
  return betekenis(t);
}

/**
 * Words the engine only guesses are known come in random order. Among those, prefer words with a
 * scene. Real memories, and how many words there are, stay as the engine planned them.
 */
function liefstMetScene() {
  const gok = (w) => game.state(w)?.guess;
  const reserve = schud(game.words.filter((w) => gok(w) && !game.due.includes(w) && vindScene(w)));
  let ruil = Math.ceil(game.due.length * 0.75) - game.due.filter((w) => vindScene(w)).length;
  game.due = game.due.map((w) => (gok(w) && !vindScene(w) && ruil-- > 0 && reserve.length ? reserve.pop() : w));
}

function klok(p) {
  const m = 19 * 60 + 4 + Math.round(p * 326);
  $('uur').textContent = `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
  huis.tijd(p);
}

const aflevering = () => {
  const n = vast.ronde;
  return verhaal.afleveringen[n < 5 ? n : 5 + ((n - 5) % 3)];
};

async function speelAvond() {
  const a = aflevering();
  avond = { nieuw: [], gedaan: [], zinnen: [], gehad: new Set(), licht: ['keuken'], scenes: new Map(verhaal.beurten.map((b) => [b.woord, b])), geheim: null };
  $('titel').classList.add('weg');
  huis.opzij = false;
  game.begin({ minutes: 5, due: 12, maxNew: game.level === 0 ? 5 : 4 });
  const eersteKeer = !vast.taart;
  if (eersteKeer) game.due = game.due.filter((w) => w.id !== 'snijden');
  liefstMetScene();
  klok(0);
  huis.licht(avond.licht);
  chat.draad('groep');
  chat.bijschrift(`Episode ${vast.ronde + 1}: ${a.titelEn}`, a.titel);
  chat.leeg('Tap the chat to hurry them up');
  await chat.rust(900);
  await vertel(a.start);
  if (eersteKeer) await proef();
  let klaar = 0;
  const lengte = game.due.length + game.fresh.length * 3 + 2; // a new word takes three turns
  let p = 0;
  let sinds = 0;
  const nog = { mid: 0.38, late: 0.72 };
  const laat = Date.now() + 8 * 60000; // what is left after eight minutes simply stays due
  for (let t; Date.now() < laat && (t = game.turn()); ) {
    if (t.kind === 'meet') await les(t.word);
    else await beurt(t);
    klaar++;
    sinds++;
    p = Math.max(p, klaar / Math.max(lengte, klaar + game.stats().left));
    klok(p * 0.94);
    const deel = Object.keys(nog).find((k) => p > nog[k]);
    if (deel && game.stats().left) {
      delete nog[deel];
      chat.draad('groep');
      await vertel(a[deel]);
      sinds = 0;
    } else if (sinds >= 4 && game.stats().left > 1) {
      sinds = 0;
      chat.draad('groep');
      await vertel(volgende('tussendoor', TUSSENDOOR), { snel: true });
    }
  }
  chat.draad('groep');
  for (const deel of Object.keys(nog)) await vertel(a[deel]);
  await vertel(a.end);
  await slot();
}

/** The first joke of the game. Someone without any Dutch is supposed to get this one wrong. */
async function proef() {
  vast.taart = true;
  const b = verhaal.beurten.find((x) => x.id === 'taart');
  const w = game.byId.get(b.woord);
  if (game.state(w)) { avond.gehad.add('taart'); return scene(b, { format: 'choose-hard', delay: 0 }); }
  toneel(b.draad, b.kamer);
  await vertel([{ van: 'fenna', nl: 'Jij bent nieuw. Jij mag helpen met de taart.', en: 'You are new. You get to help with the cake.' }], { kamer: b.kamer });
  const uit = { [b.woord]: b.goed, ...b.fout };
  const a = await chat.vraag({ wolk: esc(b.bedoel).replace(/\*(.+?)\*/, '<mark>$1</mark>'), zin: esc(b.zeg).replace('___', '<span class="gat">&nbsp;</span>'), opties: schud(Object.keys(uit)).map((id) => ({ html: esc(id), waarde: id })), geen: 'Just send something' });
  const id = a.waarde ?? 'gooien';
  const zei = game.byId.get(id);
  game.say(zei);
  await verstuur(esc(b.zeg).replace('___', `<span class="gevuld">${esc(id)}</span>`), id === b.woord, w);
  await gevolg(uit[id], { kamer: b.kamer });
  if (id !== b.woord) {
    chat.bijschrift('That is how it works here. No wrong answers, only consequences.');
    await rondAf(w, false, { id, nl: zei.word, en: zei.en }, { stil: true });
  }
  avond.gehad.add('taart');
}

/** The evening ends with a real voice message, and an honest list. */
async function slot() {
  klok(1);
  huis.licht('alles');
  huis.kijk(null);
  const clips = game.payoff(2);
  const lijst = clips.length ? clips : [...avond.nieuw, ...avond.gedaan.filter((g) => g.correct).map((g) => g.woord)].slice(0, 1);
  if (lijst.length) {
    chat.bijschrift('Kees has been listening to a podcast all evening.');
    await chat.rust(900);
    await vertel([{ van: 'kees', nl: 'Luister. Dit zeiden ze net in de podcast.', en: 'Listen. They just said this in the podcast.' }]);
    for (const [i, w] of lijst.entries()) await fragment(w, clips.length ? 'clip' : 'simple', i === lijst.length - 1);
  }
  const goed = [...new Set(avond.gedaan.filter((g) => g.correct).map((g) => g.woord))];
  const mis = [...new Set(avond.gedaan.filter((g) => !g.correct).map((g) => g.woord))].filter((w) => !goed.includes(w));
  const alles = [...new Set([...avond.nieuw, ...goed])];
  const s = game.stats();
  vast.ronde++;
  bewaar();
  game.flush();
  klink('slot');
  chat.laatste = null;
  const over = verhaal.afleveringen[vast.ronde < 5 ? vast.ronde : 5 + ((vast.ronde - 5) % 3)];
  const woorden = (l) => `<ul class="woorden">${l.map((w) => `<li><button class="${avond.nieuw.includes(w) ? 'nieuw' : ''}" data-zeg="${esc(w.id)}"><b>${esc(metLid(w))}</b> ${esc(EN(w))}</button></li>`).join('')}</ul>`;
  chat.erbij(h(`<section class="einde"><h2>Wordt vervolgd...</h2><p>To be continued. Next time: ${esc(over.titelEn.toLowerCase())}.</p>
    ${alles.length ? `<h3>Tonight you understood${avond.nieuw.length ? ' (new words in yellow)' : ''}</h3>${woorden(alles)}` : ''}
    ${mis.length ? `<h3>Fenna's list: these come back next time</h3>${woorden(mis)}` : ''}
    <p style="margin-top:16px">You now recognise <b>${s.remembered}</b> of the ${s.total} words picked from this podcast. In <b>${s.clips}</b> of its lines you know the key word.</p></section>`));
  for (const w of ['bram', 'fenna', 'wout', 'oma', 'jij']) huis.stem(w, 'blij');
  await chat.rust(600);
  const i = await chat.knop('Another round', 'Good night');
  if (i === 0) { chat.feed.replaceChildren(); return speelAvond(); }
  huis.licht([]);
  for (const w of ['bram', 'fenna', 'wout', 'oma', 'jij']) huis.stem(w, 'trots');
  chat.laatste = null;
  chat.rij('fenna', '<div class="nl">Welterusten. Regel 7: slapen.</div><div class="sub toon">Good night. Rule 7: sleep.</div>');
  await chat.knop('Open the chat again');
  chat.feed.replaceChildren();
  return speelAvond();
}

/** Podcast first by ear, then in Dutch, and in English only on request. */
async function fragment(w, soort, laatste) {
  const buffer = await game.sound.buffer(w, soort);
  const bron = w[soort];
  const nl = bron.text ?? bron.nl;
  avond.luistert = true;
  let el = null;
  if (buffer) {
    el = chat.spraak(buffer, () => game.say(w, soort));
    chat.laatste = null;
    chat.rij('kees', el);
    chat.leeg(`Listen for: ${metLid(w)}`);
    huis.stem('kees', 'blij');
    await el.speel();
  }
  const zin = bron.gap ? bron.gap.map((s, i) => (i % 2 ? `<mark>${esc(s)}</mark>` : tik(s))).join('') : tik(nl);
  const rij = chat.rij('kees', `<div class="nl">${zin}</div>`);
  for (let vertaald = false; ;) {
    const namen = [laatste ? 'Finish the evening' : 'Next', ...(buffer ? ['Again'] : []), ...(vertaald ? [] : ['In English'])];
    const k = namen[await chat.knop(...namen)];
    if (k === 'Again') el.speel();
    else if (k === 'In English') { vertaald = true; rij.querySelector('.nl').after(h(`<div class="sub toon">${esc(bron.en)}</div>`)); chat.onder(); } else break;
  }
  game.sound.hush();
  avond.luistert = false;
}

// --- the front door ---

const engels = (aan) => {
  $('feed').classList.toggle('geen-en', !aan);
  $('en').setAttribute('aria-pressed', aan);
};
$('en').onclick = () => { const aan = $('feed').classList.contains('geen-en'); engels(aan); game?.setting('en', aan); };
$('feed').addEventListener('click', (e) => {
  // without subtitles, tapping a bubble shows its English
  const b = e.target.closest('.ballon');
  if (b && !e.target.closest('button')) b.querySelector('.sub')?.classList.add('toon');
});
const geluidAan = (aan) => {
  $('stil').setAttribute('aria-pressed', !aan);
  if (game.sound.context) game.sound.master.gain.value = aan ? 1 : 0;
};
$('stil').onclick = async () => {
  if (!game) return;
  const aan = $('stil').getAttribute('aria-pressed') === 'true';
  game.setting('geluid', aan);
  geluidAan(aan);
};
async function aan() {
  game.sound.ctx;
  koppel(game.sound);
  geluidAan(game.setting('geluid') !== false);
  // some browsers keep a context waiting; the game must start anyway
  await Promise.race([game.sound.unlock(), new Promise((r) => setTimeout(r, 400))]);
}

const NIVEAU = [['Huh?', 'No Dutch at all'], ['Een beetje', 'A little'], ['Best veel', 'Quite some'], ['Kom maar op!', 'A lot. Bring it on']];
const WELKOM = [
  [{ van: 'fenna', nl: 'Geen probleem. Wij praten langzaam.', en: 'No problem. We talk slowly.' }, { van: 'bram', toon: 'roep', nl: 'WIJ PRATEN LANGZAAM!!!', en: 'WE TALK SLOWLY!!!' }],
  [{ van: 'fenna', nl: 'Een beetje is meer dan Bram.', en: 'A little is more than Bram.' }],
  [{ van: 'fenna', nl: 'Mooi. Dan mag jij de regels lezen. Alle 47.', en: 'Good. Then you may read the rules. All 47.' }],
  [{ van: 'wout', nl: 'eindelijk iemand voor mijn gedichten', en: 'finally someone for my poems' }],
];

async function begin() {
  chat.bijschrift('Fenna added you to the group.');
  chat.rij('bram', '<div class="nl">EEN NIEUWE!!!</div><div class="sub">A NEW ONE!!!</div>', { toon: 'roep' });
  chat.rij('fenna', '<div class="nl">Welkom in Huize Scheef. Spreek je Nederlands?</div><div class="sub">Welcome to Crooked House. Do you speak Dutch?</div>');
  chat.leeg('One moment...');
  let laden;
  try {
    laden = await Promise.all([open({ game: 'appje' }), fetch('./verhaal.json').then((r) => r.json())]);
  } catch {
    chat.leeg('The words did not load. Check your connection and reload the page.');
    return;
  }
  [game, verhaal] = laden;
  vast = { ...vast, ...game.setting('appje') };
  leerVormen();
  for (const s of vast.spoor) huis.zet(s, { stil: true });
  huis.licht(['keuken', 'bram', 'fenna']);
  geluidAan(game.setting('geluid') !== false);
  if (game.level === null) {
    huis.stem('bram', 'blij');
    const s = $('schrijf');
    s.innerHTML = '<div class="opties"></div>';
    const niveau = await new Promise((r) => NIVEAU.forEach(([nl, en], i) => {
      const b = h(`<button class="tegel"><kbd>${i + 1}</kbd><span>${nl}<small>${en}</small></span></button>`);
      b.onclick = () => r(i);
      s.firstElementChild.append(chatTegel(b));
    }));
    await aan();
    game.setLevel(niveau);
    game.setting('en', niveau < 2);
    engels(niveau < 2);
    chat.ik(NIVEAU[niveau][0]);
    chat.leeg('Tap the chat to hurry them up');
    $('titel').classList.add('weg');
    await chat.rust(350);
    await vertel(WELKOM[niveau], { snel: true });
  } else {
    engels(game.setting('en') ?? game.level < 2);
    chat.feed.replaceChildren();
    const a = aflevering();
    chat.bijschrift(`Episode ${vast.ronde + 1}: ${a.titelEn}`, a.titel);
    chat.rij('bram', `<div class="nl">WAAR BEN JE??</div><div class="sub">WHERE ARE YOU??</div>`, { toon: 'roep' });
    chat.rij('fenna', `<div class="nl">Lees je berichten. Regel 2.</div><div class="sub">Read your messages. Rule 2.</div>`);
    await chat.knop('Open the chat');
    await aan();
    chat.feed.replaceChildren();
  }
  await speelAvond();
}
const chatTegel = (b) => omlijn(b, 'tegel');
begin();
