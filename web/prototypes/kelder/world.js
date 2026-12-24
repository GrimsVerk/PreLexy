// The dark. Rooms are traced once per camera position into a grid of cells; each cell remembers
// where on which stone it lies. Every frame the lamps light those cells and the letters show.
import { ROOMS, STONE, FLOOR, WATER, WOOD, TILE, IRON, LAMP, PAPER, TABLE, RADIO, FRAME, BOARDS, hit } from './rooms.js';
import { FACE, SHADES, glyph, shade, sheet } from './glyphs.js';

const { abs, min, max, floor, sin, cos, exp, sqrt, round } = Math;
const clamp = (v, a = 0, b = 1) => min(b, max(a, v));
const hash = (n) => { n = Math.imul(n ^ (n >>> 15), 0x2c1b3c6d); n = Math.imul(n ^ (n >>> 12), 0x297a2d39); return ((n ^ (n >>> 15)) >>> 0) / 4294967296; };
const mix = (a, b, c) => Math.imul(a, 73856093) ^ Math.imul(b, 19349663) ^ Math.imul(c, 83492791);
const names = {};
export const ease = (k) => (k < 0.5 ? 2 * k * k : 1 - (2 - 2 * k) ** 2 / 2);

export class World {
  constructor(base, top) {
    this.base = base; this.top = top;
    this.g = base.getContext('2d', { alpha: false });
    this.o = top.getContext('2d');
    this.lamps = []; this.things = []; this.flying = []; this.draws = new Set();
    this.room = ROOMS.hal; this.cam = { x: 0, y: 2, z: 0, pitch: 0, yaw: 0 };
    this.bank = []; this.door = 0; this.dim = 1; this.night = 0; this.exposure = 1; this.still = false;
    this.pointer = { x: 0, y: 0, i: 0, want: 0, at: null };
    this.het = { near: 0, want: 0, side: 1, seen: 1, hidden: true, letters: 'het', small: false };
    this.dust = Array.from({ length: 150 }, (_, i) => ({ x: hash(i * 3 + 1) * 8 - 4, y: hash(i * 5 + 2) * 3.4, z: hash(i * 7 + 3) * 9 + 1, p: hash(i + 9) * 6.28, c: glyph('aeiodhtnrslkg'[i % 13]) }));
    this.time = 0; this.bottom = 0; this.dirty = true;
  }

  setBank(words) {
    this.bank = words.map((w) => Uint8Array.from([...(w + ' ')].map(glyph)));
    this.dirty = true;
  }

  /** `bottom`: css pixels at the foot of the screen taken by the letter stones. */
  resize(bottom = this.bottom) {
    const W = innerWidth, H = innerHeight, r = min(2, devicePixelRatio || 1);
    this.bottom = bottom; this.W = W; this.H = H; this.r = r;
    this.view = H - bottom;
    const cw = max(6, round((W < 700 ? 4.4 : r > 1.4 ? 5.4 : 6.2) * r)), ch = round(cw * 1.72);
    for (const c of [this.base, this.top]) { c.width = round(W * r); c.height = round(H * r); }
    if (this.cw !== cw || !this.sheet) { this.cw = cw; this.ch = ch; this.sheet = sheet(cw, ch); }
    this.cols = Math.ceil((W * r) / cw); this.rows = Math.ceil((this.view * r) / ch);
    const n = (this.n = this.cols * this.rows);
    for (const k of ['T', 'PX', 'PY', 'PZ', 'NX', 'NY', 'NZ', 'A', 'L', 'S']) this[k] = new Float32Array(n);
    this.C = new Uint8Array(n); this.M = new Uint8Array(n); this.wetness = new Uint8Array(n);
    this.oc = new Uint8Array(n); this.pc = new Uint8Array(n); this.ps = new Uint8Array(n);
    this.grain = Float32Array.from({ length: n }, (_, i) => hash(i + 77));
    this.f = 0.5 * (W * 0.55 + this.view * 0.92) * r;
    this.small = document.createElement('canvas');
    this.small.width = Math.ceil(W / 9); this.small.height = Math.ceil(H / 9);
    for (const l of this.lamps) l.shadow = null;
    this.g.fillStyle = '#000'; this.g.fillRect(0, 0, this.base.width, this.base.height);
    this.dirty = true;
  }

  enter(name, z = 0) {
    this.name = name; this.room = ROOMS[name];
    this.lamps = []; this.things = []; this.door = 0;
    Object.assign(this.cam, { x: 0, y: this.room.eye, z, pitch: 0, yaw: 0 });
    this.dirty = true;
  }

  // --- tracing -------------------------------------------------------------

  trace(quick = false) {
    const { cols, rows, cw, ch, f, cam, room, T, PX, PY, PZ, NX, NY, NZ, A, C, M, wetness } = this;
    const map = room.map, oy = (this.view * this.r) / 2, ox = (this.W * this.r) / 2;
    const cp = cos(cam.pitch), sp = sin(cam.pitch), cyw = cos(cam.yaw), syw = sin(cam.yaw), e = 0.02;
    for (let r = 0, i = 0; r < rows; r++) {
      const vy = (oy - (r + 0.5) * ch) / f;
      let run = -1, at = 0, word = null;
      for (let c = 0; c < cols; c++, i++) {
        const vx = ((c + 0.5) * cw - ox) / f, len = 1 / sqrt(vx * vx + vy * vy + 1);
        const y1 = vy * cp + sp, z1 = cp - vy * sp;
        let dx = (vx * cyw + z1 * syw) * len, dy = y1 * len, dz = (z1 * cyw - vx * syw) * len;
        let px = cam.x, py = cam.y, pz = cam.z, t = 0.05, d = 0;
        for (let k = 0; k < 64; k++) {
          d = map(px + dx * t, py + dy * t, pz + dz * t);
          if (d < 0.004 * t || t > 60) break;
          t += d;
        }
        let m = hit.m, x = px + dx * t, y = py + dy * t, z = pz + dz * t, alb = 1;
        T[i] = t; wetness[i] = 0;
        if (m === WATER) {
          // what the water shows is the room above it
          wetness[i] = 1; alb = 0.6; dy = -dy; px = x; py = 0.02; pz = z;
          let s = 0.1;
          for (let k = 0; k < 36; k++) { d = map(px + dx * s, py + dy * s, pz + dz * s); if (d < 0.006 * s + 0.004 || s > 40) break; s += d; }
          m = hit.m; x = px + dx * s; y = py + dy * s; z = pz + dz * s; t += s;
          if (m === WATER) m = STONE;
        }
        const d0 = map(x, y, z);
        let nx = map(x + e, y, z) - d0, ny = map(x, y + e, z) - d0, nz = map(x, y, z + e) - d0;
        const nl = 1 / (sqrt(nx * nx + ny * ny + nz * nz) || 1); nx *= nl; ny *= nl; nz *= nl;
        PX[i] = x; PY[i] = y; PZ[i] = z; NX[i] = nx; NY[i] = ny; NZ[i] = nz; M[i] = m;

        // which stone, plank or tile is this?
        const ax = abs(nx), ay = abs(ny), az = abs(nz), foot = (t * cw) / f;
        const u = ax > ay && ax > az ? z : x, v = ay >= ax && ay >= az ? z : y;
        let id = 0, joint = 0;
        let fixed = room.names?.[m];
        if (m === PAPER) {
          const s = floor(u / 0.34); id = mix(s, 1, 4); alb *= z > 9.3 && abs(x - 1.5) < 1.24 && abs(y - 1.95) < 0.64 ? 0 : (s & 1 ? 0.34 : 0.17);
        } else if (m === RADIO) {
          const q = Math.hypot(x - 0.98, y - 1.16); id = 8; alb = q < 0.21 ? (floor(q * 26) & 1 ? 1.5 : 0.25) : x > 1.27 && x < 1.55 && y > 1.2 && y < 1.32 ? 4 : 0.85;
        } else if (m === TABLE || m === FRAME) { id = 9; alb = 0.8; } else if (m === BOARDS) { const a = floor(x / 0.42); id = mix(a, 1, 6); alb = 0.3 + 0.3 * hash(id); joint = abs(x / 0.42 - a - 0.5) > 0.46 ? 1 : 0; } else if (m === STONE) {
          const row = floor(v / 0.42), uu = u + (row & 1) * 0.55 + hash(row) * 0.3, col = floor(uu / 1.1);
          id = mix(row, col, ax > az ? 3 : 5);
          const fu = uu / 1.1 - col, fv = v / 0.42 - row;
          joint = max(clamp((0.035 - min(fu, 1 - fu)) * 30), clamp((0.09 - min(fv, 1 - fv)) * 14));
          alb *= 0.55 + 0.45 * hash(id + 11);
        } else if (m === FLOOR) {
          const a = floor(u / 1.3), b = floor(v / 1.3), fu = u / 1.3 - a, fv = v / 1.3 - b;
          id = mix(a, b, 7); joint = clamp((0.04 - min(fu, 1 - fu, fv, 1 - fv)) * 26);
          alb *= room === ROOMS.keuken ? ((a + b) & 1 ? 1 : 0.22) : 0.5 + 0.35 * hash(id);
        } else if (m === TILE) {
          const a = floor(u / 0.8), b = floor(v / 0.8), fu = u / 0.8 - a - 0.5, fv = v / 0.8 - b - 0.5;
          id = mix(a, b, 9); joint = clamp((abs(fu) > 0.46 || abs(fv) > 0.46) ? 1 : 0);
          const q = Math.hypot(fu, fv), figure = hash(id) > 0.6 && abs(q - 0.2 - 0.07 * sin(6 * Math.atan2(fu, fv) + id)) < 0.05;
          alb *= figure ? 0.3 : 0.95;
        } else if (m === WOOD) {
          const a = floor((ay > 0.5 ? x : ax > az ? y : x) / 0.32); id = mix(a, floor((ay > 0.5 || ax > az ? z : y) / 2.4), 13);
          alb *= 0.45 + 0.35 * hash(id) + 0.12 * sin(u * 23 + v * 9 + hash(id) * 40);
        } else if (m === LAMP) { id = 3; alb = 9; } else { id = mix(floor(v * 5), 1, m); alb *= m === IRON ? 0.9 : 0.6; }

        // the door in the end wall
        if (nz < -0.8 && z > room.end - 0.25 && room !== ROOMS.kamer && room !== ROOMS.hal) {
          const w = abs(x), topY = y - 1.55, arch = topY > 0 ? Math.hypot(x, topY) : w;
          if (arch < 1.06 && y > -0.1) {
            fixed = 'deur';
            if (arch > 0.92) { alb = 1; id = 21; joint = 0; }
            else if (x < -0.92 + 1.84 * this.door) { alb = 0; id = 0; joint = 0; }
            else {
              const plank = floor((x + 5) / 0.23); id = mix(plank, 2, 2);
              alb = 0.5 + 0.3 * hash(id); joint = abs((x + 5) / 0.23 - plank - 0.5) > 0.44 ? 0.8 : 0;
              if (abs(y - 0.55) < 0.07 || abs(y - 1.75) < 0.07) { alb = 1; id = 5; joint = 0; }
              if (Math.hypot(x - 0.62, y - 1.15) < 0.09) { alb = 2; id = 6; }
            }
          }
        }
        if (foot > 0.09) joint *= clamp(1.6 - foot * 7);
        A[i] = alb * (1 - joint * 0.86) * exp(-t * 0.012);

        // letters run along each stone, so every stone reads as words
        const key = mix(id, wetness[i] ? r : floor(v / max(0.12, foot * 1.72)), 1);
        if (key !== run) { run = key; at = 0; word = fixed ? (names[fixed] ??= Uint8Array.from([...`${fixed} `].map(glyph))) : this.bank.length ? this.bank[floor(hash(key) * this.bank.length)] : null; }
        if (word) { C[i] = word[at % word.length]; at++; if (at === word.length && fixed) at = 0; else if (at === word.length) { word = this.bank[floor(hash(key + at + c) * this.bank.length)]; at = 0; } }
        if (!C[i] && !fixed) C[i] = m === WOOD ? glyph('|') : wetness[i] ? glyph('~') : glyph('.');
        if (wetness[i] && (r + c * 3) % 5 === 0) C[i] = glyph('~');
      }
    }
    for (const l of this.lamps) l.shadow = null;
    this.quick = quick;
  }

  /** How much of a lamp each cell can see. */
  shadowOf(l) {
    const { n, PX, PY, PZ, NX, NY, NZ } = this, map = this.room.map, out = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      let x = PX[i] + NX[i] * 0.06, y = PY[i] + NY[i] * 0.06, z = PZ[i] + NZ[i] * 0.06;
      let dx = l.x - x, dy = l.y - y, dz = l.z - z;
      const dist = sqrt(dx * dx + dy * dy + dz * dz);
      if (dist > 26) continue;
      dx /= dist; dy /= dist; dz /= dist;
      let s = 1, t = 0.08;
      for (let k = 0; k < 14 && t < dist - 0.3; k++) {
        const d = map(x + dx * t, y + dy * t, z + dz * t);
        if (d < 0.01) { s = 0; break; }
        s = min(s, (7 * d) / t); t += max(0.06, d);
      }
      out[i] = clamp(s);
    }
    return out;
  }

  /** A lamp: position, power now, power it decays to, radius the light has reached. */
  lamp(x, y, z, { i = 0, rest = 0.5, fade = 0.5, r = 60, shadows = true, flicker = 1 } = {}) {
    const l = { x, y, z, i, rest, fade, r, grow: 0, shadows, flicker, seed: hash(this.lamps.length * 91 + 5) * 50, shadow: null };
    this.lamps.push(l);
    return l;
  }
  /** Light bursts out of a lamp as a wave that crosses the room. */
  bloom(l, power, rest, speed = 15) {
    Object.assign(l, { i: power, rest, r: this.still ? 60 : 0.4, grow: this.still ? 0 : speed });
  }

  // --- places --------------------------------------------------------------

  /** Screen pixel (css) of a point in the room, with its distance. */
  project(x, y, z) {
    const { cam, f, r } = this, cy = cos(cam.yaw), sy = sin(cam.yaw), cp = cos(cam.pitch), sp = sin(cam.pitch);
    const rx = x - cam.x, ry = y - cam.y, rz = z - cam.z;
    const vx = rx * cy - rz * sy, z1 = rx * sy + rz * cy, vy = ry * cp - z1 * sp, vz = ry * sp + z1 * cp;
    return { x: this.W / 2 + (vx / vz) * (f / r), y: this.view / 2 - (vy / vz) * (f / r), d: vz };
  }

  async walk(to, ms, onStep) {
    const from = { ...this.cam };
    if (this.still) { await this.fade(0, 200); Object.assign(this.cam, to); this.dirty = true; await this.fade(1, 300); return; }
    const begin = performance.now(), steps = max(1, round(ms / 520));
    let step = 0;
    await new Promise((done) => {
      this.motion = (now) => {
        const k = clamp((now - begin) / ms), s = ease(k);
        for (const a of ['x', 'z', 'yaw', 'pitch']) if (a in to) this.cam[a] = from[a] + (to[a] - from[a]) * s;
        this.cam.y = from.y + ((to.y ?? from.y) - from.y) * s + abs(sin(k * steps * Math.PI)) * 0.05 * sin(k * Math.PI);
        if (floor(k * steps) > step) { step = floor(k * steps); onStep?.(step); }
        this.dirty = true;
        if (k === 1) { this.motion = null; done(); }
      };
    });
  }
  fade(to, ms) {
    const from = this.dim, begin = performance.now();
    return new Promise((done) => {
      this.fader = (now) => { const k = clamp((now - begin) / ms); this.dim = from + (to - from) * k; if (k === 1) { this.fader = null; done(); } };
    });
  }

  // --- every frame ---------------------------------------------------------

  frame(now) {
    const dt = min(0.1, (now - (this.last ?? now)) / 1000); this.last = now; this.time += dt;
    this.motion?.(now); this.fader?.(now);
    if (this.dirty) { this.dirty = false; this.trace(!!this.motion); }
    this.light(dt);
    for (const t of this.things) this.thing(t, dt);
    this.shape(dt); if (this.ripple) this.rings();
    this.ink();
    this.above(dt, now);
  }

  light(dt) {
    const { n, PX, PY, PZ, NX, NY, NZ, A, L, S, C, oc, wetness, cols } = this, t = this.time, K = [];
    for (const l of this.lamps) {
      l.i += (l.rest - l.i) * (1 - exp(-dt * l.fade));
      if (l.grow) { l.r += l.grow * dt; if (l.r > 60) l.grow = 0; }
      if (l.i < 0.01) continue;
      if (l.shadows && !l.shadow && !this.motion) l.shadow = this.shadowOf(l);
      const w = this.still ? 0 : l.flicker, q = t + l.seed;
      K.push({ l, p: l.i * (1 + w * (0.07 * sin(q * 7.1) + 0.05 * sin(q * 12.7 + sin(q * 3)) + 0.05 * sin(q * 2.3))) });
    }
    const pt = this.pointer;
    pt.i += (pt.want - pt.i) * (1 - exp(-dt * 5)); pt.want *= exp(-dt * 0.35);
    if (pt.i > 0.02) {
      const c = clamp(floor((pt.x * this.r) / this.cw), 0, cols - 1), r = clamp(floor((pt.y * this.r) / this.ch), 0, this.rows - 1), j = r * cols + c;
      const aim = { x: PX[j] + NX[j] * 0.7, y: PY[j] + NY[j] * 0.7, z: PZ[j] + NZ[j] * 0.7 - 0.2 };
      if (!pt.at || abs(aim.z - pt.at.z) > 6) pt.at = aim;
      const k = 1 - exp(-dt * 9);
      for (const a of ['x', 'y', 'z']) pt.at[a] += (aim[a] - pt.at[a]) * k;
      K.push({ l: { ...pt.at, r: 60, shadow: null }, p: pt.i * (1 + 0.08 * sin(t * 9)) });
    }
    if (this.hand > 0.01) {
      const { cam } = this;
      K.push({ l: { x: cam.x + sin(cam.yaw) * 1.5, y: cam.y - 0.55, z: cam.z + cos(cam.yaw) * 1.5, r: 60, shadow: null }, p: this.hand * (1 + (this.still ? 0 : 0.06 * sin(t * 8.3))) });
    }
    L.fill(this.night);
    for (let i = 0; i < n; i++) L[i] *= A[i];
    for (const { l, p } of K) {
      const lx = l.x, ly = l.y, lz = l.z, R = l.r, R2 = R * R, sh = l.shadow, moving = l.grow > 0;
      for (let i = 0; i < n; i++) {
        const dx = lx - PX[i], dy = ly - PY[i], dz = lz - PZ[i], d2 = dx * dx + dy * dy + dz * dz;
        if (d2 > R2) continue;
        const nd = (dx * NX[i] + dy * NY[i] + dz * NZ[i]) / sqrt(d2 + 0.0001);
        let v = (p * A[i] * max(0, nd * 0.86 + 0.14)) / (1 + d2 * 0.16);
        if (sh) v *= 0.05 + 0.95 * sh[i];
        if (moving) { const edge = R - sqrt(d2); if (edge < 1.6) v = v * (edge / 1.6) + p * 0.11 * A[i] * (1 - edge / 1.6) * (edge / 1.6) * 4; }
        L[i] += v;
      }
    }
    // tone, water, dim
    const ex = 0.62 * this.exposure, calm = this.still ? 0 : 1;
    this.shade ??= [0, 0, 0];
    const band = this.band, sm = this.shade, k0 = 1 - exp(-dt * 5);
    if (band) { if (sm[2] < 0.05) { sm[0] = band[0]; sm[1] = band[1]; } sm[0] += (band[0] - sm[0]) * k0; sm[1] += (band[1] - sm[1]) * k0; }
    sm[2] += ((band ? 1 : 0) - sm[2]) * k0;
    for (let r = 0, i = 0; r < this.rows; r++) {
      const py = ((r + 0.5) * this.ch) / this.r, inBand = clamp((py - sm[0]) / 46 + 0.6) * clamp((sm[1] - py) / 46 + 0.6);
      const veil = this.dim * (1 - 0.86 * inBand * sm[2]); // text needs the dark behind it
      (this.veil ??= [])[r] = 1 - 0.86 * inBand * sm[2];
      const sway = calm * sin(t * 1.5 + r * 0.8) * 1.6, sway2 = calm * sin(t * 0.9 - r * 0.33) * 1.3;
      for (let c = 0; c < cols; c++, i++) {
        let v = L[i];
        if (wetness[i]) { const k = i + round(sway + sway2 + sin(c * 0.4 + t * 1.2) * calm); if (k > r * cols && k < (r + 1) * cols && wetness[k]) v = L[k]; v *= 0.86 + 0.24 * sin(r * 1.9 + t * 2 + sin(c * 0.11 + t)); }
        S[i] = (1 - exp(-v * ex)) * veil;
        oc[i] = C[i];
      }
    }
  }

  /** Something in the dark: a shape cut from letters. English while unknown, Dutch once named. */
  thing(o, dt) {
    const { cols, rows, cw, ch, S, oc, r } = this;
    o.age += dt;
    if (o.to) { const k = 1 - exp(-dt * 3.2); for (const a of ['x', 'y', 'w']) o[a] += (o.to[a] - o[a]) * k; }
    o.lit += (o.want - o.lit) * (1 - exp(-dt * (o.want > o.lit ? 5 : 2.2)));
    o.heat += ((o.want ? o.rest : 0.0) - o.heat) * (1 - exp(-dt * 0.8));
    o.show += (o.shown - o.show) * (1 - exp(-dt * 2.4));
    if (o.show < 0.01) return;
    const p = this.project(o.x, o.y, o.z);
    if (p.d < 0.7) return;
    const near = clamp((p.d - 0.7) / 1.4), W = ((o.w * this.f) / p.d), H = W / o.mask.ratio;
    const X = p.x * r, Y = p.y * r, sw = W * 1.7, sh = max(H * 1.7, W * 0.9);
    const c0 = max(0, floor((X - sw / 2) / cw)), c1 = min(cols - 1, floor((X + sw / 2) / cw));
    const r0 = max(0, floor((Y - sh / 2) / ch)), r1 = min(rows - 1, floor((Y + sh / 2) / ch));
    const { a, l, w: mw, h: mh } = o.mask, t = o.age, lit = o.lit, move = this.still ? null : o.fx, tau = o.want ? this.time - o.litAt : -1;
    const q = [0, 0, 1], en = o.en, nl = o.nl, breathe = this.still ? 0 : 0.012 * sin(t * 1.1);
    for (let rr = r0; rr <= r1; rr++) for (let c = c0; c <= c1; c++) {
      let u = ((c + 0.5) * cw - X) / W, v = ((rr + 0.5) * ch - Y) / H;
      u *= 1 + breathe; v *= 1 - breathe;
      q[2] = 1;
      if (move && tau >= 0) { q[0] = u; q[1] = v; move(q, tau, lit); u = q[0]; v = q[1]; }
      const i = rr * cols + c, away = max(0, 1 - 1.35 * max(abs(((c + 0.5) * cw - X) / sw), abs(((rr + 0.5) * ch - Y) / sh)) * 1.45);
      S[i] *= 1 - 0.8 * o.show * near * min(1, away * 2.2); // the room steps back behind it
      if (u < -0.5 || u >= 0.5 || v < -0.5 || v >= 0.5 || q[2] <= 0) continue;
      const j = floor((v + 0.5) * mh) * mw + floor((u + 0.5) * mw), al = a[j];
      if (al < 0.3) continue;
      const g = this.grain[i], turned = g < lit * 1.05;
      const lum = l[j];
      const dark = (0.17 + 0.44 * lum * lum) * (0.8 + 0.2 * sin(t * 0.9 + rr * 0.3 + c * 0.11));
      const bright = 0.16 + 0.2 * lum + (0.06 + 0.8 * lum * lum) * o.heat;
      const val = (turned ? bright : dark) * o.show * near * q[2] * this.dim * al * this.veil[rr];
      S[i] = val;
      const text = turned ? nl : en;
      oc[i] = text[(c + rr * (text.length % 2 ? 2 : 3)) % text.length] || text[0];
    }
  }

  /** HET. It is mostly a place where the light does not go. */
  shape(dt) {
    const h = this.het;
    h.near += clamp(h.want - h.near, -dt * 0.9, dt * 0.12);
    h.vis = (h.vis ?? 0) + ((h.hidden ? 0 : 1) - (h.vis ?? 0)) * (1 - exp(-dt * 2));
    if (h.vis < 0.02 || !h.mask) return;
    const { cols, rows, cw, ch, S, oc, r, T, cam } = this, t = this.time;
    const dist = h.at ? h.at.z - cam.z : 12.5 - 10.2 * h.near, x = h.at ? h.at.x : cam.x + h.side * (1.1 + 0.55 * dist * (this.view > this.W ? 0.32 : 0.55)) * (0.65 + 0.35 * (1 - h.near));
    const tall = h.small ? 1.25 : 2.75, p = this.project(x, (h.at?.y ?? 0) + tall / 2, cam.z + dist);
    if (p.d < 0.5) return;
    const H = (tall * this.f) / p.d, W = H * h.mask.ratio, X = p.x * r, Y = p.y * r;
    this.hetAt = { x: p.x, y: p.y - (H / r) * 0.3, size: H / r };
    const r0 = max(0, floor((Y - H / 2) / ch)), r1 = min(rows - 1, floor((Y + H / 2) / ch)), c0 = max(0, floor((X - W * 0.7) / cw)), c1 = min(cols - 1, floor((X + W * 0.7) / cw));
    const { a, w: mw, h: mh } = h.mask, text = h.text ?? [glyph('h'), glyph('e'), glyph('t'), 0], breath = sin(t * 1.5) * (this.still ? 0 : 1);
    for (let rr = r0; rr <= r1; rr++) {
      const v = ((rr + 0.5) * ch - Y) / H + 0.5, wob = this.still ? 0 : sin(v * 9 + t * 0.8) * 0.022 + sin(v * 23 - t * 1.3) * 0.012;
      for (let c = c0; c <= c1; c++) {
        const i = rr * cols + c;
        if (T[i] < p.d - 0.4) continue;
        const u = (((c + 0.5) * cw - X) / W) * (1 - 0.035 * breath * (1 - v)) + 0.5 + wob;
        if (u < 0 || u >= 1 || v < 0 || v >= 1) continue;
        const al = a[floor(v * mh) * mw + floor(u * mw)] * h.vis;
        if (al < 0.12) continue;
        const word = text[(c + rr * 7) % text.length];
        const rim = al < 0.75 ? S[i] * 0.55 : 0;
        const body = word ? (0.075 + 0.035 * sin(t * 1.2 + rr * 0.4 + this.grain[i] * 6) + 0.07 * (h.full ?? 0)) * (this.grain[i] > 0.35 ? 1 : 0.4) * (h.glow ?? 1) : 0;
        S[i] = S[i] * (1 - al) + max(rim, body * this.dim);
        oc[i] = word || oc[i];
      }
    }
    // eyes
    const blink = sin(t * 0.7) > 0.985 || h.shut ? 0 : 1, er = h.small ? 0.055 : 0.022;
    for (const s of [-1, 1]) {
      const ex = X + W * (h.small ? 0.12 : 0.055) * s + (h.small ? 0 : -W * 0.02 * h.side), ey = Y - H * (h.small ? 0.12 : 0.36), rad = max(cw * 0.7, H * er);
      for (let rr = floor((ey - rad) / ch); rr <= floor((ey + rad) / ch); rr++) for (let c = floor((ex - rad) / cw); c <= floor((ex + rad) / cw); c++) {
        if (rr < 0 || c < 0 || rr >= rows || c >= cols) continue;
        const i = rr * cols + c, q = Math.hypot((c + 0.5) * cw - ex, (rr + 0.5) * ch - ey) / rad;
        if (q > 1.05 || T[i] < p.d - 0.4) continue;
        const pupil = h.small && q < 0.45;
        S[i] = pupil ? 0 : (0.42 + 0.25 * h.near) * blink * h.vis * this.dim; oc[i] = glyph('o');
      }
    }
  }

  /** A word heard in the dark: circles of letters widen from the one who said it. */
  rings() {
    const { cols, rows, cw, ch, S, oc, r } = this, age = this.time - this.ripple.from, cx = this.W / 2 * r, cy = (this.hetAt?.y ?? this.view * 0.3) * r;
    if (age > 2.6) return;
    const say = 'hoor';
    for (let rr = 0, i = 0; rr < rows; rr++) for (let c = 0; c < cols; c++, i++) {
      const d = Math.hypot((c + 0.5) * cw - cx, ((rr + 0.5) * ch - cy) * 1.15) / r;
      for (let k = 0; k < 4; k++) {
        const R = (age - k * 0.17) * 330, q = abs(d - R);
        if (R > 24 && q < 9) { const v = (1 - q / 9) * 0.62 * exp(-age * 1.1) * (1 - k * 0.15) * (this.band && (rr + 0.5) * ch / r > this.band[0] ? 0.25 : 1); if (v > S[i]) { S[i] = v; oc[i] = glyph(say[(c + rr) % 4]); } }
      }
    }
  }

  ink() {
    const { g, n, cols, S, oc, pc, ps, grain, cw, ch, sheet } = this, top = SHADES - 1;
    g.fillStyle = '#000';
    for (let i = 0; i < n; i++) {
      const s = S[i] < 0.02 ? 0 : min(top, floor(S[i] * top + grain[i] * 0.95)), c = s ? oc[i] : 0;
      if (s === ps[i] && c === pc[i]) continue;
      const x = (i % cols) * cw, y = floor(i / cols) * ch;
      g.fillRect(x, y, cw, ch);
      if (s && c) g.drawImage(sheet, c * cw, s * ch, cw, ch, x, y, cw, ch);
      ps[i] = s; pc[i] = c;
    }
  }

  above(dt, now) {
    const { o, r, small, W, H, cw, ch } = this;
    o.setTransform(1, 0, 0, 1, 0, 0);
    o.clearRect(0, 0, this.top.width, this.top.height);
    const b = small.getContext('2d');
    b.globalCompositeOperation = 'copy'; b.imageSmoothingEnabled = true; b.drawImage(this.base, 0, 0, small.width, small.height);
    o.imageSmoothingEnabled = true; o.globalAlpha = 0.6; o.drawImage(small, 0, 0, this.top.width, this.top.height); o.globalAlpha = 1;
    // dust: letters nobody used
    const { cam } = this;
    for (const d of this.dust) {
      const k = this.still ? 0 : this.time;
      const x = cam.x + d.x + sin(k * 0.13 + d.p) * 0.6, y = ((d.y - k * 0.035) % 3.4 + 3.4) % 3.4, z = cam.z + 0.8 + (((d.z - cam.z) % 9) + 9) % 9;
      let v = 0;
      for (const l of this.lamps) { const q = (l.x - x) ** 2 + (l.y - y) ** 2 + (l.z - z) ** 2; if (l.i > 0.05 && q < l.r * l.r) v += l.i / (1 + q * 0.5); }
      if (this.hand) v += this.hand * 0.4 / (1 + (x - cam.x) ** 2 + (z - cam.z - 1.5) ** 2);
      v = (1 - exp(-v * 0.35)) * this.dim;
      if (v < 0.05) continue;
      const p = this.project(x, y, z);
      if (p.y > this.view) continue;
      o.drawImage(this.sheet, d.c * cw, min(SHADES - 1, floor(v * SHADES)) * ch, cw, ch, p.x * r, p.y * r, cw, ch);
    }
    o.setTransform(r, 0, 0, r, 0, 0);
    this.flying = this.flying.filter((q) => this.fly(q, now));
    for (const f of this.draws) f(o, now, dt);
  }

  /** Letters that travel: stolen, or won back. */
  send(text, from, to, { ms = 900, size = 40, v = 0.8, end = 0.3 } = {}) {
    if (this.still) return;
    [...text].forEach((c, i) => this.flying.push({ c, from: { x: from.x + (i - text.length / 2) * size * 0.5, y: from.y }, to, size, v, end, begin: performance.now() + i * 55, ms, bend: (hash(i + text.length) - 0.5) * 260 }));
  }
  fly(q, now) {
    const k = clamp((now - q.begin) / q.ms), s = k * k * (3 - 2 * k), o = this.o;
    const x = q.from.x + (q.to.x - q.from.x) * s, y = q.from.y + (q.to.y - q.from.y) * s + sin(k * Math.PI) * q.bend * 0.5;
    o.save(); o.translate(x, y); o.rotate(sin(k * 5 + q.bend) * 0.8 * sin(k * Math.PI)); o.textAlign = 'center';
    o.font = `600 ${q.size * (1 + (q.end - 1) * s)}px ${FACE}, serif`; o.fillStyle = shade(q.v * (1 - 0.5 * k)); o.fillText(q.c, 0, 0); o.restore();
    return k < 1;
  }
}
