"""The samples are the agreement with the backend, whose tests read the same files."""

import pytest
from test_listening_contract import sample

from bandup_ai.room.backend import Answer, End
from bandup_ai.room.machine import Reason
from bandup_ai.room.script import Plan
from bandup_ai.routes import ApiModel
from bandup_ai.speaking_grading import SpeakingGrade, SpeakingInput


@pytest.mark.parametrize(
    ("name", "key", "model"),
    [
        ("speaking-room", "plan", Plan),
        ("speaking-room", "answer", Answer),
        ("speaking-room", "unheard", Answer),
        ("speaking-room", "end", End),
        ("speaking-gradings", "input", SpeakingInput),
        ("speaking-gradings", "result", SpeakingGrade),
    ],
)
def test_samples_survive_a_round_trip(name: str, key: str, model: type[ApiModel]) -> None:
    data = sample(name)[key]
    assert model.model_validate(data).model_dump(mode="json", by_alias=True) == data


def test_the_reason_of_the_sample_exists() -> None:
    assert sample("speaking-room")["end"]["reason"] in set(Reason)
