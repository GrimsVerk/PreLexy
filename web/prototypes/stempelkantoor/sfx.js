// Every sound of the office, made on the spot. All of it goes to the engine's music bus, so it dips under the Dutch.
export class Sfx {
  constructor(sound) { this.sound = sound; this.step = 0; }
  get on() { return this.sound.context?.state === 'running'; }
  get t() { return this.sound.ctx.currentTime; }

  #noise(len) {
    const { ctx } = this.sound;
    if (!this.hiss) {
      this.hiss = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
      const d = this.hiss.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    const s = ctx.createBufferSource();
    s.buffer = this.hiss; s.loop = true;
    s.start(this.t, Math.random()); s.stop(this.t + len + 2);
    return s;
  }
  #env(peak, attack, decay, at = this.t) {
    const g = this.sound.ctx.createGain();
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(peak, at + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, at + attack + decay);
    g.connect(this.sound.music);
    return g;
  }
  #tone(freq, peak, decay, { type = 'sine', at = this.t, to = null, attack = 0.003 } = {}) {
    const o = this.sound.ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(freq, at);
    if (to) o.frequency.exponentialRampToValueAtTime(to, at + decay * 0.6);
    o.connect(this.#env(peak, attack, decay, at));
    o.start(at); o.stop(at + decay + 0.1);
  }
  #swish(from, to, len, peak, q = 1.2, at = this.t) {
    const f = this.sound.ctx.createBiquadFilter();
    f.type = 'bandpass'; f.Q.value = q;
    f.frequency.setValueAtTime(from, at); f.frequency.exponentialRampToValueAtTime(to, at + len);
    this.#noise(len + 0.2).connect(f).connect(this.#env(peak, len * 0.3, len * 0.8, at));
  }

  slide() { if (this.on) { this.#swish(900, 3200, 0.24, 0.22); this.#tone(90, 0.12, 0.08, { at: this.t + 0.2 }); } }
  away() { if (this.on) this.#swish(3000, 700, 0.22, 0.16); }
  rip() {
    if (!this.on) return;
    for (let i = 0; i < 11; i++) this.#swish(2200 + i * 260, 3400 + i * 300, 0.03, 0.2 + Math.random() * 0.2, 2, this.t + i * 0.021);
  }
  pencil() { if (this.on) for (let i = 0; i < 4; i++) this.#swish(2600 + (i % 2) * 900, 3600 - (i % 2) * 900, 0.07, 0.13, 3, this.t + i * 0.075); }
  lick() { if (this.on) { this.#tone(420, 0.12, 0.07, { to: 900 }); this.#swish(600, 1500, 0.06, 0.2, 1, this.t + 0.05); } }
  lift() { if (this.on) { this.#tone(240, 0.07, 0.08, { to: 420 }); this.#swish(500, 1600, 0.08, 0.06); } }
  /** The thump. `weight` 0-1: how long the stamp was held. */
  thump(weight = 0.5) {
    if (!this.on) return;
    this.#tone(150 - weight * 30, 0.9, 0.2 + weight * 0.12, { to: 42 });
    this.#tone(310, 0.25, 0.05, { type: 'triangle', to: 120 });
    this.#swish(1800, 300, 0.05, 0.6, 0.7);
    this.#swish(5200, 3000, 0.05, 0.05, 1, this.t + 0.1); // ink letting go
    this.#tone(1240, 0.02, 0.12, { at: this.t + 0.05 }); // a paperclip jumps
  }
  /** Counter bell and the next chord of the office tune: right. */
  right() {
    if (!this.on) return;
    const at = this.t + 0.09;
    this.#tone(2093, 0.16, 1.1, { at }); this.#tone(5588, 0.05, 0.5, { at }); this.#tone(3140, 0.04, 0.7, { at });
    this.#chord(CHORDS[this.step++ % CHORDS.length], at + 0.1, 0.055);
  }
  wrong() {
    if (!this.on) return;
    const at = this.t + 0.12;
    this.#tone(156, 0.16, 0.26, { type: 'sawtooth', at }); this.#tone(147, 0.16, 0.26, { type: 'sawtooth', at });
    this.#tone(117, 0.18, 0.5, { type: 'sawtooth', at: at + 0.24 }); this.#tone(110, 0.18, 0.5, { type: 'sawtooth', at: at + 0.24 });
  }
  /** Loudspeaker chime before an announcement. */
  chime() { if (this.on) [784, 659, 523].forEach((f, i) => { this.#tone(f, 0.16, 0.8, { at: this.t + i * 0.24 }); this.#tone(f * 2, 0.04, 0.5, { at: this.t + i * 0.24 }); }); }
  shutter(len = 0.6) { if (this.on) for (let i = 0; i < 12; i++) this.#swish(500 + Math.random() * 500, 300, 0.03, 0.22, 2, this.t + (i / 12) * len); }
  tick() { if (this.on) this.#tone(1900, 0.05, 0.03, { type: 'square' }); }
  clunk() { if (this.on) { this.#tone(210, 0.4, 0.07, { to: 90 }); this.#swish(2400, 800, 0.03, 0.3); } }

  #chord(notes, at, peak) {
    for (const n of notes) {
      const f = 440 * 2 ** ((n - 69) / 12);
      this.#tone(f, peak, 1.1, { at, attack: 0.008 }); this.#tone(f * 2, peak * 0.25, 0.4, { at, type: 'triangle' });
    }
  }
  /** Lobby music, for breaks only. The tune the player has been stamping all day. */
  muzak(play) {
    clearInterval(this.loop);
    if (!play || !this.on) return;
    const beat = 60 / 132 / 2;
    let at = this.t + 0.1, i = 0;
    const lead = [76, 0, 74, 72, 0, 0, 71, 0, 72, 0, 0, 69, 0, 67, 0, 0, 74, 0, 72, 71, 0, 0, 69, 0, 71, 0, 0, 67, 0, 0, 0, 0];
    this.loop = setInterval(() => {
      if (!this.on || document.hidden) { at = this.t + 0.1; return; }
      while (at < this.t + 0.4) {
        const bar = Math.floor(i / 8) % CHORDS.length, s = i % 8, chord = CHORDS[bar];
        if (s === 0 || s === 3 || s === 6) this.#chord(chord, at, 0.022);
        if (s === 0 || s === 4) this.#tone(440 * 2 ** ((chord[0] - 24 + (s ? 7 : 0) - 69) / 12), 0.1, 0.3, { at, type: 'triangle' });
        if (s % 2) this.#swish(7000, 8000, 0.03, 0.025, 1, at);
        const n = lead[i % 32];
        if (n) this.#tone(440 * 2 ** ((n - 69) / 12), 0.04, 0.35, { at, attack: 0.02 });
        at += beat; i++;
      }
    }, 120);
  }
}
const CHORDS = [[60, 64, 67, 71], [57, 60, 64, 67], [62, 65, 69, 72], [55, 59, 62, 65], [64, 67, 71, 74], [57, 61, 64, 67], [62, 65, 69, 74], [55, 59, 65, 69]];
