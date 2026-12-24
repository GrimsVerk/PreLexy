"""Combine curated words, word vectors and timings into the pack every interface plays from."""

from __future__ import annotations

import re
from collections.abc import Mapping
from difflib import SequenceMatcher
from typing import Any

import numpy as np

from prelexy.captions import Sentence
from prelexy.vectors import Vector, layout, matrix

Row = dict[str, Any]
# Cosine between Dutch words. Above the ceiling two meanings are too close for one to be
# "wrong". Below it, the closest words make hard options and the most distant half easy ones.
CEILING = 0.62
# words this close (or spelled this alike) are never introduced in the same sitting
APART_VECTOR, APART_SPELLING = 0.5, 0.75


def _answers(row: Row) -> set[str]:
    return {re.sub(r"^(to|a|an|the) ", "", a.lower()) for a in [row["en"], *row["accept"]]}


def _comparable(a: Row, b: Row) -> bool:
    """An option gives itself away when it is the only verb, or nearly the same answer."""
    return a["pos"] == b["pos"] and not _answers(a) & _answers(b)


def relate(rows: list[Row], vectors: Mapping[str, Vector], clashes: list[list[str]]) -> None:
    """Add to each word: near and far distractors, look-alikes, words to keep apart, a position.

    `clashes` are pairs a person judged interchangeable; vectors alone can't tell those.
    """
    clash: dict[str, set[str]] = {r["id"]: set() for r in rows}
    for a, b in clashes:
        if a in clash and b in clash:
            clash[a].add(b)
            clash[b].add(a)
    words = [r["word"] for r in rows]
    cosines = matrix(words, vectors)
    points = layout(words, vectors)
    for i, row in enumerate(rows):
        order = [j for j in np.argsort(-cosines[i]) if j != i]
        row["clash"] = sorted(clash[row["id"]])
        fits = [
            j for j in order if _comparable(row, rows[j]) and rows[j]["id"] not in clash[row["id"]]
        ]
        close = [j for j in fits if cosines[i][j] < CEILING][:10]
        row["near"] = [rows[j]["id"] for j in close]
        distant = [j for j in fits[len(fits) // 2 :] if j not in close]
        # an even spread, so easy options are not always the same few outliers
        row["far"] = [rows[j]["id"] for j in distant[:: max(1, len(distant) // 14)]][:14]
        spelling = [(SequenceMatcher(None, words[i], w).ratio(), j) for j, w in enumerate(words)]
        alike = sorted(((s, j) for s, j in spelling if j != i and s > 0.6), reverse=True)
        row["alike"] = [rows[j]["id"] for _, j in alike[:6]]
        row["apart"] = [
            rows[j]["id"]
            for s, j in spelling
            if j != i and (cosines[i][j] > APART_VECTOR or s > APART_SPELLING)
        ]
        row["kin"] = [[rows[j]["id"], round(float(cosines[i][j]), 2)] for j in order[:8]]
        row["at"] = [round(float(v), 3) for v in points[i]]


def gap(text: str, form: str) -> list[str] | None:
    """Split around the spoken form: odd items are the blanks. "los ... op" gives two blanks."""
    parts, position = [], 0
    for piece in re.split(r"\s*(?:\.\.\.|…)\s*", form):
        found = re.compile(rf"(?<!\w){re.escape(piece)}(?!\w)", re.IGNORECASE).search(
            text, position
        )
        if found is None:
            return None
        parts += [text[position : found.start()], found.group()]
        position = found.end()
    return [*parts, text[position:]]


def spoken(row: Row) -> str:
    """How the word is said on its own: nouns always with their article."""
    article = (row["article"] or "").split("/")[0]
    return f"{article} {row['word']}".strip()


def sentences_of(row: Row, sentences: list[Sentence]) -> None:
    """Attach gap versions, and drop a clip whose word cannot be found in it."""
    row["simple"]["gap"] = gap(row["simple"]["nl"], row["simple"]["form"])
    if clip := row["clip"]:
        clip["gap"] = gap(clip["text"], clip["form"])
        if clip["gap"] is None:
            row["clip"] = None
            return
        sentence = sentences[clip["n"]]
        clip["at"] = [sentence.start, sentence.end]


def clip_matches(clip: Row, heard: str) -> bool:
    """Does the cut audio say what the caption claims, and is the word itself audible in it?

    Compares letters only, so spacing and punctuation don't matter.
    """
    said, expected = _letters(heard), _letters(clip["text"])
    pieces = [_letters(p) for p in clip["form"].split("...")]
    return all(p in said for p in pieces) and SequenceMatcher(None, expected, said).ratio() >= 0.62


def _letters(text: str) -> str:
    return re.sub(r"[^a-z0-9]", "", text.lower())
