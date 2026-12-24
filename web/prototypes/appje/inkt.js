// The pen. Every drawing in the game goes through brush(): a path is sampled, wobbled and turned into
// a stroke of uneven width, so nothing on the page has a machine-made line.

export const KLEUR = {
  inkt: '#21142f', wit: '#fffdf6', roze: '#ff7d9c', geel: '#ffd447', groen: '#35c49b', lucht: '#7ecdec',
  oranje: '#ff8f45', rood: '#e63c4b', paars: '#8464c9', bruin: '#a8643c', grijs: '#bdb6cb', donker: '#4b3a70',
  huid: '#ffc9a6', huid2: '#e0a074', bleek: '#e4ead2', goud: '#f2b01e', room: '#fff1cf', steen: '#d9485f',
};
const kleur = (k) => KLEUR[k] ?? k;
const NS = 'http://www.w3.org/2000/svg';
const meet = document.createElementNS(NS, 'path');

/** Same input, same number between 0 and 1. */
export function hash(text) {
  let h = 2166136261;
  for (const c of String(text)) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return ((h ^ (h >>> 13)) >>> 0) / 4294967296;
}
const ruis = (i, s) => Math.sin(i * 0.31 + s * 40) * 0.5 + Math.sin(i * 0.83 + s * 91) * 0.3 + Math.sin(i * 1.7 + s * 17) * 0.2;
const r1 = (n) => Math.round(n * 10) / 10;

function sample(d, stap = 3.2) {
  meet.setAttribute('d', d);
  const lengte = meet.getTotalLength();
  const n = Math.max(5, Math.ceil(lengte / stap));
  return Array.from({ length: n + 1 }, (_, i) => {
    const p = meet.getPointAtLength((lengte * i) / n);
    return [p.x, p.y];
  });
}

/** A stroke with thick and thin parts. Closed shapes overshoot their start a little, as a hand does. */
export function brush(pts, { closed = false, w = 3, seed = 0.5 } = {}) {
  const p = closed ? [...pts, ...pts.slice(1, 4)] : pts;
  const n = p.length - 1;
  const links = [];
  const rechts = [];
  for (let i = 0; i <= n; i++) {
    const a = p[Math.max(0, i - 1)];
    const b = p[Math.min(n, i + 1)];
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const l = Math.hypot(dx, dy) || 1;
    const punt = Math.min(1, 0.25 + Math.min(i, n - i) / Math.min(5, n / 2));
    const half = (w / 2) * (0.95 + 0.55 * ruis(i, seed)) * punt;
    links.push([p[i][0] - (dy / l) * half, p[i][1] + (dx / l) * half]);
    rechts.push([p[i][0] + (dy / l) * half, p[i][1] - (dx / l) * half]);
  }
  return veel([...links, ...rechts.reverse()]);
}
export const veel = (pts) => 'M' + pts.map((q) => `${r1(q[0])} ${r1(q[1])}`).join('L') + 'Z';
export const wiebel = (pts, seed, a = 0.8) => pts.map((q, i) => [q[0] + ruis(i, seed) * a, q[1] + ruis(i + 50, seed) * a]);

const potje = new Map();
/**
 * Draw shapes. Each is "fill|path|width|flags": fill a colour name or "-", flags "t" for halftone
 * shading and "n" for no outline. Subpaths must start with an absolute M.
 */
export function teken(vormen, { w = 3.4, seed = 0.3 } = {}) {
  const sleutel = vormen.join() + w + seed;
  if (potje.has(sleutel)) return potje.get(sleutel);
  let uit = '';
  vormen.forEach((v, k) => {
    const [fill, d, dikte, vlag = ''] = v.split('|');
    for (const deel of d.split(/(?=M)/)) {
      const closed = /z\s*$/i.test(deel);
      const s = seed + k * 0.137;
      const pts = wiebel(sample(deel), s);
      const vlak = veel(pts);
      if (fill !== '-') uit += `<path fill="${kleur(fill)}" d="${vlak}"${vlag.includes('n') ? '' : ' transform="translate(1 1.2)"'}/>`;
      if (vlag.includes('t')) uit += `<path fill="url(#raster)" d="${vlak}"/>`;
      if (!vlag.includes('n')) uit += `<path fill="${KLEUR.inkt}" d="${brush(pts, { closed, w: +dikte || w, seed: s })}"/>`;
    }
  });
  potje.set(sleutel, uit);
  return uit;
}

/** Shared patterns: halftone that grows towards the lower right, and even dots. */
export function patronen() {
  let punten = '';
  for (let y = 0; y < 17; y++)
    for (let x = 0; x < 17; x++) {
      const px = x * 6 + (y % 2) * 3;
      const r = Math.max(0, ((px + y * 6 * 1.3) / 230 - 0.42) * 5.2);
      if (r > 0.25) punten += `<circle cx="${px}" cy="${y * 6}" r="${r1(Math.min(2.7, r))}"/>`;
    }
  return `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>
    <pattern id="raster" width="102" height="102" patternUnits="userSpaceOnUse"><g fill="${KLEUR.inkt}" opacity=".3">${punten}</g></pattern>
    <pattern id="stip" width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(28)"><circle cx="4.5" cy="4.5" r="2.1" fill="${KLEUR.wit}" opacity=".5"/></pattern>
    <pattern id="stipdonker" width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(28)"><circle cx="4.5" cy="4.5" r="1.8" fill="${KLEUR.inkt}" opacity=".22"/></pattern>
  </defs></svg>`;
}

const cirkel = (x, y, r, ry = r) => `M${x - r} ${y} A${r} ${ry} 0 1 1 ${x + r} ${y} A${r} ${ry} 0 1 1 ${x - r} ${y} Z`;

/** Things, each in a 100 x 100 box standing on its bottom edge. */
export const DING = {
  taart: [`room|M14 58 L86 58 L82 94 L18 94 Z||t`, `roze|M10 60 C10 40 90 40 90 60 C88 76 80 66 74 70 C68 82 60 66 52 72 C44 80 38 66 30 70 C22 78 12 72 10 60 Z||t`, `wit|M46 46 L46 26 L54 26 L54 46 Z`, `geel|M50 24 C42 16 50 10 50 4 C56 12 58 18 50 24 Z|2.4`, `rood|${cirkel(28, 48, 6)}`, `rood|${cirkel(74, 48, 6)}`],
  vis: [`lucht|M8 56 C24 28 56 30 72 52 L94 34 L90 76 L72 60 C56 82 24 82 8 56 Z||t`, `wit|${cirkel(26, 50, 6)}`, `inkt|${cirkel(26, 51, 2)}|1`, `-|M40 40 C48 50 48 62 40 70`, `-|M12 60 L22 62`, `-|M54 46 C58 52 58 58 54 64|2.4`],
  kaas: [`geel|M6 62 L70 34 L94 56 L94 90 L6 90 Z||t`, `-|M6 64 L94 58`, `oranje|${cirkel(30, 77, 7)}`, `oranje|${cirkel(60, 72, 5)}`, `oranje|${cirkel(78, 80, 6)}`],
  geld: [`groen|M8 34 L92 28 L94 74 L10 80 Z||t`, `wit|${cirkel(51, 54, 14)}`, `-|M56 47 C46 44 44 64 57 61 M42 52 L54 51 M42 57 L53 56|2.4`, `-|M18 42 L26 41 M78 68 L86 67`],
  telefoon: [`donker|M30 10 L72 8 L74 92 L32 94 Z`, `lucht|M36 20 L67 18 L68 76 L37 78 Z||t`, `wit|${cirkel(53, 85, 3)}|2`],
  raam: [`bruin|M12 10 L88 8 L90 92 L10 94 Z||t`, `lucht|M20 18 L46 17 L46 48 L20 48 Z`, `lucht|M54 17 L81 16 L81 48 L54 48 Z`, `lucht|M20 56 L46 56 L46 85 L19 86 Z`, `lucht|M54 56 L81 56 L82 84 L54 85 Z`],
  gat: [`inkt|M10 52 L24 40 L20 24 L40 28 L52 10 L62 28 L84 20 L78 42 L94 54 L78 62 L86 82 L64 76 L50 94 L40 76 L18 84 L24 64 Z||`, `donker|M34 52 L44 38 L60 40 L70 54 L58 66 L42 66 Z||n`],
  deur: [`rood|M24 6 L76 4 L78 96 L22 96 Z||t`, `-|M32 16 L67 15 L68 46 L32 47 Z|2.4`, `-|M32 56 L68 55 L69 86 L31 87 Z|2.4`, `geel|${cirkel(68, 52, 4)}`],
  bed: [`bruin|M6 34 L14 34 L14 92 L6 92 Z`, `wit|M14 56 L34 54 L36 68 L14 70 Z`, `roze|M12 66 C40 56 60 58 92 64 L92 82 L12 82 Z||t`, `bruin|M88 56 L95 56 L95 92 L88 92 Z`],
  lamp: [`geel|M30 58 C8 38 24 6 50 6 C76 6 92 38 70 58 L66 72 L34 72 Z||t`, `grijs|M36 74 L64 74 L62 90 C56 98 44 98 38 90 Z`, `-|M38 82 L62 81`, `-|M42 70 L40 42 L50 52 L60 42 L58 70|2.4`],
  boek: [`rood|M8 22 L50 30 L92 20 L92 84 L50 94 L8 86 Z||t`, `wit|M14 16 C30 14 42 18 50 26 C58 18 72 14 86 14 L86 76 C70 76 58 80 50 88 C42 80 28 78 14 78 Z`, `-|M50 27 L50 86 M22 32 L42 36 M22 44 L42 48 M22 56 L42 60 M58 36 L78 31 M58 48 L78 43|2.2`],
  doos: [`bruin|M10 40 L50 50 L50 96 L12 84 Z||t`, `#c98351|M50 50 L92 38 L90 82 L50 96 Z||t`, `#e0a46f|M10 40 L52 28 L92 38 L50 50 Z`, `-|M30 34 L70 45|2.4`],
  brief: [`wit|M8 26 L92 22 L94 78 L8 82 Z||t`, `-|M8 27 L52 58 L92 23`, `rood|M74 64 L88 63 L88 75 L75 76 Z|2`],
  sok: [`roze|M36 8 L66 6 L64 52 C70 62 90 66 90 80 C88 94 60 94 46 84 C34 76 36 40 36 8 Z||t`, `wit|M34 8 L68 5 L67 20 L35 22 Z`, `geel|M74 68 C88 68 94 84 80 88 C74 84 72 74 74 68 Z`, `-|M37 34 L64 32 M37 46 L63 44`],
  pan: [`grijs|M14 46 L78 46 L74 88 C60 94 32 94 18 88 Z||t`, `oranje|${cirkel(46, 46, 32, 9)}`, `donker|M76 52 L98 46 L98 54 L76 62 Z`, `-|M32 30 C26 22 38 18 32 8 M48 28 C42 20 54 16 48 6 M62 30 C56 22 68 18 62 10|2.4`],
  motor: [`donker|${cirkel(20, 74, 18)}`, `donker|${cirkel(80, 74, 18)}`, `grijs|${cirkel(20, 74, 8)}`, `grijs|${cirkel(80, 74, 8)}`, `rood|M20 60 L34 44 C46 34 60 36 66 46 L90 50 L86 58 L62 72 L36 74 Z||t`, `-|M66 46 L60 24 L72 20`, `inkt|M16 46 C24 38 34 40 40 48 L30 54 Z`, `geel|${cirkel(76, 34, 6)}`],
  fiets: [`-|${cirkel(22, 72, 19)}`, `-|${cirkel(78, 72, 19)}`, `-|M22 72 L38 40 L68 40 L52 72 Z M38 40 L52 72 M68 40 L78 72 M68 40 L64 24 L78 22|4`, `rood|M28 36 L48 34 L44 41 L32 42 Z`],
  stoel: [`bruin|M24 6 L34 6 L36 54 L78 54 L78 64 L26 66 Z||t`, `-|M30 66 L26 96 M74 64 L78 96 M42 65 L40 92 M66 64 L66 90|5`],
  tafel: [`bruin|M4 34 L96 30 L96 42 L4 46 Z||t`, `-|M14 46 L10 96 M86 42 L90 96 M30 45 L30 86 M72 43 L72 84|5`],
  hamer: [`grijs|M22 12 L74 8 L78 30 L26 34 Z||t`, `bruin|M44 32 L56 31 L64 96 L52 96 Z`],
  ballon: [`rood|M50 66 C18 56 18 6 50 6 C82 6 82 56 50 66 Z||t`, `rood|M44 72 L50 65 L56 72 Z`, `-|M50 72 C40 80 60 88 50 98|2`, `wit|M34 22 C36 16 42 14 44 16 C40 20 38 26 36 30 Z||n`],
  hoed: [`donker|M26 30 L74 28 L72 72 L28 74 Z||t`, `rood|M27 58 L73 56 L73 68 L27 70 Z`, `donker|M4 76 C30 66 70 66 96 74 C80 90 20 92 4 76 Z`],
  ladder: [`-|M34 4 L26 98 M66 4 L74 98|5`, `-|M33 18 L67 18 M31 36 L69 36 M30 54 L70 54 M28 72 L72 72 M27 88 L73 88|4.4`],
  hart: [`rood|M50 90 C10 60 2 38 14 22 C28 8 44 16 50 34 C56 14 74 8 87 22 C98 38 88 62 50 90 Z||t`, `wit|M22 34 C22 26 28 22 33 23 C28 28 27 34 26 40 Z||n`],
  klok: [`rood|${cirkel(50, 54, 38)}||t`, `wit|${cirkel(50, 54, 28)}`, `-|M50 54 L50 34 M50 54 L64 62|4`, `geel|${cirkel(24, 16, 10)}`, `geel|${cirkel(76, 16, 10)}`, `-|M24 88 L16 97 M76 88 L84 97|4`],
  zon: [`geel|M50 4 L58 22 L74 10 L74 30 L94 28 L82 44 L98 54 L80 60 L90 78 L70 74 L68 94 L54 80 L42 96 L36 76 L16 86 L22 66 L2 60 L20 48 L6 32 L26 32 L24 12 L42 22 Z||t`, `oranje|${cirkel(50, 51, 20)}`],
  maan: [`geel|M62 6 C24 10 14 60 44 84 C58 96 78 94 88 84 C54 82 42 34 62 6 Z||t`],
  golf: [`lucht|M2 60 C10 44 20 44 26 58 C34 42 46 42 52 56 C60 40 72 42 78 56 C84 44 94 46 98 58 L98 96 L2 96 Z||t`, `-|M16 76 C22 70 28 70 34 76 M56 82 C62 76 70 76 76 82|2.4`],
  boot: [`rood|M4 58 L96 54 C90 82 78 92 66 92 L28 92 C14 88 8 74 4 58 Z||t`, `wit|M10 58 L94 54 L92 64 L12 68 Z`, `-|M48 56 L46 6|4`, `geel|M50 10 L82 46 L50 48 Z||t`, `wit|M43 16 L20 48 L43 48 Z`],
  plant: [`bruin|M30 66 L72 64 L66 96 L36 96 Z||t`, `groen|M50 66 C40 44 18 48 12 26 C36 22 48 38 50 60 C50 34 60 12 88 10 C90 36 66 44 52 64 Z||t`, `groen|M50 58 C40 38 42 16 52 4 C62 18 60 40 52 58 Z`],
  wcrol: [`wit|M16 26 L72 24 L72 78 L16 80 Z||t`, `wit|${cirkel(72, 51, 12, 27)}`, `bruin|${cirkel(72, 51, 5, 10)}`, `wit|M16 78 C20 88 12 92 18 99 L42 98 C36 90 42 86 40 78 Z`],
  mes: [`grijs|M46 4 C70 14 70 44 64 60 L46 60 Z||t`, `donker|M44 60 L64 60 L62 96 L48 96 Z`],
  bal: [`wit|${cirkel(50, 54, 40)}||t`, `inkt|M50 38 L66 49 L60 67 L40 67 L34 49 Z`, `-|M50 38 L50 16 M66 49 L86 42 M60 67 L72 84 M40 67 L28 84 M34 49 L13 43`],
  tv: [`donker|M4 14 L96 10 L98 78 L4 82 Z||t`, `lucht|M11 21 L90 18 L91 70 L11 74 Z`, `groen|M11 56 L91 52 L91 70 L11 74 Z||n`, `wit|${cirkel(52, 48, 6)}|2`, `-|M36 82 L30 96 M66 80 L72 96|5`],
  gitaar: [`oranje|M36 50 C16 50 14 66 22 72 C10 82 20 98 42 96 C64 96 70 84 60 72 C68 62 58 50 46 52 Z||t`, `inkt|${cirkel(41, 72, 8)}`, `bruin|M40 58 L70 8 L78 12 L48 62 Z`, `donker|M68 4 L84 10 L80 22 L66 14 Z`],
  pizza: [`oranje|M6 24 C30 6 70 6 94 24 L52 96 Z||t`, `geel|M14 32 C36 18 64 18 86 32 L52 88 Z`, `rood|${cirkel(40, 38, 7)}`, `rood|${cirkel(64, 42, 7)}`, `rood|${cirkel(52, 62, 6)}`],
  koffie: [`wit|M16 38 L72 38 C72 70 66 92 44 92 C22 92 16 70 16 38 Z||t`, `bruin|${cirkel(44, 38, 28, 8)}`, `-|M71 46 C94 42 92 76 65 74|5`, `-|M34 24 C28 16 40 12 34 4 M52 24 C46 16 58 12 52 4|2.4`],
  vlag: [`rood|M24 10 C44 2 60 22 92 10 L92 24 C62 36 46 16 24 26 Z`, `wit|M24 26 C46 16 62 36 92 24 L92 40 C62 52 46 32 24 42 Z`, `lucht|M24 42 C46 32 62 52 92 40 L92 56 C62 68 46 48 24 58 Z`, `-|M22 4 L20 98|5`],
  trui: [`groen|M30 14 L42 20 L58 20 L70 14 L96 42 L80 54 L74 46 L74 92 L26 92 L26 46 L20 54 L4 42 Z||t`, `geel|M26 56 L74 56 L74 66 L26 66 Z`, `-|M42 20 C44 28 56 28 58 20`],
  brood: [`bruin|M8 58 C2 32 24 24 34 30 C40 20 62 20 68 30 C84 24 98 36 92 58 L90 86 L10 86 Z||t`, `-|M30 36 L38 50 M50 32 L56 48 M70 36 L74 50`],
  douche: [`grijs|M20 98 L20 16 C22 4 56 4 58 18 L58 28 L50 28 L50 20 C48 12 30 12 28 20 L28 98 Z`, `grijs|M38 30 L72 28 L80 42 L32 44 Z||t`, `lucht|M40 54 L36 64 M54 54 L54 66 M68 54 L72 64 M36 76 L32 88 M54 78 L54 90 M72 74 L76 86|4`],
  toeter: [`geel|M8 44 L42 42 C66 40 78 26 90 12 L94 84 C80 70 66 60 42 58 L8 56 Z||t`, `rood|M30 58 L42 58 L42 80 L30 80 Z`, `-|M90 12 C82 30 82 66 94 84`],
  tand: [`wit|M20 18 C34 6 44 18 50 18 C58 18 68 6 82 18 C94 36 78 54 76 74 C74 96 62 96 60 76 C58 62 44 62 42 76 C40 96 28 94 26 74 C22 54 8 36 20 18 Z||t`],
  sleutel: [`goud|M34 8 C54 8 60 26 54 38 L82 70 L88 88 L74 90 L70 80 L62 80 L60 70 L40 48 C22 52 8 40 12 24 C16 12 24 8 34 8 Z||t`, `wit|${cirkel(30, 28, 7)}`],
  potlood: [`geel|M22 66 L70 12 L86 26 L38 80 Z||t`, `roze|M70 12 C76 4 92 18 86 26 Z`, `room|M22 66 L38 80 L14 90 Z`, `inkt|M20 82 L24 86 L14 90 Z|1`],
  bril: [`lucht|${cirkel(26, 56, 19)}||t`, `lucht|${cirkel(74, 56, 19)}||t`, `-|M45 54 C48 48 52 48 55 54 M7 54 L2 42 M93 54 L98 42|4.6`],
  vuur: [`oranje|M50 98 C14 98 10 66 26 48 C28 60 36 58 34 46 C32 28 48 20 48 4 C68 16 64 34 72 44 C76 40 76 34 74 28 C98 56 90 98 50 98 Z||t`, `geel|M50 96 C32 94 32 74 44 64 C46 72 54 70 52 58 C70 70 70 94 50 96 Z`],
  wereldbol: [`lucht|${cirkel(50, 44, 36)}||t`, `groen|M30 22 C44 12 52 26 44 36 C36 40 40 54 30 56 C20 48 18 32 30 22 Z M60 34 C74 26 84 38 82 50 C76 64 62 60 60 48 Z`, `-|M50 80 L50 92 M28 96 L72 95|5`],
  kroon: [`geel|M10 84 L6 30 L30 54 L50 16 L70 54 L94 28 L90 84 Z||t`, `rood|${cirkel(50, 70, 6)}`, `groen|${cirkel(28, 72, 4)}`, `groen|${cirkel(72, 71, 4)}`],
  ei: [`room|M50 8 C74 8 86 46 82 66 C78 88 64 96 50 96 C36 96 20 88 18 66 C14 44 28 8 50 8 Z||t`, `groen|${cirkel(38, 40, 6)}`, `groen|${cirkel(62, 58, 8)}`, `groen|${cirkel(36, 72, 5)}`],
  koffer: [`rood|M8 34 L92 32 L92 90 L8 92 Z||t`, `-|M34 33 L36 16 L64 16 L66 32|5`, `geel|M22 33 L30 33 L30 91 L22 91 Z`, `geel|M70 32 L78 32 L78 90 L70 91 Z`],
  paraplu: [`paars|M4 48 C10 4 90 2 96 46 C88 38 78 38 72 47 C66 38 56 38 50 47 C44 38 32 38 28 48 C22 40 12 40 4 48 Z||t`, `-|M50 46 L50 84 C50 98 34 98 34 86|4.4`, `-|M50 12 L50 4|3`],
  kast: [`bruin|M12 6 L88 4 L90 92 L10 94 Z||t`, `-|M50 6 L50 92`, `geel|${cirkel(43, 50, 3)}|2`, `geel|${cirkel(57, 50, 3)}|2`, `-|M20 16 L42 15 L42 82 L20 83 Z M58 15 L80 14 L81 81 L58 82 Z|2.2`],
  piano: [`donker|M6 16 L94 12 L94 50 L98 52 L98 66 L92 66 L92 92 L10 94 L8 68 L2 68 L2 54 L6 52 Z||t`, `wit|M6 55 L95 53 L95 63 L6 65 Z`, `inkt|M16 55 L20 55 L20 61 L16 61 Z M30 55 L34 55 L34 61 L30 61 Z M44 55 L48 54 L48 60 L44 61 Z M60 54 L64 54 L64 60 L60 60 Z M76 54 L80 54 L80 60 L76 60 Z|1`, `geel|M36 24 L64 23 L64 42 L36 43 Z|2`],
  spin: [`-|M34 52 L14 36 L4 54 M34 60 L12 60 L4 78 M36 66 L20 80 L18 96 M66 52 L86 36 L96 54 M66 60 L88 60 L96 78 M64 66 L80 80 L82 96|3.6`, `donker|${cirkel(50, 58, 20)}||t`, `wit|${cirkel(43, 54, 6)}|2`, `wit|${cirkel(58, 54, 6)}|2`, `inkt|${cirkel(44, 55, 2)}|1`, `inkt|${cirkel(57, 55, 2)}|1`, `-|M44 68 C48 71 54 71 57 67|2`],
  huis: [`steen|M18 44 L86 40 L82 94 L14 94 Z||t`, `donker|M8 48 L50 6 L96 42 Z||t`, `geel|M26 54 L42 53 L42 68 L26 69 Z`, `lucht|M56 60 L72 59 L71 94 L56 94 Z`],
  koek: [`bruin|${cirkel(50, 56, 38, 34)}||t`, `inkt|${cirkel(36, 46, 4)}|1`, `inkt|${cirkel(60, 40, 4)}|1`, `inkt|${cirkel(66, 64, 5)}|1`, `inkt|${cirkel(42, 70, 4)}|1`, `inkt|${cirkel(26, 62, 3)}|1`],
  auto: [`groen|M4 62 L18 58 L32 32 L70 30 L84 56 L97 60 L97 80 L4 82 Z||t`, `lucht|M34 38 L48 37 L48 56 L26 57 Z`, `lucht|M54 37 L67 36 L77 55 L54 56 Z`, `donker|${cirkel(26, 82, 12)}`, `donker|${cirkel(76, 81, 12)}`],
  vliegtuig: [`wit|M4 48 C10 38 70 38 84 42 L96 24 L99 54 C80 64 20 64 4 48 Z||t`, `lucht|M40 54 L66 54 L46 90 L34 90 Z`, `-|M18 47 L24 47 M34 46 L40 46 M50 46 L56 46 M66 46 L71 46|4`],
  tand2: [], bord: [],
  wc: [`wit|M14 10 L46 8 L46 48 L14 50 Z||t`, `wit|M14 50 L88 46 C88 66 72 74 62 74 L66 95 L26 96 L30 74 C18 70 14 62 14 50 Z||t`, `grijs|M20 48 L90 44 L88 52 L20 56 Z`],
  goudwc: [`goud|M14 10 L46 8 L46 48 L14 50 Z||t`, `goud|M14 50 L88 46 C88 66 72 74 62 74 L66 95 L26 96 L30 74 C18 70 14 62 14 50 Z||t`, `geel|M20 48 L90 44 L88 52 L20 56 Z`, `-|M60 22 L72 12 M66 30 L82 28|3`],
  lijst: [`goud|M6 10 L94 6 L96 92 L6 95 Z||t`, `lucht|M17 21 L84 18 L85 82 L17 85 Z`, `oranje|M32 44 C32 28 68 28 68 44 C72 70 60 80 50 80 C40 80 28 70 32 44 Z||t`, `inkt|${cirkel(42, 46, 3)}|1`, `inkt|${cirkel(58, 46, 3)}|1`, `wit|M42 60 L60 59 L58 66 L44 67 Z|2`],
  appel: [`rood|M50 34 C30 20 10 34 14 60 C18 86 36 98 50 90 C64 98 82 86 86 60 C90 34 70 20 50 34 Z||t`, `-|M50 34 C50 22 54 14 60 8|4`, `groen|M56 22 C66 10 80 14 84 18 C76 28 64 28 56 22 Z`],
};
delete DING.tand2; delete DING.bord;

// Faces. Each figure has a back, a place for the eyes and mouth, and things in front of the face.
// Box: 100 wide, 120 high, cut off at the chest.
const WIE = {
  bram: {
    romp: [`groen|M4 122 C6 94 26 88 50 90 C76 88 94 94 97 122 Z||t`],
    achter: [`huid2|M20 26 C22 8 78 6 80 26 L84 66 C80 92 22 92 17 66 Z||t`, `huid2|M18 42 C8 38 8 56 18 56 Z`, `huid2|M82 42 C92 38 92 56 82 56 Z`,
      `oranje|M15 50 C22 60 34 54 40 56 L60 56 C68 54 78 60 85 50 C92 84 78 112 62 104 C56 114 44 114 38 104 C22 112 8 86 15 50 Z||t`],
    oog: [38, 62, 38], mond: [50, 71, 1.15], neus: `huid2|M46 42 C38 58 62 58 54 42`,
    voor: [`oranje|M44 7 C40 -2 50 0 50 6 C52 -3 62 -1 56 8 Z`],
  },
  fenna: {
    romp: [`geel|M14 122 C16 98 34 94 50 96 C66 94 84 98 86 122 Z||t`, `wit|M34 94 L50 108 L66 93 L60 86 L40 86 Z`],
    achter: [`inkt|M20 74 C8 6 92 2 82 74 L74 78 L28 78 Z`, `huid|M28 28 L74 26 L68 70 L51 92 L34 72 Z||t`],
    oog: [40, 62, 48], mond: [51, 74, 0.7], neus: `-|M51 52 L48 62 L53 62`,
    voor: [`inkt|M24 36 C24 10 76 6 78 34 L70 36 L62 30 L54 37 L46 30 L38 37 L32 31 Z`, `-|${cirkel(40, 48, 10)}|3`, `-|${cirkel(62, 48, 10)}|3`, `-|M50 47 L52 47|3`, `geel|M80 40 L92 22 L96 26 L84 44 Z|2.4`],
  },
  wout: {
    romp: [`donker|M10 122 C12 104 30 98 50 98 C70 98 88 104 90 122 Z||t`, `donker|M34 104 L34 88 L66 88 L66 104 Z`],
    achter: [`bleek|M30 20 C34 6 68 6 72 22 L78 66 C80 100 24 102 24 66 Z||t`],
    oog: [41, 62, 54], mond: [51, 80, 0.8], neus: `bleek|M50 50 C42 74 48 76 56 72`,
    voor: [`lucht|M26 48 C12 4 54 -4 62 6 C86 2 88 30 78 46 C76 34 70 28 64 26 C60 38 46 46 34 40 C34 46 30 48 26 48 Z||t`, `-|M36 62 C39 65 43 65 46 62 M58 62 C61 65 65 65 68 62|2`],
  },
  oma: {
    romp: [`roze|M8 122 C10 100 28 94 50 94 C72 94 90 100 93 122 Z||t`, `paars|M26 92 C40 104 62 104 76 90 L80 100 C64 114 38 114 22 102 Z||t`],
    achter: [`wit|${cirkel(50, 14, 17, 14)}||t`, `wit|M18 62 C2 54 6 36 14 34 C10 18 30 12 40 18 C52 10 70 12 76 22 C92 22 96 42 88 48 C94 58 88 66 80 64 Z||t`, `huid2|M24 44 C28 28 74 28 77 44 L78 66 C74 96 28 96 23 66 Z||t`],
    oog: [39, 63, 52], mond: [51, 77, 0.95], neus: `huid2|M47 56 C42 68 60 68 55 56`,
    voor: [`-|M24 66 C28 70 30 74 28 78 M78 66 C74 70 72 74 74 78|1.8`], zonnebril: true,
  },
  baas: {
    romp: [`#2c6e63|M6 122 C8 98 30 92 50 94 C70 92 92 98 95 122 Z||t`, `wit|M38 92 L50 112 L62 92 Z`, `rood|M46 98 L54 98 L58 122 L42 122 Z`],
    achter: [`huid|M26 40 C22 -2 80 -4 76 40 C84 66 74 94 51 94 C28 94 18 66 26 40 Z||t`, `-|M34 8 C40 14 46 6 52 12 C58 6 64 14 68 9|2`],
    oog: [40, 62, 44], mond: [51, 78, 0.8], neus: `roze|M46 46 C36 66 66 66 56 46`,
    voor: [`inkt|M51 64 C40 58 26 62 18 74 C30 76 42 74 51 70 C60 74 72 76 84 73 C76 62 62 58 51 64 Z`],
  },
  dirk: {
    romp: [`wit|M6 122 C8 96 30 90 50 92 C70 90 92 96 95 122 Z`, `lucht|M10 104 L92 104 L94 112 L8 112 Z|2`],
    achter: [`huid|M22 34 C24 14 76 14 78 34 L78 68 C74 94 26 94 22 68 Z||t`, `-|M34 86 L36 90 M44 90 L45 94 M56 90 L56 94 M66 86 L66 90|2`],
    oog: [39, 62, 48], mond: [51, 71, 1.05], neus: `huid|M46 50 C40 64 60 64 55 50`,
    voor: [`donker|M14 32 C22 20 78 20 87 31 L83 38 C64 32 36 32 18 39 Z`, `wit|M20 24 C10 0 90 -4 81 24 C62 18 38 18 20 24 Z||t`, `geel|${cirkel(51, 14, 5)}|2`],
  },
  gerrit: {
    romp: [`wit|M16 122 C10 96 28 86 50 88 C72 86 92 96 86 122 Z||t`],
    achter: [`bruin|M34 28 C28 6 12 2 8 14 C18 12 20 24 26 36 Z||t`, `bruin|M66 28 C72 6 88 2 92 14 C82 12 80 24 74 36 Z||t`, `wit|M28 40 C10 34 2 46 6 54 C16 58 26 54 32 48 Z||t`, `wit|M72 40 C90 34 98 46 94 54 C84 58 74 54 68 48 Z||t`, `wit|M30 32 C36 22 64 22 70 32 L68 66 C66 92 36 92 33 66 Z||t`, `wit|M42 88 C44 100 48 108 52 114 C56 106 58 98 58 87 Z`, `roze|M38 70 C44 64 58 64 63 70 C62 82 40 82 38 70 Z`],
    oog: [40, 61, 46], mond: [50, 82, 0.7], neus: `inkt|M44 70 L47 73 M56 70 L53 73`,
    voor: [], geit: true,
  },
  jij: {
    romp: [`rood|M12 122 C14 100 32 94 50 95 C70 94 86 100 88 122 Z||t`],
    achter: [`#c98351|M12 20 L84 16 L88 88 L16 92 Z||t`, `#e0a46f|M12 20 L30 4 L94 2 L84 16 Z`, `bruin|M84 16 L94 2 L97 72 L88 88 Z||t`, `inkt|M24 36 L76 33 L77 56 L25 59 Z`, `-|M40 4 L52 18 M22 78 L34 77 M22 83 L44 82|2.2`],
    oog: [40, 61, 46], mond: [50, 72, 0.8], neus: null, voor: [], doos: true,
  },
};

const mond = (stem, [x, y, s]) => {
  const M = (px, py) => `${r1(x + px * s)} ${r1(y + py * s)}`;
  return {
    gewoon: [`-|M${M(-9, 0)} C${M(-3, 3)} ${M(4, 2)} ${M(9, -1)}`],
    blij: [`rood|M${M(-14, -4)} C${M(-6, -1)} ${M(6, -1)} ${M(14, -5)} C${M(12, 14)} ${M(-10, 15)} ${M(-14, -4)} Z`, `wit|M${M(-11, -3)} C${M(-5, 0)} ${M(5, 0)} ${M(11, -4)} L${M(9, 2)} L${M(-9, 3)} Z|1.6`],
    boos: [`wit|M${M(-13, 5)} C${M(-10, -6)} ${M(10, -6)} ${M(13, 5)} Z`, `-|M${M(-6, -2)} L${M(-5, 5)} M${M(1, -4)} L${M(1, 5)} M${M(7, -2)} L${M(6, 5)}|2`],
    schrik: [`rood|M${M(-8, 2)} C${M(-9, -10)} ${M(9, -10)} ${M(8, 2)} C${M(9, 16)} ${M(-9, 16)} ${M(-8, 2)} Z`],
    droevig: [`-|M${M(-9, 5)} C${M(-5, -4)} ${M(5, -4)} ${M(9, 5)}`],
    trots: [`-|M${M(-10, -1)} C${M(-2, 5)} ${M(6, 4)} ${M(11, -6)} M${M(9, -8)} L${M(13, -4)}`],
  }[stem];
};
const ogen = (stem, [a, b, y], wie) => {
  const licht = wie.doos ? 'wit' : 'inkt';
  const per = (f) => [f(a, 1), f(b, -1)].flat();
  if (wie.geit && stem !== 'blij' && stem !== 'trots')
    return [...per((x) => [`geel|${cirkel(x, y, stem === 'schrik' ? 9 : 7)}|2.6`, `inkt|M${x - 4} ${y - 1.5} L${x + 4} ${y - 1.5} L${x + 4} ${y + 1.5} L${x - 4} ${y + 1.5} Z|1`]), ...(stem === 'boos' ? per((x, r) => [`-|M${x - 8 * r} ${y - 13} L${x + 7 * r} ${y - 8}|4`]) : [])];
  if (wie.doos) {
    if (stem === 'blij' || stem === 'trots') return per((x) => [`wit|M${x - 8} ${y + 3} C${x - 5} ${y - 9} ${x + 5} ${y - 9} ${x + 8} ${y + 3} C${x + 4} ${y - 3} ${x - 4} ${y - 3} ${x - 8} ${y + 3} Z||n`]);
    const R = stem === 'schrik' ? 9 : 6;
    return [...per((x) => [`wit|${cirkel(x, y, R)}||n`, `inkt|${cirkel(x + 1, y + (stem === 'droevig' ? 2 : 0), 2)}||n`]), ...(stem === 'boos' ? per((x, r) => [`inkt|M${x - 9 * r} ${y - 10} L${x + 8 * r} ${y - 3} L${x + 8 * r} ${y - 12} Z||n`]) : [])];
  }
  const basis = {
    gewoon: (x) => [`${licht}|${cirkel(x, y, 2.6, 3.4)}|1.4`],
    blij: (x) => [`-|M${x - 6} ${y + 2} C${x - 3} ${y - 6} ${x + 3} ${y - 6} ${x + 6} ${y + 2}|3`],
    boos: (x, r) => [`${licht}|${cirkel(x, y, 2.6)}|1.4`, `-|M${x - 9 * r} ${y - 11} L${x + 7 * r} ${y - 5}|4.4`],
    schrik: (x, r) => [`wit|${cirkel(x, y, 8, 9)}|2.6`, `inkt|${cirkel(x, y, 1.6)}|1`, `-|M${x - 8 * r} ${y - 14} L${x + 5 * r} ${y - 18}|3`],
    droevig: (x, r) => [`${licht}|${cirkel(x, y + 1, 2.4)}|1.4`, `-|M${x - 7 * r} ${y - 6} L${x + 6 * r} ${y - 12}|3`, `-|M${x - 5} ${y - 2} L${x + 5} ${y - 2}|2`],
    trots: (x) => [`-|M${x - 6} ${y} C${x - 3} ${y + 3} ${x + 3} ${y + 3} ${x + 6} ${y}|3`, `-|M${x - 6} ${y - 10} L${x + 6} ${y - 12}|2.6`],
  };
  return per(basis[stem]);
};

/** The bust of someone in the house: 100 x 120. Kees is a cupboard door that opens a crack. */
export function figuur(wie, stem = 'gewoon') {
  if (wie === 'kees') {
    const wijd = stem === 'schrik' ? 44 : stem === 'boos' ? 36 : 28;
    return teken([`bruin|M6 4 L94 2 L96 122 L4 122 Z||t`, `inkt|M30 12 L${30 + wijd} 11 L${30 + wijd} 122 L30 122 Z`, `#c98351|M${30 + wijd} 11 L88 18 L90 122 L${30 + wijd} 122 Z||t`, `-|M14 14 L24 14 L24 122`, `geel|${cirkel(80, 70, 4)}|2`,
      ...(stem === 'blij' ? [`-|M36 52 L36 52`] : []),
      `${stem === 'boos' ? 'geel' : 'wit'}|${cirkel(37, 48, 5, stem === 'blij' ? 3 : 6)}||n`, `${stem === 'boos' ? 'geel' : 'wit'}|${cirkel(50, 48, 5, stem === 'blij' ? 3 : 6)}||n`, `inkt|${cirkel(38, 49, 2)}||n`, `inkt|${cirkel(51, 49, 2)}||n`], { w: 3 });
  }
  const w = WIE[wie] ?? WIE.jij;
  const bril = w.zonnebril && stem !== 'schrik';
  const gezicht = [...(w.neus ? [w.neus] : []), ...(bril ? [] : ogen(stem, w.oog, w)), ...(w.doos && stem === 'gewoon' ? [] : mond(stem, w.mond))];
  const bijOma = bril ? [`inkt|M24 44 L49 44 C50 62 28 64 26 50 Z`, `inkt|M53 44 L78 43 C78 62 56 64 53 48 Z`, `-|M48 45 L54 45|4`, `wit|M30 47 L37 47 L33 53 Z||n`, `wit|M59 47 L66 47 L62 53 Z||n`, ...(stem === 'boos' ? [`-|M28 36 L46 41 M74 36 L56 41|3.6`] : stem === 'droevig' ? [`-|M30 40 L46 35 M72 40 L56 35|3`] : [])]
    : w.zonnebril ? [`inkt|M24 26 L49 26 C50 40 28 42 26 31 Z`, `inkt|M53 26 L78 25 C78 40 56 42 53 29 Z`] : [];
  return teken([...w.romp, ...w.achter, ...(w.doos ? gezicht : [...gezicht]), ...bijOma, ...w.voor], { w: 3, seed: hash(wie) });
}

/** Someone standing: 100 x 200. */
export function staand(wie, stem) {
  if (wie === 'kees') return figuur(wie, stem);
  const jas = { bram: 'groen', fenna: 'geel', wout: 'donker', oma: 'roze', baas: '#2c6e63', dirk: 'wit', gerrit: 'wit', jij: 'rood' }[wie];
  const broek = { bram: 'donker', fenna: 'rood', wout: 'inkt', oma: 'paars', baas: 'inkt', dirk: 'lucht', gerrit: 'wit', jij: 'lucht' }[wie];
  return teken([`${broek}|M26 158 L48 158 L46 196 L28 196 Z`, `${broek}|M52 158 L76 158 L74 196 L56 196 Z`, `inkt|M20 192 L46 192 L46 200 L18 200 Z M56 192 L82 192 L84 200 L56 200 Z|1`, `${jas}|M12 108 C30 100 70 100 88 108 L82 166 L20 166 Z||t`, `${jas}|M12 108 L4 150 L14 152 L24 118 Z`, `${jas}|M88 108 L96 150 L86 152 L76 118 Z`], { w: 3, seed: hash(wie) }) + figuur(wie, stem);
}

const VAKKEN = [['geel', 'oranje'], ['lucht', '#a9e2f5'], ['roze', '#ffa9bd'], ['groen', '#7fdec0'], ['oranje', '#ffb27a'], ['paars', '#a78ddb']];

/** Words on a sign, broken over lines, as SVG. Box: w x h around 0,0. */
function bordje(tekst, w = 120, h = 78, bg = 'wit') {
  const woorden = tekst.split(' ');
  const regels = [];
  for (const x of woorden) {
    const laatste = regels.at(-1);
    if (laatste && (laatste + ' ' + x).length <= 12) regels[regels.length - 1] = laatste + ' ' + x;
    else regels.push(x);
  }
  const langste = Math.max(...regels.map((r) => r.length));
  const maat = Math.min(34, (w * 1.55) / langste, (h * 0.8) / regels.length);
  const veilig = (t) => t.replace(/[<&>]/g, (c) => ({ '<': '&lt;', '&': '&amp;', '>': '&gt;' })[c]);
  return teken([`${bg}|M${-w / 2} ${-h / 2 + 3} L${w / 2} ${-h / 2} L${w / 2 - 2} ${h / 2} L${-w / 2 + 3} ${h / 2 - 2} Z`], { w: 3.6, seed: hash(tekst) }) +
    `<g font-family="Knewave, cursive" font-size="${r1(maat)}" text-anchor="middle" fill="${KLEUR.inkt}">${regels.map((r, i) => `<text y="${r1((i - (regels.length - 1) / 2) * maat * 1.02 + maat * 0.34)}">${veilig(r)}</text>`).join('')}</g>`;
}

/**
 * A sticker from a short description, such as "taart^ bram:schrik geldx3".
 * After a name: ^ on the ceiling, * big, < flying, ? missing, x3 three of them. "TEXT" is a sign.
 */
export function plaatje(spec, { breed = 300, hoog = 178 } = {}) {
  const stukken = [...spec.matchAll(/"([^"]*)"|(\w+?)(?::(\w+))?([\^*<?]*)(?:x(\d))?([\^*<?]*)(?=\s|$)/g)].map((m) => ({
    tekst: m[1], naam: m[2], stem: m[3], hoe: (m[4] ?? '') + (m[6] ?? ''), aantal: +(m[5] ?? 1),
  }));
  const h0 = hash(spec);
  const [a, b] = VAKKEN[Math.floor(h0 * VAKKEN.length)];
  const cx = breed * (0.35 + h0 * 0.3);
  let uit = `<rect width="${breed}" height="${hoog}" fill="${kleur(a)}"/>`;
  for (let i = 0; i < 12; i += 1) {
    const p = ((i + h0) / 12) * Math.PI * 2;
    const q = p + Math.PI / 12;
    uit += `<path fill="${kleur(b)}" d="M${r1(cx)} 100L${r1(cx + Math.cos(p) * 400)} ${r1(100 + Math.sin(p) * 400)}L${r1(cx + Math.cos(q) * 400)} ${r1(100 + Math.sin(q) * 400)}Z"/>`;
  }
  uit += `<rect width="${breed}" height="${hoog}" fill="url(#stip)"/><path fill="${KLEUR.inkt}" opacity=".16" d="M0 ${hoog - 20}L${breed} ${hoog - 26}V${hoog}H0Z"/>`;
  const gewicht = (s) => (s.tekst !== undefined ? 1.25 : WIE[s.naam] || s.naam === 'kees' ? 1.1 : 0.9) * (s.hoe.includes('*') ? 1.35 : 1) * (s.aantal > 1 ? 1.35 : 1);
  const totaal = stukken.reduce((n, s) => n + gewicht(s), 0);
  const eenheid = Math.min(108, (breed - 14) / totaal);
  let x = (breed - totaal * eenheid) / 2;
  let voor = '';
  stukken.forEach((s, k) => {
    const plaats = gewicht(s) * eenheid;
    const mx = x + plaats / 2;
    x += plaats;
    if (s.tekst !== undefined) { voor += `<g transform="translate(${r1(mx)} 82) rotate(${r1((h0 - 0.5) * 12)})">${bordje(s.tekst, plaats * 1.02, 86)}</g>`; return; }
    const mens = WIE[s.naam] || s.naam === 'kees';
    const maat = (Math.min(1.42, eenheid / 76) * (mens ? 1.02 : 0.86)) * (s.hoe.includes('*') ? 1.35 : 1);
    const binnen = mens ? figuur(s.naam, s.stem ?? 'gewoon') : teken(DING[s.naam] ?? DING.doos, { seed: hash(s.naam) });
    const h = mens ? 120 : 98;
    const reeks = Array.from({ length: s.aantal }, (_, i) => i - (s.aantal - 1) / 2);
    for (const i of reeks) {
      const m = maat * (s.aantal > 1 ? 0.72 : 1);
      const dx = i * plaats * 0.31;
      const dy = s.aantal > 1 ? -Math.abs(i % 2 ? 0 : 1) * 14 * (i ? 0 : 1) : 0;
      let t = `translate(${r1(mx + dx - 50 * m)} ${r1(hoog - (mens ? 4 : 14) - h * m + dy)}) scale(${r1(m * 100) / 100})`;
      if (s.hoe.includes('^')) t = `translate(${r1(mx + dx + 50 * m)} ${r1(h * m - (mens ? 6 : 8) - dy)}) scale(${r1(m * 100) / 100}) rotate(180)`;
      else if (s.hoe.includes('<')) t = `translate(${r1(mx + dx)} ${r1(hoog * 0.46)}) rotate(${k % 2 ? 24 : -24}) scale(${r1(m * 100) / 100}) translate(-50 ${-h / 2})`;
      const strepen = s.hoe.includes('<') ? teken([`-|M-26 30 L-4 34 M-34 52 L-4 54 M-24 76 L-2 74|4`]) : '';
      const spook = s.hoe.includes('?');
      voor += `<g transform="${t}">${strepen}<g${spook ? ' opacity=".28"' : ''}>${binnen}</g>${spook ? `<text x="50" y="76" text-anchor="middle" font-family="Knewave" font-size="74" fill="${KLEUR.inkt}">?</text>` : ''}</g>`;
    }
  });
  const rand = brush(wiebel(sample(`M3 4 L${breed - 4} 3 L${breed - 3} ${hoog - 4} L4 ${hoog - 3} Z`, 8), h0, 1), { closed: true, w: 5, seed: h0 });
  return `<svg class="plaat" viewBox="0 0 ${breed} ${hoog}" role="img" aria-label="${spec.replace(/[^\w ]/g, ' ')}">${uit}${voor}<path fill="${KLEUR.inkt}" d="${rand}"/></svg>`;
}
