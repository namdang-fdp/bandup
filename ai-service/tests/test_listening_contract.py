"""The samples are the agreement with the backend, whose tests read the same files."""

import json
from pathlib import Path
from typing import Any

import pytest
from pydantic import ValidationError

from bandup_ai.listening import (
    ClipPreparation,
    ClipPreparationInput,
    ClipTranslation,
    ClipTranslationInput,
    SpeechAssessment,
    SpeechAssessmentInput,
    TranscriptDraft,
    TranscriptDraftInput,
)
from bandup_ai.routes import ApiModel


def sample(name: str) -> dict[str, Any]:
    text = (Path(__file__).parent / "contract" / f"{name}.json").read_text()
    data: dict[str, Any] = json.loads(text)
    return data


@pytest.mark.parametrize(
    ("name", "key", "model"),
    [
        ("clip-preparations", "result", ClipPreparation),
        ("clip-translations", "input", ClipTranslationInput),
        ("clip-translations", "result", ClipTranslation),
        ("transcript-drafts", "result", TranscriptDraft),
        ("speech-assessments", "result", SpeechAssessment),
        ("speech-assessments", "silence", SpeechAssessment),
    ],
)
def test_samples_survive_a_round_trip(name: str, key: str, model: type[ApiModel]) -> None:
    data = sample(name)[key]
    assert model.model_validate(data).model_dump(mode="json", by_alias=True) == data


@pytest.mark.parametrize(
    ("name", "model"),
    [("clip-preparations", ClipPreparationInput), ("transcript-drafts", TranscriptDraftInput)],
)
def test_a_new_link_is_the_same_request(name: str, model: type[ApiModel]) -> None:
    first = sample(name)["input"]
    second = {**first, "mediaUrl": "http://minio:9000/bandup-media/media/x?X-Amz-Signature=other"}
    dumped = model.model_validate(first).model_dump(mode="json")
    assert "media_url" not in dumped
    assert dumped == model.model_validate(second).model_dump(mode="json")


def test_the_accounts_are_not_part_of_the_request() -> None:
    data = sample("speech-assessments")["input"]
    read = SpeechAssessmentInput.model_validate(data)
    assert read.accounts == data.pop("accounts") == ["FREE", "PAID"]
    assert read.model_dump(mode="json", by_alias=True) == data
    # A backend from before them.
    assert SpeechAssessmentInput.model_validate(data).accounts == ["FREE"]


def test_a_word_of_the_sentence_appears_once() -> None:
    data = sample("speech-assessments")["result"]
    data["words"][1]["index"] = 0
    with pytest.raises(ValidationError):
        SpeechAssessment.model_validate(data)
