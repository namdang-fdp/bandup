import json
from base64 import b64encode
from pathlib import Path

import pytest

from bandup_ai.assessment import read_assessment, read_wav
from bandup_ai.azure_speech import _wav
from bandup_ai.providers import AssessedWord, Assessment, Sound


def said(
    text: str, start: int = 0, error: str | None = None, *sounds: Sound, score: float = 90
) -> AssessedWord:
    return AssessedWord(text, start, 100, score, error, sounds)


def result(*words: AssessedWord, prosody: float | None = 68.5) -> Assessment:
    return Assessment(71.4, 74.2, 88, 83, prosody, words)


def sound(ipa: str, score: float, *others: tuple[str, float]) -> Sound:
    return Sound(ipa, score, others)


def test_a_whole_answer() -> None:
    found = read_assessment(
        ["Go", "to", "bed."],
        result(
            said("go", 0, None, sound("ɡ", 94.4, ("ɡ", 100), ("k", 85))),
            said("uh", 200, "Insertion", sound("ʌ", 5, ("ʌ", 90)), score=40),
            said("to", 0, "Omission"),
            said("bed", 300, "Mispronunciation", score=41),
        ),
    )
    assert (found.heard, found.score, found.accuracy, found.fluency) == (True, 71, 74, 88)
    assert (found.completeness, found.prosody) == (83, 68)
    assert [(w.index, w.text, w.status, w.score, w.start_ms, w.end_ms) for w in found.words] == [
        (0, "Go", "CORRECT", 90, 0, 100),
        (None, "uh", "INSERTED", 40, 200, 300),
        (1, "to", "OMITTED", None, None, None),
        (2, "bed.", "MISPRONOUNCED", 41, 300, 400),
    ]
    assert found.words[1].phonemes == []


@pytest.mark.parametrize(
    ("error", "wrong", "heard"),
    [
        # Azure calls the word fine: only a clear case counts.
        (None, sound("k", 8, ("p", 95), ("k", 8)), "p"),
        (None, sound("k", 19.9, ("p", 80.1)), "p"),
        (None, sound("k", 20, ("p", 95)), None),
        (None, sound("k", 8, ("p", 80)), None),
        # Azure calls the word wrong: any sound that fits better counts.
        ("Mispronunciation", sound("k", 50, ("p", 60), ("k", 50)), "p"),
        ("Mispronunciation", sound("k", 90, ("k", 100), ("p", 60)), None),
        ("Mispronunciation", sound("k", 5), None),
        ("Mispronunciation", sound("k", 5, ("", 90)), None),
        # An error that is not about sounds.
        ("Monotone", sound("k", 50, ("p", 60)), None),
    ],
)
def test_which_sound_was_heard(error: str | None, wrong: Sound, heard: str | None) -> None:
    [word] = read_assessment(["coast"], result(said("coast", 0, error, wrong, score=79))).words
    assert word.phonemes[0].heard == heard
    fine = heard is None and error != "Mispronunciation"
    assert word.status == ("CORRECT" if fine else "MISPRONOUNCED")


@pytest.mark.parametrize(
    "answer",
    [None, result(said("Hello", 0, "Omission"), said("uh", 0, "Insertion")), result()],
)
def test_nobody_speaks(answer: Assessment | None) -> None:
    sample = json.loads((Path(__file__).parent / "contract/speech-assessments.json").read_text())
    found = read_assessment(["Hello"], answer)
    assert found.model_dump(mode="json", by_alias=True) == sample["silence"]


def test_a_missing_intonation_score_is_not_zero() -> None:
    assert read_assessment(["go"], result(said("go"), prosody=None)).prosody is None


def test_an_empty_sound_is_left_out() -> None:
    [word] = read_assessment(["9:30"], result(said("9:30", 0, None, sound("", 65)))).words
    assert (word.status, word.phonemes) == ("CORRECT", [])


def test_words_that_azure_joins_or_splits_keep_their_place() -> None:
    joined = read_assessment(
        ["a", "well", "known", "man"], result(said("a"), said("well-known", 200), said("man", 400))
    )
    assert [(w.index, w.text, w.start_ms) for w in joined.words] == [
        (0, "a", 0),
        (1, "well", 200),
        (2, "known", 200),
        (3, "man", 400),
    ]
    split = read_assessment(
        ["at", "9:30", "now"],
        result(said("at"), said("nine", 200, score=80), said("thirty", 300), said("now", 400)),
    )
    assert [(w.text, w.score, w.start_ms, w.end_ms) for w in split.words] == [
        ("at", 90, 0, 100),
        ("9:30", 85, 200, 400),
        ("now", 90, 400, 500),
    ]
    lost = read_assessment(["go", "to", "bed"], result(said("go"), said("bed", 200)))
    assert [w.status for w in lost.words] == ["CORRECT", "OMITTED", "CORRECT"]


def encoded(data: bytes) -> str:
    return b64encode(data).decode()


def test_reads_a_recording() -> None:
    pcm = b"\1\2" * 16_000 * 20
    assert read_wav(encoded(_wav(pcm))) == pcm


GOOD = _wav(b"\1\2" * 1600)


@pytest.mark.parametrize(
    "data",
    [
        b"RIFF$\0\0\0WAVEfmt ",
        b"",
        b"OggS" + bytes(100),
        _wav(b""),
        _wav(b"\1\2" * (16_000 * 20 + 1)),
        GOOD[:-10],
        GOOD.replace((16_000).to_bytes(4, "little"), (44_100).to_bytes(4, "little"), 1),
        GOOD[:22] + b"\2\0" + GOOD[24:],
    ],
    ids=["stub", "empty", "ogg", "no sound", "long", "cut", "rate", "stereo"],
)
def test_refuses_other_recordings(data: bytes) -> None:
    with pytest.raises(ValueError):
        read_wav(encoded(data))
    with pytest.raises(ValueError):
        read_wav("!" + encoded(data))
