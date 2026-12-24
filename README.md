# PreLexy

Learn Dutch from the podcast you want to understand. PreLexy takes an episode, picks the words worth knowing, and turns them into a game: with real clips of the speakers, Dutch voices, and wrong answers that are close enough to make you think.

One learning engine, ten very different games to play it with, in [`web/prototypes/`](web/prototypes/).

## Play

The games run in a browser. They need a word pack, which is not in this repo because podcast audio belongs to its makers. Build one, then:

```bash
npm install && npm run serve      # then open http://127.0.0.1:8900/<game>/
```

## Build a pack

Needs [uv](https://docs.astral.sh/uv/), ffmpeg and yt-dlp, and the downloads in [`data/README.md`](data/README.md).

```bash
uv sync
uv run prelexy draft EPISODE_ID                       # candidate words, to be curated
uv run prelexy build EPISODE_ID data/local/pack/out   # pack.json and sound
```

## How it works

- [`docs/DESIGN.md`](docs/DESIGN.md): the parts and how they fit
- [`docs/research/`](docs/research/): what helps people learn words, and what makes small games fun
- [`web/engine/README.md`](web/engine/README.md): build your own interface on the engine

The first version, a terminal game for learning rare English words, lives on in the [`legacy`](https://github.com/GrimsVerk/PreLexy/tree/legacy) branch.

## Develop

```bash
uv run ruff check . && uv run ruff format --check . && uv run mypy && uv run pytest && npm test
```

## License

MIT, see [LICENSE](LICENSE).
