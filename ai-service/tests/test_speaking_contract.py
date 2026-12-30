"""The samples are the agreement with the backend, whose tests read the same files."""

import pytest
from test_listening_contract import sample

from bandup_ai.reading import ReadText, TextToRead
from bandup_ai.room.backend import Answer, End
from bandup_ai.room.machine import Reason
from bandup_ai.room.script import Plan
from bandup_ai.routes import ApiModel
from bandup_ai.speaking_grading import Graded, SpeakingGrade, SpeakingInput
from bandup_ai.speaking_tries import SpeakingTry, SpeakingTryInput


@pytest.mark.parametrize(
    ("name", "key", "model"),
    [
        ("speaking-room", "plan", Plan),
        ("speaking-room", "answer", Answer),
        ("speaking-room", "unheard", Answer),
        ("speaking-room", "end", End),
        ("speaking-gradings", "input", SpeakingInput),
        ("speaking-gradings", "graded", Graded),
        ("speaking-gradings", "result", SpeakingGrade),
        ("speaking-tries", "result", SpeakingTry),
        ("speaking-tries", "silent", SpeakingTry),
        ("speaking-tries", "read", ReadText),
    ],
)
def test_samples_survive_a_round_trip(name: str, key: str, model: type[ApiModel]) -> None:
    data = sample(name)[key]
    assert model.model_validate(data).model_dump(mode="json", by_alias=True) == data


def test_the_reason_of_the_sample_exists() -> None:
    assert sample("speaking-room")["end"]["reason"] in set(Reason)


def test_links_and_keys_are_read_but_are_no_part_of_the_work() -> None:
    data = sample("speaking-tries")
    tried = SpeakingTryInput.model_validate(data["input"])
    assert tried.recording_url == data["input"]["recordingUrl"]
    assert tried.accounts == ["FREE", "PAID"]
    assert tried.model_dump(mode="json", by_alias=True).keys() == data["input"].keys() - {
        "recordingUrl",
        "accounts",
    }
    assert TextToRead.model_validate(data["reading"]).upload_url == data["reading"]["uploadUrl"]
