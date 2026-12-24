import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { test } from 'node:test';
import { DAY, intervalDays, recallChance, review } from '../fsrs.js';
import { LADDER, Session } from '../session.js';

// The same review histories through the reference implementation (pip package `fsrs`).
const REFERENCE = `
import json, datetime as dt
from fsrs import Scheduler, Card, Rating
out = []
for history in ([(0,1),(1,1),(4,1),(12,0),(1,1),(3,1)], [(0,0),(1,1),(2,0),(1,0),(5,1)], [(0,1),(0.01,0),(0.01,1),(3,1)]):
    s, c, t = Scheduler(enable_fuzzing=False), Card(), dt.datetime(2026,1,1,tzinfo=dt.timezone.utc)
    row = []
    for days, ok in history:
        t += dt.timedelta(days=days)
        c, _ = s.review_card(c, Rating.Good if ok else Rating.Again, t)
        row.append([days, ok, c.stability, c.difficulty])
    out.append(row)
print(json.dumps(out))`;

test('memory model agrees with the reference FSRS package', (t) => {
  let rows;
  try {
    rows = JSON.parse(execFileSync('uv', ['run', '-q', '--no-project', '-p', '3.13', '--with', 'fsrs==6.*', 'python', '-c', REFERENCE], { encoding: 'utf8' }));
  } catch { return t.skip('reference package not available'); }
  for (const row of rows) {
    let m = null;
    for (const [days, ok, s, d] of row) {
      m = review(m, Boolean(ok), days);
      assert.ok(Math.abs(m.s - s) < 1e-6 * Math.max(1, s) && Math.abs(m.d - d) < 1e-6, `${JSON.stringify(m)} vs ${s}, ${d}`);
    }
  }
});

test('the interval is where the chance of remembering reaches 90%', () => {
  for (const s of [5, 20, 100]) assert.ok(Math.abs(recallChance(s, intervalDays(s)) - 0.9) < 0.01);
});

const word = (i, extra = {}) => ({
  id: `w${i}`, word: `woord${String.fromCharCode(97 + (i % 26))}${i}`, en: `thing ${i}`, pos: 'NOUN', article: 'de', accept: [],
  level: 1 + (i % 4), rank: i, near: [1, 2, 3, 4, 5].map((k) => `w${(i + k) % 60}`), far: [11, 12, 13, 14, 15].map((k) => `w${(i + k) % 60}`),
  apart: [], clash: [], clip: { text: 'x', gap: ['a ', 'x', ''], en: 'y' }, simple: { nl: 'z', gap: null }, ...extra,
});

function setup(extra) {
  const clock = { t: Date.UTC(2026, 0, 1, 12) };
  let seed = 7;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const log = [];
  const s = new Session(Array.from({ length: 60 }, (_, i) => word(i, extra?.(i))), {}, { now: () => clock.t, random, save() {}, log: (e) => log.push(e) });
  return { s, clock, log };
}

function play(s, clock, skill, formats) {
  const seen = [];
  for (let turn; (turn = s.turn(formats)); ) {
    seen.push(turn);
    assert.ok(seen.length < 400, 'a sitting must end');
    clock.t += 9000;
    if (turn.kind === 'meet') s.met(turn.word);
    else s.answer(turn.word, skill(turn), { format: turn.format });
  }
  return seen;
}

test('a beginner meets new words, recalls each twice, and is done', () => {
  const { s, clock } = setup();
  s.setLevel(0);
  s.begin();
  const turns = play(s, clock, () => true);
  assert.equal(turns.filter((t) => t.kind === 'meet').length, 7);
  assert.equal(turns.length, 21);
  for (let i = 1; i < turns.length - 1; i++) assert.notEqual(turns[i].word.id, turns[i - 1].word.id);
  assert.equal(s.stats().remembered, 7);
});

test('a word is met before it is asked, and options hold one right answer', () => {
  const { s, clock } = setup();
  s.setLevel(0);
  s.begin();
  const met = new Set();
  for (const t of play(s, clock, () => false)) {
    if (t.kind === 'meet') met.add(t.word.id);
    else {
      assert.ok(met.has(t.word.id));
      assert.equal(t.options.length, 4);
      assert.equal(t.options.filter((o) => o.id === t.word.id).length, 1);
      assert.equal(new Set(t.options.map((o) => o.en)).size, 4);
    }
  }
});

test('prior knowledge is confirmed by reviews, not taught again', () => {
  const { s, clock } = setup();
  s.setLevel(2);
  s.begin();
  const turns = play(s, clock, (t) => t.word.level === 1);
  assert.ok(turns.some((t) => t.kind === 'ask' && t.word.level === 1));
  assert.ok(turns.filter((t) => t.kind === 'meet').every((t) => t.word.level > 2));
  const sure = s.words.find((w) => s.today.right.has(w.id) && w.level === 1);
  assert.ok(s.states[sure.id].due - clock.t > 5 * DAY);
});

test('over weeks a word climbs the ladder, spaces out and becomes strong', () => {
  const { s, clock } = setup();
  s.setLevel(0);
  const used = new Set();
  for (let day = 0; day < 80; day++) {
    s.begin({ maxNew: day < 3 ? 7 : 0 });
    if (day >= 3) s.fresh = [];
    for (const t of play(s, clock, () => true)) if (t.format) used.add(t.format);
    clock.t += DAY;
  }
  assert.deepEqual([...used].sort(), [...LADDER].sort());
  assert.ok(s.stats().strong >= 15, JSON.stringify(s.stats()));
  const gaps = s.familiar().slice(0, 15).map((w) => (s.states[w.id].due - s.states[w.id].last) / DAY);
  assert.ok(Math.min(...gaps) > 10, String(gaps));
});

test('a miss in a busy game brings the word back but does not lower its memory', () => {
  const { s, clock } = setup();
  s.setLevel(1);
  s.begin();
  const w = s.familiar()[0];
  s.answer(w, true, { format: 'choose' });
  clock.t += 5 * DAY;
  s.begin();
  const before = s.states[w.id].s;
  s.answer(w, false, { busy: true });
  assert.equal(s.states[w.id].s, before);
  assert.ok(s.lap.some((l) => l.id === w.id));
  s.answer(w, false, {});
  assert.ok(s.states[w.id].s < before);
});

test('typed answers: article, typo, twin and wrong are told apart', () => {
  const { s } = setup((i) => ({ 0: { word: 'muur', article: 'de' }, 1: { word: 'duur', article: null, pos: 'ADJ' }, 2: { word: 'vermogen', article: 'het' }, 3: { word: 'snappen', article: null, clash: ['w4'], en: 'to get', accept: ['to understand'] }, 4: { word: 'begrijpen', article: null, clash: ['w3'] } })[i]);
  const [muur, , vermogen, snappen] = s.words;
  const nl = (w, t) => s.check(w, t);
  assert.equal(nl(muur, 'De muur'), 'right');
  assert.equal(nl(muur, 'het muur'), 'article');
  assert.equal(nl(muur, 'muur'), 'article');
  assert.equal(nl(muur, 'duur'), 'wrong');
  assert.equal(nl(vermogen, 'het vermogn'), 'near');
  assert.equal(nl(snappen, 'begrijpen'), 'twin');
  assert.equal(nl(snappen, ''), 'wrong');
  assert.equal(s.check(snappen, 'understand', 'en'), 'right');
});
