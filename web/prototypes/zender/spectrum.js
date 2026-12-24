// What a voice looks like: loudness, a spectrogram for the ether, and where a word sits in a line.

export const BANDS = 14;
export const FPS = 48;
const SIZE = 1024;
const EDGES = Array.from({ length: BANDS + 1 }, (_, i) => 110 * (5200 / 110) ** (i / BANDS));

const cos = new Float32Array(SIZE / 2).map((_, i) => Math.cos((2 * Math.PI * i) / SIZE));
const sin = new Float32Array(SIZE / 2).map((_, i) => Math.sin((2 * Math.PI * i) / SIZE));
const hann = new Float32Array(SIZE).map((_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / SIZE));

function fft(re, im) {
  for (let i = 1, j = 0; i < SIZE; i++) {
    let bit = SIZE >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; }
  }
  for (let len = 2; len <= SIZE; len <<= 1) {
    const half = len >> 1, step = SIZE / len;
    for (let i = 0; i < SIZE; i += len)
      for (let k = 0; k < half; k++) {
        const c = cos[k * step], s = -sin[k * step], a = i + k, b = a + half;
        const r = re[b] * c - im[b] * s, m = re[b] * s + im[b] * c;
        re[b] = re[a] - r; im[b] = im[a] - m; re[a] += r; im[a] += m;
      }
  }
}

/** { frames: Float32Array(n * BANDS) 0..1, n, gain } where gain evens out loudness between sources. */
export function analyse(buffer) {
  const data = buffer.getChannelData(0), rate = buffer.sampleRate;
  const hop = rate / FPS, n = Math.max(1, Math.floor(data.length / hop));
  const frames = new Float32Array(n * BANDS), re = new Float32Array(SIZE), im = new Float32Array(SIZE);
  const power = new Float32Array(n);
  let peak = 1e-9;
  for (let f = 0; f < n; f++) {
    const at = Math.floor(f * hop);
    let sum = 0;
    for (let i = 0; i < SIZE; i++) {
      const v = data[at + i] ?? 0;
      re[i] = v * hann[i]; im[i] = 0; sum += v * v;
    }
    power[f] = sum / SIZE;
    fft(re, im);
    for (let b = 0; b < BANDS; b++) {
      const lo = Math.max(1, Math.floor((EDGES[b] * SIZE) / rate)), hi = Math.max(lo + 1, Math.ceil((EDGES[b + 1] * SIZE) / rate));
      let e = 0;
      for (let k = lo; k < hi; k++) e = Math.max(e, re[k] * re[k] + im[k] * im[k]);
      const v = Math.sqrt(e) * (0.6 + b * 0.12); // lift the quiet high end so consonants show
      frames[f * BANDS + b] = v;
      if (v > peak) peak = v;
    }
  }
  for (let i = 0; i < frames.length; i++) frames[i] = Math.sqrt(frames[i] / peak);
  // loudness of the spoken part only
  const loud = [...power].sort((a, b) => b - a).slice(0, Math.max(1, Math.round(n * 0.4)));
  const rms = Math.sqrt(loud.reduce((a, b) => a + b, 0) / loud.length);
  return { frames, n, power, gain: Math.min(4, Math.max(0.3, 0.13 / Math.max(rms, 1e-4))) };
}

const count = (text, re) => (text.match(re) ?? []).length;
// letters stand in for time; syllables, word breaks, digits and pauses add to it
const spokenLength = (text, t = text.toLowerCase()) => count(t, /[a-zà-ÿ]/g) + count(t, /[aeiouyà-ÿ]+/g) * 0.5
  + count(t, /\d/g) * 4 + count(t, / /g) + count(t, /[,.?!:;]/g) * 2;

/**
 * Seconds [from, to] of the blanks (odd parts) of `gap` inside a spoken line. An estimate: checked
 * against recognised word times it is 0.08 s off in the middle case, 0.3 s in the worst tenth.
 * `cut`: the line was cut from running speech, so its edges hold bits of the neighbours.
 */
export function holes(gap, { power, n }, cut) {
  const floor = Math.max(...power) * 0.0035, voiced = [];
  for (let f = Math.round((cut ? 0.08 : 0) * FPS); f < n - Math.round((cut ? 0.25 : 0) * FPS); f++) if (power[f] > floor) voiced.push(f);
  if (!voiced.length) return [];
  const lengths = gap.map((part) => spokenLength(part)), total = lengths.reduce((a, b) => a + b, 0);
  const at = (share) => voiced[Math.min(voiced.length - 1, Math.max(0, Math.round(share * (voiced.length - 1))))] / FPS;
  const out = [];
  let before = 0;
  gap.forEach((part, i) => {
    if (i % 2) out.push([Math.max(0, at(before / total) - 0.25), Math.min(n / FPS, at((before + lengths[i]) / total) + 0.15)]);
    before += lengths[i];
  });
  return out;
}
