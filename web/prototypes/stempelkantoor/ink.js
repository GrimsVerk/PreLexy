// Ink, pencil and paper: things that must never come out the same twice.
const FONT = 'Archivo, "Helvetica Neue", Arial, sans-serif';
const INK = { ok: '#1a2fc4', no: '#e3210f', in: '#141414' };
const TEXT = { ok: 'GOEDGEKEURD', no: 'AFGEKEURD', in: 'INGESCHREVEN' };

/** One imprint on a canvas. `weight` 0-1: held longer means more ink. */
export function imprint(kind, weight = 0.5) {
  const W = kind === 'ok' ? 190 : 236, H = kind === 'ok' ? 190 : 116, R = 2;
  const cv = Object.assign(document.createElement('canvas'), { width: W * R, height: H * R, className: `ink ink-${kind}` });
  cv.style.width = `${W}px`; cv.style.height = `${H}px`;
  const g = cv.getContext('2d');
  g.scale(R, R); g.translate(W / 2, H / 2);
  g.fillStyle = g.strokeStyle = INK[kind];
  g.textAlign = 'center'; g.textBaseline = 'middle';
  if (kind === 'ok') {
    g.lineWidth = 6; ring(g, 86); g.lineWidth = 2; ring(g, 77); ring(g, 52);
    around(g, 'MINISTERIE VAN BETEKENIS', 64.5, -Math.PI / 2, 1); around(g, 'LOKET 7', 64.5, Math.PI / 2, -1);
    g.fillRect(-93, -17, 186, 34);
    g.fillStyle = '#000'; g.globalCompositeOperation = 'destination-out';
    fit(g, TEXT.ok, 0, 1.5, 170, 25);
    g.globalCompositeOperation = 'source-over'; g.fillStyle = INK.ok;
    g.font = `700 11px ${FONT}`; g.fillText(new Date().toLocaleDateString('nl-NL', { day: '2-digit', month: '2-digit', year: 'numeric' }), 0, 31);
    for (let i = 0; i < 3; i++) g.fillRect(-12 + i * 9, -36, 6, 6);
  } else {
    g.lineWidth = kind === 'no' ? 7 : 4;
    g.strokeRect(-W / 2 + 8, -H / 2 + 8, W - 16, H - 16);
    if (kind === 'in') { g.lineWidth = 1.5; g.strokeRect(-W / 2 + 14, -H / 2 + 14, W - 28, H - 28); }
    fit(g, TEXT[kind], 0, -4, W - 42, 46);
    g.font = `700 11px ${FONT}`;
    g.fillText(kind === 'no' ? 'Ministerie van Betekenis  ·  Loket 7' : 'Woordregister  ·  Loket 7', 0, 30);
  }
  wear(g, W, H, R, weight);
  return cv;
}
const ring = (g, r) => { g.beginPath(); g.arc(0, 0, r, 0, 7); g.stroke(); };
function fit(g, text, x, y, width, size) {
  g.font = `900 ${size}px ${FONT}`;
  g.font = `900 ${Math.min(size, (size * width) / g.measureText(text).width)}px ${FONT}`;
  g.fillText(text, x, y);
}
function around(g, text, r, centre, dir) {
  g.font = `800 12px ${FONT}`;
  const gap = 0.158;
  [...text].forEach((ch, i) => {
    const a = centre + dir * (i - (text.length - 1) / 2) * gap;
    g.save(); g.rotate(a); g.translate(r, 0); g.rotate(dir * Math.PI / 2); g.fillText(ch, 0, 0); g.restore();
  });
}
/** Dry spots, one edge pressed harder than the other, a few specks outside the line. */
function wear(g, W, H, R, weight) {
  g.setTransform(1, 0, 0, 1, 0, 0);
  const w = W * R, h = H * R, img = g.getImageData(0, 0, w, h), d = img.data;
  const a = Math.random() * 6.3, cx = Math.cos(a), cy = Math.sin(a), seed = Math.random() * 1000;
  const cell = 34, n = Math.ceil(Math.max(w, h) / cell) + 2, grid = Float32Array.from({ length: n * n }, Math.random);
  const at = (x, y) => {
    const gx = x / cell, gy = y / cell, x0 = gx | 0, y0 = gy | 0, fx = gx - x0, fy = gy - y0, i = y0 * n + x0;
    return (grid[i] * (1 - fx) + grid[i + 1] * fx) * (1 - fy) + (grid[i + n] * (1 - fx) + grid[i + n + 1] * fx) * fy;
  };
  for (let y = 0, i = 3; y < h; y++) for (let x = 0; x < w; x++, i += 4) {
    if (!d[i]) continue;
    const lean = ((x / w - 0.5) * cx + (y / h - 0.5) * cy) * 0.7;
    const fine = Math.abs(Math.sin((x >> 1) * 12.9898 + (y >> 1) * 78.233 + seed) * 43758.5453) % 1;
    const ink = 0.72 + weight * 0.3 + lean - at(x, y) * 0.5;
    d[i] *= fine > ink + 0.42 ? 0.08 : Math.min(1, Math.max(0.25, ink + 0.35));
  }
  g.putImageData(img, 0, 0);
  g.fillStyle = 'currentColor';
}

/** A red pencil loop around a box, drawn twice round and never closed properly. Returns an SVG path. */
export function loop(x, y, w, h) {
  const cx = x + w / 2, cy = y + h / 2, rx = w / 2 + 12, ry = h / 2 + 8, start = -2.4 + Math.random() * 0.5, pts = [];
  const j = () => (Math.random() - 0.5) * 5;
  for (let i = 0; i <= 25; i++) {
    const a = start + (i / 25) * 12.2, k = 1 + (i / 25) * 0.05;
    const sq = 1 / Math.max(0.78, (Math.abs(Math.cos(a)) ** 3 + Math.abs(Math.sin(a)) ** 3) ** (1 / 3)); // squarish round text
    pts.push([cx + Math.cos(a) * rx * k * sq * 0.92 + j(), cy + Math.sin(a) * ry * k * sq * 0.92 + j()]);
  }
  return smooth(pts);
}
export function smooth(p) {
  let d = `M${p[0][0].toFixed(1)} ${p[0][1].toFixed(1)}`;
  for (let i = 1; i < p.length - 1; i++) d += `Q${p[i][0].toFixed(1)} ${p[i][1].toFixed(1)} ${((p[i][0] + p[i + 1][0]) / 2).toFixed(1)} ${((p[i][1] + p[i + 1][1]) / 2).toFixed(1)}`;
  return d;
}

/** Paper fibre as a small tile, set as --grain. */
export function grain() {
  const s = 180, cv = Object.assign(document.createElement('canvas'), { width: s, height: s }), g = cv.getContext('2d'), img = g.createImageData(s, s);
  for (let i = 0; i < img.data.length; i += 4) { img.data[i + 3] = Math.random() ** 4 * 22; }
  g.putImageData(img, 0, 0);
  g.lineWidth = 0.7;
  for (let i = 0; i < 90; i++) {
    const x = Math.random() * s, y = Math.random() * s, a = Math.random() * 7;
    g.strokeStyle = i % 2 ? 'rgba(0,0,0,.05)' : 'rgba(255,255,255,.16)';
    g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a) * 6, y + Math.sin(a) * 6, x + Math.cos(a + 0.6) * 12, y + Math.sin(a + 0.6) * 12); g.stroke();
  }
  document.documentElement.style.setProperty('--grain', `url(${cv.toDataURL()})`);
}

/** The stamps themselves, seen from the side. Round knob approves, T-grip rejects, square one registers. */
export function stampArt(kind) {
  const c = { ok: ['#1a2fc4', '#4f63f0', '#0f1c80'], no: ['#e3210f', '#ff5a42', '#9c1206'], in: ['#1c1c1c', '#4a4a4a', '#000'] }[kind];
  const grip = {
    ok: `<circle cx="80" cy="30" r="27" fill="${c[0]}"/><path d="M80 3a27 27 0 0 0-27 27h12a15 15 0 0 1 15-15z" fill="${c[1]}"/>`,
    no: `<rect x="34" y="8" width="92" height="36" rx="18" fill="${c[0]}"/><path d="M52 8h52a8 8 0 0 1 0 9H46a18 18 0 0 1 6-9z" fill="${c[1]}"/>`,
    in: `<rect x="52" y="6" width="56" height="42" rx="5" fill="${c[0]}"/><rect x="52" y="6" width="56" height="10" rx="5" fill="${c[1]}"/>`,
  }[kind];
  return `<svg viewBox="0 0 160 128" aria-hidden="true"><path d="M68 40h24l8 40H60z" fill="${c[2]}"/>${grip}
    <rect x="6" y="76" width="148" height="34" rx="4" fill="${c[0]}"/><rect x="6" y="76" width="148" height="7" rx="3.5" fill="${c[1]}"/>
    <rect x="15" y="87" width="130" height="18" fill="#fff"/>
    <text x="80" y="101" text-anchor="middle" textLength="${kind === 'no' ? 96 : 118}" lengthAdjust="spacingAndGlyphs" font-family="Archivo, Arial, sans-serif" font-weight="900" font-size="15" fill="${c[0]}">${TEXT[kind]}</text>
    <rect x="11" y="110" width="138" height="7" fill="#3a2320"/><rect x="11" y="117" width="138" height="4" fill="${c[0]}"/></svg>`;
}
