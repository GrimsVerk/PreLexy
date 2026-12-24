// Applicants, built from flat shapes. Their faces give nothing away until the stamp has fallen.
const SKIN = ['#f6b98f', '#8a4f2f', '#d58a5a', '#fbd3b6', '#6b3d28', '#e8a274'];
const HAIR = ['#111', '#ff8a2b', '#ffd21f', '#6b3a1c', '#e9e9ea', '#1a2fc4'];
const COAT = ['#1a2fc4', '#00a35c', '#ffd21f', '#111', '#fff', '#7ccbf5', '#bba7ff'];
const r = (n) => Math.floor(Math.random() * n);
const esc = (s) => String(s).replace(/[<&"]/g, (m) => ({ '<': '&lt;', '&': '&amp;', '"': '&quot;' })[m]);

export function newFace(she) {
  const coat = r(COAT.length);
  return { she, skin: SKIN[r(SKIN.length)], hair: HAIR[r(HAIR.length)], coat: COAT[coat], tie: COAT[(coat + 1 + r(5)) % COAT.length],
    head: r(3), cut: r(4), glasses: r(3) === 0, tash: !she && r(3) === 0, hat: r(6) === 0 };
}

/** mood: plain, pleased, caught or cross. hold: { picture, label, frame } shown in both hands. */
export function face(f, mood = 'plain', hold = null) {
  const h = [{ w: 33, h: 41, x: 30 }, { w: 40, h: 38, x: 20 }, { w: 30, h: 46, x: 14 }][f.head];
  const cy = 82, top = cy - h.h, L = 100 - h.w, R = 100 + h.w;
  const hair = f.she ? [
    `<path d="M${L - 13} ${cy + 36}V${top + 24}a${h.w + 13} 36 0 0 1 ${2 * h.w + 26} 0v${h.h + 12}z" fill="${f.hair}"/>`,
    `<ellipse cx="100" cy="${top - 2}" rx="${h.w + 4}" ry="36" fill="${f.hair}"/><rect x="${L - 5}" y="${top}" width="${2 * h.w + 10}" height="40" rx="14" fill="${f.hair}"/>`,
    `<circle cx="${L}" cy="${cy - 4}" r="20" fill="${f.hair}"/><circle cx="${R}" cy="${cy - 4}" r="20" fill="${f.hair}"/><circle cx="${L + 12}" cy="${top + 6}" r="21" fill="${f.hair}"/><circle cx="${R - 12}" cy="${top + 6}" r="21" fill="${f.hair}"/><circle cx="100" cy="${top - 5}" r="21" fill="${f.hair}"/>`,
    `<path d="M${L - 6} ${cy + 14}V${top + 16}q${h.w + 6} -46 ${2 * h.w + 12} 0V${cy + 14}z" fill="${f.hair}"/><circle cx="100" cy="${top - 14}" r="15" fill="${f.hair}"/>`,
  ][f.cut] : [
    `<path d="M${L - 5} ${cy}V${top + 10}q${h.w + 5} -34 ${2 * h.w + 10} 0V${cy}z" fill="${f.hair}"/>`,
    `<rect x="${L - 7}" y="${cy - 16}" width="${2 * h.w + 14}" height="26" rx="10" fill="${f.hair}"/>`,
    `<path d="M${L - 9} ${cy + 26}V${top + 14}q${h.w + 9} -40 ${2 * h.w + 18} 0V${cy + 26}z" fill="${f.hair}"/>`,
    `<path d="M${L - 4} ${cy - 8}V${top - 14}h${2 * h.w + 8}V${cy - 8}z" fill="${f.hair}"/>`,
  ][f.cut];
  const fringe = f.she && f.cut === 0 ? `<path d="M${L} ${top + 26}V${top + 14}q${h.w} -26 ${2 * h.w} 0v12z" fill="${f.hair}"/>`
    : !f.she && f.cut !== 1 ? `<path d="M${L} ${top + 18}q4 -22 ${h.w * 1.5} -20l${h.w * 0.5} 16z" fill="${f.hair}"/>` : '';
  const hat = f.hat ? `<path d="M${L + 2} ${top + 10}V${top - 16}q0 -8 8 -8h${2 * h.w - 20}q8 0 8 8v26z" fill="${f.tie}"/><rect x="${L - 14}" y="${top + 6}" width="${2 * h.w + 28}" height="8" rx="4" fill="${f.tie}"/>` : '';
  const eye = mood === 'caught' ? [84, 116].map((x) => `<circle cx="${x}" cy="${cy - 4}" r="9" fill="#fff"/><circle cx="${x + 5}" cy="${cy - 4}" r="4" fill="#111"/>`).join('')
    : mood === 'pleased' ? [84, 116].map((x) => `<path d="M${x - 7} ${cy - 2}q7 -9 14 0" fill="none" stroke="#111" stroke-width="4" stroke-linecap="round"/>`).join('')
    : [84, 116].map((x) => `<g class="blink"><circle cx="${x}" cy="${cy - 3}" r="4.5" fill="#111"/></g>`).join('');
  const brow = mood === 'cross' ? `<path d="M73 ${cy - 21}l19 8M127 ${cy - 21}l-19 8" stroke="#111" stroke-width="5" stroke-linecap="round"/>`
    : mood === 'caught' ? `<path d="M76 ${cy - 21}q8 -6 16 -2M108 ${cy - 23}q8 -4 16 2" stroke="#111" stroke-width="4" fill="none" stroke-linecap="round"/>`
    : `<path d="M76 ${cy - 16}h15M109 ${cy - 16}h15" stroke="#111" stroke-width="3.5" stroke-linecap="round"/>`;
  const mouth = { plain: `<path d="M90 ${cy + 21}h20"/>`, pleased: `<path d="M86 ${cy + 17}q14 15 28 0"/>`, caught: `<path d="M88 ${cy + 22}q4 -6 8 0t8 0t8 0"/>`, cross: `<path d="M87 ${cy + 25}q13 -12 26 0"/>` }[mood];
  const glasses = f.glasses ? `<g fill="none" stroke="#111" stroke-width="3.5"><rect x="70" y="${cy - 14}" width="26" height="21" rx="6"/><rect x="104" y="${cy - 14}" width="26" height="21" rx="6"/><path d="M96 ${cy - 5}h8"/></g>` : '';
  const item = hold ? `<g transform="translate(100 156) scale(.94)"><g transform="rotate(-3)">
    ${hold.frame ? `<rect x="-52" y="-44" width="104" height="88" fill="#8a4f2f"/><rect x="-44" y="-36" width="88" height="58" fill="#bfe6ff"/>
      <text y="6" text-anchor="middle" font-size="44">${hold.picture}</text><path d="M0 -36v58M-44 -7h88" stroke="#8a4f2f" stroke-width="4"/>`
    : `<rect x="-68" y="-38" width="136" height="76" fill="#fff" stroke="#111" stroke-width="3"/>${hold.picture ? `<text y="8" text-anchor="middle" font-size="40">${hold.picture}</text>` : `<text y="0" text-anchor="middle" dominant-baseline="middle" font-family="Archivo, Arial, sans-serif" font-weight="900" font-size="${Math.min(27, 116 / (hold.label.length * 0.66))}">${esc(hold.label)}</text>`}`}
    <text y="${hold.frame ? 37 : 32}" text-anchor="middle" font-family="Courier Prime, monospace" font-weight="700" font-size="${Math.min(14, (hold.frame ? 94 : 124) / ((hold.tag.length || 1) * 0.61))}" fill="${hold.frame ? '#fff' : '#111'}">${esc(hold.tag)}</text></g>
    <circle cx="${hold.frame ? -54 : -69}" cy="-4" r="12" fill="${f.skin}"/><circle cx="${hold.frame ? 54 : 69}" cy="-4" r="12" fill="${f.skin}"/></g>` : '';
  return `<svg viewBox="0 -12 200 218" aria-hidden="true">${hair}
    <path d="M18 206v-20q0 -36 40 -44h84q40 8 40 44v20z" fill="${f.coat}"/>
    <path d="M86 112h28v28l-14 16l-14 -16z" fill="${f.skin}"/>
    ${f.she ? `<path d="M74 142l26 34l26 -34" fill="none" stroke="${f.tie}" stroke-width="9"/>` : `<path d="M80 141l20 17l20 -17l6 6l-20 26l-6 -8l-6 8l-20 -26z" fill="#fff" stroke="#111" stroke-width="1.5"/><path d="M94 160h12l5 46h-22z" fill="${f.tie}"/>`}
    <rect x="${L}" y="${top}" width="${2 * h.w}" height="${2 * h.h}" rx="${h.x}" fill="${f.skin}"/>
    ${fringe}${eye}${brow}${glasses}<path d="M100 ${cy - 2}l-6 13h8" fill="none" stroke="#111" stroke-width="3" stroke-linejoin="round" opacity=".75"/>
    ${f.tash ? `<path d="M80 ${cy + 18}q20 -13 40 0q-20 3 -40 0z" fill="${f.hair}"/>` : ''}
    <g fill="none" stroke="#111" stroke-width="4" stroke-linecap="round">${mouth}</g>${hat}
    ${mood === 'caught' ? `<path d="M${R - 2} ${top + 16}q7 10 0 14q-7 -4 0 -14z" fill="#7ccbf5"/>` : ''}${item}</svg>`;
}
