// The card game itself: families, decks, hands, lustre tiles. No screen, no sound, no scheduling.

/** The eight suits. A tile never shows its suit: only knowing the word tells you. */
export const FAMILIES = {
  tijd: { nl: 'Tijd', en: 'time', fields: ['time'], jest: (x) => `You tried to set your clock by “${x}”.` },
  weg: { nl: 'Onderweg', en: 'moving, places', fields: ['moving', 'place'], jest: (x) => `You tried to sail away on “${x}”.` },
  hoofd: { nl: 'Geest', en: 'thinking, talking', fields: ['thinking', 'talking'], jest: (x) => `You tried to think with “${x}”.` },
  hart: { nl: 'Hart', en: 'feelings', fields: ['feeling'], jest: (x) => `You tried to fall in love with “${x}”.` },
  thuis: { nl: 'Thuis', en: 'people, body, home', fields: ['home', 'people', 'body', 'food', 'nature'], jest: (x) => `You invited “${x}” in for coffee.` },
  zaken: { nl: 'Zaken', en: 'work, money, tech', fields: ['work', 'money', 'tech', 'connection', 'media'], jest: (x) => `You tried to run a business on “${x}”.` },
  maat: { nl: 'Maat', en: 'amount, quality', fields: ['amount', 'quality'], jest: (x) => `You tried to weigh “${x}”.` },
  doen: { nl: 'Doen', en: 'doing, changing', fields: ['doing', 'change'], jest: (x) => `You tried to go and do some “${x}”.` },
};
// too much alike to lie on one table
const QUARREL = [['hart', 'maat']];

/** What a hand is worth by the number of tiles that hold: [name, chips, times]. */
export const LADDER = [
  ['', 0, 0], ['Los', 5, 1], ['Paar', 10, 2], ['Drietal', 20, 3], ['Kwartet', 40, 5], ['Volle Bak', 70, 8],
];
const BONT = [['', 0, 0], ['Los', 5, 1], ['Bont', 10, 1], ['Bont', 20, 2], ['Bont', 30, 3]];
const TEGEN = [['', 0, 0], ['Los', 5, 1], ['Tegendeel', 50, 6]];
const KLEM = [['', 0, 0], ['Los', 5, 1], ['Klem', 10, 2], ['Klem', 20, 3], ['Klem', 40, 5], ['Klem', 70, 8]];

/** Plates that ask for something else than a family. */
export const SPECIALS = {
  tegendeel: { nl: 'Tegendeel', en: 'two opposites', size: [2, 2], rows: TEGEN },
  bont: { nl: 'Bont', en: 'four different families', size: [4, 4], rows: BONT },
  de: { nl: 'De', en: 'only de-words', size: [1, 5], rows: KLEM },
  het: { nl: 'Het', en: 'only het-words', size: [1, 5], rows: KLEM },
};

/** Lustre tiles: rules you bend. Each one pays for something that makes you learn. */
export const LUSTRE = {
  spin: { nl: 'De Spin', en: 'the spider', does: 'Neighbours that are close in meaning add 3 to the multiplier instead of 1.' },
  os: { nl: 'De Os', en: 'the ox', does: 'Every gold tile you name adds 1 to the multiplier, all night long.' },
  schelp: { nl: 'De Schelp', en: 'the shell', does: 'Every tile you pick up is spoken in a whole Dutch sentence.' },
  slak: { nl: 'De Slak', en: 'the snail', does: 'Words you once got wrong are worth five times their chips.' },
  kroon: { nl: 'De Kroon', en: 'the crown', does: 'Het-words fit every family.' },
  mot: { nl: 'De Mot', en: 'the moth', does: 'Naming a gold tile without help pays ×4 instead of ×3.' },
  lijm: { nl: 'De Lijmpot', en: 'the glue pot', does: 'The first tile that breaks at each table is mended with gold. The hand goes on.' },
  vissen: { nl: 'De Vissen', en: 'the fishes', does: 'Two opposites in one hand double it, on any plate.' },
  haan: { nl: 'De Haan', en: 'the rooster', does: 'The first hand at every table counts double.' },
};

/** Harder words are worth more: ten chips a dot. */
export const worth = (word) => 10 * (word.level ?? 1);
export const NAMED = 2;
export const BLIND = 3;

export const shuffle = (list, random = Math.random) => {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

/** Everything the table needs to know about the pack's words, worked out once. */
export class Lexicon {
  constructor(game) {
    this.game = game;
    this.home = new Map();
    this.pull = new Map();
    for (const w of game.words) this.home.set(w.id, this.#home(w));
    for (const w of game.words) {
      const n = {};
      for (const [id] of w.kin ?? []) {
        const f = this.home.get(id);
        if (f) n[f] = (n[f] ?? 0) + 1;
      }
      this.pull.set(w.id, n);
    }
  }

  #home(w) {
    const f = Object.keys(FAMILIES).find((k) => FAMILIES[k].fields.includes(w.field));
    return f === 'doen' && w.pos !== 'VERB' ? null : f ?? null;
  }

  /** Does the word belong there? Its own family, or one that half of its nearest words are in. */
  fits(w, family) {
    return this.home.get(w.id) === family || (this.pull.get(w.id)[family] ?? 0) >= 4;
  }

  /** A word that nobody would argue about on a table with these families. */
  clear(w, families) {
    const home = this.home.get(w.id);
    if (!families.includes(home)) return false;
    const n = this.pull.get(w.id);
    if (families.some((f) => f !== home && (n[f] ?? 0) >= 3)) return false;
    return home === 'hart' || !Object.entries(n).some(([f, c]) => f !== home && c >= 5 && c > (n[home] ?? 0));
  }

  opposites(a, b) {
    return a.opposite === b.word || b.opposite === a.word;
  }

  /** Close enough in meaning to throw a spark when they lie side by side. */
  spark(a, b) {
    if (this.opposites(a, b)) return true;
    const near = (x, y) => (x.kin ?? []).some(([id, c]) => id === y.id && c >= 0.58);
    return near(a, b) || near(b, a);
  }

  /** Dutch words an English speaker can work out: the first deck of someone who knows nothing yet. */
  cousins() {
    return this.game.words.filter((w) => w.level <= 2 && this.home.get(w.id) && cousin(w, w.en));
  }
}

function cousin(w, en) {
  const bend = (s) => [['ij', 'i'], ['oe', 'o'], ['ui', 'ou'], ['aa', 'a'], ['ee', 'e'], ['oo', 'o'], ['uu', 'u'], ['z', 's'], ['v', 'f'], ['ch', 'k'], ['c', 'k'], ['th', 'd'], ['gh', 'g'], ['y', 'i']]
    .reduce((t, [a, b]) => t.replaceAll(a, b), s.toLowerCase().replace(/^(to|a|an|the) /, ''));
  let nl = bend(w.word);
  if (w.pos === 'VERB') nl = nl.replace(/en$/, '');
  en = bend(en).replace(/e$/, '');
  let row = Array.from({ length: en.length + 1 }, (_, i) => i);
  for (let i = 1; i <= nl.length; i++) {
    const next = [i];
    for (let j = 1; j <= en.length; j++) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (nl[i - 1] !== en[j - 1]));
    row = next;
  }
  return row[en.length] / Math.max(nl.length, en.length) <= 0.26;
}

const combos = (list, k) => (k === 0 ? [[]] : list.flatMap((x, i) => combos(list.slice(i + 1), k - 1).map((c) => [x, ...c])));

/**
 * Choose the families of a table and fill its draw pile.
 * `gold`: words the engine wants practised. `pool`: words that may fill the rest. `seen`: Map id → times shown tonight.
 */
export function deal(lex, { gold, pool, count = 4, each = 7, pairs = 0, nouns = 0, last = [], seen = new Map(), random = Math.random }) {
  const golden = new Set(gold.map((w) => w.id));
  const free = pool.filter((w) => !golden.has(w.id));
  let best = null;
  for (const set of combos(Object.keys(FAMILIES), count)) {
    if (QUARREL.some((q) => q.every((f) => set.includes(f)))) continue;
    const clear = free.filter((w) => lex.clear(w, set));
    const by = Object.fromEntries(set.map((f) => [f, clear.filter((w) => lex.home.get(w.id) === f)]));
    const room = set.reduce((n, f) => n + Math.min(each, by[f].length), 0);
    const thin = Math.min(...set.map((f) => by[f].length));
    const wanted = gold.filter((w) => set.includes(lex.home.get(w.id))).length;
    const stale = set.filter((f) => last.includes(f)).length;
    const score = room * 2 + Math.min(thin, 4) * 3 + wanted * 1.5 - stale * 3 + random() * (count < 4 ? 14 : 6);
    if (!best || score > best.score) best = { score, set, by };
  }
  const { set, by } = best;
  const fresh = (list) => shuffle(list, random).sort((a, b) => (seen.get(a.id) ?? 0) - (seen.get(b.id) ?? 0));
  const deck = new Map();
  const add = (w) => deck.set(w.id, w);
  if (pairs) {
    const all = set.flatMap((f) => by[f]);
    const found = fresh(all).flatMap((a) => all.filter((b) => a.id < b.id && lex.opposites(a, b)).map((b) => [a, b]));
    for (const [a, b] of found) if (pairs > 0 && !deck.has(a.id) && !deck.has(b.id)) { add(a); add(b); pairs--; }
  }
  for (const f of set) {
    let list = fresh(by[f]);
    if (nouns) list = [...list.filter((w) => w.article).slice(0, nouns), ...list.filter((w) => !w.article)];
    let have = [...deck.values()].filter((w) => lex.home.get(w.id) === f).length;
    for (const w of list) if (have < each && !deck.has(w.id)) { add(w); have++; }
  }
  return { families: set, words: shuffle([...deck.values()], random) };
}

/** Would this tile hold here? `held` are the tiles before it that did. */
export function holds(lex, plate, held, word, { gold = false, lustre = [] } = {}) {
  if (plate.kind === 'family') return gold || lex.fits(word, plate.id) || (lustre.includes('kroon') && word.article === 'het');
  if (plate.id === 'tegendeel') return !held.length ? true : lex.opposites(held[0].word, word);
  if (plate.id === 'bont') {
    if (gold) return true;
    const taken = held.filter((h) => !h.gold).map((h) => lex.home.get(h.word.id));
    return !taken.includes(lex.home.get(word.id));
  }
  return word.article === plate.id;
}

export function rowsOf(plate) {
  return plate.kind === 'family' ? LADDER : SPECIALS[plate.id].rows;
}

/** The standing of a hand. `held`: [{word, gold, times}]. */
export function tally(lex, plate, held, { lustre = [], broken = false, ox = 0, first = false, missed = new Set() } = {}) {
  const sum = held.reduce((n, h) => n + worth(h.word) * (lustre.includes('slak') && missed.has(h.word.id) ? 5 : 1), 0);
  const [name, base, by] = rowsOf(plate)[held.length] ?? LADDER[0];
  if (broken) return { name: held.length ? 'Gebroken' : 'Scherven', chips: sum, mult: held.length ? 1 : 0, total: sum, sparks: [] };
  const sparks = held.slice(1).map((h, i) => lex.spark(held[i].word, h.word));
  let mult = by + sparks.filter(Boolean).length * (lustre.includes('spin') ? 3 : 1) + (lustre.includes('os') ? ox : 0);
  mult *= held.reduce((n, h) => n + (h.times > 1 ? h.times : 0), 0) || 1; // two named tiles add up: ×2 and ×3 make ×5
  if (lustre.includes('haan') && first) mult *= 2;
  if (lustre.includes('vissen') && held.some((a, i) => held.slice(i + 1).some((b) => lex.opposites(a.word, b.word)))) mult *= 2;
  const chips = held.length ? base + sum : 0;
  return { name, chips, mult, total: Math.round(chips * mult), sparks };
}
