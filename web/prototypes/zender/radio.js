// The receiver. Every station is a real signal: off to the side it arrives as a whistle, a thin
// shifted voice and crackle; dead on the needle it is the untouched recording.
import { analyse, BANDS, FPS } from './spectrum.js';

export const CATCH = 0.115; // band distance at which a station can still be caught
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const clock = () => performance.now() / 1000;

/** A stand-in trace for a word whose sound is missing: one pulse per syllable. */
function sketch(text) {
  const beats = Math.max(1, (text.match(/[aeiouyàéëïöü]+/gi) ?? []).length), n = Math.round((beats * 0.2 + 0.15) * FPS);
  const frames = new Float32Array(n * BANDS);
  for (let f = 0; f < n; f++) for (let b = 0; b < BANDS; b++)
    frames[f * BANDS + b] = Math.abs(Math.sin((Math.PI * f * beats) / n)) * (b < 4 ? 0.95 : 0.6 - b * 0.03) * (0.7 + 0.3 * Math.sin(b * 2.1 + f * 0.3));
  return { frames, n, gain: 1, power: new Float32Array(n).fill(1) };
}

class Station {
  constructor(radio, { word, kind = 'word', u, buffer, silent = false, pause = 1.0, late = 0 }) {
    Object.assign(this, { radio, word, kind, u, home: u, buffer, silent, pause, on: 0, want: 1, drift: 0, start: -9, turns: 0 });
    this.spec = buffer ? radio.look(buffer) : sketch(word.word);
    this.long = this.spec.n / FPS;
    this.next = clock() + late;
    this.fadeAt = clock() + late;
    this.x = 9;
  }

  /** Which spectrogram frame is sounding at time `now`, or -1 between words. */
  frame(now) {
    const f = Math.floor((now - this.start) * FPS);
    return f >= 0 && f < this.spec.n ? f : -1;
  }

  wire() {
    const { ctx } = this.radio, n = (this.nodes = {});
    const gain = (v) => { const g = ctx.createGain(); g.gain.value = v; return g; };
    n.in = gain(this.spec.gain);
    n.dry = gain(0); n.wet = gain(0);
    n.hp = ctx.createBiquadFilter(); n.hp.type = 'highpass'; n.hp.frequency.value = 300;
    n.lp = ctx.createBiquadFilter(); n.lp.type = 'lowpass'; n.lp.frequency.value = 2000;
    n.pan = ctx.createStereoPanner?.() ?? gain(1);
    n.in.connect(n.dry).connect(this.radio.air);
    // single-sideband shift: the voice slides up or down in pitch when the needle is beside it
    const late = ctx.createDelay(0.05); late.delayTime.value = this.radio.lag / ctx.sampleRate;
    const turn = ctx.createConvolver(); turn.normalize = false; turn.buffer = this.radio.hilbert;
    const re = gain(0), im = gain(0);
    n.cos = ctx.createOscillator(); n.cos.setPeriodicWave(ctx.createPeriodicWave(new Float32Array([0, 1]), new Float32Array([0, 0]), { disableNormalization: true }));
    n.sin = ctx.createOscillator();
    n.cos.frequency.value = n.sin.frequency.value = 0;
    n.cos.connect(re.gain); n.sin.connect(im.gain);
    n.in.connect(n.hp).connect(n.lp);
    n.lp.connect(late).connect(re).connect(n.wet);
    n.lp.connect(turn).connect(im).connect(n.wet);
    n.wet.connect(n.pan);
    // the carrier: a whistle that falls to nothing as you arrive
    n.tone = ctx.createOscillator(); n.tone.frequency.value = 900;
    n.whistle = gain(0);
    n.tone.connect(n.whistle).connect(n.pan);
    n.pan.connect(this.radio.air);
    const t = ctx.currentTime + 0.02;
    for (const o of [n.cos, n.sin, n.tone]) o.start(t);
    this.last = {};
  }

  set(name, param, v, lag = 0.025) {
    const old = this.last[name];
    if (old !== undefined && Math.abs(old - v) < Math.max(0.0008, Math.abs(v) * 0.01)) return;
    this.last[name] = v;
    param.setTargetAtTime(v, this.radio.ctx.currentTime, lag);
  }

  update(now, dt, needle, live) {
    if (now > this.fadeAt) this.on += (this.want - this.on) * Math.min(1, dt * (this.want < this.on ? 7 : 1.6));
    const d = (this.u - needle) / CATCH, x = Math.abs(d);
    const arrived = x < 1.2 && this.x >= 1.2;
    this.x = x;
    if (this.want && !this.held && now >= this.next) this.speak(now);
    else if (arrived && now > this.start + this.long && this.next - now > 0.2) this.next = now + 0.12; // don't make an arriving listener wait
    if (!live) return;
    if (!this.nodes) this.wire();
    const n = this.nodes, on = this.silent ? 0 : this.on * this.radio.level * (this.jam ?? 1);
    const dry = smooth(0.42, 0.14, x);
    this.set('dry', n.dry.gain, dry * on);
    this.set('wet', n.wet.gain, (1 - dry) * 1.2 * Math.exp(-((x / 0.95) ** 2)) * on);
    const shift = Math.sign(d) * Math.max(0, x - 0.12) * 330;
    this.set('cos', n.cos.frequency, shift); this.set('sin', n.sin.frequency, shift);
    this.set('lp', n.lp.frequency, 850 + 5200 * Math.exp(-x * 1.9)); this.set('hp', n.hp.frequency, 90 + 380 * Math.min(1, x));
    if (n.pan.pan) this.set('pan', n.pan.pan, Math.max(-0.95, Math.min(0.95, d * 0.55)));
    this.set('tone', n.tone.frequency, 40 + 1250 * Math.min(3, x) ** 1.25);
    this.set('whistle', n.whistle.gain, 0.05 * smooth(0.1, 0.55, x) * smooth(2.0, 0.7, x) * on);
  }

  speak(now) {
    this.start = now; this.turns++;
    this.next = now + this.long + this.pause * (0.9 + Math.random() * 0.4);
    this.onspeak?.();
    if (!this.buffer || !this.nodes || this.silent) return;
    try { this.source?.stop(); } catch { /* ended */ } // sound may lag behind the screen on a busy machine
    this.source = this.radio.ctx.createBufferSource();
    this.source.buffer = this.buffer;
    this.source.connect(this.nodes.in);
    this.source.start();
  }

  /** Stop mid-word without a click. */
  cut() {
    this.start = -9;
    if (!this.source) return;
    const t = this.radio.ctx.currentTime, input = this.nodes?.in.gain;
    input?.setTargetAtTime(0, t, 0.012);
    try { this.source.stop(t + 0.07); } catch { /* ended */ }
    input?.setValueAtTime(this.spec.gain, t + 0.1);
    this.source = null;
  }

  drop() {
    if (!this.nodes) return;
    const { in: input, cos, sin, tone, whistle, pan, dry } = this.nodes, t = this.radio.ctx.currentTime;
    for (const g of [input.gain, whistle.gain, dry.gain]) g.setTargetAtTime(0, t, 0.03);
    try { this.source?.stop(t + 0.2); for (const o of [cos, sin, tone]) o.stop(t + 0.25); } catch { /* never started */ }
    setTimeout(() => { pan.disconnect(); dry.disconnect(); }, 400);
    this.nodes = null; this.buffer = null;
  }
}

export class Radio {
  constructor(sound) {
    this.sound = sound;
    this.stations = [];
    this.level = 1;       // all stations together
    this.quiet = 0;       // 0 static as tuned, 1 silence
    this.storm = 0;       // extra static, used to cover a lost word
    this.seen = new WeakMap();
  }

  look(buffer) {
    if (!this.seen.has(buffer)) this.seen.set(buffer, analyse(buffer));
    return this.seen.get(buffer);
  }

  get live() { return !!this.ctx && this.ctx.state === 'running'; }

  /** First tap: valves on. */
  start() {
    if (this.ctx) return;
    const ctx = (this.ctx = this.sound.ctx);
    const gain = (v, to) => { const g = ctx.createGain(); g.gain.value = v; g.connect(to); return g; };
    const limit = ctx.createDynamicsCompressor();
    limit.threshold.value = -12; limit.ratio.value = 8; limit.attack.value = 0.003; limit.release.value = 0.15;
    limit.connect(this.sound.voice);
    this.air = gain(1, limit);
    this.fx = gain(0.9, this.sound.master);

    // Hilbert transformer for the pitch slide
    const N = 255; this.lag = (N - 1) / 2;
    this.hilbert = ctx.createBuffer(1, N, ctx.sampleRate);
    const h = this.hilbert.getChannelData(0);
    for (let i = 0; i < N; i++) {
      const k = i - this.lag;
      h[i] = k % 2 ? (2 / (Math.PI * k)) * (0.54 + 0.46 * Math.cos((Math.PI * k) / this.lag)) : 0;
    }

    // static: soft pink hiss in stereo with sparse pops
    const len = ctx.sampleRate * 7, hiss = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = hiss.getChannelData(c);
      let b0 = 0, b1 = 0, b2 = 0, swell = 0;
      for (let i = 0; i < len; i++) {
        const w = Math.random() * 2 - 1;
        b0 = 0.997 * b0 + w * 0.03; b1 = 0.963 * b1 + w * 0.09; b2 = 0.57 * b2 + w * 0.35;
        swell += (Math.random() - 0.5) * 0.002; swell *= 0.9999;
        d[i] = (b0 + b1 + b2 + w * 0.08) * (0.5 + Math.max(-0.2, Math.min(0.3, swell)));
      }
      for (let p = 0; p < 34; p++) {
        const at = Math.floor(Math.random() * (len - 900)), loud = 0.25 + Math.random() ** 3 * 1.1;
        for (let i = 0; i < 700; i++) d[at + i] += (Math.random() * 2 - 1) * loud * Math.exp(-i / (30 + Math.random() * 90));
      }
      for (let i = 0; i < 2000; i++) d[i] = d[i] * (i / 2000) + d[len - 2000 + i] * (1 - i / 2000); // smooth loop
    }
    const src = ctx.createBufferSource(); src.buffer = hiss; src.loop = true; src.loopEnd = 7 - 2000 / ctx.sampleRate;
    this.colour = ctx.createBiquadFilter(); this.colour.type = 'bandpass'; this.colour.frequency.value = 1300; this.colour.Q.value = 0.35;
    this.static = gain(0, this.fx);
    src.connect(this.colour).connect(this.static); src.start();

    // mains hum and warm valves, barely there
    const hum = ctx.createOscillator(); hum.type = 'triangle'; hum.frequency.value = 100;
    this.hum = gain(0, this.fx); hum.connect(this.hum); hum.start();
    this.hum.gain.setTargetAtTime(0.006, ctx.currentTime + 0.3, 1.2);

    // the jammer: two sirens chasing each other
    const siren = (f, rate) => {
      const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f;
      const lfo = ctx.createOscillator(); lfo.type = 'square'; lfo.frequency.value = rate;
      const deep = ctx.createGain(); deep.gain.value = f * 0.16; lfo.connect(deep).connect(o.frequency); o.start(); lfo.start();
      return o;
    };
    const mask = ctx.createBiquadFilter(); mask.type = 'bandpass'; mask.frequency.value = 900; mask.Q.value = 0.8;
    this.siren = gain(0, this.fx); mask.connect(this.siren);
    siren(410, 7).connect(mask); siren(556, 5.3).connect(mask);
  }

  async tune(list) {
    this.clear();
    const buffers = await Promise.all(list.map((s) => this.sound.buffer(s.word, s.kind ?? 'word')));
    this.stations = list.map((s, i) => new Station(this, { ...s, buffer: buffers[i] }));
    return this.stations;
  }

  clear() { for (const s of this.stations) s.drop(); this.stations = []; this.jammer = null; }

  /** Everything but this station leaves the air. */
  only(station) {
    for (const s of this.stations) { s.want = s === station ? 1 : 0; if (s !== station) { s.held = true; s.cut(); } }
    if (this.jammer) this.jammer.gone = true;
  }

  nearest(needle, reach = 1.25) {
    let best = null;
    for (const s of this.stations) if (s.want && s.on > 0.12 && (!best || Math.abs(s.u - needle) < Math.abs(best.u - needle))) best = s;
    return best && Math.abs(best.u - needle) / CATCH < reach ? best : null;
  }

  update(now, dt, needle, speed) {
    let clear = 0;
    if (this.jammer) {
      const j = this.jammer;
      j.on += ((j.gone ? 0 : 1) - j.on) * Math.min(1, dt * 3);
      if (now > j.hop) { j.hop = now + 2.8; j.to = this.stations[Math.floor(Math.random() * this.stations.length)]?.u ?? 0; }
      j.u += (j.to - j.u) * Math.min(1, dt * 3.5);
    }
    for (const s of this.stations) {
      if (s.drift && !s.held) s.u = s.home + Math.sin(now * 0.5 + s.drift) * 0.075;
      s.jam = this.jammer ? 1 - 0.8 * this.jammer.on * smooth(0.2, 0.05, Math.abs(s.u - this.jammer.u)) : 1;
      s.update(now, dt, needle, this.live);
      clear = Math.max(clear, s.on * smooth(1.5, 0.12, s.x));
    }
    this.clarity = clear;
    if (!this.live) return;
    const t = this.ctx.currentTime;
    const hiss = 0.16 * (1 - this.quiet) * (1 - 0.94 * clear) + this.storm * 0.34;
    this.static.gain.setTargetAtTime(hiss, t, 0.05);
    this.colour.frequency.setTargetAtTime(1150 + Math.min(1600, Math.abs(speed) * 1700) + this.storm * 500, t, 0.05);
    const j = this.jammer;
    this.siren.gain.setTargetAtTime(j ? 0.075 * j.on * smooth(0.3, 0.03, Math.abs(j.u - needle)) : 0, t, 0.06);
  }

  // ---- effects ----

  #env(g, peak, attack, fall, t) {
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + attack + fall);
  }

  tone(f, { peak = 0.1, attack = 0.003, fall = 0.3, type = 'sine', to = f, delay = 0, pan = 0 } = {}) {
    if (!this.live) return;
    const { ctx } = this, t = ctx.currentTime + delay, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(to, t + attack + fall);
    this.#env(g, peak, attack, fall, t);
    const p = ctx.createStereoPanner?.(); if (p) p.pan.value = pan;
    o.connect(g); (p ? g.connect(p) : g).connect(this.fx); o.start(t); o.stop(t + attack + fall + 0.05);
  }

  /** Relay: the mechanical part of every press. */
  clunk(heavy = 1) {
    this.tone(150, { to: 46, peak: 0.34 * heavy, fall: 0.09 });
    this.tone(2100, { to: 700, peak: 0.05 * heavy, fall: 0.018, type: 'square' });
    this.tone(1500, { to: 500, peak: 0.035 * heavy, fall: 0.015, type: 'square', delay: 0.045 });
  }

  /** Carillon bell with its minor third: the interval signal the night slowly writes. */
  bell(midi, { delay = 0, peak = 0.075, long = 1.7 } = {}) {
    const f = 440 * 2 ** ((midi - 69) / 12);
    [[0.5, 0.5, 1.3], [1, 1, 1], [1.189, 0.42, 0.7], [1.5, 0.26, 0.55], [2, 0.55, 0.5], [2.67, 0.16, 0.3], [4.1, 0.1, 0.16]].forEach(([k, a, d], i) =>
      this.tone(f * k, { delay, peak: peak * a, fall: long * d, pan: (i % 2 ? 1 : -1) * 0.35 }));
  }

  wrong() {
    this.tone(220, { to: 92, peak: 0.15, fall: 0.34, type: 'triangle' });
    this.tone(233, { to: 88, peak: 0.09, fall: 0.38, type: 'sawtooth' });
  }
}
export { clock, smooth };
