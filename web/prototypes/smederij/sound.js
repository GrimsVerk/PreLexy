// Everything that rings, hisses or cracks. No recordings: struck metal is a handful of
// out-of-tune sine waves dying at different speeds, and long words ring lower than short ones.
export class Forge {
  constructor(sound) { this.sound = sound; }

  #ready(loud = 1) {
    this.loud = loud;
    if (this.bus) return true;
    const ctx = this.sound.ctx;
    this.ctx = ctx;
    this.bus = ctx.createGain(); this.bus.gain.value = 0.42;
    const limit = ctx.createDynamicsCompressor(); limit.threshold.value = -9; limit.ratio.value = 8; limit.attack.value = 0.002; limit.release.value = 0.2;
    this.bus.connect(limit).connect(this.sound.music);
    const len = ctx.sampleRate * 2.6, ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); let low = 0; for (let i = 0; i < len; i++) { low += ((Math.random() * 2 - 1) - low) * (0.5 - 0.42 * (i / len)); d[i] = low * (1 - i / len) ** 2.6; } }
    const hall = ctx.createConvolver(); hall.buffer = ir;
    this.wet = ctx.createGain(); this.wet.gain.value = 0.55; this.wet.connect(hall); hall.connect(this.bus);
    this.noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const n = this.noise.getChannelData(0); for (let i = 0; i < n.length; i++) n[i] = Math.random() * 2 - 1;
    return true;
  }

  #tone(f, t, peak, decay, { type = 'sine', to = null, attack = 0.002 } = {}) {
    const o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + decay);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak * this.loud, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + decay);
    o.connect(g); g.connect(this.bus); g.connect(this.wet); o.start(t); o.stop(t + decay + 0.05);
  }
  #hiss(t, dur, peak, { from = 3000, to = 800, q = 0.8, type = 'bandpass', attack = 0.01 } = {}) {
    const s = this.ctx.createBufferSource(), f = this.ctx.createBiquadFilter(), g = this.ctx.createGain();
    s.buffer = this.noise; s.loop = true; f.type = type; f.Q.value = q;
    f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(to, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak * this.loud, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f).connect(g); g.connect(this.bus); g.connect(this.wet); s.start(t, Math.random()); s.stop(t + dur + 0.05);
  }
  get now() { return this.ctx.currentTime + 0.005; }

  static pitch(letters) { return Math.max(44, 415 * 2 ** (-(letters - 2) / 8.5)); }

  /** The weld: a blow, then a bell as deep as the word is long. */
  gong(letters, power = 1) {
    if (!this.#ready(1.25)) return;
    const t = this.now, f = Forge.pitch(letters), long = 1.4 + letters * 0.09;
    this.#tone(150, t, 0.9 * power, 0.16, { to: 42 });
    this.#hiss(t, 0.09, 0.5 * power, { from: 5200, to: 1500 });
    [[1, 0.5, 1], [1.004, 0.3, 0.95], [2.01, 0.28, 0.7], [2.76, 0.2, 0.5], [4.07, 0.13, 0.34], [5.42, 0.11, 0.24], [8.2, 0.05, 0.13]]
      .forEach(([m, a, d]) => this.#tone(f * m, t, a * power, long * d));
    if (letters > 18) this.#tone(f / 2 < 34 ? f : f / 2, t, 0.6, long * 1.2, { attack: 0.05 });
  }
  /** Wrong alloy: dead iron, then something splitting. */
  clunk() {
    if (!this.#ready(4.5)) return;
    const t = this.now;
    this.#tone(118, t, 0.7, 0.2, { type: 'triangle', to: 58 }); this.#tone(171, t, 0.3, 0.12, { type: 'square', to: 90 });
    for (let i = 0; i < 7; i++) this.#hiss(t + 0.07 + i * 0.045 + Math.random() * 0.02, 0.028, 0.45 - i * 0.045, { from: 2400 - i * 200, to: 900, q: 2.5 });
  }
  /** A real word, but not the one ordered. */
  surprise() {
    if (!this.#ready(2)) return;
    const t = this.now;
    [392, 523, 494].forEach((f, i) => { this.#tone(f, t + i * 0.13, 0.28, 0.7); this.#tone(f * 2.76, t + i * 0.13, 0.08, 0.3); });
  }
  quench() {
    if (!this.#ready(1.7)) return;
    const t = this.now;
    this.#hiss(t, 1.5, 0.75, { from: 7000, to: 700, q: 0.4, attack: 0.03 }); this.#hiss(t + 0.05, 0.8, 0.3, { from: 900, to: 300, q: 3 });
  }
  pour() { if (this.#ready(5)) this.#hiss(this.now, 0.7, 0.3, { from: 380, to: 1500, q: 1.2, attack: 0.12 }); }
  tick(up = 0) { if (this.#ready(7)) { const t = this.now; this.#tone(900 * 2 ** (up / 12), t, 0.12, 0.14); this.#tone(2480 * 2 ** (up / 12), t, 0.05, 0.07); } }
  touch() { if (this.#ready(9)) this.#tone(210, this.now, 0.12, 0.12, { to: 300 }); }
  crack() { if (!this.#ready(4)) return; const t = this.now; for (let i = 0; i < 5; i++) this.#hiss(t + i * 0.06, 0.03, 0.4, { from: 3600, to: 1200, q: 2 }); this.#tone(260, t, 0.3, 0.6); this.#tone(717, t, 0.14, 0.4); }
}
