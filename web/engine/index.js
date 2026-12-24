// The one door into the engine: loads a pack, its sound and the player's memory.
// Contract for interfaces: web/engine/README.md.
import { Session } from './session.js';
export { LADDER, plain } from './session.js';

const wait = (ms, value) => new Promise((r) => setTimeout(r, ms, value));

/** Player memory: in the artifact's private per-person storage when served, and in this browser. */
class Memory {
  constructor(game) {
    this.key = `prelexy:${game}`;
    this.states = {};
    this.settings = {};
    this.entries = [];
    this.started = Date.now();
    this.docs = null;
  }

  async load() {
    try {
      const saved = JSON.parse(localStorage.getItem(this.key) ?? '{}');
      this.states = saved.states ?? {};
      this.settings = saved.settings ?? {};
    } catch { /* storage blocked: this visit still works */ }
    this.remote = this.#connect().catch(() => null);
    await Promise.race([this.remote, wait(5000)]);
  }

  async #connect() {
    if (!window.claude?.use) return;
    const [db, user] = await Promise.all([window.claude.use('db'), window.claude.use('user')]);
    const id = await user?.id();
    if (!db || !id) return;
    const docs = db.collection(`data/users/${id}`);
    const snap = await docs.doc('memory').get();
    const saved = snap.exists ? snap.data() : {};
    // keep whichever side saw a word last
    for (const [w, st] of Object.entries(saved.states ?? {}))
      if (!(this.states[w]?.last >= st.last)) this.states[w] = { ...st };
    this.settings = { ...saved.settings, ...this.settings };
    this.docs = docs; // only now: an unread memory must never be overwritten
    if (this.dirty) this.#later();
  }

  save(id, st) {
    this.states[id] = st;
    this.#later();
  }

  set(name, value) {
    this.settings[name] = value;
    this.#later();
  }

  log(entry) {
    this.entries.push(entry);
    this.#later();
  }

  #later() {
    this.dirty = true;
    try {
      localStorage.setItem(this.key, JSON.stringify({ states: this.states, settings: this.settings }));
    } catch { /* full or blocked */ }
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.flush(), 2500);
  }

  async flush() {
    if (!this.docs || !this.dirty || this.writing) return;
    this.writing = true;
    this.dirty = false;
    try {
      await this.docs.doc('memory').set({ states: this.states, settings: this.settings, saved: Date.now() });
      // the append-only answer log: one document per sitting
      if (this.entries.length) await this.docs.doc(`log-${this.started}`).set({ entries: this.entries.slice(-2000) });
    } catch (e) {
      if (e?.code === 'unavailable' || e?.code === 'resource_exhausted') this.dirty = true;
    }
    this.writing = false;
    if (this.dirty) this.timer = setTimeout(() => this.flush(), 5000);
  }
}

/** Dutch voices and podcast clips as AudioBuffers, on a bus that ducks whatever else is playing. */
class Sound {
  constructor(base) {
    this.base = base;
    this.files = {};
    this.decoded = new Map();
    this.playing = new Set();
  }

  get ctx() {
    if (!this.context) {
      this.context = new (window.AudioContext ?? window.webkitAudioContext)();
      this.master = this.context.createGain();
      this.master.connect(this.context.destination);
      this.voice = this.context.createGain();
      this.voice.connect(this.master);
      this.music = this.context.createGain(); // connect effects and music here
      this.music.connect(this.master);
    }
    return this.context;
  }

  /** Call from the first tap: phones allow sound only then. */
  unlock() {
    return this.ctx.resume().catch(() => {});
  }

  file(kind) {
    this.files[kind] ??= fetch(`${this.base}${kind}.mp3`).then((r) => {
      if (!r.ok) throw new Error(`${kind}.mp3: ${r.status}`);
      return r.arrayBuffer();
    });
    this.files[kind].catch(() => delete this.files[kind]);
    return this.files[kind];
  }

  static span(word, kind) {
    return kind === 'word' ? word.audio : word[kind]?.audio;
  }

  /** kind: 'word' (nouns with article), 'simple' (easy sentence) or 'clip' (podcast). Null if none. */
  buffer(word, kind = 'word') {
    const span = Sound.span(word, kind);
    if (!span) return Promise.resolve(null);
    const key = `${kind}:${word.id}`;
    if (!this.decoded.has(key)) {
      const job = this.file({ word: 'words', simple: 'simple', clip: 'clips' }[kind])
        .then((data) => this.ctx.decodeAudioData(data.slice(span[0], span[0] + span[1])))
        .catch(() => null);
      this.decoded.set(key, job);
      if (this.decoded.size > 250) this.decoded.delete(this.decoded.keys().next().value);
    }
    return this.decoded.get(key);
  }

  /**
   * Say it. Resolves when finished, stopped, or at once when there is no sound.
   * `out`: an AudioNode to route through instead of the voice bus. `duck`: lower the music bus.
   */
  async say(word, kind = 'word', { rate = 1, gain = 1, out = null, duck = true, alone = true } = {}) {
    const ticket = (this.ticket = (this.ticket ?? 0) + 1);
    const buffer = await this.buffer(word, kind);
    if (!buffer || (alone && ticket !== this.ticket)) return false;
    if (alone) this.hush(false);
    const source = this.ctx.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.value = rate;
    const level = this.ctx.createGain();
    level.gain.value = gain;
    source.connect(level).connect(out ?? this.voice);
    if (duck) this.#duck(true);
    this.playing.add(source);
    // the timer covers a suspended audio context, where 'ended' never comes
    const ended = new Promise((r) => (source.onended = r));
    source.start();
    await Promise.race([ended, wait((buffer.duration / rate) * 1000 + 400)]);
    this.playing.delete(source);
    if (duck && !this.playing.size) this.#duck(false);
    return true;
  }

  hush(cancel = true) {
    if (cancel) this.ticket = (this.ticket ?? 0) + 1;
    for (const s of this.playing) { try { s.stop(); } catch { /* not started */ } }
    this.playing.clear();
  }

  #duck(on) {
    this.music.gain.setTargetAtTime(on ? 0.3 : 1, this.ctx.currentTime, on ? 0.03 : 0.25);
  }
}

/**
 * Start the engine. `game`: short name, keeps memories of prototypes apart. `base`: folder of
 * pack.json and the mp3 files. Everything the interface needs is on the returned object.
 */
export async function open({ game, base = './', now = Date.now, random = Math.random } = {}) {
  const memory = new Memory(game);
  const sound = new Sound(base);
  const [pack] = await Promise.all([
    fetch(`${base}pack.json`).then((r) => r.json()),
    memory.load(),
  ]);
  sound.file('words').catch(() => {});
  // the bigger files follow once the page is up
  setTimeout(() => ['simple', 'clips'].forEach((k) => sound.file(k).catch(() => {})), 1500);
  const session = new Session(pack.words, memory.states, {
    now, random,
    save: (id, st) => memory.save(id, st),
    log: (entry) => memory.log(entry),
  });
  session.meta = pack.meta;
  session.level = memory.settings.level ?? null;
  const setLevel = session.setLevel.bind(session);
  session.setLevel = (level) => { memory.set('level', level); setLevel(level); };
  /** Small settings of the interface itself (volume, reduced motion...), kept between visits. */
  session.setting = (name, value) => (value === undefined ? memory.settings[name] : memory.set(name, value));
  session.sound = sound;
  session.say = sound.say.bind(sound);
  /** Podcast lines to end a sitting with: today's words first, in the speakers' own voices. */
  session.payoff = (n = 3) => {
    const { right, met, wrong } = session.today;
    const ids = [...new Set([...right, ...met, ...wrong])];
    return ids.map((id) => session.byId.get(id)).filter((w) => w.clip).sort((a, b) => session.strength(b) - session.strength(a)).slice(0, n);
  };
  session.flush = () => memory.flush();
  addEventListener('visibilitychange', () => document.hidden && memory.flush());
  addEventListener('pagehide', () => memory.flush());
  window.prelexy = session; // for testing from the console
  return session;
}
