// The rooms under the house, as distance functions. z runs forward, y up (0 = floor), x right.
// Every room is walked from z = 0 towards a door in the end wall at z = `end`.
const { abs, min, max, floor, hypot, sqrt, atan2, PI } = Math;

/** Materials. The renderer turns each into stones, planks, tiles or water made of letters. */
export const STONE = 0, FLOOR = 1, WATER = 2, WOOD = 3, TILE = 4, IRON = 5, LAMP = 7, CLOTH = 8, PAPER = 9, TABLE = 10, RADIO = 11, FRAME = 12, BOARDS = 13;
/** What the last distance call was closest to. */
export const hit = { m: STONE };

let best = 0;
const start = (d, m) => { best = d; hit.m = m; };
const add = (d, m) => { if (d < best) { best = d; hit.m = m; } };
const box = (x, y, z, hx, hy, hz) => {
  const a = abs(x) - hx, b = abs(y) - hy, c = abs(z) - hz;
  return hypot(max(a, 0), max(b, 0), max(c, 0)) + min(max(a, max(b, c)), 0);
};
/** Distance to the nearest repeat of something that returns every `s`. */
const rep = (v, s) => v - s * floor(v / s + 0.5);
/** A solid staircase along `a`, one step per `run`, `rise` high; `thick` below the treads. */
const steps = (a, y, side, half, run, rise, thick) => {
  const h = floor(a / run) * rise;
  return max(abs(side) - half, max(y - h, h - thick - y) * 0.6);
};

export const ROOMS = {
  hal: {
    nl: 'de hal', en: 'the great cellar', end: 40, eye: 2.0, wet: true, step: 0,
    map(x, y, z) {
      start(y, WATER);
      const cx = rep(x, 6) , cz = rep(z, 6), ox = x - cx, near = 3 - abs(cx), nearz = 3 - abs(cz);
      // columns stand on the crossings, half a bay away from the aisle
      const px = 3 - abs(cx), pz = 3 - abs(cz);
      const cap = max(0, y - 4.6);
      add(hypot(px, pz) - 0.62 - cap * cap * 0.35, STONE);
      add(max(hypot(px, pz) - 0.95, y - 0.55), STONE);
      const vault = 5.4 + 3.4 * max(sqrt(max(0, 1 - (cx / 3) ** 2)), sqrt(max(0, 1 - (cz / 3) ** 2)));
      add((vault - y) * 0.62, STONE);
      add(40 - z, STONE); add(z + 9, STONE); add(27 - abs(x), STONE);
      add(steps(z - 27, y, x, 2.2, 0.8, 0.34, 9) , STONE);
      return best;
    },
  },
  gewelf: {
    nl: 'het gewelf', en: 'the vault', end: 17, eye: 1.7, step: 2.3,
    map(x, y, z) {
      const shell = y > 2.1 ? 3.1 - hypot(x, y - 2.1) : 3.1 - abs(x);
      start(shell, STONE);
      add(max(shell - 0.42, abs(rep(z - 1.6, 3.6)) - 0.3), STONE);
      add(y, FLOOR); add(17 - z, STONE); add(z + 5, STONE);
      add(box(abs(x) - 2.7, y - 0.25, rep(z, 3.6), 0.35, 0.25, 0.8), WOOD);
      return best;
    },
  },
  water: {
    nl: 'de waterkelder', en: 'the drowned room', end: 18, eye: 1.7, wet: true, step: 2.3,
    map(x, y, z) {
      start(y, WATER);
      const px = 2.1 - abs(rep(x, 4.2)), pz = abs(rep(z - 1.6, 3.8));
      const w = 0.36 + max(0, y - 2.5) * 0.75;
      add(max(px - w, pz - w) * 0.8, STONE);
      add(4.0 - y, STONE); add(18 - z, STONE); add(z + 5, STONE); add(12.6 - abs(x), STONE);
      add(box(x, y - 0.02, z, 0.55, 0.09, 30), WOOD);
      return best;
    },
  },
  gang: {
    nl: 'de gang', en: 'the corridor', end: 19, eye: 1.7, step: 2.5,
    map(x, y, z) {
      const roof = y > 2.4 ? 1.35 - hypot(x * 0.9, (y - 2.4) * 0.8) : 1.35 - abs(x);
      const hall = min(roof, y);
      const nz = rep(z - 0.4, 3.2);
      const niche = min(min(0.72 - abs(nz), 2.35 - y), min(y - 0.6, 2.25 - abs(x)));
      start(max(hall, niche), hall > niche && y < roof ? FLOOR : STONE);
      add(19 - z, STONE); add(z + 5, STONE);
      add(hypot(x - 0.95, y - 2.75) - 0.1, IRON);
      add(max(hypot(x - 0.95, y - 2.75) - 0.17, abs(rep(z, 1.6)) - 0.09), IRON);
      return best;
    },
  },
  voorraad: {
    nl: 'de voorraadkelder', en: 'the storeroom', end: 17, eye: 1.6, step: 2.3,
    map(x, y, z) {
      start(3.7 - abs(x), STONE);
      add(y, FLOOR); add(3.5 - y, WOOD); add(17 - z, STONE); add(z + 5, STONE);
      add(max(3.1 - y, abs(rep(z, 2.1)) - 0.16), WOOD);
      const zm = rep(z - 0.2, 1.72), ax = abs(x) - 2.95;
      const r1 = hypot(y - 0.82, zm), r2 = hypot(y - 2.2, rep(z + 0.66, 1.72));
      const belly = 0.76 - ax * ax * 0.12;
      add(max(r1 - belly, abs(ax) - 0.72) * 0.9, WOOD);
      add(max(r2 - belly * 0.86, abs(ax) - 0.72) * 0.9, WOOD);
      add(max(r1 - belly - 0.03, abs(abs(ax) - 0.5) - 0.045) * 0.9, IRON);
      return best;
    },
  },
  put: {
    nl: 'de put', en: 'the well', end: 18, eye: 1.9, step: 2.3,
    map(x, y, z) {
      const dz = z - 9, r = hypot(x, dz);
      start(max(8.6 - r, min(1.5 - abs(x), 3.1 - y)), STONE);
      // the floor is a ring; the middle goes down, with a stair along its wall
      add(max(y, 5 - r), FLOOR);
      const turn = floor((atan2(x, dz) / (2 * PI) + 0.5) * 18) / 18;
      add(max(abs(rep(y + turn * 3.4, 3.4)) - 0.16, 3.9 - r, y + 0.1) * 0.5, STONE);
      add(box(x, y + 0.12, dz, 0.95, 0.13, 6), WOOD);
      add(box(abs(x) - 0.95, y - 0.95, dz, 0.05, 0.05, 6), IRON);
      add(box(abs(x) - 0.95, y - 0.4, rep(dz, 1.5), 0.04, 0.55, 0.04), IRON);
      add(7.2 - y - r * 0.12, STONE); add(18 - z, STONE); add(z + 5, STONE);
      return best;
    },
  },
  keuken: {
    nl: 'de keuken', en: 'a kitchen, wrong size', end: 20, eye: 1.5, step: 2.5,
    map(x, y, z) {
      start(8 - abs(x), TILE);
      add(y, FLOOR); add(9.5 - y, WOOD); add(20 - z, TILE); add(z + 5, TILE);
      // a table you walk under
      add(box(x, y - 5.1, z - 10.5, 4.6, 0.2, 4.2), WOOD);
      add(box(abs(x) - 4.1, y - 2.5, abs(z - 10.5) - 3.7, 0.28, 2.5, 0.28), WOOD);
      add(box(abs(x) - 4.1, y - 4.55, z - 10.5, 0.12, 0.35, 3.7), WOOD);
      // a chair, pulled back
      add(box(x + 5.6, y - 3.0, z - 5.2, 1.5, 0.16, 1.5), WOOD);
      add(box(abs(x + 5.6) - 1.3, y - 1.5, abs(z - 5.2) - 1.3, 0.16, 1.5, 0.16), WOOD);
      add(max(box(x + 7, y - 5.2, z - 5.2, 0.12, 2.2, 1.5), 0.32 - abs(rep(y, 0.9))), WOOD);
      // a spoon somebody dropped
      add(hypot((x - 2.4) * 0.8, (y - 0.2) * 2, z - 6.6) - 0.62, IRON);
      add(hypot(max(abs(z - 9) - 1.7, 0), x - 2.6 - (z - 9) * 0.1, y - 0.14) - 0.1, IRON);
      return best * 0.9;
    },
  },
  trappen: {
    nl: 'de trappen', en: 'the stairs', end: 19, eye: 1.8, step: 2.4,
    map(x, y, z) {
      start(9 - abs(x), STONE);
      add(9 - y, STONE); add(19 - z, STONE); add(z + 5, STONE); add(y + 6, STONE);
      add(box(x, y + 0.4, z, 1.3, 0.4, 40), FLOOR);
      add(steps(z - 5, y, x + 4.2, 1.3, 0.62, 0.42, 0.7), STONE);
      add(steps(15 - z, y - 0.5, x - 4.6, 1.3, 0.62, 0.42, 0.7), STONE);
      add(steps(z - 4, 8.6 - y, x - 1.2, 1.1, 0.62, 0.3, 0.6), STONE); // this one hangs from the ceiling
      add(steps(x + 6, y - 1.6, z - 14.6, 1.0, 0.62, 0.3, 0.6), STONE);
      return best;
    },
  },
  kamer: {
    nl: 'de huiskamer', en: 'the living room', end: 9.4, eye: 1.55, step: 0,
    // up here everything is made of its own name
    names: { [PAPER]: 'muur', [BOARDS]: 'vloer', [TABLE]: 'tafel', [RADIO]: 'radio', [LAMP]: 'lamp', [CLOTH]: 'bank', [FRAME]: 'raam', [IRON]: 'draad', [WOOD]: 'plank' },
    map(x, y, z) {
      start(3.9 - abs(x), PAPER);
      add(y, BOARDS); add(3.1 - y, PAPER); add(9.4 - z, PAPER); add(z + 3, PAPER);
      add(max(abs(9.4 - z) - 0.1, y - 0.7), WOOD);
      // table, radio, lamp
      add(max(hypot(x - 1.0, z - 6.4) - 1.25, abs(y - 0.82) - 0.05), TABLE);
      add(max(hypot(x - 1.0, z - 6.4) - 0.12, abs(y - 0.4) - 0.4), TABLE);
      add(box(x - 1.15, y - 1.16, z - 6.5, 0.48, 0.29, 0.18) - 0.04, RADIO);
      add(max(hypot(x - 1, z - 6.2) - 0.22 - (2.42 - y) * 0.9, abs(y - 2.25) - 0.19) * 0.7, LAMP);
      add(max(hypot(x - 1, z - 6.2) - 0.015, 2.4 - y), IRON);
      // the couch
      add(box(x + 2.35, y - 0.38, z - 6.6, 1.05, 0.24, 1.0) - 0.1, CLOTH);
      add(box(x + 2.35, y - 0.95, z - 7.6, 1.05, 0.5, 0.18) - 0.1, CLOTH);
      add(box(abs(x + 2.35) - 1.15, y - 0.55, z - 6.7, 0.12, 0.42, 1.0) - 0.08, CLOTH);
      // window
      add(max(box(x - 1.5, y - 1.95, z - 9.4, 1.35, 0.75, 0.12), -box(x - 1.5, y - 1.95, z - 9.4, 1.22, 0.62, 0.5)), FRAME);
      add(box(x - 1.5, y - 1.95, z - 9.36, 0.04, 0.7, 0.06), FRAME);
      add(box(x - 1.5, y - 1.95, z - 9.36, 1.3, 0.04, 0.06), FRAME);
      // a shelf with too many books
      add(box(x + 2.3, y - 2.05, z - 9.2, 1.0, 0.04, 0.2), WOOD);
      add(box(rep(x, 0.16), y - 2.27, z - 9.25, 0.055, 0.18 + 0.05 * Math.sin(floor(x / 0.16 + 0.5) * 5), 0.1) + (x > -1.4 || x < -3.2 ? 9 : 0), FRAME);
      return best;
    },
  },
};
/** Order of the descent after the first vault; it starts over, deeper, on later visits. */
export const ORDER = ['gewelf', 'water', 'gang', 'voorraad', 'put', 'keuken', 'trappen'];
