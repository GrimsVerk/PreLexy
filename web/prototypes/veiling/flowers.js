// Every word has its own flower. Petals are curved surfaces in space, lit from the studio window
// and painted stroke by stroke, so a bud can really open and no two words look the same.
import { PIGMENTS, LIGHT, TAU, clamp, lerp, smooth, hash, rng, tone, mix, css, stroke, canvas, impasto } from './paint.js';

const D = Math.PI / 180;

/*
 * A petal: phi (place round the stem), r0 (distance from the axis), len, wid, m (where it is widest),
 * point (0 round tip, 1 sharp), angle from the axis at base and tip when closed [a, b] and open [c, d],
 * bend (cross-section curvature, closed / open), ruffle, waves, frill, late (opens later), skin (pattern).
 */
const ring = (n, make, offset = 0) => Array.from({ length: n }, (_, i) => make(TAU * ((i + offset) / n), i));

const SPECIES = {
  tulip(r) {
    const len = r.in(0.92, 1.1); const wid = r.in(0.4, 0.5); const point = r.in(0.1, 0.8); const flare = r.in(0, 26);
    const row = (off, k, lay) => ring(3, (phi) => ({
      phi: phi + r.in(-0.08, 0.08), layer: lay, r0: 0.05, len: len * r.in(0.96, 1.04), wid: wid * k, m: 0.52, point,
      closed: [48, -13], open: [72, -12 + flare + r.in(-6, 10)], sweep: 0.42, bend: [2.3, 1.55], ruffle: 0.015, waves: 3,
    }), off);
    return { petals: [...row(0, 1, 0), ...row(0.5, 0.96, 1)], heart: { kind: 'pistil', size: 0.13 }, pitch: r.in(8, 24), size: 0.98, stem: 1.1, leaf: 'blade', flameable: 1 };
  },
  rose(r) {
    const petals = [];
    const rows = Math.round(r.in(6, 8));
    for (let k = 0; k < rows; k++) {
      const f = k / (rows - 1); // 0 outside, 1 heart
      const n = Math.round(lerp(6, 4, f));
      petals.push(...ring(n, (phi) => ({
        phi: phi + r.in(-0.16, 0.16), layer: k, r0: lerp(0.1, 0.02, f), len: lerp(0.86, 0.42, f) * r.in(0.92, 1.06), wid: lerp(0.5, 0.26, f), m: 0.66, point: 0.05,
        closed: [58, -18], open: [lerp(86, 40, f ** 0.8), lerp(72, -26, f ** 0.7) + r.in(-8, 8)], sweep: 0.8, bend: [2.2, lerp(1.35, 3.2, f)], ruffle: lerp(0.05, 0.02, f), waves: 3, late: f * 0.45, curl: lerp(34, 0, f),
      }), k * 0.5 + r() * 0.2));
    }
    return { petals, heart: null, pitch: r.in(38, 58), size: 1, stem: 0.9, leaf: 'rose' };
  },
  peony(r) {
    const petals = ring(8, (phi) => ({
      phi: phi + r.in(-0.1, 0.1), layer: 0, r0: 0.1, len: r.in(0.88, 1), wid: 0.44, m: 0.68, point: 0,
      closed: [55, -20], open: [86, 58], sweep: 0.8, bend: [2, 1.1], ruffle: 0.06, waves: 4,
    }));
    for (let k = 1; k < 6; k++) petals.push(...ring(8, (phi) => ({
      phi: phi + r.in(-0.3, 0.3), layer: k, r0: lerp(0.12, 0.02, k / 5), len: lerp(0.74, 0.5, k / 5) * r.in(0.82, 1.1), wid: r.in(0.15, 0.25), m: 0.74, point: 0,
      closed: [40, -22], open: [lerp(76, 20, k / 5), lerp(30, -30, k / 5) + r.in(-16, 16)], sweep: 0.9, bend: [2.4, 1.7], ruffle: 0.075, waves: 4, frill: 0.05, late: k * 0.07,
    }), k * 0.37));
    return { petals, heart: null, pitch: r.in(40, 62), size: 1.08, stem: 0.8, leaf: 'rose' };
  },
  poppy(r) {
    const n = r.pick([3, 4]);
    return {
      petals: [...ring(n, (phi) => ({
        phi: phi + r.in(-0.12, 0.12), layer: 0, r0: 0.04, len: r.in(0.9, 1.02), wid: n > 3 ? 0.68 : 0.8, m: 0.68, point: 0,
        closed: [48, -26], open: [80, 60 + r.in(-14, 12)], sweep: 0.8, bend: [2, 0.8], ruffle: 0.055, waves: 3, blotch: 0.3,
      })), ...ring(n, (phi) => ({
        phi, layer: 1, r0: 0.03, len: 0.78, wid: 0.5, m: 0.72, point: 0,
        closed: [44, -26], open: [62, 36 + r.in(-12, 12)], sweep: 0.8, bend: [2, 1], ruffle: 0.055, waves: 3, blotch: 0.3, late: 0.15,
      }), 0.5)],
      heart: { kind: 'poppy', size: 0.2 }, pitch: r.in(42, 66), size: 1.02, stem: 1.25, leaf: 'fern', bow: 0.35,
    };
  },
  anemone(r) {
    const n = Math.round(r.in(7, 10));
    return {
      petals: [...ring(n, (phi) => ({
        phi: phi + r.in(-0.06, 0.06), layer: 0, r0: 0.07, len: r.in(0.8, 0.92), wid: 0.31, m: 0.58, point: 0.25,
        closed: [44, -22], open: [84, 62], sweep: 1, bend: [2, 1.1], ruffle: 0.025, waves: 2, halo: 0.36,
      })), ...ring(n, (phi) => ({
        phi, layer: 1, r0: 0.05, len: r.in(0.62, 0.74), wid: 0.26, m: 0.58, point: 0.25,
        closed: [40, -22], open: [70, 44], sweep: 1, bend: [2, 1.3], ruffle: 0.025, waves: 2, halo: 0.36, late: 0.12,
      }), 0.5)],
      heart: { kind: 'eye', size: 0.21 }, pitch: r.in(48, 70), size: 0.88, stem: 1, leaf: 'fern',
    };
  },
  iris(r) {
    const beard = 0.4;
    return {
      petals: [...ring(3, (phi) => ({ // falls
        phi, layer: 0, r0: 0.05, len: 1.12, wid: 0.36, m: 0.68, point: 0.05,
        closed: [28, -14], open: [44, 158 + r.in(-10, 10)], sweep: 1.05, bend: [2.2, -0.7], ruffle: 0.045, waves: 4, beard, veins: 1,
      }), 0.25), ...ring(3, (phi) => ({ // standards
        phi, layer: 1, r0: 0.04, len: 1, wid: 0.37, m: 0.62, point: 0.12, second: true,
        closed: [24, -16], open: [44, -34 + r.in(-8, 8)], sweep: 0.9, bend: [2.2, 1.6], ruffle: 0.045, waves: 4, late: 0.1,
      }), 0.75)],
      heart: null, pitch: r.in(12, 26), size: 1.08, stem: 1.2, leaf: 'blade',
    };
  },
  carnation(r) {
    const petals = [];
    for (let k = 0; k < 6; k++) petals.push(...ring(9 - Math.floor(k / 2), (phi) => ({
      phi: phi + r.in(-0.2, 0.2), layer: k, r0: 0.04, len: lerp(0.86, 0.6, k / 5) * r.in(0.92, 1.05), wid: 0.24, m: 0.86, point: -0.6,
      closed: [10, 4], open: [lerp(74, 12, k / 5), lerp(80, 8, k / 5) + r.in(-14, 14)], sweep: 0.55, bend: [2, 0.6], ruffle: 0.07, waves: 6, frill: 0.11, late: k * 0.05, edge: 0.8,
    }), k * 0.41));
    return { petals, heart: null, pitch: r.in(34, 52), size: 0.86, stem: 1.1, leaf: 'grass', cup: true };
  },
  narcissus(r) {
    const cupLen = r.in(0.24, 0.5);
    return {
      petals: [...ring(6, (phi, i) => ({
        phi, layer: i % 2, r0: 0.05, len: 0.88, wid: 0.27, m: 0.44, point: 0.7,
        closed: [16, -8], open: [82, 84 + r.in(-8, 10)], sweep: 1, bend: [2.4, 0.7], ruffle: 0.02, waves: 2,
      })), ...ring(11, (phi) => ({
        phi, layer: 4, r0: 0.09, len: cupLen, wid: 0.115, m: 0.9, point: -0.5, second: true,
        closed: [4, 0], open: [10, 46], sweep: 2, bend: [4, 3], ruffle: 0.02, waves: 3, frill: 0.05,
      }))],
      heart: { kind: 'stamens', size: 0.12 }, pitch: r.in(34, 58), size: 0.86, stem: 1.1, leaf: 'blade',
    };
  },
  lily(r) {
    return {
      petals: ring(6, (phi, i) => ({
        phi, layer: i % 2, r0: 0.03, len: i % 2 ? 1.08 : 1.02, wid: i % 2 ? 0.27 : 0.2, m: 0.46, point: 0.9,
        closed: [14, -8], open: [40, 128 + r.in(-14, 12)], sweep: 1.35, bend: [2.4, 1], ruffle: 0.03, waves: 4, spots: 1, midrib: 1,
      })),
      heart: { kind: 'lily', size: 0.5 }, pitch: r.in(40, 60), size: 1.05, stem: 1.1, leaf: 'grass', flameable: 0,
    };
  },
  marigold(r) {
    const n = Math.round(r.in(17, 24));
    return {
      petals: [0, 1, 2].flatMap((k) => ring(n - k * 3, (phi) => ({
        phi: phi + r.in(-0.05, 0.05), layer: k, r0: 0.17, len: lerp(0.74, 0.5, k / 2) * r.in(0.92, 1.08), wid: 0.105, m: 0.56, point: 0.6,
        closed: [36, -40], open: [lerp(88, 66, k / 2), lerp(80, 50, k / 2) + r.in(-10, 10)], sweep: 1, bend: [3, 2.2], ruffle: 0.01, waves: 2, late: k * 0.1,
      }), k * 0.5)),
      heart: { kind: 'disc', size: 0.27 }, pitch: r.in(50, 70), size: 0.88, stem: 1.1, leaf: 'rose',
    };
  },
  fritillary(r) {
    return {
      petals: [...ring(3, (phi) => ({ phi, layer: 0, r0: 0.03, len: 0.92, wid: 0.33, m: 0.42, point: 0.45, closed: [66, -14], open: [70, 4], sweep: 0.42, bend: [2.6, 2.2], ruffle: 0.01, waves: 2, check: 1 })),
        ...ring(3, (phi) => ({ phi, layer: 1, r0: 0.03, len: 0.9, wid: 0.33, m: 0.42, point: 0.45, closed: [66, -14], open: [68, 2], sweep: 0.42, bend: [2.6, 2.2], ruffle: 0.01, waves: 2, check: 1 }), 0.5)],
      heart: { kind: 'stamens', size: 0.2 }, pitch: -r.in(136, 150), size: 0.82, stem: 1.2, leaf: 'grass', nod: true,
    };
  },
};

// which pigments a species was ever painted in: [petal, second colour]
const COLOURS = {
  tulip: [['crimson', 'white'], ['white', 'rose'], ['yellow', 'vermilion'], ['plum', 'white'], ['apricot', 'yellow'], ['violet', 'white'], ['blush', 'crimson']],
  rose: [['blush', 'rose'], ['white', 'blush'], ['rose', 'blush'], ['crimson', 'rose'], ['apricot', 'white'], ['yellow', 'white']],
  peony: [['rose', 'white'], ['white', 'blush'], ['crimson', 'blush'], ['blush', 'white'], ['plum', 'rose']],
  poppy: [['vermilion', 'white'], ['white', 'plum'], ['apricot', 'white'], ['crimson', 'white'], ['blush', 'plum'], ['violet', 'white']],
  anemone: [['blue', 'white'], ['crimson', 'white'], ['violet', 'white'], ['white', 'blue'], ['rose', 'white']],
  iris: [['blue', 'violet'], ['violet', 'blush'], ['yellow', 'plum'], ['white', 'blue'], ['plum', 'apricot']],
  carnation: [['crimson', 'white'], ['blush', 'crimson'], ['white', 'rose'], ['rose', 'white'], ['yellow', 'vermilion']],
  narcissus: [['white', 'yellow'], ['yellow', 'apricot'], ['white', 'vermilion'], ['yellow', 'yellow']],
  lily: [['white', 'crimson'], ['apricot', 'plum'], ['blush', 'crimson'], ['yellow', 'plum'], ['vermilion', 'plum']],
  marigold: [['apricot', 'yellow'], ['yellow', 'apricot'], ['white', 'yellow'], ['blue', 'white'], ['vermilion', 'yellow'], ['violet', 'yellow']],
  fritillary: [['plum', 'blush'], ['violet', 'white'], ['white', 'verdigris'], ['vermilion', 'yellow']],
};
const LATIN = { tulip: 'Tulipa', rose: 'Rosa', peony: 'Paeonia', poppy: 'Papaver', anemone: 'Anemone', iris: 'Iris', carnation: 'Dianthus', narcissus: 'Narcissus', lily: 'Lilium', marigold: 'Calendula', fritillary: 'Fritillaria' };
export const KINDS = Object.keys(SPECIES);

/** The flower that belongs to a word, for ever. */
export function flowerOf(id, kind = null) {
  const seed = hash(id);
  const r = rng(seed);
  // roses, peonies and tulips are the stars of these paintings; the rest fill in
  const which = kind ?? r.pick(['tulip', 'tulip', 'rose', 'rose', 'peony', 'peony', 'poppy', 'anemone', 'iris', 'carnation', 'narcissus', 'lily', 'marigold', 'fritillary']);
  const plant = SPECIES[which](r);
  const [a, b] = r.pick(COLOURS[which]);
  return { ...plant, id, seed, kind: which, a: PIGMENTS[a], b: PIGMENTS[b], colour: a, latin: LATIN[which], streaks: r.in(3, 6), phase: r() * 10, edging: r() < 0.35 ? r.in(0.2, 0.7) : 0, turn: r() * TAU };
}

const width = (p, u) => {
  if (u < p.m) return p.wid * lerp(0.24, 1, Math.sin((u / p.m) * Math.PI * 0.5) ** 1.1);
  const x = (u - p.m) / (1 - p.m);
  const round = Math.sqrt(Math.max(0, 1 - x * x));
  if (p.point < 0) return p.wid * Math.max(0, 1 - x ** 6) ** 0.35 * (1 + 0.1 * x);
  return p.wid * lerp(round, 1 - x ** 1.55, p.point);
};
const noise = (x) => Math.sin(x * 1.7) * 0.5 + Math.sin(x * 3.9 + 1.3) * 0.3 + Math.sin(x * 8.3 + 4) * 0.2;

/** Colour mix (0 petal colour, 1 second colour) on a petal at u (base to tip), v (-1..1 across). */
function pattern(f, p, u, v, flamed) {
  let k = 0;
  const w = p.phi * 7 + f.phase;
  if (p.second) k = 1;
  if (f.edging && !p.check) k = Math.max(k, smooth(0.72, 1, Math.max(Math.abs(v) * smooth(0.2, 0.7, u), u ** 3)) * f.edging);
  if (p.edge) k = Math.max(k, smooth(0.8, 1, u) * p.edge);
  if (flamed) {
    // the broken tulip: feathers of colour licking up from the middle and in from the rim
    const lick = noise(v * f.streaks * 2.2 + w) * 0.5 + noise(v * 13 + w * 2) * 0.24;
    const mid = smooth(0.34, -0.12, Math.abs(v) - 0.34 + lick * 0.55 + (u - 0.55) * 0.34);
    const rim = smooth(0.12, 0.5, Math.abs(v) + lick * 0.42 - 0.62 + smooth(0.7, 1, u) * 0.42);
    const flame = Math.max(mid * smooth(1, 0.86, u + lick * 0.1), rim * 0.95) * smooth(0.02, 0.2, u);
    k = p.second ? 1 - flame * 0.85 : Math.max(k, 1 - flame);
  }
  if (p.check) k = Math.max(k, ((Math.floor(u * 11) + Math.floor((v + 1) * 4.5)) & 1) * 0.55);
  return k;
}

/**
 * Paint a flower head with its axis base at x, y. `s`: size in pixels, `open` 0..1+, `droop` 0..1.
 * Returns where things are, so insects and dew know where to sit.
 */
export function paintFlower(ctx, f, x, y, s, { open = 1, flamed = false, detail = 1, droop = 0, lean = 0, pitch = f.pitch, dim = 0, shiver = 0, seed = 0, gone = 0 } = {}) {
  const r = rng(f.seed + 77 + seed);
  const size = s * f.size;
  const pit = (pitch + (f.nod ? 0 : lerp(0, -34, smooth(0.55, 0, open))) * smooth(20, 50, pitch)) * D;
  const cp = Math.cos(pit); const sp = Math.sin(pit);
  const cl = Math.cos(lean); const sl = Math.sin(lean);
  const nu = Math.max(6, Math.round(10.5 * Math.sqrt(detail)));
  const nvBase = (flamed ? 13 : 9) * detail;
  const project = (a, b, c) => {
    const wy = b * sp + c * cp;
    const wz = -b * cp + c * sp;
    return [a * cl + wy * sl, -(wy * cl) + a * sl, wz];
  };
  const jobs = [];
  for (const [index, p] of f.petals.entries()) {
    if (gone && ((index * 0.618) % 1) < gone) continue; // petals already fallen
    const o = smooth((p.late ?? 0) * 0.9, 0.62 + (p.late ?? 0) * 0.8, open) * clamp(0.4 + open * 0.75, 0, 1.08);
    const wob = shiver * Math.sin(p.phi * 5 + p.layer) * 4;
    const a0 = lerp(p.closed[0], p.open[0], o) + droop * 18;
    const a1 = lerp(p.closed[1], p.open[1], o) + droop * (34 + 26 * Math.sin(p.phi * 3 + f.phase)) + wob;
    const bend = lerp(p.bend[0], p.bend[1], o);
    const grow = lerp(0.8, 1, smooth(0, 0.7, open)) * (1 - droop * 0.1);
    const phi = p.phi + f.turn;
    const c = Math.cos(phi); const sn = Math.sin(phi);
    let rad = p.r0; let h = 0; let before = 0;
    const spine = [];
    // rows crowd towards the tip, so it ends round instead of cut off
    const along = (i) => { const q = 1 - i / nu; return 1 - q ** 1.7; };
    for (let i = 0; i <= nu; i++) {
      const u = along(i);
      const al = (lerp(a0, a1, u ** p.sweep) + (p.curl ? p.curl * o * smooth(0.72, 1, u) : 0)) * D;
      rad += Math.sin(al) * p.len * grow * (u - before); h += Math.cos(al) * p.len * grow * (u - before); before = u;
      spine.push([rad, h, al]);
    }
    const nv = Math.max(5, Math.round(nvBase * clamp(p.wid / 0.42, 0.55, 1.5)));
    const rows = [];
    let z = 0;
    for (let i = 0; i <= nu; i++) {
      const u = along(i);
      const [ra, hh, al] = spine[i];
      const w = Math.max(0.006, width(p, Math.min(u, p.frill ? 0.97 : 0.988)) * grow);
      const ca = Math.cos(al); const sa = Math.sin(al);
      const row = [];
      // keep each row centred on the spine, or a cupped petal grows a whisker at its tip
      const mid = 0.62 * (1 - Math.cos(w * bend)) / bend;
      for (let j = 0; j <= nv; j++) {
        const v = (j / nv) * 2 - 1;
        const q = v * w * bend;
        const lat = Math.sin(q) / bend;
        const ruf = p.ruffle * Math.sin(v * p.waves * 1.6 + p.phi * 9 + u * 3 + f.phase) * u * u * (0.35 + Math.abs(v));
        const inn = (1 - Math.cos(q)) / bend + ruf - mid;
        // frilled edges eat into the tip
        const fr = p.frill && i === nu ? p.frill * (noise(v * 9 + p.phi * 11) + 0.2) : 0;
        const R = ra - ca * inn + Math.sin(al) * fr;
        const H = hh + sa * inn + Math.cos(al) * fr;
        const P = project(R * c - lat * sn, R * sn + lat * c, H);
        row.push(P);
        if (i === Math.ceil(nu * 0.42)) z += P[2] / (nv + 1);
      }
      rows.push(row);
    }
    jobs.push({ p, rows, nv, z: z + p.layer * 0.05 * sp, o });
  }
  const heartAt = project(0, 0, (f.heart?.size ?? 0) * 0.5);
  jobs.push({ heart: true, z: heartAt[2] + 0.02 + sp * 0.08 });
  jobs.sort((a, b) => a.z - b.z);

  ctx.save();
  ctx.translate(x, y);
  const seat = [];
  if (f.cup || f.kind === 'rose' || f.kind === 'peony') sepals(ctx, f, project, size, open);
  for (const job of jobs) {
    if (job.heart) { if (f.heart) heart(ctx, f, project, size, r, open, detail); continue; }
    petal(ctx, f, job, size, r, { flamed, detail, droop, dim, nu, seat });
  }
  ctx.restore();
  return seat.map(([sx, sy, t]) => [x + sx, y + sy, t]);
}

function petal(ctx, f, { p, rows, nv, o }, size, r, { flamed, detail, droop, dim, nu, seat }) {
  const at = (i, j) => rows[i][j];
  const outline = () => {
    ctx.beginPath();
    ctx.moveTo(at(0, 0)[0] * size, at(0, 0)[1] * size);
    for (let i = 1; i <= nu; i++) ctx.lineTo(at(i, 0)[0] * size, at(i, 0)[1] * size);
    for (let j = 1; j <= nv; j++) ctx.lineTo(at(nu, j)[0] * size, at(nu, j)[1] * size);
    for (let i = nu - 1; i >= 0; i--) ctx.lineTo(at(i, nv)[0] * size, at(i, nv)[1] * size);
    ctx.closePath();
  };
  // the shadow this petal throws on what lies behind it, away from the window
  for (const [k, a] of [[0.05, 0.13], [0.03, 0.16], [0.014, 0.22]]) {
    ctx.save(); ctx.translate(size * k, size * k * 0.9); outline(); ctx.fillStyle = `rgba(14,5,3,${a})`; ctx.fill(); ctx.restore();
  }
  const cells = [];
  let sum = 0;
  for (let i = 0; i < nu; i++) {
    const row = [];
    for (let j = 0; j < nv; j++) {
      const a = at(i, j); const b = at(i + 1, j); const c = at(i, j + 1); const d = at(i + 1, j + 1);
      const ux = b[0] + d[0] - a[0] - c[0]; const uy = b[1] + d[1] - a[1] - c[1]; const uz = b[2] + d[2] - a[2] - c[2];
      const vx = c[0] + d[0] - a[0] - b[0]; const vy = c[1] + d[1] - a[1] - b[1]; const vz = c[2] + d[2] - a[2] - b[2];
      // screen y points down: flip it back for the light
      let nx = -uy * vz + uz * vy; let ny = -(uz * vx - ux * vz); let nz = ux * -vy + uy * vx;
      ny = -ny; // right-handed again
      const n = Math.hypot(nx, ny, nz) || 1; nx /= n; ny /= n; nz /= n;
      const inside = nz > 0 ? 1 : 0;
      if (nz < 0) { nx = -nx; ny = -ny; nz = -nz; }
      const dot = nx * LIGHT[0] + ny * LIGHT[1] + nz * LIGHT[2];
      const u = 1 - (1 - (i + 0.5) / nu) ** 1.7; const v = ((j + 0.5) / nv) * 2 - 1;
      // deep in the cup little light arrives
      const deep = inside ? lerp(0.3, 1, smooth(0, 0.75, u)) : lerp(0.62, 1, smooth(0, 0.4, u));
      let t = (0.13 + 0.7 * Math.max(0, dot) ** 1.1 + 0.2 * Math.max(0, -dot)) * deep + 0.03;
      t += noise(v * 11 + p.phi * 5) * 0.035; // fine veins
      if (p.midrib) t += smooth(0.16, 0, Math.abs(v)) * 0.09;
      t *= 1 - dim * 0.55;
      row.push([t, u, v]);
      sum += t;
    }
    cells.push(row);
  }
  const mean = sum / (nu * nv);
  const colour = (t, u, v) => {
    let c = mix(tone(f.a, t), tone(f.b, t), pattern(f, p, u, v, flamed));
    if (p.blotch && u < p.blotch + 0.1) c = mix(c, tone(PIGMENTS.plum, t * 0.5), smooth(p.blotch + 0.08, p.blotch - 0.06, u + noise(v * 6 + p.phi) * 0.05) * 0.92);
    if (p.halo && u < p.halo + 0.12) c = mix(c, tone(PIGMENTS.white, t + 0.1), smooth(p.halo + 0.1, p.halo, u) * 0.85);
    if (p.beard && !p.second) {
      c = mix(c, tone(PIGMENTS.white, t), smooth(0.62, 0.3, u) * 0.6 * (0.5 + 0.5 * Math.sin(v * 26)));
      c = mix(c, tone(PIGMENTS.yellow, t + 0.16), smooth(0.2, 0.08, Math.abs(v)) * smooth(0.56, 0.42, u));
    }
    if (!p.check && f.kind !== 'poppy') c = mix(c, tone(PIGMENTS.olive, t), smooth(0.2, 0, u) * 0.55);
    if (droop) c = mix(c, tone(PIGMENTS.brown, t * 0.9), droop * (0.3 + 0.45 * smooth(0.6, 1, Math.max(u, Math.abs(v)))));
    return c;
  };
  outline();
  ctx.fillStyle = css(colour(mean * 0.8, 0.6, 0.3));
  ctx.fill();
  ctx.save();
  outline();
  ctx.clip();
  ctx.lineCap = 'round';
  const order = Array.from({ length: nv }, (_, j) => j);
  for (let i = order.length - 1; i > 0; i--) { const k = Math.floor(r() * (i + 1)); [order[i], order[k]] = [order[k], order[i]]; }
  const passes = detail > 1.6 ? 2 : 1;
  for (let pass = 0; pass < passes; pass++) for (const j of order) {
    const wob = (r() - 0.5) * 0.09;
    const skip = pass ? r() * 0.5 : 0;
    for (let i = 0; i < nu; i++) {
      const [t, u, v] = cells[i][j];
      if (u < skip) continue;
      const a = at(i, j); const b = at(i, j + 1); const c = at(i + 1, j); const d = at(i + 1, j + 1);
      const k = pass ? r() : 0.5;
      const x0 = lerp(a[0], b[0], k) * size; const y0 = lerp(a[1], b[1], k) * size;
      const x1 = lerp(c[0], d[0], k) * size; const y1 = lerp(c[1], d[1], k) * size;
      const w = Math.hypot(d[0] - c[0], d[1] - c[1]) * size;
      ctx.strokeStyle = css(colour(clamp(t + wob * (pass ? 1.6 : 1)), u, v), pass ? 0.7 : 1);
      ctx.lineWidth = Math.max(0.7, w * (pass ? r.in(0.22, 0.6) : 1.45));
      ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
    }
  }
  if (p.spots) for (let i = 0; i < 16 * Math.sqrt(detail); i++) {
    const u = r.in(0.18, 0.62); const v = r.in(-0.62, 0.62) * (1 - u * 0.5);
    const q = at(Math.floor(u * nu), Math.floor(((v + 1) / 2) * nv));
    ctx.fillStyle = css(tone(f.b, 0.3), 0.85);
    ctx.beginPath(); ctx.ellipse(q[0] * size, q[1] * size, size * 0.011, size * 0.016, 0, 0, TAU); ctx.fill();
  }
  ctx.restore();
  // thick paint along the rim where it catches the window
  for (let j = 0; j < nv; j++) {
    const t = cells[nu - 1][j][0];
    if (t < 0.42 - (r() - 0.5) * 0.12) continue;
    const a = at(nu, j); const b = at(nu, j + 1);
    ctx.strokeStyle = css(colour(clamp(t + 0.22), 0.97, cells[nu - 1][j][2]), 0.85);
    ctx.lineWidth = Math.max(0.6, size * 0.011 * r.in(0.6, 1.3));
    ctx.beginPath(); ctx.moveTo(a[0] * size, a[1] * size); ctx.lineTo(b[0] * size, b[1] * size); ctx.stroke();
  }
  for (const j of [0, nv]) for (let i = Math.floor(nu * 0.35); i < nu; i++) {
    const t = cells[i][Math.min(j, nv - 1)][0];
    const a = at(i, j); const b = at(i + 1, j);
    ctx.strokeStyle = t > 0.42 ? css(colour(clamp(t + 0.2), 0.8, 0.9), 0.7) : css(colour(t * 0.45, 0.8, 0.9), 0.5);
    ctx.lineWidth = Math.max(0.5, size * 0.008);
    ctx.beginPath(); ctx.moveTo(a[0] * size, a[1] * size); ctx.lineTo(b[0] * size, b[1] * size); ctx.stroke();
  }
  const mid = Math.floor(nv / 2); const hi = Math.floor(nu * 0.72);
  if (o > 0.5) seat.push([at(hi, mid)[0] * size, at(hi, mid)[1] * size, cells[Math.min(hi, nu - 1)][Math.min(mid, nv - 1)][0]]);
}

function sepals(ctx, f, project, size, open) {
  for (let i = 0; i < 6; i++) {
    const a = (TAU * i) / 6 + f.turn;
    const spread = lerp(0.2, 0.55, open);
    const pts = [0, 0.33, 0.66, 1].map((u) => { const q = project(Math.cos(a) * (0.05 + u * spread), Math.sin(a) * (0.05 + u * spread), -0.03 + u * 0.12 * (1 - open)); return [q[0] * size, q[1] * size]; });
    stroke(ctx, pts, size * 0.13, tone(PIGMENTS.verdigris, Math.cos(a) < 0 ? 0.45 : 0.22), { taper: 0.9 });
  }
}

function heart(ctx, f, project, size, r, open, detail) {
  const { kind, size: hs } = f.heart;
  const dot = (a, b, c, rad, col, al = 1) => { const q = project(a, b, c); ctx.fillStyle = css(col, al); ctx.beginPath(); ctx.arc(q[0] * size, q[1] * size, Math.max(0.5, rad * size), 0, TAU); ctx.fill(); };
  const line = (from, to, w, col) => { const a = project(...from); const b = project(...to); ctx.strokeStyle = css(col); ctx.lineWidth = Math.max(0.6, w * size); ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(a[0] * size, a[1] * size); ctx.lineTo(b[0] * size, b[1] * size); ctx.stroke(); };
  const n = Math.round(60 * Math.sqrt(detail));
  const P = PIGMENTS;
  if (kind === 'poppy' || kind === 'eye') {
    for (let i = 0; i < n; i++) {
      const a = r() * TAU; const d = hs * r.in(0.75, 1.5);
      const tip = [Math.cos(a) * d, Math.sin(a) * d, hs * r.in(0.4, 1)];
      line([Math.cos(a) * hs * 0.4, Math.sin(a) * hs * 0.4, 0.02], tip, 0.006, tone(P.plum, 0.25));
      dot(...tip, r.in(0.011, 0.02), tone(kind === 'eye' ? P.blue : P.plum, r.in(0.05, 0.45)));
    }
    for (let i = 0; i < n; i++) {
      const a = r() * TAU; const d = Math.sqrt(r()) * hs * 0.62;
      const lit = clamp(0.35 - Math.cos(a) * (d / hs) * 0.5 + r() * 0.12);
      dot(Math.cos(a) * d, Math.sin(a) * d, hs * 0.75 * Math.sqrt(1 - (d / hs) ** 2), 0.03, tone(kind === 'eye' ? P.black : P.olive, kind === 'eye' ? lit * 0.7 : lit));
    }
  } else if (kind === 'disc') {
    for (let i = 0; i < n * 3; i++) {
      const a = i * 2.39996; const d = Math.sqrt(i / (n * 3)) * hs;
      dot(Math.cos(a) * d, Math.sin(a) * d, 0.1 * (1 - (d / hs) ** 2) + 0.03, 0.017, tone(d > hs * 0.62 ? P.yellow : P.brown, clamp(0.34 - Math.cos(a) * 0.12 + r() * 0.24)));
    }
  } else if (kind === 'lily') {
    for (let i = 0; i < 6; i++) {
      const a = (TAU * i) / 6 + f.turn + 0.5; const e = [Math.cos(a) * 0.3 * open, Math.sin(a) * 0.3 * open, 0.62];
      line([0, 0, 0.1], e, 0.013, tone(P.olive, 0.72));
      const q = project(...e); ctx.fillStyle = css(tone(P.vermilion, 0.36)); ctx.beginPath(); ctx.ellipse(q[0] * size, q[1] * size, size * 0.045, size * 0.018, a, 0, TAU); ctx.fill();
    }
    line([0, 0, 0.1], [0.04, 0.02, 0.74], 0.018, tone(P.olive, 0.8)); dot(0.04, 0.02, 0.74, 0.028, tone(P.plum, 0.5));
  } else {
    for (let i = 0; i < 6; i++) { const a = (TAU * i) / 6; const e = [Math.cos(a) * hs * 0.6, Math.sin(a) * hs * 0.6, hs * 2.4]; line([0, 0, 0.04], e, 0.016, tone(P.olive, 0.5)); dot(...e, 0.026, tone(kind === 'pistil' ? P.plum : P.yellow, 0.42)); }
    line([0, 0, 0], [0, 0, hs * 2.6], 0.04, tone(P.olive, 0.62));
  }
}

/** A leaf or a loose petal is a petal too. */
export function paintLeaf(ctx, x, y, len, angle, { seed = 1, wide = 0.2, bendTo = 40, stops = PIGMENTS.verdigris, detail = 1, dim = 0, point = 0.8, other = null, twist = 0.5 } = {}) {
  const r = rng(seed);
  const leaf = {
    a: stops, b: other ?? PIGMENTS.olive, seed, kind: 'leaf', size: 1, phase: r() * 9, edging: other ? 0 : r.in(0, 0.7), streaks: 4, turn: 0, heart: null, pitch: r.in(14, 40), nod: true,
    petals: [{ phi: r.in(-twist, twist) - Math.PI / 2 + (r() < 0.5 ? 0 : 0.9), layer: 0, r0: 0, len: 1, wid: wide, m: 0.4, point, closed: [0, bendTo], open: [r.in(-6, 10), bendTo * r.in(0.7, 1.3)], sweep: 1.4, bend: [2, r.in(0.8, 2.6)], ruffle: 0.03, waves: 3, midrib: 1 }],
  };
  return paintFlower(ctx, leaf, x, y, len, { open: 1, detail, lean: angle, pitch: leaf.pitch, dim });
}

/** Stem from the flower head down to a point, lit on its left side. */
export function paintStem(ctx, x0, y0, x1, y1, w, { bow = 0, stops = PIGMENTS.verdigris, dim = 0 } = {}) {
  const pts = [];
  const mx = (x0 + x1) / 2 + bow * Math.abs(y1 - y0); const my = (y0 + y1) / 2;
  for (let i = 0; i <= 18; i++) { const t = i / 18; pts.push([(1 - t) ** 2 * x0 + 2 * t * (1 - t) * mx + t * t * x1, (1 - t) ** 2 * y0 + 2 * t * (1 - t) * my + t * t * y1]); }
  const off = (d) => pts.map(([a, b]) => [a + d, b]);
  const k = 1 - dim * 0.6;
  stroke(ctx, off(w * 0.12), w * 1.15, tone(stops, 0.08 * k), { taper: 0 });
  stroke(ctx, pts, w * 0.8, tone(stops, 0.34 * k), { taper: 0 });
  stroke(ctx, off(-w * 0.2), w * 0.34, tone(stops, 0.62 * k), { taper: 0 });
  stroke(ctx, off(-w * 0.28), w * 0.12, tone(stops, 0.85 * k), { taper: 0 });
}

/** A finished flower head as its own little canvas, with thick paint. `box` pixels square, head centred. */
export function flowerSprite(id, box, options = {}) {
  const f = typeof id === 'string' ? flowerOf(id) : id;
  const c = canvas(box, box);
  const ctx = c.getContext('2d');
  const pitch = options.pitch ?? f.pitch;
  const up = Math.cos(pitch * D);
  const lean = options.lean ?? 0;
  const s = options.size ?? box * 0.4;
  const seat = paintFlower(ctx, f, box / 2 - Math.sin(lean) * up * s * 0.42, box / 2 + Math.cos(lean) * up * s * 0.42, s, { detail: 2.4, ...options });
  impasto(c, 0.5);
  return { canvas: c, seat, flower: f };
}
