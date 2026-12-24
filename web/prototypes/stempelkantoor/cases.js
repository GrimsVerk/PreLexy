// What stands on a form, which part of it is a lie, and what a decision means. No screen in here.
import { articleSlip, consequence, oppositeSlip, sentenceFalse, sentenceSlip } from './copy.js';

const rnd = (n) => Math.floor(Math.random() * n);
const pick = (a) => a[rnd(a.length)];
export const shuffle = (a) => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = rnd(i + 1); [b[i], b[j]] = [b[j], b[i]]; } return b; };
export const said = (w) => (w.article ? `${w.article} ${w.word}` : w.word);

/** The sentence for a gap form: the real podcast line if it is short, else the simple one. */
export function gapSentence(w, easy) {
  const tries = [];
  if (w.clip && !easy && w.clip.text.length <= 74) tries.push({ kind: 'clip', nl: w.clip.text, en: w.clip.en, gap: w.clip.gap });
  if (w.simple) tries.push({ kind: 'simple', nl: w.simple.nl, en: w.simple.en, gap: w.simple.gap });
  return tries.find((s) => s.gap?.length === 3) ?? null;
}

const ending = (s) => (/^ge.*(t|d|en)$/.test(s) ? 'ge' : /en$/.test(s) ? 'en' : /t$/.test(s) ? 't' : /e$/.test(s) ? 'e' : '');
/** Another word, in the shape that fits the hole best, with how well it fits. */
function dress(d, t, form) {
  const low = form.toLowerCase();
  let best = [d.word, -1];
  for (const f of [d.word, d.simple?.form, d.clip?.form]) {
    if (!f || f.includes('...')) continue;
    const s = low === t.word ? (f.toLowerCase() === d.word ? 3 : 0) : ending(f.toLowerCase()) === ending(low) ? 2 : 0;
    if (s > best[1]) best = [f.toLowerCase(), s];
  }
  const fit = best[1] + (d.article && d.article === t.article ? 2 : 0) + (d.pos === t.pos ? 3 : 0);
  return { word: d, text: /^[A-Z]/.test(form) ? best[0][0].toUpperCase() + best[0].slice(1) : best[0], fit };
}

/** True opposite's rivals: opposites of other words that cannot be defended as an answer here. */
function falseOpposite(game, w) {
  const real = game.words.find((x) => x.word === w.opposite);
  const barred = new Set([w.word, w.opposite, ...(w.clash ?? []), ...(real?.clash ?? []), ...(real?.near ?? []).slice(0, 4)]);
  const pool = game.words.filter((x) => x.opposite && x.pos === w.pos && !barred.has(x.opposite) && !barred.has(x.word) && !w.clash.includes(x.id) && !/^(on|weg)/.test(x.opposite));
  return pool.length ? pick(pool).opposite : null;
}

// arrows, signs and metaphors: a photo must show the thing itself
const PHOTO_NOT = /[❓🔁❗✅👉🔙🆕🆓💯⏳⬇↔🔢🔷💡🧩🎯📶💪🦋🎲😟📇💥🔗⚠💎📏🧭🔌♨]/u;
export const hasPhoto = (w) => Boolean(w.picture) && (w.pos === 'NOUN' || w.act) && !PHOTO_NOT.test(w.picture);

/**
 * Build a form. `type`: meaning, article, sentence, listen, opposite or photo.
 * `lie`: should it contain one? Exactly one claim then is false.
 */
export function makeCase(game, word, { type, format, options, lie, easy }) {
  const c = { type, word, format, claims: [], lie: null };
  if (type === 'sentence') {
    const s = gapSentence(word, easy);
    const low = s.nl.toLowerCase();
    const ids = [...word.near, ...word.far].filter((id) => !word.clash.includes(id));
    const rivals = shuffle(ids.map((id) => game.byId.get(id)).filter((d) => d && d.en !== word.en && !low.includes(d.word.slice(0, 5))))
      .map((d) => dress(d, word, s.gap[1])).sort((a, b) => b.fit - a.fit);
    const seen = new Set([s.gap[1].toLowerCase()]);
    const three = rivals.filter((r) => !seen.has(r.text.toLowerCase()) && seen.add(r.text.toLowerCase())).slice(0, 3);
    const right = { word, text: s.gap[1] };
    const shown = lie ? three[0] : right;
    c.format = 'gap';
    c.sentence = s;
    c.shown = shown;
    const slips = shuffle(lie ? [right, three[1], three[2]] : three);
    const tokens = [];
    s.gap.forEach((part, i) => {
      if (i === 1) return tokens.push({ text: shown.text, hole: true });
      part.split(/(\s+)/).forEach((t) => t && tokens.push({ text: t, space: !t.trim(), mark: !/[\p{L}\p{N}]/u.test(t) }));
    });
    c.tokens = tokens;
    c.claims.push({ key: 'word', kind: 'sentence', lie, shown, truth: right, slips });
    c.lie = lie ? 'word' : null;
    return c;
  }
  const others = options.filter((o) => o.id !== word.id);
  const extra = type === 'article' ? 'article' : type === 'opposite' ? 'opposite' : null;
  const swap = extra === 'opposite' && lie ? falseOpposite(game, word) : null;
  let where = lie ? 'meaning' : null;
  if (lie && extra === 'article' && Math.random() < 0.55) where = 'article';
  if (swap && Math.random() < 0.55) where = 'opposite';
  const faces = type === 'photo' ? others.filter((o) => o.picture && !PHOTO_NOT.test(o.picture) && o.picture !== word.picture) : others;
  if (type === 'photo' && !faces.length) { c.type = type = 'meaning'; faces.push(...others); }
  const shown = where === 'meaning' ? pick(faces) : word;
  c.claims.push({ key: 'meaning', kind: type === 'photo' ? 'photo' : 'meaning', lie: where === 'meaning', shown, truth: word, slips: shuffle(options.filter((o) => o !== shown)) });
  if (extra === 'article') {
    const truth = word.article, wrong = truth === 'de' ? 'het' : 'de';
    c.claims.push({ key: 'article', kind: 'article', lie: where === 'article', shown: where === 'article' ? wrong : truth, truth });
  }
  if (extra === 'opposite') c.claims.push({ key: 'opposite', kind: 'opposite', lie: where === 'opposite', shown: where === 'opposite' ? swap : word.opposite, truth: word.opposite });
  c.lie = where;
  return c;
}

/**
 * What a decision means. `known`: did the player show they know the word itself? A missed article
 * or opposite is a mistake at the desk, but no proof that the word is forgotten.
 */
export function judge(c, { stamp, circled = null, slip = null }) {
  const lie = c.claims.find((x) => x.lie) ?? null;
  const small = (k) => k === 'article' || k === 'opposite';
  if (stamp === 'ok') return lie ? { ok: false, known: small(lie.kind), why: 'missed', lie } : { ok: true, known: true, why: 'true', lie };
  if (!lie) return { ok: false, known: small(circled), why: 'falseAlarm', lie: null };
  if (circled !== lie.key) return { ok: false, known: small(lie.kind) && small(circled), why: 'wrongSpot', lie };
  if (lie.slips && slip !== lie.truth && slip?.word !== c.word) return { ok: false, known: false, why: 'badfix', lie };
  return { ok: true, known: true, why: 'caught', lie };
}

/** Title and story for a mistake. */
export function story(c, verdict, { circled, slip }, who) {
  const w = c.word, dutch = said(w), claim = c.claims[0];
  if (c.type === 'sentence') {
    if (verdict.why === 'missed') return { title: 'Incident report', text: sentenceSlip(c.shown.text) };
    if (verdict.why === 'falseAlarm') return { title: 'Letter of complaint', text: sentenceFalse() };
    if (verdict.why === 'badfix') return consequence('badfix', { word: w, dutch, shown: { en: slip.text }, who });
    return consequence('wrongSpot', { word: w, dutch, who });
  }
  if (verdict.why === 'missed' && verdict.lie.kind === 'article') return { title: 'Incident report', text: articleSlip(verdict.lie.shown, w) };
  if (verdict.why === 'missed' && verdict.lie.kind === 'opposite') return { title: 'Incident report', text: oppositeSlip(verdict.lie.shown) };
  if (verdict.why === 'falseAlarm' && circled === 'article') return { title: 'Letter of complaint', text: `It was “${dutch}” all along. The article has asked to be served by a different clerk.` };
  if (verdict.why === 'falseAlarm' && circled === 'opposite') return { title: 'Letter of complaint', text: `“${w.opposite}” is the opposite. They have hated each other for centuries. You have hurt them both.` };
  return consequence(verdict.why, { word: w, dutch, shown: verdict.why === 'badfix' ? slip : claim.shown, who });
}
