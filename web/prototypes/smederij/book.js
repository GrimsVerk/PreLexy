// The smith's book: which pieces make which words, what a wrong alloy would have meant,
// and which pieces to put in the bath. The words live in compounds.json.
import { bare } from './metal.js';

const pick = (list) => list[Math.floor(Math.random() * list.length)];
export const shuffle = (list) => { const a = [...list]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const short = (en) => en.split(/[,;(]/)[0].trim();
const an = (en) => (/^[aeiou]/i.test(en) ? 'an ' : 'a ') + en;

const TAILS = ['No such thing. Yet.', 'Not in my book.', 'The metal says no.', 'Poetic, but no.', 'Nobody has needed that so far.', 'A Dutch person would nod politely.', 'Somebody should invent it.', 'You could say it. You would get a look.'];

export class Book {
  constructor(data, game) {
    Object.assign(this, data); // pieces, words, also, monsters
    this.game = game;
    this.byWord = new Map(this.words.map((w) => [w.word, w]));
    this.byPack = new Map(this.words.filter((w) => w.pack).map((w) => [w.pack, w]));
    this.first = new Map(); this.last = new Map(); this.uses = new Map();
    for (const w of this.words) {
      const put = (map, key) => map.set(key, [...(map.get(key) ?? []), w]);
      put(this.first, w.parts[0]); put(this.last, w.parts.at(-1));
      for (const p of new Set(w.parts)) put(this.uses, p);
    }
    this.forged = { ...(game.setting('forged') ?? {}) };
    this.known = { ...(game.setting('pieces') ?? {}) };
  }

  en(key) { return short(this.pieces[key]?.en ?? key); }
  fullEn(key) { return this.pieces[key]?.en ?? key; }
  seen(key) { return this.known[key] ?? 0; }
  see(keys) { for (const k of keys) this.known[k] = this.seen(k) + 1; this.game.setting('pieces', this.known); }
  mark(word) { this.forged[word] = (this.forged[word] ?? 0) + 1; this.game.setting('forged', this.forged); }

  /** Is this a real word, whichever way round? */
  real(word) {
    const w = this.byWord.get(word);
    if (w) return { word, article: w.article, en: w.en, note: w.note };
    const p = this.game.words.find((x) => x.word === word);
    if (p) return { word, article: p.article, en: p.en };
    const [en, article = null] = this.also[word] ?? [];
    return en ? { word, article, en } : null;
  }

  /** Verb stems, prefixes and adjectives go in front, endings go behind. */
  order(a, b) {
    const k = (x) => this.pieces[x.at(-1)]?.kind, f = (x) => this.pieces[x[0]]?.kind;
    if (f(a) === 'S' || k(b) === 'F') return [...b, ...a];
    if (f(b) === 'S' || k(a) === 'F') return [...a, ...b];
    if (f(a) === 'v' && f(b) !== 'v') return [...b, ...a];
    if ('pma'.includes(k(b)) && !'pma'.includes(k(a))) return [...b, ...a];
    return [...a, ...b];
  }

  /** What an alloy that does not exist would have meant. */
  nonsense(seq) {
    const word = seq.map(bare).join('');
    const y = this.pieces[seq.at(-1)], x = this.pieces[seq.at(-2)];
    if (!x || !y) return { word, image: 'no idea', tail: 'Not in my book.' };
    const a = short(x.en), b = short(y.en);
    let image;
    if (y.kind === 'S') image = y.image.replace('{}', a);
    else if (x.kind === 'S') image = `${a}, and then ${b}`;
    else if (x.kind === 'F') image = seq.at(-2) === 'on-' ? `the opposite of ${b}` : seq.at(-2) === 'be-' ? `to ${b} it all over` : `to turn it into ${b}`;
    else if (y.kind === 'v') image = x.kind === 'n' ? `to ${b} with ${a}` : `to ${b} ${a}`;
    else if (y.kind === 'n') image = x.kind === 'n' && y.image ? y.image.replace('{}', a) : x.kind === 'a' ? an(`${a} ${b}`) : an(`${a}-${b}`);
    else if (y.kind === 'a') image = x.kind === 'n' ? `as ${b} as ${a}` : `${a} and ${b}`;
    else image = `${a}, but ${b}`;
    return { word, image, tail: pick(TAILS) };
  }

  /** Pieces for one order: the right ones, plus others that could stand in the same place. */
  pool(entry, extra) {
    const target = entry.parts, taken = new Set(target.map(bare)), out = [];
    const kind = (k) => this.pieces[k].kind;
    const same = (w) => { const r = this.real(w); return r && w !== entry.word && (r.en === entry.en || r.en.split('; ')[0] === entry.en); };
    const fits = (k, front) => {
      if (taken.has(bare(k))) return false;
      const alt = front ? bare(k) + target.slice(1).map(bare).join('') : target.slice(0, -1).map(bare).join('') + bare(k);
      return !same(alt);
    };
    const family = (map, key) => {
      const k = kind(key), like = { m: 'mn', n: 'nm', p: 'p', a: 'an', F: 'Fp', S: 'S', v: 'v' }[k];
      return shuffle([...map.keys()].filter((x) => like.includes(kind(x)))).sort((a, b) => (like[0] === kind(b)) - (like[0] === kind(a)) || Math.min(2, this.seen(b)) - Math.min(2, this.seen(a)));
    };
    const take = (map, key, front, n) => {
      const list = family(map, key).filter((k) => fits(k, front));
      // one of them may make another real word: a find, and a reason to read the order
      const trap = list.find((k) => this.real(front ? bare(k) + bare(target.at(-1)) : bare(target[0]) + bare(k)));
      for (const k of [...(trap && Math.random() < 0.6 ? [trap] : []), ...list]) {
        if (n <= 0) break;
        if (out.includes(k) || taken.has(bare(k))) continue;
        out.push(k); taken.add(bare(k)); n--;
      }
    };
    take(this.first, target[0], true, Math.floor(extra / 2));
    take(this.last, target.at(-1), false, Math.ceil(extra / 2));
    return shuffle([...target, ...out]);
  }

  /** The next extra order: related to what was just forged, not too hard, least forged first. */
  extra(near, level, used) {
    const list = shuffle(this.words.filter((w) => !w.pack && w.level <= Math.max(1, level + 1) && !used.has(w.word)));
    const kin = (w) => (w.parts.some((p) => near.includes(p)) ? 2 : 0) + (w.parts.some((p) => this.seen(p)) ? 1 : 0);
    return list.sort((a, b) => (this.forged[a.word] ?? 0) - (this.forged[b.word] ?? 0) || kin(b) - kin(a))[0] ?? null;
  }

  /** A heap for free forging: pieces that can make many words with each other. */
  heap(n) {
    const keys = [...this.uses.keys()].filter((k) => this.uses.get(k).length > 1);
    const start = pick(keys.filter((k) => this.uses.get(k).length > 4)), out = [start];
    const makes = (a, b) => (this.real(bare(a) + bare(b)) ? 1 : 0) + (this.real(bare(b) + bare(a)) ? 1 : 0);
    const all = shuffle([...this.uses.keys()]).filter((k) => !/^-|-$/.test(k) || this.uses.get(k).length > 3);
    while (out.length < n) {
      const best = all.filter((k) => !out.includes(k)).map((k) => [out.reduce((s, o) => s + makes(k, o), 0) + Math.random() * 1.4, k]).sort((a, b) => b[0] - a[0])[0];
      out.push(best[1]);
    }
    const words = new Set();
    for (const a of out) for (const b of out) if (a !== b && !a.startsWith('-') && !b.endsWith('-') && this.real(bare(a) + bare(b))) words.add(bare(a) + bare(b));
    return { keys: shuffle(out), words };
  }
}

const VOWEL = /[aeiouyáéíóúäëïöü]/i;
/** Break a word that is no compound into two chunks of metal, near the middle, at a syllable. */
export function chunks(word) {
  const w = word.toLowerCase(), n = w.length;
  let best = null;
  for (let i = 1; i < n; i++) {
    const before = w.slice(0, i), after = w.slice(i);
    if (/(c$)/.test(before) && /^h/.test(after)) continue; // keep ch, ij, aa together
    if (/i$/.test(before) && /^j/.test(after)) continue;
    if (VOWEL.test(before.at(-1)) && VOWEL.test(after[0]) && !/ë|ï/.test(after[0])) continue;
    const syllable = VOWEL.test(before) && VOWEL.test(after) && !VOWEL.test(after[0]) && VOWEL.test(after[1] ?? '');
    const onset = !VOWEL.test(before) && VOWEL.test(after[0]);
    const score = (syllable ? 6 : 0) + (onset ? 3 : 0) - Math.abs(i - n / 2);
    if (!best || score > best[0]) best = [score, i];
  }
  return best ? [w.slice(0, best[1]), w.slice(best[1])] : null;
}
