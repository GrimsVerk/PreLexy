// The three other bidders: how they look, and what they mutter.
import { PIGMENTS as P, TAU, blob, canvas, css, impasto, lerp, rng, stroke, tone } from './paint.js';

const line = (ctx, pts, w, c, a = 1) => {
  ctx.strokeStyle = css(c, a); ctx.lineWidth = w; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.beginPath(); ctx.moveTo(...pts[0]);
  if (pts.length === 3) ctx.quadraticCurveTo(...pts[1], ...pts[2]); else for (const p of pts.slice(1)) ctx.lineTo(...p);
  ctx.stroke();
};

/** Millstone ruff: starched folds round the neck. */
function ruff(ctx, x, y, rx, ry, n, seed) {
  const r = rng(seed);
  ctx.fillStyle = css(tone(P.white, 0.3)); ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, TAU); ctx.fill();
  for (const depth of [0.72, 1]) for (let i = 0; i < n; i++) {
    const a = (TAU * i) / n - Math.PI / 2; const c = Math.cos(a); const s = Math.sin(a);
    const lit = 0.62 - c * 0.24 + s * 0.02 + (r() - 0.5) * 0.08 - (1 - depth) * 0.5;
    const ex = x + c * rx * depth; const ey = y + s * ry * depth;
    ctx.fillStyle = css(tone(P.white, lit)); ctx.beginPath(); ctx.ellipse(ex, ey, rx * 0.085, ry * 0.24, a * 0.2, 0, TAU); ctx.fill();
    line(ctx, [[x + c * rx * 0.3, y + s * ry * 0.3], [ex, ey]], 1.2, tone(P.white, i % 2 ? lit + 0.12 : lit - 0.34), 0.75);
    ctx.fillStyle = css(tone(P.white, lit - 0.42), 0.9); ctx.beginPath(); ctx.ellipse(ex, ey + ry * 0.03, rx * 0.036, ry * 0.12, 0, 0, TAU); ctx.fill();
  }
}

/** Shoulders and chest, cut off by the bottom of the picture. */
function coat(ctx, wide, stops, options) {
  ctx.save(); ctx.beginPath(); ctx.moveTo(88, 176); ctx.quadraticCurveTo(120 - wide * 0.75, 184, 120 - wide, 216); ctx.quadraticCurveTo(112 - wide, 240, 110 - wide, 272); ctx.lineTo(130 + wide, 272); ctx.quadraticCurveTo(128 + wide, 240, 120 + wide, 216); ctx.quadraticCurveTo(120 + wide * 0.75, 184, 152, 176); ctx.closePath(); ctx.clip();
  blob(ctx, 126, 262, wide * 1.3, 104, stops, { count: 300, size: 0.16, clipTo: false, ...options });
  ctx.restore();
}

function eyes(ctx, x, y, gap, s, { look = 0, up = 0, lid = 0.35, iris = P.brown, brow = 0, browAt = 1, browC = P.brown, white = 0.78 }) {
  for (const k of [-1, 1]) {
    const ex = x + k * gap;
    ctx.fillStyle = css(tone(P.skin, 0.22), 0.5); ctx.beginPath(); ctx.ellipse(ex, y, s * 1.45, s * 1.15, 0, 0, TAU); ctx.fill();
    ctx.save(); ctx.beginPath(); ctx.ellipse(ex, y, s * 1.08, s * 0.72, 0, 0, TAU); ctx.clip();
    ctx.fillStyle = css(tone(P.white, k < 0 ? white : white - 0.13)); ctx.fillRect(ex - s * 2, y - s * 2, s * 4, s * 4);
    const ix = ex + look * s * 0.52; const iy = y + up * s * 0.3;
    ctx.fillStyle = css(tone(iris, 0.42)); ctx.beginPath(); ctx.arc(ix, iy, s * 0.56, 0, TAU); ctx.fill();
    ctx.fillStyle = '#080403'; ctx.beginPath(); ctx.arc(ix, iy, s * 0.3, 0, TAU); ctx.fill();
    ctx.fillStyle = '#fffaf0'; ctx.beginPath(); ctx.arc(ix - s * 0.2, iy - s * 0.2, s * 0.13, 0, TAU); ctx.fill();
    ctx.fillStyle = css(tone(P.skin, k < 0 ? 0.5 : 0.36)); ctx.fillRect(ex - s * 2, y - s * 2, s * 4, s * (1.28 + lid * 1.3));
    ctx.restore();
    line(ctx, [[ex - s * 1.1, y - s * 0.72 + s * lid * 1.05 + s * 0.3], [ex, y - s * 0.95 + s * lid * 1.35], [ex + s * 1.1, y - s * 0.72 + s * lid * 1.05 + s * 0.3]], s * 0.24, tone(P.brown, 0.1));
    line(ctx, [[ex - s * 0.9, y + s * 0.62], [ex, y + s * 0.92], [ex + s * 0.9, y + s * 0.58]], s * 0.14, tone(P.skin, 0.28), 0.8);
    const by = y - s * 1.75 * browAt;
    line(ctx, [[ex - k * s * 1.05, by - brow * s * 0.75], [ex, by - s * 0.35], [ex + k * s * 1.3, by + s * 0.2 + brow * s * 0.2]], s * 0.36, tone(browC, 0.3));
  }
}

function hand(ctx, x, y, s, stops, cuff, sleeve) {
  blob(ctx, x + s * 0.2, y + s * 2.5, s * 0.95, s * 1.7, sleeve, { count: 60, size: 0.4, gain: 0.7, rot: 0.12, seed: 4 });
  blob(ctx, x + s * 0.1, y + s * 1.05, s * 0.8, s * 0.36, cuff, { count: 40, size: 0.5, ambient: 0.35, gain: 0.6, seed: 5 });
  for (const [a, l] of [[-0.3, 1.45], [0.02, 1.6], [0.36, 0.8], [0.62, 0.7]]) stroke(ctx, [[x + a * s, y + s * 0.2], [x + a * s * 1.35, y - l * s * 0.6], [x + a * s * 1.5, y - l * s]], s * 0.36, tone(stops, 0.72 - a * 0.25), { taper: 0.25 });
  blob(ctx, x + s * 0.06, y + s * 0.42, s * 0.62, s * 0.6, stops, { count: 50, size: 0.4, ambient: 0.2, gain: 0.75, seed: 6 });
  stroke(ctx, [[x - s * 0.4, y + s * 0.5], [x - s * 0.85, y - s * 0.05]], s * 0.32, tone(stops, 0.8), { taper: 0.3 });
}

function plume(ctx, x, y, len, a, stops, seed) {
  const r = rng(seed);
  for (let i = 0; i < 46; i++) {
    const u = i / 46; const px = x + Math.cos(a + u * 1.2) * len * u; const py = y + Math.sin(a + u * 1.2) * len * u - Math.sin(u * Math.PI) * len * 0.16;
    const w = Math.sin(u * Math.PI * 0.86 + 0.3) * len * 0.24;
    for (const k of [-1, 1]) stroke(ctx, [[px, py], [px + Math.cos(a + k * 1.2) * w * 0.6, py + Math.sin(a + k * 1.2) * w * 0.6], [px + Math.cos(a + k * 0.8 + 0.5) * w, py + Math.sin(a + k * 0.8 + 0.5) * w + w * 0.2]], 2.6, tone(stops, 0.5 + r() * 0.4 - (k > 0 ? 0.16 : 0)), { taper: 0.8 });
  }
}

/** Poses: look (-1 left .. 1 right), brow (-1 cross .. 1 raised), mouth (-1 sour .. 1 smug), hand up, lid, pin (canvas of a won flower). */
const PAINT = {
  widow(ctx, p) {
    coat(ctx, 98, P.black, { seed: 2, gain: 0.72, ambient: 0.03 });
    for (let i = 0; i < 6; i++) { ctx.fillStyle = css(tone(P.gold, 0.7)); ctx.beginPath(); ctx.arc(116, 212 + i * 9, 1.8, 0, TAU); ctx.fill(); }
    blob(ctx, 120, 92, 55, 58, P.white, { seed: 3, count: 200, size: 0.22, ambient: 0.22, gain: 0.72 });
    ruff(ctx, 120, 168, 92, 33, 40, 7);
    blob(ctx, 120, 108, 38, 53, P.skin, { seed: 4, count: 260, size: 0.17, ambient: 0.36, gain: 0.54, grain: 0.035, tint: P.rose, tintBy: (nx, ny) => 0.42 * Math.exp(-(((Math.abs(nx) - 0.5) / 0.26) ** 2) - ((ny - 0.2) / 0.22) ** 2) });
    // cap drawn tight round the forehead
    line(ctx, [[82, 106], [92, 58], [120, 56]], 9, tone(P.white, 0.84)); line(ctx, [[120, 56], [150, 58], [158, 106]], 9, tone(P.white, 0.56));
    line(ctx, [[86, 104], [96, 66], [120, 63]], 1.6, tone(P.white, 0.4)); line(ctx, [[120, 63], [146, 66], [154, 104]], 1.6, tone(P.white, 0.26));
    eyes(ctx, 119, 102, 16, 7.4, { look: p.look, lid: p.lid ?? 0.5, brow: p.brow, browC: P.brown, iris: P.blue });
    line(ctx, [[121, 100], [126, 118], [121, 126]], 3.4, tone(P.skin, 0.36), 0.8); line(ctx, [[117, 104], [115, 116], [116, 121]], 3, tone(P.skin, 0.95), 0.9); line(ctx, [[113, 126], [119, 129], [125, 126]], 2, tone(P.skin, 0.18), 0.9);
    line(ctx, [[107, 139 - p.mouth * 2.6], [119, 137 + p.mouth * 3.4], [131, 139 - p.mouth * 2.6]], 3, tone(P.crimson, 0.36)); line(ctx, [[111, 144], [119, 146], [127, 143]], 2.4, tone(P.skin, 0.32), 0.55);
    for (const [a, b, c, d] of [[100, 128, 104, 142], [138, 128, 134, 142]]) line(ctx, [[a, b], [(a + c) / 2 - 2, (b + d) / 2], [c, d]], 1.4, tone(P.skin, 0.26), 0.6);
    if (p.hand) hand(ctx, 208, 128, 17, P.skin, P.white, P.black);
  },
  baron(ctx, p) {
    coat(ctx, 106, P.crimson, { seed: 12, gain: 0.66, ambient: 0.05, tint: P.plum, tintBy: () => 0.4 });
    for (let i = 0; i < 40; i++) { const x = 20 + ((i * 53) % 200); const y = 222 + ((i * 31) % 54); line(ctx, [[x, y], [x + 5, y - 6]], 2, tone(P.gold, 0.4 + (200 - x) / 500), 0.6); }
    blob(ctx, 120, 118, 47, 68, P.brown, { seed: 13, count: 200, size: 0.18, gain: 0.6, ambient: 0.06, long: 1.6, flow: 0.2 }); // hair
    blob(ctx, 120, 186, 74, 26, P.white, { seed: 14, count: 160, size: 0.3, ambient: 0.3, gain: 0.65 });
    for (let i = 0; i < 17; i++) { const a = Math.PI * (0.06 + 0.88 * (i / 16)); ctx.fillStyle = css(tone(P.white, 0.86 - (1 - i / 16) * 0.36)); ctx.beginPath(); ctx.arc(120 + Math.cos(a) * 74, 188 + Math.sin(a) * 25, 5.5, 0, TAU); ctx.fill(); ctx.fillStyle = css(tone(P.plum, 0.2)); ctx.beginPath(); ctx.arc(120 + Math.cos(a) * 73, 188 + Math.sin(a) * 24, 1.7, 0, TAU); ctx.fill(); }
    blob(ctx, 120, 118, 42, 52, P.skin, { seed: 15, count: 280, size: 0.17, ambient: 0.33, gain: 0.55, grain: 0.04, tint: P.vermilion, tintBy: (nx, ny) => 0.5 * Math.exp(-(((Math.abs(nx) - 0.5) / 0.28) ** 2) - ((ny - 0.16) / 0.22) ** 2) });
    eyes(ctx, 119, 108, 17, 7.6, { look: p.look, lid: p.lid ?? 0.26, brow: p.brow, browC: P.brown, iris: P.olive });
    blob(ctx, 120, 125, 11, 12, P.vermilion, { seed: 16, count: 50, size: 0.4, ambient: 0.24, gain: 0.7, tint: P.skin, tintBy: () => 0.45 });
    ctx.fillStyle = 'rgba(255,246,230,.8)'; ctx.beginPath(); ctx.ellipse(115, 120, 2.6, 2, 0, 0, TAU); ctx.fill();
    line(ctx, [[108, 148 - p.mouth], [119, 147 + p.mouth * 4], [130, 148 - p.mouth]], 3.4, tone(P.crimson, 0.32));
    for (const k of [-1, 1]) for (let i = 0; i < 7; i++) line(ctx, [[120 + k * 2, 139 + i * 0.7], [120 + k * 15, 137 + i], [120 + k * (27 + i * 0.6), 130 - p.mouth * 3 + i * 0.8]], 2, tone(P.brown, 0.34 + (k < 0 ? 0.24 : 0) + (i % 3) * 0.07));
    for (let i = 0; i < 9; i++) line(ctx, [[114 + i * 1.4, 157], [120, 172 + (4 - Math.abs(4 - i)) * 2]], 2, tone(P.brown, 0.55 - i * 0.03));
    // the hat
    ctx.save(); ctx.translate(120, 74); ctx.rotate(-0.12);
    blob(ctx, 0, 0, 92, 17, P.black, { seed: 17, count: 160, size: 0.4, gain: 0.85, ambient: 0.08 });
    blob(ctx, 2, -24, 45, 34, P.black, { seed: 18, count: 160, size: 0.24, gain: 0.85, ambient: 0.08 });
    line(ctx, [[-42, -8], [0, 3], [46, -8]], 7, tone(P.crimson, 0.5));
    ctx.restore();
    plume(ctx, 88, 58, 92, -0.95, P.white, 19);
    if (p.hand) hand(ctx, 212, 120, 18, P.skin, P.white, P.crimson);
  },
  monkey(ctx, p) {
    coat(ctx, 76, P.blue, { seed: 22, gain: 0.6, ambient: 0.05 });
    for (let i = 0; i < 5; i++) { ctx.fillStyle = css(tone(P.gold, 0.76)); ctx.beginPath(); ctx.arc(118, 214 + i * 11, 2.6, 0, TAU); ctx.fill(); }
    for (const k of [-1, 1]) { blob(ctx, 120 + k * 53, 112, 17, 20, P.brown, { seed: 23, count: 50, size: 0.35, gain: 0.8, ambient: 0.14 }); blob(ctx, 120 + k * 53, 113, 9, 12, P.skin, { seed: 24, count: 26, size: 0.5, gain: 0.66, ambient: 0.12 }); }
    blob(ctx, 120, 110, 53, 55, P.brown, { seed: 25, count: 420, size: 0.09, gain: 0.8, ambient: 0.1, long: 1.5, flow: 1.3, clipTo: false, grain: 0.12 });
    ruff(ctx, 120, 172, 70, 24, 30, 27);
    blob(ctx, 103, 105, 20, 21, P.skin, { seed: 28, count: 80, size: 0.28, gain: 0.7, ambient: 0.18 }); blob(ctx, 137, 105, 20, 21, P.skin, { seed: 29, count: 80, size: 0.28, gain: 0.58, ambient: 0.14 });
    blob(ctx, 120, 138, 29, 23, P.skin, { seed: 30, count: 130, size: 0.24, gain: 0.62, ambient: 0.32 });
    eyes(ctx, 120, 105, 17, 9.4, { look: p.look, lid: p.lid ?? 0.06, brow: p.brow, browAt: 0.95, browC: P.brown, iris: P.apricot, white: 0.7 });
    for (const k of [-1, 1]) { ctx.fillStyle = css(tone(P.brown, 0.1)); ctx.beginPath(); ctx.ellipse(120 + k * 4.4, 127, 2.2, 3, k * 0.4, 0, TAU); ctx.fill(); }
    if (p.mouth > 0.6) { ctx.fillStyle = css(tone(P.plum, 0.2)); ctx.beginPath(); ctx.ellipse(120, 144, 16, 7.5, 0, 0, Math.PI); ctx.fill(); ctx.fillStyle = css(tone(P.white, 0.86)); ctx.fillRect(107, 144, 26, 3.4); }
    line(ctx, [[101, 143 - p.mouth * 4], [120, 144 + (p.mouth > 0.6 ? 0 : p.mouth * 6)], [139, 143 - p.mouth * 4]], 2.6, tone(P.brown, 0.16));
    ctx.save(); ctx.translate(126, 62); ctx.rotate(0.2);
    blob(ctx, 0, 0, 37, 8, P.crimson, { seed: 31, count: 60, size: 0.5, gain: 0.7, ambient: 0.1 }); blob(ctx, 0, -11, 22, 15, P.crimson, { seed: 32, count: 70, size: 0.35, gain: 0.7, ambient: 0.1 });
    ctx.restore();
    plume(ctx, 137, 52, 56, -1.5, P.yellow, 33);
    if (p.hand) hand(ctx, 200, 130, 15, P.brown, P.white, P.blue);
  },
};

const cache = new Map();
/** A bidder in a pose, `k` pixels per painted unit (the painting is 240 x 270). */
export function portrait(who, pose, k = 1) {
  const p = { look: 0, brow: 0, mouth: 0, hand: 0, ...pose };
  const key = `${who}:${JSON.stringify(p)}:${k}`;
  if (cache.has(key)) return cache.get(key);
  if (cache.size > 60) cache.clear();
  const c = canvas(240 * k, 270 * k);
  const ctx = c.getContext('2d');
  ctx.scale(k, k);
  PAINT[who](ctx, p);
  impasto(c, 0.35);
  cache.set(key, c);
  return c;
}

export const RIVALS = [
  { id: 'widow', name: 'Mevrouw Zuurbier' },
  { id: 'baron', name: 'Baron van Bluf' },
  { id: 'monkey', name: 'Joost' },
];
/** Where a won flower is worn: hat, ruff, hat. [x, y, size] in painted units. */
export const PINS = { widow: [66, 176, 60], baron: [154, 62, 66], monkey: [96, 60, 52] };

const SAY = {
  // the clock beat you
  took: {
    widow: ['Sold to patience, for once.', 'I knew it at my christening.', 'One hesitates, one goes without.', 'My late husband also waited.', 'It will look well on my mantel. Alone.', 'You were thinking. I heard it.'],
    baron: ['Mine! I never read the label either!', 'Fortune favours the hat.', 'I had a feeling. In the knee.', 'Put it on the bill. Whose? Good question.', 'Ha! I own a ship just for these.'],
    monkey: ['Ook.', '(He is already eating it.)', '(He bows. He has practised.)', 'Eek. (He pays in walnuts.)', '(Even the monkey knew.)'],
  },
  // you stopped and were wrong
  wrong: {
    widow: ['Confident. How brave.', 'I have heard worse. Not today.', 'So early, and so mistaken.', 'Do sit down, dear.', 'The clock was right. You were not.', 'My ruff knows that one.'],
    baron: ['Splendid nerve! Dreadful Dutch!', 'I would have said the same. Hence my debts.', 'Wrong with such posture!', 'Never explain. Order wine.', 'I lost a windmill that way.'],
    monkey: ['(Slow clapping.)', 'Ook? Ook.', '(He offers you a walnut.)', '(He covers his eyes.)', '(He writes it down.)'],
  },
  // you were right, early
  bold: {
    widow: ['Hm.', 'Beginner’s nerve.', 'I was about to.', 'Somebody has been studying.'],
    baron: ['Outrageous! Do it again!', 'By my feather!', 'I blinked! It doesn’t count!', 'Marry my cousin!'],
    monkey: ['Ook!!', '(He takes off his hat.)', '(He drops his walnut.)', '(He looks at you differently now.)'],
  },
  // right, late
  late: {
    widow: ['At that price, keep it.', 'Eventually. Very good.', 'My soup was faster.'],
    baron: ['Prudent! I detest prudent.', 'A bargain! How sad!', 'I nearly nodded off, well done!'],
    monkey: ['(He yawns.)', 'Ook, says the monkey. Meaning: finally.', '(He was asleep.)'],
  },
  // the rival stops the clock and fails the proof
  bluff: {
    widow: ['It is plainly “%”. … It is not?'],
    baron: ['That is “%”! I’d stake my hat!', '“%”! Everybody knows! … Everybody?', 'Clearly “%”. My tutor was a genius.'],
    monkey: ['(He points at “%”.)', 'Ook. (He means “%”.)'],
  },
};
let last = '';
export function remark(kind, who, random = Math.random) {
  const list = SAY[kind][who].filter((s) => s !== last);
  last = (list.length ? list : SAY[kind][who])[Math.floor(random() * (list.length || 1))];
  return last;
}
