// After the last hammer: the picture is hung, the podcast is heard, and it stops.
import { framed, stillLife } from './scene.js';

const $ = (id) => document.getElementById(id);
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const full = (w) => (w.article ? `${w.article.split('/')[0]} ${w.word}` : w.word);
const marked = (gap) => gap.map((t, i) => (i % 2 ? `<mark>${esc(t)}</mark>` : esc(t))).join('');
const PLAY = '<svg viewBox="0 0 34 34" aria-hidden="true"><circle cx="17" cy="17" r="15.5" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M13 10.5v13l11-6.5z" fill="currentColor"/></svg>';

function mount(picture, w, h, frame) { return framed(stillLife(picture, w, h, { edge: 0.8 }).canvas, frame); }
const list = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

export async function finale({ game, stage, picture, play, next }) {
  const end = $('end'); const { today } = game; const s = game.stats();
  const q = Math.min(2, devicePixelRatio || 1); const tall = stage.tall;
  const hh = (tall ? Math.min(innerHeight * 0.58, innerWidth * 1.08) : innerHeight * 0.86) * q;
  const by = (id) => game.byId.get(id);
  const words = [...new Set([...today.met, ...today.right])].map(by).filter(Boolean);
  const again = [...today.wrong].filter((id) => !today.right.has(id)).map(by).filter(Boolean);
  const clips = game.payoff(tall ? 2 : 3);
  const isNew = new Set(today.met);
  const known = words.filter((w) => today.right.has(w.id));
  const summary = known.length ? `${list(known.length, 'word')} understood today${today.met.length ? (today.met.length >= known.length ? ', all new to you' : `, ${today.met.length} of them new to you`) : ''}. ` : 'No sales today, but the words have been seen. ';
  document.body.classList.add('finale');
  end.innerHTML = `<div class="hang fresh"><div class="mount"></div></div><div class="side">
    <div><h1 lang="nl">${esc(picture.title)}</h1></div>
    <p>${summary}${s.clips ? `You now understand the key word in ${list(s.clips, 'line')} from the podcast.` : ''}</p>
    ${known.length ? `<div><h2>Understood today</h2><ul class="catalog">${known.map((w) => `<li><button type="button" data-hear="${esc(w.id)}"><b lang="nl">${esc(full(w))}</b>${esc(w.en)}${isNew.has(w.id) ? ', new' : ''}</button></li>`).join('')}</ul></div>` : ''}
    ${again.length ? `<div><h2>Petals on the table: these come back</h2><ul class="catalog">${again.slice(0, 6).map((w) => `<li><button type="button" data-hear="${esc(w.id)}"><b lang="nl">${esc(full(w))}</b>${esc(w.en)}</button></li>`).join('')}</ul></div>` : ''}
    ${clips.length ? `<div><h2>Your words in the wild. Listen first, tap again for English.</h2><ul class="clips">${clips.map((w) => `<li><button type="button" data-clip="${esc(w.id)}">${PLAY}<span><span class="nl" lang="nl">${marked(w.clip.gap)}</span><span class="en" hidden>${esc(w.clip.en)}</span></span></button></li>`).join('')}</ul></div>` : ''}
    <div class="row"><button type="button" class="go" data-act="press">Another round</button><button type="button" class="text" data-act="wall">Your paintings</button></div>
    <p>That is a good place to stop. The hall opens again tomorrow.</p></div>`;
  const canvasEl = mount(picture, hh * 0.79, hh, Math.round(hh * 0.036));
  canvasEl.style.width = `${canvasEl.width / q}px`; canvasEl.setAttribute('role', 'img'); canvasEl.setAttribute('aria-label', picture.title);
  end.querySelector('.mount').append(canvasEl);
  end.hidden = false; end.scrollTop = 0;
  setTimeout(() => play('hammer'), 520);
  setTimeout(() => play('sarabande'), 1100);
  const heard = new Set();
  const click = (e) => {
    const c = e.target.closest('[data-clip]'); const h = e.target.closest('[data-hear]');
    if (h) game.say(by(h.dataset.hear), 'word');
    if (c) { const w = by(c.dataset.clip); if (heard.has(w.id)) c.querySelector('.en').hidden = false; heard.add(w.id); game.say(w, 'clip'); }
  };
  end.addEventListener('click', click);
  for (;;) {
    const e = await next('press', 'wall');
    if (e.type === 'press') break;
    game.sound.hush(); const keep = [...end.childNodes];
    await gallery({ game, next }); end.replaceChildren(...keep); end.hidden = false; end.querySelector('.hang').classList.remove('fresh');
  }
  end.removeEventListener('click', click); game.sound.hush();
  end.hidden = true; end.replaceChildren(); document.body.classList.remove('finale');
}

/** Every finished sitting hangs here, repainted from its words. */
export async function gallery({ game, next }) {
  const end = $('end'); const all = [...(game.setting('gallery') ?? [])].reverse();
  end.innerHTML = `<div class="gallery"><div class="row"><h1>Your paintings</h1><button type="button" class="go" data-act="press">Back</button></div><div class="wall">${all.map((p, i) => `<figure data-i="${i}"><div class="mount"></div><figcaption><span lang="nl">${esc(p.title)}</span><small>${esc(p.day)}, ${list(p.items.length, 'flower')}</small></figcaption></figure>`).join('') || '<p>Nothing yet. Finish a round and it hangs here.</p>'}</div></div>`;
  end.hidden = false; end.scrollTop = 0;
  let open = true;
  (async () => { for (const [i, p] of all.entries()) { if (!open) return; const c = mount(p, 316, 400, 15); end.querySelector(`[data-i="${i}"] .mount`)?.append(c); await new Promise((r) => setTimeout(r, 30)); } })();
  await next('press'); open = false; end.hidden = true;
}
