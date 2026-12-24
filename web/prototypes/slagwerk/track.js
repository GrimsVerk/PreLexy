// The track: which instruments are in, what they play, and the melody made of answered words.
import { riser, room, sounds } from './synth.js';

export const LANES = ['kick', 'clap', 'hat', 'bass', 'stab', 'ride', 'arp'];
const CHORDS = [
  { root: 0, tones: [0, 3, 7] },
  { root: -4, tones: [8, 0, 3] },
  { root: 3, tones: [3, 7, 10] },
  { root: -2, tones: [10, 2, 5] },
];
const PENTA = [0, 3, 5, 7, 10];
// where the melody's notes go, in the order they are earned: a riff that already works at five notes
const SLOTS = [0, 6, 12, 16, 22, 28, 3, 19, 10, 26, 14, 30];
export const LOW = -5;
export const HIGH = 15;

const HALF = {
  kick: [[0], [0, 10], [0, 7, 10]],
  clap: [[8], [8], [8, 15]],
  hat: [[0, 2, 4, 6, 8, 10, 12, 14], [0, 3, 6, 8, 11, 14], [2, 4, 6, 10, 12, 14, 15]],
  bass: [[0, 3, 11], [0, 6, 11, 14], [2, 3, 8, 11]],
  stab: [[4, 12], [6, 14], [4, 7, 12]],
  ride: [[4, 12], [2, 10], [4, 12, 14]],
  arp: [[0, 4, 6, 10, 12], [2, 5, 8, 11, 14], [0, 3, 6, 9, 12]],
};
const FULL = {
  kick: [[0, 4, 8, 12]],
  clap: [[4, 12], [4, 12, 15], [4, 11, 12]],
  hat: [[2, 6, 10, 14], [2, 6, 7, 10, 14, 15], [2, 3, 6, 10, 11, 14]],
  bass: [[2, 6, 10, 14], [2, 3, 6, 10, 11, 14], [2, 6, 7, 10, 14, 15]],
  stab: [[0, 3, 6, 11], [0, 3, 6, 9, 12], [0, 6, 7, 11, 14]],
  ride: [[0, 4, 8, 12], [2, 6, 10, 14], [0, 2, 4, 6, 8, 10, 12, 14]],
  arp: [[0, 1, 3, 4, 6, 7, 9, 10, 12, 13, 15], [0, 2, 3, 5, 6, 8, 10, 11, 13, 14], [0, 1, 2, 4, 5, 6, 8, 9, 10, 12, 13, 14]],
};
const FILL = [0, 4, 8, 11, 12, 14];

const LEVEL = 0.5;
const DUCKED = 0.11; // about 13 dB down: the voice always sits on top

const hash = (text) => [...text].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0, 2166136261);

export class Track {
  constructor(ctx, out) {
    this.ctx = ctx;
    this.s = sounds(ctx);
    const gain = (value, to) => {
      const g = ctx.createGain();
      g.gain.value = value;
      g.connect(to);
      return g;
    };
    this.out = gain(LEVEL, out);
    const glue = ctx.createDynamicsCompressor();
    glue.threshold.value = -14;
    glue.ratio.value = 5;
    glue.attack.value = 0.004;
    glue.release.value = 0.09;
    glue.connect(this.out);
    this.fx = gain(0.9, this.out); // pads and hits: not pumped, not hidden
    this.drums = gain(0.9, glue);
    this.synths = gain(1, glue); // dips under every kick
    this.echo = ctx.createConvolver();
    this.echo.buffer = room(ctx);
    this.echo.connect(gain(0.5, glue));
    this.wash = gain(0.35, this.echo);
    this.synths.connect(this.wash);
    this.reset(1);
  }

  /** A new piece. `seed` picks its rhythms, so no two sittings sound alike. */
  reset(seed) {
    this.seed = seed;
    this.style = Object.fromEntries(LANES.map((l, i) => [l, (seed >> (i * 2)) % 3]));
    this.mode = 'tick';
    this.half = true;
    this.hush = false; // leave room for a voice: drums only
    this.lanes = Object.fromEntries(LANES.map((l) => [l, 'line'])); // 'line' not earned, 'on', 'grey'
    this.notes = []; // {step, pitch, long, word, pos}
    this.build = null;
    this.onhit = () => {};
  }

  steps(lane, bar = 0) {
    const sets = this.half ? HALF[lane] : FULL[lane];
    if (lane === 'kick' && !this.half && bar % 4 === 3) return FILL;
    return sets[this.style[lane] % sets.length];
  }

  /** One more instrument, or a silenced one back. Returns the lane that changed. */
  earn() {
    const lane = LANES.find((l) => this.lanes[l] === 'grey') ?? LANES.find((l) => this.lanes[l] === 'line');
    if (lane) this.lanes[lane] = 'on';
    return lane;
  }

  lose() {
    const lane = [...LANES].reverse().find((l) => this.lanes[l] === 'on');
    if (lane) this.lanes[lane] = 'grey';
    return lane;
  }

  /** The melody grows by one note per answered word; the word itself decides the pitch. */
  add(word, long) {
    const n = this.notes.length;
    const lap = Math.floor(n / SLOTS.length); // bars 1-2, then 3-4, then harmonies on top
    const step = SLOTS[n % SLOTS.length] + (lap % 2) * 32;
    const chord = CHORDS[Math.floor(step / 16)];
    const near = this.notes.filter((o) => Math.abs(o.step - step) <= 8);
    const h = hash(word.id + this.seed);
    let best = 0;
    let score = -Infinity;
    for (let p = LOW; p <= HIGH; p++) {
      const tone = ((p % 12) + 12) % 12;
      if (!PENTA.includes(tone)) continue;
      let value = ((h >>> (p + 5)) % 7) * 0.9 - Math.abs(p - 6) * 0.12;
      if (chord.tones.includes(tone)) value += step % 8 === 0 ? 5 : 2;
      for (const o of near) {
        const leap = Math.abs(o.pitch - p);
        value += o.step === step ? (leap >= 3 && leap <= 9 ? 3 : -9) : leap === 0 ? -1.5 : leap <= 5 ? 1.6 : -leap * 0.3;
      }
      if (value > score) { score = value; best = p; }
    }
    const note = { step, pitch: best, long, word };
    this.notes.push(note);
    return note;
  }

  /** Notes that sound on a step; until bars 3-4 have their own, they echo bars 1-2. */
  at(step) {
    const s = step % 64;
    const own = this.notes.filter((n) => n.step === s);
    return own.length || s < 32 ? own : this.notes.filter((n) => n.step === s - 32);
  }

  hit(buffer, time, { gain = 1, rate = 1, length = null, bus = this.drums } = {}) {
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    src.playbackRate.value = rate;
    const g = this.ctx.createGain();
    g.gain.value = gain;
    src.connect(g).connect(bus);
    const at = Math.max(time, this.ctx.currentTime);
    src.start(at);
    if (length) {
      g.gain.setValueAtTime(gain, at + length);
      g.gain.exponentialRampToValueAtTime(0.0001, at + length + 0.03);
      src.stop(at + length + 0.04);
    }
    return src;
  }

  pump(time, depth, length) {
    const g = this.synths.gain;
    g.setValueAtTime(depth, time);
    g.linearRampToValueAtTime(1, time + length);
  }

  /** Lower the music while Dutch is spoken. */
  duck(from, to) {
    const g = this.out.gain;
    g.setTargetAtTime(DUCKED, Math.max(0, from - 0.02), 0.02);
    g.setTargetAtTime(LEVEL, to, 0.06);
  }

  chord(time, seconds, bar, gain = 0.05) {
    const { ctx } = this;
    const { root, tones } = CHORDS[bar % 4];
    const low = ctx.createBiquadFilter();
    low.type = 'lowpass';
    low.frequency.setValueAtTime(500, time);
    low.frequency.linearRampToValueAtTime(1500, time + seconds * 0.6);
    low.frequency.linearRampToValueAtTime(600, time + seconds * 1.2);
    const amp = ctx.createGain();
    amp.gain.setValueAtTime(0, time);
    amp.gain.linearRampToValueAtTime(gain, time + seconds * 0.3);
    amp.gain.setValueAtTime(gain, time + seconds * 0.9);
    amp.gain.linearRampToValueAtTime(0, time + seconds * 1.35);
    low.connect(amp);
    amp.connect(this.synths);
    amp.connect(this.echo);
    for (const st of [root - 12, ...tones, tones[0] + 12])
      for (const cents of [-7, 6]) {
        const o = ctx.createOscillator();
        o.type = 'sawtooth';
        o.frequency.value = 196 * 2 ** (st / 12);
        o.detune.value = cents;
        o.connect(low);
        o.start(time);
        o.stop(time + seconds * 1.4);
      }
  }

  lead(note, time, sixteenth, gain) {
    this.hit(this.s.lead, time, { rate: 2 ** (note.pitch / 12), gain, length: sixteenth * (note.long ? 3 : 1.6), bus: this.synths });
  }

  startBuild(step, time, bars, sixteenth) {
    this.mode = 'build';
    this.build = { step, length: bars * 16 };
    this.hit(riser(this.ctx, bars * 16 * sixteenth), time, { gain: 0.5, bus: this.fx });
  }

  /** Write one 16th note. */
  play(step, time, sixteenth) {
    const { s, mode } = this;
    const k = step % 16;
    const bar = Math.floor(step / 16) % 4;
    if (mode === 'off') return;
    if (mode === 'tick') {
      if (k % 4 === 0) { this.hit(k ? s.tick : s.tock, time, { gain: 0.7, bus: this.fx }); this.onhit('tick', k, time); }
      return;
    }
    if (mode === 'break' || mode === 'outro') {
      if (k === 0) this.chord(time, sixteenth * 16, bar, mode === 'outro' ? 0.06 : 0.075);
      if (mode === 'outro') {
        for (const n of this.at(step)) { this.lead(n, time, sixteenth, 0.22); this.onhit('note', n, time); }
        if (k === 0) { this.hit(s.kickSoft, time, { gain: 0.55 }); this.onhit('kick', k, time); }
        if (k === 8) { this.hit(s.clap, time, { gain: 0.22 }); this.onhit('clap', k, time); }
        if (k % 4 === 2) { this.hit(s.hat, time, { gain: 0.16 }); this.onhit('hat', k, time); }
      }
      return;
    }
    if (mode === 'build') {
      const p = (step - this.build.step) / this.build.length;
      const every = p < 0.25 ? 4 : p < 0.5 ? 2 : 1;
      if (k % every === 0) this.hit(s.snare, time, { gain: 0.16 + p * 0.4, rate: 1 + p * 0.7 });
      if (p >= 0.75) this.hit(s.snare, time + sixteenth / 2, { gain: 0.14 + p * 0.3, rate: 1.1 + p * 0.7 });
      if (p < 0.5 && k % 4 === 0) this.hit(s.kickHard, time, { gain: 0.5 });
      return;
    }
    this.groove(step, k, bar, time, sixteenth, mode === 'show');
  }

  groove(step, k, bar, time, sixteenth, show) {
    const { s, half } = this;
    const on = (l) => (this.lanes[l] === 'on' || (show && ['kick', 'clap', 'hat', 'bass'].includes(l))) && this.steps(l, bar).includes(k);
    const root = CHORDS[bar].root;
    const quiet = this.hush;
    if (this.lanes.hat !== 'on' && !show && k % 4 === 0) this.hit(k ? s.tick : s.tock, time, { gain: 0.35, bus: this.fx });
    if (k % 4 === 0) this.onhit('tick', k, time);
    if (on('kick')) {
      const late = k > 8 && k % 4;
      if (half) this.hit(s.kickHard, time, { gain: 0.92 });
      else this.hit(s.kickGabber, time, { gain: late ? 0.72 : 0.92, rate: 2 ** ((show ? root : 0) / 24), length: Math.min(0.4, sixteenth * (late ? 1.6 : 3.7)) });
      this.pump(time, half ? 0.45 : 0.22, sixteenth * 2.6);
      this.onhit('kick', k, time);
    }
    if (on('clap')) { this.hit(s.clap, time, { gain: 0.6 }); this.onhit('clap', k, time); }
    if (on('hat')) { this.hit(k % 4 === 2 ? s.open : s.hat, time, { gain: quiet ? 0.2 : 0.34 }); this.onhit('hat', k, time); }
    if (on('ride')) { this.hit(s.ride, time, { gain: quiet ? 0.12 : 0.24 }); this.onhit('ride', k, time); }
    if (on('bass')) { this.hit(s.bass, time, { gain: quiet ? 0.32 : 0.55, rate: 2 ** (root / 12), length: sixteenth * 1.5, bus: this.synths }); this.onhit('bass', k, time); }
    if (quiet) return;
    if (on('stab')) { this.hit(s.hoover, time, { gain: 0.34, rate: 2 ** (root / 12), length: sixteenth * 1.7, bus: this.synths }); this.onhit('stab', k, time); }
    if (on('arp')) {
      const tones = CHORDS[bar].tones;
      this.hit(s.pluck, time, { gain: 0.26, rate: 2 ** ((tones[k % 3] + (k % 2) * 12) / 12), bus: this.synths });
      this.onhit('arp', k, time);
    }
    for (const n of this.at(step)) { this.lead(n, time, sixteenth, show ? 0.5 : 0.4); this.onhit('note', n, time); }
  }

  // ---- hits from the player's hand

  touch(pad, time) { this.hit(this.s.block, time, { gain: 0.45, rate: [1, 1.189, 1.498, 1.782][pad], bus: this.fx }); }

  right(note, time) {
    this.hit(this.s.kickHard, time, { gain: 0.5, bus: this.fx });
    this.hit(this.s.lead, time, { gain: 0.42, rate: 2 ** (note.pitch / 12), length: 0.22, bus: this.fx });
    this.hit(this.s.crash, time, { gain: 0.12, bus: this.fx });
  }

  wrong(time) { this.hit(this.s.fall, time, { gain: 0.5, bus: this.fx }); }

  drop(time) {
    this.hit(this.s.boom, time, { gain: 0.6, bus: this.fx });
    this.hit(this.s.crash, time, { gain: 0.4, bus: this.fx });
  }
}

/** Dutch, placed exactly on the grid: whole words, and chopped fills after the answer. */
export class Voice {
  constructor(sound, track) {
    this.sound = sound;
    this.track = track;
    this.playing = new Set();
    this.onsets = new WeakMap();
  }

  /** Where the voice really begins, so the first sound falls on the beat and not after it. */
  onset(buffer) {
    if (!this.onsets.has(buffer)) {
      const d = buffer.getChannelData(0);
      let i = 0;
      while (i < d.length && Math.abs(d[i]) < 0.02) i += 32;
      this.onsets.set(buffer, Math.max(0, i / buffer.sampleRate - 0.012) % buffer.duration);
    }
    return this.onsets.get(buffer);
  }

  #start(buffer, time, { from = 0, length = null, rate = 1, gain = 1 } = {}) {
    const { ctx, voice } = this.sound;
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.playbackRate.value = rate;
    const g = ctx.createGain();
    g.gain.value = gain;
    src.connect(g).connect(voice);
    const at = Math.max(time, ctx.currentTime);
    const offset = this.onset(buffer) + from;
    src.start(at, offset);
    const seconds = (length ?? buffer.duration - offset) / rate;
    if (length) {
      g.gain.setValueAtTime(gain, at + seconds - 0.008);
      g.gain.linearRampToValueAtTime(0, at + seconds);
      src.stop(at + seconds + 0.01);
    }
    this.playing.add(src);
    src.onended = () => this.playing.delete(src);
    return at + seconds;
  }

  /** Returns the time it ends (or `time` when there is no sound for it). */
  async say(word, time, kind = 'word') {
    const buffer = await this.sound.buffer(word, kind);
    if (!buffer) return time;
    const end = this.#start(buffer, time);
    this.track.duck(time, end);
    return end;
  }

  /** Reward fill: the first sound stutters in 16ths, then the whole word lands, clear, on the beat. */
  async chop(word, beat, sixteenth, tight) {
    const buffer = await this.sound.buffer(word, 'word');
    if (!buffer) return beat;
    const slice = Math.min(0.14, buffer.duration / 3);
    const cuts = tight ? [[0, 1], [1, 1], [2, 1.12], [2.5, 1.26], [3, 1.33], [3.5, 1.5]] : [[0, 1], [2, 1]];
    for (const [at, rate] of cuts) this.#start(buffer, beat + at * sixteenth, { length: Math.min(slice, sixteenth * (tight && at >= 2 ? 0.48 : 0.95) * rate), rate, gain: 0.7 });
    const end = this.#start(buffer, beat + 4 * sixteenth);
    this.track.duck(beat + 4 * sixteenth, end);
    return end;
  }

  /** A word as a short vocal stab, for build-ups and jamming with words already earned. */
  async stab(word, time, seconds = null) {
    const buffer = await this.sound.buffer(word, 'word');
    if (!buffer) return time;
    return this.#start(buffer, time, { length: seconds && Math.min(seconds, buffer.duration - this.onset(buffer)), gain: 0.85 });
  }

  hush() {
    for (const s of this.playing) { try { s.stop(); } catch { /* not started yet */ } }
    this.playing.clear();
  }

  /** Loudness in `n` steps: the only picture a listening question gives. */
  async shape(word, n = 28) {
    const buffer = await this.sound.buffer(word, 'word');
    if (!buffer) return null;
    const d = buffer.getChannelData(0);
    const from = Math.floor(this.onset(buffer) * buffer.sampleRate);
    const size = Math.floor((d.length - from) / n);
    const peaks = Array.from({ length: n }, (_, i) => {
      let top = 0;
      for (let j = from + i * size; j < from + (i + 1) * size; j += 4) top = Math.max(top, Math.abs(d[j]));
      return top;
    });
    const most = Math.max(...peaks) || 1;
    return peaks.map((p) => p / most);
  }
}
