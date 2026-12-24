// The sound of stopped time (one held note, a room, a tail that never ends) and of the seconds
// in between. All synthesized, all on the engine's music bus, so it ducks under spoken Dutch.
export class Noise {
  constructor(sound) {
    this.sound = sound;
    this.on = false;
  }

  start() {
    if (this.on) return;
    this.on = true;
    const c = (this.c = this.sound.ctx);
    this.out = c.createGain();
    this.out.gain.value = 0.9;
    this.out.connect(this.sound.music);
    const len = c.sampleRate * 4;
    this.white = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
    const w = this.white.getChannelData(0);
    for (let i = 0; i < w.length; i++) w[i] = Math.random() * 2 - 1;
    const ir = c.createBuffer(2, len, c.sampleRate);
    for (let k = 0; k < 2; k++) { const d = ir.getChannelData(k); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6); }
    this.hall = c.createConvolver();
    this.hall.buffer = ir;
    const wet = c.createGain();
    wet.gain.value = 0.5;
    this.hall.connect(wet).connect(this.out);
    this.dry = c.createGain();
    this.dry.connect(this.out);
    this.dry.connect(this.hall);
    // the held note
    this.hold = c.createGain();
    this.hold.gain.value = 0;
    this.tone = c.createBiquadFilter();
    this.tone.type = 'lowpass';
    this.tone.frequency.value = 700;
    this.voices = [1, 1.003, 1.5, 2.005].map((k, i) => {
      const o = c.createOscillator();
      o.type = i === 2 ? 'sine' : 'triangle';
      o.frequency.value = 110 * k;
      const g = c.createGain();
      g.gain.value = [0.5, 0.5, 0.16, 0.12][i];
      o.connect(g).connect(this.tone);
      o.start();
      return { o, k };
    });
    const air = c.createBufferSource();
    air.buffer = this.white; air.loop = true;
    const band = c.createBiquadFilter();
    band.type = 'bandpass'; band.frequency.value = 420; band.Q.value = 0.7;
    const ag = c.createGain(); ag.gain.value = 0.05;
    air.connect(band).connect(ag).connect(this.hold);
    air.start();
    this.tone.connect(this.hold);
    this.hold.connect(this.out);
    this.hold.connect(this.hall);
  }

  /** Time stands still: the note swells out of the noise that was there. */
  freeze(act = 0, slide = true) {
    if (!this.on) return;
    const t = this.c.currentTime;
    const f = [110, 123.5, 98, 82.4, 87.3, 110][act] ?? 110;
    for (const { o, k } of this.voices) {
      if (slide) { o.frequency.cancelScheduledValues(t); o.frequency.setValueAtTime(f * k * 2.6, t); o.frequency.exponentialRampToValueAtTime(f * k, t + 0.9); }
      else o.frequency.setTargetAtTime(f * k, t, 0.3);
    }
    this.tone.frequency.cancelScheduledValues(t);
    this.tone.frequency.setValueAtTime(slide ? 3200 : 700, t);
    this.tone.frequency.exponentialRampToValueAtTime(520, t + 2.2);
    this.hold.gain.cancelScheduledValues(t);
    this.hold.gain.setTargetAtTime(0.17, t, 0.05);
    this.hold.gain.setTargetAtTime(0.085, t + 1.2, 1.4);
  }

  thaw() {
    if (this.on) { this.hold.gain.cancelScheduledValues(this.c.currentTime); this.hold.gain.setTargetAtTime(0, this.c.currentTime, 0.06); }
  }

  // building blocks
  #env(peak, attack, decay, at = 0) {
    const g = this.c.createGain();
    const t = this.c.currentTime + at;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
    g.connect(this.dry);
    return g;
  }

  hiss(peak, decay, { type = 'bandpass', from = 1200, to = from, q = 1, at = 0, attack = 0.004 } = {}) {
    if (!this.on) return;
    const t = this.c.currentTime + at;
    const s = this.c.createBufferSource();
    s.buffer = this.white; s.loop = true;
    const f = this.c.createBiquadFilter();
    f.type = type; f.Q.value = q;
    f.frequency.setValueAtTime(from, t);
    f.frequency.exponentialRampToValueAtTime(to, t + attack + decay);
    s.connect(f).connect(this.#env(peak, attack, decay, at));
    s.start(t, Math.random()); s.stop(t + attack + decay + 0.05);
  }

  tune(peak, decay, { type = 'sine', from = 440, to = from, at = 0, attack = 0.004, wobble = 0, rate = 20 } = {}) {
    if (!this.on) return;
    const t = this.c.currentTime + at;
    const o = this.c.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(from, t);
    o.frequency.exponentialRampToValueAtTime(to, t + attack + decay);
    if (wobble) {
      const l = this.c.createOscillator(), g = this.c.createGain();
      l.frequency.setValueAtTime(rate, t); l.frequency.linearRampToValueAtTime(rate * 0.5, t + decay); g.gain.value = wobble;
      l.connect(g).connect(o.frequency); l.start(t); l.stop(t + attack + decay);
    }
    o.connect(this.#env(peak, attack, decay, at));
    o.start(t); o.stop(t + attack + decay + 0.05);
  }

  thud(p = 0.8) { this.tune(p, 0.22, { from: 130, to: 42 }); this.hiss(p * 0.4, 0.07, { type: 'lowpass', from: 900, to: 200 }); }
  slap(p = 0.5) { this.hiss(p, 0.08, { from: 1500, to: 500, q: 0.6 }); this.tune(p * 0.5, 0.09, { from: 320, to: 120 }); }
  glass(n = 6, p = 0.12) { for (let i = 0; i < n; i++) this.tune(p, 0.25 + Math.random() * 0.4, { from: 1800 + Math.random() * 3600, at: i * 0.035 * Math.random() * 3 }); this.hiss(p, 0.18, { type: 'highpass', from: 5000 }); }
  boing() { this.tune(0.35, 0.8, { type: 'triangle', from: 150, to: 320, wobble: 90, rate: 26 }); }
  crash() { this.hiss(0.8, 0.5, { type: 'lowpass', from: 4200, to: 180 }); this.thud(0.9); for (let i = 0; i < 7; i++) this.tune(0.13, 0.08, { type: 'triangle', from: 260 + Math.random() * 500, at: 0.05 + Math.random() * 0.4 }); }
  splash() { this.hiss(0.4, 0.6, { from: 900, to: 2600, q: 0.8, attack: 0.05 }); for (let i = 0; i < 8; i++) this.tune(0.09, 0.06, { from: 500 + Math.random() * 900, to: 1200 + Math.random() * 900, at: 0.1 + Math.random() * 0.6 }); }
  whoosh(d = 0.5) { this.hiss(0.28, d, { from: 300, to: 1700, q: 1.6, attack: d * 0.4 }); }
  snip() { this.hiss(0.35, 0.035, { type: 'highpass', from: 4200 }); this.tune(0.2, 0.05, { type: 'square', from: 2400, to: 900, at: 0.02 }); }
  twang() { this.tune(0.3, 0.7, { type: 'sawtooth', from: 330, to: 70, wobble: 40, rate: 34 }); }
  zap(d = 0.9) { for (let i = 0; i < 9; i++) this.hiss(0.24, 0.06, { type: 'highpass', from: 2200 + Math.random() * 2500, at: (i / 9) * d }); this.tune(0.16, d, { type: 'sawtooth', from: 100, to: 104, wobble: 60, rate: 50 }); }
  pop() { this.hiss(0.9, 0.14, { type: 'lowpass', from: 6000, to: 300 }); this.tune(0.35, 1.1, { type: 'sawtooth', from: 380, to: 28 }); }
  scrape(d = 0.8) { this.hiss(0.16, d, { from: 700, to: 2100, q: 3, attack: d * 0.3 }); }
  bong() { [196, 392.7, 523, 811, 1240].forEach((f, i) => this.tune(0.34 / (i + 1), 2.2 / (1 + i * 0.35), { from: f })); }
  clank() { [310, 497, 741, 1180].forEach((f, i) => this.tune(0.2 / (i + 1), 0.35, { type: 'triangle', from: f })); this.thud(0.4); }
  crunch() { for (let i = 0; i < 5; i++) this.hiss(0.3, 0.05, { type: 'lowpass', from: 1500 - i * 150, at: i * 0.07 }); }
  toot() { this.tune(0.13, 0.9, { type: 'sawtooth', from: 415, to: 260, attack: 0.05, wobble: 8, rate: 7 }); }
  meow() { this.tune(0.12, 0.35, { type: 'triangle', from: 520, to: 380, attack: 0.08 }); }
  tick(n = 0) { this.hiss(0.22, 0.025, { from: 2600 + n * 500, q: 5 }); this.tune(0.12, 0.05, { type: 'square', from: 900 + n * 170, to: 500 }); }
  pin() { this.hiss(0.25, 0.03, { from: 3200, q: 2 }); this.tune(0.22, 0.08, { from: 240, to: 110 }); }
  lift() { this.tune(0.07, 0.07, { type: 'triangle', from: 500, to: 820 }); }
  lock(n) { this.tune(0.24, 0.9, { type: 'triangle', from: [293.7, 370, 440][n] }); this.tune(0.1, 1.2, { from: [587, 740, 880][n] }); this.pin(); }
  refuse() { this.tune(0.3, 0.42, { type: 'sawtooth', from: 170, to: 60, wobble: 25, rate: 18 }); this.hiss(0.2, 0.3, { from: 1500, to: 250, q: 2 }); this.thud(0.5); }
}

/** What is heard when time passes these points, running forwards. */
export const EVENTS = [
  [-2.12, (n) => n.snip()], [-2.02, (n) => n.twang()], [-1.6, (n) => n.whoosh(0.6)], [-0.95, (n) => n.glass(3)], [-0.84, (n) => { n.thud(1); n.boing(); }], [-0.78, (n) => n.splash()],
  [-0.55, (n) => n.crash()], [0.0, (n) => n.slap(0.6)], [0.2, (n) => n.slap(0.35)], [0.35, (n) => n.whoosh(0.3)], [0.5, (n) => n.slap(0.3)], [0.9, (n) => { n.clank(); n.glass(9, 0.1); }],
  [0.97, (n) => { n.slap(0.5); n.zap(1.25); }], [1.35, (n) => n.tune(0.2, 0.2, { from: 1300 })], [1.45, (n) => n.scrape(0.9)], [2.25, (n) => n.pop()], [2.62, (n) => n.whoosh(0.4)], [2.78, (n) => n.thud(0.9)],
  [3.06, (n) => n.meow()], [3.15, (n) => n.scrape(0.25)], [3.38, (n) => { n.clank(); n.slap(0.4); }], [3.6, (n) => n.bong()], [4.12, (n) => n.crunch()], [4.4, (n) => n.crunch()], [4.55, (n) => { n.tick(); n.clank(); }], [5.3, (n) => n.toot()],
];
