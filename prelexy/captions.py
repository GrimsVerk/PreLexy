"""YouTube caption file (json3) to sentences with word-level timings."""

from __future__ import annotations

import json
import re
from dataclasses import dataclass
from pathlib import Path

_END = re.compile(r"[.?!][\"')]*$")
_NOISE = re.compile(r"^\[.*\]$")
_FILLERS = {"eh", "ehm", "uh", "uhm", "hm", "hmm", "mm"}
# a pause this long ends a sentence even when the captions forgot the full stop
_MAX_GAP_MS = 1500


@dataclass(frozen=True)
class Token:
    text: str
    start: int
    end: int


@dataclass(frozen=True)
class Sentence:
    tokens: tuple[Token, ...]

    @property
    def text(self) -> str:
        return " ".join(t.text for t in self.tokens)

    @property
    def start(self) -> int:
        return self.tokens[0].start

    @property
    def end(self) -> int:
        return self.tokens[-1].end


def read_tokens(path: Path) -> list[Token]:
    """Words with start and end in milliseconds; a word ends where the next one starts."""
    timed: list[tuple[str, int, int]] = []
    for event in json.loads(path.read_text(encoding="utf-8"))["events"]:
        base = event.get("tStartMs", 0)
        limit = base + event.get("dDurationMs", 0)
        for seg in event.get("segs", []):
            for word in seg["utf8"].split():
                timed.append((word, base + seg.get("tOffsetMs", 0), limit))
    tokens = []
    for i, (word, start, limit) in enumerate(timed):
        following = timed[i + 1][1] if i + 1 < len(timed) else limit
        # 900 ms: long enough for any spoken word, so pauses don't count as speech
        end = min(following, limit, start + 900) if following > start else start + 250
        tokens.append(Token(word, start, max(end, start + 80)))
    return tokens


def split_sentences(tokens: list[Token]) -> list[Sentence]:
    """Split on end punctuation and long pauses; hesitations and [sounds] are dropped."""
    sentences: list[Sentence] = []
    current: list[Token] = []

    def flush() -> None:
        if current:
            sentences.append(Sentence(tuple(current)))
            current.clear()

    for token in tokens:
        if current and token.start - current[-1].end > _MAX_GAP_MS:
            flush()
        bare = token.text.strip(".,?!").lower()
        if _NOISE.match(token.text) or bare in _FILLERS:
            if _END.search(token.text):
                flush()
            continue
        current.append(token)
        if _END.search(token.text):
            flush()
    flush()
    return sentences
