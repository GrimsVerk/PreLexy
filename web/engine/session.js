// What to practise next, and what an answer means. No screen, sound or storage in here.
import { DAY, intervalDays, recallChance, review } from './fsrs.js';

/** Question formats, easiest first. A word climbs one rung each time it comes back and is known. */
export const LADDER = ['choose', 'choose-hard', 'listen', 'gap', 'produce'];
const EAR = 'listen';
const RECALL = ['gap', 'produce'];
const REVIEW_SECONDS = 8;
const NEW_SECONDS = 45;
const MAX_DUE = 45;
const MCQ_MAX_DAYS = 21;

const dayOf = (ms) => {
  const d = new Date(ms - 4 * 3600000); // a late night still belongs to the day before
  return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate();
};
export const plain = (text) =>
  text.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();

function distance(a, b) {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++)
      next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] !== b[j - 1]));
    row = next;
  }
  return row[b.length];
}

export class Session {
  /**
   * @param words pack words. @param states {wordId: state} saved earlier.
   * @param io {now(), random(), save(id, state), log(entry)}
   */
  constructor(words, states, io) {
    this.words = words;
    this.byId = new Map(words.map((w) => [w.id, w]));
    this.states = { ...states };
    this.io = io;
    this.level = null;
    this.reset();
  }

  reset() {
    Object.assign(this, { turns: 0, lap: [], due: [], fresh: [], lastId: null, sinceNew: 0 });
    this.today = { met: [], right: new Set(), wrong: new Set(), tries: {}, rights: {}, answers: 0, correct: 0 };
  }

  state(word) {
    return this.states[word.id ?? word];
  }

  /**
   * How much Dutch the player already has: 0 none, 1 a bit, 2 some, 3 quite a lot. Words at or
   * below that level are not taught as new: they come up as reviews, to be confirmed or caught.
   */
  setLevel(level) {
    this.level = level;
    const now = this.io.now();
    for (const w of this.words) {
      if (w.level > level || this.states[w.id]) continue;
      // s: 3 days and last seen long enough ago to be due now
      this.#put(w.id, { step: 1, s: 3, d: 5, last: now - 4 * DAY, due: now, reps: 0, lapses: 0, guess: true });
    }
  }

  /** Plan a sitting. Due words first; new words only fill the time that is left. */
  begin({ minutes = 10, maxNew = 7, due = MAX_DUE } = {}) {
    this.reset();
    const now = this.io.now();
    const known = this.words.filter((w) => this.states[w.id]);
    const chance = (w) => this.chance(w);
    this.due = known.filter((w) => this.states[w.id].due <= now).sort((a, b) => chance(a) - chance(b));
    const room = Math.max(6, Math.min(due, Math.round((minutes * 60 * 0.65) / REVIEW_SECONDS)));
    this.waiting = Math.max(0, this.due.length - room);
    // real memories go first, most at risk on top; guesses about prior knowledge fill the rest
    const guess = (w) => this.states[w.id].guess;
    this.due = [...this.due.filter((w) => !guess(w)), ...this.#shuffle(this.due.filter(guess))].slice(0, room);
    // open with the two easiest, so a sitting starts with success
    const easy = [...this.due].sort((x, y) => x.level - y.level).slice(0, 2);
    this.due = [...easy, ...this.#shuffle(this.due.filter((w) => !easy.includes(w)))];
    const left = minutes * 60 - REVIEW_SECONDS * this.due.length;
    const count = Math.max(this.due.length ? 0 : 5, Math.min(maxNew, Math.floor(left / NEW_SECONDS)));
    this.fresh = this.#pickNew(count);
  }

  #pickNew(count) {
    const target = (this.level ?? 0) + 1;
    const pool = this.words
      .filter((w) => !this.states[w.id])
      .sort((a, b) => Math.max(0, a.level - target) - Math.max(0, b.level - target) || a.rank - b.rank);
    const picked = [];
    // never introduce two words together that could be mixed up
    for (const w of pool) {
      if (picked.length >= count) break;
      if (!picked.some((p) => p.apart.includes(w.id) || w.apart.includes(p.id))) picked.push(w);
    }
    return picked;
  }

  /** Extra new words, when the player asks for more. */
  more(count = 5) {
    this.fresh.push(...this.#pickNew(count + this.fresh.length).slice(this.fresh.length));
  }

  /**
   * The next thing to do, or null when the sitting is complete.
   * `formats`: the ladder rungs this interface can show; the nearest one is used.
   */
  turn(formats = LADDER) {
    this.turns++;
    let word;
    let kind = 'ask';
    const ready = this.lap.findIndex((l) => l.at <= this.turns && l.id !== this.lastId);
    if (ready >= 0) word = this.byId.get(this.lap.splice(ready, 1)[0].id);
    else if (this.fresh.length && (this.sinceNew >= 3 || !this.due.length) && this.lap.length < 4) {
      word = this.fresh.shift();
      kind = 'meet';
    } else if (this.due.length) word = this.due.shift();
    else if (this.lap.length) {
      const other = Math.max(0, this.lap.findIndex((l) => l.id !== this.lastId));
      word = this.byId.get(this.lap.splice(other, 1)[0].id);
    } else if (this.fresh.length) {
      word = this.fresh.shift();
      kind = 'meet';
    } else return null;
    this.lastId = word.id;
    this.sinceNew = kind === 'meet' ? 0 : this.sinceNew + 1;
    if (kind === 'meet') return { kind, word };
    const format = this.formatFor(word, formats);
    return { kind, word, format, options: this.options(word, { format }), delay: 4000 };
  }

  /** The sentence to practise with: the real podcast line when there is one, else the simple one. */
  sentence(word) {
    if (word.clip) return { kind: 'clip', nl: word.clip.text, en: word.clip.en, gap: word.clip.gap };
    if (word.simple.gap) return { kind: 'simple', nl: word.simple.nl, en: word.simple.en, gap: word.simple.gap };
    return null;
  }

  /** The hardest supported format this word has earned, or the easiest supported one. */
  formatFor(word, formats = LADDER) {
    const step = this.states[word.id]?.step ?? 0;
    const usable = LADDER.filter((f) => formats.includes(f) && (f !== 'gap' || this.sentence(word)));
    return usable.filter((f) => LADDER.indexOf(f) <= step).at(-1) ?? usable[0];
  }

  /** Right answer plus wrong ones: clearly wrong for young words, close in meaning later. */
  options(word, { n = 4, format = 'choose', hard = format !== 'choose' } = {}) {
    const pool = hard ? [...word.near, ...word.far] : [...word.far, ...word.near];
    const picked = [];
    const seen = new Set([word.en]);
    const candidates = hard ? this.#shuffle(pool.slice(0, 8)).concat(pool.slice(8)) : this.#shuffle(pool.slice(0, 10)).concat(pool.slice(10));
    for (const id of candidates) {
      const w = this.byId.get(id);
      if (!w || seen.has(w.en)) continue;
      seen.add(w.en);
      picked.push(w);
      if (picked.length === n - 1) break;
    }
    return this.#shuffle([word, ...picked]);
  }

  /** The player has been shown a new word with its meaning. */
  met(word) {
    if (this.states[word.id]) return;
    const now = this.io.now();
    this.#put(word.id, { step: 0, s: null, d: null, last: now, due: now, reps: 0, lapses: 0 });
    this.today.met.push(word.id);
    this.lap.push({ id: word.id, at: this.turns + 4 });
    this.io.log({ w: word.id, t: now, f: 'meet' });
  }

  /**
   * 'right' | 'article' (right noun, wrong or missing de/het) | 'near' (typo) | 'twin' (another
   * word with the same meaning: true, but not the one asked for) | 'wrong'.
   */
  check(word, typed, as = 'nl') {
    const given = plain(typed);
    if (!given) return 'wrong';
    if (as === 'en') {
      const bare = (t) => plain(t).replace(/^(to|a|an|the) /, '');
      const answers = [word.en, ...word.accept].map(bare);
      if (answers.includes(bare(typed))) return 'right';
      return answers.some((a) => a.length > 4 && distance(a, bare(typed)) === 1) ? 'near' : 'wrong';
    }
    const noun = plain(word.word);
    const m = /^(de|het) (.+)$/.exec(given);
    const bare = m ? m[2] : given;
    if (bare === noun) {
      const fine = !word.article || (m && word.article.split('/').includes(m[1]));
      return fine ? 'right' : 'article';
    }
    // a slip that spells another word of the pack is a different word, not a typo
    const other = this.words.find((w) => w !== word && plain(w.word) === bare);
    if (other && (word.clash.includes(other.id) || other.en === word.en)) return 'twin';
    return !other && distance(bare, noun) <= (noun.length > 7 ? 2 : noun.length > 3 ? 1 : 0) ? 'near' : 'wrong';
  }

  /**
   * Record an answer. Works for any word, also outside turn(), so a game may test a whole board.
   * `busy`: answered under time pressure or with full hands; a miss then says little, so it brings
   * the word back this sitting without lowering its memory.
   */
  answer(word, correct, { format = 'choose', busy = false, ms = null, verdict = null } = {}) {
    const now = this.io.now();
    const old = this.states[word.id];
    const st = old ? { ...old } : { step: 0, s: null, d: null, last: now, due: now, reps: 0, lapses: 0 };
    const today = dayOf(now);
    const days = (now - st.last) / DAY;
    const firstToday = st.day !== today;
    const before = this.strength(word);
    this.today.answers++;
    if (correct) this.today.correct++;
    (correct ? this.today.right : this.today.wrong).add(word.id);

    // Within a day only the first answer, a new word's, and misses move the memory model:
    // drilling a word past its goal should not look like lasting knowledge.
    if (!(busy && !correct) && (firstToday || st.s === null || !correct)) {
      Object.assign(st, review(st.s === null ? null : st, correct, days), { last: now });
      if (st.guess) {
        if (correct) st.s = Math.max(st.s, 8);
        delete st.guess;
      }
    }
    if (correct) {
      st.reps++;
      if (format === EAR) st.ear = today;
      if (RECALL.includes(format)) st.recall = today;
      // one rung per day; a brand-new word climbs its first two rungs in its first sitting
      if (firstToday ? days >= 0.3 || !old?.reps : st.step < 2 && this.today.met.includes(word.id))
        st.step = Math.min(LADDER.length - 1, st.step + 1);
      const cap = st.recall ? Infinity : MCQ_MAX_DAYS;
      st.due = now + Math.min(cap, intervalDays(st.s ?? 1)) * DAY;
    } else {
      if (!busy) {
        st.lapses++;
        st.step = Math.max(0, st.step - 1);
      }
      st.due = now;
    }
    st.day = today;
    this.#put(word.id, st);
    this.#lapAfter(word, correct);
    this.io.log({ w: word.id, t: now, f: format, c: correct ? 1 : 0, ...(busy && { b: 1 }), ...(ms && { ms: Math.round(ms) }), ...(verdict && { v: verdict }) });
    const after = this.strength(word);
    return { correct, verdict: verdict ?? (correct ? 'right' : 'wrong'), before, after, grew: after > before, dueInDays: Math.max(0, Math.round((st.due - now) / DAY)) };
  }

  #lapAfter(word, correct) {
    const i = this.lap.findIndex((l) => l.id === word.id);
    if (i >= 0) this.lap.splice(i, 1);
    const isNew = this.today.met.includes(word.id);
    const { tries, rights } = this.today;
    tries[word.id] = (tries[word.id] ?? 0) + 1;
    rights[word.id] = (rights[word.id] ?? 0) + (correct ? 1 : 0);
    const goal = isNew ? 2 : this.today.wrong.has(word.id) ? 1 : 0;
    // after five tries in one sitting, tomorrow does more good than a sixth
    if (tries[word.id] < 5 && (!correct || rights[word.id] < goal)) this.lap.push({ id: word.id, at: this.turns + (correct ? 9 : 4) });
  }

  /** Chance the player remembers this word right now; 0 for words never met. */
  chance(word) {
    const st = this.states[word.id];
    if (!st) return 0;
    if (st.s === null) return 0.5;
    return recallChance(st.s, (this.io.now() - st.last) / DAY) * (st.guess ? 0.7 : 1);
  }

  /** 0 unknown, 1 met, 2 recognised, 3 remembered on several days, 4 strong (by ear and by recall). */
  strength(word) {
    const st = this.states[word.id];
    if (!st) return 0;
    if (st.guess || !st.reps) return 1;
    if (st.ear && st.recall && st.ear !== st.recall) return 4;
    return st.step >= 2 ? 3 : 2;
  }

  /** Words the player has met, most secure first: material for boards, hands and crowds. */
  familiar() {
    return this.words.filter((w) => this.states[w.id]).sort((a, b) => this.chance(b) - this.chance(a));
  }

  stats() {
    const now = this.io.now();
    const met = this.words.filter((w) => this.states[w.id]);
    const count = (f) => met.filter(f).length;
    return {
      total: this.words.length,
      met: met.length,
      remembered: count((w) => this.strength(w) >= 2),
      strong: count((w) => this.strength(w) === 4),
      due: count((w) => this.states[w.id].due <= now),
      // how many of the podcast lines now have their key word understood
      clips: count((w) => w.clip && this.strength(w) >= 2),
      left: this.due.length + this.fresh.length + this.lap.length,
    };
  }

  #put(id, st) {
    this.states[id] = st;
    this.io.save(id, st);
  }

  #shuffle(list) {
    const a = [...list];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(this.io.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }
}
