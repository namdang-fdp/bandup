import json
from importlib.resources import files
from pathlib import Path

import pytest

from bandup_ai.pronunciation import ipa, ipa_symbol, sounds


def written(*words: str) -> list[str | None]:
    return [ipa(found) if found else None for found in sounds(words)]


def test_the_sample_of_the_contract() -> None:
    sample = json.loads((Path(__file__).parent / "contract/clip-preparations.json").read_text())
    first, second = sample["input"]["sentences"], sample["result"]["sentences"]
    assert written(*first[0]["words"]) == second[0]["ipa"]
    assert written(*first[1]["words"][:3]) == second[1]["ipa"][:3]


@pytest.mark.parametrize(
    ("word", "expected"),
    [
        ("Teacher", "ˈtiːtʃɚ"),
        ("“Attention,", "əˈtenʃən"),
        ("mistake", "mɪˈsteɪk"),
        ("singer", "ˈsɪŋɚ"),
        ("computer.", "kəmˈpjuːtɚ"),
        ("happy", "ˈhæpi"),
        ("agree", "əˈɡriː"),
        ("can’t", "kænt"),
        ("'cause", "kəz"),
        ("'teacher'", "ˈtiːtʃɚ"),
        ("9:30", None),
        ("Xyzzyq", None),
        ("!", None),
    ],
)
def test_words(word: str, expected: str | None) -> None:
    assert written(word) == [expected]


def test_every_symbol_of_the_dictionary_is_known() -> None:
    used = set()
    for line in (files("bandup_ai") / "data/cmudict.dict").read_text("utf-8").splitlines():
        used |= set(line.partition("#")[0].split()[1:])
    assert len(used) > 60
    assert all(ipa_symbol(symbol) for symbol in used)


def test_the_licence_travels_with_the_data() -> None:
    assert "Carnegie Mellon" in (files("bandup_ai") / "data/cmudict.LICENSE").read_text("utf-8")
