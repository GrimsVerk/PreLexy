import numpy as np

from prelexy.pack import clip_matches, gap, relate, spoken


def row(word: str, en: str, pos: str = "NOUN") -> dict[str, object]:
    return {"id": word, "word": word, "en": en, "accept": [], "pos": pos, "article": None}


def test_gap_blanks_both_halves_of_a_split_verb() -> None:
    text = "Ik los het probleem op."
    assert gap(text, "los ... op") == ["Ik ", "los", " het probleem ", "op", "."]
    assert gap(text, "probleem") == ["Ik los het ", "probleem", " op."]
    assert gap(text, "losse") is None


def test_wrong_options_are_never_defensible() -> None:
    def at(angle: float) -> np.ndarray:
        return np.array([np.cos(angle), np.sin(angle), 0.0], dtype=np.float32)

    rows = [
        row("snappen", "to get", "VERB"),
        row("begrijpen", "to understand", "VERB"),
        row("vatten", "to get", "VERB"),
        row("weten", "to know", "VERB"),
        row("rijden", "to drive", "VERB"),
        row("auto", "car"),
    ]
    angles = {"snappen": 0, "begrijpen": 1.1, "vatten": 1.2, "weten": 1.0, "rijden": 1.5, "auto": 1}
    relate(rows, {w: at(a) for w, a in angles.items()}, [["snappen", "begrijpen"]])
    offered = {*rows[0]["near"], *rows[0]["far"]}  # type: ignore[misc]
    assert offered == {"weten", "rijden"}  # not the judged twin, the same answer, or the noun
    assert rows[1]["clash"] == ["snappen"]


def test_a_clip_must_say_the_word_it_teaches() -> None:
    clip = {"text": "Ja, dat is niet hoe het werkt.", "form": "werkt"}
    assert clip_matches(clip, "Dat is niet hoe het werkt")
    assert not clip_matches(clip, "Ja, dat is niet hoe het moet")
    assert not clip_matches(clip, "Rijs, weg, ik heb het")


def test_nouns_are_spoken_with_their_article() -> None:
    assert spoken({"word": "muur", "article": "de"}) == "de muur"
    assert spoken({"word": "aas", "article": "de/het"}) == "de aas"
    assert spoken({"word": "lopen", "article": None}) == "lopen"
