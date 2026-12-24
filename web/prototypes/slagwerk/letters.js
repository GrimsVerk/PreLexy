// Square lettering on a 5 x 5 grid, after the De Stijl alphabets of around 1920: no curves, and
// every letter may be stretched to fill the block it is given.
const GLYPHS = {
  A: '11111 10001 11111 10001 10001', B: '11110 10010 11111 10001 11111', C: '11111 10000 10000 10000 11111',
  D: '11110 10001 10001 10001 11110', E: '11111 10000 11110 10000 11111', F: '11111 10000 11110 10000 10000',
  G: '11111 10000 10111 10001 11111', H: '10001 10001 11111 10001 10001', I: '1 1 1 1 1',
  J: '00001 00001 00001 10001 11111', K: '10001 10010 11100 10010 10001', L: '10000 10000 10000 10000 11111',
  M: '11111 10101 10101 10001 10001', N: '11111 10001 10001 10001 10001', O: '11111 10001 10001 10001 11111',
  P: '11111 10001 11111 10000 10000', Q: '11111 10001 10001 10011 11111', R: '11111 10001 11111 10010 10001',
  S: '11111 10000 11111 00001 11111', T: '11111 00100 00100 00100 00100', U: '10001 10001 10001 10001 11111',
  V: '10001 10001 10001 01010 00100', W: '10001 10001 10101 10101 11111', X: '10001 01010 00100 01010 10001',
  Y: '10001 10001 11111 00100 00100', Z: '11111 00010 00100 01000 11111', ' ': '00 00 00 00 00',
  0: '11111 10001 10001 10001 11111', 1: '110 010 010 010 111', 2: '11111 00001 11111 10000 11111',
  3: '11111 00001 01111 00001 11111', 4: '10001 10001 11111 00001 00001', 5: '11111 10000 11111 00001 11111',
  6: '11111 10000 11111 10001 11111', 7: '11111 00001 00001 00001 00001', 8: '11111 10001 11111 10001 11111',
  9: '11111 10001 11111 00001 11111',
};

/** Rectangles [x, y, w, h] in grid units, plus the total width in units (height is always 5). */
export function shapes(text) {
  const rects = [];
  let x = 0;
  for (const letter of text.toUpperCase()) {
    const rows = (GLYPHS[letter] ?? GLYPHS[' ']).split(' ');
    const wide = rows[0].length;
    rows.forEach((row, y) => {
      for (const run of row.matchAll(/1+/g)) rects.push([x + run.index, y, run[0].length, 1]);
    });
    // vertical runs too, so no hairlines show between rows
    for (let c = 0; c < wide; c++)
      for (const run of rows.map((r) => r[c]).join('').matchAll(/1{2,}/g)) rects.push([x + c, run.index, 1, run[0].length]);
    x += wide + 1;
  }
  return { rects, width: Math.max(1, x - 1) };
}

/** An SVG that fills its box, stretching the letters. */
export function lettering(text) {
  const { rects, width } = shapes(text);
  const path = rects.map(([x, y, w, h]) => `M${x} ${y}h${w}v${h}h${-w}z`).join('');
  return `<svg viewBox="0 0 ${width} 5" preserveAspectRatio="none" shape-rendering="crispEdges" role="img" aria-label="${text}"><path fill="currentColor" d="${path}"/></svg>`;
}
