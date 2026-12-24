# Engine contract

One engine, many interfaces. The engine decides **which word, when, and what an answer means**. The interface decides **everything the player sees, hears and does**. Interfaces never touch scheduling, storage or audio files directly.

```js
import { open } from './engine/index.js';
const game = await open({ game: 'zender' });        // loads pack, sound, saved memory
if (game.level === null) game.setLevel(n);           // ask once: 0 no Dutch, 1 a bit, 2 some, 3 quite a lot
await game.sound.unlock();                           // inside the first tap or key press
game.begin({ minutes: 5 });
for (let t; (t = game.turn(['choose', 'listen'])); ) {
  if (t.kind === 'meet') { /* teach t.word */ game.met(t.word); }
  else { /* play the question */ game.answer(t.word, correct, { format: t.format, ms }); }
}
```

## Loop

- `begin({ minutes, maxNew = 7 })` plans a sitting: due words first, new words in the time left.
- `turn(formats)` gives the next step or `null` when the sitting is complete.
  `{ kind: 'meet', word }` or `{ kind: 'ask', word, format, options, delay }`. `options` are 4 shuffled words with the right one among them (compare `id`). `delay` (ms): show or say the word alone this long before the options appear, so the player recalls first; a tap skips the wait.
- `formats` are the rungs your interface can play, out of the ladder:
  `choose` (Dutch seen and heard → meaning, easy options), `choose-hard` (options close in meaning), `listen` (heard only → meaning), `gap` (sentence with a hole → the Dutch word), `produce` (meaning → Dutch without options). The engine uses the hardest one you support that the word has earned.
- `met(word)` after teaching. `answer(word, correct, { format, busy, ms, verdict })` after a test: returns `{ correct, verdict, before, after, grew, dueInDays }` (`before`/`after` are strengths 0-4). Set `busy: true` when the player was under time pressure: a miss then doesn't damage the word.
- `answer` also works outside `turn()`: a game may put a whole board of words in play and report each word as it is tested. Keep calling `turn()` for what must be practised, use the others as extras.
- `more(5)` adds new words when the player wants to go on. `payoff(3)` returns today's words that have a podcast clip, to end with.
- `check(word, typed)` → `right`, `article` (right noun, de/het wrong or missing), `near` (typo), `twin` (another word with the same meaning: say so, let them retry) or `wrong`. `check(word, typed, 'en')` for English answers.

## Material

- `options(word, { n, hard })` right answer plus wrong ones, shuffled. `familiar()` words already met, most secure first. `words`, `byId`. `sentence(word)` → `{ kind, nl, en, gap }`; odd items of `gap` are the blanks (a split verb has two).
- `strength(word)` 0 unknown, 1 met, 2 recognised, 3 remembered across days, 4 strong. `chance(word)` 0-1, how likely it is still remembered now. `stats()` → `{ total, met, remembered, strong, due, clips, left }`.
- `setting(name, value?)` small interface settings that persist.

A word:

| Field | |
|---|---|
| `id`, `word`, `pos`, `article` | `NOUN` `VERB` `ADJ` `ADV`; nouns are always shown and said as "de/het + word" |
| `en`, `accept`, `def` | the answer to show, other right answers, a plain definition |
| `clip` | `{ text, form, en, gap }` real podcast line, or null (about 1 in 8) |
| `simple` | `{ nl, form, en, gap }` easy sentence, always there |
| `hook`, `trap`, `literal` | memory aid, warning for English speakers, literal parts ("sun + panel"); may be null |
| `field`, `opposite`, `picture`, `act`, `level` | theme, Dutch opposite, emoji, performable as a gesture, 1-5 |
| `near`, `far`, `alike` | ids: close in meaning, far in meaning, similar in spelling |
| `kin`, `at` | nearest words by meaning `[[id, cosine]]`, 3D position -1..1 from word vectors |
| `clash`, `apart` | ids never to offer as wrong answers against this word; never to introduce together |
| `ipa`, `separable`, `rank` | |

When you build your own wrong answers, never use a word from `clash` or with the same `en`.

## Sound

- `await say(word, kind, { rate, gain, out, duck, alone })`: `kind` is `'word'` (nouns with article), `'simple'` or `'clip'`. Resolves when finished. A new `say` cuts off the previous one unless `alone: false`.
- `await sound.buffer(word, kind)` → `AudioBuffer` (or null) for your own filtering, panning, timing.
- `sound.ctx` the AudioContext, `sound.music` the bus for your music and effects (lowered automatically while Dutch is spoken), `sound.voice`, `sound.master`.

## Rules for every interface (evidence in `docs/research/`)

1. Knowing the word is the move: with great reflexes and no Dutch you score at chance.
2. Ask for recall before showing options. Every answer gets immediate feedback showing the right one.
3. Teach a new word with sound, sentence, meaning and hook. No clock on new words.
4. Nothing irrelevant moves or sounds while the player is recalling. Never cover the word or the voice.
5. After an answer in a busy game, calm the world 1-2 s: word, sound, meaning.
6. A sitting is 3-8 minutes with a real ending: a podcast clip with today's words, then stop.
7. No streaks, coins, leaderboards, guilt. Progress is Dutch now understood.
8. One tap from opening to playing. Works with one thumb and with a keyboard.
