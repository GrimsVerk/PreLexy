// The hall: murmur, a ticking clock, a wooden hammer and a harpsichord. All synthesised.
const NOTE = { D2: 73.4, A2: 110, C3: 130.8, D3: 146.8, E3: 164.8, F3: 174.6, G3: 196, A3: 220, Bb3: 233.1, C4: 261.6, 'C#4': 277.2, D4: 293.7, E4: 329.6, F4: 349.2, 'F#4': 370, G4: 392, A4: 440, Bb4: 466.2, C5: 523.3, 'C#5': 554.4, D5: 587.3, E5: 659.3, F5: 698.5, 'F#5': 740, A5: 880, D6: 1174.7 };

export function hall(game) {
  const { sound } = game;
  const ctx = sound.ctx;
  const out = ctx.createGain();
  out.gain.value = 0.8;
  // a little stone room
  const room = ctx.createConvolver();
  const tail = ctx.createBuffer(2, ctx.sampleRate * 1.5, ctx.sampleRate);
  for (let c = 0; c < 2; c++) { const d = tail.getChannelData(c); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 3.4 * 0.5; }
  room.buffer = tail;
  const wet = ctx.createGain(); wet.gain.value = 0.22;
  out.connect(sound.music); out.connect(room); room.connect(wet).connect(sound.music);

  const strings = new Map();
  function string(freq) {
    if (strings.has(freq)) return strings.get(freq);
    const n = Math.floor(ctx.sampleRate * 1.8); const buf = ctx.createBuffer(1, n, ctx.sampleRate); const d = buf.getChannelData(0);
    const period = Math.max(2, Math.round(ctx.sampleRate / freq)); const loop = Float32Array.from({ length: period }, () => Math.random() * 2 - 1);
    for (let i = 0; i < n; i++) {
      const k = i % period; const v = loop[k];
      loop[k] = (v * 0.66 + loop[(k + 1) % period] * 0.34) * 0.9972;
      // the quill: a second pluck close behind the first gives the wiry edge
      d[i] = (v - (i > period * 0.12 ? d[i - Math.floor(period * 0.12)] * 0.35 : 0)) * 0.6 * Math.min(1, (n - i) / 4000);
    }
    strings.set(freq, buf);
    return buf;
  }
  function pluck(note, when = 0, gain = 0.3) {
    const s = ctx.createBufferSource(); s.buffer = string(NOTE[note] ?? note);
    const g = ctx.createGain(); g.gain.value = gain; s.connect(g).connect(out); s.start(ctx.currentTime + when);
  }
  const noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  { const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  function burst(freq, q, length, gain, when = 0, type = 'bandpass') {
    const s = ctx.createBufferSource(); s.buffer = noise; const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
    const g = ctx.createGain(); const t = ctx.currentTime + when; g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.0001, t + length);
    s.connect(f).connect(g).connect(out); s.start(t, Math.random() * 0.5, length + 0.02);
  }
  function thump(from, to, length, gain, when = 0) {
    const o = ctx.createOscillator(); const g = ctx.createGain(); const t = ctx.currentTime + when;
    o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(to, t + length); g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.0001, t + length);
    o.connect(g).connect(out); o.start(t); o.stop(t + length + 0.02);
  }

  // murmur: many mumbling voices folded into one loop
  let murmurGain;
  {
    const len = ctx.sampleRate * 6; const buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = buf.getChannelData(c);
      for (let v = 0; v < 9; v++) {
        const pitch = 85 + Math.random() * 120; const formant = 380 + Math.random() * 500; const rate = 2.6 + Math.random() * 2.2; const off = Math.random() * 9; let ph = 0;
        for (let i = 0; i < len; i++) {
          const t = i / ctx.sampleRate;
          const syll = Math.max(0, Math.sin(t * rate * 6.28 + off + Math.sin(t * 1.9 + off) * 2)) ** 2 * Math.max(0, Math.sin(t * 1.047 * (1 + (v % 3)) + off));
          ph += (pitch * (1 + 0.1 * Math.sin(t * 2.1 + off))) / ctx.sampleRate;
          const pulse = (1 - (ph % 1)) ** 6;
          d[i] += pulse * Math.sin(6.28 * formant * t + Math.sin(t * 5 + off) * 3) * syll * 0.13;
        }
      }
    }
    const s = ctx.createBufferSource(); s.buffer = buf; s.loop = true; const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 900;
    murmurGain = ctx.createGain(); murmurGain.gain.value = 0; s.connect(f).connect(murmurGain).connect(out); s.start();
  }

  return {
    pluck,
    murmur: (level, over = 0.5) => murmurGain.gain.setTargetAtTime(level * 0.5, ctx.currentTime, over),
    tick(price) { burst(1500 + (100 - price) * 16, 9, 0.03, 0.34); },
    hammer(soft = 1) { thump(190, 62, 0.16, 0.85 * soft); burst(900, 1.4, 0.05, 0.75 * soft); burst(2600, 2, 0.02, 0.4 * soft); },
    clue(i) { pluck(['A3', 'D4', 'F4', 'A4', 'D5'][i] ?? 'D4', 0, 0.16); },
    creak() { for (let i = 0; i < 7; i++) burst(340 + i * 26, 16, 0.03, 0.4, i * 0.028); },
    win(grade) {
      // the dearer the flower, the longer the run; it ends in the major
      const run = ['D4', 'F4', 'A4', 'D5', 'E5', 'F#5', 'A5', 'D6'].slice(0, [2, 4, 6, 8, 8][grade]);
      run.forEach((n, i) => pluck(n, 0.05 + i * 0.062, 0.24 + i * 0.012));
      if (grade > 1) for (const n of ['D3', 'A3', 'D4', 'F#4']) pluck(n, 0.05 + run.length * 0.062, 0.22);
    },
    wrong() { pluck('F3', 0, 0.26); pluck('E3', 0.12, 0.24); pluck('C#4', 0.12, 0.13); murmurGain.gain.setTargetAtTime(1, ctx.currentTime, 0.06); murmurGain.gain.setTargetAtTime(0.14, ctx.currentTime + 0.5, 0.5); },
    lost() { ['A4', 'F4', 'D4', 'A3'].forEach((n, i) => pluck(n, i * 0.1, 0.17)); },
    /** A small sarabande while the varnish dries. */
    sarabande() {
      const bars = [['D3', 'A3', 'D4', 'F4', 'A4'], ['A2', 'E3', 'A3', 'C#4', 'E4'], ['D3', 'A3', 'D4', 'F4', 'D5'], ['C3', 'G3', 'C4', 'E4', 'C5'], ['F3', 'C4', 'F4', 'A4', 'C5'], ['G3', 'Bb3', 'D4', 'G4', 'Bb4'], ['A2', 'A3', 'C#4', 'E4', 'A4'], ['D2', 'D3', 'A3', 'D4', 'F#4']];
      bars.forEach((bar, b) => { const at = b * 1.45; pluck(bar[0], at, 0.24); [1, 2, 3].forEach((k, i) => pluck(bar[k], at + 0.06 + i * 0.09, 0.13)); pluck(bar[4], at + 0.48, 0.24); if (b < 7) pluck(bar[3], at + 1.16, 0.13); });
    },
  };
}
