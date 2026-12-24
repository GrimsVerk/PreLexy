// The crooked house in cross-section: who is where, which lights are on, and everything that went wrong.
import { KLEUR, teken, figuur, staand, DING, hash } from './inkt.js';

const STIL = matchMedia('(prefers-reduced-motion: reduce)');
const NS = 'http://www.w3.org/2000/svg';
const g = (inhoud, attrs = '') => `<g ${attrs}>${inhoud}</g>`;
/** A thing standing with its feet at x, y. */
const zet = (naam, x, y, s = 0.6, draai = 0) => g(teken(DING[naam], { seed: hash(naam + x) }), `transform="translate(${x} ${y}) rotate(${draai}) scale(${s}) translate(-50 -98)"`);

// corner points of each room, clockwise from the bottom left; "vloer" is where feet go
const KAMER = {
  keuken: { vlak: [[96, 820], [84, 648], [338, 640], [352, 822]], muur: '#ffe08a', plek: [128, 186, 244], vloer: 816 },
  oma: { vlak: [[352, 822], [338, 640], [556, 656], [560, 820]], muur: '#ffb3c4', plek: [398, 452, 512], vloer: 816 },
  bad: { vlak: [[84, 648], [100, 486], [278, 492], [268, 642]], muur: '#a8e4f2', plek: [126, 176, 236], vloer: 640 },
  bram: { vlak: [[268, 642], [278, 492], [574, 476], [556, 656]], muur: '#8fe0c4', plek: [398, 460, 330], vloer: 645 },
  fenna: { vlak: [[100, 486], [90, 322], [336, 318], [330, 490]], muur: '#ffd7a0', plek: [206, 262, 306], vloer: 484 },
  jij: { vlak: [[330, 490], [336, 318], [590, 312], [574, 476]], muur: '#d3c4f2', plek: [444, 390, 510], vloer: 478 },
  wout: { vlak: [[90, 322], [352, 118], [590, 312]], muur: '#9fb4ea', plek: [330, 278, 400], vloer: 314 },
};
const STRAAT = { plek: [28, 620, 680], vloer: 836 };
const THUIS = { bram: 'bram', fenna: 'fenna', wout: 'wout', oma: 'oma', jij: 'jij', gerrit: 'bad' };
const pad = (p) => 'M' + p.map((q) => q.join(' ')).join('L') + 'Z';
const midden = (naam) => {
  const p = KAMER[naam]?.vlak;
  if (!p) return { x: 40, y: 740, b: 260, h: 220 };
  const xs = p.map((q) => q[0]);
  const ys = p.map((q) => q[1]);
  return { x: (Math.min(...xs) + Math.max(...xs)) / 2, y: (Math.min(...ys) + Math.max(...ys)) / 2, b: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) };
};

const INRICHTING = {
  keuken: () => teken(['wit|M100 752 L176 750 L176 816 L104 818 Z||t', 'donker|M98 746 L180 744 L180 754 L98 756 Z', 'inkt|M112 768 L164 766 L164 802 L114 804 Z', '-|M96 690 L190 686|5']) + zet('pan', 138, 748, 0.42) + zet('koffie', 116, 688, 0.26) + zet('ei', 142, 687, 0.22) + zet('brood', 168, 686, 0.28),
  oma: () => zet('motor', 492, 818, 0.92) + zet('lijst', 386, 726, 0.42) + zet('stoel', 384, 819, 0.62) + zet('plant', 534, 744, 0.4) + teken(['bruin|M508 742 L556 742 L556 750 L508 750 Z']),
  bad: () => teken(['wit|M98 590 L196 588 C196 622 184 634 170 634 L122 636 C106 634 98 622 98 590 Z||t', 'wit|M92 584 L202 582 L202 594 L92 596 Z', 'lucht|M106 584 C120 570 134 578 146 574 C160 566 178 572 192 582 Z']) + zet('douche', 112, 580, 0.62),
  wcgewoon: () => zet('wc', 250, 640, 0.52),
  bram: () => zet('gitaar', 296, 641, 0.62, -8) + zet('toeter', 524, 566, 0.46) + teken(['bruin|M494 562 L560 560 L560 570 L494 572 Z']) + zet('lijst', 386, 560, 0.5, -4) + zet('ladder', 536, 652, 0.7, 6),
  tvklein: () => zet('tv', 440, 560, 0.5),
  fenna: () => zet('bed', 146, 486, 0.86) + zet('klok', 232, 382, 0.36) + zet('brief', 270, 384, 0.32, 3) + zet('brief', 300, 386, 0.32, -4) + zet('brief', 286, 414, 0.32, 2) + zet('plant', 314, 488, 0.5),
  jij: () => zet('doos', 368, 488, 0.62) + zet('doos', 372, 434, 0.42, 6) + zet('koffer', 552, 477, 0.5) + zet('raam', 470, 400, 0.6, -2),
  wout: () => teken(['donker|M322 214 A28 28 0 1 1 378 214 A28 28 0 1 1 322 214 Z', 'geel|M356 196 C340 204 344 230 362 232 C354 236 336 232 336 214 C336 202 346 194 356 196 Z']) + zet('bed', 208, 322, 0.7) + zet('boek', 446, 316, 0.4) + zet('boek', 450, 294, 0.36, 8) + zet('lamp', 480, 314, 0.32),
};

// what a wrong word leaves behind
const SPOREN = {
  taart: ['keuken', 'KLETS!', () => g(teken(DING.taart), 'transform="translate(238 646) rotate(178) scale(.78) translate(-50 -96)"') + teken(['roze|M196 648 C198 664 206 664 206 650 L214 650 C214 680 224 680 224 652 L252 650 C252 670 262 672 262 650 L276 649 C276 662 284 660 284 646 Z'])],
  vis: ['straat', 'FLATS!', () => zet('vis', 64, 768, 0.62, -34)],
  gat: ['bram', 'KRAK!', () => zet('gat', 272, 604, 0.72)],
  kaas: ['fenna', 'PLOF!', () => zet('kaas', 142, 462, 0.36) + zet('kaas', 176, 488, 0.34, 5) + zet('kaas', 118, 454, 0.3, -9) + zet('kaas', 252, 487, 0.32) + zet('kaas', 214, 816, 0.32) + zet('kaas', 510, 478, 0.28) + zet('kaas', 254, 317, 0.3)],
  paraplu: ['straat', 'FLAP!', () => [[14, 850, 0.6, -20], [72, 856, 0.5, 30], [600, 846, 0.62, 12], [652, 856, 0.56, -28], [700, 848, 0.6, 14], [-34, 856, 0.52, 8], [168, 246, 0.44, -36], [520, 238, 0.44, 38]].map((a) => zet('paraplu', ...a)).join('')],
  ruit: ['bram', 'RINKEL!', () => teken(['inkt|M470 508 L492 500 L506 512 L524 498 L530 518 L546 524 L530 536 L534 554 L514 544 L498 556 L492 538 L472 540 L484 524 Z', 'lucht|M494 516 L512 518 L518 532 L500 536 Z||n']) + zet('bal', 344, 646, 0.3)],
  piano: ['oma', 'PLONNNG!', () => zet('piano', 488, 776, 0.92, -13)],
  dirk: ['straat', 'DING DONG!', () => g(staand('dirk', 'blij'), 'transform="translate(590 716) scale(.6)"') + zet('plant', 660, 800, 0.36, 8)],
  wc: ['bad', 'BLING!', () => zet('goudwc', 246, 641, 0.74)],
  pakket: ['jij', 'BONK!', () => zet('doos', 530, 480, 0.94) + zet('vuur', 494, 482, 0.2) + zet('vuur', 566, 478, 0.2) + zet('vuur', 530, 406, 0.2)],
  tv: ['bram', 'WAUW!', () => zet('tv', 424, 582, 1.12, -2)],
  geit: ['bad', 'MÈÈÈH!', () => ''],
  boot: ['straat', 'TOET!', () => zet('boot', 648, 846, 1.5, -8)],
  feest: ['keuken', 'FEEST!', () => teken(['-|M84 656 C140 690 200 690 238 652 C290 700 320 690 340 648 C400 700 460 700 554 664|2.6', '-|M100 494 C160 530 220 520 276 498 C360 540 470 530 572 484|2.6'])
    + [[120, 676, 'rood'], [160, 684, 'geel'], [200, 680, 'groen'], [282, 684, 'roze'], [380, 682, 'lucht'], [430, 694, 'geel'], [490, 688, 'rood'], [140, 516, 'geel'], [196, 522, 'rood'], [330, 518, 'groen'], [400, 526, 'roze'], [480, 518, 'geel']].map(([x, y, k]) => teken([`${k}|M${x - 9} ${y - 2} L${x + 9} ${y - 3} L${x + 1} ${y + 17} Z|2`])).join('')
    + zet('ballon', 106, 700, 0.42) + zet('ballon', 548, 560, 0.44, 8) + zet('ballon', 578, 380, 0.44, 12) + zet('ballon', 116, 398, 0.42, -8)],
};

function skyline() {
  let uit = '';
  let x = -560;
  for (let i = 0; x < 1240; i++) {
    const b = 58 + hash('b' + i) * 44;
    const h = 170 + hash('h' + i) * 210;
    const top = 850 - h;
    const vorm = ['L{m} {t}', 'L{a} {t} L{a} {s} L{c} {s} L{c} {t}', 'L{x} {s} L{a} {s} L{a} {t} L{c} {t} L{c} {s} L{e} {s}'][Math.floor(hash('v' + i) * 3)]
      .replaceAll('{m}', x + b / 2).replaceAll('{x}', x).replaceAll('{e}', x + b).replaceAll('{a}', x + b * 0.28).replaceAll('{c}', x + b * 0.72).replaceAll('{t}', top - 30).replaceAll('{s}', top - 8);
    uit += `<path d="M${x} 860L${x} ${top}${vorm}L${x + b} ${top}L${x + b} 860Z"/>`;
    for (let r = 0; r < Math.floor(h / 46); r++) for (const k of [0.22, 0.6]) if (hash(`r${i}${r}${k}`) > 0.62) uit += `<rect class="ruitje" x="${x + b * k}" y="${top + 22 + r * 44}" width="${b * 0.17}" height="21"/>`;
    x += b - 1;
  }
  return uit;
}

const meng = (a, b, t) => '#' + [1, 3, 5].map((i) => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t).toString(16).padStart(2, '0')).join('');

export class Huis {
  constructor(vak) {
    this.vak = vak;
    this.sporen = new Set();
    this.wie = {};
    this.beeld = null;
    this.opzij = true; // room for the title on a wide, low screen
    vak.innerHTML = `<svg xmlns="${NS}" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs><linearGradient id="hemel" x1="0" y1="0" x2="0" y2="1"><stop offset="0"/><stop offset="1"/></linearGradient></defs>
      <rect x="-600" y="-700" width="1900" height="2400" fill="url(#hemel)"/><rect x="-600" y="-700" width="1900" height="2400" fill="url(#stip)" opacity=".5"/>
      <g class="maan">${teken(DING.maan)}</g><g class="skyline">${skyline()}</g>
      <path fill="#5d8f6a" d="M-600 838 L1300 834 L1300 1700 L-600 1700 Z"/><path fill="url(#stipdonker)" d="M-600 838 L1300 834 L1300 1700 L-600 1700 Z"/>
      ${teken(['-|M-590 838 L84 840 M566 838 L1290 834|5', `steen|M64 846 L56 650 L74 486 L62 316 L616 300 L600 478 L584 656 L590 846 Z||t`, 'grijs|M452 170 L450 92 L494 88 L498 206 Z||t', 'rood|M444 94 L500 90 L500 78 L444 82 Z', 'donker|M34 334 L350 74 L646 312 L626 334 L352 116 L60 350 Z||t'], { w: 6 })}
      <g class="rook"><circle cx="472" cy="62" r="11"/><circle cx="482" cy="40" r="15"/><circle cx="470" cy="12" r="19"/></g>
      ${Object.entries(KAMER).map(([k, r]) => `<g data-kamer="${k}"><path fill="${r.muur}" d="${pad(r.vlak)}"/><path fill="url(#stip)" d="${pad(r.vlak)}"/>${INRICHTING[k]()}</g>`).join('')}
      <g class="wcgewoon">${INRICHTING.wcgewoon()}</g><g class="tvklein">${INRICHTING.tvklein()}</g>
      <g class="kees" transform="translate(272 704) scale(.64 .94)">${figuur('kees')}</g>
      <g class="binnen"></g><g class="mensen"></g>
      ${Object.entries(KAMER).map(([k, r]) => `<path class="donker" data-donker="${k}" d="${pad(r.vlak)}"/>`).join('')}
      ${teken(['-|M96 820 L84 648 L100 486 L90 322 M352 822 L338 640 M268 642 L278 492 M330 490 L336 318 M560 820 L556 656 L574 476 L590 312|9', '-|M84 648 L338 640 L556 656 M100 486 L278 492 L330 490 L574 476 M90 322 L336 318 L590 312|10', '-|M92 822 L564 822 M90 322 L352 118 L590 312|9'], { seed: 0.7 })}
      ${teken(['rood|M44 772 L84 770 L84 800 L45 802 Z||t', '-|M64 802 L64 842|6', 'inkt|M50 780 L78 779 L78 784 L50 785 Z|1', 'bruin|M574 742 L598 740 L600 842 L574 842 Z||t'])}
      <g class="buiten"></g><g class="klap"></g></svg>`;
    this.svg = vak.firstElementChild;
    this.laag = (k) => this.svg.querySelector('.' + k);
    this.wcs = [this.laag('wcgewoon'), this.laag('tvklein')];
    for (const w of ['bram', 'fenna', 'wout', 'oma', 'jij']) this.#maak(w);
    this.tijd(0);
    this.kijk(null, true);
    new ResizeObserver(() => this.kijk(this.doel, true)).observe(vak);
  }

  #maak(w) {
    const el = document.createElementNS(NS, 'g');
    el.setAttribute('class', 'mens');
    el.style.setProperty('--vertraging', `${-hash(w) * 3}s`);
    this.laag('mensen').append(el);
    this.wie[w] = { el, stem: null };
    this.stem(w, 'gewoon');
    this.loop(w, THUIS[w] ?? 'straat', true);
  }

  /** Give someone a face. */
  stem(w, stem = 'gewoon') {
    if (w === 'kees') return void (this.laag('kees').innerHTML = figuur('kees', stem));
    if (!this.wie[w]) this.#maak(w);
    const p = this.wie[w];
    if (p.stem === stem) return;
    p.stem = stem;
    p.el.innerHTML = `<g class="adem">${staand(w, stem)}</g>`;
  }

  /** Walk to a room. Everyone gets a free spot. */
  loop(w, kamer, direct = false) {
    if (w === 'kees') return;
    if (!this.wie[w]) this.#maak(w);
    const p = this.wie[w];
    if (p.kamer === kamer) return;
    const bezet = new Set(Object.values(this.wie).filter((q) => q.kamer === kamer).map((q) => q.plek));
    const r = KAMER[kamer] ?? STRAAT;
    const plek = [0, 1, 2].find((i) => !bezet.has(i)) ?? Math.floor(Math.random() * 3);
    Object.assign(p, { kamer, plek });
    p.el.classList.toggle('direct', direct);
    p.el.style.transform = `translate(${r.plek[plek] - 30}px, ${r.vloer - 120}px) scale(.6)`;
  }

  naarHuis(behalve = []) {
    for (const w of Object.keys(this.wie)) if (!behalve.includes(w)) this.loop(w, THUIS[w] ?? 'straat');
  }

  licht(kamers) {
    for (const el of this.svg.querySelectorAll('[data-donker]')) el.classList.toggle('aan', kamers === 'alles' || kamers.includes(el.dataset.donker));
  }

  /** Something that stays. Returns the room it is in, or null when it was already there. */
  zet(naam, { stil = false } = {}) {
    if (!SPOREN[naam] || this.sporen.has(naam)) return null;
    this.sporen.add(naam);
    const [kamer, klank, maak] = SPOREN[naam];
    const el = document.createElementNS(NS, 'g');
    el.setAttribute('class', stil ? 'spoor' : 'spoor nieuw');
    el.innerHTML = maak();
    this.laag(kamer === 'straat' ? 'buiten' : 'binnen').append(el);
    if (naam === 'wc') this.wcs[0].remove();
    if (naam === 'tv') this.wcs[1].remove();
    if (naam === 'geit') this.#maak('gerrit');
    if (!stil) this.klap(kamer, klank);
    return kamer;
  }

  /** A sound effect in letters. */
  klap(kamer, tekst) {
    const m = midden(kamer);
    const el = document.createElementNS(NS, 'g');
    el.setAttribute('transform', `translate(${m.x} ${m.y}) rotate(${-10 + Math.random() * 16})`);
    const punten = Array.from({ length: 28 }, (_, i) => {
      const r = i % 2 ? 0.72 : 1 + (i % 3) * 0.08;
      const p = (i / 28) * Math.PI * 2;
      return [Math.cos(p) * (46 + tekst.length * 9) * r, Math.sin(p) * 52 * r].map(Math.round);
    });
    el.innerHTML = `<g class="knal"><path fill="${KLEUR.inkt}" transform="translate(5 6)" d="${pad(punten)}"/>${teken([`geel|${pad(punten)}|4|t`])}<text text-anchor="middle" y="14">${tekst}</text></g>`;
    this.laag('klap').replaceChildren(el);
    setTimeout(() => el.remove(), 1500);
  }

  /** The evening passes: 0 is dusk, 1 is deep night. */
  tijd(t) {
    this.uur = t;
    const [a, b] = this.svg.querySelectorAll('#hemel stop');
    const via = (x, y, z) => (t < 0.5 ? meng(x, y, t * 2) : meng(y, z, t * 2 - 1));
    a.setAttribute('stop-color', via('#ff9a5c', '#a8357f', '#1d1a55'));
    b.setAttribute('stop-color', via('#ffd98a', '#ff8f7a', '#7c4fa8'));
    this.laag('skyline').style.fill = meng('#c9577c', '#33246a', t);
    this.laag('maan').style.transform = `translate(${610 - t * 90}px, ${330 - t * 270}px) scale(.8)`;
  }

  /** Point the camera at a room, or at the whole house. */
  kijk(kamer, direct = false) {
    this.doel = kamer;
    const { width, height } = this.vak.getBoundingClientRect();
    if (!width || !height) return;
    const a = width / height;
    const breed = a > 1;
    let v;
    if (!kamer) {
      const w = Math.max(740, 850 * a);
      v = { x: 330 - w * (breed && this.opzij ? 0.72 : 0.5), y: 862 - w / a, w };
    } else {
      const m = midden(kamer);
      const w = Math.max(m.b * (breed ? 1.16 : 1.7), m.h * (breed ? 1.12 : 1.5) * a);
      v = { x: m.x - w / 2, y: Math.min(m.y - w / a / 2, 872 - w / a), w }; // no more lawn than needed
    }
    cancelAnimationFrame(this.bezig);
    const van = this.beeld;
    const toon = (s) => {
      this.beeld = s;
      this.svg.setAttribute('viewBox', `${s.x.toFixed(1)} ${s.y.toFixed(1)} ${s.w.toFixed(1)} ${(s.w / a).toFixed(1)}`);
    };
    if (direct || !van || STIL.matches) return toon(v);
    const begin = performance.now();
    const stap = (nu) => {
      const t = Math.min(1, (nu - begin) / 520);
      const e = 1 - (1 - t) ** 3;
      toon({ x: van.x + (v.x - van.x) * e, y: van.y + (v.y - van.y) * e, w: van.w + (v.w - van.w) * e });
      if (t < 1) this.bezig = requestAnimationFrame(stap);
    };
    this.bezig = requestAnimationFrame(stap);
  }
}
export const heeftSpoor = (naam) => naam in SPOREN;
