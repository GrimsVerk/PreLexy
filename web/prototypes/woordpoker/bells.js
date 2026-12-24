// Porcelain, breaking glaze, a carillon and a sleepy double bass. All synthesized, all on the music bus.
const semi = (n) => 2 ** (n / 12);
const D = 293.66;
const LADDER = [0, 3, 5, 7, 10, 12, 15, 17, 19, 22, 24, 27, 29];

export class Bells {
  constructor(sound) {
    this.sound = sound;
    this.tempo = 60 / 72;
    this.hush = 1;
  }

  get ctx() { return this.sound.ctx; }

  #out(gain, at, pan = 0) {
    this.sound.ctx; // makes the busses
    const g = this.ctx.createGain();
    g.gain.value = gain;
    const p = this.ctx.createStereoPanner?.();
    if (p) { p.pan.value = Math.max(-1, Math.min(1, pan)); g.connect(p).connect(at ?? this.sound.music); } else g.connect(at ?? this.sound.music);
    return g;
  }

  #tone(freq, at, decay, gain, out, type = 'sine', attack = 0.002) {
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(gain, at + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, at + decay);
    o.connect(g).connect(out);
    o.start(at); o.stop(at + decay + 0.05);
    return o;
  }

  #noise(at, length, gain, freq, q, out, type = 'bandpass') {
    if (!this.grain) {
      const b = this.ctx.createBuffer(1, this.ctx.sampleRate, this.ctx.sampleRate);
      const d = b.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      this.grain = b;
    }
    const s = this.ctx.createBufferSource();
    s.buffer = this.grain;
    const f = this.ctx.createBiquadFilter();
    f.type = type; f.frequency.value = freq; f.Q.value = q;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(gain, at);
    g.gain.exponentialRampToValueAtTime(0.0001, at + length);
    s.connect(f).connect(g).connect(out);
    s.start(at, Math.random() * 0.8, length + 0.02);
  }

  /** Two heavy tiles meet. */
  clack(weight = 1, pan = 0, delay = 0) {
    const t = this.ctx.currentTime + delay;
    const out = this.#out(0.5 * weight, null, pan);
    const f = 1750 * (0.92 + Math.random() * 0.16) / (0.75 + weight * 0.25);
    this.#noise(t, 0.018, 0.9, 3400, 0.8, out);
    for (const [r, d, g] of [[1, 0.075, 0.5], [1.58, 0.06, 0.34], [2.41, 0.045, 0.2], [3.3, 0.03, 0.12]]) this.#tone(f * r, t, d, g, out);
    this.#tone(170, t, 0.07, 0.5 * weight, out);
  }

  slide(pan = 0) {
    this.#noise(this.ctx.currentTime, 0.12, 0.1, 2300, 0.6, this.#out(0.5, null, pan));
  }

  #bell(freq, at, gain, out, long = 1.6) {
    for (const [r, d, g] of [[0.5, 1.2, 0.25], [1, 1, 0.5], [1.2, 0.8, 0.28], [1.5, 0.5, 0.12], [2, 0.7, 0.4], [3, 0.35, 0.14], [4.1, 0.2, 0.1]]) this.#tone(freq * r, at, long * d, g * gain, out);
  }

  /** The nth tile that holds: porcelain rung a step higher each time. */
  ring(step, pan = 0) {
    const out = this.#out(0.34, null, pan);
    this.#bell(D * 2 * semi(LADDER[Math.min(step, LADDER.length - 1)]), this.ctx.currentTime, 0.6, out, 0.9);
  }

  spark() {
    const t = this.ctx.currentTime;
    const out = this.#out(0.12);
    [24, 27, 31, 36].forEach((n, i) => this.#tone(D * 2 * semi(n), t + i * 0.035, 0.22, 0.6, out, 'triangle'));
  }

  /** A gold tile is named. */
  gild(big = false) {
    const t = this.ctx.currentTime;
    const out = this.#out(0.34);
    [0, 7, 12, 16, 19, ...(big ? [24, 28] : [])].forEach((n, i) => this.#bell(D * semi(n), t + i * 0.055, 0.5, out, 1.8));
    this.#noise(t, 0.5, 0.12, 7000, 0.5, out, 'highpass');
  }

  smash() {
    const t = this.ctx.currentTime;
    const out = this.#out(0.6);
    this.#noise(t, 0.12, 1, 1800, 0.5, out);
    this.#noise(t + 0.03, 0.3, 0.4, 5200, 0.9, out);
    this.#tone(92, t, 0.25, 0.9, out);
    for (let i = 0; i < 9; i++) this.#tone(1400 + Math.random() * 3600, t + 0.05 + Math.random() * 0.45, 0.06 + Math.random() * 0.09, 0.14, out);
  }

  /** The hand lands in the score. size 0..1 */
  slam(size) {
    const t = this.ctx.currentTime;
    const out = this.#out(0.5);
    this.#tone(74, t, 0.35 + size * 0.4, 1, out);
    this.#noise(t, 0.05, 0.6, 900, 0.7, out);
    [0, 3, 7, 10, 12].slice(0, 2 + Math.round(size * 3)).forEach((n, i) => this.#bell(D * semi(n), t + i * 0.02, 0.32, out, 1.6 + size * 1.6));
  }

  tick(up = 0) {
    this.#tone(1300 + up * 1100, this.ctx.currentTime, 0.03, 0.12, this.#out(0.5));
  }

  tap() {
    this.#tone(620, this.ctx.currentTime, 0.05, 0.25, this.#out(0.5));
    this.#noise(this.ctx.currentTime, 0.02, 0.2, 2600, 1, this.#out(0.5));
  }

  /** The kiln door: a low breath of fire. */
  kiln() {
    const t = this.ctx.currentTime;
    const out = this.#out(0.5);
    this.#noise(t, 1.1, 0.5, 240, 0.4, out, 'lowpass');
    this.#tone(58, t, 1, 0.5, out, 'sine', 0.2);
  }

  /** The tower strikes: a table is won, the night is over. */
  carillon(notes = [12, 10, 7, 12, 15, 19, 24], step = 0.13) {
    const t = this.ctx.currentTime;
    const out = this.#out(0.34);
    notes.forEach((n, i) => { this.#bell(D * semi(n), t + i * step, 0.55, out, 2.4); if (i === notes.length - 1) this.#bell(D * semi(n - 24), t + i * step, 0.8, out, 4); });
  }

  /** Midnight music: walking bass, brushes, now and then a far tower. */
  play() {
    if (this.timer) return;
    this.room = this.#out(0);
    this.room.gain.setTargetAtTime(0.42 * this.hush, this.ctx.currentTime, 1.2);
    this.beat = 0;
    this.next = this.ctx.currentTime + 0.1;
    const walk = [
      [-24, -21, -19, -17], [-14, -17, -19, -21], [-19, -16, -14, -12], [-17, -19, -21, -23],
      [-24, -22, -21, -17], [-19, -14, -16, -17], [-15, -17, -19, -20], [-17, -16, -15, -13],
    ];
    const far = { 2: [12, 15], 9: [19], 13: [17, 10], 18: [22], 25: [15, 7], 29: [14] };
    this.timer = setInterval(() => {
      if (this.ctx.state !== 'running') { this.next = this.ctx.currentTime + 0.1; return; }
      if (this.next < this.ctx.currentTime - 1) this.next = this.ctx.currentTime + 0.05;
      while (this.next < this.ctx.currentTime + 0.35) {
        const b = this.beat % 32;
        const at = this.next;
        const f = D * semi(walk[b >> 2][b % 4]);
        this.#tone(f, at, 0.62, 0.55, this.room, 'triangle', 0.012);
        this.#tone(f * 2, at, 0.16, 0.12, this.room);
        this.#noise(at, b % 2 ? 0.14 : 0.05, b % 2 ? 0.1 : 0.05, 6200, 0.5, this.room, 'highpass');
        if (b % 2) this.#noise(at + this.tempo * 0.66, 0.05, 0.06, 7000, 0.5, this.room, 'highpass');
        for (const n of far[b] ?? []) this.#bell(D * semi(n), at + (n % 3) * 0.05, 0.1, this.room, 3.2);
        this.beat++;
        this.next += this.tempo;
      }
    }, 120);
  }

  /** Quiet while the player searches their memory. */
  soft(on) {
    this.hush = on ? 0.12 : 1;
    this.room?.gain.setTargetAtTime(0.42 * this.hush, this.ctx.currentTime, on ? 0.15 : 0.8);
  }
}
