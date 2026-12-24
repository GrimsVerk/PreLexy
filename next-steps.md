# Next steps

Ten playable prototypes are in `web/prototypes/`, one engine in `web/engine/`, the word pack comes from `prelexy build`. To play: `node web/tools/serve.mjs`, then open `/lab/`.

1. **Pick.** Play the ten, keep the few worth growing. Compare words remembered a week later, not minutes played.
2. **One memory.** Each game keeps its own memory now. The chosen games should share one, so a word learned in one counts in all.
3. **More episodes.** The pack holds one episode (378 words, 317 checked clips). Building the next one still needs a hand-checked word list; make that step lighter.
4. **Exact word times.** The lost word in a podcast line is placed by estimate. Get real times from the speech recogniser.
5. **Known gaps.** Nobody has judged the sound effects by ear, and nothing has run on a real phone. Longest sittings: Doe! and Smederij at higher levels (about 10 minutes, 35 screens). Extra compounds in Smederij have no audio and no spaced repetition. Stilstand's figures are small in a low window.
6. **Another language.** Only the word list, the voices and the captions are Dutch; the engine isn't. The jokes in the games are.

The main desktop test size is 1250x480: a full browser window on a 1440p screen at 2x scale.
