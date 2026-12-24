import json

from prelexy.lexicon import Lexicon, parse

NOUN = {
    "word": "zonnepaneel",
    "pos": "noun",
    "head_templates": [{"name": "nl-noun", "args": {"1": "n"}}],
    "etymology_templates": [
        {"name": "compound", "args": {"1": "nl", "2": "zon", "3": "-e-", "4": "paneel"}}
    ],
    "senses": [
        {"glosses": ["solar panel"]},
        {"glosses": ["old thing"], "tags": ["obsolete"]},
    ],
}
VERB = {
    "word": "oplossen",
    "pos": "verb",
    "categories": ["Dutch separable verbs"],
    "senses": [{"glosses": ["to solve"]}],
}
FORM = {
    "word": "loopt",
    "pos": "verb",
    "senses": [{"glosses": ["inflection of lopen"], "tags": ["form-of"]}],
}


def test_entries_keep_article_parts_and_current_senses_only() -> None:
    lexicon = Lexicon(parse(json.dumps(e) for e in (NOUN, VERB, FORM)))
    panel = lexicon.get("zonnepaneel", "NOUN")
    assert panel is not None
    assert (panel.article, panel.parts) == ("het", ["zon", "-e-", "paneel"])
    assert panel.glosses == ["solar panel"]
    solve = lexicon.get("oplossen", "VERB")
    assert solve is not None and solve.separable
    assert lexicon.get("loopt", "VERB") is None
