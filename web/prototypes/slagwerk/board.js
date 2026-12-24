// Which four meanings lie on the pads. Labels stay put for several questions; only the pad that
// was just answered gets a new one, so there is one thing to read and nothing to eliminate.
const bare = (en) => en.toLowerCase().replace(/^(to|a|an|the) /, '');

export function compatible(a, b) {
  if (a === b || bare(a.en) === bare(b.en)) return false;
  if (a.clash.includes(b.id) || b.clash.includes(a.id)) return false;
  const accepts = (x, y) => x.accept.some((t) => bare(t) === bare(y.en));
  return !accepts(a, b) && !accepts(b, a);
}

export class Board {
  constructor(game) {
    this.game = game;
    this.slots = [null, null, null, null];
    this.last = null;
  }

  has(word) { return this.slots.includes(word); }

  #fits(word, i) { return this.slots.every((w, j) => j === i || !w || compatible(w, word)); }

  #deck(deck) { return deck.filter((t) => t.format !== 'gap'); }

  /** Lay out a new section. `must` has to be there. Words already on a pad keep their place. */
  deal(deck, must = null) {
    const wanted = [];
    for (const { word } of [...(must ? [must] : []), ...this.#deck(deck)])
      if (wanted.length < 4 && !wanted.includes(word) && wanted.every((w) => compatible(w, word))) wanted.push(word);
    const real = wanted.slice(0, deck.length > 4 ? 3 : 4);
    const old = this.slots;
    this.slots = old.map((w) => (real.includes(w) ? w : null));
    for (const word of real) if (!this.has(word)) {
      const free = this.slots.map((w, i) => (w ? -1 : i)).filter((i) => i >= 0);
      this.slots[free[Math.floor(Math.random() * free.length)]] = word;
    }
    this.slots.forEach((w, i) => { if (!w) this.#decoy(i, deck); });
  }

  #decoy(i, deck) {
    const old = this.slots[i];
    const on = this.#deck(deck).filter((t) => this.has(t.word));
    const from = on.length ? on[Math.floor(Math.random() * on.length)] : null;
    const pool = [];
    if (from) pool.push(...this.game.options(from.word, { n: 12, format: from.format }).filter((w) => w !== from.word));
    pool.push(...this.game.familiar().slice(0, 40).sort(() => Math.random() - 0.5));
    pool.push(...[...this.game.words].sort(() => Math.random() - 0.5));
    // never something this section is about to ask: it would be there twice over
    const word = pool.find((w) => w !== old && !deck.some((t) => t.word === w) && this.#fits(w, i));
    this.slots[i] = word;
  }

  /** Choose the next question from the words lying on the pads. */
  next(deck) {
    const plain = this.#deck(deck);
    if (!plain.length) return null;
    let ready = plain.filter((t) => this.has(t.word) && t.word !== this.last);
    if (!ready.length) ready = plain.filter((t) => this.has(t.word));
    if (!ready.length) {
      this.deal(deck, plain[0]);
      ready = [plain[0]];
    }
    const pick = ready[Math.floor(Math.random() * ready.length)];
    this.last = pick.word;
    return pick;
  }

  /** Replace the answered pad. Returns the pad numbers that changed. */
  refill(i, deck) {
    const waiting = this.#deck(deck).filter((t) => !this.has(t.word));
    const live = this.#deck(deck).filter((t) => this.has(t.word)).length;
    const fit = waiting.find((t) => this.#fits(t.word, i));
    if (fit && (live < 2 || Math.random() < 0.75)) this.slots[i] = fit.word;
    else this.#decoy(i, deck);
    return [i];
  }
}
