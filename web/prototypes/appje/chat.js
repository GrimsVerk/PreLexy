// The chat window: bubbles shaped by mood, stickers, typing dots and the reply box.
import { brush, veel, wiebel, figuur, plaatje, hash, KLEUR } from './inkt.js';
import { klink } from './geluid.js';

export const NAAM = { bram: 'Bram', fenna: 'Fenna', wout: 'Wout', oma: 'Oma Riet', kees: 'Kees', baas: 'Van Puffelen, landlord', dirk: 'Unknown number', gerrit: 'Gerrit' };
export const DRAAD = { groep: 'Huize Scheef', bram: 'Bram', fenna: 'Fenna', wout: 'Wout', oma: 'Oma Riet', baas: 'Huisbaas', dirk: 'Unknown number' };
const STEM = { roep: 'blij', sip: 'droevig', bang: 'schrik', blij: 'blij' };
const LUID = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3l15 9-15 9z"/></svg>';

export const h = (html) => {
  const t = document.createElement('template');
  t.innerHTML = html.trim();
  return t.content.firstElementChild;
};
export const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

/** Points around a rounded box, each with the direction that points outwards. */
function rand(w, ho, r, stap) {
  r = Math.min(r, w / 2, ho / 2);
  const uit = [];
  const lijn = (x1, y1, x2, y2, nx, ny) => {
    const l = Math.hypot(x2 - x1, y2 - y1);
    const n = Math.max(1, Math.round(l / stap));
    for (let i = 0; i < n; i++) uit.push({ x: x1 + ((x2 - x1) * i) / n, y: y1 + ((y2 - y1) * i) / n, nx, ny });
  };
  const hoek = (cx, cy, a) => {
    const n = Math.max(1, Math.round((r * 1.57) / stap));
    for (let i = 0; i < n; i++) {
      const p = a + (i / n) * (Math.PI / 2);
      uit.push({ x: cx + Math.cos(p) * r, y: cy + Math.sin(p) * r, nx: Math.cos(p), ny: Math.sin(p) });
    }
  };
  lijn(r, 0, w - r, 0, 0, -1); hoek(w - r, r, -Math.PI / 2);
  lijn(w, r, w, ho - r, 1, 0); hoek(w - r, ho - r, 0);
  lijn(w - r, ho, r, ho, 0, 1); hoek(r, ho - r, Math.PI / 2);
  lijn(0, ho - r, 0, r, -1, 0); hoek(r, r, Math.PI);
  return uit;
}

const VORM = {
  gewoon: (w, k) => rand(w, k, 20, 6).map((p) => [p.x, p.y]),
  roep: (w, k, s) => rand(w, k, 26, 12).map((p, i) => { const d = i % 2 ? 12 + hash(s + i) * 7 : -1; return [p.x + p.nx * d, p.y + p.ny * d]; }),
  sip: (w, k, s) => rand(w, k, 22, 5).map((p) => {
    const onder = p.y / k;
    const zak = onder ** 2 * (5 + 7 * Math.sin((p.x / w) * Math.PI) + 5 * Math.max(0, Math.sin(p.x / 13 + s * 9)));
    return [p.x + (onder < 0.35 ? (p.x < w / 2 ? 7 : -7) * (1 - onder / 0.35) : 0), p.y + zak + (1 - onder) * 3];
  }),
  bang: (w, k) => rand(w, k, 16, 4).map((p, i) => { const d = i % 2 ? 2.6 : -1.6; return [p.x + p.nx * d, p.y + p.ny * d]; }),
  blij: (w, k) => rand(w, k, 22, 3.4).map((p, i) => { const d = Math.abs(Math.sin(i * 0.42)) * 7 - 1; return [p.x + p.nx * d, p.y + p.ny * d]; }),
  fenna: (w, k) => rand(w, k, 2, 9).map((p) => [p.x, p.y]),
  baas: (w, k) => rand(w, k, 2, 6).map((p) => { const d = Math.max(0, p.x - (w - 20) - p.y); return [p.x - d / 2, p.y + d / 2]; }), // a folded corner
  oma: (w, k) => rand(w, k, 18, 2.6).map((p, i) => { const d = Math.abs(Math.sin(i * 0.52)) * 4.5; return [p.x + p.nx * d, p.y + p.ny * d]; }),
  kees: (w, k) => rand(w, k, 5, 7).map((p, i) => [p.x + p.nx * Math.sin(i * 0.9), p.y]),
  tegel: (w, k) => rand(w, k, 7, 9).map((p) => [p.x, p.y]),
};
const VUL = { ik: KLEUR.geel, kees: '#e0a46f', baas: '#e9f0e6', roep: '#fffdf6', sip: '#d7e6f7', bram: '#fffdf6' };

function tekenVorm(el) {
  const { soort, wie, seed, kant } = el.vorm;
  const w = el.offsetWidth;
  const k = el.offsetHeight;
  if (!w || (el.vorm.w === w && el.vorm.k === k)) return;
  Object.assign(el.vorm, { w, k });
  const strak = soort === 'fenna' || soort === 'baas';
  const pts = wiebel(VORM[soort](w, k, seed), seed, strak ? 0.5 : 1);
  const kleur = VUL[wie] ?? VUL[soort] ?? KLEUR.wit;
  let staart = '';
  if (kant) {
    const L = (x) => (kant === 'links' ? x : w - x);
    const t = [[L(26), k - 6], [L(6), k - 3], [L(-15), k + 5 - (soort === 'roep' ? 4 : 0)], [L(-4), k - 12], [L(2), k - 26]];
    staart = `<path fill="${kleur}" d="${veel([...t, [L(24), k - 20]])}"/><path fill="${KLEUR.inkt}" d="${brush(t, { w: 4.4, seed })}"/>`;
  }
  const extra = soort === 'baas' ? `<path fill="${KLEUR.inkt}" opacity=".85" d="${veel([[w - 20, 0], [w - 18, 19], [w, 20]])}"/>` : '';
  const svg = h(`<svg class="vorm" aria-hidden="true"><path fill="${kleur}" d="${veel(pts)}"/>${soort === 'tegel' ? '' : `<path fill="${KLEUR.inkt}" d="${brush(pts, { closed: true, w: soort === 'roep' ? 5 : 3.8, seed })}"/>`}${staart}${extra}</svg>`);
  if (staart) svg.insertAdjacentHTML('beforeend', `<path fill="${kleur}" d="${veel(kant === 'links' ? [[3.5, k - 24], [26, k - 24], [26, k - 5], [8, k - 5]] : [[w - 3.5, k - 24], [w - 26, k - 24], [w - 26, k - 5], [w - 8, k - 5]])}"/>`);
  el.querySelector(':scope > .vorm')?.remove();
  el.prepend(svg);
}
const maten = new ResizeObserver((lijst) => lijst.forEach((e) => tekenVorm(e.target)));

/** Give an element a hand-drawn outline that follows its size. */
export function omlijn(el, soort, { wie, kant } = {}) {
  el.vorm = { soort, wie, kant, seed: hash(el.textContent + Math.random()) };
  maten.observe(el);
  return el;
}

const oog = () => '<svg viewBox="0 0 26 14"><ellipse cx="6" cy="7" rx="5" ry="6"/><ellipse cx="19" cy="7" rx="5" ry="6"/><circle cx="7" cy="8" r="2.2"/><circle cx="20" cy="8" r="2.2"/></svg>';

export class Chat {
  constructor({ feed, schrijf, naam, status, glos }) {
    Object.assign(this, { feed, schrijf, naam, status, glos, laatste: null, tempo: 1 });
    this.stap = null;
    new ResizeObserver(() => this.onder(true)).observe(feed);
    const door = (e) => {
      if (e.target.closest('button, a, input')) return;
      this.stap?.();
    };
    feed.addEventListener('click', door);
    addEventListener('keydown', (e) => {
      if (e.target.matches?.('input') || e.ctrlKey || e.metaKey || e.altKey) return;
      if ((e.key === ' ' || e.key === 'Enter') && !e.target.matches?.('button')) {
        const knop = schrijf.querySelector('[data-hoofd]');
        if (knop) { e.preventDefault(); knop.click(); } else if (this.stap) { e.preventDefault(); this.stap(); }
      }
      const n = +e.key;
      if (n >= 1 && n <= 4) schrijf.querySelectorAll('.opties:not(.dicht) .tegel')[n - 1]?.click();
      schrijf.querySelector(`[data-toets="${CSS.escape(e.key.toLowerCase())}"]`)?.click();
    });
  }

  /** Wait, unless the player taps. */
  rust(ms) {
    return new Promise((r) => {
      const klaar = () => { clearTimeout(t); if (this.stap === klaar) this.stap = null; r(); };
      const t = setTimeout(klaar, ms * this.tempo);
      this.stap = klaar;
    });
  }

  /** Keep the newest message in view: gliding for a new one, at once when the reply box pushes it away. */
  onder(direct = false) {
    const f = this.feed;
    while (f.children.length > 70) f.firstElementChild.remove();
    const ver = f.scrollHeight - f.clientHeight - f.scrollTop;
    if (ver < 1) return;
    f.scrollTo({ top: f.scrollHeight, behavior: direct || ver > 700 || matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
  }

  erbij(el) {
    this.feed.append(el);
    this.onder();
    requestAnimationFrame(() => this.onder());
    return el;
  }

  draad(d) {
    if (this.nu === d) return;
    this.nu = d;
    this.naam.textContent = DRAAD[d] ?? DRAAD.groep;
    this.laatste = null;
  }

  bijschrift(tekst, groot = '') {
    this.laatste = null;
    return this.erbij(h(groot ? `<div class="tekst groot">${esc(groot)}<small>${esc(tekst)}</small></div>` : `<div class="tekst">${esc(tekst)}</div>`));
  }

  /** A row with a face and a bubble. `inhoud` is an element or HTML. */
  rij(van, inhoud, { toon = 'gewoon', stem, soort } = {}) {
    const vervolg = this.laatste === van;
    this.laatste = van;
    const ik = van === 'ik';
    const vorm = soort ?? (toon !== 'gewoon' && !(van === 'kees') ? toon : VORM[van] ? van : 'gewoon');
    const el = h(`<div class="rij ${ik ? 'ik' : van} ${toon}${vervolg && !ik ? ' vervolg' : ''}">
      ${ik ? '' : `<div class="kop"><svg viewBox="0 -4 100 122" aria-hidden="true">${figuur(van, stem ?? STEM[toon] ?? 'gewoon')}</svg></div>`}
      <div style="min-width:0">${ik ? '' : `<div class="naam">${NAAM[van]}</div>`}<div class="ballon ${toon}"></div></div></div>`);
    const b = el.querySelector('.ballon');
    if (typeof inhoud === 'string') b.innerHTML = inhoud; else b.append(inhoud);
    omlijn(b, ik ? (toon === 'gewoon' ? 'gewoon' : toon) : vorm, { wie: ik ? 'ik' : van, kant: ik ? 'rechts' : 'links' });
    this.erbij(el);
    return el;
  }

  async typt(van, ms) {
    this.status.textContent = `${NAAM[van].split(',')[0]} ${van === 'kees' ? 'is recording' : 'is typing'}`;
    const el = this.rij(van, '<div class="typt" aria-label="typing"><i></i><i></i><i></i></div>');
    klink('tik');
    await this.rust(ms);
    const was = el.classList.contains('vervolg');
    el.remove();
    if (!was) this.laatste = null;
    this.status.textContent = '';
  }

  plaat(spec) {
    klink('pop');
    return this.erbij(h(`<div class="plaatrij">${plaatje(spec)}</div>`));
  }

  /** What the player sends. */
  ik(html, { toon } = {}) {
    klink('jij');
    this.laatste = null;
    return this.rij('ik', `<div class="nl">${html}</div>`, { toon });
  }

  /** Eyes open under your message, one reader at a time. */
  async gelezen(rij, aantal = 3) {
    const vak = h(`<div class="ogen" aria-hidden="true">${oog().repeat(aantal)}</div>`);
    rij.querySelector('.ballon').parentElement.append(vak);
    this.onder();
    for (const o of vak.children) {
      await this.rust(110);
      o.classList.add('open');
    }
  }

  raak(rij, tekst) {
    const n = 22;
    const pts = Array.from({ length: n }, (_, i) => {
      const p = (i / n) * Math.PI * 2;
      const r = i % 2 ? 0.7 : 1;
      return [64 + Math.cos(p) * 66 * r, 42 + Math.sin(p) * 44 * r];
    });
    rij.querySelector('.ballon').append(h(`<div class="raak" aria-hidden="true"${tekst.length > 5 ? ' style="font-size:19px"' : ''}><svg viewBox="0 0 128 84"><path fill="${KLEUR.inkt}" transform="translate(4 5)" d="${veel(pts)}"/><path fill="${KLEUR.roze}" d="${veel(pts)}"/><path fill="${KLEUR.inkt}" d="${brush(pts, { closed: true, w: 4 })}"/></svg>${tekst}</div>`));
  }

  // --- the reply box ---

  leeg(tip = '') {
    this.schrijf.innerHTML = tip ? `<p class="tip">${esc(tip)}</p>` : '';
  }

  /** One or more buttons. Resolves with the index that was tapped. */
  knop(...namen) {
    return new Promise((r) => {
      const vak = h('<div class="knoppen"></div>');
      namen.forEach((n, i) => {
        const b = h(`<button class="verder${i ? ' stil smal' : ''}"${i ? '' : ' data-hoofd'}>${esc(n)}</button>`);
        b.onclick = () => { klink('pop'); this.leeg(); r(i); };
        vak.append(b);
      });
      this.schrijf.replaceChildren(vak);
      requestAnimationFrame(() => this.onder());
    });
  }

  /**
   * Ask for a reply. `opties`: [{ html, sub, waarde }]. `denk`: ms alone with the question before the options show.
   * `typen`: allow typing; 'eerst' opens with the keyboard. Resolves with { waarde } | { getypt } | { geen: true }, plus ms.
   */
  vraag({ wolk, wolkDicht, zin, opties, denk = 0, typen = false, opnieuw, geen = "I don't know" }) {
    return new Promise((klaar) => {
      const s = this.schrijf;
      s.replaceChildren();
      const wolkEl = wolk && h(`<div class="wolk"><small>You want to say:</small>${wolk}</div>`);
      if (wolkEl) { wolkEl.hidden = !!wolkDicht; s.append(wolkEl); }
      if (zin) s.append(h(`<div class="concept${typeof opties?.[0]?.waarde === 'object' && !wolk ? ' vraagt' : ''}">${zin}</div>`));
      const vak = h('<div style="display:contents"></div>');
      const onder = h('<div class="onder"></div>');
      s.append(vak, onder);
      let begin = performance.now();
      const af = (uit) => { clearTimeout(this.denkt); klaar({ ...uit, ms: performance.now() - begin }); };
      const toon = () => {
        clearTimeout(this.denkt);
        begin = performance.now();
        const o = h(`<div class="opties${opties.length === 3 ? ' drie' : ''}"></div>`);
        opties.forEach((k, i) => {
          const b = h(`<button class="tegel"><kbd>${i + 1}</kbd><span>${k.html}${k.sub ? `<small>${k.sub}</small>` : ''}</span></button>`);
          omlijn(b, 'tegel');
          b.onclick = () => {
            if (o.classList.contains('dicht')) return;
            o.classList.add('dicht');
            b.classList.add('gekozen');
            af({ waarde: k.waarde });
          };
          o.append(b);
        });
        vak.replaceChildren(o);
        knoppen(false);
        requestAnimationFrame(() => this.onder());
      };
      const invoer = () => {
        clearTimeout(this.denkt);
        begin = performance.now();
        const f = h('<form class="typen"><input id="antwoord" type="text" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" lang="nl" aria-label="Your Dutch word" placeholder="type the Dutch word"><button class="verder">Send</button></form>');
        f.onsubmit = (e) => {
          e.preventDefault();
          const t = f.firstElementChild.value.trim();
          if (t) af({ getypt: t });
        };
        vak.replaceChildren(f);
        knoppen(true);
        f.firstElementChild.focus({ preventScroll: true });
        requestAnimationFrame(() => this.onder());
      };
      const knoppen = (aanTypen) => {
        onder.replaceChildren();
        const bij = (tekst, doe, toets) => {
          const b = h(`<button type="button"${toets ? ` data-toets="${toets}"` : ''}>${tekst}</button>`);
          b.onclick = () => doe(b);
          onder.append(b);
        };
        if (wolkEl?.hidden) bij('What do I want to say?', (b) => { wolkEl.hidden = false; b.remove(); }, 'p');
        if (typen && !aanTypen) bij('Type it instead', invoer, 't');
        if (aanTypen && opties) bij('Show me words', toon);
        if (opnieuw) bij('Hear it again', opnieuw, 'r');
        bij(geen, () => af({ geen: true }), '0');
      };
      if (typen === 'eerst' || !opties) invoer();
      else if (denk) {
        const d = h(`<button class="denk" data-hoofd style="--duur:${denk}ms"><span>Think first, or tap for the words</span></button>`);
        d.onclick = toon;
        vak.append(d);
        knoppen(false);
        this.denkt = setTimeout(toon, denk);
      } else toon();
      requestAnimationFrame(() => this.onder(true));
    });
  }

  /** A voice message with a real waveform. Returns the element; `speel` plays it. */
  spraak(buffer, speel) {
    const n = 26;
    let staven = Array.from({ length: n }, (_, i) => 8 + hash('g' + i) * 26);
    if (buffer) {
      const d = buffer.getChannelData(0);
      const stuk = Math.floor(d.length / n);
      staven = staven.map((_, i) => {
        let m = 0;
        for (let j = i * stuk; j < (i + 1) * stuk; j += 8) m = Math.max(m, Math.abs(d[j]));
        return m;
      });
      const top = Math.max(...staven) || 1;
      staven = staven.map((m) => 5 + (m / top) * 35);
    }
    const el = h(`<div class="spraak"><button class="luid" aria-label="Play the voice message">${LUID}</button><div class="golven" aria-hidden="true">${staven.map((m) => `<i style="height:${m.toFixed(0)}px"></i>`).join('')}</div><time>${buffer ? '0:' + String(Math.max(1, Math.round(buffer.duration))).padStart(2, '0') : ''}</time></div>`);
    const doe = async () => {
      el.classList.add('speelt');
      await speel();
      el.classList.remove('speelt');
    };
    el.querySelector('button').onclick = doe;
    el.speel = doe;
    return el;
  }

  luid(naam) {
    return `<button class="luid" data-zeg="${esc(naam)}" aria-label="Hear it">${LUID}</button>`;
  }
}
