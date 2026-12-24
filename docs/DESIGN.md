# Design

PreLexy teaches the words of a podcast you want to understand. Dutch first; any language with a dictionary extract, word vectors and a voice can follow.

```
podcast episode ─► content compiler (Python, prelexy/) ─► pack.json + mp3s
                                                              │
     player ◄─► an interface (web/prototypes/<name>/) ◄─► engine (web/engine/)
```

## Content compiler

| Step | Module | What it does |
|---|---|---|
| Captions | `captions.py` | YouTube captions with a time per word → sentences |
| Dictionary | `lexicon.py` | Wiktionary extract → meanings, de/het, parts of compounds, separable verbs |
| Choice | `words.py` | words worth learning: common in Dutch, repeated in the episode, not free via English; joins split verbs ("los ... op" → *oplossen*) |
| Curation | by an agent | `prelexy draft` writes candidates; an agent picks the meaning used in the clip, repairs caption errors, writes an easy sentence, hook and trap (`curated-*.json`), and lists pairs that would be unfair as each other's wrong option (`clashes.json`) |
| Options | `pack.py`, `vectors.py` | word vectors rank every other word: close ones make hard options, distant ones easy options, too close or clashing ones are never offered |
| Sound | `sound.py` | three Dutch voices for words and easy sentences; the real podcast line cut out per word |
| Check | `check_audio.py` | a speech recogniser listens to every clip; clips that don't say their word are dropped |

`prelexy build EPISODE OUT` makes the pack. Everything it reads and writes lives in `data/local/` and is never committed.

## Engine

`web/engine/README.md` is the contract. The engine picks the next word, the question format and the wrong options, and keeps memory. The interface owns everything the player sees and does. This split is what lets very different games share one learner model.

- `fsrs.js`: memory model (FSRS-6), checked against its reference implementation.
- `session.js`: due words first, new words in the time left, spacing within a sitting, a ladder from easy choices to recall without options. No screen, sound or storage.
- `index.js`: loads the pack, plays sound, stores memory (in the artifact's private per-person storage, and in the browser).

## Why these choices

`docs/research/learning.md` and `docs/research/fun.md` hold the evidence; `docs/DECISIONS.md` the rulings.
