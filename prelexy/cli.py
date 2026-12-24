"""`prelexy draft` lists an episode's words; `prelexy build` makes the pack after curation."""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

import click

from prelexy import captions, pack, sound, vectors, words
from prelexy.lexicon import Lexicon

DATA = Path("data/local")
VOICES = ("pim", "ronnie", "alex")


def _sentences(episode: str) -> list[captions.Sentence]:
    path = DATA / "podcast" / f"{episode}.nl-orig.json3"
    return captions.split_sentences(captions.read_tokens(path))


def _curated() -> list[pack.Row]:
    rows: list[pack.Row] = []
    for path in sorted((DATA / "pack").glob("curated-*.json")):
        rows += json.loads(path.read_text("utf-8"))
    seen: set[str] = set()
    unique = []
    for row in rows:
        if row["word"] not in seen:
            seen.add(row["word"])
            unique.append(row)
    return unique


@click.group()
def main() -> None:
    """Turn a podcast episode into a pack of learnable Dutch words."""


@main.command()
@click.argument("episode")
@click.option("--limit", default=550, help="How many words to list.")
def draft(episode: str, limit: int) -> None:
    """Write data/local/pack/draft.json: words worth learning, with candidate clips to curate."""
    import spacy

    said = _sentences(episode)
    lexicon = Lexicon.load(DATA / "wiktionary/dutch.jsonl")
    found = words.analyse(said, spacy.load("nl_core_news_md"), lexicon, "nl")
    rows: list[dict[str, Any]] = []
    taken: set[str] = set()
    for c in found:
        uses = words.best_uses(c, said)
        if not uses or len(rows) >= limit:
            continue
        e = c.entry
        key = e.word if e.word not in taken else f"{e.word}_{e.pos.lower()}"
        taken.add(key)
        clips = [{"n": u.sentence, "form": u.form, "text": said[u.sentence].text} for u in uses]
        rows.append(
            {"id": key, "word": e.word, "pos": e.pos, "article": e.article, "parts": e.parts}
            | {"separable": e.separable, "zipf": c.zipf, "count": c.count}
            | {"cognate": round(c.cognate, 2), "dictionary": e.glosses[:6], "clips": clips}
        )
    out = DATA / "pack/draft.json"
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(rows, ensure_ascii=False, indent=1), "utf-8")
    click.echo(f"{len(rows)} words in {out}")


@main.command()
@click.argument("episode")
@click.argument("out", type=click.Path(path_type=Path))
def build(episode: str, out: Path) -> None:
    """Make OUT/pack.json, words.mp3, simple.mp3 and clips.mp3 from the curated words."""
    said = _sentences(episode)
    lexicon = Lexicon.load(DATA / "wiktionary/dutch.jsonl")
    counts = {
        r["id"]: r for p in (DATA / "pack").glob("draft*.json") for r in json.loads(p.read_text())
    }
    rows = _curated()
    for row in rows:
        source = counts.get(row["id"], {})
        entry = lexicon.get(row["word"], row["pos"])
        row["ipa"] = entry.ipa if entry else source.get("ipa")
        row["zipf"], row["count"] = source.get("zipf", 4), source.get("count", 1)
        row["separable"] = bool(source.get("separable")) and row["pos"] == "VERB"
        pack.sentences_of(row, said)
    rows.sort(key=lambda r: -(r["zipf"] + 0.25 * min(r["count"], 8)))
    known = vectors.load(DATA / "vectors/cc.nl.300.vec.gz", (r["word"] for r in rows))
    judged = DATA / "pack/clashes.json"
    pack.relate(rows, known, json.loads(judged.read_text()) if judged.exists() else [])

    work = DATA / "pack/audio"
    out.mkdir(parents=True, exist_ok=True)
    audio: dict[str, list[tuple[int, int]]] = {}
    for kind, lines in (
        ("words", [pack.spoken(r) for r in rows]),
        ("simple", [r["simple"]["nl"] for r in rows]),
    ):
        files: list[Path] = [Path()] * len(rows)
        for v, voice in enumerate(VOICES):  # several voices: better for recognising real speech
            mine = [i for i in range(len(rows)) if (i + (kind == "simple")) % len(VOICES) == v]
            model = DATA / "voices" / f"{voice}-nl_NL-{voice}-medium.onnx"
            made = sound.speak([lines[i] for i in mine], model, work / kind / voice)
            for i, file in zip(mine, made, strict=True):
                files[i] = file
        audio[kind] = sound.bundle(files, out / f"{kind}.mp3")
    source_audio = next((DATA / "podcast").glob(f"{episode}.m4a"))
    verdicts = DATA / "pack/clip-check.json"
    heard: dict[str, str] = json.loads(verdicts.read_text()) if verdicts.exists() else {}
    clips = []
    (work / "clips").mkdir(parents=True, exist_ok=True)
    for row in rows:
        clip = row["clip"]
        if clip and row["id"] in heard and not pack.clip_matches(clip, heard[row["id"]]):
            clip = row["clip"] = None
        if clip:
            path = work / "clips" / f"{row['id']}.mp3"
            start, end = clip.pop("at")
            clips.append((row, sound.cut(source_audio, start, end, path)))
    spans = sound.bundle([p for _, p in clips], out / "clips.mp3")
    for (row, _), span in zip(clips, spans, strict=True):
        row["clip"]["audio"] = span
    for rank, row in enumerate(rows):
        row["rank"] = rank
        row["audio"] = audio["words"][rank]
        row["simple"]["audio"] = audio["simple"][rank]
        for extra in ("zipf", "count"):
            row.pop(extra)
        if row["clip"]:
            row["clip"].pop("n")
    info = json.loads((DATA / "podcast" / f"{episode}.info.json").read_text("utf-8"))
    meta = {"language": "nl", "title": info["title"], "source": info["webpage_url"]}
    text = json.dumps({"meta": meta, "words": rows}, ensure_ascii=False, separators=(",", ":"))
    (out / "pack.json").write_text(text, "utf-8")
    click.echo(f"{len(rows)} words, {len(clips)} podcast clips in {out}")
