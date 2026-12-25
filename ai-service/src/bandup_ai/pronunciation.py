"""IPA of single words, from the CMU Pronouncing Dictionary in data/."""

import re
from collections.abc import Sequence
from importlib.resources import files

VOWELS = {
    "AA": "ɑː", "AE": "æ", "AH": "ʌ", "AO": "ɔː", "AW": "aʊ", "AY": "aɪ", "EH": "e", "ER": "ɝː",
    "EY": "eɪ", "IH": "ɪ", "IY": "iː", "OW": "oʊ", "OY": "ɔɪ", "UH": "ʊ", "UW": "uː",
}  # fmt: skip
WEAK = {"AH": "ə", "ER": "ɚ", "IY": "i"}
CONSONANTS = {
    "B": "b", "CH": "tʃ", "D": "d", "DH": "ð", "F": "f", "G": "ɡ", "HH": "h", "JH": "dʒ",
    "K": "k", "L": "l", "M": "m", "N": "n", "NG": "ŋ", "P": "p", "R": "r", "S": "s", "SH": "ʃ",
    "T": "t", "TH": "θ", "V": "v", "W": "w", "Y": "j", "Z": "z", "ZH": "ʒ",
}  # fmt: skip
STRESS = {"0": "", "1": "ˈ", "2": "ˌ"}
# Consonants that can begin a syllable together. The stress mark goes before them.
ONSETS = set(
    "P R,P L,B R,B L,T R,D R,K R,K L,G R,G L,F R,F L,TH R,SH R,T W,D W,K W,G W,TH W,HH W,S P,S T,"
    "S K,S M,S N,S L,S W,S F,P Y,B Y,K Y,M Y,F Y,V Y,HH Y,N Y,S P R,S P L,S T R,S K R,S K W,S K Y,"
    "S P Y".split(",")
)


def sounds(words: Sequence[str]) -> list[list[str] | None]:
    """The CMU symbols of each word, None for a word that is not there.

    Reads the file once per call: as a Python dict it would always hold tens of megabytes.
    """
    keys = [re.sub(r"^[^a-z0-9']+|[^a-z0-9']+$", "", w.lower().replace("’", "'")) for w in words]
    # A quotation mark or part of the word, as in 'cause.
    wanted = {*keys, *(key.strip("'") for key in keys)}
    found: dict[str, list[str]] = {}
    with (files("bandup_ai") / "data" / "cmudict.dict").open(encoding="utf-8") as lines:
        for line in lines:
            word, _, symbols = line.partition(" ")
            # Other ways to say it are listed as word(2).
            if word in wanted:
                found[word] = symbols.partition("#")[0].split()
    return [found.get(key) or found.get(key.strip("'")) for key in keys]


def ipa_symbol(symbol: str) -> str:
    name, stress = symbol.rstrip("012"), symbol[-1]
    if stress == "0" and name in WEAK:
        return WEAK[name]
    return VOWELS.get(name) or CONSONANTS[name]


def ipa(symbols: Sequence[str]) -> str:
    """Written as in learners' dictionaries, with stress marks from two syllables on."""
    vowels = [place for place, symbol in enumerate(symbols) if symbol[-1] in STRESS]
    marks: dict[int, str] = {}
    if len(vowels) > 1:
        previous = -1
        for vowel in vowels:
            start = vowel
            while start - 1 > previous and (
                previous == -1
                or (start == vowel and symbols[start - 1] != "NG")
                or " ".join(symbols[start - 1 : vowel]) in ONSETS
            ):
                start -= 1
            marks[start] = STRESS[symbols[vowel][-1]]
            previous = vowel
    return "".join(marks.get(i, "") + ipa_symbol(symbol) for i, symbol in enumerate(symbols))
