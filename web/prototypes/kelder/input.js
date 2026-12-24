// Hands. A real keyboard, or stones with letters on them; the game only sees letters and a few wishes.
const $ = (id) => document.getElementById(id);
const ROWS = 'qwertyuiopasdfghjkl zxcvbnm';
const COMMON = [...'enatirodslghvkmubpwjzc'];
export const bare = (t) => t.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

export class Hands {
  constructor() {
    this.queue = []; this.waiting = null; this.touch = matchMedia('(pointer: coarse)').matches;
    addEventListener('keydown', (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const on = document.activeElement?.closest?.('button');
      if (on && (e.key === 'Enter' || e.key === ' ')) return; // the focused button wants it
      if (/^[a-zA-ZÀ-ÿ]$/.test(e.key)) this.push({ type: 'letter', c: bare(e.key) });
      else if (e.key === ' ') { this.push({ type: 'letter', c: ' ' }); }
      else if (/^[1-4]$/.test(e.key)) this.push({ type: 'digit', n: +e.key });
      else if (e.key === 'Backspace') this.push({ type: 'back' });
      else if (e.key === 'Enter') this.push({ type: 'enter' });
      else if (e.key === 'ArrowRight') this.push({ type: 'hint' });
      else if (e.key === 'ArrowDown') this.push({ type: 'pass' });
      else return;
      if (!this.open) return;
      e.preventDefault();
      on?.blur();
    });
  }

  push(e) {
    this.onAny?.(e);
    if (this.waiting) { const w = this.waiting; this.waiting = null; w(e); } else if (this.open) this.queue.push(e);
  }
  /** The next thing the player does. */
  next() { return this.queue.length ? Promise.resolve(this.queue.shift()) : new Promise((r) => (this.waiting = r)); }
  /** Stop listening for answers; anything half-typed is dropped. */
  rest() { document.body.classList.add('idle'); this.open = false; this.queue = []; this.waiting = null; }

  /** Wait, but let Enter, space or a tap move on. */
  pause(ms, least = 350) {
    return new Promise((done) => {
      const begin = performance.now(), end = () => { clearTimeout(t); this.onAny = null; done(); }, t = setTimeout(end, ms);
      this.onAny = (e) => { if ((e.type === 'enter' || e.type === 'tap' || e.c === ' ') && performance.now() - begin > least) end(); };
    });
  }

  /** Which stones lie on the ledge. `acts`: [type, key, label, main]. */
  lay({ need = '', decoys = 4, article = false, all = false, acts = [] } = {}) {
    document.body.classList.remove('idle'); this.open = true; this.queue = [];
    const box = $('stones'); box.textContent = ''; box.className = all ? 'typewriter' : '';
    const stone = (label, event, cls = '') => {
      const b = document.createElement('button');
      b.type = 'button'; b.textContent = label; b.className = cls; b.tabIndex = this.touch ? 0 : -1;
      b.addEventListener('pointerdown', (e) => { e.preventDefault(); b.classList.add('hit'); setTimeout(() => b.classList.remove('hit'), 90); this.push({ ...event }); });
      b.addEventListener('click', (e) => { if (e.detail === 0) this.push({ ...event }); }); // keyboard and assistive tech
      box.append(b);
      return b;
    };
    if (all) {
      box.style.setProperty('--across', 20);
      [...ROWS].forEach((c) => {
        if (c === ' ') { const s = document.createElement('i'); s.style.gridColumn = 'span 3'; box.append(s); return; }
        stone(c, { type: 'letter', c }).style.gridColumn = 'span 2';
        if (c === 'p') { const s = document.createElement('i'); box.append(s); }
        if (c === 'l') { const s = document.createElement('i'); box.append(s); }
      });
    } else if (need) {
      const set = new Set([...bare(need)].filter((c) => /[a-z]/.test(c)));
      const extra = COMMON.filter((c) => !set.has(c)).sort(() => Math.random() - 0.5), slots = article ? 4 : 0;
      const count = Math.min(18 - slots, Math.max(set.size, Math.ceil((set.size + decoys + slots) / 6) * 6 - slots));
      while (set.size < count && extra.length) set.add(extra.pop());
      box.style.setProperty('--across', 6);
      if (article) { stone('de', { type: 'article', a: 'de' }, 'article').style.gridColumn = 'span 2'; stone('het', { type: 'article', a: 'het' }, 'article').style.gridColumn = 'span 2'; }
      [...set].sort().forEach((c) => stone(c, { type: 'letter', c }));
    }
    this.acts(acts);
  }
  acts(list) {
    const box = $('acts'); box.textContent = '';
    if (list.some((a) => a[0] === 'pass')) list = [['back', '', 'erase'], ...list];
    for (const [type, key, label, main] of list) {
      const b = document.createElement('button');
      b.type = 'button'; b.className = main ? 'main' : type === 'back' ? 'erase' : ''; b.tabIndex = 0;
      if (key) { const k = document.createElement('kbd'); k.textContent = key; b.append(k); }
      b.append(label);
      b.addEventListener('click', () => { b.blur(); this.push({ type }); });
      box.append(b);
    }
  }
  clear() { $('stones').textContent = ''; $('acts').textContent = ''; }
}
