"""Pick the words of an episode worth learning, each with the sentences it is said in."""

from __future__ import annotations

from collections import Counter, defaultdict
from collections.abc import Iterable
from dataclasses import dataclass, field
from difflib import SequenceMatcher
from typing import Any

from wordfreq import zipf_frequency

from prelexy.captions import Sentence
from prelexy.lexicon import Entry, Lexicon

CONTENT = {"NOUN", "VERB", "ADJ", "ADV"}
# Zipf scale: 7 = "de", 3 = once per million words. Above the ceiling a word is grammar or
# already met on day one; below the floor it is too rare to be worth an adult's minute.
ZIPF_FLOOR, ZIPF_CEILING = 2.4, 6.1
# seconds and words a clip may have to be useful as an example
CLIP_WORDS, CLIP_MS = (4, 16), (1000, 7500)


@dataclass
class Use:
    sentence: int
    start: int
    """Index of the word's first token in the sentence."""
    form: str


@dataclass
class Candidate:
    entry: Entry
    count: int
    zipf: float
    cognate: float
    uses: list[Use] = field(default_factory=list)


def cognate_score(word: str, glosses: list[str]) -> float:
    """0 = looks nothing like the English, 1 = the same word. Compares short glosses only."""
    options = [
        part.strip().removeprefix("to ").removeprefix("a ")
        for gloss in glosses[:3]
        for part in gloss.split("(")[0].replace(";", ",").split(",")
    ]
    return max(
        (SequenceMatcher(None, word, o).ratio() for o in options if o and " " not in o), default=0.0
    )


def analyse(sentences: list[Sentence], nlp: Any, lexicon: Lexicon, language: str) -> list[Candidate]:
    counts: Counter[tuple[str, str]] = Counter()
    uses: dict[tuple[str, str], list[Use]] = defaultdict(list)
    docs = nlp.pipe(s.text for s in sentences)
    for number, (sentence, doc) in enumerate(zip(sentences, docs, strict=True)):
        # character offset of each caption token, to map spaCy tokens back to timings
        offsets, position = {}, 0
        for i, token in enumerate(sentence.tokens):
            for c in range(position, position + len(token.text)):
                offsets[c] = i
            position += len(token.text) + 1
        for word in doc:
            if word.pos_ not in CONTENT or not word.is_alpha:
                continue
            lemma = word.lemma_.lower()
            if word.pos_ == "VERB":
                # "Ik los het op": the verb to learn is "oplossen", not "lossen"
                particle = next((c for c in word.children if c.dep_ == "compound:prt"), None)
                if particle is not None and lexicon.get(particle.text.lower() + lemma, "VERB"):
                    lemma = particle.text.lower() + lemma
            key = (lemma, word.pos_)
            if lexicon.get(*key) is None:
                continue
            counts[key] += 1
            uses[key].append(Use(number, offsets[word.idx], word.text))
    out = []
    for key, count in counts.items():
        entry = lexicon.get(*key)
        zipf = zipf_frequency(key[0], language)
        if entry is None or not ZIPF_FLOOR <= zipf <= ZIPF_CEILING:
            continue
        out.append(
            Candidate(entry, count, zipf, cognate_score(key[0], entry.glosses), uses[key])
        )
    return sorted(out, key=value, reverse=True)


def value(c: Candidate) -> float:
    """Worth of learning a word: common in Dutch, repeated in this episode, not free via English."""
    return c.zipf + min(c.count, 8) * 0.25 - 2.5 * max(0.0, c.cognate - 0.6)


def clip_ok(sentence: Sentence) -> bool:
    return (
        CLIP_WORDS[0] <= len(sentence.tokens) <= CLIP_WORDS[1]
        and CLIP_MS[0] <= sentence.end - sentence.start <= CLIP_MS[1]
    )


def best_uses(candidate: Candidate, sentences: list[Sentence], limit: int = 4) -> list[Use]:
    """Sentences that work as an example clip: complete, short, and not two of the same."""
    seen: set[int] = set()
    good = []
    for use in candidate.uses:
        sentence = sentences[use.sentence]
        if use.sentence not in seen and clip_ok(sentence):
            seen.add(use.sentence)
            good.append(use)
    whole = [u for u in good if sentences[u.sentence].text[0].isupper()]
    return sorted(whole or good, key=lambda u: abs(len(sentences[u.sentence].tokens) - 8))[:limit]


def lookalikes(word: str, others: Iterable[str], limit: int = 6) -> list[str]:
    """Words that are easy to mistake for `word` on the page or by ear."""
    scored = [(SequenceMatcher(None, word, o).ratio(), o) for o in others if o != word]
    return [o for score, o in sorted(scored, reverse=True)[:limit] if score > 0.6]
