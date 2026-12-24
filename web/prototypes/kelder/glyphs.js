// One typeface, one light. Every character on screen is a stamp from this sheet,
// pre-inked in each shade the lamp can have, from ember to flame.
export const FACE = 'Grenze';
export const GLYPHS = " abcdefghijklmnopqrstuvwxyz~=|-_.,:'ABCDEHIJKLMNORTVWZ0123456789°*+/\\ëéü";
export const SHADES = 30;
const index = new Map([...GLYPHS].map((c, i) => [c, i]));
export const glyph = (c) => index.get(c) ?? index.get(c.toLowerCase?.()) ?? index.get(c.normalize?.('NFD')[0]) ?? 0;

const STOPS = [[0, 10, 2, 0], [0.1, 38, 10, 2], [0.25, 84, 26, 6], [0.42, 150, 58, 14], [0.6, 212, 108, 30], [0.76, 246, 164, 70], [0.9, 255, 214, 142], [1, 255, 243, 214]];
/** The colour of light at strength 0..1. */
export function shade(v, alpha = 1) {
  v = Math.max(0, Math.min(1, v));
  let i = 1;
  while (i < STOPS.length - 1 && STOPS[i][0] < v) i++;
  const a = STOPS[i - 1], b = STOPS[i], k = (v - a[0]) / (b[0] - a[0]);
  const c = [1, 2, 3].map((j) => Math.round(a[j] + (b[j] - a[j]) * k));
  return `rgba(${c},${alpha})`;
}

/** The sheet: glyphs across, shades down. Wide letters are squeezed to fit their cell. */
export function sheet(w, h) {
  const canvas = document.createElement('canvas');
  canvas.width = w * GLYPHS.length;
  canvas.height = h * SHADES;
  const g = canvas.getContext('2d');
  g.textBaseline = 'alphabetic';
  g.textAlign = 'center';
  g.font = `600 ${h * 1.12}px ${FACE}, serif`;
  for (let s = 0; s < SHADES; s++) {
    g.fillStyle = shade(s / (SHADES - 1));
    [...GLYPHS].forEach((c, i) => {
      const wide = g.measureText(c).width;
      g.save();
      g.beginPath();
      g.rect(i * w, s * h, w, h);
      g.clip();
      g.translate((i + 0.5) * w, (s + 0.8) * h);
      if (wide > w) g.scale(w / wide, 1);
      g.fillText(c, 0, 0);
      g.restore();
    });
  }
  return canvas;
}
