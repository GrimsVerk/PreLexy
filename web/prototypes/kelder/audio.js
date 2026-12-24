// Everything you hear except the Dutch: stone, water, strings, and the breathing. All synthesised.
const CHORDS = [[0, 7, 15, 22], [-4, 3, 12, 19], [3, 10, 15, 22], [-2, 5, 14, 17], [-5, 2, 10, 19], [0, 7, 12, 15], [-7, 5, 8, 15], [-2, 7, 10, 17]];
const D = 73.42; // the cellar is in D minor; upstairs is in D major
const hz = (n) => D * 2 ** (n / 12);

export class Cellar {
  constructor(sound) { this.sound = sound; this.step = 0; this.scary = true; }

  /** Call once sound is allowed. */
  start() {
    if (this.on) return;
    this.on = true;
    const c = (this.c = this.sound.ctx), out = (this.out = c.createGain());
    out.gain.value = 0.9; out.connect(this.sound.music);
    const len = c.sampleRate * 3.4, ir = c.createBuffer(2, len, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); let y = 0; for (let i = 0; i < len; i++) { const t = i / len; y += ((Math.random() * 2 - 1) - y) * (0.55 - 0.45 * t); d[i] = y * (1 - t) ** 3.2; } }
    this.hall = c.createConvolver(); this.hall.buffer = ir;
    const wet = c.createGain(); wet.gain.value = 0.75; this.hall.connect(wet).connect(out);
    // the voice stands in the same room, but stays clear
    this.voice = c.createGain(); this.voice.connect(this.sound.voice);
    this.voiceHall = c.createConvolver(); this.voiceHall.buffer = ir;
    const vw = c.createGain(); vw.gain.value = 0.16; this.voice.connect(this.voiceHall).connect(vw).connect(this.sound.voice);
    this.noise = c.createBuffer(1, c.sampleRate * 4, c.sampleRate);
    const n = this.noise.getChannelData(0); for (let i = 0; i < n.length; i++) n[i] = Math.random() * 2 - 1;
    this.#bed(); this.#lungs(); this.#drip();
  }

  #src(loop = false) { const s = this.c.createBufferSource(); s.buffer = this.noise; s.loop = loop; return s; }
  #gain(v, to) { const g = this.c.createGain(); g.gain.value = v; g.connect(to); return g; }
  #filter(type, f, q, to) { const b = this.c.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; b.connect(to); return b; }
  #pan(x, to) { if (!this.c.createStereoPanner) return to; const p = this.c.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, x)); p.connect(to); return p; }

  #bed() { // low strings and the air of a deep place
    const c = this.c, g = (this.bed = this.#gain(0, this.out)), f = (this.bedTone = this.#filter('lowpass', 150, 0.7, g));
    for (const [n, d] of [[-12, -7], [-12, 6], [-5, 3], [0, -4]]) { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = hz(n); o.detune.value = d; const w = this.#gain(n === 0 ? 0.05 : 0.11, f), l = c.createOscillator(); l.frequency.value = 0.05 + Math.random() * 0.08; l.connect(this.#gain(0.04, w.gain)); l.start(); o.connect(w); o.start(); }
    const air = this.#src(true); air.connect(this.#filter('lowpass', 210, 0.4, this.#gain(0.11, g))); air.start();
    g.gain.setTargetAtTime(0.6, c.currentTime, 3);
  }

  #lungs() {
    const c = this.c; this.breathPan = this.#pan(0, this.out); this.breath = this.#gain(0, this.breathPan);
    this.throat = this.#filter('bandpass', 420, 1.4, this.breath); const s = this.#src(true); s.connect(this.throat); s.start();
    const go = () => {
      const t = c.currentTime, v = (this.near ?? 0) ** 1.4 * (this.scary ? 0.5 : 0.14);
      if (c.state === 'running') {
        this.breath.gain.cancelScheduledValues(t);
        this.breath.gain.setTargetAtTime(v, t, 0.5); this.throat.frequency.setTargetAtTime(620, t, 0.5);
        this.breath.gain.setTargetAtTime(v * 0.1, t + 1.5, 0.25); this.throat.frequency.setTargetAtTime(330, t + 1.9, 0.6);
        this.breath.gain.setTargetAtTime(v * 0.8, t + 2.0, 0.4); this.breath.gain.setTargetAtTime(0, t + 3.1, 0.35);
      }
      setTimeout(go, 4200);
    };
    go();
  }
  /** Where HET is: 0 far .. 1 at your ear, and on which side. */
  presence(near, side) { this.near = near; if (this.breathPan?.pan) this.breathPan.pan.setTargetAtTime(side * 0.75, this.c.currentTime, 0.4); }

  #drip() {
    const next = () => {
      if (this.c.state === 'running' && !this.quiet) {
        const f = 900 + Math.random() * 1300, to = this.#pan(Math.random() * 2 - 1, this.hall);
        this.#ping(f, f * 1.9, 0.05 + Math.random() * 0.05, 0.07, to);
      }
      setTimeout(next, 1800 + Math.random() * 5200);
    };
    next();
  }
  #ping(f, f2, v, len, to, type = 'sine', at = 0) {
    const t = this.c.currentTime + at, o = this.c.createOscillator(), g = this.#gain(0, to);
    o.type = type; o.frequency.setValueAtTime(f, t); if (f2 !== f) o.frequency.exponentialRampToValueAtTime(f2, t + len);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(g); o.start(t); o.stop(t + len + 0.05);
  }
  #puff(type, f, q, v, len, to, at = 0, f2 = f) {
    const t = this.c.currentTime + at, s = this.#src(), g = this.#gain(0, to), b = this.#filter(type, f, q, g);
    b.frequency.setValueAtTime(f, t); b.frequency.exponentialRampToValueAtTime(f2, t + len);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    s.connect(b); s.start(t, Math.random() * 3); s.stop(t + len + 0.05);
  }

  /** A letter struck like flint; the pitch climbs with the length of the word, not with its truth. */
  spark(i) {
    if (!this.on) return;
    const ch = CHORDS[this.step % CHORDS.length], n = ch[i % 4] + 12 * (1 + Math.floor(i / 4));
    this.#puff('highpass', 4200, 0.8, 0.16, 0.05, this.out); this.#puff('bandpass', 1900, 3, 0.2, 0.05, this.hall);
    this.#ping(hz(n + 12), hz(n + 12), 0.075, 0.5, this.hall, 'triangle');
  }
  erase() { if (this.on) this.#puff('lowpass', 900, 1, 0.12, 0.09, this.out, 0, 300); }
  /** Light: a bowed chord opens as the wave crosses the room. */
  bloom(big = false) {
    if (!this.on) return;
    const c = this.c, t = c.currentTime, ch = CHORDS[this.step++ % CHORDS.length], len = big ? 6 : 3.4;
    const g = this.#gain(0, this.out), f = this.#filter('lowpass', 200, 0.6, g); f.connect(this.#gain(0.5, this.hall));
    f.frequency.setTargetAtTime(big ? 3200 : 2100, t, 0.16); f.frequency.setTargetAtTime(260, t + 0.6, len * 0.3);
    g.gain.setTargetAtTime(big ? 0.5 : 0.3, t, 0.05); g.gain.setTargetAtTime(0, t + 0.7, len * 0.28);
    for (const n of big ? [-12, ...ch, ch[1] + 12] : ch) for (const d of [-8, 7]) { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = hz(n + 12); o.detune.value = d; o.connect(this.#gain(0.055, f)); o.start(t); o.stop(t + len + 1); }
    this.#ping(big ? 70 : 96, 36, big ? 0.9 : 0.5, big ? 1.4 : 0.6, this.out);
    this.#puff('lowpass', 300, 0.5, big ? 0.5 : 0.24, big ? 1.8 : 0.7, this.hall, 0, 1800);
    [3, 2, 1, 0].forEach((k, i) => this.#ping(hz(ch[3 - k] + 36), hz(ch[3 - k] + 36), 0.03, 1.4, this.hall, 'sine', 0.05 + i * 0.06));
  }
  flicker() { if (!this.on) return; for (let i = 0; i < 4; i++) this.#puff('bandpass', 1300 + i * 300, 2, 0.14, 0.07, this.hall, i * 0.09 + Math.random() * 0.03); this.#ping(hz(14), hz(13), 0.1, 0.5, this.hall, 'triangle'); }
  /** The flame is blown out. */
  out_() { if (!this.on) return; this.#puff('bandpass', 900, 0.7, 0.45, 0.75, this.hall, 0, 180); this.#puff('lowpass', 500, 0.5, 0.35, 0.5, this.out, 0, 90); this.#ping(hz(1), hz(-6), 0.22, 1.1, this.out, 'triangle'); }
  steal() { if (!this.on) return; for (let i = 0; i < 7; i++) this.#puff('bandpass', 2600 - i * 260, 5, 0.12, 0.12, this.hall, 0.1 + i * 0.07); this.#ping(hz(-12), hz(-17), 0.3, 1.6, this.out, 'sawtooth', 0.1); }
  back() { if (!this.on) return; const ch = CHORDS[this.step % CHORDS.length]; [0, 1, 2, 3, 1, 2, 3].forEach((k, i) => this.#ping(hz(ch[k] + (i > 3 ? 36 : 24)), hz(ch[k] + (i > 3 ? 36 : 24)), 0.07, 0.9, this.hall, 'triangle', i * 0.07)); }
  foot(i, wet = false, up = false) {
    if (!this.on) return;
    const to = this.#pan(i % 2 ? 0.22 : -0.22, this.hall), dry = this.#pan(i % 2 ? 0.22 : -0.22, this.out);
    this.#ping(up ? 120 : 95, 48, 0.4, 0.11, dry); this.#puff('lowpass', 700, 0.8, 0.3, 0.08, to); this.#puff('highpass', 2400, 0.6, 0.07, 0.11, to, 0.03);
    if (wet) { this.#puff('bandpass', 850, 1.6, 0.4, 0.2, to, 0.02, 1900); this.#ping(480, 1200, 0.06, 0.09, to, 'sine', 0.09); }
  }
  /** Old hinges, a lot of stone. */
  door() {
    if (!this.on) return;
    this.#puff('lowpass', 130, 1.5, 0.95, 1.5, this.hall, 0.1, 90); this.#ping(62, 40, 0.7, 0.5, this.out);
    const c = this.c, t = c.currentTime + 0.12, o = c.createOscillator(), g = this.#gain(0, this.hall), f = this.#filter('bandpass', 760, 7, g);
    o.type = 'sawtooth'; o.frequency.setValueAtTime(52, t); for (let i = 1; i < 12; i++) o.frequency.linearRampToValueAtTime(46 + Math.random() * 40, t + i * 0.1);
    f.frequency.setValueAtTime(500, t); f.frequency.linearRampToValueAtTime(1150, t + 1.1);
    g.gain.linearRampToValueAtTime(0.2, t + 0.2); g.gain.linearRampToValueAtTime(0, t + 1.25); o.connect(f); o.start(t); o.stop(t + 1.4);
  }
  /** Behind a door, speech is only weather. Returns the filter that opens with it. */
  behind() {
    const f = this.c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 230; f.Q.value = 0.8;
    const g = this.#gain(0.8, this.voice); f.connect(g);
    return f;
  }
  /** Upstairs: the strings turn major and the drips stop. */
  home() {
    if (!this.on) return;
    this.quiet = true; this.near = 0; const c = this.c, t = c.currentTime;
    this.bed.gain.setTargetAtTime(0.05, t, 0.8);
    for (const [i, n] of [0, 7, 12, 16, 19, 24, 28].entries()) for (const d of [-5, 5]) {
      const o = c.createOscillator(), g = this.#gain(0, this.out), f = this.#filter('lowpass', 1100, 0.4, g);
      o.type = 'sawtooth'; o.frequency.value = hz(n); o.detune.value = d; g.connect(this.#gain(0.5, this.hall));
      g.gain.setTargetAtTime(0.028, t + i * 0.16, 0.5); g.gain.setTargetAtTime(0.0, t + 5, 1.6); o.connect(f); o.start(t + i * 0.16); o.stop(t + 13);
    }
  }
  below() { this.quiet = false; this.bed?.gain.setTargetAtTime(0.6, this.c.currentTime, 2); }
  note(i) { if (this.on) this.#ping(hz([12, 16, 19, 24, 28, 31, 36][i % 7]), hz([12, 16, 19, 24, 28, 31, 36][i % 7]), 0.07, 1.1, this.hall, 'triangle'); }
}
