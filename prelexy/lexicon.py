"""Bilingual dictionary from a kaikki.org Wiktionary extract (one JSON entry per line)."""

from __future__ import annotations

import json
import re
from collections.abc import Iterable, Iterator
from dataclasses import asdict, dataclass, field
from pathlib import Path
from typing import Any

POS = {"noun": "NOUN", "verb": "VERB", "adj": "ADJ", "adv": "ADV"}
_SKIP_TAGS = {
    "form-of",
    "alt-of",
    "obsolete",
    "archaic",
    "dated",
    "rare",
    "historical",
    "dialectal",
}
_ARTICLE = {"m": "de", "f": "de", "c": "de", "n": "het"}
_COMPOUND = {"compound", "com", "com+", "af", "affix"}


@dataclass
class Entry:
    word: str
    pos: str
    glosses: list[str]
    article: str | None = None
    ipa: str | None = None
    parts: list[str] = field(default_factory=list)
    separable: bool = False


def _glosses(raw: dict[str, Any]) -> list[str]:
    out: list[str] = []
    for sense in raw.get("senses", []):
        if _SKIP_TAGS & set(sense.get("tags", [])) or not sense.get("glosses"):
            continue
        gloss = sense["glosses"][-1].strip().rstrip(".")
        if gloss and gloss not in out:
            out.append(gloss)
    return out


def _article(raw: dict[str, Any]) -> str | None:
    for template in raw.get("head_templates", []):
        if template.get("name") == "nl-noun":
            args = template.get("args", {})
            articles = {_ARTICLE.get(str(args.get(k, ""))[:1]) for k in ("1", "g2")} - {None}
            if len(articles) == 1:
                return articles.pop()
            return "de/het" if articles else None
    return None


def _parts(raw: dict[str, Any]) -> list[str]:
    for template in raw.get("etymology_templates", []):
        if template.get("name") in _COMPOUND:
            args = template.get("args", {})
            keys = sorted((k for k in args if k.isdigit() and k != "1"), key=int)
            parts = [re.sub(r"<.*?>", "", str(args[k])) for k in keys]
            return [p for p in parts if p]
    return []


def parse(lines: Iterable[str]) -> Iterator[Entry]:
    for line in lines:
        raw = json.loads(line)
        pos = POS.get(raw.get("pos", ""))
        if pos is None or not (glosses := _glosses(raw)):
            continue
        ipa = next((s["ipa"] for s in raw.get("sounds", []) if "ipa" in s), None)
        categories = {
            c.get("name", "") if isinstance(c, dict) else c for c in raw.get("categories", [])
        }
        for sense in raw.get("senses", []):
            categories |= {c.get("name", "") for c in sense.get("categories", [])}
        yield Entry(
            word=raw["word"],
            pos=pos,
            glosses=glosses,
            article=_article(raw) if pos == "NOUN" else None,
            ipa=ipa,
            parts=_parts(raw),
            separable=any("separable verbs" in c and "insep" not in c for c in categories),
        )


class Lexicon:
    def __init__(self, entries: Iterable[Entry]) -> None:
        self._by_key: dict[tuple[str, str], Entry] = {}
        for entry in entries:
            # the first entry for a word is Wiktionary's main one; later etymologies only add senses
            known = self._by_key.setdefault((entry.word, entry.pos), entry)
            if known is not entry:
                known.glosses += [g for g in entry.glosses if g not in known.glosses]

    def get(self, word: str, pos: str) -> Entry | None:
        return self._by_key.get((word, pos))

    def __iter__(self) -> Iterator[Entry]:
        return iter(self._by_key.values())

    @classmethod
    def load(cls, extract: Path) -> Lexicon:
        """Read the extract, keeping a small cache beside it (parsing takes a while)."""
        cache = extract.with_suffix(".cache.json")
        if cache.exists() and cache.stat().st_mtime > extract.stat().st_mtime:
            return cls(Entry(**e) for e in json.loads(cache.read_text(encoding="utf-8")))
        with extract.open(encoding="utf-8") as lines:
            entries = list(parse(lines))
        cache.write_text(json.dumps([asdict(e) for e in entries], ensure_ascii=False), "utf-8")
        return cls(entries)
