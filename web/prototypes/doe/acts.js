// Words you do. Each act: how the hand does it (k), what it needs on the table (s), what just
// happened in Dutch and English, and which gag plays. A scene offers several acts at once; the
// shouted word is the only thing that says which.
import { bitten, C, INK } from './paper.js';
import { PROPS, sprite } from './drawings.js';
import { add, calm, chalk, confetti, drop, every, hand, label, marker, S, thump, tw, wait } from './stage.js';
import { sfx } from './noise.js';

const A = (k, s, nl, en, fx = s, o = {}) => ({ k, s, nl, en, fx, group: s ?? k, ...o });
export const ACTS = {
  gooien: A('up', null, 'Je gooide {p}.', 'You threw {p}.', 'throw'),
  draaien: A('circle', null, 'Je draaide {p}.', 'You turned {p}.', 'spin'),
  snijden: A('tool', 'schaar', 'Je sneed {p}.', 'You cut {p}.', 'cut'),
  doorsnijden: A('tool', 'schaar', 'Je sneed {p} door.', 'You cut {p} in two.', 'cut'),
  delen: A('drop', 'muizen', 'Je deelde {p}.', 'You shared {p}.'),
  geven: A('drop', 'oma', 'Je gaf {p} aan oma.', 'You gave {p} to granny.'),
  nemen: A('drop', 'zak', 'Je nam {p}.', 'You took {p}.', 'swallow'),
  stoppen: A('drop', 'doos', 'Je stopte {p} in de doos.', 'You put {p} in the box.', 'swallow'),
  eruit: A('out', 'doos', 'Je haalde {p} eruit.', 'You got {p} out.', 'out', { start: 'in' }),
  springen: A('down', 'veerboing', 'Je liet {p} springen.', 'You made {p} jump.', 'jump', { group: 'down' }),
  schieten: A('down', 'katapult', 'Je schoot {p} weg.', 'You shot {p}.', 'shoot', { group: 'down' }),
  weg: A('drop', 'uitgang', 'Weg is {p}.', '{P} is gone.', 'leave'),
  weggaan: A('drop', 'uitgang', 'Je liet {p} weggaan.', 'You made {p} leave.', 'leave'),
  wegrijden: A('drop', 'auto', 'Je liet {p} wegrijden.', 'You let {p} drive away.', 'drive'),
  terug: A('drop', 'spook-plek', 'Je zette {p} terug.', 'You put {p} back.', 'back', { group: 'back' }),
  terugkomen: A('drop', 'spook-plek', 'Je liet {p} terugkomen.', 'You made {p} come back.', 'back', { group: 'back' }),
  dragen: A('hold', null, 'Je droeg {p}.', 'You carried {p}.', 'carry'),
  voelen: A('rub', null, 'Je voelde aan {p}.', 'You felt {p}.', 'tickle'),
  beweging: A('rub', null, 'Je bracht {p} in beweging.', 'You got {p} moving.', 'dance'),
  happen: A('drop', 'gebit', 'Je liet het gebit in {p} happen.', 'You let the teeth bite {p}.', 'bite'),
  uitzetten: A('tap-at', 'schakelaar', 'Je zette alles uit.', 'You turned everything off.', 'dark'),
  uitstaan: A('tap-at', 'schakelaar', 'Alles staat uit.', 'Everything is off.', 'dark'),
  aanstaan: A('tap-at', 'schakelaar', 'Alles staat aan.', 'Everything is on.', 'light', { start: 'dark' }),
  aansluiten: A('tool', 'stekker', 'Je sloot {p} aan.', 'You connected {p}.', 'zap'),
  koppelen: A('tool', 'stekker', 'Je koppelde {p}.', 'You connected {p}.', 'zap'),
  verbinden: A('tool', 'stekker', 'Je verbond {p} met de stroom.', 'You connected {p} to the mains.', 'zap'),
  laden: A('tool', 'stekker', 'Je laadde {p} op.', 'You charged {p}.', 'zap'),
  schrijven: A('tool', 'pen', 'Je schreef op {p}.', 'You wrote on {p}.', 'write'),
  toevoegen: A('tool', 'extra', 'Je voegde er een toe.', 'You added one.', 'add'),
  beveiligen: A('tool', 'slot', 'Je beveiligde {p}.', 'You secured {p}.', 'lock'),
  opnemen: A('tool', 'microfoon', 'Je nam {p} op.', 'You recorded {p}.', 'record'),
  zoeken: A('tool', 'loep', 'Je zocht {p}.', 'You looked for {p}.', 'seek'),
  aanwijzen: A('tap', 'hand', 'Je wees {p} aan.', 'You pointed at {p}.', 'point', { group: 'tap' }),
  daar: A('tap', 'hand', 'Daar is {p}, wees jij.', 'There is {p}, you pointed.', 'point', { group: 'tap' }),
  wisselen: A('drop', 'kip', 'Je wisselde {p} en de kip.', 'You swapped {p} and the chicken.', 'swap'),
  volgen: A('drop', 'eend', 'Je liet {p} de eend volgen.', 'You made {p} follow the duck.', 'follow'),
  leggen: A('drop', 'bed', 'Je legde {p} in bed.', 'You laid {p} in bed.'),
  liggen: A('drop', 'bed', 'Nu ligt {p} in bed.', 'Now {p} is lying in bed.'),
  zitten: A('drop', 'stoel', 'Nu zit {p} op een stoel.', 'Now {p} is sitting on a chair.', 'sit'),
  lopen: A('tap-at', 'schoenen', 'Je liet {p} lopen.', 'You made {p} walk.', 'walk'),
  stap: A('tap-at', 'schoenen', 'Je liet {p} een stap zetten.', 'You made {p} take a step.', 'step'),
  thuis: A('drop', 'huisje', 'Nu is {p} thuis.', 'Now {p} is at home.', 'home'),
  wonen: A('drop', 'huisje', 'Nu woont {p} daar.', 'Now {p} lives there.', 'home'),
  meenemen: A('drop', 'koffer', 'Je nam {p} mee.', 'You brought {p} along.', 'swallow'),
  diep: A('drop', 'gat', 'Je liet {p} diep in het gat vallen.', 'You dropped {p} deep into the hole.', 'fall'),
  hoog: A('drop', 'wolk', 'Je zette {p} hoog op een wolk.', 'You put {p} high on a cloud.', 'cloud'),
  wakker: A('tool', 'wekker', 'Je maakte {p} wakker.', 'You woke {p} up.', 'wake', { start: 'asleep' }),
  stuk: A('tool', 'hamer', 'Je sloeg {p} stuk.', 'You smashed {p} to bits.', 'smash'),
  betalen: A('tool', 'munt', 'Je betaalde {p}.', 'You paid {p}.', 'pay'),
  luisteren: A('tool', 'oor', 'Je luisterde naar {p}.', 'You listened to {p}.', 'listen'),
  kijken: A('tool', 'bril', 'Je liet {p} kijken.', 'You made {p} watch.', 'specs'),
  lachen: A('tool', 'veer', 'Je liet {p} lachen.', 'You made {p} laugh.', 'laugh'),
  grinniken: A('tool', 'veer', 'Je liet {p} grinniken.', 'You made {p} chuckle.', 'laugh'),
  lang: A('pull-up', null, 'Je maakte {p} lang.', 'You made {p} long.', 'keep', { jelly: 1 }),
  klein: A('squash', null, 'Je maakte {p} klein.', 'You made {p} small.', 'tiny', { jelly: 1 }),
  kort: A('squash', null, 'Je maakte {p} kort.', 'You made {p} short.', 'tiny', { jelly: 1 }),
  dik: A('pull-side', null, 'Je maakte {p} dik.', 'You made {p} fat.', 'keep', { jelly: 1 }),
  groot: A('hold', 'pomp', 'Je maakte {p} groot.', 'You made {p} big.', 'burst', { jelly: 1, group: 'hold' }),
  wachten: A('wait', null, 'Je wachtte.', 'You waited.', 'web'),
  blijven: A('wait', null, 'Je liet {p} blijven.', 'You let {p} stay.', 'web'),
  muisstil: A('wait', null, 'Je was muisstil.', 'You were completely silent.', 'web'),
  // scenes of their own
  beetje: A('fill', 'glas', 'Je schonk een beetje in.', 'You poured a bit.', null, { scene: 'fill' }),
  bijna: A('fill', 'glas', 'Het glas is bijna vol.', 'The glass is almost full.', null, { scene: 'fill' }),
  vol: A('fill', 'glas', 'Het glas is vol.', 'The glass is full.', null, { scene: 'fill' }),
  meteen: A('press', 'knop', 'Je drukte meteen.', 'You pressed immediately.', null, { scene: 'button' }),
  onmiddellijk: A('press', 'knop', 'Je drukte onmiddellijk.', 'You pressed immediately.', null, { scene: 'button' }),
  straks: A('press', 'knop', 'Je drukte pas later.', 'You only pressed later.', null, { scene: 'button' }),
  binnenkort: A('press', 'knop', 'Je drukte pas later.', 'You only pressed later.', null, { scene: 'button' }),
  steeds: A('press', 'knop', 'Je drukte steeds weer.', 'You kept on pressing.', null, { scene: 'button' }),
  nooit: A('press', 'knop', 'Je drukte nooit.', 'You never pressed.', null, { scene: 'button' }),
  allemaal: A('ducks', 'eend', 'Je mepte ze allemaal.', 'You slapped them all.', null, { scene: 'ducks' }),
  paar: A('ducks', 'eend', 'Je mepte er een paar.', 'You slapped a few.', null, { scene: 'ducks' }),
};
const cap = (s) => s && s[0].toUpperCase() + s.slice(1);
export const told = (act, prop) => ({
  nl: act.nl.replace('{p}', prop?.nl ?? ''), en: cap(act.en.replace('{p}', prop?.en ?? '').replace('{P}', cap(prop?.en ?? ''))),
});

const SLOTTED = ['drop', 'tool', 'tap-at', 'out'];
const pick = (a) => a[Math.floor(Math.random() * a.length)];
export const mix = (a) => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };

export function table() {
  const { W, H, tall } = S;
  return tall
    ? { prop: [W * 0.5, H * 0.53], size: Math.min(W * 0.46, H * 0.26), slot: Math.min(W * 0.33, H * 0.18), spots: [[W * 0.19, H * 0.76], [W * 0.81, H * 0.76], [W * 0.18, H * 0.335], [W * 0.82, H * 0.335]] }
    : { prop: [W * 0.5, H * 0.58], size: Math.min(H * 0.38, W * 0.3), slot: Math.min(H * 0.26, W * 0.17), spots: [[W * 0.2, H * 0.72], [W * 0.8, H * 0.72], [W * 0.24, H * 0.4], [W * 0.76, H * 0.4]] };
}

// deeds a sensible person could defend as an answer to each other: never on one table
const ARGUABLE = [['stoppen', 'meenemen', 'nemen', 'diep'], ['weg', 'weggaan', 'wegrijden', 'schieten', 'meenemen', 'diep', 'volgen', 'lopen', 'stap', 'gooien'], ['nemen', 'dragen', 'meenemen'], ['stuk', 'snijden', 'doorsnijden', 'happen', 'delen'], ['kijken', 'zoeken'], ['opnemen', 'luisteren'], ['aanstaan', 'laden', 'aansluiten', 'koppelen', 'verbinden'], ['hoog', 'springen', 'dragen'], ['beweging', 'lopen', 'stap', 'springen', 'draaien', 'gooien', 'schieten', 'volgen', 'weg', 'weggaan', 'wegrijden', 'lachen', 'grinniken']];
const arguable = (a, b) => ARGUABLE.some((l) => l.includes(a.id) && l.includes(b.id));

/** Can these two be offered in one scene? */
function fits(a, b) {
  if (a.scene || b.scene) return false;
  if (a.group === b.group || (a.s && a.s === b.s)) return false;
  if (a.k === b.k && !SLOTTED.includes(a.k)) return false;
  for (const [x, y] of [[a, b], [b, a]]) {
    if (x.jelly && !y.jelly && !['tool', 'tap-at', 'wait'].includes(y.k)) return false;
    if (x.start && y.start) return false;
    if (x.start === 'in' && !['tool', 'tap-at', 'wait'].includes(y.k)) return false;
  }
  if ([a.k, b.k].includes('hold') && [a.k, b.k].includes('rub')) return false;
  return true;
}

/** Other things you could do here: words from the pack, preferably ones the player has met. */
export function rivals(word, game, count, must = []) {
  const chosen = [word, ...must];
  const luck = new Map(game.words.filter((w) => ACTS[w.id]).map((w) => [w, Math.random() + (game.strength(w) > 0 ? 0.35 : 0)]));
  const all = [...luck.keys()].sort((a, b) => luck.get(b) - luck.get(a));
  // staying put is always possible, so one rival should often be a waiting word
  for (const w of all) {
    if (chosen.length > count) break;
    if (chosen.some((c) => c.id === w.id || c.en === w.en || c.clash.includes(w.id) || w.clash.includes(c.id) || arguable(c, w) || !fits(ACTS[c.id], ACTS[w.id]))) continue;
    if (chosen.filter((c) => SLOTTED.includes(ACTS[c.id].k)).length >= 3 && SLOTTED.includes(ACTS[w.id].k)) continue;
    if (ACTS[w.id].k === 'wait') continue; // the fuse is the waiting option in every scene
    chosen.push(w);
  }
  return chosen;
}
const waitWord = (word, game) => (ACTS[word.id].k === 'wait' ? word : game.byId.get('wachten'));

let lastProp = null;
/** One table, one victim, a few possible deeds. */
export class ActScene {
  constructor(words, game, host, { solo = false, prop = null } = {}) {
    this.game = game; this.host = host; this.solo = solo;
    this.who = prop ?? pick(Object.keys(PROPS).filter((p) => p !== lastProp));
    lastProp = this.who;
    this.words = words.filter((w) => ACTS[w.id].k !== 'wait');
    this.waiting = words.find((w) => ACTS[w.id].k === 'wait') ?? game.byId.get('wachten');
    this.live = false;
  }
  get name() { return PROPS[this.who]; }

  open() {
    const t = (this.t = table());
    // in a lesson the meaning lies along the bottom: lift what is done downwards clear of it
    if (this.solo && ['down', 'squash', 'hold'].includes(ACTS[this.words[0]?.id]?.k)) t.prop[1] = S.H * (S.tall ? 0.46 : 0.45);
    const slots = this.words.filter((w) => SLOTTED.includes(ACTS[w.id].k));
    const order = this.solo ? mix([2, 3]) : slots.length === 1 ? mix([0, 1]) : slots.length === 2 ? mix([0, 1]) : mix([0, 1, pick([2, 3])]);
    let i = 0;
    this.affs = this.words.map((w, n) => {
      const act = ACTS[w.id], a = { word: w, act, n };
      if (act.k === 'out') { a.x = t.prop[0]; a.y = t.prop[1]; return a; }
      if (SLOTTED.includes(act.k)) {
        let spot = order[i++];
        [a.x, a.y] = this.solo && !S.tall ? [S.W * (spot === 2 ? 0.2 : 0.8), S.H * 0.58] : t.spots[spot];
        if (act.s === 'spook-plek') a.ghost = true;
        else a.node = add(sprite(act.s === 'extra' ? this.who : act.s), { x: a.x, y: a.y, size: act.s === 'extra' ? t.slot * 0.72 : t.slot, z: act.k === 'tool' ? 12 : 5, sx: 0.01, sy: 0.01, eyes: act.s === 'extra' ? 'look' : 'look' });
        if (act.s === 'uitgang' && a.x < S.W / 2) a.node.flip = -1;
      }
      return a;
    });
    this.start = this.affs.find((a) => a.act.start)?.act.start;
    this.jelly = this.affs.some((a) => a.act.jelly);
    this.under = [];
    for (const a of this.affs) {
      if (a.act.k === 'down') this.under.push((a.node = add(sprite(a.act.s), { x: t.prop[0], y: t.prop[1] + t.size * (a.act.s === 'katapult' ? 0.42 : 0.55), size: t.size * (a.act.s === 'katapult' ? 0.95 : 0.6), z: 4, eyes: 'none' })));
      if (a.act.k === 'tap') { a.node = add(sprite('hand'), { x: t.prop[0] + t.size * 0.62, y: t.prop[1] + t.size * 0.42, size: t.slot * 0.6, z: 11, rot: -0.85 }); }
      if (a.act.k === 'hold' && !a.act.jelly) { a.node = add(sprite('mep'), { x: t.prop[0] - t.size * 0.3, y: t.prop[1] + t.size * 0.62, size: t.slot * 0.62, z: 4 }); a.node2 = add(sprite('mep'), { x: t.prop[0] + t.size * 0.3, y: t.prop[1] + t.size * 0.62, size: t.slot * 0.62, z: 4, sx: -1 }); }
    }
    this.prop = add(sprite(this.who), { x: t.prop[0], y: t.prop[1], size: t.size, z: 8, sx: 0.01, sy: 0.01 });
    this.resetProp(true);
    this.affs.forEach((a, n) => { if (a.node) { if (a.node.sx === 0.01) setTimeout(() => sfx('pop'), 60 + n * 70); wait(n * 80).then(() => tw(a.node, { sx: a.node.flip ?? (a.node.sx < 0 ? -1 : 1), sy: 1 }, 260, 'back')); } if (!this.solo) this.tagFor(a, n + 1); });
    this.hints = (g) => this.drawHints(g);
    this.tops = (g) => this.drawTops(g);
    S.paint.push(this.hints); S.over.push(this.tops);
    S.input = this;
  }

  resetProp(first) {
    const t = this.t, p = this.prop;
    Object.assign(p, { sprite: sprite(this.who), rot: 0, split: 0, jolt: 0, eyes: 'look', extras: [], alpha: 1, z: 8 });
    this.home = [...t.prop];
    if (this.start === 'asleep') { p.eyes = 'sleep'; this.zzz = true; } else this.zzz = false;
    if (this.start === 'in') {
      this.box ??= add(sprite('doos'), { x: t.prop[0], y: t.prop[1] + t.size * 0.28, size: t.size * 1.15, z: 9 });
      this.home = [t.prop[0], t.prop[1] - t.size * 0.22];
      Object.assign(this.box, { x: t.prop[0], y: t.prop[1] + t.size * 0.28, sx: 1, sy: 1 });
    }
    S.dark = this.start === 'dark' ? 0.62 : 0;
    for (const a of this.affs) if (a.node) Object.assign(a.node, { alpha: 1, ...(first ? {} : { sx: a.node.flip ?? Math.sign(a.node.sx || 1), sy: 1, rot: a.act.k === 'tap' ? -0.85 : 0, eyes: 'look' }), ...(SLOTTED.includes(a.act.k) ? { x: a.x, y: a.y } : {}) });
    p.x = this.home[0]; p.y = this.home[1];
    p.sx = p.sy = 0.2; tw(p, { sx: 1, sy: 1 }, 260, 'back');
    this.grab = null; S.slash = [];
  }

  tagFor(a, n) {
    const t = this.t, q = t.size / 2;
    a.key = n;
    const at = { up: [0, -q * 1.75], circle: [q * 1.32, -q * 0.75], rub: [-q * 1.35, q * 0.4], hold: [-q * 0.95, q * 1.25], down: [q * 0.85, q * 1.15], tap: [q * 1.7, q * 0.95], 'pull-up': [q * 0.35, -q * 1.8], squash: [0, q * 1.7], 'pull-side': [q * 1.85, 0.2 * q], out: [q * 0.5, -q * 1.5] }[a.act.k];
    a.tag = at ? { x: t.prop[0] + at[0], y: t.prop[1] + at[1] } : { x: a.x + t.slot * 0.42, y: a.y - t.slot * 0.42 };
  }

  drawHints(g) {
    const t = this.t, [x, y] = t.prop, q = t.size / 2;
    const breathe = calm ? 0 : Math.sin(S.t / 170) * 5;
    for (const a of this.affs) {
      if (a.act.k === 'up') chalk([[x - q * 0.1, y - q * 0.75], [x + q * 0.1, y - q * 1.15], [x + q * 0.42, y - q * 1.62 - breathe]], 9, C.blue);
      if (a.act.k === 'out') chalk([[x, y - q * 0.9], [x, y - q * 1.55 - breathe]], 9, C.blue);
      if (a.act.k === 'circle') { const pts = []; for (let i = 0; i <= 14; i++) { const v = -2.3 + (i / 14) * 5.1; pts.push([x + Math.cos(v) * q * 1.22, y + Math.sin(v) * q * 1.16]); } chalk(pts, 9, C.green); }
      if (a.act.k === 'rub') { const o = y + q * 0.86; chalk([[x - q * 1.1, o - 16], [x - q * 0.7, o + 14], [x - q * 0.35, o - 14], [x, o + 14], [x + q * 0.35, o - 14], [x + q * 0.75 + breathe, o + 12]], 8, C.red); }
      if (a.act.k === 'hold' && !a.act.jelly) chalk([[x, y + q * 1.6], [x, y + q * 1.16 - breathe]], 8, C.orange);
      if (a.act.k === 'down') chalk([[x - q * 0.95, y - q * 0.2], [x - q * 0.95, y + q * 0.6 + breathe]], 9, C.red);
      if (a.ghost) this.ghostSpot(g, a, breathe);
      if (a.act.k === 'tool' && a.act.fx === 'cut') { const dx = x - a.x, dy = y - a.y, l = Math.hypot(dx, dy); chalk([[x - dx / l * q * 1.35, y - dy / l * q * 1.35], [x + dx / l * q * 1.25, y + dy / l * q * 1.25]], 5, INK, [14, 12], false); }
      if (a.act.k === 'pull-up') { this.outline(g, x, y - q * 0.5, 0.75, 1.55); chalk([[x + q * 0.0, y - q * 0.9], [x, y - q * 1.55 - breathe]], 8, C.blue); }
      if (a.act.k === 'squash') { chalk([[x - q * 0.6, y + q * 0.92], [x - q * 0.6, y + q * 1.5 + breathe]], 8, C.red); this.outline(g, x, y + q * 1.35, 0.32, 0.32); }
      if (a.act.k === 'pull-side') { this.outline(g, x, y, 1.75, 0.95); chalk([[x + q * 0.95, y], [x + q * 1.62 + breathe, y]], 8, C.green); }
      if (a.act.k === 'hold' && a.act.jelly) { this.outline(g, x, y, 1.6, 1.6); for (let i = 0; i < 4; i++) { const v = 0.785 + i * 1.571; chalk([[x + Math.cos(v) * q, y + Math.sin(v) * q], [x + Math.cos(v) * (q * 1.45 + breathe), y + Math.sin(v) * (q * 1.45 + breathe)]], 8, C.orange); } }
    }
  }
  outline(g, x, y, sx, sy) {
    const sp = this.prop.sprite; g.save(); g.globalAlpha = 0.24; g.translate(x, y); g.scale(sx * this.t.size / 200, sy * this.t.size / 200); g.drawImage(sp.shadow, -sp.hw, -sp.hh, sp.hw * 2, sp.hh * 2); g.restore();
  }
  ghostSpot(g, a, breathe) {
    const [x, y] = this.t.prop, r = this.t.slot * 0.52;
    g.save(); g.translate(a.x - x, a.y - y); g.translate(x, y); g.scale(0.85, 0.85); g.translate(-x, -y); this.outline(g, x, y, 1, 1); this.outline(g, x, y, 1, 1); g.restore();
    const pts = []; for (let i = 0; i <= 16; i++) pts.push([a.x + Math.cos(i * 0.393) * r * 1.1, a.y + Math.sin(i * 0.393) * r]);
    chalk(pts, 5, INK, [12, 11], false);
    const s = Math.sign(a.x - x) || 1, up = Math.sign(a.y - y);
    chalk([[x + s * this.t.size * 0.42, y + up * this.t.size * 0.12], [x + s * this.t.size * 0.6, y - 26], [a.x - s * r * 1.15 + breathe, a.y - up * r * 0.5]], 8, C.lilac);
  }
  drawTops(g) {
    if (this.zzz) label('Z z z', this.prop.x + this.t.size * 0.4, this.prop.y - this.t.size * 0.5 - Math.sin(S.t / 300) * 6, 26, { rot: -0.15 });
    for (const a of this.affs) {
      if (a.act.s === 'extra' && a.node.alpha) label('+', a.node.x - this.t.slot * 0.38, a.node.y - this.t.slot * 0.3, 40, { fill: C.sun });
      if (a.tag && S.keys && this.live) { g.save(); g.translate(a.tag.x, a.tag.y); g.rotate(-0.1); g.fillStyle = '#fffdf6'; g.strokeStyle = INK; g.lineWidth = 2.5; g.beginPath(); g.arc(0, 0, 14, 0, 7); g.fill(); g.stroke(); g.fillStyle = INK; g.font = '19px "Londrina Solid", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(a.key, 0, 1); g.restore(); }
    }
  }

  /** Resolves with what the player did: { word, act, told }. */
  ask() {
    this.live = true;
    return new Promise((done) => { this.done = done; });
  }
  did(a) {
    if (!this.live) return;
    this.live = false; this.grab = null; S.slash = [];
    clearTimeout(this.holding);
    if (this.prop.eyes === 'wide') this.prop.eyes = 'look';
    this.done({ word: a.word, act: a.act, aff: a, told: told(a.act, this.name), x: this.prop.x, y: this.prop.y });
  }
  timeout() { this.did({ word: this.waiting, act: ACTS[this.waiting.id] }); }
  async gag(res) { await GAGS[res.act.fx]?.(this, res.aff ?? {}); }
  reset() { drop(...(this.more ?? [])); this.more = []; this.resetProp(); }

  // ---- hands
  has(k) { return this.affs.find((a) => a.act.k === k); }
  near(p, a, f = 1) { return Math.hypot(p.x - a.x, p.y - a.y) < a.size * 0.5 * f; }
  down(p) {
    if (!this.live) return;
    for (const a of this.affs) if (a.act.k === 'tap-at' && this.near(p, a.node, 1.15)) { sfx('click'); return this.did(a); }
    for (const a of this.affs) if (a.act.k === 'tool' && this.near(p, a.node, 1.15)) { this.grab = { tool: a, dx: a.node.x - p.x, dy: a.node.y - p.y, p0: p, path: [p] }; a.node.z = 20; sfx('pop'); tw(a.node, { sx: 1.15, sy: 1.15 }, 90); return; }
    const pt = this.has('tap');
    if (pt && this.near(p, pt.node, 1)) { return this.did(pt); }
    if (this.near(p, this.prop, 1.05)) {
      this.grab = { prop: true, dx: this.prop.x - p.x, dy: this.prop.y - p.y, p0: p, path: [p], turn: 0, revs: 0, dirX: 0, farX: p.x };
      this.prop.eyes = this.zzz ? 'sleep' : 'wide'; this.prop.z = 15; sfx('pop');
      if (!this.jelly) tw(this.prop, { sx: 1.1, sy: 0.92 }, 90);
      const h = this.has('hold');
      if (h) this.holding = setTimeout(() => this.squeeze(h), 260);
      return;
    }
    this.cutting = true; S.slash = [[p.x, p.y]];
  }
  squeeze(h) {
    const gr = this.grab;
    if (!gr?.prop || gr.moved) return;
    if (h.act.jelly) { tw(this.prop, { sx: 1.75, sy: 1.75 }, 750, 'io'); sfx('whoosh'); } else { tw(this.prop, { sx: 1, sy: 1 }, 100); gr.lift = true; tw(this.prop, { y: this.prop.y - this.t.size * 0.16 }, 500, 'io'); this.prop.jolt = 4; }
    this.holding = setTimeout(() => { if (this.grab === gr && !gr.moved) { this.prop.jolt = 0; this.did(h); } }, 640);
  }
  move(p) {
    if (!this.live) return;
    const gr = this.grab;
    if (!gr) {
      if (!this.cutting) return;
      const s = S.slash; s.push([p.x, p.y]); if (s.length > 14) s.shift();
      const cut = this.affs.find((a) => a.act.fx === 'cut');
      if (cut) { let inside = 0; for (let i = 1; i < s.length; i++) { const mx = (s[i][0] + s[i - 1][0]) / 2, my = (s[i][1] + s[i - 1][1]) / 2; if (Math.hypot(mx - this.prop.x, my - this.prop.y) < this.prop.r) inside += Math.hypot(s[i][0] - s[i - 1][0], s[i][1] - s[i - 1][1]); } if (inside > this.prop.r * 0.9) { this.cutting = false; this.did(cut); } }
      return;
    }
    const last = gr.path.at(-1), dx = p.x - last.x, dy = p.y - last.y;
    if (Math.hypot(dx, dy) < 3) return;
    gr.path.push(p); if (gr.path.length > 60) gr.path.shift();
    if (gr.tool) {
      const n = gr.tool.node; n.x = p.x + gr.dx; n.y = p.y + gr.dy; n.rot = Math.max(-0.4, Math.min(0.4, dx * 0.02));
      if (Math.hypot(n.x - this.prop.x, n.y - this.prop.y) < this.prop.r * 0.72 || Math.hypot(p.x - this.prop.x, p.y - this.prop.y) < this.prop.r * 0.5) this.did(gr.tool);
      return;
    }
    const X = p.x - gr.p0.x, Y = p.y - gr.p0.y;
    if (Math.hypot(X, Y) > 16 && !gr.moved) { gr.moved = true; clearTimeout(this.holding); this.prop.jolt = 0; }
    if (this.jelly) { // the victim is rubber
      const h = this.t.size;
      this.prop.sy = Math.max(0.3, Math.min(2.1, 1 - Y / h * (Y < 0 ? 1 : 0.95))) ; this.prop.sx = Math.max(0.4, Math.min(2.2, 1 + Math.abs(X) / h * 1.3 - Math.max(0, -Y) / h * 0.3 - Math.max(0, Y) / h * 0.7));
      return;
    }
    // turning: how far the direction of travel has rotated
    const dir = Math.atan2(dy, dx);
    if (gr.dir !== undefined) { let d = dir - gr.dir; d = Math.atan2(Math.sin(d), Math.cos(d)); if (Math.abs(d) < 2.2) gr.turn += d; }
    gr.dir = dir;
    const sx = Math.sign(dx);
    if (sx && sx !== gr.dirX && Math.abs(p.x - gr.farX) > 16) { gr.revs++; gr.farX = p.x; gr.dirX = sx; } else if (sx === gr.dirX || !gr.dirX) { gr.farX = p.x; gr.dirX ||= sx; }
    this.prop.x = p.x + gr.dx; this.prop.y = p.y + gr.dy;
    const spin = this.has('circle'), rub = this.has('rub');
    this.prop.rot = spin && Math.abs(gr.turn) > 1.2 ? gr.turn : Math.max(-0.5, Math.min(0.5, dx * 0.025));
    if (spin && Math.abs(gr.turn) > 5.2) return this.did(spin);
    if (rub && gr.revs >= 4) return this.did(rub);
  }
  up(p) {
    clearTimeout(this.holding);
    this.cutting = false; S.slash = [];
    const gr = this.grab;
    if (!gr || !this.live) return;
    this.grab = null; this.prop.jolt = 0;
    if (gr.tool) { tw(gr.tool.node, { x: gr.tool.x, y: gr.tool.y, sx: 1, sy: 1, rot: 0 }, 260, 'back'); sfx('boing'); return; }
    const X = p.x - gr.p0.x, Y = p.y - gr.p0.y, dist = Math.hypot(X, Y);
    const q = gr.path.filter((s) => p.t - s.t < 110)[0] ?? gr.path.at(-1), dt = Math.max(16, p.t - q.t);
    const vx = (p.x - q.x) / dt, vy = (p.y - q.y) / dt; // px per ms
    if (dist < 14) { const t = this.has('tap'); if (t) return this.did(t); return this.settle(); }
    if (this.jelly) {
      const h = this.t.size, up = this.has('pull-up'), sq = this.has('squash'), side = this.has('pull-side');
      if (up && -Y > h * 0.28 && -Y > Math.abs(X)) return this.did(up);
      if (sq && Y > h * 0.25 && Y > Math.abs(X)) return this.did(sq);
      if (side && Math.abs(X) > h * 0.25 && Math.abs(X) > Math.abs(Y)) return this.did(side);
      return this.settle();
    }
    // where it would land: forgive hands that let go early
    const cand = this.affs.filter((a) => a.act.k === 'drop').map((a) => {
      const reach = this.t.slot * 0.72;
      let best = Math.min(...[0, 60, 120, 180].map((ms) => Math.hypot(this.prop.x + vx * ms - a.x, this.prop.y + vy * ms - a.y)), Math.hypot(p.x - a.x, p.y - a.y));
      return { a, d: best / reach };
    }).filter((c) => c.d < 1).sort((a, b) => a.d - b.d)[0];
    if (cand) return this.did(cand.a);
    const up = this.has('up') ?? this.has('out'), speed = Math.hypot(vx, vy), dn = this.has('down');
    if (dn && Y > this.t.size * 0.2 && Y > Math.abs(X) * 0.8 && speed < 1.2) return this.did(dn);
    if (up && ((speed > 0.55 && (vy < 0.2 || !dn)) || -Y > this.t.size * 0.62)) return this.did(up);
    if (dn && Y > this.t.size * 0.2) return this.did(dn);
    this.settle();
  }
  settle() {
    if (!this.zzz) this.prop.eyes = 'look';
    this.prop.z = 8;
    tw(this.prop, { x: this.home[0], y: this.home[1], sx: 1, sy: 1, rot: 0 }, 300, 'back'); sfx('boing');
  }

  /** The way a hand does this act, as [x, y, ms] stops: for demonstrations and for the keyboard. */
  route(a) {
    const [x, y] = this.home, q = this.t.size / 2, k = a.act.k;
    if (k === 'drop') return [[x, y, 0], [(x + a.x) / 2, Math.min(y, a.y) - q * 0.3, 260], [a.x, a.y, 260]];
    if (k === 'tool') return [[a.x, a.y, 0], [(x + a.x) / 2, (y + a.y) / 2 - q * 0.4, 240], [x, y, 260]];
    if (k === 'up' || k === 'out') return [[x, y, 0], [x - q * 0.1, y + q * 0.35, 220], [x + q * 0.3, y - q * 1.5, 130]];
    if (k === 'circle') return Array.from({ length: 22 }, (_, i) => [x + Math.sin(i * 0.4) * q * 0.55, y - q * 0.55 + Math.cos(i * 0.4) * q * 0.55 + (i ? 0 : 0), i ? 34 : 0]);
    if (k === 'rub') return Array.from({ length: 10 }, (_, i) => [x + (i % 2 ? 1 : -1) * q * 0.45, y + q * 0.1, i ? 75 : 0]);
    if (k === 'down') return [[x, y, 0], [x, y + q * 0.9, 300], [x, y + q * 0.95, 220]];
    if (k === 'hold') return [[x, y, 0], [x + 1, y, 1100]];
    if (k === 'pull-up') return [[x, y - q * 0.5, 0], [x, y - q * 1.8, 380], [x, y - q * 1.85, 120]];
    if (k === 'squash') return [[x, y - q * 0.5, 0], [x, y + q * 0.7, 380], [x, y + q * 0.75, 120]];
    if (k === 'pull-side') return [[x + q * 0.4, y, 0], [x + q * 1.6, y, 380], [x + q * 1.65, y, 120]];
    if (k === 'tap-at') return [[a.x, a.y, 0], [a.x, a.y, 90]];
    return [[x, y, 0], [x, y, 90]];
  }
  async perform(a) {
    if (!a || !this.live || hand.busy) return;
    if (a.act?.k === 'wait') return this.host.rush();
    await puppet(this.route(a), this);
  }
  key(n) { return this.perform(this.affs[n - 1]); }
  correct(word) { return this.affs.find((a) => a.word.id === word.id); }

  close() {
    this.live = false; clearTimeout(this.holding);
    drop(this.prop, this.box, ...this.affs.flatMap((a) => [a.node, a.node2]).filter(Boolean), ...(this.more ?? []));
    S.paint = S.paint.filter((f) => f !== this.hints); S.over = S.over.filter((f) => f !== this.tops);
    S.input = null; S.slash = []; S.dark = 0; S.held = false;
  }
}

/** Move the paper hand along a route, pressing on whatever is there. */
export async function puppet(route, target, { rest = 160 } = {}) {
  hand.busy = true;
  const [x0, y0] = route[0], size = Math.min(120, S.H * 0.16), h = size * 0.46;
  const a = add(sprite('hand'), { x: x0 + 90, y: y0 + 150, size, z: 60, rot: -0.12, wob: 0 });
  S.look = { x: x0, y: y0 };
  await tw(a, { x: x0 + 6, y: y0 + h }, 240, 'io');
  await wait(rest);
  const now = (x, y) => ({ x, y, t: performance.now() });
  S.held = true; a.sx = a.sy = 0.88;
  target.down(now(x0, y0));
  let [px, py] = [x0, y0];
  for (const [x, y, ms] of route.slice(1)) {
    const n = Math.max(1, Math.round(ms / 24));
    for (let i = 1; i <= n && target.live; i++) {
      await new Promise((r) => setTimeout(r, ms / n));
      const nx = px + (x - px) * (i / n), ny = py + (y - py) * (i / n);
      a.x = nx + 6; a.y = ny + h; S.look = { x: nx, y: ny };
      target.move?.(now(nx, ny));
    }
    px = x; py = y;
  }
  if (target.live) target.up?.(now(px, py));
  a.sx = a.sy = 1; S.held = false; hand.busy = false;
  tw(a, { x: a.x + 120, y: S.H + 160 }, 320, 'in').then(() => drop(a));
}

// ---- gags: (scene, aff) => plays what just happened to the victim
const wobble = async (a, n = 3) => { for (let i = 0; i < n; i++) { await tw(a, { sx: 1.18, sy: 0.84 }, 80); await tw(a, { sx: 0.9, sy: 1.14 }, 80); } await tw(a, { sx: 1, sy: 1 }, 80); };
const into = (s, a, o = {}) => tw(s.prop, { x: a.x, y: a.y, sx: 0.5, sy: 0.5, ...o }, 180, 'in');
const GAGS = {
  async throw(s) {
    const p = s.prop, [bx, by] = s.host.bossAt(); p.eyes = 'wide'; p.z = 55; sfx('whistle');
    tw(p, { rot: p.rot + 9 }, 640, 'lin');
    await tw(p, { x: S.W * 0.55, y: -s.t.size * 0.5, sx: 0.8, sy: 0.8 }, 280, 'out'); // up and out...
    await tw(p, { x: bx + 10, y: by - 10, sx: 0.55, sy: 0.55 }, 330, 'in');            // ...and down on his head
    sfx('bonk'); s.host.bonk(); thump(7); confetti(bx, by, 8); p.eyes = 'dead';
    await tw(p, { x: bx + S.W * 0.2, y: S.H + 160, rot: p.rot + 5 }, 460, 'in');
  },
  async spin(s) { const p = s.prop; p.eyes = 'dizzy'; sfx('whoosh'); await tw(p, { x: s.home[0], y: s.home[1], sx: 1, sy: 1, rot: p.rot + 25 }, 760, 'out'); for (let i = 0; i < 2; i++) { await tw(p, { rot: p.rot + 0.4, x: p.x + 16 }, 120, 'io'); await tw(p, { rot: p.rot - 0.4, x: p.x - 16 }, 120, 'io'); } sfx('burp'); await wait(120); },
  async cut(s, a) { const p = s.prop; if (a.node) { a.node.x = p.x - p.r * 0.5; a.node.y = p.y - p.r * 0.7; a.node.rot = 1.2; await tw(a.node, { y: p.y + p.r * 0.8 }, 200, 'lin'); } sfx('snip'); p.eyes = 'wide'; p.sx = p.sy = 1; await tw(p, { split: 34, y: p.y + 6 }, 240, 'back'); await wait(330); p.eyes = 'look'; S.look = { x: p.x, y: p.y }; await wait(260); },
  async oma(s, a) { sfx('whoosh'); await into(s, a, { y: a.y - s.t.slot * 0.1 }); s.prop.z = 20; sfx('mwah'); a.node.eyes = 'happy'; confetti(a.x, a.y - 30, 14, [C.pink, C.red]); tw(s.prop, { y: a.y + s.t.slot * 0.22, rot: 0.3 }, 200); for (let i = 0; i < 2; i++) { await tw(a.node, { y: a.y - 26 }, 110); await tw(a.node, { y: a.y }, 110, 'in'); } await wait(120); },
  async muizen(s, a) { await into(s, a); s.prop.alpha = 0; sfx('crunch'); a.node.eyes = 'happy'; s.more ??= []; const bits = [-1, 0, 1].map((i) => add(s.prop.sprite, { x: a.x, y: a.y, size: s.t.slot * 0.36, z: 22 })); s.more.push(...bits); await Promise.all(bits.map((b, i) => tw(b, { x: a.x + (i - 1) * s.t.slot * 0.4, y: a.y + s.t.slot * 0.22, rot: i - 1 }, 260, 'back'))); sfx('crunch'); await wobble(a.node, 2); },
  async swallow(s, a) { sfx('whoosh'); await into(s, a, { sx: 0.12, sy: 0.12 }); s.prop.alpha = 0; await tw(a.node, { sx: 1.3, sy: 0.7 }, 90); await tw(a.node, { sx: 0.9, sy: 1.2 }, 90); await tw(a.node, { sx: 1, sy: 1 }, 90); await wait(140); sfx('burp'); a.node.eyes = 'happy'; await wobble(a.node, 1); await wait(140); },
  async out(s) { const p = s.prop; sfx('pop'); p.z = 15; p.eyes = 'happy'; confetti(p.x, p.y, 12); await tw(p, { x: s.t.prop[0], y: s.t.prop[1] - s.t.size * 0.85, sx: 1.15, sy: 1.15, rot: 0.2 }, 220, 'back'); sfx('boing'); tw(s.box, { x: s.box.x + 60, rot: 0.5 }, 260); await tw(p, { rot: -0.2 }, 200); await wait(260); },
  async jump(s, a) { const p = s.prop; p.eyes = 'wide'; await tw(p, { sx: 1.3, sy: 0.6, y: s.home[1] + s.t.size * 0.3 }, 90); for (let i = 0; i < 3; i++) { sfx('boing'); const h = [1.05, 0.7, 0.4][i]; await tw(p, { sx: 0.82, sy: 1.25, y: s.home[1] - s.t.size * h, rot: i % 2 ? -0.3 : 0.3 }, 210, 'out'); await tw(p, { y: s.home[1], sx: 1.25, sy: 0.72, rot: 0 }, 180, 'in'); } await tw(p, { sx: 1, sy: 1 }, 90); },
  async shoot(s) { const p = s.prop; p.eyes = 'wide'; await tw(p, { sx: 1.2, sy: 0.75 }, 80); sfx('whistle'); await tw(p, { x: S.W * 0.7, y: S.H * 0.25, sx: 0.07, sy: 0.07, rot: 12 }, 430, 'out'); sfx('ding'); confetti(S.W * 0.7, S.H * 0.25, 5, [C.white, C.sun], 0.5); p.alpha = 0; await wait(330); },
  async leave(s, a) { const p = s.prop, d = Math.sign(a.x - S.W / 2) || 1; s.more ??= []; const c = add(sprite('koffer'), { x: p.x + d * 30, y: p.y + s.t.size * 0.35, size: s.t.slot * 0.45, z: 16 }); s.more.push(c); sfx('honk'); for (let i = 0; i < 4; i++) { const nx = p.x + (d * S.W * 0.2); tw(c, { x: nx + d * 30, rot: i % 2 ? 0.3 : -0.3 }, 140); await tw(p, { x: nx, y: s.home[1] + (i % 2 ? 0 : -14), rot: i % 2 ? 0.12 : -0.12, sx: 0.9, sy: 0.9 }, 140, 'lin'); sfx('pop'); } },
  async drive(s, a) { const d = Math.sign(a.x - S.W / 2) || 1; a.node.sx = d; await into(s, a, { y: a.y - s.t.slot * 0.34 }); s.prop.eyes = 'happy'; sfx('honk'); await tw(a.node, { x: a.x - d * 30 }, 160); sfx('rasp', 0.8); tw(s.prop, { x: a.x + d * S.W * 0.5 }, 620, 'in'); await tw(a.node, { x: a.x + d * S.W * 0.5 }, 620, 'in'); },
  async back(s, a) { const p = s.prop; await tw(p, { x: a.x, y: a.y, sx: 0.85, sy: 0.85, rot: 0 }, 160, 'back'); sfx('slap'); p.eyes = 'happy'; await wobble(p, 1); await wait(260); },
  async carry(s, a) { const p = s.prop; p.eyes = 'happy'; for (let i = 0; i < 4; i++) { const x = s.home[0] + (i % 2 ? 46 : -46); sfx('pop'); tw(a.node, { x: x - s.t.size * 0.3, y: p.y + s.t.size * 0.5 }, 170, 'io'); tw(a.node2, { x: x + s.t.size * 0.3, y: p.y + s.t.size * 0.5 }, 170, 'io'); await tw(p, { x, rot: i % 2 ? 0.12 : -0.12 }, 170, 'io'); } confetti(p.x, p.y - 40, 6, [C.sky], 0.6); },
  async tickle(s) { const p = s.prop; p.eyes = 'happy'; sfx('giggle'); tw(p, { x: s.home[0], y: s.home[1] }, 120); p.jolt = 7; await wobble(p, 3); p.jolt = 0; },
  async dance(s) { const p = s.prop; p.eyes = 'happy'; for (let i = 0; i < 4; i++) { sfx(i % 2 ? 'pop' : 'boing'); await tw(p, { x: s.home[0] + (i % 2 ? 60 : -60), y: s.home[1] - 24, rot: i % 2 ? 0.45 : -0.45 }, 130); await tw(p, { y: s.home[1] }, 80, 'in'); } await tw(p, { x: s.home[0], rot: 0 }, 100); },
  async bite(s, a) { const p = s.prop; p.eyes = 'wide'; await tw(a.node, { x: s.home[0] + (a.x < s.home[0] ? -1 : 1) * s.t.size * 0.62, y: s.home[1] - 20 }, 200, 'io'); tw(p, { x: s.home[0], y: s.home[1] }, 120); const d = a.x < s.home[0] ? -1 : 1; for (let i = 0; i < 3; i++) { sfx('crunch'); a.node.sy = 0.7; p.sprite = bitten(p.sprite, [[d * (84 - i * 26), -40 + i * 34, 34]]); p.jolt = 8; await tw(a.node, { sy: 1.1, x: a.node.x - d * 12, y: a.node.y + 16 }, 150); p.jolt = 0; } sfx('burp'); a.node.eyes = 'happy'; await wait(200); },
  async dark(s) { sfx('click'); s.prop.x = s.home[0]; s.prop.y = s.home[1]; S.dark = 1; await wait(420); s.prop.eyes = 'wide'; await wait(300); sfx('giggle'); await wait(330); },
  async light(s, a) { sfx('click'); S.dark = 0; sfx('ding'); s.prop.eyes = 'happy'; confetti(a.x, a.y, 12, [C.sun, C.white]); await wobble(s.prop, 1); await wait(250); },
  async zap(s) { const p = s.prop; p.eyes = 'dizzy'; p.jolt = 16; sfx('zap'); const bolts = (g) => { void g; for (let i = 0; i < 5; i++) { const v = i * 1.257 + S.tick * 0.5, pts = [0.55, 0.8, 1.02, 1.3].map((r, j) => [p.x + Math.cos(v + (j % 2) * 0.22) * p.size * r * 0.6, p.y + Math.sin(v + (j % 2) * 0.22) * p.size * r * 0.6]); marker.line(pts, 13, INK); marker.line(pts, 7, C.sun); } }; S.over.push(bolts); await tw(p, { sx: 1.15, sy: 1.15 }, 560, 'lin'); S.over = S.over.filter((f) => f !== bolts); p.jolt = 0; p.eyes = 'wide'; confetti(p.x, p.y, 10, [C.sun, C.white]); await tw(p, { sx: 1, sy: 1 }, 160, 'back'); await wait(160); },
  async write(s, a) { const p = s.prop; for (let i = 0; i < 4; i++) { if (i === 0) sfx('scribble'); await tw(a.node, { x: p.x + (i % 2 ? 1 : -1) * p.r * 0.3 + s.t.slot * 0.35, y: p.y - s.t.slot * 0.3 }, 100, 'lin'); } p.extras.push({ sprite: sprite('snor'), x: 0, y: 26, k: 0.62, rot: -0.05 }); sfx('slap'); p.eyes = 'happy'; await wobble(p, 1); await wait(200); },
  async add(s, a) { const p = s.prop; tw(p, { x: s.home[0] - s.t.size * 0.32 }, 200); await tw(a.node, { x: s.home[0] + s.t.size * 0.34, y: s.home[1], sx: 1.25, sy: 1.25 }, 200, 'back'); sfx('ding'); p.eyes = a.node.eyes = 'happy'; s.more ??= []; const b = add(p.sprite, { x: s.home[0], y: -80, size: s.t.size * 0.5, z: 16 }); s.more.push(b); sfx('boing'); await tw(b, { y: s.home[1] - s.t.size * 0.5 }, 260, 'in'); await wobble(b, 1); },
  async lock(s, a) { const p = s.prop; await tw(a.node, { x: p.x, y: p.y + p.r * 0.3, sx: 1.2, sy: 1.2 }, 140); sfx('click'); sfx('bonk'); p.eyes = 'wide'; for (let i = 0; i < 4; i++) { tw(a.node, { x: p.x + (i % 2 ? 9 : -9) }, 90, 'lin'); await tw(p, { rot: i % 2 ? 0.12 : -0.12 }, 90, 'lin'); } await tw(p, { rot: 0 }, 80); await wait(120); },
  async record(s, a) { const p = s.prop; await tw(a.node, { x: p.x + p.r * 0.95, y: p.y + p.r * 0.3 }, 140); sfx('aah', 0.7); p.eyes = 'happy'; for (let i = 0; i < 4; i++) { await tw(p, { sy: 1.25, sx: 0.88 }, 90); await tw(p, { sy: 0.88, sx: 1.1 }, 90); } await tw(p, { sx: 1, sy: 1 }, 80); },
  async seek(s, a) { const p = s.prop; for (let i = 0; i < 3; i++) await tw(a.node, { x: p.x + [-60, 60, 0][i], y: p.y + [-30, 30, 0][i] }, 170, 'io'); tw(a.node, { sx: 1.7, sy: 1.7 }, 180); await tw(p, { sx: 1.45, sy: 1.45 }, 180, 'back'); p.eyes = 'wide'; sfx('aah', 0.35); await wait(380); },
  async point(s, a) { const p = s.prop; tw(p, { sx: 1, sy: 1 }, 80); if (a.node) { await tw(a.node, { x: p.x + p.r * 1.0, y: p.y + p.r * 0.3, sx: 1.9, sy: 1.9 }, 170, 'back'); await tw(a.node, { x: p.x + p.r * 0.72 }, 80); } sfx('honk'); p.eyes = 'wide'; await tw(p, { sx: 0.86, sy: 1.12 }, 90); await tw(p, { sx: 1, sy: 1 }, 160, 'back'); await wait(330); },
  async swap(s, a) { const p = s.prop; sfx('whoosh'); a.node.z = 16; tw(a.node, { x: s.home[0], y: s.home[1], sx: 1.35, sy: 1.35, rot: 6.28 }, 320, 'io'); await tw(p, { x: a.x, y: a.y, sx: 0.7, sy: 0.7, rot: -6.28 }, 320, 'io'); p.rot = a.node.rot = 0; sfx('honk'); p.eyes = a.node.eyes = 'wide'; S.look = { x: (p.x + a.x) / 2, y: s.home[1] }; await wait(480); },
  async follow(s, a) { const p = s.prop, d = Math.sign(a.x - S.W / 2) || 1; a.node.sx = -d; await tw(p, { x: a.x - d * s.t.slot * 0.85, y: a.y, sx: 0.7, sy: 0.7 }, 200); p.eyes = 'look'; for (let i = 0; i < 5; i++) { sfx(i % 2 ? 'pop' : 'honk'); const go = d * S.W * 0.09; tw(a.node, { x: a.node.x + go, rot: i % 2 ? 0.14 : -0.14 }, 150, 'lin'); await tw(p, { x: p.x + go, rot: i % 2 ? -0.14 : 0.14 }, 150, 'lin'); } },
  async bed(s, a) { const p = s.prop; p.z = 6; await tw(p, { x: a.x, y: a.y - s.t.slot * 0.16, rot: -1.4, sx: 0.62, sy: 0.62 }, 220, 'back'); p.eyes = 'sleep'; sfx('snore'); for (let i = 0; i < 3; i++) { await tw(p, { sy: 0.7 }, 170); await tw(p, { sy: 0.6 }, 170); } },
  async sit(s, a) { const p = s.prop; await tw(p, { x: a.x, y: a.y - s.t.slot * 0.24, sx: 0.62, sy: 0.62, rot: 0 }, 200, 'back'); sfx('rasp', 0.35); p.eyes = 'wide'; await wait(300); p.eyes = 'happy'; await wobble(p, 1); await wait(140); },
  async walk(s, a, steps = 6) { const p = s.prop; await tw(a.node, { x: p.x, y: p.y + p.r * 0.95, sx: 1, sy: 1 }, 180, 'back'); p.eyes = 'happy'; const d = a.x > S.W / 2 ? 1 : -1; if (d < 0) a.node.sx = -1; for (let i = 0; i < steps; i++) { sfx('pop'); const go = d * S.W * 0.11; tw(a.node, { x: a.node.x + go, rot: i % 2 ? 0.25 : -0.25 }, 130, 'lin'); await tw(p, { x: p.x + go, y: s.home[1] - (i % 2 ? 0 : 16), rot: i % 2 ? 0.14 : -0.14 }, 130, 'lin'); } await wait(100); },
  async step(s, a) { await GAGS.walk(s, a, 1); sfx('rasp', 0.3); s.prop.eyes = 'wide'; await tw(s.prop, { rot: 0 }, 100); await wait(420); },
  async home(s, a) { sfx('whoosh'); await into(s, a, { sx: 0.3, sy: 0.3, y: a.y + s.t.slot * 0.15 }); s.prop.alpha = 0; sfx('click'); await wobble(a.node, 1); s.prop.alpha = 1; s.prop.z = 20; s.prop.eyes = 'happy'; s.prop.y = a.y - s.t.slot * 0.2; s.prop.sx = s.prop.sy = 0.1; sfx('ding'); await tw(s.prop, { y: a.y - s.t.slot * 0.62, sx: 0.5, sy: 0.5 }, 220, 'back'); await wait(330); },
  async fall(s, a) { const p = s.prop; p.eyes = 'wide'; await tw(p, { x: a.x, y: a.y - 40, sx: 0.8, sy: 0.8 }, 140); await wait(200); sfx('aah', 1); await tw(p, { y: a.y + 14, sx: 0.04, sy: 0.04, rot: 5 }, 620, 'in'); p.alpha = 0; await wait(260); sfx('splat'); confetti(a.x, a.y, 14, [C.sky, C.blue], 0.8); await wait(180); },
  async cloud(s, a) { const p = s.prop; a.node.z = 16; await tw(p, { x: a.x, y: a.y - s.t.slot * 0.38, sx: 0.6, sy: 0.6, rot: 0 }, 220, 'back'); p.eyes = 'happy'; sfx('ding'); tw(p, { y: a.y - s.t.slot * 0.75 }, 620, 'io'); await tw(a.node, { y: a.y - s.t.slot * 0.36 }, 620, 'io'); },
  async wake(s, a) { const p = s.prop; for (let i = 0; i < 4; i++) { sfx('ding'); await tw(a.node, { x: p.x + (i % 2 ? 12 : -12), y: p.y - p.r * 0.7, rot: i % 2 ? 0.3 : -0.3 }, 80, 'lin'); } s.zzz = false; p.eyes = 'wide'; sfx('aah', 0.6); await tw(p, { y: s.home[1] - 80, sx: 0.85, sy: 1.3 }, 160); await tw(p, { y: s.home[1], sx: 1, sy: 1 }, 160, 'in'); p.jolt = 4; await wait(260); p.jolt = 0; },
  async smash(s, a) { const p = s.prop; await tw(a.node, { x: p.x + p.r * 0.7, y: p.y - p.r, rot: 0.9, sx: 1.4, sy: 1.4 }, 160); await tw(a.node, { x: p.x + p.r * 0.2, y: p.y - p.r * 0.2, rot: -0.7 }, 90, 'in'); sfx('boom'); sfx('crunch'); thump(9); p.eyes = 'dead'; confetti(p.x, p.y, 24, [C.white, C.grey, C.orange]); await tw(p, { split: 60, sy: 0.72, y: p.y + 20 }, 140); await wait(420); },
  async pay(s, a) { const p = s.prop; await tw(a.node, { x: p.x, y: p.y, sx: 0.25, sy: 0.25, rot: 6 }, 220, 'in'); a.node.alpha = 0; sfx('ding'); p.eyes = 'happy'; confetti(p.x, p.y, 16, [C.sun]); await wobble(p, 2); },
  async listen(s, a) { const p = s.prop; await tw(a.node, { x: p.x + p.r * 0.95, y: p.y, sx: 1.4, sy: 1.4 }, 160); await wait(140); p.eyes = 'happy'; await tw(p, { sx: 0.9, sy: 1.1 }, 90); sfx('rasp', 0.6); a.node.jolt = 9; await wait(480); a.node.jolt = 0; },
  async specs(s, a) { const p = s.prop; await tw(a.node, { x: p.x, y: p.y - p.r * 0.12, sx: 1.05, sy: 1.05, rot: 0 }, 180, 'back'); sfx('pop'); a.node.eyes = 'wide'; for (const [x, y] of [[0, S.H / 2], [S.W, S.H / 2], [S.W / 2, S.H]]) { S.look = { x, y }; await wait(200); } sfx('honk'); },
  async laugh(s, a) { const p = s.prop; p.eyes = 'happy'; sfx('giggle'); for (let i = 0; i < 5; i++) { tw(a.node, { x: p.x + (i % 2 ? 40 : -10), y: p.y + 26 }, 90, 'lin'); await tw(p, { sy: i % 2 ? 1.14 : 0.86, sx: i % 2 ? 0.9 : 1.12, rot: i % 2 ? 0.16 : -0.16 }, 100); if (i === 2) sfx('giggle'); } await tw(p, { sx: 1, sy: 1, rot: 1.5, y: p.y + 20 }, 160); await wait(200); },
  async keep(s) { const p = s.prop; sfx('boing'); p.eyes = 'wide'; await tw(p, { rot: 0.07 }, 90); await tw(p, { rot: -0.07 }, 120); await tw(p, { rot: 0 }, 90); sfx('aah', 0.3); await wait(420); },
  async tiny(s) { const p = s.prop; sfx('boing'); await tw(p, { sx: 0.24, sy: 0.24, y: s.home[1] + s.t.size * 0.32 }, 180, 'back'); p.eyes = 'wide'; await wait(240); sfx('pop'); await tw(p, { y: p.y - 22 }, 100); await tw(p, { y: p.y + 22 }, 100, 'in'); await wait(260); },
  async burst(s) { const p = s.prop; p.eyes = 'wide'; await tw(p, { sx: 2.05, sy: 2.05 }, 200); p.jolt = 9; await wait(330); p.jolt = 0; sfx('rasp', 0.9); tw(p, { sx: 0.3, sy: 0.3 }, 620, 'lin'); await tw(p, { x: S.W * 0.2, y: S.H * 0.3, rot: 7 }, 220, 'lin'); await tw(p, { x: S.W * 0.8, y: S.H * 0.35, rot: 14 }, 210, 'lin'); await tw(p, { x: s.home[0], y: s.home[1], rot: 18 }, 200, 'lin'); },
  async web(s) { const p = s.prop; s.more ??= []; p.eyes = 'sleep'; const sp = add(sprite('spin'), { x: p.x + p.r * 0.9, y: -60, size: s.t.slot * 0.5, z: 16 }); s.more.push(sp); const thread = (g) => { void g; marker.line([[sp.x, 0], [sp.x, sp.y]], 3); }; S.paint.push(thread); sfx('snore'); await tw(sp, { y: p.y - p.r * 0.5 }, 460, 'io'); await wait(360); S.paint = S.paint.filter((f) => f !== thread); },
};

// ---- three scenes with their own table
class Special {
  constructor(word, game, host) { this.word = word; this.game = game; this.host = host; this.nodes = []; this.live = false; }
  add(...a) { const n = add(...a); this.nodes.push(n); return n; }
  ask() { this.live = true; return new Promise((done) => { this.done = done; }); }
  did(id, extra = {}) { if (!this.live) return; this.live = false; const w = this.game.byId.get(id); this.done({ word: w, act: ACTS[id], told: told(ACTS[id]), x: S.W / 2, y: S.H * 0.55, ...extra }); }
  correct() { return this.word; }
  gag() { return wait(420); }
  close() { this.live = false; this.off?.(); drop(...this.nodes); S.paint = S.paint.filter((f) => f !== this.pf); S.over = S.over.filter((f) => f !== this.of); S.input = null; S.held = false; }
}

/** Hold to pour. The word says how far. */
export class Fill extends Special {
  open() {
    const { W, H, tall } = S, h = this.h = H * (tall ? 0.36 : 0.46);
    this.x = W * 0.46; this.y = H * 0.62; this.level = 0;
    this.glass = this.add(sprite('glas'), { x: this.x, y: this.y, size: h * 0.77, z: 6 });
    this.jug = this.add(sprite('kan'), { x: this.x + W * (tall ? 0.24 : 0.13), y: this.y - h * 0.62, size: h * 0.55, z: 9 });
    this.pf = () => {
      const g = document.getElementById('stage').getContext('2d'), k = h * 0.77 / 200, top = this.y - 104 * k, bot = this.y + 104 * k, lv = Math.min(1, this.level), yy = bot - (bot - top) * lv, wid = (v) => (50 + 17 * v) * k;
      g.fillStyle = C.orange; g.beginPath(); g.moveTo(this.x - wid(0), bot); g.lineTo(this.x - wid(lv), yy + Math.sin(S.t / 90) * 3); g.lineTo(this.x + wid(lv), yy - Math.sin(S.t / 90) * 3); g.lineTo(this.x + wid(0), bot); g.fill();
      if (this.pouring) { g.fillStyle = C.orange; g.fillRect(this.x + 12, this.jug.y - 10, 15 + Math.random() * 4, yy - this.jug.y + 10); }
      // three cut-out marks beside the glass
      for (const v of [0.22, 0.82, 1]) { const my = bot - (bot - top) * v; marker.line([[this.x - wid(v) - 12, my], [this.x - wid(v) - 46, my]], v === 1 ? 10 : 6, INK); }
    };
    S.paint.push(this.pf); S.input = this;
  }
  down() { if (!this.live) return; this.pouring = true; tw(this.jug, { rot: -0.75 }, 120); sfx('whoosh'); this.off = every((_, dt) => { if (!this.pouring || !this.live) return true; this.level += dt / 1500; if (this.level > 1) { this.host.splash(this.x, this.y - this.h * 0.4); } if (this.level > 1.35) { this.pouring = false; this.up(); return true; } }); }
  up() { this.pouring = false; if (!this.live) return; tw(this.jug, { rot: 0 }, 160); if (this.level < 0.06) { this.level = 0; return; } this.did(this.level < 0.5 ? 'beetje' : this.level < 0.95 ? 'bijna' : 'vol'); }
  timeout() { this.pouring = false; if (this.level > 0.06) return this.up(); this.did('wachten'); }
  async gag(r) { this.glass.eyes = 'look'; if (r.act.s === 'glas') { sfx(r.word.id === 'vol' ? 'burp' : 'pop'); await wobble(this.glass, 1); } await wait(400); }
  async key() { if (hand.busy || !this.live) return; }
  async demo(word) { await pour(this, { beetje: 330, bijna: 1200, vol: 1720 }[word.id]); }
  reset() { this.level = 0; }
}
const pour = (s, ms) => puppet([[s.jug.x, s.jug.y, 0], [s.jug.x, s.jug.y + 2, ms]], s);

/** One red button. The word says when, how often, or whether at all. */
export class Button extends Special {
  open() {
    const { W, H } = S;
    this.x = W / 2; this.y = H * 0.6; this.hits = [];
    this.b = this.add(sprite('knop'), { x: this.x, y: this.y, size: Math.min(W * 0.6, H * 0.46), z: 8 });
    this.of = () => { const n = this.hits.length; for (let i = 0; i < n; i++) label('!', this.x - 60 + i * 34, this.y - this.b.r * 0.95, 34, { fill: C.sun, rot: i % 2 ? 0.2 : -0.2 }); };
    S.over.push(this.of); S.input = this;
  }
  ask() { this.hits = []; return super.ask(); }
  down() {
    if (!this.live) return;
    this.hits.push(this.host.burnt()); sfx('bonk'); thump(3);
    this.b.sy = 0.72; tw(this.b, { sy: 1 }, 180, 'back');
    clearTimeout(this.w);
    if (this.hits.length >= 4) return this.judge();
    this.w = setTimeout(() => this.judge(), 850);
  }
  judge() { if (!this.live) return; const n = this.hits.length, late = this.hits[0] > 0.45, w = this.word.id; this.did(n >= 3 ? 'steeds' : late ? (w === 'binnenkort' ? w : 'straks') : w === 'onmiddellijk' ? w : 'meteen'); }
  timeout() { clearTimeout(this.w); if (this.hits.length) return this.judge(); this.did('nooit'); }
  async gag(r) { if (r.word.id === 'nooit') { sfx('snore'); await tw(this.b, { rot: 0.2 }, 300); return wait(300); } sfx('boom'); confetti(this.x, this.y - 60, 20); await tw(this.b, { y: this.y - 120, rot: 0.6 }, 180); await tw(this.b, { y: this.y, rot: 0 }, 180, 'in'); return wait(240); }
  key() { this.down(); }
  async demo(word) {
    const tap = () => puppet([[this.x, this.y, 0], [this.x, this.y, 60]], this, { rest: 10 });
    if (/meteen|onmid/.test(word.id)) return tap();
    if (/straks|binnen/.test(word.id)) { while (this.host.burnt() < 0.55) await wait(90); return tap(); }
    if (word.id === 'steeds') for (let i = 0; i < 4; i++) await tap();
  }
  reset() { this.hits = []; }
}

/** Four ducks on a rail. The word says how many get it. */
export class Ducks extends Special {
  open() {
    const { W, H, tall } = S, n = 4;
    this.ducks = Array.from({ length: n }, (_, i) => this.add(sprite('eend'), { x: tall ? W * (i % 2 ? 0.72 : 0.28) : W * (0.17 + i * 0.22), y: tall ? H * (i < 2 ? 0.44 : 0.68) : H * 0.6, size: Math.min(W * (tall ? 0.38 : 0.2), H * 0.3), z: 8, tag: String(i + 1), hit: 0 }));
    this.pf = () => { const rows = tall ? [0.44, 0.68] : [0.6]; for (const r of rows) marker.line([[-10, H * r + this.ducks[0].size * 0.5], [W + 10, H * r + this.ducks[0].size * 0.5]], 16, C.brown); };
    S.paint.push(this.pf); S.input = this; this.n = 0;
  }
  down(p) { if (!this.live) return; const d = this.ducks.find((q) => !q.hit && Math.hypot(p.x - q.x, p.y - q.y) < q.r * 1.05); if (d) this.whack(d); }
  whack(d) { d.hit = 1; this.n++; sfx('slap'); sfx('honk'); thump(3); d.eyes = 'dead'; tw(d, { rot: 1.7, y: d.y + d.size * 0.3, sy: 0.7 }, 180, 'back'); clearTimeout(this.w); if (this.n === 4) this.did('allemaal'); else this.w = setTimeout(() => this.judge(), 1500); }
  judge() { if (!this.live) return; if (this.n >= 2) return this.did('paar'); this.did('paar', { one: true, told: { nl: 'Je mepte er maar één.', en: 'You only slapped one.' } }); }
  timeout() { clearTimeout(this.w); if (this.n) this.judge(); else this.did('wachten'); }
  gag() { return wait(480); }
  key(n) { const d = this.ducks[n - 1]; if (this.live && d && !d.hit) this.whack(d); }
  async demo(word) { for (const d of this.ducks.slice(0, word.id === 'paar' ? 2 : 4)) await puppet([[d.x, d.y, 0], [d.x, d.y, 60]], this, { rest: 10 }); }
  reset() { this.n = 0; for (const d of this.ducks) { d.hit = 0; d.eyes = 'look'; } this.close(); this.nodes = []; this.open(); }
}
export const SCENES = { fill: Fill, button: Button, ducks: Ducks };
export { waitWord };
