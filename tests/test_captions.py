import json
from pathlib import Path

from prelexy.captions import Token, read_tokens, split_sentences


def test_word_timings_come_from_the_caption_offsets(tmp_path: Path) -> None:
    events = [
        {"tStartMs": 1000, "dDurationMs": 2000}
        | {"segs": [{"utf8": "Dat"}, {"utf8": " klopt.", "tOffsetMs": 300}]},
        {"tStartMs": 1900, "dDurationMs": 100, "segs": [{"utf8": "\n"}]},
        {"tStartMs": 2000, "dDurationMs": 1500, "segs": [{"utf8": "Nou"}]},
    ]
    path = tmp_path / "c.json3"
    path.write_text(json.dumps({"events": events}))
    tokens = read_tokens(path)
    assert [(t.text, t.start) for t in tokens] == [("Dat", 1000), ("klopt.", 1300), ("Nou", 2000)]
    assert tokens[0].end == 1300
    assert tokens[1].end <= 2000


def test_sentences_end_at_punctuation_and_long_pauses_without_hesitations() -> None:
    words = [("Ja,", 0), ("eh", 200), ("dat", 400), ("klopt.", 600), ("Maar", 900), ("nu", 5000)]
    tokens = [Token(w, t, t + 150) for w, t in words]
    assert [s.text for s in split_sentences(tokens)] == ["Ja, dat klopt.", "Maar", "nu"]
