# Local language data

`data/local/` is never committed. To rebuild it for Dutch:

| Folder | Source |
|---|---|
| `wiktionary/dutch.jsonl` | <https://kaikki.org/dictionary/Dutch/> (Wiktionary, CC BY-SA) |
| `vectors/cc.nl.300.vec.gz` | <https://fasttext.cc/docs/en/crawl-vectors.html> (CC BY-SA) |
| `voices/<name>-nl_NL-<name>-medium.onnx` and `.json` | `alex`, `pim`, `ronnie` from <https://huggingface.co/rhasspy/piper-voices> (CC0) |
| `podcast/<id>.*` | `yt-dlp --write-auto-subs --sub-langs nl-orig --sub-format json3 --write-info-json -f "bestaudio[ext=m4a]" -o '%(id)s.%(ext)s' URL` |
| `pack/curated-*.json`, `pack/clashes.json` | written by an agent from `pack/draft.json` (see `docs/DESIGN.md`) |

The parser model: `uv pip install` the `nl_core_news_md` wheel from <https://github.com/explosion/spacy-models/releases>.
