// Every drum and synth sound, computed once as samples. Nothing here is recorded.
const TAU = Math.PI * 2;
const { sin, exp, tanh, abs, max, min, random } = Math;

/** Band-limited sawtooth: no digital whistle on high notes. */
function saw() {
  let phase = random();
  return (step) => {
    phase += step;
    if (phase >= 1) phase -= 1;
    let v = 2 * phase - 1;
    if (phase < step) { const t = phase / step; v -= t + t - t * t - 1; }
    else if (phase > 1 - step) { const t = (phase - 1) / step; v -= t * t + t + t + 1; }
    return v;
  };
}

/** State-variable filter; returns [low, band, high]. */
function filter(sr) {
  let low = 0;
  let band = 0;
  return (x, freq, q = 0.8) => {
    const f = 2 * sin(Math.PI * min(freq, sr / 6.5) / sr);
    low += f * band;
    const high = x - low - band / q;
    band += f * high;
    return [low, band, high];
  };
}

function render(ctx, seconds, peak, make) {
  const sr = ctx.sampleRate;
  const n = Math.ceil(seconds * sr);
  const buffer = ctx.createBuffer(1, n, sr);
  const out = buffer.getChannelData(0);
  const next = make(sr);
  let top = 0;
  for (let i = 0; i < n; i++) { out[i] = next(i / sr); top = max(top, abs(out[i])); }
  const fade = Math.floor(sr * 0.004);
  for (let i = 0; i < n; i++) out[i] *= (peak / (top || 1)) * min(1, (n - i) / fade);
  return buffer;
}

/** The kick. `drive` takes it from a polite thud to a Rotterdam slab: sine, clip, nasal band, clip again. */
function kick(ctx, { root, drive, second, hold, nose }) {
  return render(ctx, hold + 0.16, 0.98, (sr) => {
    let phase = 0;
    const mid = filter(sr);
    const top = filter(sr);
    const floor = filter(sr);
    return (t) => {
      const f = root * (1 + 9 * exp(-t / 0.009) + 1.9 * exp(-t / 0.042) + 0.12 * exp(-t / 0.2));
      phase += f / sr;
      const amp = t < hold ? 1 : exp(-(t - hold) / 0.03);
      let x = sin(TAU * phase) * amp + (random() - 0.5) * exp(-t / 0.0018);
      x = tanh(x * drive + 0.12 * amp) - tanh(0.12 * amp);
      const [, band] = mid(x, nose * (1 + 1.2 * exp(-t / 0.06)), 1.6);
      x = tanh((x * 0.8 + band * 1.1) * second);
      x = top(x, 6800, 0.7)[0];
      return floor(x, 34, 0.8)[2] * (0.72 + 0.6 * exp(-t / 0.045));
    };
  });
}

const noise = () => random() * 2 - 1;

export function sounds(ctx, root = 49) {
  const s = {};
  s.kickSoft = kick(ctx, { root, drive: 1.3, second: 0.9, hold: 0.1, nose: 180 });
  s.kickHard = kick(ctx, { root, drive: 3.2, second: 1.6, hold: 0.17, nose: 240 });
  s.kickGabber = kick(ctx, { root, drive: 14, second: 4.2, hold: 0.23, nose: 330 });
  s.clap = render(ctx, 0.28, 0.8, (sr) => {
    const f = filter(sr);
    return (t) => {
      let env = exp(-max(0, t - 0.026) / 0.06) * (t > 0.026 ? 1 : 0);
      for (const d of [0, 0.009, 0.018]) if (t >= d) env += 0.8 * exp(-(t - d) / 0.003);
      return tanh(f(noise() * env, 1500, 1.1)[1] * 2.4);
    };
  });
  s.snare = render(ctx, 0.2, 0.75, (sr) => {
    const f = filter(sr);
    let p = 0;
    return (t) => {
      p += (190 + 160 * exp(-t / 0.01)) / sr;
      return tanh((f(noise(), 1900, 0.8)[2] * 0.7 * exp(-t / 0.06) + sin(TAU * p) * exp(-t / 0.045)) * 1.8);
    };
  });
  const metal = (seconds, decay, cut, peak) => render(ctx, seconds, peak, (sr) => {
    const f = filter(sr);
    const tones = [317, 421, 547, 685, 823, 1009].map((h) => h * 7.3);
    return (t) => {
      let x = 0;
      for (const h of tones) x += (t * h) % 1 < 0.5 ? 1 : -1;
      return f(x * 0.12 + noise() * 0.5, cut, 0.8)[2] * exp(-t / decay);
    };
  });
  s.hat = metal(0.07, 0.016, 6500, 0.5);
  s.open = metal(0.2, 0.06, 5600, 0.55);
  s.ride = metal(0.3, 0.1, 4200, 0.45);
  s.crash = metal(1.8, 0.5, 2600, 0.7);
  s.tick = render(ctx, 0.05, 0.6, (sr) => (t) => sin(TAU * 1250 * t) * exp(-t / 0.007));
  s.tock = render(ctx, 0.06, 0.6, (sr) => (t) => sin(TAU * 830 * t) * exp(-t / 0.01));
  // pad touch: a short tuned block of wood, pitched per pad
  s.block = render(ctx, 0.16, 0.7, (sr) => (t) => (sin(TAU * 392 * t) + 0.5 * sin(TAU * 1063 * t) * exp(-t / 0.01)) * exp(-t / 0.035));
  s.bass = render(ctx, 0.34, 0.85, (sr) => {
    const a = saw();
    const f = filter(sr);
    let p = 0;
    return (t) => {
      p += (root * 2) / sr;
      const x = a((root * 2) / sr) * 0.7 + sin(TAU * p) * 0.8;
      return tanh(f(x, 260 + 2600 * exp(-t / 0.045), 1.8)[0] * 2.2) * min(1, t / 0.002) * (t < 0.2 ? 1 : exp(-(t - 0.2) / 0.03));
    };
  });
  // hoover: stacked saws an octave and a fifth apart, sliding up into the note
  s.hoover = render(ctx, 0.6, 0.8, (sr) => {
    const parts = [0.5, 0.503, 1, 1.007, 0.993, 1.5, 2.01].map((r) => [saw(), r]);
    const f = filter(sr);
    return (t) => {
      const bend = 2 ** ((-7 * exp(-t / 0.035) + 0.25 * sin(TAU * 6.5 * t)) / 12);
      let x = 0;
      for (const [o, r] of parts) x += o((root * 4 * r * bend) / sr);
      return tanh(f(x * 0.45, 900 + 4200 * min(1, t / 0.05), 1.2)[0] * 1.5) * min(1, t / 0.003) * (t < 0.42 ? 1 : exp(-(t - 0.42) / 0.05));
    };
  });
  // lead: seven detuned saws, the stadium melody sound
  s.lead = render(ctx, 0.95, 0.75, (sr) => {
    const parts = [-0.19, -0.11, -0.05, 0, 0.06, 0.12, 0.2, 12.05].map((c) => [saw(), 2 ** (c / 12)]);
    const f = filter(sr);
    return (t) => {
      let x = 0;
      for (const [o, r] of parts) x += o((root * 8 * r) / sr);
      return tanh(f(x * 0.4, 2400 + 5200 * exp(-t / 0.12), 0.8)[0] * 1.3) * min(1, t / 0.003) * exp(-t / 0.55);
    };
  });
  s.pluck = render(ctx, 0.22, 0.6, (sr) => {
    const a = saw();
    const f = filter(sr);
    return (t) => f(a((root * 8) / sr), 500 + 5000 * exp(-t / 0.03), 2)[0] * exp(-t / 0.06);
  });
  // wrong: the turntable is unplugged
  s.fall = render(ctx, 0.75, 0.8, (sr) => {
    const a = saw();
    const b = saw();
    const f = filter(sr);
    return (t) => {
      const h = 210 * (1 - t / 0.78) ** 1.7 + 22;
      return tanh(f(a(h / sr) + b((h * 1.06) / sr), 1500 * (1 - t / 0.9) + 90, 1.4)[0] * 1.8) * (t < 0.6 ? 1 : exp(-(t - 0.6) / 0.05));
    };
  });
  s.boom = render(ctx, 1.4, 0.95, (sr) => {
    let p = 0;
    const f = filter(sr);
    return (t) => {
      p += (30 + 70 * exp(-t / 0.12)) / sr;
      return tanh(sin(TAU * p) * 2 * exp(-t / 0.5) + f(noise(), 700 * exp(-t / 0.2) + 60, 0.7)[0] * exp(-t / 0.25));
    };
  });
  return s;
}

/** Rising noise and tone for a build-up of exactly `seconds`. */
export function riser(ctx, seconds) {
  return render(ctx, seconds, 0.6, (sr) => {
    const f = filter(sr);
    const a = saw();
    return (t) => {
      const p = t / seconds;
      return (f(noise(), 300 * 22 ** p, 2.4)[1] * 0.9 + a((98 * 2 ** (p * 3)) / sr) * 0.35 * p) * (0.08 + p * p);
    };
  });
}

export function room(ctx, seconds = 1.6) {
  const sr = ctx.sampleRate;
  const buffer = ctx.createBuffer(2, Math.ceil(seconds * sr), sr);
  for (let c = 0; c < 2; c++) {
    const d = buffer.getChannelData(c);
    let last = 0;
    for (let i = 0; i < d.length; i++) {
      last += (noise() - last) * 0.45;
      d[i] = last * exp((-5.5 * i) / d.length);
    }
  }
  return buffer;
}
