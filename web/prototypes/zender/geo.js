// One shape for everything: a dial low on the screen, a lit scale arched over it, and the ether
// fanning out above. `u` runs from -1 (left end of the band) to 1 (right end).

export function layout(W, H) {
  const phone = W < 1000 && H > W * 0.95;
  const k = phone ? 1 : Math.min(1.7, Math.max(0.66, Math.min(H / 760, W / 1180))); // size of type and furniture
  const knob = phone ? Math.min(W * 0.25, H * 0.15) : 176 * k;
  const r1 = knob + (phone ? 9 : 14 * k);
  const r2 = r1 + (phone ? Math.min(66 + (W > 500 ? 26 : 0), W * 0.165) : 92 * k);
  const half = phone ? 1.2 : 1.33;
  const cx = W / 2, cy = H - (phone ? Math.max(knob + 30, H * 0.17) : 124 * k);
  return { W, H, phone, k, low: !phone && H < 600, cx, cy, knob, hub: knob * (phone ? 0.52 : 0.44), r1, r2, half, reach: cy - r2, bend: phone ? 0.96 : 0.45, L: phone ? 150 : 520 * k };
}

const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** Position on the band under a point of the screen. Close to the dial it is an angle; far out rays bend upright. */
export function bandAt(g, x, y) {
  const dx = x - g.cx, dy = y - g.cy, r = Math.hypot(dx, dy);
  const angle = Math.atan2(dx, -dy) / g.half, across = dx / (g.W / 2);
  return angle + (across - angle) * smooth(g.r2, g.r2 + g.L, r) * g.bend;
}

/** Screen point of band position u at distance r from the dial's centre. */
export function pointAt(g, u, r) {
  let lo = -Math.PI / 2, hi = Math.PI / 2;
  for (let i = 0; i < 24; i++) {
    const mid = (lo + hi) / 2;
    if (bandAt(g, g.cx + r * Math.sin(mid), g.cy - r * Math.cos(mid)) < u) lo = mid; else hi = mid;
  }
  return { x: g.cx + r * Math.sin(lo), y: g.cy - r * Math.cos(lo) };
}

export const kHz = (u) => Math.round((6100 + u * 220) / 5) * 5;

// Invented wave names, printed on the glass.
export const PLACES = ['Nevelzee', 'Spookduin', 'Holle Maan', 'Kraaiennest', 'Zoutpad', 'Nachtpont', 'Veenlicht', 'Dijkwacht', 'Verre Wal'];
export const placeAt = (u) => PLACES[Math.min(PLACES.length - 1, Math.max(0, Math.round(((u + 0.85) / 1.7) * (PLACES.length - 1))))];
