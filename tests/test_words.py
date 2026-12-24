from types import SimpleNamespace

from prelexy.captions import Sentence, Token
from prelexy.lexicon import Entry, Lexicon
from prelexy.words import analyse, cognate_score


class FakeNlp:
    """Tags "Ik los het probleem op": the verb's particle hangs from the verb."""

    def pipe(self, texts: list[str]) -> list[list[SimpleNamespace]]:
        def word(text: str, idx: int, pos: str, lemma: str, dep: str = "") -> SimpleNamespace:
            return SimpleNamespace(
                text=text, idx=idx, pos_=pos, lemma_=lemma, dep_=dep, is_alpha=True, children=[]
            )

        docs = []
        for _ in texts:
            particle = word("op", 21, "ADP", "op", "compound:prt")
            verb = word("los", 3, "VERB", "lossen")
            verb.children = [particle]
            noun = word("probleem", 11, "NOUN", "probleem")
            docs.append([word("Ik", 0, "PRON", "ik"), verb, noun, particle])
        return docs


def test_a_split_verb_is_learned_as_one_word() -> None:
    texts = ["Ik", "los", "het", "probleem", "op."]
    sentence = Sentence(tuple(Token(t, i * 300, i * 300 + 250) for i, t in enumerate(texts)))
    lexicon = Lexicon(
        [
            Entry("lossen", "VERB", ["to unload"]),
            Entry("oplossen", "VERB", ["to solve"]),
            Entry("probleem", "NOUN", ["problem"]),
        ]
    )
    found = analyse([sentence], FakeNlp(), lexicon, "nl")
    assert {c.entry.word for c in found} == {"oplossen", "probleem"}
    solve = next(c for c in found if c.entry.word == "oplossen")
    assert solve.uses[0].form == "los"
    assert solve.uses[0].start == 1


def test_words_english_gives_away_score_as_cognates() -> None:
    assert cognate_score("probleem", ["problem"]) > 0.8
    assert cognate_score("eigenlijk", ["actually, really"]) < 0.5
